extends Control
## Màn hình Đăng nhập / Đăng ký / Chọn máy chủ & Tải dữ liệu nhân vật.

signal login_ready()

@onready var server_select: OptionButton = $Center/Panel/VBox/ServerRow/ServerSelect
@onready var host_edit: LineEdit = $Center/Panel/VBox/CustomServerRow/HostEdit
@onready var port_edit: LineEdit = $Center/Panel/VBox/CustomServerRow/PortEdit
@onready var key_edit: LineEdit = $Center/Panel/VBox/CustomServerRow/KeyEdit
@onready var mode_tabs: TabBar = $Center/Panel/VBox/ModeTabs
@onready var email_edit: LineEdit = $Center/Panel/VBox/EmailEdit
@onready var password_edit: LineEdit = $Center/Panel/VBox/PasswordEdit
@onready var submit_btn: Button = $Center/Panel/VBox/ButtonsRow/SubmitBtn
@onready var demo_btn: Button = $Center/Panel/VBox/ButtonsRow/DemoBtn
@onready var status_label: Label = $Center/Panel/VBox/StatusLabel

var is_register_mode: bool = false

func _ready() -> void:
	server_select.clear()
	for preset in GameConfig.SERVER_PRESETS:
		server_select.add_item(str(preset["name"]))
	server_select.add_item("Tùy chỉnh máy chủ...")
	server_select.item_selected.connect(_on_server_selected)

	host_edit.text = GameConfig.nakama_host
	port_edit.text = str(GameConfig.nakama_port)
	key_edit.text = GameConfig.nakama_server_key

	mode_tabs.clear_tabs()
	mode_tabs.add_tab("Đăng nhập")
	mode_tabs.add_tab("Đăng ký tài khoản")
	mode_tabs.tab_changed.connect(_on_tab_changed)

	submit_btn.pressed.connect(_on_submit_pressed)
	demo_btn.pressed.connect(_on_demo_pressed)
	status_label.text = "Sẵn sàng kết nối tới máy chủ Nakama."

func _on_server_selected(idx: int) -> void:
	if idx < GameConfig.SERVER_PRESETS.size():
		var p: Dictionary = GameConfig.SERVER_PRESETS[idx]
		host_edit.text = str(p["host"])
		port_edit.text = str(p["port"])

func _on_tab_changed(tab: int) -> void:
	is_register_mode = (tab == 1)
	submit_btn.text = "Đăng ký & Bắt đầu" if is_register_mode else "Đăng nhập"
	status_label.text = "Mật khẩu đăng ký tối thiểu 8 ký tự gồm chữ và số." if is_register_mode else ""

func _on_submit_pressed() -> void:
	var host := host_edit.text.strip_edges()
	var port := int(port_edit.text)
	var skey := key_edit.text.strip_edges()
	GameConfig.save_connection_settings(host, port if port > 0 else 7350, false, skey)

	var email := email_edit.text.strip_edges()
	var pass_str := password_edit.text
	if email == "" or pass_str == "":
		status_label.text = "Vui lòng nhập đầy đủ Email và Mật khẩu."
		return

	submit_btn.disabled = true
	status_label.text = "Đang xác thực an toàn với máy chủ..."
	var auth := await NetworkManager.authenticate_email(email, pass_str, is_register_mode)
	submit_btn.disabled = false
	if not auth["ok"]:
		status_label.text = "Lỗi: " + str(auth.get("error", "Đăng nhập thất bại."))
		return

	password_edit.text = "" # Xóa ngay mật khẩu khỏi bộ nhớ UI sau khi xác thực
	await _load_character_and_enter()

func _on_demo_pressed() -> void:
	NetworkManager.start_offline_demo(email_edit.text.strip_edges())
	await _load_character_and_enter()

func _load_character_and_enter() -> void:
	status_label.text = "Đang tải dữ liệu nhân vật từ máy chủ..."
	var res := await NetworkManager.call_rpc("character_get", {})
	if not res.get("ok", false):
		status_label.text = "Không tải được nhân vật: " + str(res.get("error", ""))
		return
	var data: Dictionary = res.get("data", {})
	GameState.apply_character_payload(data)
	login_ready.emit()
