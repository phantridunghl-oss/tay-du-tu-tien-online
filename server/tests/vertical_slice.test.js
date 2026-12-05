const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

const C = require("../src/config/constants");

/**
 * Tạo Nakama Mock đầy đủ trong bộ nhớ và nạp trực tiếp bundle `server/modules/index.js`
 * để kiểm thử đồng thời khả năng chạy single-file bundle lẫn toàn bộ luồng Vertical Slice.
 */
function createNakamaHarness() {
  const storage = new Map();
  const leaderboards = new Map();
  const matches = new Map();
  const rpcs = new Map();
  const matchHandlers = new Map();
  let beforeEmailHook = null;
  let afterEmailHook = null;
  let seq = 1;

  const logs = [];
  const logger = {
    info: (m) => logs.push({ level: "INFO", msg: m }),
    warn: (m) => logs.push({ level: "WARN", msg: m }),
    error: (m) => logs.push({ level: "ERROR", msg: m })
  };

  function makeStorageKey(col, key, uid) {
    return `${uid}::${col}::${key}`;
  }

  const nk = {
    storageRead(reqs) {
      const out = [];
      for (const r of reqs) {
        const rec = storage.get(makeStorageKey(r.collection, r.key, r.userId));
        if (rec) {
          out.push(JSON.parse(JSON.stringify(rec)));
        }
      }
      return out;
    },
    storageWrite(reqs) {
      const acks = [];
      for (const w of reqs) {
        const k = makeStorageKey(w.collection, w.key, w.userId);
        const existing = storage.get(k);
        if (w.version && existing && existing.version !== w.version) {
          throw new Error("Storage version conflict");
        }
        const nextVer = "v" + (seq++);
        storage.set(k, {
          collection: w.collection,
          key: w.key,
          userId: w.userId,
          value: JSON.parse(JSON.stringify(w.value)),
          version: nextVer,
          permissionRead: w.permissionRead,
          permissionWrite: w.permissionWrite
        });
        acks.push({ collection: w.collection, key: w.key, userId: w.userId, version: nextVer });
      }
      return acks;
    },
    storageDelete(reqs) {
      for (const d of reqs) {
        storage.delete(makeStorageKey(d.collection, d.key, d.userId));
      }
    },
    storageList(userId, collection) {
      const objects = [];
      for (const rec of storage.values()) {
        if (rec.userId === userId && rec.collection === collection) {
          objects.push(JSON.parse(JSON.stringify(rec)));
        }
      }
      return { objects };
    },
    leaderboardCreate(id, authoritative, sortOrder, operator, reset, meta) {
      leaderboards.set(id, { id, meta, records: new Map() });
    },
    leaderboardRecordWrite(id, ownerId, username, score, subscore, metadata) {
      const lb = leaderboards.get(id);
      if (!lb) { return; }
      lb.records.set(ownerId, { ownerId, username, score, subscore, metadata });
    },
    leaderboardRecordsList(id, ownerIds, limit) {
      const lb = leaderboards.get(id);
      if (!lb) { return { records: [] }; }
      const arr = Array.from(lb.records.values()).sort((a, b) => b.score - a.score);
      return { records: arr.slice(0, limit || 10) };
    },
    matchList(limit, authoritative, label, minSize, maxSize) {
      const out = [];
      for (const m of matches.values()) {
        const size = Object.keys(m.state.players || {}).length;
        if (size >= (minSize || 0) && size <= (maxSize || 30)) {
          out.push({ matchId: m.matchId, label: m.label, size });
        }
      }
      return out;
    },
    matchCreate(moduleName, params) {
      const handler = matchHandlers.get(moduleName);
      assert.ok(handler, `Missing match handler ${moduleName}`);
      const matchId = `match_${seq++}.${moduleName}`;
      const initRes = handler.matchInit({}, logger, nk, params);
      matches.set(matchId, {
        matchId,
        handler,
        state: initRes.state,
        label: initRes.label,
        tick: 0,
        outbox: []
      });
      return matchId;
    },
    binaryToString(bin) {
      return Buffer.isBuffer(bin) ? bin.toString("utf8") : String(bin);
    }
  };

  const initializer = {
    registerBeforeAuthenticateEmail: (fn) => { beforeEmailHook = fn; },
    registerAfterAuthenticateEmail: (fn) => { afterEmailHook = fn; },
    registerRpc: (id, fn) => { rpcs.set(id, fn); },
    registerMatch: (name, handler) => { matchHandlers.set(name, handler); }
  };

  const bundlePath = path.resolve(__dirname, "../modules/index.js");
  delete require.cache[bundlePath];
  const bundle = require(bundlePath);
  bundle.InitModule({}, logger, nk, initializer);

  function callRpc(userId, rpcId, payload) {
    const fn = rpcs.get(rpcId);
    assert.ok(fn, `RPC not registered: ${rpcId}`);
    const raw = fn({ userId }, logger, nk, JSON.stringify(payload || {}));
    return JSON.parse(raw);
  }

  function joinMatch(matchId, presence) {
    const m = matches.get(matchId);
    assert.ok(m, `Match not found: ${matchId}`);
    const dispatcher = {
      broadcastMessage(opCode, data, presences) {
        m.outbox.push({
          opCode,
          data: JSON.parse(data),
          targets: presences ? presences.map((p) => p.userId) : "ALL"
        });
      }
    };
    const attempt = m.handler.matchJoinAttempt({}, logger, nk, dispatcher, m.tick, m.state, presence, {});
    assert.equal(attempt.accept, true);
    m.state = attempt.state;
    const joined = m.handler.matchJoin({}, logger, nk, dispatcher, m.tick, m.state, [presence]);
    m.state = joined.state;
    return m;
  }

  function leaveMatch(matchId, presence) {
    const m = matches.get(matchId);
    const dispatcher = {
      broadcastMessage(opCode, data, presences) {
        m.outbox.push({
          opCode,
          data: JSON.parse(data),
          targets: presences ? presences.map((p) => p.userId) : "ALL"
        });
      }
    };
    const res = m.handler.matchLeave({}, logger, nk, dispatcher, m.tick, m.state, [presence]);
    m.state = res.state;
  }

  function stepMatch(matchId, messages = [], ticks = 1) {
    const m = matches.get(matchId);
    const dispatcher = {
      broadcastMessage(opCode, data, presences) {
        m.outbox.push({
          opCode,
          data: JSON.parse(data),
          targets: presences ? presences.map((p) => p.userId) : "ALL"
        });
      }
    };
    for (let t = 0; t < ticks; t++) {
      m.tick += 1;
      const batch = t === 0 ? messages.map((msg) => ({
        opCode: msg.opCode,
        sender: msg.sender,
        data: JSON.stringify(msg.data || {})
      })) : [];
      const res = m.handler.matchLoop({}, logger, nk, dispatcher, m.tick, m.state, batch);
      m.state = res.state;
    }
    return m;
  }

  function drainOutbox(matchId) {
    const m = matches.get(matchId);
    const items = m.outbox.slice();
    m.outbox.length = 0;
    return items;
  }

  return {
    nk,
    beforeEmailHook: (d) => beforeEmailHook({}, logger, nk, d),
    afterEmailHook: (ctx, d) => afterEmailHook(ctx, logger, nk, d, {}),
    callRpc,
    joinMatch,
    leaveMatch,
    stepMatch,
    drainOutbox,
    getMatch: (id) => matches.get(id),
    storage
  };
}

test("Vertical slice end-to-end: Auth -> Create -> Thiên Cung -> Hoa Quả Sơn Multiplayer -> Yêu Lang Loot -> Forge -> Re-login on new device", () => {
  const h = createNakamaHarness();

  // 1. Kiểm tra hook đăng ký tài khoản (từ chối mật khẩu yếu, không lưu mật khẩu thường)
  assert.throws(() => {
    h.beforeEmailHook({ create: true, account: { email: "a@b.com", password: "123" } });
  }, /8 ký tự/);

  const normalizedAuth = h.beforeEmailHook({
    create: true,
    account: { email: "  PlayerA@TayDu.Local ", password: "Password123" }
  });
  assert.equal(normalizedAuth.account.email, "playera@taydu.local");
  h.afterEmailHook({ userId: "user-a" }, { created: true });

  // 2. Đăng nhập lần đầu: chưa có nhân vật
  const emptyCheck = h.callRpc("user-a", "character_get", {});
  assert.equal(emptyCheck.ok, true);
  assert.equal(emptyCheck.data.hasCharacter, false);

  // Tạo 2 nhân vật tùy biến (Người chơi A & Người chơi B)
  const createA = h.callRpc("user-a", "character_create", {
    name: "NgoKhongDev",
    gender: "nam",
    hairColor: "#3b2416",
    outfitColor: "#248263",
    faceId: 2
  });
  assert.equal(createA.ok, true);
  assert.equal(createA.data.profile.level, 1);
  assert.equal(createA.data.profile.equipment.weaponId, "gay_go");
  assert.equal(createA.data.stats.maxHp, 100);
  assert.equal(createA.data.stats.maxMp, 50);

  const createB = h.callRpc("user-b", "character_create", {
    name: "BachLong",
    gender: "nu",
    hairColor: "#1a1a22",
    outfitColor: "#2d6a9f",
    faceId: 1
  });
  assert.equal(createB.ok, true);

  // 3. Vào Thiên Cung & hoàn thành hướng dẫn -> chọn "Con Đường Tu Tiên"
  const heavenA = h.callRpc("user-a", "world_enter_zone", { zoneId: "thien_cung" });
  const heavenB = h.callRpc("user-b", "world_enter_zone", { zoneId: "thien_cung" });
  assert.equal(heavenA.ok, true);
  assert.equal(heavenA.data.matchId, heavenB.data.matchId);

  const pathA = h.callRpc("user-a", "quest_action", {
    action: "choose_path",
    pathId: "kiem_tu",
    gongfaId: "kiem_khi"
  });
  assert.equal(pathA.ok, true);
  assert.equal(pathA.data.character.profile.path, "kiem_tu");
  assert.equal(pathA.data.character.profile.equippedGongfa.chu_dong, "kiem_khi");
  assert.ok(pathA.data.character.profile.quests.active.q_hoa_qua_son_1);

  const pathB = h.callRpc("user-b", "quest_action", {
    action: "choose_path",
    pathId: "ho_phap",
    gongfaId: "ho_the_kim_quang"
  });
  assert.equal(pathB.ok, true);

  // 4. Cả 2 cùng dịch chuyển tới Hoa Quả Sơn (chỉ 1 matchId chung cho khu vực)
  const hqsA = h.callRpc("user-a", "world_enter_zone", { zoneId: "hoa_qua_son" });
  const hqsB = h.callRpc("user-b", "world_enter_zone", { zoneId: "hoa_qua_son" });
  assert.equal(hqsA.ok, true);
  assert.equal(hqsA.data.matchId, hqsB.data.matchId);
  const matchId = hqsA.data.matchId;

  const prA = { userId: "user-a", sessionId: "sA", username: "NgoKhongDev" };
  const prB = { userId: "user-b", sessionId: "sB", username: "BachLong" };
  h.joinMatch(matchId, prA);
  h.joinMatch(matchId, prB);
  h.drainOutbox(matchId);

  // Đồng bộ di chuyển + Chat khu vực
  const m = h.getMatch(matchId);
  const firstWolf = m.state.enemies[0];
  m.state.players["user-a"].x = firstWolf.x - 30;
  m.state.players["user-a"].y = firstWolf.y;
  m.state.players["user-b"].x = firstWolf.x + 30;
  m.state.players["user-b"].y = firstWolf.y;

  h.stepMatch(matchId, [
    { opCode: C.OPCODES.MOVE, sender: prA, data: { x: firstWolf.x - 24, y: firstWolf.y, dirX: 1, dirY: 0 } },
    { opCode: C.OPCODES.ZONE_CHAT, sender: prA, data: { channel: "zone", text: "Cùng đánh Yêu Lang nào!" } }
  ], 1);

  const eventsAfterMove = h.drainOutbox(matchId);
  const chatMsg = eventsAfterMove.find((e) => e.opCode === C.OPCODES.CHAT_BROADCAST);
  assert.ok(chatMsg);
  assert.equal(chatMsg.data.text, "Cùng đánh Yêu Lang nào!");

  const snapshot = eventsAfterMove.find((e) => e.opCode === C.OPCODES.SNAPSHOT);
  assert.ok(snapshot);
  assert.equal(snapshot.data.players.length, 2);
  assert.ok(Array.isArray(snapshot.data.chests) && snapshot.data.chests.length === 4);

  // 5. Cả 2 cùng đánh đàn Yêu Lang (User A dùng Kiếm Khí + đánh thường, User B dùng đánh thường)
  h.stepMatch(matchId, [
    { opCode: C.OPCODES.USE_GONGFA, sender: prA, data: { gongfaId: "kiem_khi", targetX: firstWolf.x, targetY: firstWolf.y } },
    { opCode: C.OPCODES.BASIC_ATTACK, sender: prB, data: { dirX: -1, dirY: 0 } }
  ], 1);

  // Hạ nốt con Yêu Lang đầu tiên qua vài nhịp đánh thường
  for (let round = 0; round < 6 && firstWolf.alive; round++) {
    h.stepMatch(matchId, [
      { opCode: C.OPCODES.BASIC_ATTACK, sender: prA, data: { dirX: 1, dirY: 0 } },
      { opCode: C.OPCODES.BASIC_ATTACK, sender: prB, data: { dirX: -1, dirY: 0 } }
    ], 5);
  }
  assert.equal(firstWolf.alive, false);

  const combatOut = h.drainOutbox(matchId);
  const lootDrops = combatOut.filter((e) => e.opCode === C.OPCODES.LOOT_DROP);
  // Cả 2 người chơi đều nhận phần thưởng cá nhân (Linh Thiết)
  const targetsGotLoot = new Set(lootDrops.flatMap((d) => d.targets));
  assert.equal(targetsGotLoot.has("user-a"), true);
  assert.equal(targetsGotLoot.has("user-b"), true);
  assert.ok(lootDrops[0].data.items.linh_thiet >= 1);

  // Hạ thêm 4 Yêu Lang nữa trong đàn 6 con để hoàn tất nhiệm vụ q_hoa_qua_son_1
  for (let wIdx = 1; wIdx <= 4; wIdx++) {
    const wolf = m.state.enemies[wIdx];
    m.state.players["user-a"].x = wolf.x - 25;
    m.state.players["user-a"].y = wolf.y;
    for (let r = 0; r < 8 && wolf.alive; r++) {
      h.stepMatch(matchId, [
        { opCode: C.OPCODES.BASIC_ATTACK, sender: prA, data: { dirX: 1, dirY: 0 } }
      ], 5);
    }
    assert.equal(wolf.alive, false);
  }

  // 5b. Mở Rương Báu tại Hoa Quả Sơn -> nhận quà & khóa cooldown 120s trên server
  h.drainOutbox(matchId);
  m.state.players["user-a"].x = 330;
  m.state.players["user-a"].y = 560;
  h.stepMatch(matchId, [
    { opCode: C.OPCODES.OPEN_CHEST, sender: prA, data: { chestId: "chest_hqs_1" } }
  ], 1);
  const chestOut = h.drainOutbox(matchId);
  const chestReward = chestOut.find((e) => e.opCode === C.OPCODES.CHEST_REWARD);
  assert.ok(chestReward, "Server must send CHEST_REWARD");
  assert.equal(chestReward.data.chestId, "chest_hqs_1");
  assert.ok(chestReward.data.gold >= 80);
  assert.ok(chestReward.data.items.linh_thiet >= 1);
  assert.ok(chestReward.data.readyAt > Date.now());
  const chestEv = chestOut.find((e) => e.opCode === C.OPCODES.PLAYER_EVENT && e.data.type === "chest_opened");
  assert.ok(chestEv);

  // Mở lại ngay lập tức -> từ chối vì cooldown
  h.stepMatch(matchId, [
    { opCode: C.OPCODES.OPEN_CHEST, sender: prA, data: { chestId: "chest_hqs_1" } }
  ], 1);
  const chestCooldownOut = h.drainOutbox(matchId);
  const chestErr = chestCooldownOut.find((e) => e.opCode === C.OPCODES.ERROR_NOTICE);
  assert.ok(chestErr);
  assert.match(chestErr.data.message, /hồi linh khí/);

  // 6. Trả nhiệm vụ Hoa Quả Sơn nhận Kiếm Sắt -> Quay về Thiên Cung -> Lò Rèn nâng lên Kiếm Thép
  const claimHqs = h.callRpc("user-a", "quest_action", { action: "claim", questId: "q_hoa_qua_son_1" });
  assert.equal(claimHqs.ok, true);
  assert.ok(claimHqs.data.character.profile.weapons.kiem_sat);
  assert.ok(claimHqs.data.character.profile.quests.completed.includes("q_hoa_qua_son_1"));

  h.leaveMatch(matchId, prA);
  const backHeaven = h.callRpc("user-a", "world_enter_zone", { zoneId: "thien_cung" });
  assert.equal(backHeaven.ok, true);

  // Thiên Cung là sảnh chờ an toàn -> không cho mở rương
  const safeChestRes = h.callRpc("user-a", "chest_open", { zoneId: "thien_cung", chestId: "chest_hqs_1" });
  assert.equal(safeChestRes.ok, false);

  // Trang bị Kiếm Sắt rồi dùng Lò Rèn rèn Kim Cô Bổng hoặc nâng Kiếm Sắt -> Kiếm Thép nếu đủ Hỏa Tinh
  const equipIron = h.callRpc("user-a", "equipment_action", { action: "equip_weapon", weaponId: "kiem_sat" });
  assert.equal(equipIron.ok, true);
  assert.equal(equipIron.data.character.profile.equipment.weaponId, "kiem_sat");

  // Chế tạo Như Ý Kim Cô Bổng tại Lò Rèn bằng Linh Thiết vừa farm ở Hoa Quả Sơn!
  const craftKcb = h.callRpc("user-a", "forge_upgrade", { action: "craft_mythic", weaponId: "nhu_y_kim_co_bong" });
  assert.equal(craftKcb.ok, true);
  assert.equal(craftKcb.data.character.profile.equipment.weaponId, "nhu_y_kim_co_bong");

  // 7. Giả lập ĐĂNG NHẬP TRÊN THIẾT BỊ KHÁC: gọi character_get bằng phiên mới hoàn toàn
  const device2Load = h.callRpc("user-a", "character_get", {});
  assert.equal(device2Load.ok, true);
  assert.equal(device2Load.data.hasCharacter, true);
  const p2 = device2Load.data.profile;
  assert.equal(p2.name, "NgoKhongDev");
  assert.equal(p2.appearance.outfitColor, "#248263");
  assert.equal(p2.equipment.weaponId, "nhu_y_kim_co_bong");
  assert.ok(p2.level >= 2);
  assert.equal(p2.lastSafeZone, "thien_cung");
  assert.ok(p2.quests.completed.includes("q_hoa_qua_son_1"));
  assert.equal(p2.equippedGongfa.chu_dong, "kiem_khi");
  assert.ok(p2.openedChests && p2.openedChests.chest_hqs_1 > Date.now());

  // 8. Kiểm tra khóa cấp Boss Arena trước khi đạt cấp 10, sau đó kiểm tra Boss Arena telegraph trên mặt đất
  const bossBlocked = h.callRpc("user-a", "world_enter_zone", { zoneId: "boss_arena" });
  assert.equal(bossBlocked.ok, false);
  assert.match(bossBlocked.error, /cấp 10/);

  // Mô phỏng người chơi tu luyện lên cấp 10 trên server rồi vào Boss Arena
  for (const [k, rec] of h.storage.entries()) {
    if (k.startsWith("user-a::characters::profile")) {
      rec.value.level = 10;
    }
  }
  const bossZone = h.callRpc("user-a", "world_enter_zone", { zoneId: "boss_arena" });
  assert.equal(bossZone.ok, true);
  const bossMatchId = bossZone.data.matchId;
  h.joinMatch(bossMatchId, prA);
  h.drainOutbox(bossMatchId);
  const bm = h.getMatch(bossMatchId);
  const boss1 = bm.state.enemies[0];
  bm.state.players["user-a"].x = boss1.x + 80;
  bm.state.players["user-a"].y = boss1.y;
  // Tua 70 ticks (7 giây) để Boss tung skill có cảnh báo telegraph trên mặt đất
  h.stepMatch(bossMatchId, [], 70);
  const bossOut = h.drainOutbox(bossMatchId);
  const telegraph = bossOut.find((e) => e.opCode === C.OPCODES.BOSS_TELEGRAPH);
  assert.ok(telegraph, "Boss must emit ground telegraph before skill detonation");
  assert.equal(telegraph.data.shape, "circle");
  assert.ok(telegraph.data.radius > 100);
});
