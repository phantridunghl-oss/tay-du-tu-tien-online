/**
 * Authoritative Match Handler ("zone_match") cho từng khu vực của Tây Du Tu Tiên Online.
 *
 * Cơ chế mạng thời gian thực (10 ticks/giây):
 * - Mỗi khu vực (Thiên Cung, Hoa Quả Sơn, Hỏa Diệm Sơn, ...) chạy dưới dạng một Authoritative Match.
 * - Máy chủ kiểm tra vận tốc di chuyển (chống speedhack), hồi chiêu, linh lực, tầm đánh,
 *   áp dụng trạng thái khống chế (làm chậm, choáng, miễn nhiễm 4s), sinh cảnh báo Boss trên mặt đất
 *   và chia phần thưởng cá nhân trực tiếp vào PostgreSQL qua Nakama Storage.
 */

var C = require("../config/constants");
var Char = require("../domain/character");
var Stats = require("../domain/stats");
var Combat = require("../domain/combat");
var Prog = require("../domain/progression");
var Store = require("./storage");

function decodeData(nk, raw) {
  if (!raw) { return {}; }
  var str = "";
  if (typeof raw === "string") {
    str = raw;
  } else if (nk && typeof nk.binaryToString === "function") {
    str = nk.binaryToString(raw);
  }
  if (!str) { return {}; }
  try {
    return JSON.parse(str);
  } catch (e) {
    return {};
  }
}

function sendTo(dispatcher, opcode, payloadObj, presences) {
  var json = JSON.stringify(payloadObj);
  dispatcher.broadcastMessage(opcode, json, presences || null, null, true);
}

function distance(ax, ay, bx, by) {
  var dx = ax - bx;
  var dy = ay - by;
  return Math.sqrt(dx * dx + dy * dy);
}

function clampPos(x, y, zoneDef) {
  var margin = 36;
  var nx = Math.max(margin, Math.min(zoneDef.width - margin, x));
  var ny = Math.max(margin, Math.min(zoneDef.height - margin, y));
  return { x: nx, y: ny };
}

function spawnEnemyInstance(spawnSpec, idx, nowMs) {
  var tpl = C.ENEMY_TEMPLATES[spawnSpec.templateId];
  return {
    id: spawnSpec.templateId + "_" + idx,
    templateId: spawnSpec.templateId,
    name: tpl.name,
    tier: tpl.tier,
    level: tpl.level,
    x: spawnSpec.x,
    y: spawnSpec.y,
    homeX: spawnSpec.x,
    homeY: spawnSpec.y,
    hp: tpl.maxHp,
    maxHp: tpl.maxHp,
    atk: tpl.atk,
    def: tpl.def,
    spd: tpl.spd,
    dirX: 0,
    dirY: 1,
    alive: true,
    respawnAt: 0,
    lastAttackAt: 0,
    lastSkillAt: nowMs,
    telegraph: null,
    submerged: false,
    stunUntil: 0,
    slowUntil: 0,
    burnUntil: 0,
    burnDps: 0,
    ccImmuneUntil: 0,
    damageBy: {},
    counterHitBy: {}
  };
}

function buildPlayerSnapshot(p) {
  var stats = Stats.computeCharacterStats(p.profile);
  return {
    userId: p.userId,
    name: p.profile.name,
    title: p.profile.title,
    level: p.profile.level,
    realm: stats.realm.displayName,
    appearance: p.profile.appearance,
    weaponId: p.profile.equipment.weaponId,
    weaponLevel: (p.profile.weapons[p.profile.equipment.weaponId] && p.profile.weapons[p.profile.equipment.weaponId].level) || 1,
    stance: p.combat.stance,
    x: Math.round(p.x),
    y: Math.round(p.y),
    dirX: p.dirX,
    dirY: p.dirY,
    hp: p.combat.hp,
    maxHp: p.combat.maxHp,
    mp: p.combat.mp,
    maxMp: p.combat.maxMp,
    shieldHp: p.combat.shieldHp,
    chiY: p.combat.chiY,
    baoThe: p.nowMs < p.combat.baoTheUntil,
    linhTien: p.combat.linhTien,
    reloading: p.combat.reloadingUntil > 0 && p.nowMs < p.combat.reloadingUntil,
    stunned: p.nowMs < p.combat.stunUntil,
    slowed: p.nowMs < p.combat.slowUntil,
    dodgeInvuln: p.nowMs < p.combat.dodgeInvulnUntil,
    gongfaEquipped: p.profile.equippedGongfa,
    path: p.profile.path
  };
}

function buildEnemySnapshot(e, nowMs) {
  return {
    id: e.id,
    templateId: e.templateId,
    name: e.name,
    tier: e.tier,
    level: e.level,
    x: Math.round(e.x),
    y: Math.round(e.y),
    dirX: e.dirX,
    dirY: e.dirY,
    hp: e.hp,
    maxHp: e.maxHp,
    alive: e.alive,
    submerged: e.submerged,
    stunned: nowMs < e.stunUntil,
    slowed: nowMs < e.slowUntil,
    burning: nowMs < e.burnUntil,
    telegraph: e.telegraph
  };
}

function sendSnapshot(dispatcher, state, targetPresences) {
  var playersOut = [];
  var uid;
  for (uid in state.players) {
    if (Stats.hasOwn(state.players, uid)) {
      state.players[uid].nowMs = state.simTimeMs;
      playersOut.push(buildPlayerSnapshot(state.players[uid]));
    }
  }
  var enemiesOut = [];
  var i;
  for (i = 0; i < state.enemies.length; i++) {
    enemiesOut.push(buildEnemySnapshot(state.enemies[i], state.simTimeMs));
  }
  sendTo(dispatcher, C.OPCODES.SNAPSHOT, {
    zoneId: state.zoneId,
    serverTimeMs: state.simTimeMs,
    players: playersOut,
    enemies: enemiesOut,
    tempPools: state.tempPools,
    hazards: state.zoneDef.hazards || [],
    chests: state.zoneDef.chests || []
  }, targetPresences);
}

function handleEnemyDeath(nk, logger, dispatcher, state, enemy) {
  enemy.alive = false;
  enemy.hp = 0;
  enemy.telegraph = null;
  var tpl = C.ENEMY_TEMPLATES[enemy.templateId];
  enemy.respawnAt = state.simTimeMs + (tpl.respawnMs || 7000);

  // Hỏa Diệm Yêu chết để lại vũng lửa trên mặt đất 4 giây
  if (tpl.mechanic === "death_fire_pool") {
    state.tempPools.push({
      id: "pool_" + enemy.id + "_" + state.simTimeMs,
      x: Math.round(enemy.x),
      y: Math.round(enemy.y),
      radius: 75,
      dps: 14,
      expiresAt: state.simTimeMs + 4000
    });
  }

  sendTo(dispatcher, C.OPCODES.ENEMY_EVENT, {
    type: "died",
    enemyId: enemy.id,
    templateId: enemy.templateId,
    x: Math.round(enemy.x),
    y: Math.round(enemy.y)
  });

  // Chia phần thưởng cá nhân cho mọi người chơi đã tham gia gây sát thương
  var uid;
  for (uid in enemy.damageBy) {
    if (Stats.hasOwn(enemy.damageBy, uid) && enemy.damageBy[uid] > 0) {
      var player = state.players[uid];
      if (!player) { continue; }

      var loaded = Store.loadCharacterProfile(nk, uid, state.simTimeMs);
      var profile = (loaded && loaded.profile) ? loaded.profile : player.profile;
      var ver = loaded ? loaded.version : player.storageVersion;

      // Nếu là Boss, kiểm tra giới hạn 3 lượt/ngày trước khi trao thưởng
      var bossBlocked = false;
      if (tpl.tier === "boss") {
        var bossRes = Prog.checkAndConsumeBossEntry(profile, false, state.simTimeMs);
        if (!bossRes.ok) {
          bossBlocked = true;
          sendTo(dispatcher, C.OPCODES.ERROR_NOTICE, { message: bossRes.error }, [player.presence]);
        } else {
          profile.bossDaily.totalKills = (profile.bossDaily.totalKills || 0) + 1;
        }
      }

      if (!bossBlocked) {
        var expGain = tpl.expReward || 20;
        var goldGain = tpl.goldReward || 20;
        var lvUp = Char.addExpAndLevelUp(profile, expGain);
        profile.gold = (profile.gold || 0) + goldGain;

        var droppedItems = {};
        var counterUsed = !!enemy.counterHitBy[uid];
        var bonusClean = counterUsed && !player.combat.tookHitInFight;
        var i;
        for (i = 0; i < (tpl.dropTable || []).length; i++) {
          var d = tpl.dropTable[i];
          if (Math.random() <= d.chance) {
            var qty = d.min + Math.floor(Math.random() * (d.max - d.min + 1));
            if (bonusClean && C.ITEMS[d.itemId] && C.ITEMS[d.itemId].type === "material") {
              qty = Math.max(qty + 1, Math.round(qty * 1.1));
            }
            Prog.addItemToInventory(profile, d.itemId, qty);
            droppedItems[d.itemId] = (droppedItems[d.itemId] || 0) + qty;
          }
        }

        var updatedQuests = Prog.advanceQuestProgress(profile, "kill", enemy.templateId, 1);
        var saved = Store.saveCharacterProfile(nk, logger, uid, profile, ver);
        player.profile = profile;
        player.storageVersion = saved.version;
        Combat.syncRuntimeStats(player.combat, profile);
        player.combat.tookHitInFight = false;

        sendTo(dispatcher, C.OPCODES.LOOT_DROP, {
          enemyId: enemy.id,
          enemyName: enemy.name,
          exp: expGain,
          gold: goldGain,
          items: droppedItems,
          leveledUp: lvUp.leveledUp,
          newLevel: profile.level,
          realm: lvUp.realm.displayName,
          bonusClean: bonusClean,
          profile: profile,
          stats: saved.stats
        }, [player.presence]);

        if (updatedQuests.length > 0 || true) {
          sendTo(dispatcher, C.OPCODES.QUEST_PROGRESS, {
            quests: profile.quests
          }, [player.presence]);
        }
      }
    }
  }
}

function applyHitToEnemy(nk, logger, dispatcher, state, player, enemy, damageMult, hitOpts) {
  if (!enemy.alive) { return; }
  var tpl = C.ENEMY_TEMPLATES[enemy.templateId];
  var stats = Stats.computeCharacterStats(player.profile);

  // Kiểm tra Sa Yêu Thủy Quái ẩn cát
  if (enemy.submerged && !(hitOpts && hitOpts.hitsSubmerged)) {
    sendTo(dispatcher, C.OPCODES.ERROR_NOTICE, {
      message: enemy.name + " đang ẩn dưới cát! Dùng Cân Đẩu Vân Phi Kích hoặc chờ nó trồi lên."
    }, [player.presence]);
    return;
  }

  // Kiểm tra mai cua Hà Binh Giải Tướng giảm 50% sát thương phía trước
  var frontShieldReduction = 0;
  if (tpl.mechanic === "front_shield" && !(hitOpts && hitOpts.bypassFrontShield)) {
    var dx = player.x - enemy.x;
    var dy = player.y - enemy.y;
    var dot = dx * enemy.dirX + dy * enemy.dirY;
    if (dot > 0) {
      frontShieldReduction = 0.50;
    }
  }

  var dmgRes = Combat.calculateDamage(
    stats.atk,
    enemy.def,
    damageMult,
    stats.critRate,
    stats.critDmg,
    {
      armorPierce: !!(hitOpts && hitOpts.armorPierce),
      guaranteedCrit: !!(hitOpts && hitOpts.guaranteedCrit),
      frontShieldReduction: frontShieldReduction,
      bypassFrontShield: !!(hitOpts && hitOpts.bypassFrontShield)
    }
  );

  enemy.hp = Math.max(0, enemy.hp - dmgRes.damage);
  enemy.damageBy[player.userId] = (enemy.damageBy[player.userId] || 0) + dmgRes.damage;

  if (hitOpts && hitOpts.skillOrStanceId && tpl.weakness === hitOpts.skillOrStanceId) {
    enemy.counterHitBy[player.userId] = true;
  }

  var ccRes = { applied: false };
  if (hitOpts && hitOpts.ccType) {
    ccRes = Combat.applyCrowdControl(
      enemy,
      hitOpts.ccType,
      typeof hitOpts.ccChance === "number" ? hitOpts.ccChance : 1.0,
      hitOpts.ccDurationMs || 1000,
      state.simTimeMs
    );
  }
  if (hitOpts && hitOpts.burnDps > 0) {
    enemy.burnUntil = Math.max(enemy.burnUntil, state.simTimeMs + 3000);
    enemy.burnDps = Math.max(enemy.burnDps, hitOpts.burnDps);
  }
  if (hitOpts && hitOpts.knockbackPx > 0) {
    var kdx = enemy.x - player.x;
    var kdy = enemy.y - player.y;
    var klen = Math.sqrt(kdx * kdx + kdy * kdy) || 1;
    var pushed = clampPos(enemy.x + (kdx / klen) * hitOpts.knockbackPx, enemy.y + (kdy / klen) * hitOpts.knockbackPx, state.zoneDef);
    enemy.x = pushed.x;
    enemy.y = pushed.y;
  }

  sendTo(dispatcher, C.OPCODES.ENEMY_EVENT, {
    type: "hit",
    enemyId: enemy.id,
    attackerId: player.userId,
    damage: dmgRes.damage,
    isCrit: dmgRes.isCrit,
    ccApplied: ccRes.applied ? ccRes.ccType : null,
    hp: enemy.hp,
    maxHp: enemy.maxHp
  });

  if (enemy.hp <= 0) {
    handleEnemyDeath(nk, logger, dispatcher, state, enemy);
  }
}

function matchInit(ctx, logger, nk, params) {
  var zoneId = (params && params.zoneId && C.ZONES[params.zoneId]) ? params.zoneId : "thien_cung";
  var zoneDef = C.ZONES[zoneId];
  var nowMs = Date.now();
  var enemies = [];
  var i;
  for (i = 0; i < (zoneDef.spawns || []).length; i++) {
    enemies.push(spawnEnemyInstance(zoneDef.spawns[i], i + 1, nowMs));
  }

  var state = {
    zoneId: zoneId,
    zoneDef: zoneDef,
    channel: (params && params.channel) ? params.channel : 1,
    players: {},
    enemies: enemies,
    tempPools: [],
    simTimeMs: nowMs,
    lastRealMs: nowMs
  };

  return {
    state: state,
    tickRate: 10,
    label: JSON.stringify({ zoneId: zoneId, channel: state.channel })
  };
}

function matchJoinAttempt(ctx, logger, nk, dispatcher, tick, state, presence, metadata) {
  var count = Object.keys(state.players).length;
  if (count >= 30) {
    return { state: state, accept: false, rejectMessage: "Khu vực hiện đã đầy (30/30 người chơi)." };
  }
  return { state: state, accept: true };
}

function matchJoin(ctx, logger, nk, dispatcher, tick, state, presences) {
  var i;
  for (i = 0; i < presences.length; i++) {
    var pr = presences[i];
    var loaded = Store.loadCharacterProfile(nk, pr.userId, state.simTimeMs);
    var profile = loaded ? loaded.profile : null;
    if (!profile) {
      var fallback = Char.createDefaultCharacter(pr.userId, { name: pr.username || "TuSi" }, state.simTimeMs);
      profile = fallback.profile;
      Store.saveCharacterProfile(nk, logger, pr.userId, profile, null);
    }

    var spawnX = state.zoneDef.spawnPoint.x;
    var spawnY = state.zoneDef.spawnPoint.y;
    if (state.zoneDef.isSafeZone && profile.lastSafeZone === state.zoneId && profile.lastSafePos) {
      spawnX = profile.lastSafePos.x;
      spawnY = profile.lastSafePos.y;
    }

    state.players[pr.userId] = {
      userId: pr.userId,
      presence: pr,
      profile: profile,
      storageVersion: loaded ? loaded.version : "",
      combat: Combat.initRuntimeCombatState(profile),
      x: spawnX,
      y: spawnY,
      dirX: 0,
      dirY: 1,
      lastMoveAt: state.simTimeMs,
      nowMs: state.simTimeMs
    };

    sendSnapshot(dispatcher, state, [pr]);
    sendTo(dispatcher, C.OPCODES.PLAYER_EVENT, {
      type: "joined",
      player: buildPlayerSnapshot(state.players[pr.userId])
    });
  }
  return { state: state };
}

function matchLeave(ctx, logger, nk, dispatcher, tick, state, presences) {
  var i;
  for (i = 0; i < presences.length; i++) {
    var pr = presences[i];
    var p = state.players[pr.userId];
    if (p) {
      // Lưu lại vị trí an toàn gần nhất khi rời khu vực hoặc mất kết nối
      var loaded = Store.loadCharacterProfile(nk, pr.userId, state.simTimeMs);
      if (loaded && loaded.profile) {
        if (state.zoneDef.isSafeZone) {
          Char.recordSafeLocation(loaded.profile, state.zoneId, { x: p.x, y: p.y });
        }
        Store.saveCharacterProfile(nk, logger, pr.userId, loaded.profile, loaded.version);
      }
      delete state.players[pr.userId];
      sendTo(dispatcher, C.OPCODES.PLAYER_EVENT, { type: "left", userId: pr.userId });
    }
  }
  return { state: state };
}

function matchLoop(ctx, logger, nk, dispatcher, tick, state, messages) {
  var realNow = Date.now();
  var dtMs = 100;
  state.simTimeMs = Math.max(state.simTimeMs + dtMs, realNow);
  var nowMs = state.simTimeMs;

  // 1. Xử lý các gói tin đầu vào từ Client
  var mIdx;
  for (mIdx = 0; mIdx < (messages || []).length; mIdx++) {
    var msg = messages[mIdx];
    var player = state.players[msg.sender.userId];
    if (!player) { continue; }
    var data = decodeData(nk, msg.data);

    if (msg.opCode === C.OPCODES.MOVE) {
      if (nowMs < player.combat.stunUntil) { continue; }
      var tx = typeof data.x === "number" ? data.x : player.x;
      var ty = typeof data.y === "number" ? data.y : player.y;
      var stats = Stats.computeCharacterStats(player.profile);
      var maxSpeed = stats.spd * 2.2;
      if (player.profile.equipment.weaponId === "nhu_y_kim_co_bong") {
        maxSpeed *= (player.combat.stance === "tieu_tuong" ? 1.25 : 0.92);
      }
      var elapsedSec = Math.max(0.1, (nowMs - (player.lastMoveAt || nowMs - 100)) / 1000);
      var maxDist = maxSpeed * Math.min(1.0, elapsedSec) + 45;
      var dx = tx - player.x;
      var dy = ty - player.y;
      var dist = Math.sqrt(dx * dx + dy * dy);
      if (dist > maxDist) {
        tx = player.x + (dx / dist) * maxDist;
        ty = player.y + (dy / dist) * maxDist;
      }
      var clamped = clampPos(tx, ty, state.zoneDef);
      player.x = clamped.x;
      player.y = clamped.y;
      player.lastMoveAt = nowMs;
      if (typeof data.dirX === "number" || typeof data.dirY === "number") {
        player.dirX = data.dirX || 0;
        player.dirY = data.dirY || 0;
      }
    } else if (msg.opCode === C.OPCODES.DODGE) {
      var dodgeRes = Combat.validateDodge(player.combat, nowMs);
      if (!dodgeRes.ok) {
        sendTo(dispatcher, C.OPCODES.ERROR_NOTICE, { message: dodgeRes.error }, [player.presence]);
      } else {
        var ddx = typeof data.dirX === "number" ? data.dirX : player.dirX;
        var ddy = typeof data.dirY === "number" ? data.dirY : player.dirY;
        var dlen = Math.sqrt(ddx * ddx + ddy * ddy) || 1;
        var dPos = clampPos(player.x + (ddx / dlen) * 110, player.y + (ddy / dlen) * 110, state.zoneDef);
        player.x = dPos.x;
        player.y = dPos.y;
        sendTo(dispatcher, C.OPCODES.PLAYER_EVENT, {
          type: "dodge",
          userId: player.userId,
          x: Math.round(player.x),
          y: Math.round(player.y)
        });
      }
    } else if (msg.opCode === C.OPCODES.SWITCH_STANCE) {
      var stRes = Combat.switchStance(player.profile, player.combat, nowMs);
      if (!stRes.ok) {
        sendTo(dispatcher, C.OPCODES.ERROR_NOTICE, { message: stRes.error }, [player.presence]);
      } else {
        sendTo(dispatcher, C.OPCODES.PLAYER_EVENT, {
          type: "stance_switched",
          userId: player.userId,
          stance: stRes.stance,
          shieldAdded: stRes.shieldAdded
        });
      }
    } else if (msg.opCode === C.OPCODES.BASIC_ATTACK) {
      var atkRes = Combat.validateAndExecuteBasicAttack(player.profile, player.combat, nowMs);
      if (!atkRes.ok) {
        sendTo(dispatcher, C.OPCODES.ERROR_NOTICE, { message: atkRes.error }, [player.presence]);
      } else {
        var adx = typeof data.dirX === "number" ? data.dirX : player.dirX;
        var ady = typeof data.dirY === "number" ? data.dirY : player.dirY;
        var alen = Math.sqrt(adx * adx + ady * ady) || 1;
        adx /= alen;
        ady /= alen;
        player.dirX = adx;
        player.dirY = ady;

        var hitCenterX = player.x + adx * (atkRes.range * 0.65);
        var hitCenterY = player.y + ady * (atkRes.range * 0.65);
        var anyHit = false;
        var eIdx;
        for (eIdx = 0; eIdx < state.enemies.length; eIdx++) {
          var en = state.enemies[eIdx];
          if (!en.alive) { continue; }
          var dToHit = distance(en.x, en.y, hitCenterX, hitCenterY);
          var dToPlayer = distance(en.x, en.y, player.x, player.y);
          if (dToHit <= atkRes.radius + 26 || dToPlayer <= atkRes.range) {
            anyHit = true;
            applyHitToEnemy(nk, logger, dispatcher, state, player, en, atkRes.damageMult, {
              burnDps: atkRes.burnDps,
              guaranteedCrit: atkRes.guaranteedCrit,
              skillOrStanceId: atkRes.stance
            });
          }
        }
        if (anyHit) {
          Combat.onBasicAttackHit(player.profile, player.combat, nowMs);
        }
        sendTo(dispatcher, C.OPCODES.PLAYER_EVENT, {
          type: "basic_attack",
          userId: player.userId,
          weaponId: atkRes.weaponId,
          stance: atkRes.stance,
          x: Math.round(player.x),
          y: Math.round(player.y),
          targetX: Math.round(hitCenterX),
          targetY: Math.round(hitCenterY)
        });
      }
    } else if (msg.opCode === C.OPCODES.USE_GONGFA) {
      var gfRes = Combat.validateAndCastGongfa(player.profile, player.combat, data.gongfaId, nowMs);
      if (!gfRes.ok) {
        sendTo(dispatcher, C.OPCODES.ERROR_NOTICE, { message: gfRes.error }, [player.presence]);
      } else {
        var gx = typeof data.targetX === "number" ? data.targetX : (player.x + player.dirX * Math.min(140, gfRes.range));
        var gy = typeof data.targetY === "number" ? data.targetY : (player.y + player.dirY * Math.min(140, gfRes.range));
        if (gfRes.range > 0) {
          var gDist = distance(player.x, player.y, gx, gy);
          if (gDist > gfRes.range) {
            gx = player.x + ((gx - player.x) / gDist) * gfRes.range;
            gy = player.y + ((gy - player.y) / gDist) * gfRes.range;
          }
          var ei;
          for (ei = 0; ei < state.enemies.length; ei++) {
            var targetEn = state.enemies[ei];
            if (!targetEn.alive) { continue; }
            if (distance(targetEn.x, targetEn.y, gx, gy) <= gfRes.radius + 28) {
              applyHitToEnemy(nk, logger, dispatcher, state, player, targetEn, gfRes.damageMult, {
                ccType: gfRes.ccType,
                ccChance: gfRes.ccChance,
                ccDurationMs: gfRes.ccDurationMs,
                knockbackPx: gfRes.knockbackPx
              });
            }
          }
        }
        sendTo(dispatcher, C.OPCODES.PLAYER_EVENT, {
          type: "gongfa_cast",
          userId: player.userId,
          gongfaId: gfRes.gongfaId,
          level: gfRes.level,
          x: Math.round(player.x),
          y: Math.round(player.y),
          targetX: Math.round(gx),
          targetY: Math.round(gy),
          radius: gfRes.radius,
          shieldValue: gfRes.shieldValue || 0
        });
      }
    } else if (msg.opCode === C.OPCODES.USE_SKILL) {
      var skRes = Combat.validateAndCastWeaponSkill(player.profile, player.combat, data.skillId, nowMs);
      if (!skRes.ok) {
        sendTo(dispatcher, C.OPCODES.ERROR_NOTICE, { message: skRes.error }, [player.presence]);
      } else {
        var sx = typeof data.targetX === "number" ? data.targetX : (player.x + player.dirX * 110);
        var sy = typeof data.targetY === "number" ? data.targetY : (player.y + player.dirY * 110);
        var sei;
        for (sei = 0; sei < state.enemies.length; sei++) {
          var sen = state.enemies[sei];
          if (!sen.alive) { continue; }
          if (distance(sen.x, sen.y, sx, sy) <= skRes.radius + 32) {
            applyHitToEnemy(nk, logger, dispatcher, state, player, sen, skRes.damageMult, {
              ccType: skRes.ccType,
              ccChance: 1.0,
              ccDurationMs: skRes.ccDurationMs,
              armorPierce: skRes.armorPierce,
              guaranteedCrit: skRes.guaranteedCrit,
              hitsSubmerged: skRes.hitsSubmerged,
              bypassFrontShield: skRes.bypassFrontShield,
              skillOrStanceId: skRes.skillId
            });
          }
        }
        sendTo(dispatcher, C.OPCODES.PLAYER_EVENT, {
          type: "weapon_skill_cast",
          userId: player.userId,
          skillId: skRes.skillId,
          x: Math.round(player.x),
          y: Math.round(player.y),
          targetX: Math.round(sx),
          targetY: Math.round(sy),
          radius: skRes.radius
        });
      }
    } else if (msg.opCode === C.OPCODES.ZONE_CHAT) {
      var text = typeof data.text === "string" ? data.text.trim().slice(0, 180) : "";
      if (text.length > 0) {
        sendTo(dispatcher, C.OPCODES.CHAT_BROADCAST, {
          channel: data.channel === "party" ? "party" : "zone",
          zoneId: state.zoneId,
          senderId: player.userId,
          senderName: player.profile.name,
          text: text,
          timestamp: nowMs
        });
      }
    } else if (msg.opCode === C.OPCODES.INTERACT) {
      if (data.type === "sync_profile") {
        var reloaded = Store.loadCharacterProfile(nk, player.userId, nowMs);
        if (reloaded && reloaded.profile) {
          player.profile = reloaded.profile;
          player.storageVersion = reloaded.version;
          Combat.syncRuntimeStats(player.combat, reloaded.profile);
          sendTo(dispatcher, C.OPCODES.PLAYER_EVENT, {
            type: "profile_synced",
            player: buildPlayerSnapshot(player)
          });
        }
      }
    } else if (msg.opCode === C.OPCODES.OPEN_CHEST) {
      var chestId = data.chestId;
      var zoneChests = state.zoneDef.chests || [];
      var targetChest = null;
      var ci;
      for (ci = 0; ci < zoneChests.length; ci++) {
        if (zoneChests[ci].id === chestId) {
          targetChest = zoneChests[ci];
          break;
        }
      }
      if (!targetChest) {
        sendTo(dispatcher, C.OPCODES.ERROR_NOTICE, { message: "Không tìm thấy rương báu trong khu vực." }, [player.presence]);
      } else if (distance(player.x, player.y, targetChest.x, targetChest.y) > 140) {
        sendTo(dispatcher, C.OPCODES.ERROR_NOTICE, { message: "Hãy tiến lại gần rương báu hơn để mở." }, [player.presence]);
      } else {
        var chestNow = Math.max(nowMs, Date.now());
        var loadedC = Store.loadCharacterProfile(nk, player.userId, chestNow);
        var cProfile = (loadedC && loadedC.profile) ? loadedC.profile : player.profile;
        var cVer = loadedC ? loadedC.version : player.storageVersion;
        var chestRes = Prog.openTreasureChest(cProfile, state.zoneId, chestId, chestNow);
        if (!chestRes.ok) {
          sendTo(dispatcher, C.OPCODES.ERROR_NOTICE, { message: chestRes.error }, [player.presence]);
        } else {
          var savedC = Store.saveCharacterProfile(nk, logger, player.userId, cProfile, cVer);
          player.profile = cProfile;
          player.storageVersion = savedC.version;
          Combat.syncRuntimeStats(player.combat, cProfile);
          sendTo(dispatcher, C.OPCODES.CHEST_REWARD, {
            chestId: chestRes.chestId,
            chestName: chestRes.chestName,
            tier: chestRes.tier,
            gold: chestRes.gold,
            exp: chestRes.exp,
            leveledUp: chestRes.leveledUp,
            newLevel: chestRes.level,
            items: chestRes.items,
            cooldownMs: chestRes.cooldownMs,
            readyAt: chestRes.readyAt,
            profile: cProfile,
            stats: savedC.stats
          }, [player.presence]);
          sendTo(dispatcher, C.OPCODES.QUEST_PROGRESS, {
            quests: cProfile.quests
          }, [player.presence]);
          sendTo(dispatcher, C.OPCODES.PLAYER_EVENT, {
            type: "chest_opened",
            userId: player.userId,
            chestId: chestId,
            x: Math.round(targetChest.x),
            y: Math.round(targetChest.y)
          });
        }
      }
    }
  }

  // 2. Hồi phục linh lực/HP ở Thiên Cung & hoàn tất nạp Nỏ Liên Châu
  var uid;
  for (uid in state.players) {
    if (Stats.hasOwn(state.players, uid)) {
      var pl = state.players[uid];
      var pStats = Stats.computeCharacterStats(pl.profile);
      if (tick % 10 === 0) {
        pl.combat.mp = Math.min(pStats.maxMp, pl.combat.mp + pStats.mpRegenPerSec);
        if (state.zoneDef.isSafeZone) {
          pl.combat.hp = Math.min(pStats.maxHp, pl.combat.hp + Math.max(5, Math.round(pStats.maxHp * 0.1)));
        }
      }
      if (pl.combat.reloadingUntil > 0 && nowMs >= pl.combat.reloadingUntil) {
        pl.combat.linhTien = 8;
        pl.combat.reloadingUntil = 0;
      }

      // Kiểm tra vùng dung nham / vũng lửa (tick mỗi giây)
      if (!state.zoneDef.isSafeZone && tick % 10 === 0) {
        var hi;
        var allHazards = (state.zoneDef.hazards || []).concat(state.tempPools);
        for (hi = 0; hi < allHazards.length; hi++) {
          var hz = allHazards[hi];
          if (distance(pl.x, pl.y, hz.x, hz.y) <= hz.radius) {
            var hDmg = Combat.applyDamageToPlayer(pl.combat, hz.dps || 10, nowMs);
            if (hDmg.dead) {
              pl.combat.hp = Math.round(pStats.maxHp * 0.6);
              pl.x = state.zoneDef.respawnPoint.x;
              pl.y = state.zoneDef.respawnPoint.y;
            }
          }
        }
      }
    }
  }

  // Dọn vũng lửa đã hết hạn
  var nextPools = [];
  var pi;
  for (pi = 0; pi < state.tempPools.length; pi++) {
    if (state.tempPools[pi].expiresAt > nowMs) {
      nextPools.push(state.tempPools[pi]);
    }
  }
  state.tempPools = nextPools;

  // 3. AI Quái vật, hồi sinh, DOT thiêu đốt & Boss Telegraph
  var ei2;
  for (ei2 = 0; ei2 < state.enemies.length; ei2++) {
    var en2 = state.enemies[ei2];
    if (!en2.alive) {
      if (nowMs >= en2.respawnAt) {
        var tpl2 = C.ENEMY_TEMPLATES[en2.templateId];
        en2.alive = true;
        en2.hp = tpl2.maxHp;
        en2.x = en2.homeX;
        en2.y = en2.homeY;
        en2.damageBy = {};
        en2.counterHitBy = {};
        en2.telegraph = null;
        en2.stunUntil = 0;
        en2.slowUntil = 0;
        en2.burnUntil = 0;
        sendTo(dispatcher, C.OPCODES.ENEMY_EVENT, { type: "respawned", enemy: buildEnemySnapshot(en2, nowMs) });
      }
      continue;
    }

    // Thiêu đốt mỗi 1s
    if (en2.burnUntil > nowMs && tick % 10 === 0) {
      en2.hp = Math.max(0, en2.hp - en2.burnDps);
      if (en2.hp <= 0) {
        handleEnemyDeath(nk, logger, dispatcher, state, en2);
        continue;
      }
    }

    if (nowMs < en2.stunUntil) { continue; }

    var tplE = C.ENEMY_TEMPLATES[en2.templateId];
    // Tìm người chơi gần nhất
    var nearest = null;
    var nearestDist = 99999;
    for (uid in state.players) {
      if (Stats.hasOwn(state.players, uid)) {
        var candidate = state.players[uid];
        var dCand = distance(en2.x, en2.y, candidate.x, candidate.y);
        if (dCand < nearestDist) {
          nearestDist = dCand;
          nearest = candidate;
        }
      }
    }

    // Boss telegraph countdown & kích nổ sát thương rõ ràng
    if (en2.telegraph) {
      if (nowMs >= en2.telegraph.triggerAt) {
        var tg = en2.telegraph;
        en2.telegraph = null;
        for (uid in state.players) {
          if (Stats.hasOwn(state.players, uid)) {
            var pTarget = state.players[uid];
            if (distance(pTarget.x, pTarget.y, tg.x, tg.y) <= tg.radius) {
              var bStats = Stats.computeCharacterStats(pTarget.profile);
              var bRaw = Math.max(5, Math.round(en2.atk * 1.6 - bStats.def * 0.5));
              var hitRes = Combat.applyDamageToPlayer(pTarget.combat, bRaw, nowMs);
              if (!hitRes.dodged && tg.ccType === "stun" && nowMs >= pTarget.combat.ccImmuneUntil) {
                pTarget.combat.stunUntil = nowMs + 1200;
              }
              if (hitRes.dead) {
                pTarget.combat.hp = Math.round(bStats.maxHp * 0.6);
                pTarget.x = state.zoneDef.respawnPoint.x;
                pTarget.y = state.zoneDef.respawnPoint.y;
              }
            }
          }
        }
        sendTo(dispatcher, C.OPCODES.ENEMY_EVENT, {
          type: "boss_skill_detonate",
          enemyId: en2.id,
          x: tg.x,
          y: tg.y,
          radius: tg.radius
        });
      }
      continue;
    }

    if (nearest && nearestDist <= tplE.aggroRange) {
      // Cơ chế Sa Yêu ẩn cát
      if (tplE.mechanic === "burrow_ambush") {
        en2.submerged = (nearestDist > 110 && nearestDist < 230);
      }

      if (tplE.tier === "boss" && nowMs - en2.lastSkillAt >= (tplE.skillCooldownMs || 6500)) {
        en2.lastSkillAt = nowMs;
        en2.telegraph = {
          bossId: en2.id,
          skillId: tplE.mechanic,
          x: Math.round(nearest.x),
          y: Math.round(nearest.y),
          radius: tplE.skillRadius || 180,
          durationMs: tplE.telegraphMs || 1800,
          triggerAt: nowMs + (tplE.telegraphMs || 1800),
          shape: "circle",
          ccType: tplE.mechanic === "boss_aoe_stun" ? "stun" : null
        };
        sendTo(dispatcher, C.OPCODES.BOSS_TELEGRAPH, en2.telegraph);
      } else if (nearestDist > tplE.attackRange) {
        var spdMult = nowMs < en2.slowUntil ? 0.65 : 1.0;
        var step = (en2.spd * spdMult) * 0.1;
        var edx = nearest.x - en2.x;
        var edy = nearest.y - en2.y;
        en2.dirX = edx / nearestDist;
        en2.dirY = edy / nearestDist;
        en2.x += en2.dirX * step;
        en2.y += en2.dirY * step;
      } else if (nowMs - en2.lastAttackAt >= tplE.attackCooldownMs) {
        en2.lastAttackAt = nowMs;
        var tStats = Stats.computeCharacterStats(nearest.profile);
        var eDmg = Math.max(1, Math.round(en2.atk - tStats.def * 0.4));
        var pHit = Combat.applyDamageToPlayer(nearest.combat, eDmg, nowMs);
        if (pHit.dead) {
          nearest.combat.hp = Math.round(tStats.maxHp * 0.6);
          nearest.x = state.zoneDef.respawnPoint.x;
          nearest.y = state.zoneDef.respawnPoint.y;
        }
        sendTo(dispatcher, C.OPCODES.ENEMY_EVENT, {
          type: "attack",
          enemyId: en2.id,
          targetUserId: nearest.userId,
          damage: pHit.damageTaken,
          dodged: pHit.dodged
        });
      }
    }
  }

  // 4. Phát snapshot đồng bộ vị trí & trạng thái định kỳ (5Hz để tiết kiệm băng thông mobile)
  if (tick % 2 === 0 || (messages && messages.length > 0)) {
    sendSnapshot(dispatcher, state, null);
  }

  return { state: state };
}

function matchTerminate(ctx, logger, nk, dispatcher, tick, state, graceSeconds) {
  var uid;
  for (uid in state.players) {
    if (Stats.hasOwn(state.players, uid)) {
      var p = state.players[uid];
      var loaded = Store.loadCharacterProfile(nk, uid, state.simTimeMs);
      if (loaded && loaded.profile) {
        if (state.zoneDef.isSafeZone) {
          Char.recordSafeLocation(loaded.profile, state.zoneId, { x: p.x, y: p.y });
        }
        Store.saveCharacterProfile(nk, logger, uid, loaded.profile, loaded.version);
      }
    }
  }
  return { state: state };
}

function matchSignal(ctx, logger, nk, dispatcher, tick, state, data) {
  return { state: state, data: data };
}

module.exports = {
  matchInit: matchInit,
  matchJoinAttempt: matchJoinAttempt,
  matchJoin: matchJoin,
  matchLeave: matchLeave,
  matchLoop: matchLoop,
  matchTerminate: matchTerminate,
  matchSignal: matchSignal
};
