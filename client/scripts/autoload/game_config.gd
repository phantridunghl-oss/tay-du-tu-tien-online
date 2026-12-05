extends Node
## Cấu hình kết nối máy chủ Nakama (đọc từ biến môi trường / user://client_config.cfg)
## và bảng metadata hiển thị UI cho vũ khí, công pháp, nguyên liệu, khu vực, nhiệm vụ.

const CONFIG_FILE_PATH := "user://client_config.cfg"

const OPCODES := {
	"MOVE": 1,
	"BASIC_ATTACK": 2,
	"DODGE": 3,
	"USE_SKILL": 4,
	"SWITCH_STANCE": 5,
	"USE_GONGFA": 6,
	"ZONE_CHAT": 7,
	"PICKUP_LOOT": 8,
	"INTERACT": 9,
	"OPEN_CHEST": 10,
	"SNAPSHOT": 100,
	"PLAYER_EVENT": 101,
	"ENEMY_EVENT": 102,
	"BOSS_TELEGRAPH": 103,
	"LOOT_DROP": 104,
	"CHAT_BROADCAST": 105,
	"QUEST_PROGRESS": 106,
	"ERROR_NOTICE": 107,
	"CHEST_REWARD": 108
}

const SERVER_PRESETS := [
	{"name": "Local Docker (127.0.0.1:7350)", "host": "127.0.0.1", "port": 7350, "ssl": false},
	{"name": "LAN / Dev Server (localhost:7350)", "host": "localhost", "port": 7350, "ssl": false}
]

var nakama_host: String = "127.0.0.1"
var nakama_port: int = 7350
var nakama_use_ssl: bool = false
var nakama_server_key: String = "CHANGE_ME_DEV_SERVER_KEY"

const HAIR_COLORS := ["#3b2416", "#1a1a22", "#6b3a24", "#d9d9e3", "#2b5b84", "#8a2b2b"]
const OUTFIT_COLORS := ["#248263", "#2d6a9f", "#8f3b3b", "#7a5195", "#b8862d", "#394856"]

const PATH_META := {
	"kiem_tu": {
		"name": "Kiếm Tu",
		"desc": "Sát thương tầm trung cơ động (+8% Công, +5% Chí mạng, +5% Tốc độ).",
		"suggested": "kiem_khi",
		"passive": "kiem_tam_quyet"
	},
	"phap_tu": {
		"name": "Pháp Tu",
		"desc": "Sát thương diện rộng, dồi dào linh lực (+20% Linh lực, +5% Công).",
		"suggested": "hoa_cau_thuat",
		"passive": "linh_hai_quyet"
	},
	"ho_phap": {
		"name": "Hộ Pháp",
		"desc": "Phòng thủ vững chắc, tạo khiên bảo vệ (+20% HP, +20% Phòng thủ).",
		"suggested": "ho_the_kim_quang",
		"passive": "kim_than_quyet"
	}
}

const WEAPON_META := {
	"gay_go": {"name": "Gậy Gỗ", "tier": 1, "atk": 5, "icon": "res://assets/icons/wpn_gay_go.png", "desc": "Vũ khí mặc định cấp 1, sát thương cơ bản 5."},
	"kiem_sat": {"name": "Kiếm Sắt", "tier": 2, "atk": 12, "icon": "res://assets/icons/wpn_kiem_sat.png", "desc": "Nhận sau chuỗi nhiệm vụ Hoa Quả Sơn."},
	"kiem_thep": {"name": "Kiếm Thép", "tier": 3, "atk": 25, "icon": "res://assets/icons/wpn_kiem_thep.png", "desc": "Kiếm thép rèn sắc tăng chí mạng."},
	"kiem_lua": {"name": "Kiếm Lửa", "tier": 4, "atk": 45, "icon": "res://assets/icons/wpn_kiem_lua.png", "desc": "Gây hiệu ứng thiêu đốt nhẹ."},
	"kiem_huyen_thoai": {"name": "Kiếm Huyền Thoại", "tier": 5, "atk": 80, "icon": "res://assets/icons/wpn_kiem_huyen_thoai.png", "desc": "Ánh tím huyền ảo + kỹ năng Huyền Quang Trảm."},
	"nhu_y_kim_co_bong": {"name": "Như Ý Kim Cô Bổng", "tier": 5, "atk": 100, "icon": "res://assets/icons/wpn_kim_co_bong.png", "desc": "2 Pháp Tướng Tiểu/Đại Tướng + 4 kỹ năng Tề Thiên."},
	"no_lien_chau": {"name": "Nỏ Liên Châu", "tier": 5, "atk": 90, "icon": "res://assets/icons/wpn_no_lien_chau.png", "desc": "Tầm xa, tích 0–8 Linh Tiễn & bắn liên thanh."},
	"tru_tien_tu_kiem": {"name": "Tru Tiên Tứ Kiếm", "tier": 6, "atk": 0, "icon": "res://assets/icons/wpn_tru_tien_locked.png", "coming_soon": true, "desc": "Nội dung sắp có (Coming Soon): Tru Tiên · Lục Tiên · Hãm Tiên · Tuyệt Tiên."}
}

const GONGFA_META := {
	"kiem_khi": {"name": "Kiếm Khí", "slot": "chu_dong", "icon": "res://assets/icons/gongfa_kiem_khi.png", "mp": [8, 9, 10, 11, 12], "cd": [3.0, 2.8, 2.6, 2.4, 2.2], "mult": [1.25, 1.40, 1.55, 1.70, 1.85], "desc": "Chém thẳng tầm trung, sát thương đơn mục tiêu."},
	"hoa_cau_thuat": {"name": "Hỏa Cầu Thuật", "slot": "chu_dong", "icon": "res://assets/icons/gongfa_hoa_cau_thuat.png", "mp": [14, 15, 17, 18, 20], "cd": [5.0, 4.7, 4.4, 4.1, 3.8], "mult": [1.15, 1.30, 1.45, 1.60, 1.75], "desc": "Bắn cầu lửa nổ diện rộng, gây thiêu đốt."},
	"bang_tien": {"name": "Băng Tiễn", "slot": "chu_dong", "icon": "res://assets/icons/gongfa_bang_tien.png", "mp": [12, 13, 15, 16, 18], "cd": [5.5, 5.2, 4.8, 4.5, 4.2], "mult": [1.10, 1.22, 1.35, 1.50, 1.65], "desc": "Xuyên nhiều mục tiêu, xác suất làm chậm/đóng băng."},
	"loi_quang": {"name": "Lôi Quang", "slot": "chu_dong", "icon": "res://assets/icons/gongfa_loi_quang.png", "mp": [15, 17, 18, 20, 22], "cd": [7.0, 6.6, 6.2, 5.8, 5.4], "mult": [1.20, 1.35, 1.50, 1.65, 1.80], "desc": "Sét đánh vùng mục tiêu, gây choáng ngắn."},
	"ho_the_kim_quang": {"name": "Hộ Thể Kim Quang", "slot": "phong_thu", "icon": "res://assets/icons/gongfa_ho_the_kim_quang.png", "mp": [14, 15, 17, 18, 20], "cd": [10.0, 9.4, 8.8, 8.2, 7.5], "mult": [0.20, 0.25, 0.30, 0.35, 0.40], "desc": "Tạo khiên hấp thụ sát thương theo % HP tối đa."},
	"chuong_an": {"name": "Chưởng Ấn", "slot": "chu_dong", "icon": "res://assets/icons/gongfa_chuong_an.png", "mp": [12, 13, 15, 16, 18], "cd": [6.0, 5.6, 5.2, 4.8, 4.5], "mult": [1.15, 1.28, 1.42, 1.56, 1.70], "desc": "Sóng chưởng đẩy lùi kẻ địch, tạo khoảng cách."},
	"kiem_tam_quyet": {"name": "Kiếm Tâm Quyết", "slot": "bi_dong", "icon": "res://assets/icons/gongfa_kiem_khi.png", "mp": [0, 0, 0, 0, 0], "cd": [0, 0, 0, 0, 0], "mult": [0.05, 0.08, 0.11, 0.14, 0.18], "desc": "Bị động Kiếm Tu: tăng Công và Chí mạng."},
	"linh_hai_quyet": {"name": "Linh Hải Quyết", "slot": "bi_dong", "icon": "res://assets/icons/gongfa_bang_tien.png", "mp": [0, 0, 0, 0, 0], "cd": [0, 0, 0, 0, 0], "mult": [0.10, 0.15, 0.20, 0.25, 0.30], "desc": "Bị động Pháp Tu: tăng Linh lực tối đa và hồi mana."},
	"kim_than_quyet": {"name": "Kim Thân Quyết", "slot": "bi_dong", "icon": "res://assets/icons/gongfa_ho_the_kim_quang.png", "mp": [0, 0, 0, 0, 0], "cd": [0, 0, 0, 0, 0], "mult": [0.08, 0.12, 0.16, 0.20, 0.25], "desc": "Bị động Hộ Pháp: tăng HP tối đa và Phòng thủ."}
}

const ITEM_META := {
	"linh_thiet": {"name": "Linh Thiết", "icon": "res://assets/icons/mat_linh_thiet.png"},
	"hoa_tinh": {"name": "Hỏa Tinh", "icon": "res://assets/icons/mat_hoa_tinh.png"},
	"huyen_thiet": {"name": "Huyền Thiết", "icon": "res://assets/icons/mat_huyen_thiet.png"},
	"tu_kim_sa": {"name": "Tử Kim Sa", "icon": "res://assets/icons/mat_tu_kim_sa.png"},
	"long_cung_thiet": {"name": "Long Cung Thiết", "icon": "res://assets/icons/mat_long_cung_thiet.png"},
	"phuong_vu": {"name": "Phượng Vũ", "icon": "res://assets/icons/mat_phuong_vu.png"},
	"dinh_hai_than_thiet": {"name": "Định Hải Thần Thiết", "icon": "res://assets/icons/mat_dinh_hai_than_thiet.png"},
	"manh_phuong_vu": {"name": "Mảnh Phượng Vũ", "icon": "res://assets/icons/mat_phuong_vu.png"},
	"manh_dinh_hai_than_thiet": {"name": "Mảnh Định Hải Thần Thiết", "icon": "res://assets/icons/mat_dinh_hai_than_thiet.png"},
	"ve_thien_cung": {"name": "Vé Thiên Cung", "icon": "res://assets/icons/item_ve_thien_cung.png"},
	"sach_kiem_khi": {"name": "Sách Kiếm Khí", "icon": "res://assets/icons/gongfa_kiem_khi.png"},
	"sach_hoa_cau_thuat": {"name": "Sách Hỏa Cầu Thuật", "icon": "res://assets/icons/gongfa_hoa_cau_thuat.png"},
	"sach_bang_tien": {"name": "Sách Băng Tiễn", "icon": "res://assets/icons/gongfa_bang_tien.png"},
	"sach_loi_quang": {"name": "Sách Lôi Quang", "icon": "res://assets/icons/gongfa_loi_quang.png"},
	"sach_ho_the_kim_quang": {"name": "Sách Hộ Thể Kim Quang", "icon": "res://assets/icons/gongfa_ho_the_kim_quang.png"},
	"sach_chuong_an": {"name": "Sách Chưởng Ấn", "icon": "res://assets/icons/gongfa_chuong_an.png"}
}

const ZONE_META := {
	"thien_cung": {"name": "Thiên Cung", "subtitle": "Sảnh chờ trên mây", "min_level": 1, "bgm": "res://assets/audio/bgm_thien_cung.wav", "drop": "An toàn · Lò rèn · Kho đồ"},
	"hoa_qua_son": {"name": "Hoa Quả Sơn", "subtitle": "Khu khởi đầu · Yêu Lang", "min_level": 1, "bgm": "res://assets/audio/bgm_hoa_qua_son.wav", "drop": "Linh Thiết"},
	"hoa_diem_son": {"name": "Hỏa Diệm Sơn", "subtitle": "Hỏa Diệm Yêu & Dung nham", "min_level": 3, "bgm": "res://assets/audio/bgm_hoa_diem_son.wav", "drop": "Hỏa Tinh"},
	"hac_phong_son": {"name": "Hắc Phong Sơn", "subtitle": "Tinh anh Hắc Hùng Tinh", "min_level": 8, "bgm": "res://assets/audio/bgm_hac_phong_son.wav", "drop": "Huyền Thiết"},
	"luu_sa_ha": {"name": "Lưu Sa Hà", "subtitle": "Sa Yêu Thủy Quái", "min_level": 12, "bgm": "res://assets/audio/bgm_luu_sa_ha.wav", "drop": "Tử Kim Sa"},
	"kim_si_linh": {"name": "Kim Sí Lĩnh", "subtitle": "Tinh anh Kim Sí Đại Bàng", "min_level": 14, "bgm": "res://assets/audio/bgm_kim_si_linh.wav", "drop": "Phượng Vũ"},
	"long_cung": {"name": "Long Cung", "subtitle": "Hà Binh Giải Tướng", "min_level": 16, "bgm": "res://assets/audio/bgm_long_cung.wav", "drop": "Long Cung Thiết"},
	"boss_arena": {"name": "Thiên Cung / Boss Arena", "subtitle": "3 Boss Khu Vực", "min_level": 10, "bgm": "res://assets/audio/bgm_boss_arena.wav", "drop": "Huyền Thiết, Phượng Vũ, Định Hải Thần Thiết"}
}

const WEAPON_SKILL_META := {
	"nhu_y_kim_co_bong": [
		{"id": "dinh_hai_than_cham", "name": "Định Hải Thần Châm", "icon": "res://assets/icons/skill_dinh_hai.png", "cd": 14.0, "mp": 18},
		{"id": "can_dau_van_phi_kich", "name": "Cân Đẩu Vân Phi Kích", "icon": "res://assets/icons/skill_can_dau_van.png", "cd": 12.0, "mp": 15},
		{"id": "that_thap_nhi_bien", "name": "Thất Thập Nhị Biến", "icon": "res://assets/icons/skill_72_bien.png", "cd": 35.0, "mp": 25},
		{"id": "dai_nao_thien_cung", "name": "Đại Náo Thiên Cung", "icon": "res://assets/icons/skill_dai_nao.png", "cd": 90.0, "mp": 35}
	],
	"no_lien_chau": [
		{"id": "tam_tinh_phan_anh", "name": "Tam Tinh Phân Ảnh", "icon": "res://assets/icons/gongfa_bang_tien.png", "cd": 6.0, "mp": 10},
		{"id": "thien_co_khoa_muc", "name": "Thiên Cơ Khóa Mục", "icon": "res://assets/icons/gongfa_loi_quang.png", "cd": 12.0, "mp": 12},
		{"id": "dia_vong_tien", "name": "Địa Võng Tiễn", "icon": "res://assets/icons/gongfa_chuong_an.png", "cd": 15.0, "mp": 15},
		{"id": "van_tien_quy_tong", "name": "Vạn Tiễn Quy Tông", "icon": "res://assets/icons/wpn_no_lien_chau.png", "cd": 40.0, "mp": 30}
	]
}

func _ready() -> void:
	load_connection_settings()

func load_connection_settings() -> void:
	var cfg := ConfigFile.new()
	if cfg.load(CONFIG_FILE_PATH) == OK:
		nakama_host = str(cfg.get_value("server", "host", nakama_host))
		nakama_port = int(cfg.get_value("server", "port", nakama_port))
		nakama_use_ssl = bool(cfg.get_value("server", "ssl", nakama_use_ssl))
		nakama_server_key = str(cfg.get_value("server", "server_key", nakama_server_key))

	var env_host := OS.get_environment("CLIENT_NAKAMA_HOST")
	if env_host != "":
		nakama_host = env_host
	var env_port := OS.get_environment("CLIENT_NAKAMA_PORT")
	if env_port != "":
		nakama_port = int(env_port)
	var env_ssl := OS.get_environment("CLIENT_NAKAMA_USE_SSL")
	if env_ssl != "":
		nakama_use_ssl = env_ssl.to_lower() == "true"
	var env_key := OS.get_environment("CLIENT_NAKAMA_SERVER_KEY")
	if env_key != "":
		nakama_server_key = env_key

func save_connection_settings(host: String, port: int, ssl: bool, server_key: String) -> void:
	nakama_host = host.strip_edges()
	nakama_port = port
	nakama_use_ssl = ssl
	if server_key.strip_edges() != "":
		nakama_server_key = server_key.strip_edges()
	var cfg := ConfigFile.new()
	cfg.set_value("server", "host", nakama_host)
	cfg.set_value("server", "port", nakama_port)
	cfg.set_value("server", "ssl", nakama_use_ssl)
	cfg.set_value("server", "server_key", nakama_server_key)
	cfg.save(CONFIG_FILE_PATH)

func get_http_base_url() -> String:
	var scheme := "https" if nakama_use_ssl else "http"
	return "%s://%s:%d" % [scheme, nakama_host, nakama_port]

func get_ws_base_url() -> String:
	var scheme := "wss" if nakama_use_ssl else "ws"
	return "%s://%s:%d" % [scheme, nakama_host, nakama_port]
