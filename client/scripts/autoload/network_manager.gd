extends Node
## Trình quản lý mạng Nakama thuần GDScript 4 (HTTP REST + WebSocket Authoritative Match).
##
## Kiến trúc xác thực & đồng bộ:
## 1. Đăng nhập / Đăng ký qua HTTPS `POST /v2/account/authenticate/email`:
##    Client chỉ gửi email + mật khẩu lên Nakama để băm bcrypt & đối chiếu trên PostgreSQL,
##    không bao giờ lưu mật khẩu văn bản thường xuống đĩa.
## 2. Gọi RPC (`POST /v2/rpc/<id>`): sử dụng Bearer JWT; Nakama yêu cầu body JSON được
##    bọc chuỗi hai lần (`JSON.stringify(JSON.stringify(dict))`) và trả về `{"payload": "..."}`.
## 3. Match WebSocket: đồng bộ thời gian thực qua `match_data_send` (base64 JSON) và xử lý
##    mất kết nối tự động kèm chế độ Chơi Thử Cục Bộ (Offline Demo) khi chưa chạy Docker.

signal auth_completed(ok: bool, message: String)
signal connection_lost(reason: String)
signal reconnected()

var ws: WebSocketPeer = WebSocketPeer.new()
var ws_connected: bool = false
var offline_mode: bool = false

var _reconnect_attempts: int = 0
var _was_connected: bool = false
var _cid_counter: int = 1
var _offline_store_path := "user://offline_demo.json"
var _offline_enemies: Array = []
var _offline_tick_acc: float = 0.0
var _offline_player_pos := Vector2(800, 600)
var _offline_player_hp := 100.0
var _offline_player_mp := 50.0
var _offline_stance := "tieu_tuong"
var _offline_bolts := 8

func _process(delta: float) -> void:
	if offline_mode:
		_tick_offline_world(delta)
		return

	var state := ws.get_ready_state()
	if state == WebSocketPeer.STATE_OPEN:
		ws.poll()
		if not ws_connected:
			ws_connected = true
			_was_connected = true
			_reconnect_attempts = 0
			reconnected.emit()
		while ws.get_available_packet_count() > 0:
			var pkt := ws.get_packet()
			var txt := pkt.get_string_from_utf8()
			_handle_ws_message(txt)
	elif state == WebSocketPeer.STATE_CONNECTING:
		ws.poll()
	elif state == WebSocketPeer.STATE_CLOSED and _was_connected:
		ws_connected = false
		_was_connected = false
		connection_lost.emit("Mất kết nối tới máy chủ khu vực. Dữ liệu nhân vật đã được bảo toàn trên máy chủ.")

func _http_request(method: int, url: String, headers: PackedStringArray, body: String) -> Dictionary:
	var req := HTTPRequest.new()
	req.timeout = 10.0
	add_child(req)
	var err := req.request(url, headers, method, body)
	if err != OK:
		req.queue_free()
		return {"ok": false, "code": 0, "error": "Không thể kết nối tới máy chủ (%s)." % GameConfig.nakama_host}
	var res: Array = await req.request_completed
	req.queue_free()
	var result_code: int = res[0]
	var http_code: int = res[1]
	var raw_body: PackedByteArray = res[3]
	var body_str := raw_body.get_string_from_utf8()
	if result_code != HTTPRequest.RESULT_SUCCESS:
		return {"ok": false, "code": http_code, "error": "Không thể kết nối máy chủ. Hãy kiểm tra Docker Nakama hoặc dùng Chơi thử cục bộ."}
	return {"ok": http_code >= 200 and http_code < 300, "code": http_code, "body": body_str}

func authenticate_email(email: String, password: String, create_account: bool, username: String = "") -> Dictionary:
	offline_mode = false
	var clean_email := email.strip_edges().to_lower()
	if clean_email.find("@") == -1:
		return {"ok": false, "error": "Email không hợp lệ."}
	if create_account and password.length() < 8:
		return {"ok": false, "error": "Mật khẩu đăng ký phải dài ít nhất 8 ký tự."}

	var base_url := GameConfig.get_http_base_url()
	var url := "%s/v2/account/authenticate/email?create=%s" % [base_url, "true" if create_account else "false"]
	if username.strip_edges() != "":
		url += "&username=" + username.strip_edges().uri_encode()

	var basic_raw := "%s:" % GameConfig.nakama_server_key
	var basic_b64 := Marshalls.utf8_to_base64(basic_raw)
	var headers := PackedStringArray([
		"Content-Type: application/json",
		"Authorization: Basic " + basic_b64
	])
	var payload := JSON.stringify({"email": clean_email, "password": password})
	var resp := await _http_request(HTTPClient.METHOD_POST, url, headers, payload)
	if not resp["ok"]:
		var msg := str(resp.get("error", ""))
		if resp.has("body") and str(resp["body"]) != "":
			var parsed = JSON.parse_string(str(resp["body"]))
			if typeof(parsed) == TYPE_DICTIONARY and parsed.has("message"):
				msg = str(parsed["message"])
		auth_completed.emit(false, msg)
		return {"ok": false, "error": msg}

	var data = JSON.parse_string(str(resp["body"]))
	if typeof(data) != TYPE_DICTIONARY or not data.has("token"):
		auth_completed.emit(false, "Phản hồi xác thực không hợp lệ.")
		return {"ok": false, "error": "Phản hồi xác thực không hợp lệ."}

	GameState.session_token = str(data["token"])
	GameState.refresh_token = str(data.get("refresh_token", ""))
	GameState.email = clean_email
	var claims := _decode_jwt_payload(GameState.session_token)
	GameState.user_id = str(claims.get("uid", ""))
	GameState.username = str(claims.get("usn", clean_email.split("@")[0]))

	auth_completed.emit(true, "Đăng nhập thành công")
	return {"ok": true}

func _decode_jwt_payload(jwt: String) -> Dictionary:
	var parts := jwt.split(".")
	if parts.size() < 2:
		return {}
	var b64 := parts[1].replace("-", "+").replace("_", "/")
	while b64.length() % 4 != 0:
		b64 += "="
	var raw := Marshalls.base64_to_utf8(b64)
	var parsed = JSON.parse_string(raw)
	return parsed if typeof(parsed) == TYPE_DICTIONARY else {}

func call_rpc(rpc_id: String, payload: Dictionary = {}) -> Dictionary:
	if offline_mode:
		return _offline_call_rpc(rpc_id, payload)

	var url := "%s/v2/rpc/%s" % [GameConfig.get_http_base_url(), rpc_id]
	var headers := PackedStringArray([
		"Content-Type: application/json",
		"Authorization: Bearer " + GameState.session_token
	])
	# Nakama Bearer RPC yêu cầu body là chuỗi JSON được bọc JSON hai lớp
	var double_encoded := JSON.stringify(JSON.stringify(payload))
	var resp := await _http_request(HTTPClient.METHOD_POST, url, headers, double_encoded)
	if not resp["ok"]:
		var err_msg := str(resp.get("error", "Lỗi gọi RPC " + rpc_id))
		if resp.get("code", 0) == 401:
			connection_lost.emit("Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.")
		return {"ok": false, "error": err_msg}

	var outer = JSON.parse_string(str(resp["body"]))
	if typeof(outer) != TYPE_DICTIONARY or not outer.has("payload"):
		return {"ok": false, "error": "Dữ liệu RPC không hợp lệ."}
	var inner = JSON.parse_string(str(outer["payload"]))
	if typeof(inner) != TYPE_DICTIONARY:
		return {"ok": false, "error": "Không giải mã được JSON từ RPC."}
	return inner

func connect_realtime_and_join(match_id: String) -> void:
	GameState.current_match_id = match_id
	if offline_mode:
		_init_offline_zone(GameState.current_zone_id)
		return

	if ws.get_ready_state() == WebSocketPeer.STATE_OPEN:
		send_ws_match_join(match_id)
		return

	var ws_url := "%s/ws?token=%s&format=json" % [GameConfig.get_ws_base_url(), GameState.session_token.uri_encode()]
	var err := ws.connect_to_url(ws_url)
	if err != OK:
		connection_lost.emit("Không thể mở WebSocket tới máy chủ.")
		return

	# Chờ tối đa 3 giây để socket mở rồi gửi match_join
	var deadline := Time.get_ticks_msec() + 3000
	while Time.get_ticks_msec() < deadline:
		ws.poll()
		if ws.get_ready_state() == WebSocketPeer.STATE_OPEN:
			ws_connected = true
			_was_connected = true
			send_ws_match_join(match_id)
			return
		await get_tree().create_timer(0.05).timeout

	connection_lost.emit("Hết thời gian kết nối WebSocket khu vực.")

func attempt_reconnect() -> void:
	if offline_mode:
		reconnected.emit()
		return
	_reconnect_attempts += 1
	if GameState.current_match_id != "":
		await connect_realtime_and_join(GameState.current_match_id)

func send_ws_match_join(match_id: String) -> void:
	_cid_counter += 1
	var frame := {"cid": str(_cid_counter), "match_join": {"match_id": match_id}}
	ws.send_text(JSON.stringify(frame))

func send_match_data(opcode: int, payload: Dictionary) -> void:
	if offline_mode:
		_offline_handle_match_data(opcode, payload)
		return
	if ws.get_ready_state() != WebSocketPeer.STATE_OPEN or GameState.current_match_id == "":
		return
	var b64 := Marshalls.utf8_to_base64(JSON.stringify(payload))
	var frame := {
		"match_data_send": {
			"match_id": GameState.current_match_id,
			"op_code": opcode,
			"data": b64
		}
	}
	ws.send_text(JSON.stringify(frame))

func _handle_ws_message(raw_text: String) -> void:
	var msg = JSON.parse_string(raw_text)
	if typeof(msg) != TYPE_DICTIONARY:
		return
	if not msg.has("match_data"):
		return
	var md: Dictionary = msg["match_data"]
	var op := int(md.get("op_code", 0))
	var b64 := str(md.get("data", ""))
	if b64 == "":
		return
	var decoded_str := Marshalls.base64_to_utf8(b64)
	var data = JSON.parse_string(decoded_str)
	if typeof(data) != TYPE_DICTIONARY:
		return
	_dispatch_opcode(op, data)

func _dispatch_opcode(op: int, data: Dictionary) -> void:
	var ops := GameConfig.OPCODES
	match op:
		100: # SNAPSHOT
			GameState.latest_snapshot = data
			GameState.snapshot_received.emit(data)
		101: # PLAYER_EVENT
			GameState.player_event_received.emit(data)
		102: # ENEMY_EVENT
			GameState.enemy_event_received.emit(data)
		103: # BOSS_TELEGRAPH
			GameState.boss_telegraph_received.emit(data)
		104: # LOOT_DROP
			if data.has("profile"):
				GameState.apply_character_payload({"profile": data["profile"], "stats": data.get("stats", GameState.stats), "hasCharacter": true})
			GameState.loot_dropped.emit(data)
		105: # CHAT_BROADCAST
			GameState.append_chat(data)
		106: # QUEST_PROGRESS
			if data.has("quests"):
				GameState.profile["quests"] = data["quests"]
				GameState.quest_updated.emit(data["quests"])
		107: # ERROR_NOTICE
			GameState.notice_received.emit(str(data.get("message", "")))
		108: # CHEST_REWARD
			if data.has("profile"):
				GameState.apply_character_payload({"profile": data["profile"], "stats": data.get("stats", GameState.stats), "hasCharacter": true})
			GameState.chest_reward_received.emit(data)

# ==============================================================================
# CHẾ ĐỘ CHƠI THỬ CỤC BỘ (OFFLINE DEMO SANDBOX)
# Chỉ dùng khi người dùng chọn "Chơi thử cục bộ" mà chưa bật Docker Nakama.
# Không lưu mật khẩu; chỉ mô phỏng lưu nhân vật vào user://offline_demo.json.
# ==============================================================================
func start_offline_demo(email: String) -> void:
	offline_mode = true
	ws_connected = true
	GameState.user_id = "offline_user_1"
	GameState.email = email if email != "" else "demo@taydu.local"
	GameState.username = GameState.email.split("@")[0]
	auth_completed.emit(true, "Đã vào chế độ Chơi thử cục bộ")

func _load_offline_db() -> Dictionary:
	if not FileAccess.file_exists(_offline_store_path):
		return {}
	var f := FileAccess.open(_offline_store_path, FileAccess.READ)
	if not f:
		return {}
	var parsed = JSON.parse_string(f.get_as_text())
	return parsed if typeof(parsed) == TYPE_DICTIONARY else {}

func _save_offline_db(db: Dictionary) -> void:
	var f := FileAccess.open(_offline_store_path, FileAccess.WRITE)
	if f:
		f.store_string(JSON.stringify(db, "\t"))

func _compute_offline_stats(prof: Dictionary) -> Dictionary:
	var lv := int(prof.get("level", 1))
	var realm_tier := 1
	if lv >= 14: realm_tier = 2
	if lv >= 51: realm_tier = 3
	var realm_name := "Luyện Khí · Tầng %d" % lv if realm_tier == 1 else "Trúc Cơ"
	var base_hp := 100 + (lv - 1) * 18
	var base_mp := 50 + (lv - 1) * 8
	var base_atk := 5 + int((lv - 1) * 2.5)
	var base_def := 2 + int((lv - 1) * 1.4)
	var w_id := str(prof.get("equipment", {}).get("weaponId", "gay_go"))
	var w_meta: Dictionary = GameConfig.WEAPON_META.get(w_id, {"atk": 5})
	var w_atk := int(w_meta.get("atk", 5))
	var path_id := str(prof.get("path", ""))
	var atk_mult := 1.08 if path_id == "kiem_tu" else (1.05 if path_id == "phap_tu" else 1.0)
	var mp_mult := 1.20 if path_id == "phap_tu" else 1.0
	var hp_mult := 1.20 if path_id == "ho_phap" else 1.0
	var def_mult := 1.20 if path_id == "ho_phap" else 1.0
	var max_hp := int(round(base_hp * hp_mult))
	var max_mp := int(round(base_mp * mp_mult))
	var atk := int(round((base_atk + w_atk) * atk_mult))
	var def := int(round(base_def * def_mult))
	return {
		"level": lv,
		"realm": {"tier": realm_tier, "displayName": realm_name},
		"baseHp": base_hp, "baseMp": base_mp, "baseAtk": base_atk, "baseDef": base_def,
		"weaponAtk": w_atk, "maxHp": max_hp, "maxMp": max_mp, "atk": atk, "def": def,
		"spd": 100, "critRate": 0.10 if path_id == "kiem_tu" else 0.05,
		"powerScore": int(max_hp * 0.5 + max_mp * 0.4 + atk * 10 + def * 8)
	}

func _offline_call_rpc(rpc_id: String, payload: Dictionary) -> Dictionary:
	var db := _load_offline_db()
	var prof: Dictionary = db.get("profile", {})
	var wh: Dictionary = db.get("warehouse", {})

	match rpc_id:
		"character_get":
			if prof.is_empty():
				return {"ok": true, "data": {"hasCharacter": false}}
			return {"ok": true, "data": {"hasCharacter": true, "profile": prof, "stats": _compute_offline_stats(prof), "expToNext": 60 * int(prof.get("level", 1)), "warehouse": wh}}

		"character_create":
			var name_str := str(payload.get("name", "")).strip_edges()
			if name_str.length() < 2:
				return {"ok": false, "error": "Tên nhân vật phải từ 2 ký tự trở lên."}
			prof = {
				"userId": GameState.user_id,
				"name": name_str,
				"title": "Tán Tu Tập Sự",
				"appearance": {
					"gender": str(payload.get("gender", "nam")),
					"hairColor": str(payload.get("hairColor", "#3b2416")),
					"outfitColor": str(payload.get("outfitColor", "#248263")),
					"faceId": int(payload.get("faceId", 1))
				},
				"level": 1, "exp": 0, "gold": 200, "path": null,
				"lastSafeZone": "thien_cung", "lastSafePos": {"x": 800, "y": 600}, "currentZone": "thien_cung",
				"equipment": {"weaponId": "gay_go"},
				"weapons": {"gay_go": {"unlocked": true, "level": 1, "stars": 0, "luck": 0}},
				"armors": {},
				"inventory": {"linh_thiet": 0, "hoa_tinh": 0, "huyen_thiet": 0, "tu_kim_sa": 0, "long_cung_thiet": 0, "phuong_vu": 0, "dinh_hai_than_thiet": 0, "manh_phuong_vu": 0, "manh_dinh_hai_than_thiet": 0, "ve_thien_cung": 1},
				"gongfas": {},
				"equippedGongfa": {"chu_dong": null, "phong_thu": null, "bi_dong": null},
				"quests": {"active": {"q_tutorial_thien_cung": {"id": "q_tutorial_thien_cung", "progress": {"talk_guide": 0}}}, "completed": []},
				"bossDaily": {"dayKey": "demo", "used": 0, "limit": 3, "totalKills": 0},
				"openedChests": {},
				"stance": "tieu_tuong"
			}
			db["profile"] = prof
			db["warehouse"] = wh
			_save_offline_db(db)
			return {"ok": true, "data": {"hasCharacter": true, "profile": prof, "stats": _compute_offline_stats(prof), "expToNext": 60, "warehouse": wh}}

		"world_enter_zone":
			var z_id := str(payload.get("zoneId", "thien_cung"))
			var z_meta: Dictionary = GameConfig.ZONE_META.get(z_id, GameConfig.ZONE_META["thien_cung"])
			if int(prof.get("level", 1)) < int(z_meta.get("min_level", 1)):
				return {"ok": false, "error": "Cần đạt cấp %d để vào %s." % [int(z_meta["min_level"]), z_meta["name"]]}
			if z_id == "thien_cung":
				prof["lastSafeZone"] = "thien_cung"
			prof["currentZone"] = z_id
			db["profile"] = prof
			_save_offline_db(db)
			return {"ok": true, "data": {"matchId": "offline_" + z_id, "zone": {"id": z_id, "name": z_meta["name"], "isSafeZone": z_id == "thien_cung", "chests": _get_offline_chests(z_id)}, "profile": prof, "stats": _compute_offline_stats(prof)}}

		"quest_action":
			var act := str(payload.get("action", ""))
			if act == "choose_path":
				var p_id := str(payload.get("pathId", "kiem_tu"))
				var g_id := str(payload.get("gongfaId", "kiem_khi"))
				var p_meta: Dictionary = GameConfig.PATH_META.get(p_id, GameConfig.PATH_META["kiem_tu"])
				var g_meta: Dictionary = GameConfig.GONGFA_META.get(g_id, GameConfig.GONGFA_META["kiem_khi"])
				prof["path"] = p_id
				prof["title"] = p_meta["name"] + " Nhập Môn"
				prof["gongfas"][g_id] = {"level": 1}
				prof["equippedGongfa"][g_meta["slot"]] = g_id
				var pas_id := str(p_meta["passive"])
				prof["gongfas"][pas_id] = {"level": 1}
				prof["equippedGongfa"]["bi_dong"] = pas_id
				prof["quests"]["active"].erase("q_tutorial_thien_cung")
				prof["quests"]["active"].erase("q_con_duong_tu_tien")
				for qd in ["q_tutorial_thien_cung", "q_con_duong_tu_tien"]:
					if not prof["quests"]["completed"].has(qd):
						prof["quests"]["completed"].append(qd)
				prof["quests"]["active"]["q_hoa_qua_son_1"] = {"id": "q_hoa_qua_son_1", "progress": {"kill_yeu_lang": 0, "collect_linh_thiet": int(prof["inventory"].get("linh_thiet", 0))}}
				prof["gold"] = int(prof.get("gold", 0)) + 200
			elif act == "claim" and str(payload.get("questId", "")) == "q_hoa_qua_son_1":
				prof["quests"]["active"].erase("q_hoa_qua_son_1")
				if not prof["quests"]["completed"].has("q_hoa_qua_son_1"):
					prof["quests"]["completed"].append("q_hoa_qua_son_1")
				prof["weapons"]["kiem_sat"] = {"unlocked": true, "level": 1, "stars": 0, "luck": 0}
				prof["inventory"]["sach_hoa_cau_thuat"] = int(prof["inventory"].get("sach_hoa_cau_thuat", 0)) + 1
				prof["gold"] = int(prof.get("gold", 0)) + 500
				prof["level"] = int(prof.get("level", 1)) + 1
			db["profile"] = prof
			_save_offline_db(db)
			return {"ok": true, "data": {"character": {"profile": prof, "stats": _compute_offline_stats(prof), "expToNext": 60 * int(prof["level"])}}}

		"equipment_action":
			var w_id := str(payload.get("weaponId", ""))
			if w_id == "tru_tien_tu_kiem":
				return {"ok": false, "error": "Tru Tiên Tứ Kiếm là nội dung sắp có (Coming Soon)."}
			if not prof["weapons"].has(w_id):
				return {"ok": false, "error": "Bạn chưa sở hữu vũ khí này."}
			prof["equipment"]["weaponId"] = w_id
			db["profile"] = prof
			_save_offline_db(db)
			return {"ok": true, "data": {"character": {"profile": prof, "stats": _compute_offline_stats(prof)}}}

		"gongfa_action":
			var g_act := str(payload.get("action", ""))
			var gf_id := str(payload.get("gongfaId", ""))
			if g_act == "learn":
				var it_id := str(payload.get("itemId", ""))
				var gf_from_book := it_id.replace("sach_", "")
				if int(prof["inventory"].get(it_id, 0)) < 1:
					return {"ok": false, "error": "Không có sách trong túi."}
				prof["inventory"][it_id] -= 1
				prof["gongfas"][gf_from_book] = {"level": 1}
			elif g_act == "equip":
				if not prof["gongfas"].has(gf_id):
					return {"ok": false, "error": "Bạn chưa học công pháp này."}
				var gm: Dictionary = GameConfig.GONGFA_META[gf_id]
				prof["equippedGongfa"][gm["slot"]] = gf_id
			elif g_act == "upgrade":
				if not prof["gongfas"].has(gf_id):
					return {"ok": false, "error": "Bạn chưa học công pháp này."}
				var cur_lv := int(prof["gongfas"][gf_id].get("level", 1))
				if cur_lv >= 5:
					return {"ok": false, "error": "Đã đạt cấp tối đa."}
				var cost := cur_lv * 2
				if int(prof["inventory"].get("linh_thiet", 0)) < cost:
					return {"ok": false, "error": "Cần %d Linh Thiết." % cost}
				prof["inventory"]["linh_thiet"] -= cost
				prof["gongfas"][gf_id]["level"] = cur_lv + 1
			db["profile"] = prof
			_save_offline_db(db)
			return {"ok": true, "data": {"character": {"profile": prof, "stats": _compute_offline_stats(prof)}}}

		"forge_upgrade":
			var f_act := str(payload.get("action", ""))
			if f_act == "upgrade_basic_chain":
				var cur_w := str(prof["equipment"].get("weaponId", "gay_go"))
				if cur_w == "gay_go" and int(prof["inventory"].get("linh_thiet", 0)) >= 2:
					prof["inventory"]["linh_thiet"] -= 2
					prof["weapons"]["kiem_sat"] = {"unlocked": true, "level": 1, "stars": 0, "luck": 0}
					prof["equipment"]["weaponId"] = "kiem_sat"
				elif cur_w == "kiem_sat" and int(prof["inventory"].get("linh_thiet", 0)) >= 5:
					prof["inventory"]["linh_thiet"] -= 5
					prof["weapons"]["kiem_thep"] = {"unlocked": true, "level": 1, "stars": 0, "luck": 0}
					prof["equipment"]["weaponId"] = "kiem_thep"
				else:
					return {"ok": false, "error": "Chưa đủ nguyên liệu hoặc vũ khí không phù hợp nâng cấp nhanh."}
			elif f_act == "craft_mythic":
				var mw := str(payload.get("weaponId", "nhu_y_kim_co_bong"))
				if int(prof["inventory"].get("linh_thiet", 0)) < 5:
					return {"ok": false, "error": "Cần 5 Linh Thiết để rèn Thần Khí."}
				prof["inventory"]["linh_thiet"] -= 5
				prof["weapons"][mw] = {"unlocked": true, "level": 1, "stars": 0, "luck": 0}
				prof["equipment"]["weaponId"] = mw
			elif f_act == "upgrade_mythic_star":
				var sw := str(payload.get("weaponId", ""))
				if prof["weapons"].has(sw):
					prof["weapons"][sw]["stars"] = min(5, int(prof["weapons"][sw].get("stars", 0)) + 1)
			db["profile"] = prof
			_save_offline_db(db)
			return {"ok": true, "data": {"character": {"profile": prof, "stats": _compute_offline_stats(prof)}}}

		"warehouse_transfer":
			var item_id := str(payload.get("itemId", ""))
			var dir := str(payload.get("direction", "deposit"))
			if dir == "deposit" and int(prof["inventory"].get(item_id, 0)) > 0:
				prof["inventory"][item_id] -= 1
				wh[item_id] = int(wh.get(item_id, 0)) + 1
			elif dir == "withdraw" and int(wh.get(item_id, 0)) > 0:
				wh[item_id] -= 1
				prof["inventory"][item_id] = int(prof["inventory"].get(item_id, 0)) + 1
			db["profile"] = prof
			db["warehouse"] = wh
			_save_offline_db(db)
			return {"ok": true, "data": {"profile": prof, "stats": _compute_offline_stats(prof), "warehouse": wh}}

		"party_manage":
			return {"ok": true, "data": {"parties": [{"id": "demo_p1", "name": "Đội Thỉnh Kinh (Demo)", "members": [{"name": prof.get("name", "Bạn"), "level": prof.get("level", 1)}]}]}}

		"leaderboard_top":
			return {"ok": true, "data": {"records": [{"username": prof.get("name", "Tán Tu"), "score": _compute_offline_stats(prof)["powerScore"], "subscore": prof.get("level", 1), "metadata": {"realm": "Luyện Khí"}}]}}

	return {"ok": true, "data": {}}

func _get_offline_chests(zone_id: String) -> Array:
	match zone_id:
		"hoa_qua_son":
			return [
				{"id": "chest_hqs_1", "tier": "common", "name": "Rương Gỗ Linh Khí", "x": 330, "y": 560},
				{"id": "chest_hqs_2", "tier": "common", "name": "Rương Gỗ Linh Khí", "x": 1090, "y": 490},
				{"id": "chest_hqs_3", "tier": "common", "name": "Rương Gỗ Linh Khí", "x": 1320, "y": 910},
				{"id": "chest_hqs_4", "tier": "common", "name": "Rương Gỗ Linh Khí", "x": 1390, "y": 260}
			]
		"hoa_diem_son":
			return [
				{"id": "chest_hds_1", "tier": "rare", "name": "Rương Huyền Thiết", "x": 520, "y": 310},
				{"id": "chest_hds_2", "tier": "rare", "name": "Rương Huyền Thiết", "x": 1140, "y": 330},
				{"id": "chest_hds_3", "tier": "rare", "name": "Rương Huyền Thiết", "x": 1460, "y": 830}
			]
		"hac_phong_son":
			return [
				{"id": "chest_hps_1", "tier": "rare", "name": "Rương Huyền Thiết", "x": 540, "y": 340},
				{"id": "chest_hps_2", "tier": "rare", "name": "Rương Huyền Thiết", "x": 1020, "y": 840},
				{"id": "chest_hps_3", "tier": "rare", "name": "Rương Huyền Thiết", "x": 1480, "y": 420}
			]
		"luu_sa_ha":
			return [
				{"id": "chest_lsh_1", "tier": "rare", "name": "Rương Huyền Thiết", "x": 480, "y": 340},
				{"id": "chest_lsh_2", "tier": "rare", "name": "Rương Huyền Thiết", "x": 1120, "y": 300},
				{"id": "chest_lsh_3", "tier": "rare", "name": "Rương Huyền Thiết", "x": 1440, "y": 820}
			]
		"kim_si_linh":
			return [
				{"id": "chest_ksl_1", "tier": "epic", "name": "Rương Tiên Bảo", "x": 540, "y": 320},
				{"id": "chest_ksl_2", "tier": "epic", "name": "Rương Tiên Bảo", "x": 1120, "y": 840},
				{"id": "chest_ksl_3", "tier": "epic", "name": "Rương Tiên Bảo", "x": 1460, "y": 440}
			]
		"long_cung":
			return [
				{"id": "chest_lc_1", "tier": "epic", "name": "Rương Tiên Bảo", "x": 560, "y": 320},
				{"id": "chest_lc_2", "tier": "epic", "name": "Rương Tiên Bảo", "x": 1100, "y": 860},
				{"id": "chest_lc_3", "tier": "epic", "name": "Rương Tiên Bảo", "x": 1480, "y": 480}
			]
		"boss_arena":
			return [
				{"id": "chest_ba_1", "tier": "epic", "name": "Rương Tiên Bảo", "x": 260, "y": 600},
				{"id": "chest_ba_2", "tier": "epic", "name": "Rương Tiên Bảo", "x": 1340, "y": 600}
			]
		_:
			return []

func _init_offline_zone(zone_id: String) -> void:
	_offline_enemies.clear()
	_offline_player_pos = Vector2(800, 600) if zone_id == "thien_cung" else Vector2(260, 600)
	var st := _compute_offline_stats(GameState.profile)
	_offline_player_hp = float(st["maxHp"])
	_offline_player_mp = float(st["maxMp"])
	if zone_id == "hoa_qua_son":
		for i in range(6):
			_offline_enemies.append({"id": "yeu_lang_%d" % i, "templateId": "yeu_lang", "name": "Yêu Lang", "tier": "normal", "level": 1, "x": 760 + (i % 3) * 140, "y": 460 + int(i / 3) * 160, "hp": 45, "maxHp": 45, "alive": true, "respawnAt": 0})
	elif zone_id == "hoa_diem_son":
		for i in range(4):
			_offline_enemies.append({"id": "hoa_diem_yeu_%d" % i, "templateId": "hoa_diem_yeu", "name": "Hỏa Diệm Yêu", "tier": "normal", "level": 6, "x": 740 + i * 160, "y": 540, "hp": 120, "maxHp": 120, "alive": true, "respawnAt": 0})
	elif zone_id == "kim_si_linh":
		for i in range(3):
			_offline_enemies.append({"id": "kim_si_dai_bang_%d" % i, "templateId": "kim_si_dai_bang", "name": "Kim Sí Đại Bàng", "tier": "elite", "level": 14, "x": 800 + i * 240, "y": 480 + (i % 2) * 160, "hp": 460, "maxHp": 460, "alive": true, "respawnAt": 0})
	elif zone_id == "boss_arena":
		_offline_enemies.append({"id": "boss_1", "templateId": "hac_phong_dai_vuong", "name": "Hắc Phong Đại Vương", "tier": "boss", "level": 14, "x": 800, "y": 420, "hp": 600, "maxHp": 600, "alive": true, "respawnAt": 0})
	_emit_offline_snapshot()

func _tick_offline_world(delta: float) -> void:
	_offline_tick_acc += delta
	if _offline_tick_acc < 0.2:
		return
	_offline_tick_acc = 0.0
	var now_ms := Time.get_ticks_msec()
	for en in _offline_enemies:
		if not en["alive"] and now_ms >= int(en.get("respawnAt", 0)):
			en["alive"] = true
			en["hp"] = en["maxHp"]
	_emit_offline_snapshot()

func _emit_offline_snapshot() -> void:
	var st := _compute_offline_stats(GameState.profile)
	var snap := {
		"zoneId": GameState.current_zone_id,
		"serverTimeMs": Time.get_ticks_msec(),
		"players": [{
			"userId": GameState.user_id,
			"name": GameState.profile.get("name", "Tán Tu"),
			"level": GameState.profile.get("level", 1),
			"realm": st["realm"]["displayName"],
			"appearance": GameState.profile.get("appearance", {}),
			"weaponId": GameState.get_equipped_weapon_id(),
			"stance": _offline_stance,
			"x": _offline_player_pos.x,
			"y": _offline_player_pos.y,
			"hp": int(_offline_player_hp),
			"maxHp": st["maxHp"],
			"mp": int(_offline_player_mp),
			"maxMp": st["maxMp"],
			"linhTien": _offline_bolts
		}],
		"enemies": _offline_enemies.duplicate(true),
		"chests": _get_offline_chests(GameState.current_zone_id)
	}
	_dispatch_opcode(100, snap)

func _offline_handle_match_data(opcode: int, payload: Dictionary) -> void:
	if opcode == 1:
		_offline_player_pos = Vector2(float(payload.get("x", _offline_player_pos.x)), float(payload.get("y", _offline_player_pos.y)))
	elif opcode == 5:
		_offline_stance = "dai_tuong" if _offline_stance == "tieu_tuong" else "tieu_tuong"
		_dispatch_opcode(101, {"type": "stance_switched", "userId": GameState.user_id, "stance": _offline_stance})
	elif opcode == 7:
		_dispatch_opcode(105, {"channel": str(payload.get("channel", "zone")), "senderName": GameState.profile.get("name", "Bạn"), "text": str(payload.get("text", ""))})
	elif opcode == 10:
		var cid := str(payload.get("chestId", ""))
		var z_chests := _get_offline_chests(GameState.current_zone_id)
		var target_c: Dictionary = {}
		for ch in z_chests:
			if str(ch["id"]) == cid:
				target_c = ch
				break
		if target_c.is_empty():
			_dispatch_opcode(107, {"message": "Không tìm thấy rương báu."})
			return
		var now_unix_ms := int(Time.get_unix_time_from_system() * 1000.0)
		var db := _load_offline_db()
		var prof: Dictionary = db.get("profile", GameState.profile)
		if not prof.has("openedChests"):
			prof["openedChests"] = {}
		var ready_at := int(prof["openedChests"].get(cid, 0))
		if ready_at > now_unix_ms:
			var wait_s := int(ceil(float(ready_at - now_unix_ms) / 1000.0))
			_dispatch_opcode(107, {"message": "Rương đang hồi linh khí (%ds)." % wait_s})
			return
		var tier := str(target_c.get("tier", "common"))
		var gold_gain := 110 if tier == "common" else (280 if tier == "rare" else 580)
		var exp_gain := 35 if tier == "common" else (85 if tier == "rare" else 180)
		var mat_id := "linh_thiet"
		match GameState.current_zone_id:
			"hoa_diem_son": mat_id = "hoa_tinh"
			"hac_phong_son": mat_id = "huyen_thiet"
			"luu_sa_ha": mat_id = "tu_kim_sa"
			"kim_si_linh": mat_id = "phuong_vu"
			"long_cung": mat_id = "long_cung_thiet"
		prof["gold"] = int(prof.get("gold", 0)) + gold_gain
		prof["inventory"][mat_id] = int(prof["inventory"].get(mat_id, 0)) + 2
		prof["exp"] = int(prof.get("exp", 0)) + exp_gain
		var lv_up := false
		if prof["exp"] >= 60 * int(prof.get("level", 1)):
			prof["exp"] = 0
			prof["level"] = int(prof.get("level", 1)) + 1
			lv_up = true
		var next_ready := now_unix_ms + 120000
		prof["openedChests"][cid] = next_ready
		db["profile"] = prof
		_save_offline_db(db)
		_dispatch_opcode(108, {
			"chestId": cid,
			"chestName": target_c["name"],
			"tier": tier,
			"gold": gold_gain,
			"exp": exp_gain,
			"leveledUp": lv_up,
			"newLevel": prof["level"],
			"items": {mat_id: 2},
			"readyAt": next_ready,
			"profile": prof,
			"stats": _compute_offline_stats(prof)
		})
		_dispatch_opcode(101, {"type": "chest_opened", "userId": GameState.user_id, "x": target_c["x"], "y": target_c["y"]})
	elif opcode == 2 or opcode == 4 or opcode == 6:
		var st := _compute_offline_stats(GameState.profile)
		var mult := 1.4 if opcode != 2 else 1.0
		var hit_any := false
		for en in _offline_enemies:
			if not en["alive"]:
				continue
			if _offline_player_pos.distance_to(Vector2(float(en["x"]), float(en["y"]))) <= 170.0:
				hit_any = true
				var dmg := int(round(st["atk"] * mult))
				en["hp"] = max(0, int(en["hp"]) - dmg)
				_dispatch_opcode(102, {"type": "hit", "enemyId": en["id"], "damage": dmg, "isCrit": false})
				if int(en["hp"]) <= 0:
					en["alive"] = false
					en["respawnAt"] = Time.get_ticks_msec() + 5000
					var db := _load_offline_db()
					var prof: Dictionary = db.get("profile", GameState.profile)
					prof["gold"] = int(prof.get("gold", 0)) + 25
					prof["inventory"]["linh_thiet"] = int(prof["inventory"].get("linh_thiet", 0)) + 1
					prof["exp"] = int(prof.get("exp", 0)) + 25
					if prof["exp"] >= 60 * int(prof.get("level", 1)):
						prof["exp"] = 0
						prof["level"] = int(prof.get("level", 1)) + 1
					if prof["quests"]["active"].has("q_hoa_qua_son_1"):
						var pr: Dictionary = prof["quests"]["active"]["q_hoa_qua_son_1"]["progress"]
						pr["kill_yeu_lang"] = min(5, int(pr.get("kill_yeu_lang", 0)) + 1)
						pr["collect_linh_thiet"] = min(3, int(prof["inventory"]["linh_thiet"]))
					db["profile"] = prof
					_save_offline_db(db)
					_dispatch_opcode(104, {"enemyName": en["name"], "exp": 25, "gold": 25, "items": {"linh_thiet": 1}, "profile": prof, "stats": _compute_offline_stats(prof)})
		if opcode == 6:
			_dispatch_opcode(101, {"type": "gongfa_cast", "userId": GameState.user_id, "gongfaId": str(payload.get("gongfaId", "kiem_khi")), "x": _offline_player_pos.x, "y": _offline_player_pos.y, "targetX": float(payload.get("targetX", _offline_player_pos.x + 80)), "targetY": float(payload.get("targetY", _offline_player_pos.y))})
		else:
			_dispatch_opcode(101, {"type": "basic_attack", "userId": GameState.user_id, "x": _offline_player_pos.x, "y": _offline_player_pos.y, "targetX": _offline_player_pos.x + 60, "targetY": _offline_player_pos.y})
	_emit_offline_snapshot()
