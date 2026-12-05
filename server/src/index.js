/**
 * Điểm khởi động của Nakama Runtime Module (Goja JS VM).
 * Đăng ký các hook xác thực bcrypt, RPCs lưu dữ liệu, authoritative match và leaderboards.
 */

var Auth = require("./nakama/auth");
var Rpcs = require("./nakama/rpcs");
var ZoneMatch = require("./nakama/zone_match");

function InitModule(ctx, logger, nk, initializer) {
  logger.info("Initializing Tay Du Tu Tien Online Nakama module...");

  // 1. Đăng ký hook kiểm tra mật khẩu an toàn (Nakama tự động băm bcrypt xuống PostgreSQL)
  initializer.registerBeforeAuthenticateEmail(Auth.beforeAuthenticateEmail);
  initializer.registerAfterAuthenticateEmail(Auth.afterAuthenticateEmail);

  // 2. Đăng ký bảng xếp hạng Phong Thần Bảng
  nk.leaderboardCreate("cultivator_power", true, "desc", "set", null, { title: "Phong Thần Bảng - Lực Chiến" });
  nk.leaderboardCreate("boss_slayer", true, "desc", "set", null, { title: "Bảng Diệt Boss" });

  // 3. Đăng ký RPCs cho client Godot 4
  initializer.registerRpc("character_get", Rpcs.rpcCharacterGet);
  initializer.registerRpc("character_create", Rpcs.rpcCharacterCreate);
  initializer.registerRpc("world_enter_zone", Rpcs.rpcWorldEnterZone);
  initializer.registerRpc("quest_action", Rpcs.rpcQuestAction);
  initializer.registerRpc("equipment_action", Rpcs.rpcEquipmentAction);
  initializer.registerRpc("gongfa_action", Rpcs.rpcGongfaAction);
  initializer.registerRpc("forge_upgrade", Rpcs.rpcForgeUpgrade);
  initializer.registerRpc("boss_enter_check", Rpcs.rpcBossEnterCheck);
  initializer.registerRpc("warehouse_transfer", Rpcs.rpcWarehouseTransfer);
  initializer.registerRpc("party_manage", Rpcs.rpcPartyManage);
  initializer.registerRpc("leaderboard_top", Rpcs.rpcLeaderboardTop);
  initializer.registerRpc("chest_open", Rpcs.rpcChestOpen);

  // 4. Đăng ký Authoritative Match handler theo từng khu vực
  initializer.registerMatch("zone_match", {
    matchInit: ZoneMatch.matchInit,
    matchJoinAttempt: ZoneMatch.matchJoinAttempt,
    matchJoin: ZoneMatch.matchJoin,
    matchLeave: ZoneMatch.matchLeave,
    matchLoop: ZoneMatch.matchLoop,
    matchTerminate: ZoneMatch.matchTerminate,
    matchSignal: ZoneMatch.matchSignal
  });

  logger.info("Tay Du Tu Tien Online Nakama module ready.");
}

// Nakama Goja tìm symbol toàn cục `InitModule`
if (typeof globalThis !== "undefined") {
  globalThis.InitModule = InitModule;
}
if (typeof module !== "undefined" && module.exports) {
  module.exports = { InitModule: InitModule };
}
