extends Control
## Nhiệm vụ & Con Đường Tu Tiên:
## - Hội thoại hướng dẫn Thái Bạch Kim Tinh tại Thiên Cung
## - Chọn 1 trong 3 hướng khởi đầu (Kiếm tu / Pháp tu / Hộ pháp) + 1 trong 6 công pháp cơ bản
##   (Ghi chú rõ: nhân vật không bị khóa vĩnh viễn vào lựa chọn ban đầu)
## - Trả nhiệm vụ hoàn thành (ví dụ Khảo Nghiệm Hoa Quả Sơn nhận Kiếm Sắt).

@onready var close_btn: Button = $Center/Panel/VBox/Header/CloseBtn
@onready var desc_label: Label = $Center/Panel/VBox/DescLabel
@onready var path_box: VBoxContainer = $Center/Panel/VBox/PathBox
@onready var path_opt: OptionButton = $Center/Panel/VBox/PathBox/PathRow/PathOpt
@onready var gf_opt: OptionButton = $Center/Panel/VBox/PathBox/GfRow/GfOpt
@onready var confirm_path_btn: Button = $Center/Panel/VBox/PathBox/ConfirmPathBtn
@onready var quest_list: VBoxContainer = $Center/Panel/VBox/QuestList
@onready var status_label: Label = $Center/Panel/VBox/StatusLabel

const PATH_IDS := ["kiem_tu", "phap_tu", "ho_phap"]
const BASIC_SIX_IDS := ["kiem_khi", "hoa_cau_thuat", "bang_tien", "loi_quang", "ho_the_kim_quang", "chuong_an"]

func _ready() -> void:
	visible = false
	close_btn.pressed.connect(func(): visible = false)

	path_opt.clear()
	for pid in PATH_IDS:
		path_opt.add_item("%s — %s" % [GameConfig.PATH_META[pid]["name"], GameConfig.PATH_META[pid]["desc"]])
	gf_opt.clear()
	for gid in BASIC_SIX_IDS:
		gf_opt.add_item("%s — %s" % [GameConfig.GONGFA_META[gid]["name"], GameConfig.GONGFA_META[gid]["desc"]])

	confirm_path_btn.pressed.connect(_on_confirm_path)
	GameState.profile_updated.connect(func(_p, _s): if visible: refresh())

func open_panel() -> void:
	visible = true
	status_label.text = ""
	refresh()

func refresh() -> void:
	if GameState.profile.is_empty():
		return
	var cur_path = GameState.profile.get("path", null)
	var needs_path := (cur_path == null or str(cur_path) == "" or str(cur_path) == "null")
	path_box.visible = needs_path
	if needs_path:
		desc_label.text = "Thái Bạch Kim Tinh: \"Chào mừng đạo hữu tới Thiên Cung! Hãy hoàn thành hướng dẫn và chọn hướng khởi đầu Con Đường Tu Tiên (sau này vẫn có thể học thêm toàn bộ công pháp khác).\""
	else:
		var p_name := str(GameConfig.PATH_META.get(str(cur_path), {}).get("name", str(cur_path)))
		desc_label.text = "Hướng tu tiên hiện tại: %s. Có thể học thêm các công pháp khác qua nhiệm vụ, Boss hoặc sách kỹ năng." % p_name

	for ch in quest_list.get_children():
		ch.queue_free()

	var active: Dictionary = GameState.profile.get("quests", {}).get("active", {})
	for q_id in active.keys():
		var pr: Dictionary = active[q_id].get("progress", {})
		var row := HBoxContainer.new()
		var lbl := Label.new()
		lbl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		if q_id == "q_hoa_qua_son_1":
			var k := int(pr.get("kill_yeu_lang", 0))
			var c := int(pr.get("collect_linh_thiet", 0))
			lbl.text = "Khảo Nghiệm Hoa Quả Sơn: Yêu Lang %d/5, Linh Thiết %d/3 (Thưởng: Kiếm Sắt + Sách Hỏa Cầu Thuật)" % [k, c]
			row.add_child(lbl)
			var claim_btn := Button.new()
			claim_btn.text = "Nhận thưởng"
			claim_btn.disabled = (k < 5 or c < 3)
			claim_btn.pressed.connect(func(): _claim_quest("q_hoa_qua_son_1"))
			row.add_child(claim_btn)
		else:
			lbl.text = "Nhiệm vụ: " + str(q_id)
			row.add_child(lbl)
		quest_list.add_child(row)

func _on_confirm_path() -> void:
	var pid := PATH_IDS[path_opt.selected]
	var gid := BASIC_SIX_IDS[gf_opt.selected]
	confirm_path_btn.disabled = true
	var res := await NetworkManager.call_rpc("quest_action", {"action": "choose_path", "pathId": pid, "gongfaId": gid})
	confirm_path_btn.disabled = false
	if not res.get("ok", false):
		status_label.text = str(res.get("error", "Lỗi chọn hướng tu tiên."))
		return
	GameState.apply_character_payload(res["data"]["character"])
	status_label.text = "Đã lĩnh ngộ Con Đường Tu Tiên và mở nhiệm vụ Hoa Quả Sơn!"
	refresh()

func _claim_quest(q_id: String) -> void:
	var res := await NetworkManager.call_rpc("quest_action", {"action": "claim", "questId": q_id})
	if not res.get("ok", false):
		status_label.text = str(res.get("error", "Chưa đủ điều kiện nhận thưởng."))
		return
	GameState.apply_character_payload(res["data"]["character"])
	status_label.text = "Hoàn thành nhiệm vụ! Đã nhận Kiếm Sắt và phần thưởng."
	refresh()
