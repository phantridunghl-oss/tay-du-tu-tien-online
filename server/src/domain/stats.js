/**
 * Tính toán Cảnh giới (14 bậc / 9999 cấp), kinh nghiệm và tổng chỉ số nhân vật.
 * Đảm bảo chỉ số cấp 1 mặc định khớp chuẩn thiết kế:
 * HP 100, Linh lực 50, Công gốc 5, Phòng 2, Tốc độ 100 (+ Gậy Gỗ 5 ATK).
 */

var C = require("../config/constants");

function hasOwn(obj, key) {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

function clampLevel(level) {
  var lv = parseInt(level, 10);
  if (isNaN(lv) || lv < 1) {
    return 1;
  }
  if (lv > 9999) {
    return 9999;
  }
  return lv;
}

function getRealmInfo(level) {
  var lv = clampLevel(level);
  var i;
  for (i = 0; i < C.REALMS.length; i++) {
    var r = C.REALMS[i];
    if (lv >= r.minLevel && lv <= r.maxLevel) {
      var stageLabel = "";
      var subStageIndex = 0;
      if (r.tier === 1) {
        stageLabel = "Tầng " + lv;
        subStageIndex = lv;
      } else {
        var span = r.maxLevel - r.minLevel + 1;
        subStageIndex = Math.floor(((lv - r.minLevel) / span) * 4);
        if (subStageIndex > 3) {
          subStageIndex = 3;
        }
        stageLabel = r.subStages[subStageIndex];
      }
      return {
        tier: r.tier,
        name: r.name,
        stageLabel: stageLabel,
        displayName: r.name + " · " + stageLabel,
        world: r.world
      };
    }
  }
  return {
    tier: 1,
    name: "Luyện Khí",
    stageLabel: "Tầng 1",
    displayName: "Luyện Khí · Tầng 1",
    world: "Hạ"
  };
}

function expForNextLevel(level) {
  var lv = clampLevel(level);
  if (lv >= 9999) {
    return 999999999;
  }
  var realm = getRealmInfo(lv);
  return Math.round(60 * lv * Math.pow(1.25, realm.tier - 1));
}

function getWeaponStats(weaponId, weaponState) {
  var def = C.WEAPONS[weaponId];
  if (!def || def.comingSoon) {
    return { atk: 0, critBonus: 0, range: 75, cooldownMs: 450, burnDps: 0 };
  }
  if (def.category === "basic_chain") {
    return {
      atk: def.baseAtk,
      critBonus: def.critBonus || 0,
      range: def.range,
      cooldownMs: def.attackCooldownMs,
      burnDps: def.burnDps || 0
    };
  }
  // Vũ khí thần khí 5 cấp × 5 sao (+4% mỗi sao)
  var wLevel = (weaponState && weaponState.level) ? parseInt(weaponState.level, 10) : 1;
  if (wLevel < 1) { wLevel = 1; }
  if (wLevel > def.maxLevel) { wLevel = def.maxLevel; }
  var wStars = (weaponState && typeof weaponState.stars === "number") ? weaponState.stars : 0;
  if (wStars < 0) { wStars = 0; }
  if (wStars > 5) { wStars = 5; }
  var baseAtk = def.levelAtk[wLevel - 1] || 0;
  var starMult = 1 + (wStars * 0.04);
  return {
    atk: Math.round(baseAtk * starMult),
    critBonus: def.critBonus || 0,
    range: def.range,
    cooldownMs: def.attackCooldownMs,
    burnDps: 0,
    weaponLevel: wLevel,
    weaponStars: wStars
  };
}

function computeCharacterStats(profile) {
  var lv = clampLevel(profile && profile.level ? profile.level : 1);
  var realm = getRealmInfo(lv);

  // Chỉ số gốc đúng ở Cấp 1: HP 100, MP 50, ATK 5, DEF 2, SPD 100
  var levelGain = lv - 1;
  var realmFactor = Math.pow(1.18, realm.tier - 1);
  var baseHp = Math.round((C.STARTER_STATS.hp + levelGain * 18) * realmFactor);
  var baseMp = Math.round((C.STARTER_STATS.mp + levelGain * 8) * realmFactor);
  var baseAtk = Math.round((C.STARTER_STATS.atk + levelGain * 2.5) * realmFactor);
  var baseDef = Math.round((C.STARTER_STATS.def + levelGain * 1.4) * realmFactor);
  var spd = C.STARTER_STATS.spd;
  var critRate = C.STARTER_STATS.critRate;
  var critDmg = C.STARTER_STATS.critDmg;

  // Vũ khí đang trang bị
  var eq = (profile && profile.equipment) ? profile.equipment : {};
  var weaponId = eq.weaponId || "gay_go";
  var wState = (profile && profile.weapons && profile.weapons[weaponId]) ? profile.weapons[weaponId] : { level: 1, stars: 0 };
  var wStats = getWeaponStats(weaponId, wState);

  // Giáp Tề Thiên Hoàng Kim Bộ (nếu trang bị)
  var armorHp = 0;
  var armorDef = 0;
  var armorCount = 0;
  var minArmorLevel = 99;
  var armorKeys = ["helm", "chest", "bracer", "boots"];
  var i;
  for (i = 0; i < armorKeys.length; i++) {
    var slotKey = armorKeys[i];
    var armorId = eq[slotKey];
    if (armorId && C.ARMORS[armorId]) {
      armorCount += 1;
      var aState = (profile.armors && profile.armors[armorId]) ? profile.armors[armorId] : { level: 1, stars: 0 };
      var aLv = aState.level || 1;
      if (aLv < minArmorLevel) { minArmorLevel = aLv; }
      var aDef = C.ARMORS[armorId];
      var aStars = aState.stars || 0;
      var mult = 1 + (aStars * 0.04);
      armorDef += Math.round((aDef.levelDef[aLv - 1] || 0) * mult);
      armorHp += Math.round((aDef.levelHp[aLv - 1] || 0) * mult);
      if (armorId === "giay_bo_van_ly" && aLv >= 3) {
        spd += Math.round(C.STARTER_STATS.spd * 0.10);
      }
    }
  }

  // Cộng hưởng hướng tu tiên (Con Đường Tu Tiên)
  var hpPct = 0;
  var mpPct = 0;
  var atkPct = 0;
  var defPct = 0;
  var spdPct = 0;
  var mpRegenBonus = 0;

  if (profile && profile.path && C.PATHS[profile.path]) {
    var pBonus = C.PATHS[profile.path].bonusStats || {};
    hpPct += pBonus.hpPct || 0;
    mpPct += pBonus.mpPct || 0;
    atkPct += pBonus.atkPct || 0;
    defPct += pBonus.defPct || 0;
    spdPct += pBonus.spdPct || 0;
    critRate += pBonus.critRate || 0;
  }

  // Cộng hưởng công pháp Bị động đang trang bị
  var equippedGongfa = (profile && profile.equippedGongfa) ? profile.equippedGongfa : {};
  var passiveId = equippedGongfa.bi_dong;
  if (passiveId && C.GONGFAS[passiveId] && profile.gongfas && profile.gongfas[passiveId]) {
    var gDef = C.GONGFAS[passiveId];
    var gLv = profile.gongfas[passiveId].level || 1;
    var gIdx = Math.max(0, Math.min(gDef.maxLevel - 1, gLv - 1));
    if (gDef.passiveAtkPct) { atkPct += gDef.passiveAtkPct[gIdx] || 0; }
    if (gDef.passiveCritRate) { critRate += gDef.passiveCritRate[gIdx] || 0; }
    if (gDef.passiveMpPct) { mpPct += gDef.passiveMpPct[gIdx] || 0; }
    if (gDef.passiveMpRegen) { mpRegenBonus += gDef.passiveMpRegen[gIdx] || 0; }
    if (gDef.passiveHpPct) { hpPct += gDef.passiveHpPct[gIdx] || 0; }
    if (gDef.passiveDefPct) { defPct += gDef.passiveDefPct[gIdx] || 0; }
  }

  var maxHp = Math.round((baseHp + armorHp) * (1 + hpPct));
  var maxMp = Math.round(baseMp * (1 + mpPct));
  var totalAtk = Math.round((baseAtk + wStats.atk) * (1 + atkPct));
  var totalDef = Math.round((baseDef + armorDef) * (1 + defPct));
  var totalSpd = Math.round(spd * (1 + spdPct));
  critRate = Math.min(0.75, critRate + wStats.critBonus);

  var powerScore = Math.round(maxHp * 0.5 + maxMp * 0.4 + totalAtk * 10 + totalDef * 8 + totalSpd * 0.5);

  return {
    level: lv,
    realm: realm,
    baseHp: baseHp,
    baseMp: baseMp,
    baseAtk: baseAtk,
    baseDef: baseDef,
    weaponAtk: wStats.atk,
    maxHp: maxHp,
    maxMp: maxMp,
    atk: totalAtk,
    def: totalDef,
    spd: totalSpd,
    critRate: Math.round(critRate * 1000) / 1000,
    critDmg: critDmg,
    mpRegenPerSec: 2 + mpRegenBonus,
    armorCount: armorCount,
    minArmorLevel: armorCount > 0 ? minArmorLevel : 0,
    powerScore: powerScore
  };
}

module.exports = {
  hasOwn: hasOwn,
  clampLevel: clampLevel,
  getRealmInfo: getRealmInfo,
  expForNextLevel: expForNextLevel,
  getWeaponStats: getWeaponStats,
  computeCharacterStats: computeCharacterStats
};
