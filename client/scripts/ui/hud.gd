extends Control
## HUD chính trong game:
## - Thanh trên: Cấp độ, Cảnh giới, HP, Linh lực, Vàng, vật liệu, lượt Boss & Vé Thiên Cung, trạng thái mạng.
## - Góc trên phải: Minimap + Nhiệm vụ đang theo dõi.
## - Góc dưới trái: Virtual Joystick + nút mở nhanh (Túi đồ, Công pháp, Nhiệm vụ, Lò rèn, Dịch chuyển, Tổ đội, BXH) + Chat khu vực/tổ đội.
## - Góc dưới phải: Đánh thường, Né tránh, 4 ô kỹ năng (vũ khí + công pháp), nút đổi Pháp Tướng / chỉ báo Linh Tiễn.

signal panel_requested(panel_name: String)
signal interact_pressed()

@onready var realm_label: Label = $TopBar/HBox/RealmLabel
@onready var hp_bar: ProgressBar = $TopBar/HBox/HpBar
@onready var mp_bar: ProgressBar = $TopBar/HBox/MpBar
@onready var res_label: Label = $TopBar/HBox/ResLabel
@onready var net_label: Label = $TopBar/HBox/NetLabel
@onready var mute_btn: Button = $TopBar/HBox/MuteBtn

@onready var minimap: Control = $TopRight/VBox/Minimap
@onready var zone_label: Label = $TopRight/VBox/ZoneLabel
@onready var quest_label: Label = $TopRight/VBox/QuestBox/QuestLabel

@onready var joystick: Control = $BottomLeft/Joystick
@onready var chat_log: RichTextLabel = $BottomLeft/ChatBox/ChatLog
@onready var chat_channel: OptionButton = $BottomLeft/ChatBox/ChatInputRow/ChannelOpt
@onready var chat_input: LineEdit = $BottomLeft/ChatBox/ChatInputRow/ChatEdit
@onready var chat_send_btn: Button = $BottomLeft/ChatBox/ChatInputRow/SendBtn

@onready var btn_inventory: Button = $BottomLeft/QuickMenu/InvBtn
@onready var btn_gongfa: Button = $BottomLeft/QuickMenu/GongfaBtn
@onready var btn_quest: Button = $BottomLeft/QuickMenu/QuestBtn
@onready var btn_forge: Button = $BottomLeft/QuickMenu/ForgeBtn
@onready var btn_portal: Button = $BottomLeft/QuickMenu/PortalBtn
@onready var btn_party: Button = $BottomLeft/QuickMenu/PartyBtn
@onready var btn_rank: Button = $BottomLeft/QuickMenu/RankBtn

@onready var stance_btn: Button = $BottomRight/CombatGrid/StanceBtn
@onready var interact_btn: Button = $BottomRight/InteractBtn
@onready var dodge_btn: Button = $BottomRight/CombatGrid/DodgeBtn
@onready var attack_btn: Button = $BottomRight/CombatGrid/AttackBtn
@onready var skill_btn_1: Button = $BottomRight/CombatGrid/Skill1Btn
@onready var skill_btn_2: Button = $BottomRight/CombatGrid/Skill2Btn
@onready var skill_btn_3: Button = $BottomRight/CombatGrid/Skill3Btn
@onready var skill_btn_4: Button = $BottomRight/CombatGrid/Skill4Btn

var bound_player: Node = null
var _skill_actions: Array = [] # [{ kind, id, label }]

func _ready() -> void:
	GameState.profile_updated.connect(func(_p, _s): _refresh_hud())
	GameState.snapshot_received.connect(_on_snapshot)
	GameState.chat_received.connect(_on_chat_received)
	GameState.zone_entered.connect(_on_zone_entered)
	GameState.quest_updated.connect(func(_q): _refresh_quests())
	NetworkManager.connection_lost.connect(func(_r): net_label.text = "Mất mạng")
	NetworkManager.reconnected.connect(func(): net_label.text = "Trực tuyến")

	chat_channel.clear()
	chat_channel.add_item("Khu vực", 0)
	chat_channel.add_item("Tổ đội", 1)
	chat_send_btn.pressed.connect(_send_chat)
	chat_input.text_submitted.connect(func(_t): _send_chat())

	btn_inventory.pressed.connect(func(): panel_requested.emit("inventory"))
	btn_gongfa.pressed.connect(func(): panel_requested.emit("gongfa"))
	btn_quest.pressed.connect(func(): panel_requested.emit("quest"))
	btn_forge.pressed.connect(func(): panel_requested.emit("forge"))
	btn_portal.pressed.connect(func(): panel_requested.emit("portal"))
	btn_party.pressed.connect(func(): panel_requested.emit("party"))
	btn_rank.pressed.connect(func(): panel_requested.emit("leaderboard"))
	mute_btn.pressed.connect(_on_mute_pressed)

	attack_btn.pressed.connect(func():
		if bound_player: bound_player.trigger_basic_attack()
	)
	dodge_btn.pressed.connect(func():
		if bound_player: bound_player.trigger_dodge()
	)
	stance_btn.pressed.connect(func():
		if bound_player: bound_player.trigger_switch_stance()
	)
	interact_btn.pressed.connect(func(): interact_pressed.emit())
	interact_btn.visible = false

	var s_btns := [skill_btn_1, skill_btn_2, skill_btn_3, skill_btn_4]
	for i in range(4):
		var idx := i
		s_btns[i].pressed.connect(func(): _trigger_skill_slot(idx))

	joystick.joystick_changed.connect(func(vec: Vector2):
		if bound_player: bound_player.joystick_dir = vec
	)
	_refresh_hud()

func bind_world(player_node: Node, zone_renderer: Node) -> void:
	bound_player = player_node
	minimap.npcs = zone_renderer.npcs
	minimap.portals = zone_renderer.portals

func set_near_interactable(target: Dictionary) -> void:
	if target.is_empty():
		interact_btn.visible = false
	else:
		interact_btn.visible = true
		var d: Dictionary = target.get("data", {})
		interact_btn.text = "[E] " + str(d.get("name", "Tương tác"))

func _unhandled_input(event: InputEvent) -> void:
	if get_viewport().gui_get_focus_owner() is LineEdit:
		return
	if event.is_action_pressed("skill_1"): _trigger_skill_slot(0)
	elif event.is_action_pressed("skill_2"): _trigger_skill_slot(1)
	elif event.is_action_pressed("skill_3"): _trigger_skill_slot(2)
	elif event.is_action_pressed("skill_4"): _trigger_skill_slot(3)
	elif event.is_action_pressed("toggle_inventory"): panel_requested.emit("inventory")
	elif event.is_action_pressed("toggle_gongfa"): panel_requested.emit("gongfa")
	elif event.is_action_pressed("toggle_quest"): panel_requested.emit("quest")

func _on_zone_entered(z_def: Dictionary) -> void:
	zone_label.text = str(z_def.get("name", GameState.current_zone_id))
	_refresh_hud()

func _refresh_hud() -> void:
	if GameState.profile.is_empty():
		return
	var prof: Dictionary = GameState.profile
	var st: Dictionary = GameState.stats
	var lv := int(prof.get("level", 1))
	var realm_disp := str(st.get("realm", {}).get("displayName", "Luyện Khí · Tầng 1"))
	realm_label.text = "%s | Lv.%d (%s)" % [str(prof.get("name", "Tán Tu")), lv, realm_disp]

	var max_hp := maxi(1, int(st.get("maxHp", 100)))
	var max_mp := maxi(1, int(st.get("maxMp", 50)))
	hp_bar.max_value = max_hp
	mp_bar.max_value = max_mp
	if hp_bar.value <= 0:
		hp_bar.value = max_hp
	if mp_bar.value <= 0:
		mp_bar.value = max_mp

	var bd: Dictionary = prof.get("bossDaily", {})
	var used := int(bd.get("used", 0))
	var limit := int(bd.get("limit", 3))
	var linh_thiet := GameState.get_material_count("linh_thiet")
	var hoa_tinh := GameState.get_material_count("hoa_tinh")
	var tickets := GameState.get_material_count("ve_thien_cung")
	res_label.text = "Vàng: %d | Linh Thiết: %d | Hỏa Tinh: %d | Boss: %d/%d (Vé: %d)" % [
		int(prof.get("gold", 0)), linh_thiet, hoa_tinh, maxi(0, limit - used), limit, tickets
	]
	net_label.text = "Offline Demo" if NetworkManager.offline_mode else ("Trực tuyến" if NetworkManager.ws_connected else "Đang nối...")

	_rebuild_skill_slots()
	_refresh_quests()

func _rebuild_skill_slots() -> void:
	_skill_actions.clear()
	var eq_gf: Dictionary = GameState.profile.get("equippedGongfa", {})
	var active_gf := str(eq_gf.get("chu_dong", ""))
	var def_gf := str(eq_gf.get("phong_thu", ""))
	if active_gf != "" and active_gf != "null":
		var meta: Dictionary = GameConfig.GONGFA_META.get(active_gf, {})
		_skill_actions.append({"kind": "gongfa", "id": active_gf, "label": "[1] " + str(meta.get("name", active_gf))})
	if def_gf != "" and def_gf != "null":
		var meta2: Dictionary = GameConfig.GONGFA_META.get(def_gf, {})
		_skill_actions.append({"kind": "gongfa", "id": def_gf, "label": "[%d] %s" % [_skill_actions.size() + 1, str(meta2.get("name", def_gf))]})

	var w_id := GameState.get_equipped_weapon_id()
	if GameConfig.WEAPON_SKILL_META.has(w_id):
		for sk in GameConfig.WEAPON_SKILL_META[w_id]:
			if _skill_actions.size() >= 4:
				break
			_skill_actions.append({"kind": "weapon", "id": str(sk["id"]), "label": "[%d] %s" % [_skill_actions.size() + 1, str(sk["name"])]})
	elif w_id == "kiem_huyen_thoai" and _skill_actions.size() < 4:
		_skill_actions.append({"kind": "weapon", "id": "huyen_quang_tram", "label": "[%d] Huyền Quang Trảm" % (_skill_actions.size() + 1)})

	var btns := [skill_btn_1, skill_btn_2, skill_btn_3, skill_btn_4]
	for i in range(4):
		if i < _skill_actions.size():
			var act_i: Dictionary = _skill_actions[i]
			btns[i].disabled = false
			btns[i].text = str(act_i["label"])
			var icon_path := ""
			if act_i["kind"] == "gongfa":
				icon_path = str(GameConfig.GONGFA_META.get(str(act_i["id"]), {}).get("icon", ""))
			elif GameConfig.WEAPON_SKILL_META.has(w_id):
				for wm in GameConfig.WEAPON_SKILL_META[w_id]:
					if str(wm["id"]) == str(act_i["id"]):
						icon_path = str(wm.get("icon", ""))
			btns[i].icon = load(icon_path) if (icon_path != "" and ResourceLoader.exists(icon_path)) else null
			btns[i].expand_icon = true
		else:
			btns[i].disabled = true
			btns[i].text = "[%d] Trống" % (i + 1)
			btns[i].icon = null

	if w_id == "nhu_y_kim_co_bong":
		var st := str(GameState.profile.get("stance", "tieu_tuong"))
		stance_btn.disabled = false
		stance_btn.text = "[Q] " + ("Đại Tướng" if st == "dai_tuong" else "Tiểu Tướng")
		var st_icon := "res://assets/icons/stance_dai_tuong.png" if st == "dai_tuong" else "res://assets/icons/stance_tieu_tuong.png"
		stance_btn.icon = load(st_icon) if ResourceLoader.exists(st_icon) else null
		stance_btn.expand_icon = true
	elif w_id == "no_lien_chau":
		stance_btn.disabled = true
		stance_btn.text = "Linh Tiễn: 8/8"
		stance_btn.icon = load("res://assets/icons/wpn_no_lien_chau.png") if ResourceLoader.exists("res://assets/icons/wpn_no_lien_chau.png") else null
		stance_btn.expand_icon = true
	else:
		stance_btn.disabled = true
		var w_meta: Dictionary = GameConfig.WEAPON_META.get(w_id, {"name": w_id})
		stance_btn.text = str(w_meta.get("name", "Vũ khí"))
		var w_ic := str(w_meta.get("icon", ""))
		stance_btn.icon = load(w_ic) if (w_ic != "" and ResourceLoader.exists(w_ic)) else null
		stance_btn.expand_icon = true

func _trigger_skill_slot(idx: int) -> void:
	if bound_player == null or idx >= _skill_actions.size():
		return
	var act: Dictionary = _skill_actions[idx]
	if act["kind"] == "gongfa":
		bound_player.trigger_gongfa(str(act["id"]))
	else:
		bound_player.trigger_weapon_skill(str(act["id"]))

func _on_snapshot(snap: Dictionary) -> void:
	for pl in snap.get("players", []):
		if str(pl.get("userId", "")) == GameState.user_id:
			hp_bar.max_value = maxi(1, int(pl.get("maxHp", 100)))
			hp_bar.value = int(pl.get("hp", 100))
			mp_bar.max_value = maxi(1, int(pl.get("maxMp", 50)))
			mp_bar.value = int(pl.get("mp", 50))
			if GameState.get_equipped_weapon_id() == "no_lien_chau":
				stance_btn.text = "Linh Tiễn: %d/8" % int(pl.get("linhTien", 8))

func _refresh_quests() -> void:
	var active: Dictionary = GameState.profile.get("quests", {}).get("active", {})
	if active.is_empty():
		quest_label.text = "Đã xong hết nhiệm vụ hiện tại.\nMở Cổng để khám phá thêm!"
		return
	var lines: PackedStringArray = []
	for q_id in active.keys():
		var q_state: Dictionary = active[q_id]
		var pr: Dictionary = q_state.get("progress", {})
		var line := "• " + str(q_id)
		if q_id == "q_tutorial_thien_cung":
			line = "• Nhập Môn Thiên Cung: Gặp Thái Bạch Kim Tinh"
		elif q_id == "q_con_duong_tu_tien":
			line = "• Con Đường Tu Tiên: Chọn hướng & Công pháp"
		elif q_id == "q_hoa_qua_son_1":
			line = "• Hoa Quả Sơn: Yêu Lang %d/5 | Linh Thiết %d/3" % [int(pr.get("kill_yeu_lang", 0)), int(pr.get("collect_linh_thiet", 0))]
		lines.append(line)
	quest_label.text = "\n".join(lines)

func _send_chat() -> void:
	var txt := chat_input.text.strip_edges()
	if txt == "":
		return
	var ch := "party" if chat_channel.selected == 1 else "zone"
	NetworkManager.send_match_data(GameConfig.OPCODES["ZONE_CHAT"], {"channel": ch, "text": txt})
	chat_input.text = ""

func _on_chat_received(msg: Dictionary) -> void:
	var tag := "[Tổ đội]" if str(msg.get("channel", "zone")) == "party" else "[Khu vực]"
	chat_log.append_text("%s %s: %s\n" % [tag, str(msg.get("senderName", "?")), str(msg.get("text", ""))])

func _on_mute_pressed() -> void:
	var is_muted := AudioManager.toggle_mute()
	mute_btn.text = "Bật nhạc" if is_muted else "Tắt nhạc"
