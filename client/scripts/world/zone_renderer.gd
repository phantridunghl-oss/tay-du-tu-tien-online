extends Node2D
## Vẽ bản đồ top-down bằng tài nguyên thật từ bộ thiết kế (kèm fallback hình khối 2D).
## Đặt các điểm tương tác Thiên Cung khớp với bệ đe rèn trung tâm, vòng trận pháp và cầu ngọc.

var zone_id: String = "thien_cung"
var zone_width: float = 1600.0
var zone_height: float = 1100.0
var npcs: Array = []
var portals: Array = []
var hazards: Array = []
var temp_pools: Array = []
var chests: Array = []
var _pulse: float = 0.0
var _map_textures: Dictionary = {}
var _ambient_particles: Array = []

const MAP_PATHS := {
	"thien_cung": "res://assets/maps/map_thien_cung.png",
	"hoa_qua_son": "res://assets/maps/map_hoa_qua_son.png",
	"hoa_diem_son": "res://assets/maps/map_hoa_diem_son.png",
	"hac_phong_son": "res://assets/maps/map_hac_phong_son.png",
	"luu_sa_ha": "res://assets/maps/map_luu_sa_ha.png",
	"long_cung": "res://assets/maps/map_long_cung.png",
	"kim_si_linh": "res://assets/maps/map_kim_si_linh.png",
	"boss_arena": "res://assets/maps/map_boss_arena.png"
}

func _get_map_texture(z_id: String) -> Texture2D:
	if _map_textures.has(z_id):
		return _map_textures[z_id]
	var path := str(MAP_PATHS.get(z_id, ""))
	var tex: Texture2D = null
	if path != "" and ResourceLoader.exists(path):
		tex = load(path)
	_map_textures[z_id] = tex
	return tex

func configure_zone(z_id: String, zone_def: Dictionary) -> void:
	zone_id = z_id
	zone_width = float(zone_def.get("width", 1800))
	zone_height = float(zone_def.get("height", 1200))
	npcs = zone_def.get("npcs", [])
	portals = zone_def.get("portals", [])
	hazards = zone_def.get("hazards", [])
	chests = zone_def.get("chests", [])
	if npcs.is_empty() and z_id == "thien_cung":
		# Căn khớp các vị trí trên bản đồ Thiên Cung thật: đe vàng trung tâm & các vòng trận pháp
		npcs = [
			{"id": "npc_huong_dan", "name": "Thái Bạch Kim Tinh (Hướng Dẫn)", "role": "quest", "x": 450, "y": 290},
			{"id": "npc_lo_ren", "name": "Lò Rèn Tiên Giới", "role": "forge", "x": 800, "y": 540},
			{"id": "npc_kho_do", "name": "Kho Đồ Thiên Cung", "role": "warehouse", "x": 360, "y": 820},
			{"id": "npc_bang_xep_hang", "name": "Phong Thần Bảng (BXH)", "role": "leaderboard", "x": 1120, "y": 290},
			{"id": "npc_to_doi", "name": "Đài Tập Kết Tổ Đội", "role": "party", "x": 800, "y": 860}
		]
	if portals.is_empty():
		if z_id == "thien_cung":
			portals = [{"id": "portal_main", "name": "Cổng Dịch Chuyển Tây Du", "targetZone": "", "x": 800, "y": 135}]
		else:
			portals = [{"id": "portal_back_heaven", "name": "Về Thiên Cung", "targetZone": "thien_cung", "x": 150, "y": 600}]
	if hazards.is_empty() and z_id == "hoa_diem_son":
		hazards = [
			{"id": "lava_1", "type": "lava", "x": 780, "y": 380, "radius": 95, "dps": 12},
			{"id": "lava_2", "type": "lava", "x": 1180, "y": 740, "radius": 110, "dps": 12}
		]
	if z_id == "thien_cung":
		chests = []
	_init_ambient_particles(z_id)
	queue_redraw()

func _get_ambient_style(z_id: String) -> Dictionary:
	match z_id:
		"thien_cung":
			return {"color": Color(0.75, 0.92, 1.0, 0.45), "vx": 10.0, "vy": -16.0, "count": 28, "tint": Color(0.68, 0.88, 1.0, 0.06)}
		"hoa_qua_son":
			return {"color": Color(0.98, 0.86, 0.42, 0.48), "vx": 14.0, "vy": 12.0, "count": 28, "tint": Color(0.96, 0.88, 0.45, 0.05)}
		"hoa_diem_son":
			return {"color": Color(1.0, 0.48, 0.14, 0.62), "vx": 8.0, "vy": -36.0, "count": 36, "tint": Color(1.0, 0.32, 0.08, 0.08)}
		"hac_phong_son":
			return {"color": Color(0.68, 0.48, 0.96, 0.46), "vx": -12.0, "vy": -12.0, "count": 30, "tint": Color(0.45, 0.25, 0.75, 0.08)}
		"luu_sa_ha":
			return {"color": Color(0.96, 0.78, 0.42, 0.50), "vx": 28.0, "vy": 6.0, "count": 32, "tint": Color(0.92, 0.72, 0.36, 0.06)}
		"kim_si_linh":
			return {"color": Color(1.0, 0.84, 0.32, 0.58), "vx": 16.0, "vy": 18.0, "count": 32, "tint": Color(1.0, 0.76, 0.24, 0.06)}
		"long_cung":
			return {"color": Color(0.36, 0.88, 1.0, 0.52), "vx": 4.0, "vy": -26.0, "count": 34, "tint": Color(0.18, 0.68, 0.96, 0.08)}
		"boss_arena":
			return {"color": Color(1.0, 0.34, 0.28, 0.56), "vx": 6.0, "vy": -24.0, "count": 38, "tint": Color(0.88, 0.18, 0.22, 0.08)}
		_:
			return {"color": Color(0.85, 0.9, 1.0, 0.4), "vx": 8.0, "vy": -14.0, "count": 24, "tint": Color(0.5, 0.7, 0.9, 0.04)}

func _init_ambient_particles(z_id: String) -> void:
	_ambient_particles.clear()
	var st := _get_ambient_style(z_id)
	var count := int(st.get("count", 24))
	for i in range(count):
		_ambient_particles.append({
			"x": randf_range(0.0, zone_width),
			"y": randf_range(0.0, zone_height),
			"r": randf_range(2.2, 5.2),
			"phase": randf_range(0.0, TAU),
			"spd_mult": randf_range(0.65, 1.35)
		})

func _process(delta: float) -> void:
	_pulse += delta * 2.5
	var st := _get_ambient_style(zone_id)
	var base_vx := float(st["vx"])
	var base_vy := float(st["vy"])
	for p in _ambient_particles:
		var mult := float(p["spd_mult"])
		p["x"] = wrapf(float(p["x"]) + base_vx * mult * delta, 0.0, zone_width)
		p["y"] = wrapf(float(p["y"]) + base_vy * mult * delta, 0.0, zone_height)
	queue_redraw()

func _draw() -> void:
	var bg_col := Color(0.08, 0.14, 0.20)
	var accent_col := Color(0.88, 0.72, 0.28)
	draw_rect(Rect2(-400, -400, zone_width + 800, zone_height + 800), bg_col)

	var tex := _get_map_texture(zone_id)
	if tex != null:
		draw_texture_rect(tex, Rect2(0, 0, zone_width, zone_height), false)
		draw_rect(Rect2(0, 0, zone_width, zone_height), accent_col, false, 4.0)
	else:
		draw_rect(Rect2(24, 24, zone_width - 48, zone_height - 48), Color(0.16, 0.28, 0.34))
		draw_rect(Rect2(24, 24, zone_width - 48, zone_height - 48), accent_col, false, 4.0)

	# Lớp khí sắc huyền ảo + hạt linh khí môi trường theo từng bản đồ
	var amb_style := _get_ambient_style(zone_id)
	var amb_tint: Color = amb_style["tint"]
	draw_rect(Rect2(0, 0, zone_width, zone_height), amb_tint)
	draw_rect(Rect2(12, 12, zone_width - 24, zone_height - 24), Color(0.04, 0.06, 0.10, 0.32), false, 24.0)
	var p_col: Color = amb_style["color"]
	for pt_amb in _ambient_particles:
		var glow := p_col
		glow.a = p_col.a * (0.55 + 0.45 * sin(_pulse + float(pt_amb["phase"])))
		draw_circle(Vector2(float(pt_amb["x"]), float(pt_amb["y"])), float(pt_amb["r"]), glow)

	# Vùng dung nham / vũng lửa nguy hiểm
	for hz in hazards:
		var pos := Vector2(float(hz.get("x", 0)), float(hz.get("y", 0)))
		var r := float(hz.get("radius", 90))
		draw_circle(pos, r, Color(0.92, 0.24, 0.08, 0.45))
		draw_circle(pos, r * (0.65 + 0.06 * sin(_pulse)), Color(1.0, 0.72, 0.16, 0.55))

	for tp in temp_pools:
		var tpos := Vector2(float(tp.get("x", 0)), float(tp.get("y", 0)))
		var tr := float(tp.get("radius", 75))
		draw_circle(tpos, tr, Color(1.0, 0.38, 0.10, 0.55))

	var font := ThemeDB.fallback_font
	# Cổng dịch chuyển
	for pt in portals:
		var ppos := Vector2(float(pt.get("x", 0)), float(pt.get("y", 0)))
		var pr := 38.0 + 4.0 * sin(_pulse)
		draw_circle(ppos, pr, Color(0.24, 0.76, 0.96, 0.28))
		draw_arc(ppos, pr, 0.0, TAU, 32, Color(0.45, 0.92, 1.0), 3.5)
		draw_arc(ppos, pr * 0.6, _pulse, _pulse + PI * 1.4, 16, accent_col, 2.5)
		draw_string(font, ppos + Vector2(-80, -48), "[E] " + str(pt.get("name", "Cổng")), HORIZONTAL_ALIGNMENT_CENTER, 160, 12, Color(0.92, 0.98, 1.0))

	# Điểm đánh dấu NPC Thiên Cung (vòng trận pháp phát sáng + nhãn)
	for npc in npcs:
		var npos := Vector2(float(npc.get("x", 0)), float(npc.get("y", 0)))
		var role := str(npc.get("role", "quest"))
		var col := Color(0.32, 0.85, 0.96)
		match role:
			"forge": col = Color(0.98, 0.68, 0.22)
			"warehouse": col = Color(0.42, 0.88, 0.56)
			"leaderboard": col = Color(0.98, 0.84, 0.26)
			"party": col = Color(0.78, 0.56, 0.98)
		var ring_r := 24.0 + 3.0 * sin(_pulse)
		draw_circle(npos, ring_r, Color(col.r, col.g, col.b, 0.22))
		draw_arc(npos, ring_r, 0.0, TAU, 24, col, 2.5)
		draw_rect(Rect2(npos.x - 86, npos.y - 42, 172, 18), Color(0.06, 0.09, 0.14, 0.72))
		draw_string(font, npos + Vector2(-84, -29), "[E] " + str(npc.get("name", "NPC")), HORIZONTAL_ALIGNMENT_CENTER, 168, 12, Color(1.0, 0.96, 0.82))

	# Rương Báu trong khu mạo hiểm (3 cấp: Gỗ Linh Khí, Huyền Thiết, Tiên Bảo)
	for ch in chests:
		var cid := str(ch.get("id", ""))
		var cpos := Vector2(float(ch.get("x", 0)), float(ch.get("y", 0)))
		var tier := str(ch.get("tier", "common"))
		var rem_sec := GameState.get_chest_cooldown_sec(cid)
		var ready := rem_sec <= 0

		var base_col := Color(0.58, 0.36, 0.18)
		var trim_col := Color(0.96, 0.80, 0.30)
		if tier == "rare":
			base_col = Color(0.22, 0.42, 0.68)
			trim_col = Color(0.42, 0.90, 1.0)
		elif tier == "epic":
			base_col = Color(0.46, 0.22, 0.64)
			trim_col = Color(0.96, 0.72, 0.22)

		if ready:
			var glow_r := 26.0 + 4.0 * sin(_pulse * 1.4)
			draw_circle(cpos, glow_r, Color(trim_col.r, trim_col.g, trim_col.b, 0.24))
			draw_arc(cpos, glow_r, 0.0, TAU, 24, Color(trim_col.r, trim_col.g, trim_col.b, 0.7), 2.0)
			draw_rect(Rect2(cpos.x - 16, cpos.y - 10, 32, 22), base_col)
			draw_rect(Rect2(cpos.x - 17, cpos.y - 15, 34, 8), trim_col)
			draw_rect(Rect2(cpos.x - 4, cpos.y - 6, 8, 9), Color(1.0, 0.94, 0.55))
			draw_rect(Rect2(cpos.x - 16, cpos.y - 10, 32, 22), trim_col, false, 2.0)
			draw_rect(Rect2(cpos.x - 76, cpos.y - 38, 152, 16), Color(0.06, 0.09, 0.14, 0.78))
			draw_string(font, cpos + Vector2(-74, -26), "[E] " + str(ch.get("name", "Rương Báu")), HORIZONTAL_ALIGNMENT_CENTER, 148, 11, trim_col)
		else:
			draw_rect(Rect2(cpos.x - 15, cpos.y - 8, 30, 18), Color(0.28, 0.30, 0.36, 0.8))
			draw_rect(Rect2(cpos.x - 15, cpos.y - 8, 30, 18), Color(0.5, 0.55, 0.62, 0.7), false, 1.5)
			draw_rect(Rect2(cpos.x - 42, cpos.y - 34, 84, 15), Color(0.06, 0.09, 0.14, 0.72))
			draw_string(font, cpos + Vector2(-40, -23), "Hồi %ds" % rem_sec, HORIZONTAL_ALIGNMENT_CENTER, 80, 11, Color(0.75, 0.80, 0.88))
