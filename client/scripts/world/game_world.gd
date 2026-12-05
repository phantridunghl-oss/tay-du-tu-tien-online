extends Node2D
## Quản lý không gian thế giới 2D top-down:
## - Gọi RPC `world_enter_zone` và kết nối WebSocket authoritative match
## - Đồng bộ người chơi khác (RemotePlayer), Quái/Boss (Enemy), VFX, và BGM theo khu vực
## - Phát hiện gần NPC Thiên Cung / Cổng dịch chuyển để mở đúng bảng giao diện

signal open_panel_requested(panel_name: String, context: Dictionary)
signal near_interactable_changed(target: Dictionary)

const REMOTE_PLAYER_SCENE := preload("res://scenes/entities/RemotePlayer.tscn")
const ENEMY_SCENE := preload("res://scenes/entities/Enemy.tscn")

@onready var zone_renderer: Node2D = $ZoneRenderer
@onready var remote_players_root: Node2D = $RemotePlayers
@onready var enemies_root: Node2D = $Enemies
@onready var player: CharacterBody2D = $Player
@onready var vfx: Node2D = $VfxManager
@onready var ui_layer: CanvasLayer = $UI

@onready var hud: Control = $UI/HUD
@onready var forge_panel: Control = $UI/ForgePanel
@onready var gongfa_panel: Control = $UI/GongfaPanel
@onready var inventory_panel: Control = $UI/InventoryPanel
@onready var quest_modal: Control = $UI/QuestPathModal
@onready var social_panels: Control = $UI/SocialPanels

var remote_players: Dictionary = {}
var enemy_nodes: Dictionary = {}

func _ready() -> void:
	GameState.snapshot_received.connect(_on_snapshot)
	GameState.player_event_received.connect(_on_player_event)
	GameState.enemy_event_received.connect(_on_enemy_event)
	GameState.boss_telegraph_received.connect(_on_boss_telegraph)
	GameState.loot_dropped.connect(_on_loot_dropped)
	GameState.chest_reward_received.connect(_on_chest_reward)
	GameState.notice_received.connect(_on_notice)
	player.interact_requested.connect(_on_interact_requested)

	hud.bind_world(player, zone_renderer)
	hud.panel_requested.connect(_open_panel)
	hud.interact_pressed.connect(func(): _on_interact_requested(player.near_interactable))
	near_interactable_changed.connect(hud.set_near_interactable)
	open_panel_requested.connect(func(panel_name: String, _ctx: Dictionary): _open_panel(panel_name))
	social_panels.teleport_requested.connect(start_in_zone)

func _open_panel(panel_name: String) -> void:
	match panel_name:
		"forge": forge_panel.open_panel()
		"gongfa": gongfa_panel.open_panel()
		"inventory", "warehouse": inventory_panel.open_panel()
		"quest": quest_modal.open_panel()
		"portal", "party", "leaderboard": social_panels.open_mode(panel_name)

func start_in_zone(zone_id: String, use_ticket: bool = false) -> void:
	var res := await NetworkManager.call_rpc("world_enter_zone", {
		"zoneId": zone_id,
		"useTicket": use_ticket
	})
	if not res.get("ok", false):
		var err := str(res.get("error", "Không thể vào khu vực."))
		GameState.notice_received.emit(err)
		if zone_id != "thien_cung":
			await start_in_zone("thien_cung", false)
		return

	var data: Dictionary = res["data"]
	var z_def: Dictionary = data.get("zone", {})
	var z_id := str(z_def.get("id", zone_id))
	GameState.current_zone_id = z_id
	GameState.current_zone_def = z_def
	if data.has("profile"):
		GameState.apply_character_payload({"profile": data["profile"], "stats": data.get("stats", GameState.stats), "hasCharacter": true})

	_clear_world_entities()
	zone_renderer.configure_zone(z_id, z_def)
	hud.bind_world(player, zone_renderer)
	player.zone_bounds = Vector2(float(z_def.get("width", 1800)), float(z_def.get("height", 1200)))

	var spawn: Dictionary = z_def.get("spawnPoint", {"x": 800, "y": 600})
	if z_id == "thien_cung" and GameState.profile.has("lastSafePos"):
		spawn = GameState.profile["lastSafePos"]
	player.position = Vector2(float(spawn.get("x", 800)), float(spawn.get("y", 600)))

	AudioManager.play_zone_bgm(z_id)
	GameState.zone_entered.emit(z_def)
	await NetworkManager.connect_realtime_and_join(str(data.get("matchId", "")))

func _clear_world_entities() -> void:
	for ch in remote_players_root.get_children():
		ch.queue_free()
	for ch in enemies_root.get_children():
		ch.queue_free()
	remote_players.clear()
	enemy_nodes.clear()

func _process(_delta: float) -> void:
	var best: Dictionary = {}
	var best_dist := 95.0
	for npc in zone_renderer.npcs:
		var d := player.position.distance_to(Vector2(float(npc["x"]), float(npc["y"])))
		if d < best_dist:
			best_dist = d
			best = {"kind": "npc", "data": npc}
	for pt in zone_renderer.portals:
		var d := player.position.distance_to(Vector2(float(pt["x"]), float(pt["y"])))
		if d < best_dist:
			best_dist = d
			best = {"kind": "portal", "data": pt}
	for ch in zone_renderer.chests:
		var cid := str(ch.get("id", ""))
		if GameState.get_chest_cooldown_sec(cid) > 0:
			continue
		var d := player.position.distance_to(Vector2(float(ch["x"]), float(ch["y"])))
		if d < best_dist:
			best_dist = d
			best = {"kind": "chest", "data": ch}

	if best != player.near_interactable:
		player.near_interactable = best
		near_interactable_changed.emit(best)

func _on_interact_requested(target: Dictionary) -> void:
	if target.is_empty():
		return
	var kind := str(target.get("kind", ""))
	var d: Dictionary = target.get("data", {})
	if kind == "portal":
		var tz := str(d.get("targetZone", ""))
		if tz == "":
			open_panel_requested.emit("portal", d)
		else:
			await start_in_zone(tz)
	elif kind == "npc":
		var role := str(d.get("role", "quest"))
		open_panel_requested.emit(role, d)
	elif kind == "chest":
		NetworkManager.send_match_data(GameConfig.OPCODES["OPEN_CHEST"], {
			"chestId": str(d.get("id", ""))
		})

func _on_snapshot(snap: Dictionary) -> void:
	if snap.has("tempPools"):
		zone_renderer.temp_pools = snap["tempPools"]
	if snap.has("chests"):
		zone_renderer.chests = snap["chests"]

	var seen_players: Dictionary = {}
	for p_data in snap.get("players", []):
		var uid := str(p_data.get("userId", ""))
		if uid == "":
			continue
		if uid == GameState.user_id:
			player.visual.apply_data(p_data)
			continue
		seen_players[uid] = true
		var rp: Node2D = remote_players.get(uid, null)
		if rp == null:
			rp = REMOTE_PLAYER_SCENE.instantiate()
			remote_players_root.add_child(rp)
			remote_players[uid] = rp
		rp.sync_from_snapshot(p_data)

	for old_uid in remote_players.keys():
		if not seen_players.has(old_uid):
			remote_players[old_uid].queue_free()
			remote_players.erase(old_uid)

	var seen_enemies: Dictionary = {}
	for e_data in snap.get("enemies", []):
		var eid := str(e_data.get("id", ""))
		if eid == "":
			continue
		seen_enemies[eid] = true
		var en: Node2D = enemy_nodes.get(eid, null)
		if en == null:
			en = ENEMY_SCENE.instantiate()
			enemies_root.add_child(en)
			enemy_nodes[eid] = en
		en.sync_from_snapshot(e_data)

	for old_eid in enemy_nodes.keys():
		if not seen_enemies.has(old_eid):
			enemy_nodes[old_eid].queue_free()
			enemy_nodes.erase(old_eid)

func _on_player_event(ev: Dictionary) -> void:
	var t := str(ev.get("type", ""))
	var pos := Vector2(float(ev.get("x", player.position.x)), float(ev.get("y", player.position.y)))
	var target := Vector2(float(ev.get("targetX", pos.x + 60)), float(ev.get("targetY", pos.y)))
	if t == "basic_attack":
		vfx.spawn_slash(pos, target, Color(0.95, 0.88, 0.55), 55.0)
	elif t == "gongfa_cast":
		vfx.spawn_gongfa_vfx(str(ev.get("gongfaId", "kiem_khi")), pos, target, float(ev.get("radius", 80)))
	elif t == "weapon_skill_cast":
		vfx.spawn_gongfa_vfx("chuong_an", pos, target, float(ev.get("radius", 110)))
	elif t == "chest_opened":
		vfx.spawn_chest_burst(pos, "rare")
	elif t == "stance_switched":
		var st := str(ev.get("stance", "tieu_tuong"))
		if str(ev.get("userId", "")) == GameState.user_id:
			GameState.profile["stance"] = st
			GameState.profile_updated.emit(GameState.profile, GameState.stats)
		vfx.spawn_floating_text(player.position, "Pháp Tướng: " + ("Đại Tướng" if st == "dai_tuong" else "Tiểu Tướng"), Color(1.0, 0.84, 0.25))

func _on_enemy_event(ev: Dictionary) -> void:
	var t := str(ev.get("type", ""))
	var eid := str(ev.get("enemyId", ""))
	var en: Node2D = enemy_nodes.get(eid, null)
	if t == "hit" and en != null:
		var dmg := int(ev.get("damage", 0))
		var crit := bool(ev.get("isCrit", false))
		var col := Color(1.0, 0.32, 0.24) if crit else Color(1.0, 0.92, 0.48)
		vfx.spawn_floating_text(en.position, ("CHÍ MẠNG -" if crit else "-") + str(dmg), col)

func _on_boss_telegraph(tg: Dictionary) -> void:
	var pos := Vector2(float(tg.get("x", 0)), float(tg.get("y", 0)))
	vfx.spawn_floating_text(pos, "CẢNH BÁO BOSS!", Color(1.0, 0.28, 0.24))

func _on_loot_dropped(loot: Dictionary) -> void:
	var parts: PackedStringArray = []
	parts.append("+%d EXP" % int(loot.get("exp", 0)))
	parts.append("+%d Vàng" % int(loot.get("gold", 0)))
	var items: Dictionary = loot.get("items", {})
	for item_id in items.keys():
		var meta: Dictionary = GameConfig.ITEM_META.get(str(item_id), {"name": str(item_id)})
		parts.append("+%d %s" % [int(items[item_id]), str(meta["name"])])
	vfx.spawn_floating_text(player.position, ", ".join(parts), Color(0.45, 0.96, 0.65))
	if bool(loot.get("leveledUp", false)):
		vfx.spawn_floating_text(player.position + Vector2(0, -24), "THĂNG CẤP " + str(loot.get("newLevel", 1)) + "!", Color(1.0, 0.86, 0.28))

func _on_chest_reward(rw: Dictionary) -> void:
	var tier := str(rw.get("tier", "common"))
	vfx.spawn_chest_burst(player.position, tier)
	var parts: PackedStringArray = [str(rw.get("chestName", "Rương Báu")) + ":"]
	parts.append("+%d Vàng" % int(rw.get("gold", 0)))
	parts.append("+%d EXP" % int(rw.get("exp", 0)))
	var items: Dictionary = rw.get("items", {})
	for item_id in items.keys():
		var meta: Dictionary = GameConfig.ITEM_META.get(str(item_id), {"name": str(item_id)})
		parts.append("+%d %s" % [int(items[item_id]), str(meta["name"])])
	vfx.spawn_floating_text(player.position + Vector2(0, -16), " ".join(parts), Color(1.0, 0.88, 0.34))
	if bool(rw.get("leveledUp", false)):
		vfx.spawn_floating_text(player.position + Vector2(0, -40), "THĂNG CẤP " + str(rw.get("newLevel", 1)) + "!", Color(1.0, 0.86, 0.28))

func _on_notice(msg: String) -> void:
	if msg != "":
		vfx.spawn_floating_text(player.position, msg, Color(1.0, 0.55, 0.38))
