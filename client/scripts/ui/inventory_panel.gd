extends Control
## Túi đồ, Bảng Trang bị (đổi vũ khí cập nhật sprite & chỉ số ngay) và Kho đồ Thiên Cung.

@onready var close_btn: Button = $Center/Panel/VBox/Header/CloseBtn
@onready var stats_label: Label = $Center/Panel/VBox/StatsLabel
@onready var weapon_list: VBoxContainer = $Center/Panel/VBox/Columns/WeaponsCol/Scroll/WeaponList
@onready var inv_list: VBoxContainer = $Center/Panel/VBox/Columns/InvCol/Scroll/InvList
@onready var wh_list: VBoxContainer = $Center/Panel/VBox/Columns/WhCol/Scroll/WhList
@onready var status_label: Label = $Center/Panel/VBox/StatusLabel

func _ready() -> void:
	visible = false
	close_btn.pressed.connect(func(): visible = false)
	GameState.profile_updated.connect(func(_p, _s): if visible: refresh())
	GameState.warehouse_updated.connect(func(_w): if visible: refresh())

func open_panel() -> void:
	visible = true
	status_label.text = ""
	refresh()

func refresh() -> void:
	if GameState.profile.is_empty():
		return
	var st: Dictionary = GameState.stats
	var w_id := GameState.get_equipped_weapon_id()
	var w_name := str(GameConfig.WEAPON_META.get(w_id, {}).get("name", w_id))
	stats_label.text = "Chỉ số hiện tại — HP: %d | MP: %d | Công: %d (Vũ khí: %s +%d) | Phòng: %d | Tốc: %d | Chí mạng: %.0f%%" % [
		int(st.get("maxHp", 100)),
		int(st.get("maxMp", 50)),
		int(st.get("atk", 10)),
		w_name,
		int(st.get("weaponAtk", 5)),
		int(st.get("def", 2)),
		int(st.get("spd", 100)),
		float(st.get("critRate", 0.05)) * 100.0
	]

	for ch in weapon_list.get_children(): ch.queue_free()
	for ch in inv_list.get_children(): ch.queue_free()
	for ch in wh_list.get_children(): ch.queue_free()

	var owned_weapons: Dictionary = GameState.profile.get("weapons", {})
	for id_key in GameConfig.WEAPON_META.keys():
		var meta: Dictionary = GameConfig.WEAPON_META[id_key]
		var row := HBoxContainer.new()
		var tex := TextureRect.new()
		tex.custom_minimum_size = Vector2(36, 36)
		tex.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		if ResourceLoader.exists(str(meta["icon"])):
			tex.texture = load(str(meta["icon"]))
		row.add_child(tex)

		var lbl := Label.new()
		lbl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		lbl.text = "%s\n%s" % [str(meta["name"]), str(meta["desc"])]
		row.add_child(lbl)

		var btn := Button.new()
		if bool(meta.get("coming_soon", false)):
			btn.text = "Sắp có"
			btn.disabled = true
		elif id_key == w_id:
			btn.text = "Đang cầm"
			btn.disabled = true
		elif owned_weapons.has(id_key):
			btn.text = "Trang bị"
			var wid := id_key
			btn.pressed.connect(func(): _equip_weapon(wid))
		else:
			btn.text = "Chưa có"
			btn.disabled = true
		row.add_child(btn)
		weapon_list.add_child(row)

	var inv: Dictionary = GameState.profile.get("inventory", {})
	for item_id in inv.keys():
		var qty := int(inv[item_id])
		if qty <= 0: continue
		var imeta: Dictionary = GameConfig.ITEM_META.get(str(item_id), {"name": str(item_id)})
		var irow := HBoxContainer.new()
		var ilbl := Label.new()
		ilbl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		ilbl.text = "%s ×%d" % [str(imeta["name"]), qty]
		irow.add_child(ilbl)
		var dep_btn := Button.new()
		dep_btn.text = "Cất kho"
		var iid := str(item_id)
		dep_btn.pressed.connect(func(): _transfer_wh(iid, "deposit"))
		irow.add_child(dep_btn)
		inv_list.add_child(irow)

	for wh_id in GameState.warehouse.keys():
		var wqty := int(GameState.warehouse[wh_id])
		if wqty <= 0: continue
		var wmeta: Dictionary = GameConfig.ITEM_META.get(str(wh_id), {"name": str(wh_id)})
		var wrow := HBoxContainer.new()
		var wlbl := Label.new()
		wlbl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		wlbl.text = "%s ×%d" % [str(wmeta["name"]), wqty]
		wrow.add_child(wlbl)
		var wd_btn := Button.new()
		wd_btn.text = "Rút ra"
		var wiid := str(wh_id)
		wd_btn.pressed.connect(func(): _transfer_wh(wiid, "withdraw"))
		wrow.add_child(wd_btn)
		wh_list.add_child(wrow)

func _equip_weapon(weapon_id: String) -> void:
	var res := await NetworkManager.call_rpc("equipment_action", {"action": "equip_weapon", "weaponId": weapon_id})
	if not res.get("ok", false):
		status_label.text = str(res.get("error", "Không thể trang bị."))
		return
	GameState.apply_character_payload(res["data"]["character"])
	NetworkManager.send_match_data(GameConfig.OPCODES["INTERACT"], {"type": "sync_profile"})
	status_label.text = "Đã đổi sang " + str(GameConfig.WEAPON_META.get(weapon_id, {}).get("name", weapon_id))
	refresh()

func _transfer_wh(item_id: String, dir: String) -> void:
	var res := await NetworkManager.call_rpc("warehouse_transfer", {"itemId": item_id, "quantity": 1, "direction": dir})
	if not res.get("ok", false):
		status_label.text = str(res.get("error", "Lỗi kho đồ."))
		return
	GameState.apply_character_payload(res["data"])
	refresh()
