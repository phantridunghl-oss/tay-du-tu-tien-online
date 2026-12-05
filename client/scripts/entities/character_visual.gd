extends Node2D
## Vẽ nhân vật 2D hình khối sạch sẽ, tùy biến ngoại hình (giới tính, tóc, trang phục, mặt)
## và hiển thị đúng vũ khí đang cầm trên tay (từ Gậy Gỗ tới Kim Cô Bổng / Nỏ Liên Châu).

var display_name: String = "Tán Tu"
var level_num: int = 1
var appearance: Dictionary = {
	"gender": "nam",
	"hairColor": "#3b2416",
	"outfitColor": "#248263",
	"faceId": 1
}
var weapon_id: String = "gay_go"
var weapon_level: int = 1
var stance: String = "tieu_tuong" # tieu_tuong | dai_tuong
var facing_dir: Vector2 = Vector2(0, 1)
var hp_ratio: float = 1.0
var shield_hp: int = 0
var bao_the: bool = false
var is_dodging: bool = false
var attack_swing: float = 0.0
var scale_factor: float = 1.0
var show_overhead_ui: bool = true

func apply_data(data: Dictionary) -> void:
	display_name = str(data.get("name", display_name))
	level_num = int(data.get("level", level_num))
	if data.has("appearance") and typeof(data["appearance"]) == TYPE_DICTIONARY:
		appearance = data["appearance"]
	if data.has("weaponId"):
		weapon_id = str(data["weaponId"])
	if data.has("weaponLevel"):
		weapon_level = int(data["weaponLevel"])
	if data.has("stance"):
		stance = str(data["stance"])
	if data.has("hp") and data.has("maxHp") and int(data["maxHp"]) > 0:
		hp_ratio = clampf(float(data["hp"]) / float(data["maxHp"]), 0.0, 1.0)
	shield_hp = int(data.get("shieldHp", 0))
	bao_the = bool(data.get("baoThe", false))
	is_dodging = bool(data.get("dodgeInvuln", false))
	queue_redraw()

func trigger_attack_anim() -> void:
	attack_swing = 1.0
	queue_redraw()

func _process(delta: float) -> void:
	if attack_swing > 0.0:
		attack_swing = maxf(0.0, attack_swing - delta * 5.0)
		queue_redraw()

func _draw() -> void:
	var s := scale_factor
	if weapon_id == "nhu_y_kim_co_bong" and stance == "dai_tuong":
		s *= 1.24

	var hair_col := Color.html(str(appearance.get("hairColor", "#3b2416")))
	var outfit_col := Color.html(str(appearance.get("outfitColor", "#248263")))
	var gender := str(appearance.get("gender", "nam"))
	var face_id := int(appearance.get("faceId", 1))
	var skin := Color(0.95, 0.78, 0.62, 0.55 if is_dodging else 1.0)
	if is_dodging:
		outfit_col.a = 0.6
		hair_col.a = 0.6

	# Bóng đổ dưới chân
	draw_set_transform(Vector2.ZERO, 0.0, Vector2(s, s))
	draw_colored_polygon(_ellipse_pts(Vector2(0, 25), 18, 6), Color(0, 0, 0, 0.32))

	# Hào quang Bạo Thể hoặc Khiên Hộ Thể Kim Quang
	if bao_the:
		draw_arc(Vector2(0, 2), 31, 0.0, TAU, 32, Color(1.0, 0.78, 0.22, 0.85), 3.0)
	if shield_hp > 0:
		draw_arc(Vector2(0, 2), 27, 0.0, TAU, 32, Color(0.32, 0.86, 0.56, 0.85), 3.0)
		draw_circle(Vector2(0, 2), 26, Color(0.32, 0.86, 0.56, 0.14))

	# Chân / quần & giày
	draw_rect(Rect2(-9, 10, 7, 13), Color(0.22, 0.28, 0.42))
	draw_rect(Rect2(2, 10, 7, 13), Color(0.22, 0.28, 0.42))
	draw_rect(Rect2(-10, 20, 9, 5), Color(0.38, 0.23, 0.12))
	draw_rect(Rect2(1, 20, 9, 5), Color(0.38, 0.23, 0.12))

	# Thân áo hình khối bo tròn + thắt lưng khóa vàng
	draw_rect(Rect2(-11, -10, 22, 22), outfit_col)
	draw_rect(Rect2(-11, 5, 22, 4), Color(0.45, 0.27, 0.12))
	draw_rect(Rect2(-3, 4, 6, 6), Color(0.92, 0.76, 0.25))

	# Tay áo trái & phải
	draw_rect(Rect2(-16, -9, 6, 15), outfit_col.darkened(0.08))
	draw_circle(Vector2(-13, 8), 3.5, skin)
	draw_rect(Rect2(10, -9, 6, 15), outfit_col.darkened(0.08))
	draw_circle(Vector2(13, 8), 3.5, skin)

	# Cổ & đầu tròn
	draw_rect(Rect2(-3, -15, 6, 6), skin)
	draw_circle(Vector2(0, -24), 13.5, skin)

	# Tóc (nam gọn / nữ có hai chỏm)
	draw_arc(Vector2(0, -26), 13.5, PI * 0.95, TAU + 0.05 * PI, 20, hair_col, 6.5)
	draw_circle(Vector2(0, -34), 8.5, hair_col)
	if gender == "nu":
		draw_circle(Vector2(-12, -26), 4.5, hair_col)
		draw_circle(Vector2(12, -26), 4.5, hair_col)

	# Khuôn mặt 2D (4 biểu cảm)
	var eye_col := Color(0.12, 0.12, 0.15)
	draw_circle(Vector2(-4.5, -24), 1.8, eye_col)
	draw_circle(Vector2(4.5, -24), 1.8, eye_col)
	draw_circle(Vector2(-8, -21), 2.2, Color(0.95, 0.58, 0.50, 0.55))
	draw_circle(Vector2(8, -21), 2.2, Color(0.95, 0.58, 0.50, 0.55))
	match face_id:
		1:
			draw_arc(Vector2(0, -20), 3.8, 0.2, PI - 0.2, 8, Color(0.45, 0.2, 0.15), 1.6)
		2:
			draw_line(Vector2(-3.5, -19), Vector2(3.5, -19), Color(0.45, 0.2, 0.15), 1.8)
		3:
			draw_line(Vector2(-7, -27.5), Vector2(-2, -26), hair_col, 1.5)
			draw_line(Vector2(7, -27.5), Vector2(2, -26), hair_col, 1.5)
			draw_arc(Vector2(0, -19), 3.2, 0.1, PI - 0.1, 8, Color(0.45, 0.2, 0.15), 1.6)
		_:
			draw_circle(Vector2(0, -19), 2.2, Color(0.75, 0.35, 0.3))

	# Vẽ vũ khí trên tay phải theo hướng quay & đòn đánh
	_draw_weapon_in_hand(s)
	draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)

	# Thanh máu & tên trên đầu
	if show_overhead_ui:
		var bar_w := 42.0
		var bar_y := -48.0 * s
		draw_rect(Rect2(-bar_w * 0.5, bar_y, bar_w, 5), Color(0.08, 0.08, 0.12, 0.85))
		draw_rect(Rect2(-bar_w * 0.5 + 1, bar_y + 1, (bar_w - 2) * hp_ratio, 3), Color(0.24, 0.85, 0.45))
		var font := ThemeDB.fallback_font
		var label := "Lv.%d %s" % [level_num, display_name]
		draw_string(font, Vector2(-bar_w * 0.9, bar_y - 4), label, HORIZONTAL_ALIGNMENT_CENTER, 80, 11, Color(0.96, 0.96, 0.92))

const KIM_CO_PATHS := [
	"res://assets/weapons/kim_co_lv1.png",
	"res://assets/weapons/kim_co_lv2.png",
	"res://assets/weapons/kim_co_lv3.png",
	"res://assets/weapons/kim_co_lv4.png",
	"res://assets/weapons/kim_co_lv5.png"
]
const NLC_PATHS := [
	"res://assets/weapons/no_lien_chau_lv1.png",
	"res://assets/weapons/no_lien_chau_lv2.png",
	"res://assets/weapons/no_lien_chau_lv3.png",
	"res://assets/weapons/no_lien_chau_lv4.png",
	"res://assets/weapons/no_lien_chau_lv5.png"
]

var _weapon_tex_cache: Dictionary = {}

func _get_weapon_tex(w_id: String, lv: int) -> Texture2D:
	var idx := clampi(lv, 1, 5) - 1
	var path := ""
	if w_id == "nhu_y_kim_co_bong":
		path = KIM_CO_PATHS[idx]
	elif w_id == "no_lien_chau":
		path = NLC_PATHS[idx]
	if path == "":
		return null
	if _weapon_tex_cache.has(path):
		return _weapon_tex_cache[path]
	var tex: Texture2D = load(path) if ResourceLoader.exists(path) else null
	_weapon_tex_cache[path] = tex
	return tex

func _draw_weapon_in_hand(s: float) -> void:
	var hand := Vector2(14, 4) * s
	var base_angle := facing_dir.angle() if facing_dir.length_squared() > 0.01 else 0.0
	var swing_offset := -attack_swing * 1.1
	draw_set_transform(hand, base_angle + swing_offset, Vector2(s, s))

	match weapon_id:
		"gay_go":
			draw_rect(Rect2(-6, -2.5, 28, 5), Color(0.55, 0.34, 0.16))
			draw_rect(Rect2(-8, -3.5, 5, 7), Color(0.42, 0.25, 0.11))
		"kiem_sat":
			draw_rect(Rect2(-4, -2, 8, 4), Color(0.45, 0.28, 0.14))
			draw_rect(Rect2(3, -6, 3, 12), Color(0.5, 0.55, 0.62))
			draw_polygon(PackedVector2Array([Vector2(6, -3), Vector2(26, -3), Vector2(32, 0), Vector2(26, 3), Vector2(6, 3)]), PackedColorArray([Color(0.72, 0.78, 0.84)]))
		"kiem_thep":
			draw_rect(Rect2(-4, -2, 8, 4), Color(0.38, 0.24, 0.12))
			draw_rect(Rect2(3, -7, 4, 14), Color(0.92, 0.74, 0.22))
			draw_polygon(PackedVector2Array([Vector2(7, -3.5), Vector2(29, -3.5), Vector2(35, 0), Vector2(29, 3.5), Vector2(7, 3.5)]), PackedColorArray([Color(0.86, 0.92, 0.98)]))
		"kiem_lua":
			draw_rect(Rect2(-4, -2, 8, 4), Color(0.3, 0.16, 0.12))
			draw_rect(Rect2(3, -7, 4, 14), Color(0.72, 0.24, 0.12))
			draw_polygon(PackedVector2Array([Vector2(7, -4), Vector2(31, -4), Vector2(37, 0), Vector2(31, 4), Vector2(7, 4)]), PackedColorArray([Color(0.98, 0.56, 0.15)]))
		"kiem_huyen_thoai":
			draw_rect(Rect2(-4, -2, 8, 4), Color(0.28, 0.18, 0.42))
			draw_rect(Rect2(3, -7, 4, 14), Color(0.95, 0.78, 0.24))
			draw_polygon(PackedVector2Array([Vector2(7, -4.5), Vector2(33, -4.5), Vector2(40, 0), Vector2(33, 4.5), Vector2(7, 4.5)]), PackedColorArray([Color(0.66, 0.44, 1.0)]))
			draw_line(Vector2(9, 0), Vector2(36, 0), Color(1, 1, 1, 0.85), 1.8)
		"nhu_y_kim_co_bong":
			var kcb_tex := _get_weapon_tex("nhu_y_kim_co_bong", weapon_level)
			var staff_len := 52.0 if stance == "dai_tuong" else 36.0
			var staff_h := 11.0 if stance == "dai_tuong" else 8.0
			if kcb_tex != null:
				draw_texture_rect(kcb_tex, Rect2(-staff_len * 0.35, -staff_h * 0.5, staff_len, staff_h), false)
			else:
				draw_rect(Rect2(-staff_len * 0.35, -staff_h * 0.4, staff_len, staff_h * 0.8), Color(0.76, 0.16, 0.14))
		"no_lien_chau":
			var nlc_tex := _get_weapon_tex("no_lien_chau", weapon_level)
			if nlc_tex != null:
				draw_texture_rect(nlc_tex, Rect2(-8, -16, 36, 32), false)
			else:
				draw_rect(Rect2(-2, -2.5, 22, 5), Color(0.54, 0.34, 0.18))
				draw_arc(Vector2(10, 0), 14, -PI * 0.45, PI * 0.45, 12, Color(0.22, 0.86, 0.68), 3.0)

func _ellipse_pts(center: Vector2, rx: float, ry: float) -> PackedVector2Array:
	var pts := PackedVector2Array()
	for i in range(16):
		var a := (float(i) / 16.0) * TAU
		pts.append(center + Vector2(cos(a) * rx, sin(a) * ry))
	return pts
