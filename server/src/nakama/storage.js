/**
 * Tầng lưu trữ dữ liệu nhân vật, kho đồ, tổ đội và bảng xếp hạng trên PostgreSQL thông qua Nakama Storage.
 *
 * Bảo mật dữ liệu xuyên thiết bị:
 * - Hồ sơ nhân vật (`characters` / `profile`) và kho đồ (`characters` / `warehouse`)
 *   được cấu hình `permissionRead: 1` (chủ sở hữu đọc), `permissionWrite: 0` (chỉ máy chủ ghi).
 * - Client không bao giờ có quyền ghi trực tiếp vào Storage để chống sửa cấp độ/trang bị/vật phẩm.
 * - Khi người chơi đăng nhập trên thiết bị khác, dữ liệu được tải nguyên vẹn từ PostgreSQL.
 */

var Char = require("../domain/character");
var Stats = require("../domain/stats");

var SYSTEM_USER_ID = "00000000-0000-0000-0000-000000000000";
var COLLECTION_CHARACTERS = "characters";
var KEY_PROFILE = "profile";
var KEY_WAREHOUSE = "warehouse";
var COLLECTION_PARTIES = "parties";

function loadCharacterProfile(nk, userId, nowMs) {
  var records = nk.storageRead([
    {
      collection: COLLECTION_CHARACTERS,
      key: KEY_PROFILE,
      userId: userId
    }
  ]);
  if (!records || records.length === 0 || !records[0].value) {
    return null;
  }
  var profile = Char.normalizeCharacter(records[0].value, nowMs);
  return {
    profile: profile,
    version: records[0].version || ""
  };
}

function saveCharacterProfile(nk, logger, userId, profile, expectedVersion) {
  profile.updatedAt = Date.now();
  var writeObj = {
    collection: COLLECTION_CHARACTERS,
    key: KEY_PROFILE,
    userId: userId,
    value: profile,
    permissionRead: 1,
    permissionWrite: 0 // Chỉ server runtime được ghi vào PostgreSQL
  };
  if (expectedVersion) {
    writeObj.version = expectedVersion;
  }

  var acks = nk.storageWrite([writeObj]);
  var stats = Stats.computeCharacterStats(profile);

  // Đồng bộ bảng xếp hạng Phong Thần Bảng (lực chiến & cấp độ)
  try {
    nk.leaderboardRecordWrite(
      "cultivator_power",
      userId,
      profile.name,
      stats.powerScore,
      profile.level,
      { realm: stats.realm.displayName, path: profile.path || "tan_tu" }
    );
    if (profile.bossDaily && profile.bossDaily.totalKills > 0) {
      nk.leaderboardRecordWrite(
        "boss_slayer",
        userId,
        profile.name,
        profile.bossDaily.totalKills,
        profile.level,
        { realm: stats.realm.displayName }
      );
    }
  } catch (e) {
    if (logger) {
      logger.warn("Leaderboard sync skipped: " + e.message);
    }
  }

  return {
    version: (acks && acks[0] && acks[0].version) ? acks[0].version : "",
    stats: stats
  };
}

function loadWarehouse(nk, userId) {
  var records = nk.storageRead([
    {
      collection: COLLECTION_CHARACTERS,
      key: KEY_WAREHOUSE,
      userId: userId
    }
  ]);
  if (!records || records.length === 0 || !records[0].value) {
    return { items: {}, version: "" };
  }
  return {
    items: records[0].value.items || {},
    version: records[0].version || ""
  };
}

function saveWarehouse(nk, userId, items, expectedVersion) {
  var writeObj = {
    collection: COLLECTION_CHARACTERS,
    key: KEY_WAREHOUSE,
    userId: userId,
    value: { items: items || {}, updatedAt: Date.now() },
    permissionRead: 1,
    permissionWrite: 0
  };
  if (expectedVersion) {
    writeObj.version = expectedVersion;
  }
  var acks = nk.storageWrite([writeObj]);
  return (acks && acks[0] && acks[0].version) ? acks[0].version : "";
}

function listParties(nk) {
  var res = nk.storageList(SYSTEM_USER_ID, COLLECTION_PARTIES, 20, "");
  var objects = (res && res.objects) ? res.objects : [];
  var parties = [];
  var i;
  for (i = 0; i < objects.length; i++) {
    if (objects[i] && objects[i].value) {
      parties.push(objects[i].value);
    }
  }
  return parties;
}

function loadParty(nk, partyId) {
  var records = nk.storageRead([
    {
      collection: COLLECTION_PARTIES,
      key: partyId,
      userId: SYSTEM_USER_ID
    }
  ]);
  if (!records || records.length === 0 || !records[0].value) {
    return null;
  }
  return records[0].value;
}

function saveParty(nk, party) {
  nk.storageWrite([
    {
      collection: COLLECTION_PARTIES,
      key: party.id,
      userId: SYSTEM_USER_ID,
      value: party,
      permissionRead: 2,
      permissionWrite: 0
    }
  ]);
  return party;
}

function deleteParty(nk, partyId) {
  nk.storageDelete([
    {
      collection: COLLECTION_PARTIES,
      key: partyId,
      userId: SYSTEM_USER_ID
    }
  ]);
}

module.exports = {
  SYSTEM_USER_ID: SYSTEM_USER_ID,
  COLLECTION_CHARACTERS: COLLECTION_CHARACTERS,
  KEY_PROFILE: KEY_PROFILE,
  KEY_WAREHOUSE: KEY_WAREHOUSE,
  loadCharacterProfile: loadCharacterProfile,
  saveCharacterProfile: saveCharacterProfile,
  loadWarehouse: loadWarehouse,
  saveWarehouse: saveWarehouse,
  listParties: listParties,
  loadParty: loadParty,
  saveParty: saveParty,
  deleteParty: deleteParty
};
