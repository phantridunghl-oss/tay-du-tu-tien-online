extends Node2D
## Vẽ bản đồ top-down hình khối 2D riêng biệt cho Thiên Cung (Sảnh chờ) và 6 khu vực Tây Du.
## Bao gồm: biển mây/nền đất, đường mòn, cây/đá/san hô, vùng dung nham, NPC Thiên Cung & Cổng Dịch Chuyển.

var zone_id: String = "thien_cung"
var zone_width: float = 1600.0
var zone_height: float = 1100.0
var npcs: Array = []
var portals: Array = []
var hazards: Array = []
var temp_pools: Array = []
var _pulse: float = 0.0

func configure_zone(z_id: String, zone_def: Dictionary) -> void:
	zone_id = z_id
	zone_width = float(zone_def.get("width", 1800))
	zone_height = float(zone_def.get("height", 1200))
	npcs = zone_def.get("npcs", [])
	portals = zone_def.get("portals", [])
	hazards = zone_def.get("hazards", [])
	if npcs.is_empty() and z_id == "thien_cung":
		npcs = [
			{"id": "npc_huong_dan", "name": "Thái Bạch Kim Tinh (Hướng Dẫn)", "role": "quest", "x": 560, "y": 480},
			{"id": "npc_lo_ren", "name": "Lò Rèn Tiên Giới", "role": "forge", "x": 1040, "y": 470},
			{"id": "npc_kho_do", "name": "Kho Đồ Thiên Cung", "role": "warehouse", "x": 460, "y": 680},
			{"id": "npc_bang_xep_hang", "name": "Phong Thần Bảng (BXH)", "role": "leaderboard", "x": 1120, "y": 680},
			{"id": "npc_to_doi", "name": "Đài Tập Kết Tổ Đội", "role": "party", "x": 800, "y": 800}
		]
	if portals.is_empty():
		if z_id == "thien_cung":
			portals = [{"id": "portal_main", "name": "Cổng Dịch Chuyển Tây Du", "targetZone": "", "x": 800, "y": 260}]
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
	var bg_col := Color(0.11, 0.19, 0.24)
	var floor_col := Color(0.16, 0.28, 0.34)
	var accent_col := Color(0.88, 0.72, 0.28)
	match zone_id:
		"thien_cung":
			bg_col = Color(0.10, 0.18, 0.26)
			floor_col = Color(0.24, 0.34, 0.42)
			accent_col = Color(0.95, 0.80, 0.34)
		"hoa_qua_son":
			bg_col = Color(0.08, 0.22, 0.14)
			floor_col = Color(0.14, 0.36, 0.22)
			accent_col = Color(0.76, 0.62, 0.30)
		"hoa_diem_son":
			bg_col = Color(0.18, 0.08, 0.07)
			floor_col = Color(0.26, 0.14, 0.12)
			accent_col = Color(0.96, 0.38, 0.12)
		"hac_phong_son":
			bg_col = Color(0.12, 0.13, 0.16)
			floor_col = Color(0.20, 0.21, 0.25)
			accent_col = Color(0.72, 0.56, 0.28)
		"luu_sa_ha":
			bg_col = Color(0.26, 0.22, 0.14)
			floor_col = Color(0.56, 0.48, 0.28)
			accent_col = Color(0.20, 0.68, 0.64)
		"long_cung":
			bg_col = Color(0.06, 0.18, 0.28)
			floor_col = Color(0.10, 0.28, 0.40)
			accent_col = Color(0.92, 0.76, 0.24)
		"boss_arena":
			bg_col = Color(0.16, 0.10, 0.18)
			floor_col = Color(0.24, 0.16, 0.26)
			accent_col = Color(0.95, 0.34, 0.28)

	# Nền tổng thể + khung bản đồ
	draw_rect(Rect2(-300, -300, zone_width + 600, zone_height + 600), bg_col)
	draw_rect(Rect2(24, 24, zone_width - 48, zone_height - 48), floor_col)
	draw_rect(Rect2(24, 24, zone_width - 48, zone_height - 48), accent_col, false, 4.0)

	# Chi tiết môi trường theo từng bản đồ
	if zone_id == "thien_cung":
		# Biển mây ngọc & sân đá trung tâm (không rương báu)
		for i in range(10):
			var cx := 160.0 + float(i) * 145.0
			draw_circle(Vector2(cx, 120.0 + sin(float(i)) * 30.0), 68.0, Color(0.78, 0.92, 0.94, 0.16))
			draw_circle(Vector2(cx, zone_height - 110.0), 74.0, Color(0.78, 0.92, 0.94, 0.16))
		draw_circle(Vector2(800, 560), 260.0, Color(0.32, 0.43, 0.50, 0.55))
		draw_arc(Vector2(800, 560), 260.0, 0.0, TAU, 48, accent_col, 3.0)
	elif zone_id == "hoa_qua_son":
		# Đường đất vàng & cây ăn quả tán tròn
		draw_rect(Rect2(80, 540, zone_width - 160, 120), Color(0.72, 0.58, 0.30, 0.45))
		for t in [Vector2(420, 260), Vector2(640, 880), Vector2(1280, 280), Vector2(1420, 860)]:
			draw_circle(t, 44.0, Color(0.10, 0.52, 0.24))
			draw_circle(t + Vector2(-10, -8), 10.0, Color(0.95, 0.45, 0.22))
	elif zone_id == "luu_sa_ha":
		draw_rect(Rect2(620, 40, 220, zone_height - 80), Color(0.18, 0.64, 0.66, 0.65))
		draw_rect(Rect2(580, 540, 300, 110), Color(0.54, 0.36, 0.20))

	# Vùng dung nham / vũng lửa nguy hiểm
	for hz in hazards:
		var pos := Vector2(float(hz.get("x", 0)), float(hz.get("y", 0)))
		var r := float(hz.get("radius", 90))
		draw_circle(pos, r, Color(0.92, 0.24, 0.08, 0.65))
		draw_circle(pos, r * (0.65 + 0.06 * sin(_pulse)), Color(1.0, 0.72, 0.16, 0.75))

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
		draw_string(font, ppos + Vector2(-70, -48), "[E] " + str(pt.get("name", "Cổng")), HORIZONTAL_ALIGNMENT_CENTER, 140, 12, Color(0.76, 0.96, 1.0))

	# Các điểm tương tác Thiên Cung (NPC Hướng Dẫn, Lò Rèn, Kho Đồ, BXH, Tổ Đội)
	for npc in npcs:
		var npos := Vector2(float(npc.get("x", 0)), float(npc.get("y", 0)))
		var role := str(npc.get("role", "quest"))
		var col := Color(0.32, 0.78, 0.92)
		match role:
			"forge": col = Color(0.96, 0.54, 0.20)
			"warehouse": col = Color(0.42, 0.82, 0.54)
			"leaderboard": col = Color(0.95, 0.80, 0.25)
			"party": col = Color(0.76, 0.52, 0.96)
		draw_circle(npos + Vector2(0, 18), 20.0, Color(0, 0, 0, 0.28))
		draw_rect(Rect2(npos.x - 16, npos.y - 16, 32, 32), col)
		draw_rect(Rect2(npos.x - 16, npos.y - 16, 32, 32), Color(1, 1, 1, 0.8), false, 2.0)
		draw_string(font, npos + Vector2(-80, -24), "[E] " + str(npc.get("name", "NPC")), HORIZONTAL_ALIGNMENT_CENTER, 160, 12, Color(1.0, 0.96, 0.82))
