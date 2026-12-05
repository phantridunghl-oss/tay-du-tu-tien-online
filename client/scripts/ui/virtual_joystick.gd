extends Control
## Virtual Joystick cảm ứng / chuột đặt ở góc dưới trái để điều khiển mượt trên cả Mobile & PC.

signal joystick_changed(direction: Vector2)

@export var max_radius: float = 46.0

var _dragging: bool = false
var _touch_index: int = -1
var _knob_offset: Vector2 = Vector2.ZERO

func _gui_input(event: InputEvent) -> void:
	if event is InputEventScreenTouch:
		if event.pressed and _touch_index == -1:
			_touch_index = event.index
			_dragging = true
			_update_knob(event.position)
			accept_event()
		elif not event.pressed and event.index == _touch_index:
			_reset_knob()
			accept_event()
	elif event is InputEventScreenDrag and event.index == _touch_index:
		_update_knob(event.position)
		accept_event()
	elif event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT:
		if event.pressed:
			_dragging = true
			_update_knob(event.position)
			accept_event()
		else:
			_reset_knob()
			accept_event()
	elif event is InputEventMouseMotion and _dragging:
		_update_knob(event.position)
		accept_event()

func _update_knob(local_pos: Vector2) -> void:
	var center := size * 0.5
	var delta := local_pos - center
	if delta.length() > max_radius:
		delta = delta.normalized() * max_radius
	_knob_offset = delta
	joystick_changed.emit(delta / max_radius)
	queue_redraw()

func _reset_knob() -> void:
	_dragging = false
	_touch_index = -1
	_knob_offset = Vector2.ZERO
	joystick_changed.emit(Vector2.ZERO)
	queue_redraw()

func _draw() -> void:
	var center := size * 0.5
	draw_circle(center, max_radius, Color(0.08, 0.14, 0.22, 0.55))
	draw_arc(center, max_radius, 0.0, TAU, 28, Color(0.42, 0.84, 0.78, 0.8), 2.5)
	draw_circle(center + _knob_offset, 20.0, Color(0.88, 0.78, 0.36, 0.85))
