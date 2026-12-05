/**
 * Khởi tạo, kiểm tra hợp lệ và chuẩn hóa hồ sơ nhân vật.
 * Đảm bảo nhân vật mới là Tán Tu tập sự mặc trang phục xanh, cấp 1 tại Thiên Cung,
 * trang bị Gậy Gỗ (+5 sát thương) và lưu vị trí an toàn gần nhất.
 */

var C = require("../config/constants");
var Stats = require("./stats");

function validateCharacterInput(input) {
  if (!input || typeof input !== "object") {
    return { ok: false, error: "Dữ liệu tạo nhân vật không hợp lệ." };
  }
  var name = typeof input.name === "string" ? input.name.trim() : "";
  if (name.length < 2 || name.length > 20) {
    return { ok: false, error: "Tên nhân vật phải từ 2 đến 20 ký tự." };
  }
  var gender = input.gender || "nam";
  if (C.APPEARANCE_OPTIONS.genders.indexOf(gender) === -1) {
    return { ok: false, error: "Giới tính không hợp lệ (chọn nam hoặc nu)." };
  }
  var hairColor = input.hairColor || C.APPEARANCE_OPTIONS.hairColors[0];
  if (typeof hairColor !== "string" || hairColor.indexOf("#") !== 0 || (hairColor.length !== 7 && hairColor.length !== 4)) {
    return { ok: false, error: "Mã màu tóc không hợp lệ." };
  }
  // Mặc định trang phục xanh Tán Tu (#248263)
  var outfitColor = input.outfitColor || C.APPEARANCE_OPTIONS.outfitColors[0];
  if (typeof outfitColor !== "string" || outfitColor.indexOf("#") !== 0 || (outfitColor.length !== 7 && outfitColor.length !== 4)) {
    return { ok: false, error: "Mã màu trang phục không hợp lệ." };
  }
  var faceId = parseInt(input.faceId || 1, 10);
  if (C.APPEARANCE_OPTIONS.faceIds.indexOf(faceId) === -1) {
    return { ok: false, error: "Kiểu khuôn mặt không hợp lệ." };
  }

  return {
    ok: true,
    value: {
      name: name,
      gender: gender,
      hairColor: hairColor,
      outfitColor: outfitColor,
      faceId: faceId
    }
  };
}

function getCurrentDayKey(nowMs) {
  var d = new Date(nowMs || Date.now());
  var m = d.getUTCMonth() + 1;
  var day = d.getUTCDate();
  return d.getUTCFullYear() + "-" + (m < 10 ? "0" + m : m) + "-" + (day < 10 ? "0" + day : day);
}

function createDefaultCharacter(userId, input, nowMs) {
  var v = validateCharacterInput(input);
  if (!v.ok) {
    return v;
  }
  var ts = nowMs || Date.now();
  var dayKey = getCurrentDayKey(ts);

  var profile = {
    version: 1,
    userId: userId,
    name: v.value.name,
    title: "Tán Tu Tập Sự",
    appearance: {
      gender: v.value.gender,
      hairColor: v.value.hairColor,
      outfitColor: v.value.outfitColor,
      faceId: v.value.faceId
    },
    level: 1,
    exp: 0,
    gold: 200,
    path: null, // Chưa chọn hướng tu tiên (mở qua nhiệm vụ Con Đường Tu Tiên)
    lastSafeZone: "thien_cung",
    lastSafePos: { x: C.ZONES.thien_cung.spawnPoint.x, y: C.ZONES.thien_cung.spawnPoint.y },
    currentZone: "thien_cung",
    equipment: {
      weaponId: "gay_go",
      helm: null,
      chest: null,
      bracer: null,
      boots: null
    },
    weapons: {
      gay_go: { unlocked: true, level: 1, stars: 0, luck: 0 }
    },
    armors: {},
    inventory: {
      linh_thiet: 0,
      hoa_tinh: 0,
      huyen_thiet: 0,
      tu_kim_sa: 0,
      long_cung_thiet: 0,
      phuong_vu: 0,
      dinh_hai_than_thiet: 0,
      manh_phuong_vu: 0,
      manh_dinh_hai_than_thiet: 0,
      ve_thien_cung: 1
    },
    gongfas: {},
    equippedGongfa: {
      chu_dong: null,
      phong_thu: null,
      bi_dong: null
    },
    quests: {
      active: {
        q_tutorial_thien_cung: {
          id: "q_tutorial_thien_cung",
          progress: { talk_guide: 0 },
          acceptedAt: ts
        }
      },
      completed: []
    },
    bossDaily: {
      dayKey: dayKey,
      used: 0,
      limit: C.DAILY_BOSS_LIMIT,
      totalKills: 0
    },
    openedChests: {},
    stance: "tieu_tuong", // Pháp tướng mặc định khi dùng Kim Cô Bổng
    createdAt: ts,
    updatedAt: ts
  };

  return { ok: true, profile: profile };
}

function normalizeCharacter(profile, nowMs) {
  if (!profile) {
    return null;
  }
  var dayKey = getCurrentDayKey(nowMs || Date.now());
  if (!profile.bossDaily || profile.bossDaily.dayKey !== dayKey) {
    var prevKills = (profile.bossDaily && profile.bossDaily.totalKills) ? profile.bossDaily.totalKills : 0;
    profile.bossDaily = {
      dayKey: dayKey,
      used: 0,
      limit: C.DAILY_BOSS_LIMIT,
      totalKills: prevKills
    };
  }
  if (!profile.lastSafeZone || !C.ZONES[profile.lastSafeZone] || !C.ZONES[profile.lastSafeZone].isSafeZone) {
    profile.lastSafeZone = "thien_cung";
  }
  if (!profile.lastSafePos) {
    profile.lastSafePos = { x: C.ZONES.thien_cung.spawnPoint.x, y: C.ZONES.thien_cung.spawnPoint.y };
  }
  if (!profile.inventory) { profile.inventory = {}; }
  if (!profile.weapons) { profile.weapons = { gay_go: { unlocked: true, level: 1, stars: 0, luck: 0 } }; }
  if (!profile.weapons.gay_go) { profile.weapons.gay_go = { unlocked: true, level: 1, stars: 0, luck: 0 }; }
  if (!profile.armors) { profile.armors = {}; }
  if (!profile.gongfas) { profile.gongfas = {}; }
  if (!profile.equippedGongfa) { profile.equippedGongfa = { chu_dong: null, phong_thu: null, bi_dong: null }; }
  if (!profile.quests) { profile.quests = { active: {}, completed: [] }; }
  if (!profile.openedChests) { profile.openedChests = {}; }
  if (!profile.stance) { profile.stance = "tieu_tuong"; }

  return profile;
}

function recordSafeLocation(profile, zoneId, pos) {
  var zone = C.ZONES[zoneId];
  if (zone && zone.isSafeZone) {
    profile.lastSafeZone = zoneId;
    profile.lastSafePos = {
      x: pos && typeof pos.x === "number" ? Math.round(pos.x) : zone.spawnPoint.x,
      y: pos && typeof pos.y === "number" ? Math.round(pos.y) : zone.spawnPoint.y
    };
  }
  profile.currentZone = zoneId;
  return profile;
}

function addExpAndLevelUp(profile, expGain) {
  var gained = Math.max(0, Math.floor(expGain || 0));
  profile.exp = (profile.exp || 0) + gained;
  var leveledUp = false;
  while (profile.level < 9999) {
    var req = Stats.expForNextLevel(profile.level);
    if (profile.exp >= req) {
      profile.exp -= req;
      profile.level += 1;
      leveledUp = true;
    } else {
      break;
    }
  }
  var realm = Stats.getRealmInfo(profile.level);
  return { leveledUp: leveledUp, level: profile.level, realm: realm };
}

module.exports = {
  validateCharacterInput: validateCharacterInput,
  getCurrentDayKey: getCurrentDayKey,
  createDefaultCharacter: createDefaultCharacter,
  normalizeCharacter: normalizeCharacter,
  recordSafeLocation: recordSafeLocation,
  addExpAndLevelUp: addExpAndLevelUp
};
