extends Node2D
## Vẽ quái vật & Boss phong cách 2D hình khối dễ nhận biết từ xa,
## hiển thị thanh máu, trạng thái khống chế và cảnh báo kỹ năng Boss trên mặt đất.

var enemy_id: String = ""
var template_id: String = "yeu_lang"
var enemy_name: String = "Yêu Lang"
var tier: String = "normal"
var level_num: int = 1
var hp: int = 45
var max_hp: int = 45
var alive: bool = true
var submerged: bool = false
var stunned: bool = false
var slowed: bool = false
var burning: bool = false
var telegraph: Variant = null
var target_pos: Vector2 = Vector2.ZERO
var _initialized: bool = false

func sync_from_snapshot(data: Dictionary) -> void:
	enemy_id = str(data.get("id", ""))
	template_id = str(data.get("templateId", "yeu_lang"))
	enemy_name = str(data.get("name", "Quái"))
	tier = str(data.get("tier", "normal"))
	level_num = int(data.get("level", 1))
	hp = int(data.get("hp", 1))
	max_hp = maxi(1, int(data.get("maxHp", 1)))
	alive = bool(data.get("alive", true))
	submerged = bool(data.get("submerged", false))
	stunned = bool(data.get("stunned", false))
	slowed = bool(data.get("slowed", false))
	burning = bool(data.get("burning", false))
	telegraph = data.get("telegraph", null)

	visible = alive
	var next_pos := Vector2(float(data.get("x", 0)), float(data.get("y", 0)))
	if not _initialized:
		position = next_pos
		_initialized = true
	target_pos = next_pos
	queue_redraw()

func _process(delta: float) -> void:
	if not alive:
		return
	if _initialized:
		position = position.lerp(target_pos, clampf(delta * 10.0, 0.0, 1.0))
	if telegraph != null or stunned:
		queue_redraw()

func _draw() -> void:
	if not alive:
		return

	# Cảnh báo kỹ năng Boss trên mặt đất (vòng đỏ-hổ phách lan tỏa rõ ràng)
	if typeof(telegraph) == TYPE_DICTIONARY:
		var tg: Dictionary = telegraph
		var tg_local := Vector2(float(tg.get("x", position.x)), float(tg.get("y", position.y))) - position
		var r := float(tg.get("radius", 180.0))
		draw_circle(tg_local, r, Color(0.96, 0.22, 0.16, 0.24))
		draw_arc(tg_local, r, 0.0, TAU, 36, Color(1.0, 0.36, 0.20, 0.95), 4.0)
		var pulse_r := fmod(float(Time.get_ticks_msec()) * 0.18, r)
		draw_arc(tg_local, pulse_r, 0.0, TAU, 28, Color(1.0, 0.80, 0.25, 0.8), 2.5)

	var body_scale := 1.75 if tier == "boss" else (1.3 if tier == "elite" else 1.0)
	draw_circle(Vector2(0, 18 * body_scale), 18 * body_scale, Color(0, 0, 0, 0.3))

	if submerged:
		# Sa Yêu ẩn dưới cát: hiện gợn cát đồng tâm
		draw_arc(Vector2.ZERO, 20.0, 0.0, TAU, 20, Color(0.88, 0.76, 0.36), 3.0)
		draw_arc(Vector2.ZERO, 11.0, 0.0, TAU, 16, Color(0.24, 0.78, 0.72), 2.5)
	else:
		_draw_template_shape(body_scale)

	# Hiệu ứng trạng thái làm chậm / thiêu đốt / choáng
	if slowed:
		draw_arc(Vector2.ZERO, 24 * body_scale, 0.0, TAU, 20, Color(0.45, 0.86, 1.0, 0.85), 2.5)
	if burning:
		draw_arc(Vector2.ZERO, 26 * body_scale, 0.0, TAU, 20, Color(1.0, 0.50, 0.16, 0.85), 2.5)
	if stunned:
		var ang := float(Time.get_ticks_msec()) * 0.006
		for i in range(3):
			var sp := Vector2(cos(ang + float(i) * 2.1) * 14.0, -28 * body_scale + sin(ang + float(i) * 2.1) * 5.0)
			draw_circle(sp, 3.5, Color(1.0, 0.88, 0.24))

	# Thanh máu & tên quái/Boss
	var bar_w := 52.0 * (1.5 if tier == "boss" else 1.0)
	var bar_y := -34.0 * body_scale
	draw_rect(Rect2(-bar_w * 0.5, bar_y, bar_w, 6), Color(0.08, 0.08, 0.10, 0.88))
	var ratio := clampf(float(hp) / float(max_hp), 0.0, 1.0)
	var hp_col := Color(0.95, 0.25, 0.25) if tier == "boss" else Color(0.92, 0.42, 0.24)
	draw_rect(Rect2(-bar_w * 0.5 + 1, bar_y + 1, (bar_w - 2) * ratio, 4), hp_col)
	var font := ThemeDB.fallback_font
	draw_string(font, Vector2(-60, bar_y - 4), "%s (Lv.%d)" % [enemy_name, level_num], HORIZONTAL_ALIGNMENT_CENTER, 120, 11, Color(1.0, 0.90, 0.82))

func _draw_template_shape(s: float) -> void:
	draw_set_transform(Vector2.ZERO, 0.0, Vector2(s, s))
	match template_id:
		"yeu_lang":
			# Sói xám bạc tai nhọn & đuôi tam giác
			draw_polygon(PackedVector2Array([Vector2(-16, 6), Vector2(-26, 14), Vector2(-12, 16)]), PackedColorArray([Color(0.55, 0.60, 0.68)]))
			draw_circle(Vector2(0, 2), 14.0, Color(0.58, 0.64, 0.72))
			draw_polygon(PackedVector2Array([Vector2(-11, -8), Vector2(-7, -20), Vector2(-2, -10)]), PackedColorArray([Color(0.42, 0.48, 0.56)]))
			draw_polygon(PackedVector2Array([Vector2(11, -8), Vector2(7, -20), Vector2(2, -10)]), PackedColorArray([Color(0.42, 0.48, 0.56)]))
			draw_circle(Vector2(-5, -1), 2.2, Color(0.98, 0.34, 0.26))
			draw_circle(Vector2(5, -1), 2.2, Color(0.98, 0.34, 0.26))
		"hoa_diem_yeu":
			draw_circle(Vector2(0, 2), 15.0, Color(0.86, 0.28, 0.14))
			draw_polygon(PackedVector2Array([Vector2(-12, -4), Vector2(0, -24), Vector2(12, -4)]), PackedColorArray([Color(1.0, 0.62, 0.16)]))
			draw_circle(Vector2(-5, 0), 2.5, Color(1.0, 0.92, 0.32))
			draw_circle(Vector2(5, 0), 2.5, Color(1.0, 0.92, 0.32))
		"hac_hung_tinh", "hac_phong_dai_vuong":
			draw_rect(Rect2(-16, -14, 32, 30), Color(0.18, 0.19, 0.24))
			draw_circle(Vector2(-11, -14), 6.0, Color(0.24, 0.26, 0.32))
			draw_circle(Vector2(11, -14), 6.0, Color(0.24, 0.26, 0.32))
			if tier == "boss":
				draw_polygon(PackedVector2Array([Vector2(-10, -20), Vector2(0, -32), Vector2(10, -20)]), PackedColorArray([Color(0.95, 0.76, 0.22)]))
			draw_circle(Vector2(-6, -4), 2.5, Color(0.96, 0.62, 0.18))
			draw_circle(Vector2(6, -4), 2.5, Color(0.96, 0.62, 0.18))
		"ha_binh_giai_tuong":
			draw_polygon(PackedVector2Array([Vector2(-16, -12), Vector2(16, -12), Vector2(20, 12), Vector2(-20, 12)]), PackedColorArray([Color(0.18, 0.60, 0.78)]))
			draw_circle(Vector2(-18, 0), 7.0, Color(0.90, 0.32, 0.26))
			draw_circle(Vector2(18, 0), 7.0, Color(0.90, 0.32, 0.26))
		"kim_si_dai_bang_vuong":
			draw_polygon(PackedVector2Array([Vector2(-28, -4), Vector2(0, -16), Vector2(28, -4), Vector2(0, 14)]), PackedColorArray([Color(0.95, 0.78, 0.22)]))
			draw_polygon(PackedVector2Array([Vector2(-6, -8), Vector2(0, -22), Vector2(6, -8)]), PackedColorArray([Color(0.90, 0.26, 0.20)]))
		"dong_hai_long_vuong":
			draw_circle(Vector2(0, 0), 18.0, Color(0.14, 0.56, 0.82))
			draw_polygon(PackedVector2Array([Vector2(-12, -14), Vector2(-18, -28), Vector2(-4, -16)]), PackedColorArray([Color(0.96, 0.80, 0.24)]))
			draw_polygon(PackedVector2Array([Vector2(12, -14), Vector2(18, -28), Vector2(4, -16)]), PackedColorArray([Color(0.96, 0.80, 0.24)]))
		_:
			draw_circle(Vector2(0, 0), 15.0, Color(0.84, 0.72, 0.36))
	draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
