/**
 * Logic chiến đấu xác thực phía máy chủ (Server-Authoritative Combat).
 * Bao gồm:
 * - Đánh thường + chí mạng + hiệu ứng thiêu đốt Kiếm Lửa
 * - Đổi Pháp Tướng Như Ý Kim Cô Bổng (Tiểu Tướng / Đại Tướng) & Chiến Ý / Bạo Thể
 * - Cơ chế tích Linh Tiễn (0–8) và nạp 2 giây của Nỏ Liên Châu
 * - Xác thực 6 Công pháp cơ bản (năng lượng, hồi chiêu, sát thương, khống chế + miễn khống chế 4s)
 */

var C = require("../config/constants");
var Stats = require("./stats");

function defaultRng() {
  return Math.random();
}

function getSkillIndex(profile, gongfaId) {
  var g = profile.gongfas && profile.gongfas[gongfaId] ? profile.gongfas[gongfaId] : null;
  var lv = g ? (g.level || 1) : 1;
  var def = C.GONGFAS[gongfaId];
  if (!def) { return 0; }
  if (lv < 1) { lv = 1; }
  if (lv > def.maxLevel) { lv = def.maxLevel; }
  return lv - 1;
}

function getCooldownReduction(profile) {
  var cdr = 0;
  var eq = profile.equipment || {};
  if (eq.helm === "mu_phuong_si") {
    var hState = profile.armors && profile.armors.mu_phuong_si;
    if (hState && hState.level >= 3) {
      cdr += hState.level >= 5 ? 0.06 : 0.05;
    }
  }
  return cdr;
}

function calculateDamage(atk, def, mult, critRate, critDmg, opts, rng) {
  var r = rng || defaultRng;
  var options = opts || {};
  var rawAtk = Math.max(1, atk) * (mult || 1.0);
  var effDef = options.armorPierce ? Math.floor(def * 0.4) : def;
  var mitigation = 100 / (100 + Math.max(0, effDef) * 2.5);
  var dmg = rawAtk * mitigation;

  var isCrit = options.guaranteedCrit ? true : (r() < (critRate || 0.05));
  if (isCrit) {
    dmg = dmg * (critDmg || 1.5);
  }
  if (options.frontShieldReduction && !options.bypassFrontShield) {
    dmg = dmg * (1 - options.frontShieldReduction);
  }
  return {
    damage: Math.max(1, Math.round(dmg)),
    isCrit: isCrit
  };
}

function initRuntimeCombatState(profile) {
  var stats = Stats.computeCharacterStats(profile);
  return {
    hp: stats.maxHp,
    mp: stats.maxMp,
    maxHp: stats.maxHp,
    maxMp: stats.maxMp,
    shieldHp: 0,
    shieldUntil: 0,
    ccImmuneUntil: 0,
    stunUntil: 0,
    slowUntil: 0,
    burnUntil: 0,
    burnDps: 0,
    stance: profile.stance || "tieu_tuong",
    stanceEmpoweredUntil: 0,
    chiY: 0,
    baoTheUntil: 0,
    linhTien: 8,
    reloadingUntil: 0,
    nextAimGuaranteedCrit: false,
    lastBasicAttackAt: 0,
    lastDodgeAt: 0,
    dodgeInvulnUntil: 0,
    lastStanceSwitchAt: 0,
    cooldowns: {},
    tookHitInFight: false
  };
}

function syncRuntimeStats(runtime, profile) {
  var stats = Stats.computeCharacterStats(profile);
  var hpRatio = runtime.maxHp > 0 ? runtime.hp / runtime.maxHp : 1;
  var mpRatio = runtime.maxMp > 0 ? runtime.mp / runtime.maxMp : 1;
  runtime.maxHp = stats.maxHp;
  runtime.maxMp = stats.maxMp;
  runtime.hp = Math.min(stats.maxHp, Math.max(1, Math.round(stats.maxHp * hpRatio)));
  runtime.mp = Math.min(stats.maxMp, Math.max(0, Math.round(stats.maxMp * mpRatio)));
  return stats;
}

function validateDodge(runtime, nowMs) {
  if (nowMs < runtime.stunUntil) {
    return { ok: false, error: "Đang bị choáng, không thể né tránh." };
  }
  var cd = 2200;
  if (runtime.lastDodgeAt > 0 && nowMs - runtime.lastDodgeAt < cd) {
    return { ok: false, error: "Né tránh đang hồi chiêu." };
  }
  runtime.lastDodgeAt = nowMs;
  runtime.dodgeInvulnUntil = nowMs + 450;
  return { ok: true, invulnMs: 450, cooldownMs: cd };
}

function switchStance(profile, runtime, nowMs) {
  var weaponId = (profile.equipment && profile.equipment.weaponId) || "gay_go";
  if (weaponId !== "nhu_y_kim_co_bong") {
    return { ok: false, error: "Cần trang bị Như Ý Kim Cô Bổng để đổi Pháp Tướng." };
  }
  var wLv = (profile.weapons && profile.weapons.nhu_y_kim_co_bong) ? (profile.weapons.nhu_y_kim_co_bong.level || 1) : 1;
  var cd = wLv >= 2 ? 2500 : 3000;
  if (runtime.lastStanceSwitchAt > 0 && nowMs - runtime.lastStanceSwitchAt < cd) {
    return { ok: false, error: "Thu Phóng Tự Như đang hồi chiêu." };
  }
  runtime.lastStanceSwitchAt = nowMs;
  var nextStance = runtime.stance === "tieu_tuong" ? "dai_tuong" : "tieu_tuong";
  runtime.stance = nextStance;
  profile.stance = nextStance;
  if (nextStance === "dai_tuong") {
    runtime.stanceEmpoweredUntil = nowMs + 5000;
  }

  // Kiểm tra hiệu ứng bộ 4 món giáp Tề Thiên (cấp 4+)
  var stats = Stats.computeCharacterStats(profile);
  var shieldAdded = 0;
  if (stats.armorCount >= 4 && stats.minArmorLevel >= 4) {
    var last4Shield = runtime.cooldowns._armor4Shield || 0;
    if (last4Shield === 0 || nowMs - last4Shield >= 10000) {
      shieldAdded = Math.round(stats.maxHp * 0.10);
      runtime.shieldHp = Math.max(runtime.shieldHp, shieldAdded);
      runtime.shieldUntil = nowMs + 3000;
      runtime.cooldowns._armor4Shield = nowMs;
    }
  }

  return {
    ok: true,
    stance: nextStance,
    cooldownMs: cd,
    shieldAdded: shieldAdded
  };
}

function validateAndExecuteBasicAttack(profile, runtime, nowMs) {
  if (nowMs < runtime.stunUntil) {
    return { ok: false, error: "Đang bị choáng." };
  }
  var stats = Stats.computeCharacterStats(profile);
  var weaponId = (profile.equipment && profile.equipment.weaponId) || "gay_go";
  var wDef = C.WEAPONS[weaponId] || C.WEAPONS.gay_go;
  var wState = (profile.weapons && profile.weapons[weaponId]) || { level: 1, stars: 0 };
  var wStats = Stats.getWeaponStats(weaponId, wState);

  var cd = wStats.cooldownMs || 450;
  if (weaponId === "nhu_y_kim_co_bong" && runtime.stance === "dai_tuong") {
    cd = Math.round(cd * 1.25); // Đại Tướng đánh chậm hơn nhưng quét rộng & mạnh hơn
  }
  if (nowMs < runtime.baoTheUntil) {
    cd = Math.round(cd * 0.72); // Bạo Thể tăng tốc đánh
  }
  if (runtime.lastBasicAttackAt > 0 && nowMs - runtime.lastBasicAttackAt < cd) {
    return { ok: false, error: "Đánh thường chưa hồi." };
  }

  // Cơ chế Nỏ Liên Châu: tích 0-8 Linh Tiễn & nạp 2s khi cạn
  var extraBolt = false;
  if (weaponId === "no_lien_chau") {
    if (runtime.reloadingUntil > 0 && nowMs < runtime.reloadingUntil) {
      return { ok: false, error: "Nỏ Liên Châu đang nạp lại Linh Tiễn (2s)." };
    }
    if (runtime.reloadingUntil > 0 && nowMs >= runtime.reloadingUntil) {
      runtime.linhTien = wDef.maxBolts || 8;
      runtime.reloadingUntil = 0;
    }
    if (runtime.linhTien >= (wDef.maxBolts || 8)) {
      // Nội tại Cao Lỗ Truyền Thừa khi đủ 8 Linh Tiễn
      extraBolt = true;
      runtime.mp = Math.min(stats.maxMp, runtime.mp + 5);
    }
  }

  runtime.lastBasicAttackAt = nowMs;

  var mult = 1.0;
  var radius = 58;
  var range = wStats.range || 80;
  var guaranteedCrit = false;

  if (weaponId === "nhu_y_kim_co_bong") {
    if (runtime.stance === "dai_tuong") {
      mult = 1.35;
      radius = 105;
      range = 125;
      if (nowMs < runtime.stanceEmpoweredUntil) {
        mult *= 1.30;
        runtime.stanceEmpoweredUntil = 0;
      }
    } else {
      mult = 1.0;
      radius = 65;
      range = 92;
    }
  } else if (weaponId === "no_lien_chau") {
    mult = extraBolt ? 1.45 : 1.15;
    radius = 52;
    if (runtime.nextAimGuaranteedCrit) {
      guaranteedCrit = true;
      runtime.nextAimGuaranteedCrit = false;
    }
  }

  return {
    ok: true,
    weaponId: weaponId,
    stance: runtime.stance,
    damageMult: mult,
    range: range,
    radius: radius,
    burnDps: wStats.burnDps || 0,
    guaranteedCrit: guaranteedCrit,
    extraBolt: extraBolt,
    cooldownMs: cd
  };
}

function onBasicAttackHit(profile, runtime, nowMs) {
  var weaponId = (profile.equipment && profile.equipment.weaponId) || "gay_go";
  if (weaponId === "nhu_y_kim_co_bong") {
    var gain = 15;
    var stats = Stats.computeCharacterStats(profile);
    if (stats.armorCount >= 2 && stats.minArmorLevel >= 2) {
      gain = Math.round(gain * 1.2);
    }
    runtime.chiY = Math.min(100, (runtime.chiY || 0) + gain);
    if (runtime.chiY >= 100) {
      runtime.chiY = 0;
      var wLv = (profile.weapons && profile.weapons.nhu_y_kim_co_bong) ? (profile.weapons.nhu_y_kim_co_bong.level || 1) : 1;
      var baoTheDur = wLv >= 4 ? 8000 : 6000;
      if (stats.armorCount >= 4 && stats.minArmorLevel >= 4) {
        baoTheDur += 2000;
      }
      runtime.baoTheUntil = nowMs + baoTheDur;
      return { triggeredBaoThe: true, durationMs: baoTheDur };
    }
  } else if (weaponId === "no_lien_chau") {
    runtime.linhTien = Math.min(8, (runtime.linhTien || 0) + 1);
  }
  return { triggeredBaoThe: false };
}

function validateAndCastGongfa(profile, runtime, gongfaId, nowMs) {
  if (nowMs < runtime.stunUntil) {
    return { ok: false, error: "Đang bị choáng, không thể thi triển công pháp." };
  }
  var def = C.GONGFAS[gongfaId];
  if (!def || def.slotType === "bi_dong") {
    return { ok: false, error: "Công pháp không hợp lệ hoặc là công pháp bị động." };
  }
  if (!profile.gongfas || !profile.gongfas[gongfaId]) {
    return { ok: false, error: "Bạn chưa lĩnh ngộ công pháp này." };
  }
  var equipped = profile.equippedGongfa || {};
  if (equipped[def.slotType] !== gongfaId) {
    return { ok: false, error: "Hãy trang bị công pháp này vào ô " + def.slotType + " trước khi dùng." };
  }

  var idx = getSkillIndex(profile, gongfaId);
  var manaCost = def.manaCost[idx];
  var baseCd = def.cooldownMs[idx];
  var cdr = getCooldownReduction(profile);
  if (nowMs < runtime.baoTheUntil) {
    cdr += 0.25;
  }
  var cd = Math.round(baseCd * (1 - Math.min(0.45, cdr)));

  var lastCast = runtime.cooldowns[gongfaId] || 0;
  if (lastCast > 0 && nowMs - lastCast < cd) {
    return {
      ok: false,
      error: def.name + " đang hồi chiêu (" + Math.ceil((cd - (nowMs - lastCast)) / 100) / 10 + "s)."
    };
  }
  if (runtime.mp < manaCost) {
    return { ok: false, error: "Không đủ linh lực (" + runtime.mp + "/" + manaCost + ")." };
  }

  runtime.mp -= manaCost;
  runtime.cooldowns[gongfaId] = nowMs;

  var stats = Stats.computeCharacterStats(profile);
  var shieldValue = 0;
  if (gongfaId === "ho_the_kim_quang") {
    var pct = def.shieldMaxHpPct[idx];
    var dur = def.shieldDurationMs[idx];
    shieldValue = Math.round(stats.maxHp * pct);
    runtime.shieldHp = Math.max(runtime.shieldHp, shieldValue);
    runtime.shieldUntil = nowMs + dur;
    return {
      ok: true,
      gongfaId: gongfaId,
      level: idx + 1,
      manaCost: manaCost,
      cooldownMs: cd,
      shieldValue: shieldValue,
      shieldDurationMs: dur,
      range: 0,
      radius: def.radius
    };
  }

  var ccChance = Array.isArray(def.ccChance) ? def.ccChance[idx] : (def.ccChance || 0);
  var ccDurationMs = Array.isArray(def.ccDurationMs) ? def.ccDurationMs[idx] : (def.ccDurationMs || 0);
  var knockbackPx = Array.isArray(def.knockbackPx) ? def.knockbackPx[idx] : 0;

  return {
    ok: true,
    gongfaId: gongfaId,
    level: idx + 1,
    manaCost: manaCost,
    cooldownMs: cd,
    damageMult: def.damageMult[idx],
    range: def.range,
    radius: def.radius,
    pierce: !!def.pierce,
    ccType: def.ccType,
    ccChance: ccChance,
    ccDurationMs: ccDurationMs,
    knockbackPx: knockbackPx
  };
}

function validateAndCastWeaponSkill(profile, runtime, skillId, nowMs) {
  if (nowMs < runtime.stunUntil) {
    return { ok: false, error: "Đang bị choáng." };
  }
  var skill = C.WEAPON_SKILLS[skillId];
  if (!skill) {
    return { ok: false, error: "Kỹ năng vũ khí không tồn tại." };
  }
  var weaponId = (profile.equipment && profile.equipment.weaponId) || "gay_go";
  if (skill.weaponId !== weaponId) {
    return { ok: false, error: "Vũ khí hiện tại không thể dùng kỹ năng " + skill.name + "." };
  }
  if (weaponId === "no_lien_chau" && runtime.reloadingUntil > 0 && nowMs < runtime.reloadingUntil) {
    return { ok: false, error: "Đang nạp lại Linh Tiễn." };
  }

  var wState = (profile.weapons && profile.weapons[weaponId]) || { level: 1 };
  var wLv = wState.level || 1;
  var cd = skill.cooldownMs;
  if (skillId === "can_dau_van_phi_kich" && wLv >= 5) {
    cd = 9000;
  }
  cd = Math.round(cd * (1 - getCooldownReduction(profile)));

  var lastCast = runtime.cooldowns[skillId] || 0;
  if (lastCast > 0 && nowMs - lastCast < cd) {
    return { ok: false, error: skill.name + " đang hồi chiêu." };
  }
  if (runtime.mp < (skill.manaCost || 0)) {
    return { ok: false, error: "Không đủ linh lực." };
  }

  var boltsConsumed = 0;
  if (weaponId === "no_lien_chau") {
    var reqBolts = skill.boltCost || 0;
    if (reqBolts === -1) {
      if (runtime.linhTien <= 0) {
        return { ok: false, error: "Cần ít nhất 1 Linh Tiễn." };
      }
      boltsConsumed = runtime.linhTien;
      runtime.linhTien = 0;
    } else if (reqBolts > 0) {
      if (runtime.linhTien < reqBolts) {
        return { ok: false, error: "Cần " + reqBolts + " Linh Tiễn." };
      }
      boltsConsumed = reqBolts;
      runtime.linhTien -= reqBolts;
    }
    if (runtime.linhTien <= 0) {
      runtime.reloadingUntil = nowMs + (C.WEAPONS.no_lien_chau.reloadMs || 2000);
    }
  }

  runtime.mp -= (skill.manaCost || 0);
  runtime.cooldowns[skillId] = nowMs;

  if (skill.grantCcImmuneMs) {
    runtime.ccImmuneUntil = Math.max(runtime.ccImmuneUntil, nowMs + skill.grantCcImmuneMs);
  }
  if (skill.guaranteedCrit) {
    runtime.nextAimGuaranteedCrit = true;
  }

  var mult = skill.damageMult || 1.5;
  if (skillId === "van_tien_quy_tong" && boltsConsumed > 0) {
    mult += boltsConsumed * 0.10;
  }
  var radius = skill.radius || 90;
  if (skillId === "can_dau_van_phi_kich") {
    if (runtime.stance === "dai_tuong") { radius *= 2; }
    else if (wLv >= 3) { radius = Math.round(radius * 1.25); }
  }
  var ccDur = skill.ccDurationMs || 0;
  if (skillId === "dinh_hai_than_cham" && wLv >= 3) {
    ccDur = 2000;
  }

  return {
    ok: true,
    skillId: skillId,
    damageMult: mult,
    range: skill.range,
    radius: radius,
    ccType: skill.ccType || null,
    ccDurationMs: ccDur,
    armorPierce: !!skill.armorPierce,
    guaranteedCrit: !!skill.guaranteedCrit,
    hitsSubmerged: !!skill.hitsSubmerged,
    bypassFrontShield: !!skill.bypassFrontShield,
    boltsConsumed: boltsConsumed,
    cooldownMs: cd
  };
}

function applyCrowdControl(target, ccType, ccChance, durationMs, nowMs, rng) {
  if (!ccType || !durationMs) {
    return { applied: false };
  }
  var r = rng || defaultRng;
  if (typeof ccChance === "number" && ccChance < 1.0 && r() > ccChance) {
    return { applied: false };
  }
  if (ccType === "burn") {
    target.burnUntil = Math.max(target.burnUntil || 0, nowMs + durationMs);
    target.burnDps = Math.max(target.burnDps || 0, 6);
    return { applied: true, ccType: "burn", durationMs: durationMs };
  }
  if (ccType === "slow") {
    target.slowUntil = Math.max(target.slowUntil || 0, nowMs + durationMs);
    return { applied: true, ccType: "slow", durationMs: durationMs };
  }
  if (ccType === "stun") {
    if (nowMs < (target.ccImmuneUntil || 0)) {
      return { applied: false, reason: "immune" };
    }
    target.stunUntil = nowMs + durationMs;
    // Kháng khống chế sau khi hết choáng để tránh stunlock ở cấp thấp
    target.ccImmuneUntil = nowMs + durationMs + C.CC_IMMUNITY_DURATION_MS;
    return { applied: true, ccType: "stun", durationMs: durationMs };
  }
  return { applied: true, ccType: ccType, durationMs: durationMs };
}

function applyDamageToPlayer(runtime, rawDamage, nowMs) {
  if (nowMs < runtime.dodgeInvulnUntil) {
    return { dodged: true, damageTaken: 0, hp: runtime.hp };
  }
  var remaining = Math.max(1, Math.round(rawDamage));
  runtime.tookHitInFight = true;

  if (runtime.shieldHp > 0 && nowMs < runtime.shieldUntil) {
    var absorbed = Math.min(runtime.shieldHp, remaining);
    runtime.shieldHp -= absorbed;
    remaining -= absorbed;
  } else {
    runtime.shieldHp = 0;
  }

  runtime.hp = Math.max(0, runtime.hp - remaining);
  return { dodged: false, damageTaken: remaining, hp: runtime.hp, dead: runtime.hp <= 0 };
}

module.exports = {
  calculateDamage: calculateDamage,
  initRuntimeCombatState: initRuntimeCombatState,
  syncRuntimeStats: syncRuntimeStats,
  validateDodge: validateDodge,
  switchStance: switchStance,
  validateAndExecuteBasicAttack: validateAndExecuteBasicAttack,
  onBasicAttackHit: onBasicAttackHit,
  validateAndCastGongfa: validateAndCastGongfa,
  validateAndCastWeaponSkill: validateAndCastWeaponSkill,
  applyCrowdControl: applyCrowdControl,
  applyDamageToPlayer: applyDamageToPlayer
};
