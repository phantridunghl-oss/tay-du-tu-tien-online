extends Control
## Màn hình Tạo Nhân Vật: tên, giới tính, màu tóc, màu trang phục (mặc định xanh Tán Tu), khuôn mặt 2D
## kèm xem trước nhân vật trực tiếp và hiển thị chỉ số cân bằng cấp 1.

signal character_created()

@onready var name_edit: LineEdit = $Center/Panel/HBox/Form/NameEdit
@onready var gender_opt: OptionButton = $Center/Panel/HBox/Form/GenderRow/GenderOpt
@onready var hair_opt: OptionButton = $Center/Panel/HBox/Form/HairRow/HairOpt
@onready var outfit_opt: OptionButton = $Center/Panel/HBox/Form/OutfitRow/OutfitOpt
@onready var face_opt: OptionButton = $Center/Panel/HBox/Form/FaceRow/FaceOpt
@onready var stats_label: Label = $Center/Panel/HBox/Form/StatsLabel
@onready var create_btn: Button = $Center/Panel/HBox/Form/CreateBtn
@onready var error_label: Label = $Center/Panel/HBox/Form/ErrorLabel
@onready var preview_visual: Node2D = $Center/Panel/HBox/PreviewBox/PreviewHolder/CharacterVisual

const HAIR_NAMES := ["Nâu Hạt Dẻ", "Đen Huyền", "Nâu Đồng", "Bạch Ngân", "Lam Hải", "Đỏ Thẫm"]
const OUTFIT_NAMES := ["Xanh Ngọc Tán Tu (Mặc định)", "Lam Hải", "Chu Sa", "Tử Hà", "Hoàng Kim", "Huyền Thiết"]
const FACE_NAMES := ["Tươi Cười", "Điềm Tĩnh", "Kiên Nghị", "Ngạc Nhiên"]

func _ready() -> void:
	gender_opt.clear()
	gender_opt.add_item("Nam", 0)
	gender_opt.add_item("Nữ", 1)

	hair_opt.clear()
	for i in range(HAIR_NAMES.size()):
		hair_opt.add_item(HAIR_NAMES[i], i)

	outfit_opt.clear()
	for i in range(OUTFIT_NAMES.size()):
		outfit_opt.add_item(OUTFIT_NAMES[i], i)

	face_opt.clear()
	for i in range(FACE_NAMES.size()):
		face_opt.add_item(FACE_NAMES[i], i)

	gender_opt.item_selected.connect(_update_preview)
	hair_opt.item_selected.connect(_update_preview)
	outfit_opt.item_selected.connect(_update_preview)
	face_opt.item_selected.connect(_update_preview)
	name_edit.text_changed.connect(func(_t): _update_preview(0))
	create_btn.pressed.connect(_on_create_pressed)

	stats_label.text = "Khởi đầu tại Thiên Cung (Cấp 1 - Luyện Khí Tầng 1)\nHP: 100 | Linh lực: 50 | Công gốc: 5 | Phòng: 2 | Tốc độ: 100\nVũ khí mặc định: Gậy Gỗ (+5 sát thương)"
	preview_visual.scale_factor = 2.2
	preview_visual.show_overhead_ui = false
	_update_preview(0)

func _build_input() -> Dictionary:
	return {
		"name": name_edit.text.strip_edges(),
		"gender": "nu" if gender_opt.selected == 1 else "nam",
		"hairColor": GameConfig.HAIR_COLORS[hair_opt.selected],
		"outfitColor": GameConfig.OUTFIT_COLORS[outfit_opt.selected],
		"faceId": face_opt.selected + 1
	}

func _update_preview(_idx: int) -> void:
	var inp := _build_input()
	preview_visual.apply_data({
		"name": inp["name"] if inp["name"] != "" else "Tán Tu",
		"level": 1,
		"appearance": inp,
		"weaponId": "gay_go"
	})

func _on_create_pressed() -> void:
	var inp := _build_input()
	if str(inp["name"]).length() < 2:
		error_label.text = "Tên nhân vật phải có ít nhất 2 ký tự."
		return
	create_btn.disabled = true
	error_label.text = "Đang khởi tạo nhân vật trên máy chủ..."
	var res := await NetworkManager.call_rpc("character_create", inp)
	create_btn.disabled = false
	if not res.get("ok", false):
		error_label.text = str(res.get("error", "Không thể tạo nhân vật."))
		return
	GameState.apply_character_payload(res.get("data", {}))
	character_created.emit()
