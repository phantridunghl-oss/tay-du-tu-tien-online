/**
 * Quản lý tiến trình nhân vật: Nhiệm vụ, Con Đường Tu Tiên, Trang bị,
 * Công pháp, Lò Rèn 5 cấp × 5 sao (Phúc Duyên), Kho đồ và Giới hạn Boss ngày.
 */

var C = require("../config/constants");
var Char = require("./character");
var Stats = require("./stats");

function defaultRng() {
  return Math.random();
}

function addItemToInventory(profile, itemId, qty) {
  var amount = Math.max(0, Math.floor(qty || 0));
  if (amount <= 0) { return; }
  if (!profile.inventory) { profile.inventory = {}; }
  profile.inventory[itemId] = (profile.inventory[itemId] || 0) + amount;
}

function hasMaterials(profile, reqMap) {
  var key;
  for (key in reqMap) {
    if (Stats.hasOwn(reqMap, key)) {
      if (((profile.inventory && profile.inventory[key]) || 0) < reqMap[key]) {
        return false;
      }
    }
  }
  return true;
}

function consumeMaterials(profile, reqMap, ratio) {
  var mult = typeof ratio === "number" ? ratio : 1.0;
  var key;
  for (key in reqMap) {
    if (Stats.hasOwn(reqMap, key)) {
      var used = Math.ceil(reqMap[key] * mult);
      profile.inventory[key] = Math.max(0, (profile.inventory[key] || 0) - used);
    }
  }
}

function syncCollectQuests(profile) {
  var active = (profile.quests && profile.quests.active) ? profile.quests.active : {};
  var qId;
  for (qId in active) {
    if (Stats.hasOwn(active, qId)) {
      var qState = active[qId];
      var qDef = C.QUESTS[qId];
      if (!qDef) { continue; }
      var i;
      for (i = 0; i < qDef.objectives.length; i++) {
        var obj = qDef.objectives[i];
        if (obj.type === "collect") {
          var invCount = (profile.inventory && profile.inventory[obj.target]) || 0;
          qState.progress[obj.id] = Math.min(obj.required, invCount);
        }
      }
    }
  }
}

function advanceQuestProgress(profile, eventType, targetId, amount) {
  var qty = amount || 1;
  var active = (profile.quests && profile.quests.active) ? profile.quests.active : {};
  var updated = [];
  var qId;
  for (qId in active) {
    if (Stats.hasOwn(active, qId)) {
      var qState = active[qId];
      var qDef = C.QUESTS[qId];
      if (!qDef) { continue; }
      var i;
      for (i = 0; i < qDef.objectives.length; i++) {
        var obj = qDef.objectives[i];
        if (obj.type === eventType && (obj.target === targetId || obj.target === "any")) {
          var cur = qState.progress[obj.id] || 0;
          var next = Math.min(obj.required, cur + qty);
          if (next !== cur) {
            qState.progress[obj.id] = next;
            updated.push(qId);
          }
        }
      }
    }
  }
  syncCollectQuests(profile);
  return updated;
}

function isQuestReadyToClaim(profile, questId) {
  var qState = profile.quests && profile.quests.active && profile.quests.active[questId];
  var qDef = C.QUESTS[questId];
  if (!qState || !qDef) { return false; }
  syncCollectQuests(profile);
  var i;
  for (i = 0; i < qDef.objectives.length; i++) {
    var obj = qDef.objectives[i];
    if ((qState.progress[obj.id] || 0) < obj.required) {
      return false;
    }
  }
  return true;
}

function acceptQuest(profile, questId, nowMs) {
  var qDef = C.QUESTS[questId];
  if (!qDef) {
    return { ok: false, error: "Nhiệm vụ không tồn tại." };
  }
  if (profile.quests.completed.indexOf(questId) !== -1) {
    return { ok: false, error: "Bạn đã hoàn thành nhiệm vụ này rồi." };
  }
  if (profile.quests.active[questId]) {
    return { ok: false, error: "Nhiệm vụ đang thực hiện." };
  }
  var progress = {};
  var i;
  for (i = 0; i < qDef.objectives.length; i++) {
    progress[qDef.objectives[i].id] = 0;
  }
  profile.quests.active[questId] = {
    id: questId,
    progress: progress,
    acceptedAt: nowMs || Date.now()
  };
  syncCollectQuests(profile);
  return { ok: true, questId: questId };
}

function claimQuestReward(profile, questId, nowMs) {
  if (!isQuestReadyToClaim(profile, questId)) {
    return { ok: false, error: "Nhiệm vụ chưa hoàn thành đủ mục tiêu." };
  }
  var qDef = C.QUESTS[questId];
  delete profile.quests.active[questId];
  if (profile.quests.completed.indexOf(questId) === -1) {
    profile.quests.completed.push(questId);
  }

  var rewards = qDef.rewards || {};
  var levelResult = Char.addExpAndLevelUp(profile, rewards.exp || 0);
  profile.gold = (profile.gold || 0) + (rewards.gold || 0);

  if (rewards.items) {
    var itemId;
    for (itemId in rewards.items) {
      if (Stats.hasOwn(rewards.items, itemId)) {
        addItemToInventory(profile, itemId, rewards.items[itemId]);
      }
    }
  }
  if (rewards.weaponId && C.WEAPONS[rewards.weaponId]) {
    if (!profile.weapons[rewards.weaponId]) {
      profile.weapons[rewards.weaponId] = { unlocked: true, level: 1, stars: 0, luck: 0 };
    }
  }
  if (qDef.nextQuest && !profile.quests.active[qDef.nextQuest] && profile.quests.completed.indexOf(qDef.nextQuest) === -1) {
    acceptQuest(profile, qDef.nextQuest, nowMs);
  }
  profile.updatedAt = nowMs || Date.now();
  return { ok: true, questId: questId, rewards: rewards, levelResult: levelResult };
}

function completeTutorialAndChoosePath(profile, pathId, starterGongfaId, nowMs) {
  // Nếu vẫn ở q_tutorial_thien_cung, tự hoàn tất bước hướng dẫn trước
  if (profile.quests.active.q_tutorial_thien_cung) {
    advanceQuestProgress(profile, "talk", "npc_huong_dan", 1);
    claimQuestReward(profile, "q_tutorial_thien_cung", nowMs);
  }
  var pDef = C.PATHS[pathId];
  if (!pDef) {
    return { ok: false, error: "Hướng tu tiên không hợp lệ (chọn kiem_tu, phap_tu hoặc ho_phap)." };
  }
  var gDef = C.GONGFAS[starterGongfaId];
  if (!gDef || !gDef.isBasicSix) {
    return { ok: false, error: "Vui lòng chọn 1 trong 6 công pháp cơ bản làm công pháp khởi đầu." };
  }

  profile.path = pathId;
  profile.title = pDef.name + " Nhập Môn";

  // Mở khóa & trang bị công pháp khởi đầu + công pháp bị động theo hướng
  if (!profile.gongfas[starterGongfaId]) {
    profile.gongfas[starterGongfaId] = { level: 1 };
  }
  profile.equippedGongfa[gDef.slotType] = starterGongfaId;

  if (pDef.starterPassive && C.GONGFAS[pDef.starterPassive]) {
    if (!profile.gongfas[pDef.starterPassive]) {
      profile.gongfas[pDef.starterPassive] = { level: 1 };
    }
    profile.equippedGongfa.bi_dong = pDef.starterPassive;
  }

  if (profile.quests.active.q_con_duong_tu_tien) {
    advanceQuestProgress(profile, "choose_path", "any", 1);
    claimQuestReward(profile, "q_con_duong_tu_tien", nowMs);
  }

  profile.updatedAt = nowMs || Date.now();
  return {
    ok: true,
    path: pathId,
    starterGongfaId: starterGongfaId,
    starterPassive: pDef.starterPassive
  };
}

function equipWeapon(profile, weaponId) {
  var wDef = C.WEAPONS[weaponId];
  if (!wDef) {
    return { ok: false, error: "Vũ khí không tồn tại." };
  }
  if (wDef.comingSoon) {
    return { ok: false, error: wDef.name + " là nội dung sắp có (Coming Soon), chưa mở trong MVP." };
  }
  if (!profile.weapons || !profile.weapons[weaponId] || !profile.weapons[weaponId].unlocked) {
    return { ok: false, error: "Bạn chưa sở hữu " + wDef.name + "." };
  }
  profile.equipment.weaponId = weaponId;
  profile.updatedAt = Date.now();
  return { ok: true, weaponId: weaponId, stats: Stats.computeCharacterStats(profile) };
}

function equipArmor(profile, armorId) {
  var aDef = C.ARMORS[armorId];
  if (!aDef) {
    return { ok: false, error: "Trang bị giáp không tồn tại." };
  }
  if (!profile.armors || !profile.armors[armorId]) {
    return { ok: false, error: "Bạn chưa rèn trang bị này." };
  }
  profile.equipment[aDef.slot] = armorId;
  profile.updatedAt = Date.now();
  return { ok: true, armorId: armorId, stats: Stats.computeCharacterStats(profile) };
}

function learnGongfaFromItem(profile, itemId) {
  var itemDef = C.ITEMS[itemId];
  if (!itemDef || itemDef.type !== "skill_book") {
    return { ok: false, error: "Vật phẩm không phải sách công pháp." };
  }
  if (((profile.inventory && profile.inventory[itemId]) || 0) < 1) {
    return { ok: false, error: "Bạn không có " + itemDef.name + " trong túi." };
  }
  var gongfaId = itemDef.unlocksGongfa;
  if (profile.gongfas && profile.gongfas[gongfaId]) {
    return { ok: false, error: "Bạn đã học công pháp này rồi." };
  }
  profile.inventory[itemId] -= 1;
  profile.gongfas[gongfaId] = { level: 1 };
  profile.updatedAt = Date.now();
  return { ok: true, gongfaId: gongfaId };
}

function equipGongfa(profile, gongfaId) {
  var gDef = C.GONGFAS[gongfaId];
  if (!gDef) {
    return { ok: false, error: "Công pháp không tồn tại." };
  }
  if (!profile.gongfas || !profile.gongfas[gongfaId]) {
    return { ok: false, error: "Bạn chưa mở khóa công pháp " + gDef.name + "." };
  }
  // Chỉ trang bị tối đa 1 Chủ động, 1 Phòng thủ và 1 Bị động
  profile.equippedGongfa[gDef.slotType] = gongfaId;
  profile.updatedAt = Date.now();
  return {
    ok: true,
    equippedGongfa: profile.equippedGongfa,
    stats: Stats.computeCharacterStats(profile)
  };
}

function upgradeGongfa(profile, gongfaId) {
  var gDef = C.GONGFAS[gongfaId];
  if (!gDef) {
    return { ok: false, error: "Công pháp không tồn tại." };
  }
  var gState = profile.gongfas && profile.gongfas[gongfaId];
  if (!gState) {
    return { ok: false, error: "Bạn chưa học công pháp này." };
  }
  if (gState.level >= gDef.maxLevel) {
    return { ok: false, error: gDef.name + " đã đạt cấp tối đa (" + gDef.maxLevel + ")." };
  }
  var goldCost = gState.level * 300;
  var linhThietCost = gState.level * 2;
  if ((profile.gold || 0) < goldCost) {
    return { ok: false, error: "Cần " + goldCost + " vàng để nâng cấp công pháp." };
  }
  if (((profile.inventory && profile.inventory.linh_thiet) || 0) < linhThietCost) {
    return { ok: false, error: "Cần " + linhThietCost + " Linh Thiết để lĩnh ngộ tầng tiếp theo." };
  }
  profile.gold -= goldCost;
  profile.inventory.linh_thiet -= linhThietCost;
  gState.level += 1;
  profile.updatedAt = Date.now();
  return {
    ok: true,
    gongfaId: gongfaId,
    newLevel: gState.level,
    stats: Stats.computeCharacterStats(profile)
  };
}

function forgeAction(profile, action, params, rng) {
  var r = rng || defaultRng;
  var p = params || {};

  if (action === "exchange_shards") {
    var shardId = p.shardId;
    var itemDef = C.ITEMS[shardId];
    if (!itemDef || itemDef.type !== "shard" || !itemDef.exchangesTo) {
      return { ok: false, error: "Loại mảnh nguyên liệu không hợp lệ." };
    }
    var count = (profile.inventory && profile.inventory[shardId]) || 0;
    if (count < 10) {
      return { ok: false, error: "Cần 10 " + itemDef.name + " để đổi 1 nguyên liệu hoàn chỉnh." };
    }
    profile.inventory[shardId] -= 10;
    addItemToInventory(profile, itemDef.exchangesTo, 1);
    profile.updatedAt = Date.now();
    return { ok: true, exchanged: itemDef.exchangesTo, amount: 1 };
  }

  if (action === "upgrade_basic_chain") {
    var currentWpnId = p.weaponId || profile.equipment.weaponId;
    var recipe = C.BASIC_CHAIN_UPGRADES[currentWpnId];
    if (!recipe) {
      return { ok: false, error: "Vũ khí này không nằm trong chuỗi nâng cấp cơ bản hoặc đã đạt cấp tối đa." };
    }
    if (!profile.weapons[currentWpnId]) {
      return { ok: false, error: "Bạn chưa sở hữu vũ khí gốc để nâng cấp." };
    }
    if ((profile.gold || 0) < recipe.gold) {
      return { ok: false, error: "Cần " + recipe.gold + " vàng để rèn." };
    }
    if (!hasMaterials(profile, recipe.materials)) {
      return { ok: false, error: "Chưa đủ nguyên liệu để rèn " + C.WEAPONS[recipe.nextWeaponId].name + "." };
    }
    profile.gold -= recipe.gold;
    consumeMaterials(profile, recipe.materials, 1.0);
    profile.weapons[recipe.nextWeaponId] = { unlocked: true, level: 1, stars: 0, luck: 0 };
    if (profile.equipment.weaponId === currentWpnId) {
      profile.equipment.weaponId = recipe.nextWeaponId;
    }
    profile.updatedAt = Date.now();
    return {
      ok: true,
      newWeaponId: recipe.nextWeaponId,
      stats: Stats.computeCharacterStats(profile)
    };
  }

  if (action === "craft_mythic") {
    var targetId = p.weaponId;
    if (targetId === "tru_tien_tu_kiem") {
      return { ok: false, error: "Tru Tiên Tứ Kiếm là nội dung sắp có (Coming Soon)." };
    }
    var craftRec = C.MYTHIC_CRAFT_RECIPES[targetId];
    if (!craftRec) {
      return { ok: false, error: "Không tìm thấy công thức rèn thần khí này." };
    }
    if (profile.weapons[targetId] && profile.weapons[targetId].unlocked) {
      return { ok: false, error: "Bạn đã sở hữu " + C.WEAPONS[targetId].name + "." };
    }
    if ((profile.gold || 0) < craftRec.gold) {
      return { ok: false, error: "Cần " + craftRec.gold + " vàng." };
    }
    if (!hasMaterials(profile, craftRec.materials)) {
      return { ok: false, error: "Chưa đủ nguyên liệu rèn." };
    }
    profile.gold -= craftRec.gold;
    consumeMaterials(profile, craftRec.materials, 1.0);
    profile.weapons[targetId] = { unlocked: true, level: 1, stars: 0, luck: 0 };
    profile.equipment.weaponId = targetId;
    profile.updatedAt = Date.now();
    return { ok: true, weaponId: targetId, stats: Stats.computeCharacterStats(profile) };
  }

  if (action === "upgrade_mythic_star") {
    var wId = p.weaponId;
    var wDef = C.WEAPONS[wId];
    var wState = profile.weapons && profile.weapons[wId];
    if (!wDef || wDef.category !== "mythic" || !wState) {
      return { ok: false, error: "Vũ khí thần khí chưa mở khóa." };
    }
    if (wState.stars >= 5) {
      return { ok: false, error: "Đã đủ 5 sao ở cấp hiện tại, hãy đột phá lên cấp kế tiếp." };
    }
    var starGold = wState.level * 500;
    var starMat = wState.level * 2;
    if ((profile.gold || 0) < starGold) {
      return { ok: false, error: "Cần " + starGold + " vàng." };
    }
    if (((profile.inventory && profile.inventory.linh_thiet) || 0) < starMat) {
      return { ok: false, error: "Cần " + starMat + " Linh Thiết để tôi luyện sao." };
    }
    profile.gold -= starGold;
    profile.inventory.linh_thiet -= starMat;
    wState.stars += 1;
    profile.updatedAt = Date.now();
    return { ok: true, weaponId: wId, stars: wState.stars, level: wState.level, stats: Stats.computeCharacterStats(profile) };
  }

  if (action === "upgrade_mythic_tier") {
    var mId = p.weaponId;
    var mDef = C.WEAPONS[mId];
    var mState = profile.weapons && profile.weapons[mId];
    if (!mDef || mDef.category !== "mythic" || !mState) {
      return { ok: false, error: "Vũ khí thần khí chưa mở khóa." };
    }
    if (mState.level >= 5) {
      return { ok: false, error: "Đã đạt cấp tối đa (Cấp 5)." };
    }
    if (mState.stars < 5) {
      return { ok: false, error: "Cần đạt đủ 5 sao ở cấp hiện tại mới được lên cấp tiếp theo." };
    }
    var tierRec = C.MYTHIC_TIER_UPGRADES[mState.level];
    if (!tierRec) {
      return { ok: false, error: "Không tìm thấy công thức lên cấp." };
    }
    if ((profile.gold || 0) < tierRec.gold) {
      return { ok: false, error: "Cần " + tierRec.gold + " vàng." };
    }
    if (!hasMaterials(profile, tierRec.materials)) {
      return { ok: false, error: "Không đủ nguyên liệu đột phá cấp." };
    }

    profile.gold -= tierRec.gold;
    var guaranteed = (mState.luck || 0) >= 100;
    var succeeded = guaranteed || (r() <= tierRec.successRate);

    if (succeeded) {
      consumeMaterials(profile, tierRec.materials, 1.0);
      mState.level += 1;
      mState.stars = 0;
      mState.luck = 0;
      profile.updatedAt = Date.now();
      return {
        ok: true,
        succeeded: true,
        weaponId: mId,
        newLevel: mState.level,
        luck: mState.luck,
        stats: Stats.computeCharacterStats(profile)
      };
    }
    // Thất bại không tụt cấp, chỉ mất 50% nguyên liệu và cộng điểm Phúc Duyên
    consumeMaterials(profile, tierRec.materials, 0.5);
    mState.luck = Math.min(100, (mState.luck || 0) + 25);
    profile.updatedAt = Date.now();
    return {
      ok: true,
      succeeded: false,
      weaponId: mId,
      level: mState.level,
      luck: mState.luck,
      message: "Rèn thất bại: không tụt cấp, giữ lại 50% nguyên liệu và +25 Phúc Duyên."
    };
  }

  return { ok: false, error: "Hành động Lò Rèn không hợp lệ." };
}

function isZoneUnlocked(profile, zoneId) {
  var zone = C.ZONES[zoneId];
  if (!zone) {
    return { ok: false, error: "Khu vực không tồn tại." };
  }
  if ((profile.level || 1) < zone.minLevel) {
    return { ok: false, error: "Cần đạt cấp " + zone.minLevel + " để vào " + zone.name + "." };
  }
  if (zone.requiredQuest && profile.quests.completed.indexOf(zone.requiredQuest) === -1) {
    var qName = C.QUESTS[zone.requiredQuest] ? C.QUESTS[zone.requiredQuest].name : zone.requiredQuest;
    return { ok: false, error: "Cần hoàn thành nhiệm vụ \"" + qName + "\" để mở khóa " + zone.name + "." };
  }
  return { ok: true };
}

function checkAndConsumeBossEntry(profile, useTicket, nowMs) {
  Char.normalizeCharacter(profile, nowMs);
  var bd = profile.bossDaily;
  if (bd.used < bd.limit) {
    bd.used += 1;
    return { ok: true, usedTicket: false, remaining: bd.limit - bd.used };
  }
  if (useTicket && ((profile.inventory && profile.inventory.ve_thien_cung) || 0) > 0) {
    profile.inventory.ve_thien_cung -= 1;
    bd.used += 1;
    return { ok: true, usedTicket: true, remaining: 0 };
  }
  return {
    ok: false,
    error: "Đã hết " + bd.limit + " lượt thưởng Boss hôm nay. Hãy dùng Vé Thiên Cung hoặc quay lại ngày mai."
  };
}

function openTreasureChest(profile, zoneId, chestId, nowMs, rng) {
  var rand = typeof rng === "function" ? rng : defaultRng;
  var ts = nowMs || Date.now();
  Char.normalizeCharacter(profile, ts);
  if (!profile.openedChests) {
    profile.openedChests = {};
  }

  var zone = C.ZONES[zoneId];
  if (!zone || !zone.chests || zone.chests.length === 0) {
    return { ok: false, error: "Khu vực này không có rương báu." };
  }

  var chest = null;
  var i;
  for (i = 0; i < zone.chests.length; i++) {
    if (zone.chests[i].id === chestId) {
      chest = zone.chests[i];
      break;
    }
  }
  if (!chest) {
    return { ok: false, error: "Không tìm thấy rương báu trong khu vực." };
  }

  var readyAt = profile.openedChests[chestId] || 0;
  if (readyAt > ts) {
    var waitSec = Math.max(1, Math.ceil((readyAt - ts) / 1000));
    return {
      ok: false,
      error: "Rương đang hồi linh khí, vui lòng đợi thêm " + waitSec + " giây.",
      cooldownRemainingMs: readyAt - ts,
      readyAt: readyAt
    };
  }

  var tierDef = (C.CHEST_TIERS && C.CHEST_TIERS[chest.tier]) ? C.CHEST_TIERS[chest.tier] : C.CHEST_TIERS.common;
  var goldMin = tierDef.goldMin || 50;
  var goldMax = tierDef.goldMax || goldMin;
  var goldGain = goldMin + Math.floor(rand() * (goldMax - goldMin + 1));
  profile.gold = (profile.gold || 0) + goldGain;

  var expGain = tierDef.expReward || 0;
  var expRes = Char.addExpAndLevelUp(profile, expGain);

  var matId = zone.primaryMaterial || "linh_thiet";
  var matMin = tierDef.matMin || 1;
  var matMax = tierDef.matMax || matMin;
  var matQty = matMin + Math.floor(rand() * (matMax - matMin + 1));
  addItemToInventory(profile, matId, matQty);

  var itemsGranted = {};
  itemsGranted[matId] = matQty;

  if (tierDef.bonusItems && tierDef.bonusItems.length > 0 && rand() < (tierDef.bonusChance || 0)) {
    var bonusIdx = Math.min(tierDef.bonusItems.length - 1, Math.floor(rand() * tierDef.bonusItems.length));
    var bonusId = tierDef.bonusItems[bonusIdx];
    addItemToInventory(profile, bonusId, 1);
    itemsGranted[bonusId] = (itemsGranted[bonusId] || 0) + 1;
  }

  syncCollectQuests(profile);

  var cooldownMs = tierDef.cooldownMs || 120000;
  var nextReadyAt = ts + cooldownMs;
  profile.openedChests[chestId] = nextReadyAt;

  return {
    ok: true,
    chestId: chestId,
    chestName: chest.name || tierDef.name,
    tier: chest.tier || "common",
    gold: goldGain,
    exp: expGain,
    leveledUp: expRes.leveledUp,
    level: expRes.level,
    items: itemsGranted,
    cooldownMs: cooldownMs,
    readyAt: nextReadyAt,
    profile: profile
  };
}

module.exports = {
  addItemToInventory: addItemToInventory,
  hasMaterials: hasMaterials,
  consumeMaterials: consumeMaterials,
  syncCollectQuests: syncCollectQuests,
  advanceQuestProgress: advanceQuestProgress,
  isQuestReadyToClaim: isQuestReadyToClaim,
  acceptQuest: acceptQuest,
  claimQuestReward: claimQuestReward,
  completeTutorialAndChoosePath: completeTutorialAndChoosePath,
  equipWeapon: equipWeapon,
  equipArmor: equipArmor,
  learnGongfaFromItem: learnGongfaFromItem,
  equipGongfa: equipGongfa,
  upgradeGongfa: upgradeGongfa,
  forgeAction: forgeAction,
  isZoneUnlocked: isZoneUnlocked,
  checkAndConsumeBossEntry: checkAndConsumeBossEntry,
  openTreasureChest: openTreasureChest
};
