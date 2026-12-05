extends CharacterBody2D
## Điều khiển nhân vật người chơi chính (WASD / Mũi tên / Virtual Joystick Mobile).
## Gửi vị trí lên máy chủ ở 10Hz và phát gói tin đánh thường / né tránh / kỹ năng / công pháp.

signal interact_requested(near_target: Dictionary)

@onready var visual: Node2D = $CharacterVisual
@onready var camera: Camera2D = $Camera2D

var joystick_dir: Vector2 = Vector2.ZERO
var aim_dir: Vector2 = Vector2(1, 0)
var move_send_timer: float = 0.0
var zone_bounds: Vector2 = Vector2(1800, 1200)
var near_interactable: Dictionary = {}

func _ready() -> void:
	GameState.profile_updated.connect(_on_profile_updated)
	_refresh_visual()

func _on_profile_updated(_p: Dictionary, _s: Dictionary) -> void:
	_refresh_visual()

func _refresh_visual() -> void:
	if visual == null or GameState.profile.is_empty():
		return
	visual.apply_data({
		"name": GameState.profile.get("name", "Tán Tu"),
		"level": GameState.profile.get("level", 1),
		"appearance": GameState.profile.get("appearance", {}),
		"weaponId": GameState.get_equipped_weapon_id(),
		"stance": GameState.profile.get("stance", "tieu_tuong")
	})

func _physics_process(delta: float) -> void:
	var dir := Vector2.ZERO
	if joystick_dir.length() > 0.15:
		dir = joystick_dir.normalized()
	else:
		dir.x = Input.get_axis("move_left", "move_right")
		dir.y = Input.get_axis("move_up", "move_down")
		if dir.length() > 1.0:
			dir = dir.normalized()

	var spd := float(GameState.stats.get("spd", 100)) * 2.1
	if GameState.get_equipped_weapon_id() == "nhu_y_kim_co_bong":
		var st := str(GameState.profile.get("stance", "tieu_tuong"))
		spd *= (1.25 if st == "tieu_tuong" else 0.92)

	velocity = dir * spd
	move_and_slide()
	position.x = clampf(position.x, 40.0, zone_bounds.x - 40.0)
	position.y = clampf(position.y, 40.0, zone_bounds.y - 40.0)

	if dir.length() > 0.05:
		aim_dir = dir
		visual.facing_dir = aim_dir
		visual.queue_redraw()

	move_send_timer += delta
	if move_send_timer >= 0.1:
		move_send_timer = 0.0
		NetworkManager.send_match_data(GameConfig.OPCODES["MOVE"], {
			"x": position.x,
			"y": position.y,
			"dirX": aim_dir.x,
			"dirY": aim_dir.y
		})

func _unhandled_input(event: InputEvent) -> void:
	if get_viewport().gui_get_focus_owner() is LineEdit:
		return
	if event.is_action_pressed("basic_attack"):
		trigger_basic_attack()
	elif event.is_action_pressed("dodge"):
		trigger_dodge()
	elif event.is_action_pressed("switch_stance"):
		trigger_switch_stance()
	elif event.is_action_pressed("interact") and not near_interactable.is_empty():
		interact_requested.emit(near_interactable)
	elif event is InputEventMouseButton and event.pressed and event.button_index == MOUSE_BUTTON_LEFT:
		var world_mouse := get_global_mouse_position()
		aim_dir = (world_mouse - position).normalized()
		if aim_dir.length() > 0.01:
			visual.facing_dir = aim_dir
		trigger_basic_attack()

func trigger_basic_attack() -> void:
	visual.trigger_attack_anim()
	NetworkManager.send_match_data(GameConfig.OPCODES["BASIC_ATTACK"], {
		"dirX": aim_dir.x,
		"dirY": aim_dir.y
	})

func trigger_dodge() -> void:
	var d := aim_dir if aim_dir.length() > 0.01 else Vector2(1, 0)
	position += d * 90.0
	NetworkManager.send_match_data(GameConfig.OPCODES["DODGE"], {
		"dirX": d.x,
		"dirY": d.y
	})

func trigger_switch_stance() -> void:
	NetworkManager.send_match_data(GameConfig.OPCODES["SWITCH_STANCE"], {})

func trigger_gongfa(gongfa_id: String) -> void:
	if gongfa_id == "":
		return
	var target_pos := position + aim_dir * 130.0
	NetworkManager.send_match_data(GameConfig.OPCODES["USE_GONGFA"], {
		"gongfaId": gongfa_id,
		"targetX": target_pos.x,
		"targetY": target_pos.y
	})

func trigger_weapon_skill(skill_id: String) -> void:
	if skill_id == "":
		return
	var target_pos := position + aim_dir * 130.0
	NetworkManager.send_match_data(GameConfig.OPCODES["USE_SKILL"], {
		"skillId": skill_id,
		"targetX": target_pos.x,
		"targetY": target_pos.y
	})
