extends Control
## Hộp thoại xử lý mất kết nối thân thiện: thông báo dữ liệu nhân vật đã được bảo toàn
## trên máy chủ và cung cấp nút Thử kết nối lại hoặc Quay về màn hình đăng nhập.

signal return_to_login()

@onready var message_label: Label = $Center/Panel/VBox/MessageLabel
@onready var retry_btn: Button = $Center/Panel/VBox/Buttons/RetryBtn
@onready var logout_btn: Button = $Center/Panel/VBox/Buttons/LogoutBtn

func _ready() -> void:
	visible = false
	retry_btn.pressed.connect(_on_retry)
	logout_btn.pressed.connect(func():
		visible = false
		return_to_login.emit()
	)

func show_disconnect(reason: String) -> void:
	message_label.text = reason + "\nMọi vật phẩm, cấp độ và vị trí an toàn gần nhất của bạn đều đã lưu trên máy chủ."
	visible = true

func _on_retry() -> void:
	retry_btn.disabled = true
	await NetworkManager.attempt_reconnect()
	retry_btn.disabled = false
