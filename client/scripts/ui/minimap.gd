extends Control
## Bản đồ nhỏ (Minimap) góc trên phải hiển thị vị trí người chơi, người chơi khác, quái/Boss, NPC và cổng.

var zone_size: Vector2 = Vector2(1800, 1200)
var npcs: Array = []
var portals: Array = []

func _process(_delta: float) -> void:
	queue_redraw()

func _draw() -> void:
	draw_rect(Rect2(Vector2.ZERO, size), Color(0.06, 0.10, 0.16, 0.85))
	draw_rect(Rect2(Vector2.ZERO, size), Color(0.82, 0.68, 0.28, 0.9), false, 2.0)

	var z_def: Dictionary = GameState.current_zone_def
	var zw := float(z_def.get("width", zone_size.x))
	var zh := float(z_def.get("height", zone_size.y))
	if zw <= 0.0: zw = 1800.0
	if zh <= 0.0: zh = 1200.0

	var scale_x := (size.x - 10.0) / zw
	var scale_y := (size.y - 10.0) / zh
	var pad := Vector2(5.0, 5.0)

	for pt in portals:
		var p := pad + Vector2(float(pt.get("x", 0)) * scale_x, float(pt.get("y", 0)) * scale_y)
		draw_circle(p, 4.0, Color(0.35, 0.92, 1.0))

	for npc in npcs:
		var n := pad + Vector2(float(npc.get("x", 0)) * scale_x, float(npc.get("y", 0)) * scale_y)
		draw_rect(Rect2(n - Vector2(2.5, 2.5), Vector2(5, 5)), Color(0.95, 0.84, 0.30))

	var snap: Dictionary = GameState.latest_snapshot
	for en in snap.get("enemies", []):
		if not bool(en.get("alive", true)):
			continue
		var ep := pad + Vector2(float(en.get("x", 0)) * scale_x, float(en.get("y", 0)) * scale_y)
		var r := 4.5 if str(en.get("tier", "normal")) == "boss" else 2.5
		draw_circle(ep, r, Color(0.96, 0.28, 0.24))

	for pl in snap.get("players", []):
		var pp := pad + Vector2(float(pl.get("x", 0)) * scale_x, float(pl.get("y", 0)) * scale_y)
		var is_me := str(pl.get("userId", "")) == GameState.user_id
		draw_circle(pp, 4.0 if is_me else 3.0, Color(0.32, 0.95, 0.56) if is_me else Color(0.55, 0.78, 1.0))
