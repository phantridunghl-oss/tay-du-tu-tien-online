extends Control
## Lò Rèn Tiên Giới:
## - 4 ô nguyên liệu quanh trang bị chính
## - Nâng cấp chuỗi vũ khí cơ bản (Gậy Gỗ -> Kiếm Huyền Thoại)
## - Rèn & nâng 5 cấp × 5 sao (+ Phúc Duyên) cho Kim Cô Bổng / Nỏ Liên Châu
## - Đổi 10 mảnh hiếm thành 1 nguyên liệu hoàn chỉnh & hiển thị Tru Tiên Tứ Kiếm (Sắp có).

@onready var close_btn: Button = $Center/Panel/VBox/Header/CloseBtn
@onready var info_label: Label = $Center/Panel/VBox/InfoLabel
@onready var mat_grid: GridContainer = $Center/Panel/VBox/MatGrid
@onready var upgrade_chain_btn: Button = $Center/Panel/VBox/Actions/UpgradeChainBtn
@onready var craft_kcb_btn: Button = $Center/Panel/VBox/Actions/CraftKcbBtn
@onready var craft_nlc_btn: Button = $Center/Panel/VBox/Actions/CraftNlcBtn
@onready var star_btn: Button = $Center/Panel/VBox/Actions/StarBtn
@onready var tier_btn: Button = $Center/Panel/VBox/Actions/TierBtn
@onready var exchange_pv_btn: Button = $Center/Panel/VBox/ExchangeRow/ExchangePvBtn
@onready var exchange_dh_btn: Button = $Center/Panel/VBox/ExchangeRow/ExchangeDhBtn
@onready var tru_tien_label: Label = $Center/Panel/VBox/TruTienLabel
@onready var status_label: Label = $Center/Panel/VBox/StatusLabel

func _ready() -> void:
	visible = false
	close_btn.pressed.connect(func(): visible = false)
	upgrade_chain_btn.pressed.connect(func(): _do_forge("upgrade_basic_chain", {"weaponId": GameState.get_equipped_weapon_id()}))
	craft_kcb_btn.pressed.connect(func(): _do_forge("craft_mythic", {"weaponId": "nhu_y_kim_co_bong"}))
	craft_nlc_btn.pressed.connect(func(): _do_forge("craft_mythic", {"weaponId": "no_lien_chau"}))
	star_btn.pressed.connect(func(): _do_forge("upgrade_mythic_star", {"weaponId": GameState.get_equipped_weapon_id()}))
	tier_btn.pressed.connect(func(): _do_forge("upgrade_mythic_tier", {"weaponId": GameState.get_equipped_weapon_id()}))
	exchange_pv_btn.pressed.connect(func(): _do_forge("exchange_shards", {"shardId": "manh_phuong_vu"}))
	exchange_dh_btn.pressed.connect(func(): _do_forge("exchange_shards", {"shardId": "manh_dinh_hai_than_thiet"}))
	GameState.profile_updated.connect(func(_p, _s): if visible: refresh())

func open_panel() -> void:
	visible = true
	status_label.text = ""
	refresh()

func refresh() -> void:
	if GameState.profile.is_empty():
		return
	var w_id := GameState.get_equipped_weapon_id()
	var w_meta: Dictionary = GameConfig.WEAPON_META.get(w_id, {"name": w_id, "atk": 0})
	var w_state: Dictionary = GameState.profile.get("weapons", {}).get(w_id, {"level": 1, "stars": 0, "luck": 0})
	info_label.text = "Trang bị chính: %s | Cấp %d (%d/5 sao) | Phúc Duyên: %d/100 | Vàng: %d" % [
		str(w_meta.get("name", w_id)),
		int(w_state.get("level", 1)),
		int(w_state.get("stars", 0)),
		int(w_state.get("luck", 0)),
		int(GameState.profile.get("gold", 0))
	]

	for ch in mat_grid.get_children():
		ch.queue_free()
	var core_mats := ["linh_thiet", "hoa_tinh", "huyen_thiet", "tu_kim_sa"]
	for m_id in core_mats:
		var lbl := Label.new()
		var im: Dictionary = GameConfig.ITEM_META.get(m_id, {"name": m_id})
		lbl.text = "• %s: %d" % [str(im["name"]), GameState.get_material_count(m_id)]
		mat_grid.add_child(lbl)

	var is_mythic := (w_id == "nhu_y_kim_co_bong" or w_id == "no_lien_chau")
	upgrade_chain_btn.disabled = is_mythic or w_id == "kiem_huyen_thoai"
	star_btn.disabled = not is_mythic
	tier_btn.disabled = not is_mythic
	tru_tien_label.text = "Tru Tiên Tứ Kiếm (Tru Tiên · Lục Tiên · Hãm Tiên · Tuyệt Tiên): Nội dung sắp có (Coming Soon)"

func _do_forge(action: String, params: Dictionary) -> void:
	params["action"] = action
	status_label.text = "Đang rèn..."
	var res := await NetworkManager.call_rpc("forge_upgrade", params)
	if not res.get("ok", false):
		status_label.text = "Thất bại: " + str(res.get("error", ""))
		return
	var data: Dictionary = res.get("data", {})
	if data.has("character"):
		GameState.apply_character_payload(data["character"])
	NetworkManager.send_match_data(GameConfig.OPCODES["INTERACT"], {"type": "sync_profile"})
	var act_res: Dictionary = data.get("actionResult", {})
	if act_res.has("message"):
		status_label.text = str(act_res["message"])
	else:
		status_label.text = "Rèn thành công! Chỉ số và vũ khí trên tay đã cập nhật."
	refresh()
