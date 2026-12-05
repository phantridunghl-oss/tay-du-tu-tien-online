extends Node
## Trạng thái toàn cục phía client (phiên đăng nhập, hồ sơ nhân vật, khu vực hiện tại, snapshot multiplayer).

signal profile_updated(profile: Dictionary, stats: Dictionary)
signal zone_entered(zone_data: Dictionary)
signal snapshot_received(snapshot: Dictionary)
signal player_event_received(event: Dictionary)
signal enemy_event_received(event: Dictionary)
signal boss_telegraph_received(telegraph: Dictionary)
signal loot_dropped(loot: Dictionary)
signal chat_received(msg: Dictionary)
signal quest_updated(quests: Dictionary)
signal notice_received(message: String)
signal warehouse_updated(warehouse: Dictionary)
signal chest_reward_received(reward: Dictionary)

var user_id: String = ""
var username: String = ""
var email: String = ""
var session_token: String = ""
var refresh_token: String = ""

var has_character: bool = false
var profile: Dictionary = {}
var stats: Dictionary = {}
var exp_to_next: int = 60
var warehouse: Dictionary = {}

var current_zone_id: String = "thien_cung"
var current_zone_def: Dictionary = {}
var current_match_id: String = ""
var current_party: Dictionary = {}

var latest_snapshot: Dictionary = {}
var chat_history: Array = []
var local_cooldowns: Dictionary = {} # skill_or_gongfa_id -> expire_msec

func reset_session() -> void:
	user_id = ""
	username = ""
	email = ""
	session_token = ""
	refresh_token = ""
	has_character = false
	profile = {}
	stats = {}
	warehouse = {}
	current_match_id = ""
	current_party = {}
	latest_snapshot = {}
	chat_history.clear()
	local_cooldowns.clear()

func apply_character_payload(data: Dictionary) -> void:
	has_character = bool(data.get("hasCharacter", true))
	if data.has("profile"):
		profile = data["profile"]
	if data.has("stats"):
		stats = data["stats"]
	if data.has("expToNext"):
		exp_to_next = int(data["expToNext"])
	if data.has("warehouse"):
		warehouse = data["warehouse"]
		warehouse_updated.emit(warehouse)
	if not profile.is_empty():
		profile_updated.emit(profile, stats)

func set_cooldown(skill_id: String, duration_sec: float) -> void:
	local_cooldowns[skill_id] = Time.get_ticks_msec() + int(duration_sec * 1000.0)

func get_cooldown_remaining(skill_id: String) -> float:
	var exp_ms := int(local_cooldowns.get(skill_id, 0))
	var now_ms := Time.get_ticks_msec()
	if exp_ms <= now_ms:
		return 0.0
	return float(exp_ms - now_ms) / 1000.0

func get_equipped_weapon_id() -> String:
	var eq: Dictionary = profile.get("equipment", {})
	return str(eq.get("weaponId", "gay_go"))

func get_material_count(item_id: String) -> int:
	var inv: Dictionary = profile.get("inventory", {})
	return int(inv.get(item_id, 0))

func append_chat(msg: Dictionary) -> void:
	chat_history.append(msg)
	if chat_history.size() > 60:
		chat_history.pop_front()
	chat_received.emit(msg)

func get_chest_cooldown_sec(chest_id: String) -> int:
	var opened: Dictionary = profile.get("openedChests", {})
	var ready_at_ms := int(opened.get(chest_id, 0))
	var now_ms := int(Time.get_unix_time_from_system() * 1000.0)
	if ready_at_ms <= now_ms:
		return 0
	return int(ceil(float(ready_at_ms - now_ms) / 1000.0))
