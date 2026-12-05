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
var _pulse: float = 0.0
var _map_textures: Dictionary = {}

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
	queue_redraw()

func _process(delta: float) -> void:
	_pulse += delta * 2.5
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
		draw_rect(Rect2(-90, -44, 180, 18) if false else Rect2(npos.x - 86, npos.y - 42, 172, 18), Color(0.06, 0.09, 0.14, 0.72))
		draw_string(font, npos + Vector2(-84, -29), "[E] " + str(npc.get("name", "NPC")), HORIZONTAL_ALIGNMENT_CENTER, 168, 12, Color(1.0, 0.96, 0.82))
