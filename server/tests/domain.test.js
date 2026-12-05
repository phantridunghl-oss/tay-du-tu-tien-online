const test = require("node:test");
const assert = require("node:assert/strict");

const C = require("../src/config/constants");
const Stats = require("../src/domain/stats");
const Char = require("../src/domain/character");
const Combat = require("../src/domain/combat");
const Prog = require("../src/domain/progression");

test("Starter level 1 character matches balanced design stats and Gậy Gỗ", () => {
  const res = Char.createDefaultCharacter("u1", {
    name: "TieuTuSi",
    gender: "nam",
    hairColor: "#3b2416",
    outfitColor: "#248263",
    faceId: 1
  }, 1000000);

  assert.equal(res.ok, true);
  const profile = res.profile;
  assert.equal(profile.level, 1);
  assert.equal(profile.lastSafeZone, "thien_cung");
  assert.equal(profile.equipment.weaponId, "gay_go");
  assert.equal(profile.appearance.outfitColor, "#248263");

  const stats = Stats.computeCharacterStats(profile);
  assert.equal(stats.maxHp, 100);
  assert.equal(stats.maxMp, 50);
  assert.equal(stats.baseAtk, 5);
  assert.equal(stats.weaponAtk, 5);
  assert.equal(stats.atk, 10);
  assert.equal(stats.def, 2);
  assert.equal(stats.spd, 100);
  assert.equal(stats.realm.name, "Luyện Khí");
  assert.equal(stats.realm.stageLabel, "Tầng 1");
});

test("14-tier realm progression up to level 9999", () => {
  assert.equal(Stats.getRealmInfo(1).displayName, "Luyện Khí · Tầng 1");
  assert.equal(Stats.getRealmInfo(13).displayName, "Luyện Khí · Tầng 13");
  assert.equal(Stats.getRealmInfo(14).name, "Trúc Cơ");
  assert.equal(Stats.getRealmInfo(51).name, "Kết Đan");
  assert.equal(Stats.getRealmInfo(2801).world, "Tiên");
  assert.equal(Stats.getRealmInfo(9999).name, "Đạo Tổ");
  assert.equal(Stats.getRealmInfo(9999).stageLabel, "Đỉnh phong");
});

test("Basic 5-tier weapon chain and Coming Soon Tru Tiên Tứ Kiếm guard", () => {
  const { profile } = Char.createDefaultCharacter("u2", { name: "KiemKhach" }, 1000000);
  profile.gold = 50000;
  profile.inventory.linh_thiet = 30;
  profile.inventory.hoa_tinh = 30;
  profile.inventory.huyen_thiet = 20;
  profile.inventory.tu_kim_sa = 20;
  profile.inventory.long_cung_thiet = 15;
  profile.inventory.dinh_hai_than_thiet = 5;

  // Chuỗi 5 vũ khí: Gậy Gỗ -> Kiếm Sắt -> Kiếm Thép -> Kiếm Lửa -> Kiếm Huyền Thoại
  const chain = ["kiem_sat", "kiem_thep", "kiem_lua", "kiem_huyen_thoai"];
  for (const expected of chain) {
    const up = Prog.forgeAction(profile, "upgrade_basic_chain", {});
    assert.equal(up.ok, true);
    assert.equal(up.newWeaponId, expected);
    assert.equal(profile.equipment.weaponId, expected);
  }
  assert.equal(Stats.computeCharacterStats(profile).weaponAtk, 80);

  // Chặn trang bị Tru Tiên Tứ Kiếm (Coming Soon)
  const blocked = Prog.equipWeapon(profile, "tru_tien_tu_kiem");
  assert.equal(blocked.ok, false);
  assert.match(blocked.error, /sắp có/i);
});

test("Kim Cô Bổng 2 stances, 5-level x 5-star upgrades, and Phúc Duyên pity", () => {
  const { profile } = Char.createDefaultCharacter("u3", { name: "TeThien" }, 1000000);
  profile.gold = 500000;
  profile.inventory.linh_thiet = 100;
  profile.inventory.hoa_tinh = 50;
  profile.inventory.huyen_thiet = 100;
  profile.inventory.tu_kim_sa = 50;

  const crafted = Prog.forgeAction(profile, "craft_mythic", { weaponId: "nhu_y_kim_co_bong" });
  assert.equal(crafted.ok, true);

  // Nâng 5 sao trước khi đột phá cấp 2
  const blockedTier = Prog.forgeAction(profile, "upgrade_mythic_tier", { weaponId: "nhu_y_kim_co_bong" });
  assert.equal(blockedTier.ok, false);

  for (let s = 0; s < 5; s++) {
    const starRes = Prog.forgeAction(profile, "upgrade_mythic_star", { weaponId: "nhu_y_kim_co_bong" });
    assert.equal(starRes.ok, true);
  }
  const tier2 = Prog.forgeAction(profile, "upgrade_mythic_tier", { weaponId: "nhu_y_kim_co_bong" }, () => 0.1);
  assert.equal(tier2.ok, true);
  assert.equal(tier2.succeeded, true);
  assert.equal(tier2.newLevel, 2);

  // Kiểm tra thất bại ở cấp 2 -> không tụt cấp, +25 Phúc Duyên và đảm bảo ở 100 Phúc Duyên
  for (let s = 0; s < 5; s++) {
    Prog.forgeAction(profile, "upgrade_mythic_star", { weaponId: "nhu_y_kim_co_bong" });
  }
  const failRes = Prog.forgeAction(profile, "upgrade_mythic_tier", { weaponId: "nhu_y_kim_co_bong" }, () => 0.99);
  assert.equal(failRes.ok, true);
  assert.equal(failRes.succeeded, false);
  assert.equal(profile.weapons.nhu_y_kim_co_bong.level, 2);
  assert.equal(profile.weapons.nhu_y_kim_co_bong.luck, 25);

  profile.weapons.nhu_y_kim_co_bong.luck = 100;
  const pityWin = Prog.forgeAction(profile, "upgrade_mythic_tier", { weaponId: "nhu_y_kim_co_bong" }, () => 0.99);
  assert.equal(pityWin.succeeded, true);
  assert.equal(pityWin.newLevel, 3);

  // Kiểm tra chuyển Pháp Tướng Tiểu Tướng / Đại Tướng
  const rt = Combat.initRuntimeCombatState(profile);
  const sw = Combat.switchStance(profile, rt, 5000);
  assert.equal(sw.ok, true);
  assert.equal(sw.stance, "dai_tuong");
  const swEarly = Combat.switchStance(profile, rt, 6000);
  assert.equal(swEarly.ok, false);
});

test("Nỏ Liên Châu 0-8 Linh Tiễn, 2s reload, and Cao Lỗ passive", () => {
  const { profile } = Char.createDefaultCharacter("u4", { name: "XaThu" }, 1000000);
  profile.gold = 5000;
  profile.inventory.linh_thiet = 10;
  Prog.forgeAction(profile, "craft_mythic", { weaponId: "no_lien_chau" });

  const rt = Combat.initRuntimeCombatState(profile);
  assert.equal(rt.linhTien, 8);
  rt.mp = 40;

  // Khi đủ 8 Linh Tiễn, đánh thường kích hoạt nội tại Cao Lỗ (bắn thêm tiễn + hồi mana)
  const atk = Combat.validateAndExecuteBasicAttack(profile, rt, 1000);
  assert.equal(atk.ok, true);
  assert.equal(atk.extraBolt, true);
  assert.ok(rt.mp > 40);

  // Vạn Tiễn Quy Tông tiêu hao toàn bộ Linh Tiễn và kích hoạt nạp 2s
  const ult = Combat.validateAndCastWeaponSkill(profile, rt, "van_tien_quy_tong", 2000);
  assert.equal(ult.ok, true);
  assert.equal(ult.boltsConsumed, 8);
  assert.equal(rt.linhTien, 0);
  assert.ok(rt.reloadingUntil >= 4000);

  // Trong khi nạp không bắn được
  const duringReload = Combat.validateAndExecuteBasicAttack(profile, rt, 3000);
  assert.equal(duringReload.ok, false);
  // Sau 2s nạp xong trở lại 8 Linh Tiễn
  const afterReload = Combat.validateAndExecuteBasicAttack(profile, rt, 4100);
  assert.equal(afterReload.ok, true);
  assert.equal(rt.linhTien, 8);
});

test("6 Gongfas slots (1 active + 1 defense + 1 passive), cooldowns, and CC stunlock immunity", () => {
  const { profile } = Char.createDefaultCharacter("u5", { name: "DaoSy" }, 1000000);
  const pathRes = Prog.completeTutorialAndChoosePath(profile, "phap_tu", "loi_quang", 1000);
  assert.equal(pathRes.ok, true);
  assert.equal(profile.equippedGongfa.chu_dong, "loi_quang");
  assert.equal(profile.equippedGongfa.bi_dong, "linh_hai_quyet");

  // Không bị khóa vĩnh viễn: học thêm sách Hộ Thể Kim Quang & Kiếm Khí
  profile.inventory.sach_ho_the_kim_quang = 1;
  profile.inventory.sach_kiem_khi = 1;
  assert.equal(Prog.learnGongfaFromItem(profile, "sach_ho_the_kim_quang").ok, true);
  assert.equal(Prog.learnGongfaFromItem(profile, "sach_kiem_khi").ok, true);
  assert.equal(Prog.equipGongfa(profile, "ho_the_kim_quang").ok, true);
  assert.equal(profile.equippedGongfa.phong_thu, "ho_the_kim_quang");
  // Thay ô chủ động sang Kiếm Khí -> Lôi Quang được thay ra (giữ tối đa 1 chủ động)
  assert.equal(Prog.equipGongfa(profile, "kiem_khi").ok, true);
  assert.equal(profile.equippedGongfa.chu_dong, "kiem_khi");

  const rt = Combat.initRuntimeCombatState(profile);
  const cast1 = Combat.validateAndCastGongfa(profile, rt, "kiem_khi", 5000);
  assert.equal(cast1.ok, true);
  // Không thể spam hồi chiêu
  const castSpam = Combat.validateAndCastGongfa(profile, rt, "kiem_khi", 5500);
  assert.equal(castSpam.ok, false);

  // Miễn nhiễm khống chế 4s sau khi hết choáng
  const dummyEnemy = { stunUntil: 0, ccImmuneUntil: 0 };
  const s1 = Combat.applyCrowdControl(dummyEnemy, "stun", 1.0, 600, 1000, () => 0);
  assert.equal(s1.applied, true);
  const s2 = Combat.applyCrowdControl(dummyEnemy, "stun", 1.0, 600, 2000, () => 0);
  assert.equal(s2.applied, false);
  assert.equal(s2.reason, "immune");
});

test("Boss daily limit (3/day) and Vé Thiên Cung bypass", () => {
  const { profile } = Char.createDefaultCharacter("u6", { name: "SanBoss" }, 1000000);
  assert.equal(profile.inventory.ve_thien_cung, 1);

  for (let i = 0; i < 3; i++) {
    const r = Prog.checkAndConsumeBossEntry(profile, false, 1000000);
    assert.equal(r.ok, true);
  }
  const blocked = Prog.checkAndConsumeBossEntry(profile, false, 1000000);
  assert.equal(blocked.ok, false);

  // Dùng Vé Thiên Cung mở thêm 1 lượt
  const ticketRes = Prog.checkAndConsumeBossEntry(profile, true, 1000000);
  assert.equal(ticketRes.ok, true);
  assert.equal(ticketRes.usedTicket, true);
  assert.equal(profile.inventory.ve_thien_cung, 0);
});

test("Treasure chest rewards, per-player cooldown, and safe lobby exclusion", () => {
  const { profile } = Char.createDefaultCharacter("u7", { name: "DaoMoRuong" }, 1000000);
  const startGold = profile.gold;

  // Thiên Cung là sảnh chờ an toàn -> không có rương
  const safeRes = Prog.openTreasureChest(profile, "thien_cung", "chest_hqs_1", 1000000);
  assert.equal(safeRes.ok, false);

  // Mở rương tại Hoa Quả Sơn với rng cố định để kiểm tra cả phần thưởng phụ
  const r1 = Prog.openTreasureChest(profile, "hoa_qua_son", "chest_hqs_1", 1000000, () => 0.1);
  assert.equal(r1.ok, true);
  assert.ok(r1.gold >= 80 && r1.gold <= 150);
  assert.equal(r1.exp, 35);
  assert.ok(r1.items.linh_thiet >= 1);
  assert.ok(profile.gold > startGold);
  assert.equal(profile.openedChests.chest_hqs_1, 1120000);

  // Mở lại ngay khi chưa hết 120s cooldown -> bị từ chối
  const blocked = Prog.openTreasureChest(profile, "hoa_qua_son", "chest_hqs_1", 1030000);
  assert.equal(blocked.ok, false);
  assert.equal(blocked.cooldownRemainingMs, 90000);

  // Hết cooldown -> mở lại bình thường
  const r2 = Prog.openTreasureChest(profile, "hoa_qua_son", "chest_hqs_1", 1120001, () => 0.8);
  assert.equal(r2.ok, true);
});

