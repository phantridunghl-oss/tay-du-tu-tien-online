extends Node2D
## Quản lý hiệu ứng hình ảnh 2D cho 6 Công pháp, kỹ năng vũ khí, cảnh báo Boss và số sát thương bay nổi.

var effects: Array = []

func spawn_slash(pos: Vector2, target_pos: Vector2, color: Color, radius: float = 55.0) -> void:
	var angle := (target_pos - pos).angle()
	effects.append({
		"kind": "slash",
		"pos": pos,
		"angle": angle,
		"radius": radius,
		"color": color,
		"life": 0.28,
		"max_life": 0.28
	})

func spawn_gongfa_vfx(gongfa_id: String, origin: Vector2, target: Vector2, radius: float = 80.0) -> void:
	match gongfa_id:
		"kiem_khi":
			effects.append({"kind": "beam", "from": origin, "to": target, "color": Color(0.32, 0.84, 1.0), "life": 0.35, "max_life": 0.35})
		"hoa_cau_thuat":
			effects.append({"kind": "explosion", "pos": target, "radius": radius, "color": Color(1.0, 0.45, 0.14), "life": 0.45, "max_life": 0.45})
		"bang_tien":
			effects.append({"kind": "beam", "from": origin, "to": target, "color": Color(0.56, 0.9, 1.0), "life": 0.35, "max_life": 0.35})
		"loi_quang":
			effects.append({"kind": "lightning", "pos": target, "radius": radius, "color": Color(1.0, 0.88, 0.24), "life": 0.4, "max_life": 0.4})
		"ho_the_kim_quang":
			effects.append({"kind": "ring", "pos": origin, "radius": 44.0, "color": Color(0.32, 0.86, 0.56), "life": 0.55, "max_life": 0.55})
		"chuong_an":
			effects.append({"kind": "explosion", "pos": target, "radius": radius, "color": Color(0.68, 0.42, 1.0), "life": 0.4, "max_life": 0.4})
		_:
			effects.append({"kind": "ring", "pos": target, "radius": radius, "color": Color(1.0, 0.85, 0.35), "life": 0.4, "max_life": 0.4})

func spawn_floating_text(pos: Vector2, text: String, color: Color = Color(1.0, 0.92, 0.45)) -> void:
	effects.append({
		"kind": "text",
		"pos": pos + Vector2(randf_range(-14.0, 14.0), -28.0),
		"text": text,
		"color": color,
		"life": 0.75,
		"max_life": 0.75
	})

func spawn_chest_burst(pos: Vector2, tier: String = "common") -> void:
	var col := Color(0.98, 0.82, 0.28)
	if tier == "rare":
		col = Color(0.36, 0.84, 1.0)
	elif tier == "epic":
		col = Color(0.86, 0.45, 1.0)
	effects.append({"kind": "ring", "pos": pos, "radius": 62.0, "color": col, "life": 0.65, "max_life": 0.65})
	for i in range(10):
		var ang := (TAU / 10.0) * float(i) + randf_range(-0.2, 0.2)
		var spd := randf_range(55.0, 120.0)
		effects.append({
			"kind": "spark",
			"pos": pos,
			"vel": Vector2(cos(ang), sin(ang)) * spd,
			"color": col,
			"life": 0.55,
			"max_life": 0.55
		})

func _process(delta: float) -> void:
	if effects.is_empty():
		return
	var next: Array = []
	for ef in effects:
		ef["life"] -= delta
		if ef["kind"] == "text":
			ef["pos"] += Vector2(0, -34.0 * delta)
		elif ef["kind"] == "spark":
			ef["pos"] += ef["vel"] * delta
			ef["vel"] *= 0.94
		if ef["life"] > 0.0:
			next.append(ef)
	effects = next
	queue_redraw()

func _draw() -> void:
	var font := ThemeDB.fallback_font
	for ef in effects:
		var alpha := clampf(float(ef["life"]) / float(ef["max_life"]), 0.0, 1.0)
		var col: Color = ef["color"]
		col.a = alpha
		match ef["kind"]:
			"slash":
				var a: float = ef["angle"]
				draw_arc(ef["pos"], ef["radius"], a - 0.9, a + 0.9, 14, col, 6.0)
			"beam":
				draw_line(ef["from"], ef["to"], col, 6.0)
				draw_circle(ef["to"], 12.0 * (1.2 - alpha * 0.4), col)
			"explosion":
				var fill := col
				fill.a = alpha * 0.32
				draw_circle(ef["pos"], ef["radius"] * (1.0 - alpha * 0.2), fill)
				draw_arc(ef["pos"], ef["radius"], 0.0, TAU, 24, col, 3.0)
			"lightning":
				var p: Vector2 = ef["pos"]
				var pts := PackedVector2Array([p + Vector2(-8, -140), p + Vector2(12, -75), p + Vector2(-10, -40), p])
				draw_polyline(pts, col, 4.5)
				draw_arc(p, ef["radius"] * 0.75, 0.0, TAU, 20, col, 2.5)
			"ring":
				draw_arc(ef["pos"], ef["radius"] * (1.3 - alpha * 0.3), 0.0, TAU, 24, col, 3.5)
			"spark":
				draw_circle(ef["pos"], 4.0 * alpha + 1.5, col)
			"text":
				draw_string(font, ef["pos"], str(ef["text"]), HORIZONTAL_ALIGNMENT_CENTER, -1, 15, col)
