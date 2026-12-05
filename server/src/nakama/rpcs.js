/**
 * Các RPC endpoint của Tây Du Tu Tiên Online.
 * Mọi RPC đều xác thực `ctx.userId` từ JWT Session và trả JSON đồng nhất:
 * `{ ok: true, data: ... }` hoặc `{ ok: false, error: "..." }`.
 */

var C = require("../config/constants");
var Char = require("../domain/character");
var Stats = require("../domain/stats");
var Prog = require("../domain/progression");
var Store = require("./storage");

function parsePayload(payload) {
  if (!payload) { return {}; }
  if (typeof payload === "object") { return payload; }
  try {
    return JSON.parse(payload);
  } catch (e) {
    return {};
  }
}

function ok(data) {
  return JSON.stringify({ ok: true, data: data });
}

function fail(message) {
  return JSON.stringify({ ok: false, error: message });
}

function requireUser(ctx) {
  if (!ctx || !ctx.userId) {
    throw new Error("Phiên đăng nhập không hợp lệ.");
  }
  return ctx.userId;
}

function buildProfileResponse(profile, warehouseItems) {
  var stats = Stats.computeCharacterStats(profile);
  return {
    profile: profile,
    stats: stats,
    expToNext: Stats.expForNextLevel(profile.level),
    warehouse: warehouseItems || {}
  };
}

/**
 * RPC: character_get
 * Tải toàn bộ nhân vật, trang bị, túi đồ, công pháp, nhiệm vụ và vị trí an toàn gần nhất.
 * Dùng khi đăng nhập lần đầu hoặc chuyển sang thiết bị mới.
 */
function rpcCharacterGet(ctx, logger, nk, payload) {
  try {
    var userId = requireUser(ctx);
    var loaded = Store.loadCharacterProfile(nk, userId, Date.now());
    if (!loaded) {
      return ok({ hasCharacter: false });
    }
    var wh = Store.loadWarehouse(nk, userId);
    var res = buildProfileResponse(loaded.profile, wh.items);
    res.hasCharacter = true;
    return ok(res);
  } catch (e) {
    return fail(e.message);
  }
}

/**
 * RPC: character_create
 * Tạo nhân vật Tán Tu cấp 1 mặc trang phục xanh (hoặc màu tùy chọn), Gậy Gỗ cấp 1 tại Thiên Cung.
 */
function rpcCharacterCreate(ctx, logger, nk, payload) {
  try {
    var userId = requireUser(ctx);
    var existing = Store.loadCharacterProfile(nk, userId, Date.now());
    if (existing) {
      return fail("Tài khoản đã có nhân vật. Hãy tải nhân vật hiện có.");
    }
    var input = parsePayload(payload);
    var created = Char.createDefaultCharacter(userId, input, Date.now());
    if (!created.ok) {
      return fail(created.error);
    }
    Store.saveCharacterProfile(nk, logger, userId, created.profile, null);
    var res = buildProfileResponse(created.profile, {});
    res.hasCharacter = true;
    return ok(res);
  } catch (e) {
    return fail(e.message);
  }
}

/**
 * RPC: world_enter_zone
 * Kiểm tra điều kiện mở khóa khu vực, tìm match authoritative đang mở cho khu vực đó
 * hoặc khởi tạo match mới, đồng thời cập nhật vị trí an toàn nếu quay về Thiên Cung.
 */
function rpcWorldEnterZone(ctx, logger, nk, payload) {
  try {
    var userId = requireUser(ctx);
    var body = parsePayload(payload);
    var zoneId = body.zoneId || "thien_cung";
    var loaded = Store.loadCharacterProfile(nk, userId, Date.now());
    if (!loaded) {
      return fail("Chưa có nhân vật. Vui lòng tạo nhân vật trước.");
    }
    var profile = loaded.profile;
    var unlock = Prog.isZoneUnlocked(profile, zoneId);
    if (!unlock.ok) {
      return fail(unlock.error);
    }
    var zoneDef = C.ZONES[zoneId];
    if (zoneDef.isBossZone && !body.skipBossCheck) {
      var bossCheck = Prog.checkAndConsumeBossEntry(profile, !!body.useTicket, Date.now());
      if (!bossCheck.ok) {
        return fail(bossCheck.error);
      }
    }

    if (zoneDef.isSafeZone) {
      Char.recordSafeLocation(profile, zoneId, zoneDef.spawnPoint);
    } else {
      profile.currentZone = zoneId;
    }
    Store.saveCharacterProfile(nk, logger, userId, profile, loaded.version);

    // Tìm authoritative match hiện có của khu vực chưa đầy (< 30 người)
    var matches = nk.matchList(25, true, "", 0, 29, "");
    var matchId = null;
    var i;
    for (i = 0; i < matches.length; i++) {
      var m = matches[i];
      if (m && m.label) {
        try {
          var parsedLabel = JSON.parse(m.label);
          if (parsedLabel && parsedLabel.zoneId === zoneId) {
            matchId = m.matchId;
            break;
          }
        } catch (err) {
          // Bỏ qua label không hợp lệ
        }
      }
    }
    if (!matchId) {
      matchId = nk.matchCreate("zone_match", { zoneId: zoneId, channel: 1 });
    }

    return ok({
      matchId: matchId,
      zone: zoneDef,
      profile: profile,
      stats: Stats.computeCharacterStats(profile)
    });
  } catch (e) {
    return fail(e.message);
  }
}

/**
 * RPC: quest_action
 * Nhận nhiệm vụ, hoàn thành hướng dẫn, chọn hướng "Con Đường Tu Tiên", trả thưởng nhiệm vụ.
 */
function rpcQuestAction(ctx, logger, nk, payload) {
  try {
    var userId = requireUser(ctx);
    var body = parsePayload(payload);
    var loaded = Store.loadCharacterProfile(nk, userId, Date.now());
    if (!loaded) { return fail("Không tìm thấy nhân vật."); }
    var profile = loaded.profile;
    var action = body.action || "";
    var result = null;

    if (action === "talk_guide") {
      Prog.advanceQuestProgress(profile, "talk", "npc_huong_dan", 1);
      if (Prog.isQuestReadyToClaim(profile, "q_tutorial_thien_cung")) {
        result = Prog.claimQuestReward(profile, "q_tutorial_thien_cung", Date.now());
      } else {
        result = { ok: true, message: "Đã trò chuyện với Thái Bạch Kim Tinh." };
      }
    } else if (action === "choose_path") {
      result = Prog.completeTutorialAndChoosePath(profile, body.pathId, body.gongfaId, Date.now());
    } else if (action === "accept") {
      result = Prog.acceptQuest(profile, body.questId, Date.now());
    } else if (action === "claim") {
      result = Prog.claimQuestReward(profile, body.questId, Date.now());
    } else {
      return fail("Hành động nhiệm vụ không hợp lệ.");
    }

    if (!result || !result.ok) {
      return fail(result ? result.error : "Lỗi xử lý nhiệm vụ.");
    }
    Store.saveCharacterProfile(nk, logger, userId, profile, loaded.version);
    return ok({ actionResult: result, character: buildProfileResponse(profile) });
  } catch (e) {
    return fail(e.message);
  }
}

/**
 * RPC: equipment_action
 * Trang bị vũ khí (chặn nội dung Coming Soon như Tru Tiên Tứ Kiếm) hoặc giáp.
 */
function rpcEquipmentAction(ctx, logger, nk, payload) {
  try {
    var userId = requireUser(ctx);
    var body = parsePayload(payload);
    var loaded = Store.loadCharacterProfile(nk, userId, Date.now());
    if (!loaded) { return fail("Không tìm thấy nhân vật."); }
    var profile = loaded.profile;
    var res = null;
    if (body.action === "equip_weapon") {
      res = Prog.equipWeapon(profile, body.weaponId);
    } else if (body.action === "equip_armor") {
      res = Prog.equipArmor(profile, body.armorId);
    } else {
      return fail("Hành động trang bị không hợp lệ.");
    }
    if (!res.ok) { return fail(res.error); }
    Store.saveCharacterProfile(nk, logger, userId, profile, loaded.version);
    return ok({ actionResult: res, character: buildProfileResponse(profile) });
  } catch (e) {
    return fail(e.message);
  }
}

/**
 * RPC: gongfa_action
 * Học công pháp từ sách, trang bị vào ô (1 Chủ động, 1 Phòng thủ, 1 Bị động) hoặc nâng cấp 1-5.
 */
function rpcGongfaAction(ctx, logger, nk, payload) {
  try {
    var userId = requireUser(ctx);
    var body = parsePayload(payload);
    var loaded = Store.loadCharacterProfile(nk, userId, Date.now());
    if (!loaded) { return fail("Không tìm thấy nhân vật."); }
    var profile = loaded.profile;
    var res = null;
    if (body.action === "learn") {
      res = Prog.learnGongfaFromItem(profile, body.itemId);
    } else if (body.action === "equip") {
      res = Prog.equipGongfa(profile, body.gongfaId);
    } else if (body.action === "upgrade") {
      res = Prog.upgradeGongfa(profile, body.gongfaId);
    } else {
      return fail("Hành động công pháp không hợp lệ.");
    }
    if (!res.ok) { return fail(res.error); }
    Store.saveCharacterProfile(nk, logger, userId, profile, loaded.version);
    return ok({ actionResult: res, character: buildProfileResponse(profile) });
  } catch (e) {
    return fail(e.message);
  }
}

/**
 * RPC: forge_upgrade
 * Rèn vũ khí chuỗi cơ bản, thần khí Kim Cô Bổng / Nỏ Liên Châu, nâng sao/cấp (Phúc Duyên) và đổi 10 mảnh.
 */
function rpcForgeUpgrade(ctx, logger, nk, payload) {
  try {
    var userId = requireUser(ctx);
    var body = parsePayload(payload);
    var loaded = Store.loadCharacterProfile(nk, userId, Date.now());
    if (!loaded) { return fail("Không tìm thấy nhân vật."); }
    var profile = loaded.profile;
    var res = Prog.forgeAction(profile, body.action, body);
    if (!res.ok) { return fail(res.error); }
    Store.saveCharacterProfile(nk, logger, userId, profile, loaded.version);
    return ok({ actionResult: res, character: buildProfileResponse(profile) });
  } catch (e) {
    return fail(e.message);
  }
}

/**
 * RPC: boss_enter_check
 * Kiểm tra lượt đánh Boss ngày (3/3) hoặc sử dụng Vé Thiên Cung.
 */
function rpcBossEnterCheck(ctx, logger, nk, payload) {
  try {
    var userId = requireUser(ctx);
    var body = parsePayload(payload);
    var loaded = Store.loadCharacterProfile(nk, userId, Date.now());
    if (!loaded) { return fail("Không tìm thấy nhân vật."); }
    var profile = loaded.profile;
    var bd = profile.bossDaily;
    return ok({
      used: bd.used,
      limit: bd.limit,
      remaining: Math.max(0, bd.limit - bd.used),
      tickets: (profile.inventory && profile.inventory.ve_thien_cung) || 0,
      canUseTicket: !!body.useTicket && (((profile.inventory && profile.inventory.ve_thien_cung) || 0) > 0)
    });
  } catch (e) {
    return fail(e.message);
  }
}

/**
 * RPC: warehouse_transfer
 * Cất hoặc rút vật phẩm giữa Túi đồ và Kho đồ Thiên Cung.
 */
function rpcWarehouseTransfer(ctx, logger, nk, payload) {
  try {
    var userId = requireUser(ctx);
    var body = parsePayload(payload);
    var itemId = body.itemId;
    var qty = Math.max(1, parseInt(body.quantity || 1, 10));
    var direction = body.direction || "deposit"; // deposit | withdraw
    if (!itemId || !C.ITEMS[itemId]) { return fail("Vật phẩm không hợp lệ."); }

    var loaded = Store.loadCharacterProfile(nk, userId, Date.now());
    if (!loaded) { return fail("Không tìm thấy nhân vật."); }
    var profile = loaded.profile;
    var wh = Store.loadWarehouse(nk, userId);

    if (direction === "deposit") {
      var haveInv = (profile.inventory && profile.inventory[itemId]) || 0;
      if (haveInv < qty) { return fail("Không đủ vật phẩm trong túi đồ."); }
      profile.inventory[itemId] -= qty;
      wh.items[itemId] = (wh.items[itemId] || 0) + qty;
    } else if (direction === "withdraw") {
      var haveWh = wh.items[itemId] || 0;
      if (haveWh < qty) { return fail("Không đủ vật phẩm trong kho đồ."); }
      wh.items[itemId] -= qty;
      Prog.addItemToInventory(profile, itemId, qty);
    } else {
      return fail("Thao tác kho đồ không hợp lệ.");
    }

    Store.saveWarehouse(nk, userId, wh.items, wh.version);
    Store.saveCharacterProfile(nk, logger, userId, profile, loaded.version);
    return ok(buildProfileResponse(profile, wh.items));
  } catch (e) {
    return fail(e.message);
  }
}

/**
 * RPC: party_manage
 * Quản lý tổ đội tại Thiên Cung: list, create, join, leave.
 */
function rpcPartyManage(ctx, logger, nk, payload) {
  try {
    var userId = requireUser(ctx);
    var body = parsePayload(payload);
    var loaded = Store.loadCharacterProfile(nk, userId, Date.now());
    if (!loaded) { return fail("Không tìm thấy nhân vật."); }
    var profile = loaded.profile;
    var action = body.action || "list";

    if (action === "list") {
      return ok({ parties: Store.listParties(nk) });
    }
    if (action === "create") {
      var partyId = "party_" + userId.slice(0, 8);
      var party = {
        id: partyId,
        name: (body.name || ("Đội của " + profile.name)).slice(0, 28),
        leaderId: userId,
        members: [{ userId: userId, name: profile.name, level: profile.level, path: profile.path || "tan_tu" }],
        createdAt: Date.now()
      };
      Store.saveParty(nk, party);
      return ok({ party: party, parties: Store.listParties(nk) });
    }
    if (action === "join") {
      var p = Store.loadParty(nk, body.partyId);
      if (!p) { return fail("Tổ đội không tồn tại hoặc đã giải tán."); }
      if (p.members.length >= 4) { return fail("Tổ đội đã đủ 4 thành viên."); }
      var exists = false;
      var i;
      for (i = 0; i < p.members.length; i++) {
        if (p.members[i].userId === userId) { exists = true; break; }
      }
      if (!exists) {
        p.members.push({ userId: userId, name: profile.name, level: profile.level, path: profile.path || "tan_tu" });
        Store.saveParty(nk, p);
      }
      return ok({ party: p, parties: Store.listParties(nk) });
    }
    if (action === "leave") {
      var target = Store.loadParty(nk, body.partyId);
      if (target) {
        var nextMembers = [];
        var j;
        for (j = 0; j < target.members.length; j++) {
          if (target.members[j].userId !== userId) {
            nextMembers.push(target.members[j]);
          }
        }
        if (nextMembers.length === 0) {
          Store.deleteParty(nk, target.id);
        } else {
          target.members = nextMembers;
          if (target.leaderId === userId) {
            target.leaderId = nextMembers[0].userId;
          }
          Store.saveParty(nk, target);
        }
      }
      return ok({ party: null, parties: Store.listParties(nk) });
    }
    return fail("Hành động tổ đội không hợp lệ.");
  } catch (e) {
    return fail(e.message);
  }
}

/**
 * RPC: leaderboard_top
 * Truy vấn Phong Thần Bảng (lực chiến hoặc diệt Boss).
 */
function rpcLeaderboardTop(ctx, logger, nk, payload) {
  try {
    requireUser(ctx);
    var body = parsePayload(payload);
    var boardId = body.boardId === "boss_slayer" ? "boss_slayer" : "cultivator_power";
    var res = nk.leaderboardRecordsList(boardId, [], 15, "", 0);
    return ok({
      boardId: boardId,
      records: (res && res.records) ? res.records : []
    });
  } catch (e) {
    return fail(e.message);
  }
}

/**
 * RPC: chest_open
 * Mở rương báu trong khu vực và lưu cooldown cá nhân theo thời gian máy chủ.
 */
function rpcChestOpen(ctx, logger, nk, payload) {
  try {
    var userId = requireUser(ctx);
    var body = parsePayload(payload);
    var nowMs = Date.now();
    var loaded = Store.loadCharacterProfile(nk, userId, nowMs);
    if (!loaded) { return fail("Không tìm thấy nhân vật."); }
    var profile = loaded.profile;
    var zoneId = body.zoneId || profile.currentZone;
    var res = Prog.openTreasureChest(profile, zoneId, body.chestId, nowMs);
    if (!res.ok) { return fail(res.error); }
    Store.saveCharacterProfile(nk, logger, userId, profile, loaded.version);
    return ok({ actionResult: res, character: buildProfileResponse(profile) });
  } catch (e) {
    return fail(e.message);
  }
}

module.exports = {
  rpcCharacterGet: rpcCharacterGet,
  rpcCharacterCreate: rpcCharacterCreate,
  rpcWorldEnterZone: rpcWorldEnterZone,
  rpcQuestAction: rpcQuestAction,
  rpcEquipmentAction: rpcEquipmentAction,
  rpcGongfaAction: rpcGongfaAction,
  rpcForgeUpgrade: rpcForgeUpgrade,
  rpcBossEnterCheck: rpcBossEnterCheck,
  rpcWarehouseTransfer: rpcWarehouseTransfer,
  rpcPartyManage: rpcPartyManage,
  rpcLeaderboardTop: rpcLeaderboardTop,
  rpcChestOpen: rpcChestOpen
};
