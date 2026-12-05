extends Control
## Cổng Dịch Chuyển (6 khu vực + Thiên Cung), Tổ Đội (Party) và Phong Thần Bảng (BXH).

signal teleport_requested(zone_id: String, use_ticket: bool)

@onready var title_label: Label = $Center/Panel/VBox/Header/Title
@onready var close_btn: Button = $Center/Panel/VBox/Header/CloseBtn
@onready var tabs: TabBar = $Center/Panel/VBox/Tabs
@onready var content_list: VBoxContainer = $Center/Panel/VBox/Scroll/ContentList
@onready var action_bar: HBoxContainer = $Center/Panel/VBox/ActionBar
@onready var create_party_btn: Button = $Center/Panel/VBox/ActionBar/CreatePartyBtn
@onready var status_label: Label = $Center/Panel/VBox/StatusLabel

var current_mode: int = 0 # 0: portal, 1: party, 2: leaderboard

func _ready() -> void:
	visible = false
	close_btn.pressed.connect(func(): visible = false)
	tabs.clear_tabs()
	tabs.add_tab("Cổng Dịch Chuyển")
	tabs.add_tab("Tổ Đội")
	tabs.add_tab("Bảng Xếp Hạng")
	tabs.tab_changed.connect(func(idx: int):
		current_mode = idx
		refresh()
	)
	create_party_btn.pressed.connect(_on_create_party)

func open_mode(mode_name: String) -> void:
	visible = true
	status_label.text = ""
	match mode_name:
		"party": current_mode = 1
		"leaderboard": current_mode = 2
		_: current_mode = 0
	tabs.current_tab = current_mode
	await refresh()

func refresh() -> void:
	for ch in content_list.get_children():
		ch.queue_free()
	action_bar.visible = (current_mode == 1)

	if current_mode == 0:
		title_label.text = "Cổng Dịch Chuyển Tây Du"
		var zone_order := ["thien_cung", "hoa_qua_son", "hoa_diem_son", "hac_phong_son", "luu_sa_ha", "kim_si_linh", "long_cung", "boss_arena"]
		var lv := int(GameState.profile.get("level", 1))
		for z_id in zone_order:
			var meta: Dictionary = GameConfig.ZONE_META[z_id]
			var row := HBoxContainer.new()
			var lbl := Label.new()
			lbl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
			lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
			lbl.text = "%s (Cấp %d+) — %s | Rơi: %s" % [str(meta["name"]), int(meta["min_level"]), str(meta["subtitle"]), str(meta["drop"])]
			row.add_child(lbl)

			var go_btn := Button.new()
			go_btn.text = "Đang ở đây" if GameState.current_zone_id == z_id else "Dịch chuyển"
			go_btn.disabled = (GameState.current_zone_id == z_id) or (lv < int(meta["min_level"]))
			var zid := z_id
			go_btn.pressed.connect(func():
				visible = false
				teleport_requested.emit(zid, false)
			)
			row.add_child(go_btn)
			content_list.add_child(row)

	elif current_mode == 1:
		title_label.text = "Khu Chọn Tổ Đội"
		var res := await NetworkManager.call_rpc("party_manage", {"action": "list"})
		var parties: Array = res.get("data", {}).get("parties", []) if res.get("ok", false) else []
		if parties.is_empty():
			var empty_lbl := Label.new()
			empty_lbl.text = "Chưa có tổ đội nào. Hãy nhấn 'Tạo Tổ Đội Mới'."
			content_list.add_child(empty_lbl)
		for p in parties:
			var row := HBoxContainer.new()
			var lbl := Label.new()
			lbl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
			lbl.text = "%s (%d/4 thành viên)" % [str(p.get("name", "Tổ đội")), p.get("members", []).size()]
			row.add_child(lbl)
			var join_btn := Button.new()
			join_btn.text = "Tham gia"
			var pid := str(p.get("id", ""))
			join_btn.pressed.connect(func(): _join_party(pid))
			row.add_child(join_btn)
			content_list.add_child(row)

	elif current_mode == 2:
		title_label.text = "Phong Thần Bảng (Bảng Xếp Hạng)"
		var res := await NetworkManager.call_rpc("leaderboard_top", {"boardId": "cultivator_power"})
		var records: Array = res.get("data", {}).get("records", []) if res.get("ok", false) else []
		if records.is_empty():
			var empty_lbl := Label.new()
			empty_lbl.text = "Chưa có dữ liệu xếp hạng."
			content_list.add_child(empty_lbl)
		var rank := 1
		for rec in records:
			var lbl := Label.new()
			lbl.text = "#%d  %s — Lực chiến: %d (Cấp %d)" % [rank, str(rec.get("username", "Tu Sĩ")), int(rec.get("score", 0)), int(rec.get("subscore", 1))]
			content_list.add_child(lbl)
			rank += 1

func _on_create_party() -> void:
	var res := await NetworkManager.call_rpc("party_manage", {"action": "create"})
	status_label.text = "Đã tạo tổ đội!" if res.get("ok", false) else str(res.get("error", ""))
	await refresh()

func _join_party(pid: String) -> void:
	var res := await NetworkManager.call_rpc("party_manage", {"action": "join", "partyId": pid})
	status_label.text = "Đã vào tổ đội!" if res.get("ok", false) else str(res.get("error", ""))
	await refresh()
