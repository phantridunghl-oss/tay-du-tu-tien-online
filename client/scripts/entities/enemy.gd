extends Node2D
## Vẽ sprite Quái vật & Boss trích xuất từ tài liệu thiết kế (kèm fallback hình khối),
## hiệu ứng nhún bước chân, lật hướng, thanh máu, trạng thái khống chế và cảnh báo Boss trên mặt đất.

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
var dir_x: float = 0.0
var telegraph: Variant = null
var target_pos: Vector2 = Vector2.ZERO
var _initialized: bool = false
var _sprite_cache: Dictionary = {}

const ENEMY_SPRITE_PATHS := {
	"yeu_lang": "res://assets/sprites/enemies/yeu_lang.png",
	"hoa_diem_yeu": "res://assets/sprites/enemies/hoa_diem_yeu.png",
	"hac_hung_tinh": "res://assets/sprites/enemies/hac_hung_tinh.png",
	"sa_yeu_thuy_quai": "res://assets/sprites/enemies/sa_yeu_thuy_quai.png",
	"ha_binh_giai_tuong": "res://assets/sprites/enemies/ha_binh_giai_tuong.png",
	"kim_si_dai_bang": "res://assets/sprites/enemies/kim_si_dai_bang.png",
	"hac_phong_dai_vuong": "res://assets/sprites/enemies/hac_phong_dai_vuong.png",
	"kim_si_dai_bang_vuong": "res://assets/sprites/enemies/kim_si_dai_bang_vuong.png",
	"dong_hai_long_vuong": "res://assets/sprites/enemies/dong_hai_long_vuong.png"
}

func _get_sprite(tpl_id: String) -> Texture2D:
	if _sprite_cache.has(tpl_id):
		return _sprite_cache[tpl_id]
	var path := str(ENEMY_SPRITE_PATHS.get(tpl_id, ""))
	var tex: Texture2D = null
	if path != "" and ResourceLoader.exists(path):
		tex = load(path)
	_sprite_cache[tpl_id] = tex
	return tex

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
	dir_x = float(data.get("dirX", dir_x))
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
	draw_circle(Vector2(0, 22 * body_scale), 20 * body_scale, Color(0, 0, 0, 0.34))

	if submerged:
		draw_arc(Vector2.ZERO, 22.0, 0.0, TAU, 20, Color(0.88, 0.76, 0.36), 3.0)
		draw_arc(Vector2.ZERO, 12.0, 0.0, TAU, 16, Color(0.24, 0.78, 0.72), 2.5)
	else:
		var tex := _get_sprite(template_id)
		if tex != null:
			var t_sec := float(Time.get_ticks_msec()) * 0.008
			var moving := position.distance_to(target_pos) > 2.0
			var bob := absf(sin(t_sec)) * -4.0 if moving else sin(t_sec * 0.4) * -1.5
			var draw_size := 64.0 * body_scale
			var flip_x := -1.0 if dir_x < -0.15 else 1.0
			var tint := Color(0.6, 0.85, 1.0) if slowed else (Color(1.0, 0.65, 0.45) if burning else Color.WHITE)
			draw_set_transform(Vector2(0, bob), 0.0, Vector2(flip_x, 1.0))
			draw_texture_rect(tex, Rect2(-draw_size * 0.5, -draw_size + 22.0 * body_scale, draw_size, draw_size), false, tint)
			draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
		else:
			draw_circle(Vector2(0, 0), 16.0 * body_scale, Color(0.84, 0.72, 0.36))

	# Hiệu ứng trạng thái làm chậm / thiêu đốt / choáng
	if slowed:
		draw_arc(Vector2(0, -10), 26 * body_scale, 0.0, TAU, 20, Color(0.45, 0.86, 1.0, 0.85), 2.5)
	if burning:
		draw_arc(Vector2(0, -10), 28 * body_scale, 0.0, TAU, 20, Color(1.0, 0.50, 0.16, 0.85), 2.5)
	if stunned:
		var ang := float(Time.get_ticks_msec()) * 0.006
		for i in range(3):
			var sp := Vector2(cos(ang + float(i) * 2.1) * 14.0, -44 * body_scale + sin(ang + float(i) * 2.1) * 5.0)
			draw_circle(sp, 3.5, Color(1.0, 0.88, 0.24))

	# Thanh máu & tên quái/Boss
	var bar_w := 54.0 * (1.5 if tier == "boss" else 1.0)
	var bar_y := -48.0 * body_scale
	draw_rect(Rect2(-bar_w * 0.5, bar_y, bar_w, 6), Color(0.08, 0.08, 0.10, 0.88))
	var ratio := clampf(float(hp) / float(max_hp), 0.0, 1.0)
	var hp_col := Color(0.95, 0.25, 0.25) if tier == "boss" else Color(0.92, 0.42, 0.24)
	draw_rect(Rect2(-bar_w * 0.5 + 1, bar_y + 1, (bar_w - 2) * ratio, 4), hp_col)
	var font := ThemeDB.fallback_font
	draw_string(font, Vector2(-64, bar_y - 4), "%s (Lv.%d)" % [enemy_name, level_num], HORIZONTAL_ALIGNMENT_CENTER, 128, 11, Color(1.0, 0.92, 0.84))
