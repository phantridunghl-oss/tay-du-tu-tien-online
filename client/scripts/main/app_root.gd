extends Node
## Điều phối luồng màn hình chính:
## Đăng nhập -> Tạo nhân vật (nếu chưa có) -> Thế giới Game (Thiên Cung / vị trí an toàn gần nhất).
## Xử lý mất kết nối toàn cục thân thiện qua ReconnectModal.

const LOGIN_SCENE := preload("res://scenes/ui/LoginScreen.tscn")
const CREATE_SCENE := preload("res://scenes/ui/CharacterCreateScreen.tscn")
const WORLD_SCENE := preload("res://scenes/world/GameWorld.tscn")

@onready var scene_host: Control = $SceneHost
@onready var overlay_layer: CanvasLayer = $OverlayLayer

var _current_scene: Node = null
var _reconnect_modal: Control = null

func _ready() -> void:
	NetworkManager.connection_lost.connect(_on_connection_lost)
	NetworkManager.reconnected.connect(_on_reconnected)
	if overlay_layer.has_node("ReconnectModal"):
		_reconnect_modal = overlay_layer.get_node("ReconnectModal")
		if _reconnect_modal.has_signal("return_to_login"):
			_reconnect_modal.return_to_login.connect(_show_login)
	_show_login()

func _clear_current() -> void:
	if _current_scene != null:
		_current_scene.queue_free()
		_current_scene = null

func _show_login() -> void:
	_clear_current()
	GameState.reset_session()
	if _reconnect_modal:
		_reconnect_modal.visible = false
	var login := LOGIN_SCENE.instantiate()
	scene_host.add_child(login)
	_current_scene = login
	login.login_ready.connect(_on_login_ready)

func _on_login_ready() -> void:
	if GameState.has_character:
		await _enter_world()
	else:
		_show_character_create()

func _show_character_create() -> void:
	_clear_current()
	var cc := CREATE_SCENE.instantiate()
	scene_host.add_child(cc)
	_current_scene = cc
	cc.character_created.connect(_on_character_created)

func _on_character_created() -> void:
	await _enter_world()

func _enter_world() -> void:
	_clear_current()
	var world := WORLD_SCENE.instantiate()
	scene_host.add_child(world)
	_current_scene = world
	# Khi đăng nhập trên thiết bị khác, tải lại đúng vị trí an toàn gần nhất (mặc định Thiên Cung)
	var start_zone := str(GameState.profile.get("lastSafeZone", "thien_cung"))
	await world.start_in_zone(start_zone)

func _on_connection_lost(reason: String) -> void:
	if _reconnect_modal and _reconnect_modal.has_method("show_disconnect"):
		_reconnect_modal.show_disconnect(reason)

func _on_reconnected() -> void:
	if _reconnect_modal:
		_reconnect_modal.visible = false
