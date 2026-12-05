extends Control
## Giao diện "Công pháp": xem mô tả, cấp độ (1-5), sát thương/khiên, tiêu hao linh lực,
## thời gian hồi chiêu, trạng thái 3 ô trang bị (1 Chủ động, 1 Phòng thủ, 1 Bị động) và nút Trang bị / Nâng cấp.

@onready var close_btn: Button = $Center/Panel/VBox/Header/CloseBtn
@onready var slots_label: Label = $Center/Panel/VBox/SlotsLabel
@onready var list_vbox: VBoxContainer = $Center/Panel/VBox/Scroll/ListVBox
@onready var status_label: Label = $Center/Panel/VBox/StatusLabel

func _ready() -> void:
	visible = false
	close_btn.pressed.connect(func(): visible = false)
	GameState.profile_updated.connect(func(_p, _s): if visible: refresh())

func open_panel() -> void:
	visible = true
	status_label.text = ""
	refresh()

func refresh() -> void:
	if GameState.profile.is_empty():
		return
	var eq: Dictionary = GameState.profile.get("equippedGongfa", {})
	var learned: Dictionary = GameState.profile.get("gongfas", {})
	var inv: Dictionary = GameState.profile.get("inventory", {})

	var name_of := func(id_val: Variant) -> String:
		var s := str(id_val)
		if s == "" or s == "null": return "Trống"
		return str(GameConfig.GONGFA_META.get(s, {}).get("name", s))

	slots_label.text = "Đang trang bị (Tối đa 1 mỗi loại): Chủ động [%s] | Phòng thủ [%s] | Bị động [%s]" % [
		name_of.call(eq.get("chu_dong", "")),
		name_of.call(eq.get("phong_thu", "")),
		name_of.call(eq.get("bi_dong", ""))
	]

	for ch in list_vbox.get_children():
		ch.queue_free()

	for gf_id in GameConfig.GONGFA_META.keys():
		var meta: Dictionary = GameConfig.GONGFA_META[gf_id]
		var is_learned := learned.has(gf_id)
		var lv := int(learned.get(gf_id, {}).get("level", 1))
		var idx := clampi(lv - 1, 0, 4)

		var row := HBoxContainer.new()
		row.custom_minimum_size = Vector2(0, 56)

		var tex := TextureRect.new()
		tex.custom_minimum_size = Vector2(44, 44)
		tex.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		if ResourceLoader.exists(str(meta["icon"])):
			tex.texture = load(str(meta["icon"]))
		row.add_child(tex)

		var info := Label.new()
		info.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		info.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		var slot_vn := "Chủ động" if meta["slot"] == "chu_dong" else ("Phòng thủ" if meta["slot"] == "phong_thu" else "Bị động")
		var mult_val := float(meta["mult"][idx]) * 100.0
		var mp_val := int(meta["mp"][idx])
		var cd_val := float(meta["cd"][idx])
		var state_txt := ("Cấp %d/5" % lv) if is_learned else "Chưa học"
		info.text = "%s (%s · %s) — Hệ số: %.0f%% | MP: %d | Hồi: %.1fs\n%s" % [
			str(meta["name"]), slot_vn, state_txt, mult_val, mp_val, cd_val, str(meta["desc"])
		]
		row.add_child(info)

		if is_learned:
			var eq_btn := Button.new()
			var equipped_now := str(eq.get(str(meta["slot"]), "")) == gf_id
			eq_btn.text = "Đang dùng" if equipped_now else "Trang bị"
			eq_btn.disabled = equipped_now
			var gid := gf_id
			eq_btn.pressed.connect(func(): _call_gf({"action": "equip", "gongfaId": gid}))
			row.add_child(eq_btn)

			var up_btn := Button.new()
			up_btn.text = "Nâng cấp" if lv < 5 else "Tối đa"
			up_btn.disabled = lv >= 5
			up_btn.pressed.connect(func(): _call_gf({"action": "upgrade", "gongfaId": gid}))
			row.add_child(up_btn)
		else:
			var book_id := "sach_" + gf_id
			var book_qty := int(inv.get(book_id, 0))
			var learn_btn := Button.new()
			learn_btn.text = "Học sách (%d)" % book_qty
			learn_btn.disabled = book_qty <= 0
			learn_btn.pressed.connect(func(): _call_gf({"action": "learn", "itemId": book_id}))
			row.add_child(learn_btn)

		list_vbox.add_child(row)

func _call_gf(payload: Dictionary) -> void:
	var res := await NetworkManager.call_rpc("gongfa_action", payload)
	if not res.get("ok", false):
		status_label.text = str(res.get("error", "Lỗi công pháp."))
		return
	GameState.apply_character_payload(res["data"]["character"])
	status_label.text = "Đã cập nhật công pháp!"
	refresh()
