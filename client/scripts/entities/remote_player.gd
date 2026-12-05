extends Node2D
## Đại diện người chơi khác trong cùng khu vực (đồng bộ di chuyển, ngoại hình, vũ khí và hành động).

@onready var visual: Node2D = $CharacterVisual

var user_id: String = ""
var target_pos: Vector2 = Vector2.ZERO
var _initialized: bool = false

func sync_from_snapshot(data: Dictionary) -> void:
	user_id = str(data.get("userId", ""))
	var next_pos := Vector2(float(data.get("x", 0)), float(data.get("y", 0)))
	if not _initialized:
		position = next_pos
		_initialized = true
	target_pos = next_pos
	visual.facing_dir = Vector2(float(data.get("dirX", 0)), float(data.get("dirY", 1)))
	visual.apply_data(data)

func _process(delta: float) -> void:
	if _initialized:
		position = position.lerp(target_pos, clampf(delta * 12.0, 0.0, 1.0))
