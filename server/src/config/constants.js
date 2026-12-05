/**
 * Cấu hình hằng số trung tâm của Tây Du Tu Tiên Online.
 * Lưu ý: File này chạy cả trên Node.js (test) và Nakama Goja JS VM (ES5 thuần).
 */

var OPCODES = {
  MOVE: 1,
  BASIC_ATTACK: 2,
  DODGE: 3,
  USE_SKILL: 4,
  SWITCH_STANCE: 5,
  USE_GONGFA: 6,
  ZONE_CHAT: 7,
  PICKUP_LOOT: 8,
  INTERACT: 9,
  OPEN_CHEST: 10,
  SNAPSHOT: 100,
  PLAYER_EVENT: 101,
  ENEMY_EVENT: 102,
  BOSS_TELEGRAPH: 103,
  LOOT_DROP: 104,
  CHAT_BROADCAST: 105,
  QUEST_PROGRESS: 106,
  ERROR_NOTICE: 107,
  CHEST_REWARD: 108
};

var STARTER_STATS = {
  level: 1,
  hp: 100,
  mp: 50,
  atk: 5,
  def: 2,
  spd: 100,
  critRate: 0.05,
  critDmg: 1.5
};

var APPEARANCE_OPTIONS = {
  genders: ["nam", "nu"],
  hairColors: ["#3b2416", "#1a1a22", "#6b3a24", "#d9d9e3", "#2b5b84", "#8a2b2b"],
  outfitColors: ["#248263", "#2d6a9f", "#8f3b3b", "#7a5195", "#b8862d", "#394856"],
  faceIds: [1, 2, 3, 4]
};

var REALMS = [
  { tier: 1, name: "Luyện Khí", minLevel: 1, maxLevel: 13, world: "Hạ", subStages: null },
  { tier: 2, name: "Trúc Cơ", minLevel: 14, maxLevel: 50, world: "Hạ", subStages: ["Sơ kỳ", "Trung kỳ", "Hậu kỳ", "Đại viên mãn"] },
  { tier: 3, name: "Kết Đan", minLevel: 51, maxLevel: 120, world: "Hạ", subStages: ["Sơ kỳ", "Trung kỳ", "Hậu kỳ", "Đại viên mãn"] },
  { tier: 4, name: "Nguyên Anh", minLevel: 121, maxLevel: 250, world: "Hạ", subStages: ["Sơ kỳ", "Trung kỳ", "Hậu kỳ", "Đại viên mãn"] },
  { tier: 5, name: "Hóa Thần", minLevel: 251, maxLevel: 450, world: "Hạ", subStages: ["Sơ kỳ", "Trung kỳ", "Hậu kỳ", "Đại viên mãn"] },
  { tier: 6, name: "Luyện Hư", minLevel: 451, maxLevel: 750, world: "Hạ", subStages: ["Sơ kỳ", "Trung kỳ", "Hậu kỳ", "Đại viên mãn"] },
  { tier: 7, name: "Hợp Thể", minLevel: 751, maxLevel: 1200, world: "Hạ", subStages: ["Sơ kỳ", "Trung kỳ", "Hậu kỳ", "Đại viên mãn"] },
  { tier: 8, name: "Đại Thừa", minLevel: 1201, maxLevel: 1900, world: "Hạ", subStages: ["Sơ kỳ", "Trung kỳ", "Hậu kỳ", "Đại viên mãn"] },
  { tier: 9, name: "Độ Kiếp", minLevel: 1901, maxLevel: 2800, world: "Hạ", subStages: ["Sơ kỳ", "Trung kỳ", "Hậu kỳ", "Đại viên mãn"] },
  { tier: 10, name: "Chân Tiên", minLevel: 2801, maxLevel: 4000, world: "Tiên", subStages: ["Sơ kỳ", "Trung kỳ", "Hậu kỳ", "Đỉnh phong"] },
  { tier: 11, name: "Kim Tiên", minLevel: 4001, maxLevel: 5400, world: "Tiên", subStages: ["Sơ kỳ", "Trung kỳ", "Hậu kỳ", "Đỉnh phong"] },
  { tier: 12, name: "Thái Ất Ngọc Tiên", minLevel: 5401, maxLevel: 7000, world: "Tiên", subStages: ["Sơ kỳ", "Trung kỳ", "Hậu kỳ", "Đỉnh phong"] },
  { tier: 13, name: "Đại La Kim Tiên", minLevel: 7001, maxLevel: 8500, world: "Tiên", subStages: ["Sơ kỳ", "Trung kỳ", "Hậu kỳ", "Đỉnh phong"] },
  { tier: 14, name: "Đạo Tổ", minLevel: 8501, maxLevel: 9999, world: "Tiên", subStages: ["Sơ kỳ", "Trung kỳ", "Hậu kỳ", "Đỉnh phong"] }
];

var PATHS = {
  kiem_tu: {
    id: "kiem_tu",
    name: "Kiếm Tu",
    description: "Sát thương tầm trung linh hoạt, né tránh cơ động và chí mạng cao.",
    bonusStats: { atkPct: 0.08, critRate: 0.05, spdPct: 0.05 },
    suggestedGongfa: "kiem_khi",
    starterPassive: "kiem_tam_quyet"
  },
  phap_tu: {
    id: "phap_tu",
    name: "Pháp Tu",
    description: "Chuyên pháp thuật diện rộng, dồi dào linh lực và khống chế từ xa.",
    bonusStats: { mpPct: 0.20, atkPct: 0.05 },
    suggestedGongfa: "hoa_cau_thuat",
    starterPassive: "linh_hai_quyet"
  },
  ho_phap: {
    id: "ho_phap",
    name: "Hộ Pháp",
    description: "Phòng thủ vững chắc, tạo khiên hộ thể và che chở đồng đội trong tổ đội.",
    bonusStats: { hpPct: 0.20, defPct: 0.20 },
    suggestedGongfa: "ho_the_kim_quang",
    starterPassive: "kim_than_quyet"
  }
};

var WEAPONS = {
  gay_go: {
    id: "gay_go",
    name: "Gậy Gỗ",
    category: "basic_chain",
    tier: 1,
    maxLevel: 1,
    baseAtk: 5,
    critBonus: 0,
    range: 75,
    attackCooldownMs: 450,
    burnDps: 0,
    specialSkill: null,
    comingSoon: false,
    description: "Vũ khí tập sự trung tính, dùng được với mọi hướng tu tiên."
  },
  kiem_sat: {
    id: "kiem_sat",
    name: "Kiếm Sắt",
    category: "basic_chain",
    tier: 2,
    maxLevel: 1,
    baseAtk: 12,
    critBonus: 0.02,
    range: 85,
    attackCooldownMs: 420,
    burnDps: 0,
    specialSkill: null,
    comingSoon: false,
    description: "Thanh kiếm rèn từ sắt tinh luyện, nhận sau chuỗi nhiệm vụ Hoa Quả Sơn."
  },
  kiem_thep: {
    id: "kiem_thep",
    name: "Kiếm Thép",
    category: "basic_chain",
    tier: 3,
    maxLevel: 1,
    baseAtk: 25,
    critBonus: 0.05,
    range: 90,
    attackCooldownMs: 400,
    burnDps: 0,
    specialSkill: null,
    comingSoon: false,
    description: "Kiếm thép rèn kỹ giúp tăng sát thương và tỷ lệ chí mạng."
  },
  kiem_lua: {
    id: "kiem_lua",
    name: "Kiếm Lửa",
    category: "basic_chain",
    tier: 4,
    maxLevel: 1,
    baseAtk: 45,
    critBonus: 0.06,
    range: 95,
    attackCooldownMs: 400,
    burnDps: 8,
    specialSkill: null,
    comingSoon: false,
    description: "Lưỡi kiếm thấm tinh hỏa, gây hiệu ứng thiêu đốt nhẹ khi trúng địch."
  },
  kiem_huyen_thoai: {
    id: "kiem_huyen_thoai",
    name: "Kiếm Huyền Thoại",
    category: "basic_chain",
    tier: 5,
    maxLevel: 1,
    baseAtk: 80,
    critBonus: 0.10,
    range: 105,
    attackCooldownMs: 380,
    burnDps: 12,
    specialSkill: "huyen_quang_tram",
    comingSoon: false,
    description: "Thần kiếm ánh tím rực rỡ, mở khóa tuyệt kỹ Huyền Quang Trảm."
  },
  nhu_y_kim_co_bong: {
    id: "nhu_y_kim_co_bong",
    name: "Như Ý Kim Cô Bổng",
    category: "mythic",
    tier: 5,
    maxLevel: 5,
    maxStars: 5,
    levelNames: ["Phàm Thiết", "Huyền Thiết", "Tử Kim", "Thần Thiết", "Như Ý Kim Cô"],
    levelAtk: [100, 180, 300, 480, 750],
    critBonus: 0.08,
    range: 95,
    attackCooldownMs: 400,
    hasStances: true,
    skills: ["dinh_hai_than_cham", "can_dau_van_phi_kich", "that_thap_nhi_bien", "dai_nao_thien_cung"],
    comingSoon: false,
    description: "Thần binh biến hóa Tiểu Tướng / Đại Tướng cùng 4 tuyệt kỹ Tề Thiên."
  },
  no_lien_chau: {
    id: "no_lien_chau",
    name: "Nỏ Liên Châu",
    category: "mythic",
    tier: 5,
    maxLevel: 5,
    maxStars: 5,
    levelNames: ["Mộc Nỏ", "Thanh Ngọc", "Bích Ngọc", "Linh Ngọc", "Thần Nỏ Cao Lỗ"],
    levelAtk: [90, 165, 275, 440, 700],
    critBonus: 0.10,
    range: 340,
    attackCooldownMs: 380,
    maxBolts: 8,
    reloadMs: 2000,
    skills: ["tam_tinh_phan_anh", "thien_co_khoa_muc", "dia_vong_tien", "van_tien_quy_tong"],
    comingSoon: false,
    description: "Thần nỏ tầm xa tích tụ tối đa 8 Linh Tiễn, bắn liên thanh áp đảo."
  },
  tru_tien_tu_kiem: {
    id: "tru_tien_tu_kiem",
    name: "Tru Tiên Tứ Kiếm",
    category: "mythic_future",
    tier: 6,
    maxLevel: 5,
    levelAtk: [0, 0, 0, 0, 0],
    comingSoon: true,
    subSwords: ["Tru Tiên Kiếm", "Lục Tiên Kiếm", "Hãm Tiên Kiếm", "Tuyệt Tiên Kiếm"],
    description: "Nội dung sắp có (Coming Soon): Bộ Tứ Kiếm kích hoạt Tru Tiên Kiếm Trận."
  }
};

var WEAPON_SKILLS = {
  // Kỹ năng Kiếm Huyền Thoại
  huyen_quang_tram: {
    id: "huyen_quang_tram",
    weaponId: "kiem_huyen_thoai",
    name: "Huyền Quang Trảm",
    manaCost: 18,
    cooldownMs: 8000,
    damageMult: 2.2,
    range: 140,
    radius: 100,
    description: "Chém ánh tím hình quạt lớn, gây sát thương cao và thiêu đốt."
  },
  // 4 Kỹ năng Như Ý Kim Cô Bổng
  dinh_hai_than_cham: {
    id: "dinh_hai_than_cham",
    weaponId: "nhu_y_kim_co_bong",
    name: "Định Hải Thần Châm",
    manaCost: 18,
    cooldownMs: 14000,
    damageMult: 1.9,
    range: 140,
    radius: 120,
    ccType: "stun",
    ccDurationMs: 1500,
    description: "Cắm gậy xuống đất gây rung chấn và làm choáng 1.5s–2s (khắc chế Hắc Hùng Tinh)."
  },
  can_dau_van_phi_kich: {
    id: "can_dau_van_phi_kich",
    weaponId: "nhu_y_kim_co_bong",
    name: "Cân Đẩu Vân Phi Kích",
    manaCost: 15,
    cooldownMs: 12000,
    damageMult: 1.75,
    range: 260,
    radius: 110,
    hitsSubmerged: true,
    description: "Lao trên mây rồi đập xuống, trúng cả mục tiêu ẩn dưới cát (khắc chế Sa Yêu & Boss 2)."
  },
  that_thap_nhi_bien: {
    id: "that_thap_nhi_bien",
    weaponId: "nhu_y_kim_co_bong",
    name: "Thất Thập Nhị Biến",
    manaCost: 25,
    cooldownMs: 35000,
    damageMult: 1.5,
    range: 150,
    radius: 140,
    bypassFrontShield: true,
    description: "Phân thân đánh vòng sau lưng trong 8s, xuyên mai chặn phía trước (khắc chế Hà Binh Giải Tướng)."
  },
  dai_nao_thien_cung: {
    id: "dai_nao_thien_cung",
    weaponId: "nhu_y_kim_co_bong",
    name: "Đại Náo Thiên Cung",
    manaCost: 35,
    cooldownMs: 90000,
    damageMult: 2.6,
    range: 130,
    radius: 165,
    grantCcImmuneMs: 4000,
    description: "Gậy phình khổng lồ đập nhiều nhịp và miễn nhiễm khống chế 4s (khắc chế Hắc Phong Đại Vương)."
  },
  // 4 Kỹ năng Nỏ Liên Châu
  tam_tinh_phan_anh: {
    id: "tam_tinh_phan_anh",
    weaponId: "no_lien_chau",
    name: "Tam Tinh Phân Ảnh",
    manaCost: 10,
    boltCost: 3,
    cooldownMs: 6000,
    damageMult: 1.8,
    range: 360,
    radius: 85,
    armorPierce: true,
    description: "Tiêu hao 3 Linh Tiễn bắn quạt 3 mũi tên xuyên giáp."
  },
  thien_co_khoa_muc: {
    id: "thien_co_khoa_muc",
    weaponId: "no_lien_chau",
    name: "Thiên Cơ Khóa Mục",
    manaCost: 12,
    boltCost: 0,
    cooldownMs: 12000,
    damageMult: 1.4,
    range: 380,
    radius: 65,
    ccType: "slow",
    ccDurationMs: 3000,
    guaranteedCrit: true,
    description: "Đánh dấu làm chậm 30% trong 3s và chắc chắn chí mạng."
  },
  dia_vong_tien: {
    id: "dia_vong_tien",
    weaponId: "no_lien_chau",
    name: "Địa Võng Tiễn",
    manaCost: 15,
    boltCost: 2,
    cooldownMs: 15000,
    damageMult: 1.5,
    range: 320,
    radius: 125,
    ccType: "slow",
    ccDurationMs: 4000,
    description: "Tiêu hao 2 Linh Tiễn tạo lưới linh khí trói chân & gây sát thương theo thời gian."
  },
  van_tien_quy_tong: {
    id: "van_tien_quy_tong",
    weaponId: "no_lien_chau",
    name: "Vạn Tiễn Quy Tông",
    manaCost: 30,
    boltCost: -1, // -1 nghĩa là dùng toàn bộ Linh Tiễn hiện có
    cooldownMs: 40000,
    damageMult: 2.1,
    range: 350,
    radius: 170,
    description: "Tiêu hao toàn bộ Linh Tiễn tạo mưa tiễn diện rộng (+10% sát thương mỗi viên)."
  }
};

var ARMORS = {
  mu_phuong_si: {
    id: "mu_phuong_si",
    slot: "helm",
    name: "Phượng Sí Tử Kim Quán",
    share: 0.20,
    levelDef: [16, 30, 52, 84, 130],
    levelHp: [200, 360, 600, 960, 1500],
    effectDesc: "Cấp 3+: Giảm 5% hồi chiêu kỹ năng."
  },
  ao_toa_tu: {
    id: "ao_toa_tu",
    slot: "chest",
    name: "Tỏa Tử Hoàng Kim Giáp",
    share: 0.40,
    levelDef: [32, 60, 104, 168, 260],
    levelHp: [400, 720, 1200, 1920, 3000],
    effectDesc: "Cấp 3+: Sang Đại Tướng giảm 15% sát thương nhận vào trong 3s."
  },
  ho_tay_kim_tinh: {
    id: "ho_tay_kim_tinh",
    slot: "bracer",
    name: "Kim Tinh Hộ Uyển",
    share: 0.15,
    levelDef: [12, 22, 39, 63, 97],
    levelHp: [150, 270, 450, 720, 1125],
    effectDesc: "Cấp 3+: Đánh trúng tích thêm 10% Chiến Ý."
  },
  giay_bo_van_ly: {
    id: "giay_bo_van_ly",
    slot: "boots",
    name: "Bộ Vân Lý",
    share: 0.25,
    levelDef: [20, 38, 65, 105, 163],
    levelHp: [250, 450, 750, 1200, 1875],
    effectDesc: "Cấp 3+: Tăng 10% tốc chạy."
  }
};

var GONGFAS = {
  kiem_khi: {
    id: "kiem_khi",
    name: "Kiếm Khí",
    slotType: "chu_dong",
    isBasicSix: true,
    maxLevel: 5,
    manaCost: [8, 9, 10, 11, 12],
    cooldownMs: [3000, 2800, 2600, 2400, 2200],
    damageMult: [1.25, 1.40, 1.55, 1.70, 1.85],
    range: 190,
    radius: 55,
    ccType: null,
    ccChance: 0,
    ccDurationMs: 0,
    description: "Chém thẳng tầm trung phóng luồng kiếm khí xanh lam, sát thương đơn mục tiêu chuẩn xác."
  },
  hoa_cau_thuat: {
    id: "hoa_cau_thuat",
    name: "Hỏa Cầu Thuật",
    slotType: "chu_dong",
    isBasicSix: true,
    maxLevel: 5,
    manaCost: [14, 15, 17, 18, 20],
    cooldownMs: [5000, 4700, 4400, 4100, 3800],
    damageMult: [1.15, 1.30, 1.45, 1.60, 1.75],
    range: 280,
    radius: 85,
    ccType: "burn",
    ccChance: 1.0,
    ccDurationMs: 2500,
    description: "Bắn cầu lửa rực nổ diện rộng, gây sát thương lan và thiêu đốt nhẹ."
  },
  bang_tien: {
    id: "bang_tien",
    name: "Băng Tiễn",
    slotType: "chu_dong",
    isBasicSix: true,
    maxLevel: 5,
    manaCost: [12, 13, 15, 16, 18],
    cooldownMs: [5500, 5200, 4800, 4500, 4200],
    damageMult: [1.10, 1.22, 1.35, 1.50, 1.65],
    range: 320,
    radius: 65,
    pierce: true,
    ccType: "slow",
    ccChance: [0.35, 0.40, 0.45, 0.50, 0.55],
    ccDurationMs: [1500, 1700, 1900, 2100, 2200],
    description: "Bắn mũi tên băng xuyên nhiều mục tiêu, xác suất làm chậm hoặc đóng băng ngắn."
  },
  loi_quang: {
    id: "loi_quang",
    name: "Lôi Quang",
    slotType: "chu_dong",
    isBasicSix: true,
    maxLevel: 5,
    manaCost: [15, 17, 18, 20, 22],
    cooldownMs: [7000, 6600, 6200, 5800, 5400],
    damageMult: [1.20, 1.35, 1.50, 1.65, 1.80],
    range: 250,
    radius: 75,
    ccType: "stun",
    ccChance: [0.40, 0.45, 0.50, 0.58, 0.65],
    ccDurationMs: [600, 700, 850, 1000, 1100],
    description: "Triệu hồi tia sét giáng xuống mục tiêu, có xác suất gây choáng ngắn."
  },
  ho_the_kim_quang: {
    id: "ho_the_kim_quang",
    name: "Hộ Thể Kim Quang",
    slotType: "phong_thu",
    isBasicSix: true,
    maxLevel: 5,
    manaCost: [14, 15, 17, 18, 20],
    cooldownMs: [10000, 9400, 8800, 8200, 7500],
    shieldMaxHpPct: [0.20, 0.25, 0.30, 0.35, 0.40],
    shieldDurationMs: [4000, 4500, 5000, 5500, 6000],
    range: 0,
    radius: 60,
    ccType: null,
    ccChance: 0,
    ccDurationMs: 0,
    description: "Tạo vòng khiên lục bảo hấp thụ sát thương trong thời gian ngắn."
  },
  chuong_an: {
    id: "chuong_an",
    name: "Chưởng Ấn",
    slotType: "chu_dong",
    isBasicSix: true,
    maxLevel: 5,
    manaCost: [12, 13, 15, 16, 18],
    cooldownMs: [6000, 5600, 5200, 4800, 4500],
    damageMult: [1.15, 1.28, 1.42, 1.56, 1.70],
    range: 145,
    radius: 95,
    knockbackPx: [90, 105, 120, 135, 150],
    ccType: "knockback",
    ccChance: 1.0,
    ccDurationMs: 400,
    description: "Tung sóng chưởng ấn đẩy lùi kẻ địch, khống chế và tạo khoảng cách an toàn."
  },
  // 3 Công pháp Bị động theo 3 hướng khởi đầu
  kiem_tam_quyet: {
    id: "kiem_tam_quyet",
    name: "Kiếm Tâm Quyết",
    slotType: "bi_dong",
    isBasicSix: false,
    maxLevel: 5,
    passiveAtkPct: [0.05, 0.08, 0.11, 0.14, 0.18],
    passiveCritRate: [0.03, 0.05, 0.07, 0.09, 0.12],
    description: "Bị động Kiếm Tu: tăng Công kích và tỷ lệ Chí mạng."
  },
  linh_hai_quyet: {
    id: "linh_hai_quyet",
    name: "Linh Hải Quyết",
    slotType: "bi_dong",
    isBasicSix: false,
    maxLevel: 5,
    passiveMpPct: [0.10, 0.15, 0.20, 0.25, 0.30],
    passiveMpRegen: [1, 2, 3, 4, 5],
    description: "Bị động Pháp Tu: mở rộng Linh lực tối đa và tăng tốc độ hồi linh lực."
  },
  kim_than_quyet: {
    id: "kim_than_quyet",
    name: "Kim Thân Quyết",
    slotType: "bi_dong",
    isBasicSix: false,
    maxLevel: 5,
    passiveHpPct: [0.08, 0.12, 0.16, 0.20, 0.25],
    passiveDefPct: [0.08, 0.12, 0.16, 0.20, 0.25],
    description: "Bị động Hộ Pháp: tăng HP tối đa và Phòng thủ."
  }
};

var ITEMS = {
  linh_thiet: { id: "linh_thiet", name: "Linh Thiết", type: "material", rarity: "common", desc: "Quặng bạc rơi từ Yêu Lang tại Hoa Quả Sơn." },
  hoa_tinh: { id: "hoa_tinh", name: "Hỏa Tinh", type: "material", rarity: "common", desc: "Tinh thể lửa rơi từ Hỏa Diệm Yêu tại Hỏa Diệm Sơn." },
  huyen_thiet: { id: "huyen_thiet", name: "Huyền Thiết", type: "material", rarity: "uncommon", desc: "Thỏi sắt đen rơi từ Hắc Hùng Tinh & Hắc Phong Đại Vương." },
  tu_kim_sa: { id: "tu_kim_sa", name: "Tử Kim Sa", type: "material", rarity: "uncommon", desc: "Cát vàng ánh tím rơi tại Lưu Sa Hà và Boss khu vực." },
  long_cung_thiet: { id: "long_cung_thiet", name: "Long Cung Thiết", type: "material", rarity: "rare", desc: "Kim loại đáy biển rơi từ Hà Binh Giải Tướng & Đông Hải Long Vương." },
  phuong_vu: { id: "phuong_vu", name: "Phượng Vũ", type: "material", rarity: "rare", desc: "Lông phượng hoàng rực lửa từ Kim Sí Đại Bàng." },
  dinh_hai_than_thiet: { id: "dinh_hai_than_thiet", name: "Định Hải Thần Thiết", type: "material", rarity: "epic", desc: "Thần thiết cực hiếm chỉ rơi từ Đông Hải Long Vương." },
  manh_phuong_vu: { id: "manh_phuong_vu", name: "Mảnh Phượng Vũ", type: "shard", exchangesTo: "phuong_vu", desc: "10 mảnh ghép thành 1 Phượng Vũ tại Lò Rèn." },
  manh_dinh_hai_than_thiet: { id: "manh_dinh_hai_than_thiet", name: "Mảnh Định Hải Thần Thiết", type: "shard", exchangesTo: "dinh_hai_than_thiet", desc: "10 mảnh ghép thành 1 Định Hải Thần Thiết tại Lò Rèn." },
  ve_thien_cung: { id: "ve_thien_cung", name: "Vé Thiên Cung", type: "ticket", desc: "Dùng để mở thêm lượt nhận thưởng Boss sau giới hạn 3 lượt/ngày." },
  sach_hoa_cau_thuat: { id: "sach_hoa_cau_thuat", name: "Sách Hỏa Cầu Thuật", type: "skill_book", unlocksGongfa: "hoa_cau_thuat", desc: "Dùng để lĩnh ngộ công pháp Hỏa Cầu Thuật." },
  sach_bang_tien: { id: "sach_bang_tien", name: "Sách Băng Tiễn", type: "skill_book", unlocksGongfa: "bang_tien", desc: "Dùng để lĩnh ngộ công pháp Băng Tiễn." },
  sach_loi_quang: { id: "sach_loi_quang", name: "Sách Lôi Quang", type: "skill_book", unlocksGongfa: "loi_quang", desc: "Dùng để lĩnh ngộ công pháp Lôi Quang." },
  sach_ho_the_kim_quang: { id: "sach_ho_the_kim_quang", name: "Sách Hộ Thể Kim Quang", type: "skill_book", unlocksGongfa: "ho_the_kim_quang", desc: "Dùng để lĩnh ngộ công pháp Hộ Thể Kim Quang." },
  sach_chuong_an: { id: "sach_chuong_an", name: "Sách Chưởng Ấn", type: "skill_book", unlocksGongfa: "chuong_an", desc: "Dùng để lĩnh ngộ công pháp Chưởng Ấn." },
  sach_kiem_khi: { id: "sach_kiem_khi", name: "Sách Kiếm Khí", type: "skill_book", unlocksGongfa: "kiem_khi", desc: "Dùng để lĩnh ngộ công pháp Kiếm Khí." }
};

var ENEMY_TEMPLATES = {
  yeu_lang: {
    id: "yeu_lang",
    name: "Yêu Lang",
    tier: "normal",
    level: 1,
    maxHp: 45,
    atk: 6,
    def: 1,
    spd: 92,
    aggroRange: 260,
    attackRange: 52,
    attackCooldownMs: 1400,
    respawnMs: 6000,
    expReward: 24,
    goldReward: 25,
    dropTable: [
      { itemId: "linh_thiet", chance: 1.0, min: 1, max: 2 },
      { itemId: "sach_bang_tien", chance: 0.15, min: 1, max: 1 }
    ],
    weakness: "dai_tuong",
    mechanic: "pack"
  },
  hoa_diem_yeu: {
    id: "hoa_diem_yeu",
    name: "Hỏa Diệm Yêu",
    tier: "normal",
    level: 6,
    maxHp: 130,
    atk: 14,
    def: 3,
    spd: 82,
    aggroRange: 250,
    attackRange: 56,
    attackCooldownMs: 1500,
    respawnMs: 7000,
    expReward: 55,
    goldReward: 55,
    dropTable: [
      { itemId: "hoa_tinh", chance: 0.75, min: 1, max: 2 },
      { itemId: "sach_hoa_cau_thuat", chance: 0.18, min: 1, max: 1 }
    ],
    weakness: "tieu_tuong",
    mechanic: "death_fire_pool"
  },
  hac_hung_tinh: {
    id: "hac_hung_tinh",
    name: "Hắc Hùng Tinh",
    tier: "elite",
    level: 11,
    maxHp: 280,
    atk: 24,
    def: 10,
    spd: 72,
    aggroRange: 260,
    attackRange: 72,
    attackCooldownMs: 2100,
    respawnMs: 9000,
    expReward: 110,
    goldReward: 120,
    dropTable: [
      { itemId: "huyen_thiet", chance: 0.70, min: 1, max: 2 },
      { itemId: "sach_loi_quang", chance: 0.20, min: 1, max: 1 }
    ],
    weakness: "dinh_hai_than_cham",
    mechanic: "heavy_slam"
  },
  sa_yeu_thuy_quai: {
    id: "sa_yeu_thuy_quai",
    name: "Sa Yêu Thủy Quái",
    tier: "normal",
    level: 16,
    maxHp: 340,
    atk: 30,
    def: 8,
    spd: 88,
    aggroRange: 280,
    attackRange: 64,
    attackCooldownMs: 1600,
    respawnMs: 8000,
    expReward: 145,
    goldReward: 160,
    dropTable: [
      { itemId: "tu_kim_sa", chance: 0.75, min: 1, max: 2 },
      { itemId: "sach_chuong_an", chance: 0.20, min: 1, max: 1 }
    ],
    weakness: "can_dau_van_phi_kich",
    mechanic: "burrow_ambush"
  },
  ha_binh_giai_tuong: {
    id: "ha_binh_giai_tuong",
    name: "Hà Binh Giải Tướng",
    tier: "elite",
    level: 21,
    maxHp: 520,
    atk: 38,
    def: 16,
    spd: 76,
    aggroRange: 270,
    attackRange: 68,
    attackCooldownMs: 1800,
    respawnMs: 10000,
    expReward: 220,
    goldReward: 240,
    dropTable: [
      { itemId: "long_cung_thiet", chance: 0.65, min: 1, max: 2 },
      { itemId: "manh_phuong_vu", chance: 0.35, min: 1, max: 2 },
      { itemId: "sach_ho_the_kim_quang", chance: 0.20, min: 1, max: 1 }
    ],
    weakness: "that_thap_nhi_bien",
    mechanic: "front_shield"
  },
  kim_si_dai_bang: {
    id: "kim_si_dai_bang",
    name: "Kim Sí Đại Bàng",
    tier: "elite",
    level: 20,
    maxHp: 560,
    atk: 44,
    def: 14,
    spd: 98,
    aggroRange: 300,
    attackRange: 74,
    attackCooldownMs: 1700,
    respawnMs: 10000,
    expReward: 250,
    goldReward: 280,
    dropTable: [
      { itemId: "phuong_vu", chance: 0.60, min: 1, max: 2 },
      { itemId: "manh_dinh_hai_than_thiet", chance: 0.30, min: 1, max: 1 },
      { itemId: "sach_loi_quang", chance: 0.20, min: 1, max: 1 }
    ],
    weakness: "dai_tuong",
    mechanic: "dive_counter"
  },
  hac_phong_dai_vuong: {
    id: "hac_phong_dai_vuong",
    name: "Hắc Phong Đại Vương",
    tier: "boss",
    level: 14,
    maxHp: 1200,
    atk: 40,
    def: 14,
    spd: 85,
    aggroRange: 420,
    attackRange: 88,
    attackCooldownMs: 2200,
    skillCooldownMs: 6500,
    telegraphMs: 1800,
    skillRadius: 190,
    respawnMs: 15000,
    expReward: 520,
    goldReward: 600,
    dropTable: [
      { itemId: "huyen_thiet", chance: 1.0, min: 2, max: 3 },
      { itemId: "tu_kim_sa", chance: 1.0, min: 1, max: 2 },
      { itemId: "manh_phuong_vu", chance: 0.6, min: 2, max: 3 }
    ],
    weakness: "dai_nao_thien_cung",
    mechanic: "boss_aoe_stun"
  },
  kim_si_dai_bang_vuong: {
    id: "kim_si_dai_bang_vuong",
    name: "Kim Sí Đại Bàng Vương",
    tier: "boss",
    level: 20,
    maxHp: 1800,
    atk: 54,
    def: 16,
    spd: 112,
    aggroRange: 450,
    attackRange: 95,
    attackCooldownMs: 1900,
    skillCooldownMs: 6500,
    telegraphMs: 1800,
    skillRadius: 210,
    respawnMs: 15000,
    expReward: 780,
    goldReward: 850,
    dropTable: [
      { itemId: "phuong_vu", chance: 1.0, min: 1, max: 2 },
      { itemId: "tu_kim_sa", chance: 1.0, min: 2, max: 3 },
      { itemId: "manh_dinh_hai_than_thiet", chance: 0.5, min: 2, max: 3 }
    ],
    weakness: "can_dau_van_phi_kich",
    mechanic: "boss_gale_push"
  },
  dong_hai_long_vuong: {
    id: "dong_hai_long_vuong",
    name: "Đông Hải Long Vương",
    tier: "boss",
    level: 26,
    maxHp: 2600,
    atk: 68,
    def: 20,
    spd: 94,
    aggroRange: 460,
    attackRange: 105,
    attackCooldownMs: 2000,
    skillCooldownMs: 6500,
    telegraphMs: 1800,
    skillRadius: 230,
    respawnMs: 15000,
    expReward: 1200,
    goldReward: 1300,
    dropTable: [
      { itemId: "long_cung_thiet", chance: 1.0, min: 2, max: 3 },
      { itemId: "dinh_hai_than_thiet", chance: 1.0, min: 1, max: 1 }
    ],
    weakness: "that_thap_nhi_bien",
    mechanic: "boss_tsunami"
  }
};

var CHEST_TIERS = {
  common: {
    id: "common",
    name: "Rương Gỗ Linh Khí",
    cooldownMs: 120000,
    goldMin: 80,
    goldMax: 150,
    expReward: 35,
    matMin: 1,
    matMax: 3,
    bonusChance: 0.20,
    bonusItems: ["sach_bang_tien", "sach_hoa_cau_thuat"]
  },
  rare: {
    id: "rare",
    name: "Rương Huyền Thiết",
    cooldownMs: 120000,
    goldMin: 200,
    goldMax: 380,
    expReward: 85,
    matMin: 2,
    matMax: 4,
    bonusChance: 0.25,
    bonusItems: ["sach_loi_quang", "sach_chuong_an", "manh_phuong_vu"]
  },
  epic: {
    id: "epic",
    name: "Rương Tiên Bảo",
    cooldownMs: 120000,
    goldMin: 450,
    goldMax: 800,
    expReward: 180,
    matMin: 2,
    matMax: 4,
    bonusChance: 0.35,
    bonusItems: ["ve_thien_cung", "sach_ho_the_kim_quang", "manh_dinh_hai_than_thiet"]
  }
};

var ZONES = {
  thien_cung: {
    id: "thien_cung",
    name: "Thiên Cung",
    subtitle: "Sảnh chờ trên mây",
    isSafeZone: true,
    minLevel: 1,
    requiredQuest: null,
    bgm: "bgm_thien_cung",
    width: 1600,
    height: 1100,
    spawnPoint: { x: 800, y: 600 },
    respawnPoint: { x: 800, y: 600 },
    npcs: [
      { id: "npc_huong_dan", name: "Thái Bạch Kim Tinh (Hướng Dẫn)", role: "quest", x: 450, y: 290 },
      { id: "npc_lo_ren", name: "Lò Rèn Tiên Giới", role: "forge", x: 800, y: 540 },
      { id: "npc_kho_do", name: "Kho Đồ Thiên Cung", role: "warehouse", x: 360, y: 820 },
      { id: "npc_bang_xep_hang", name: "Phong Thần Bảng (BXH)", role: "leaderboard", x: 1120, y: 290 },
      { id: "npc_to_doi", name: "Đài Tập Kết Tổ Đội", role: "party", x: 800, y: 860 }
    ],
    portals: [
      { id: "portal_main", name: "Cổng Dịch Chuyển Tây Du", targetZone: null, x: 800, y: 135 }
    ],
    hazards: [],
    chests: [],
    spawns: []
  },
  hoa_qua_son: {
    id: "hoa_qua_son",
    name: "Hoa Quả Sơn",
    subtitle: "Đàn Yêu Lang & Linh Thiết",
    isSafeZone: false,
    minLevel: 1,
    requiredQuest: null,
    bgm: "bgm_hoa_qua_son",
    primaryMaterial: "linh_thiet",
    width: 1800,
    height: 1200,
    spawnPoint: { x: 260, y: 600 },
    respawnPoint: { x: 260, y: 600 },
    npcs: [],
    portals: [
      { id: "portal_back_heaven", name: "Về Thiên Cung", targetZone: "thien_cung", x: 150, y: 600 },
      { id: "portal_next_fire", name: "Tới Hỏa Diệm Sơn", targetZone: "hoa_diem_son", x: 1650, y: 600 }
    ],
    hazards: [],
    chests: [
      { id: "chest_hqs_1", tier: "common", name: "Rương Gỗ Linh Khí", x: 330, y: 560 },
      { id: "chest_hqs_2", tier: "common", name: "Rương Gỗ Linh Khí", x: 1090, y: 490 },
      { id: "chest_hqs_3", tier: "common", name: "Rương Gỗ Linh Khí", x: 1320, y: 910 },
      { id: "chest_hqs_4", tier: "common", name: "Rương Gỗ Linh Khí", x: 1390, y: 260 }
    ],
    spawns: [
      { templateId: "yeu_lang", x: 760, y: 460 },
      { templateId: "yeu_lang", x: 840, y: 550 },
      { templateId: "yeu_lang", x: 920, y: 440 },
      { templateId: "yeu_lang", x: 980, y: 620 },
      { templateId: "yeu_lang", x: 1120, y: 520 },
      { templateId: "yeu_lang", x: 1200, y: 680 }
    ]
  },
  hoa_diem_son: {
    id: "hoa_diem_son",
    name: "Hỏa Diệm Sơn",
    subtitle: "Hỏa Diệm Yêu & Dung Nham",
    isSafeZone: false,
    minLevel: 3,
    requiredQuest: "q_hoa_qua_son_1",
    bgm: "bgm_hoa_diem_son",
    primaryMaterial: "hoa_tinh",
    width: 1800,
    height: 1200,
    spawnPoint: { x: 240, y: 600 },
    respawnPoint: { x: 240, y: 600 },
    npcs: [],
    portals: [
      { id: "portal_back_heaven", name: "Về Thiên Cung", targetZone: "thien_cung", x: 140, y: 600 }
    ],
    hazards: [
      { id: "lava_1", type: "lava", x: 780, y: 380, radius: 95, dps: 12 },
      { id: "lava_2", type: "lava", x: 1180, y: 740, radius: 110, dps: 12 }
    ],
    chests: [
      { id: "chest_hds_1", tier: "rare", name: "Rương Huyền Thiết", x: 520, y: 310 },
      { id: "chest_hds_2", tier: "rare", name: "Rương Huyền Thiết", x: 1140, y: 330 },
      { id: "chest_hds_3", tier: "rare", name: "Rương Huyền Thiết", x: 1460, y: 830 }
    ],
    spawns: [
      { templateId: "hoa_diem_yeu", x: 700, y: 580 },
      { templateId: "hoa_diem_yeu", x: 920, y: 460 },
      { templateId: "hoa_diem_yeu", x: 1050, y: 640 },
      { templateId: "hoa_diem_yeu", x: 1320, y: 520 }
    ]
  },
  hac_phong_son: {
    id: "hac_phong_son",
    name: "Hắc Phong Sơn",
    subtitle: "Tinh anh Hắc Hùng Tinh & Huyền Thiết",
    isSafeZone: false,
    minLevel: 8,
    requiredQuest: null,
    bgm: "bgm_hac_phong_son",
    primaryMaterial: "huyen_thiet",
    width: 1800,
    height: 1200,
    spawnPoint: { x: 240, y: 600 },
    respawnPoint: { x: 240, y: 600 },
    npcs: [],
    portals: [
      { id: "portal_back_heaven", name: "Về Thiên Cung", targetZone: "thien_cung", x: 140, y: 600 }
    ],
    hazards: [],
    chests: [
      { id: "chest_hps_1", tier: "rare", name: "Rương Huyền Thiết", x: 540, y: 340 },
      { id: "chest_hps_2", tier: "rare", name: "Rương Huyền Thiết", x: 1020, y: 840 },
      { id: "chest_hps_3", tier: "rare", name: "Rương Huyền Thiết", x: 1480, y: 420 }
    ],
    spawns: [
      { templateId: "hac_hung_tinh", x: 820, y: 500 },
      { templateId: "hac_hung_tinh", x: 1080, y: 680 },
      { templateId: "hac_hung_tinh", x: 1300, y: 460 }
    ]
  },
  luu_sa_ha: {
    id: "luu_sa_ha",
    name: "Lưu Sa Hà",
    subtitle: "Sa Yêu Thủy Quái & Tử Kim Sa",
    isSafeZone: false,
    minLevel: 12,
    requiredQuest: null,
    bgm: "bgm_luu_sa_ha",
    primaryMaterial: "tu_kim_sa",
    width: 1800,
    height: 1200,
    spawnPoint: { x: 240, y: 600 },
    respawnPoint: { x: 240, y: 600 },
    npcs: [],
    portals: [
      { id: "portal_back_heaven", name: "Về Thiên Cung", targetZone: "thien_cung", x: 140, y: 600 }
    ],
    hazards: [],
    chests: [
      { id: "chest_lsh_1", tier: "rare", name: "Rương Huyền Thiết", x: 480, y: 340 },
      { id: "chest_lsh_2", tier: "rare", name: "Rương Huyền Thiết", x: 1120, y: 300 },
      { id: "chest_lsh_3", tier: "rare", name: "Rương Huyền Thiết", x: 1440, y: 820 }
    ],
    spawns: [
      { templateId: "sa_yeu_thuy_quai", x: 760, y: 480 },
      { templateId: "sa_yeu_thuy_quai", x: 990, y: 660 },
      { templateId: "sa_yeu_thuy_quai", x: 1260, y: 520 },
      { templateId: "sa_yeu_thuy_quai", x: 1400, y: 720 }
    ]
  },
  long_cung: {
    id: "long_cung",
    name: "Long Cung",
    subtitle: "Hà Binh Giải Tướng & Long Cung Thiết",
    isSafeZone: false,
    minLevel: 16,
    requiredQuest: null,
    bgm: "bgm_long_cung",
    primaryMaterial: "long_cung_thiet",
    width: 1800,
    height: 1200,
    spawnPoint: { x: 240, y: 600 },
    respawnPoint: { x: 240, y: 600 },
    npcs: [],
    portals: [
      { id: "portal_back_heaven", name: "Về Thiên Cung", targetZone: "thien_cung", x: 140, y: 600 }
    ],
    hazards: [],
    chests: [
      { id: "chest_lc_1", tier: "epic", name: "Rương Tiên Bảo", x: 560, y: 320 },
      { id: "chest_lc_2", tier: "epic", name: "Rương Tiên Bảo", x: 1100, y: 860 },
      { id: "chest_lc_3", tier: "epic", name: "Rương Tiên Bảo", x: 1480, y: 480 }
    ],
    spawns: [
      { templateId: "ha_binh_giai_tuong", x: 800, y: 520 },
      { templateId: "ha_binh_giai_tuong", x: 1080, y: 660 },
      { templateId: "ha_binh_giai_tuong", x: 1340, y: 480 }
    ]
  },
  kim_si_linh: {
    id: "kim_si_linh",
    name: "Kim Sí Lĩnh",
    subtitle: "Tinh anh Kim Sí Đại Bàng & Phượng Vũ",
    isSafeZone: false,
    minLevel: 14,
    requiredQuest: null,
    bgm: "bgm_kim_si_linh",
    primaryMaterial: "phuong_vu",
    width: 1800,
    height: 1200,
    spawnPoint: { x: 240, y: 600 },
    respawnPoint: { x: 240, y: 600 },
    npcs: [],
    portals: [
      { id: "portal_back_heaven", name: "Về Thiên Cung", targetZone: "thien_cung", x: 140, y: 600 }
    ],
    hazards: [],
    chests: [
      { id: "chest_ksl_1", tier: "epic", name: "Rương Tiên Bảo", x: 540, y: 320 },
      { id: "chest_ksl_2", tier: "epic", name: "Rương Tiên Bảo", x: 1120, y: 840 },
      { id: "chest_ksl_3", tier: "epic", name: "Rương Tiên Bảo", x: 1460, y: 440 }
    ],
    spawns: [
      { templateId: "kim_si_dai_bang", x: 800, y: 480 },
      { templateId: "kim_si_dai_bang", x: 1080, y: 640 },
      { templateId: "kim_si_dai_bang", x: 1320, y: 460 }
    ]
  },
  boss_arena: {
    id: "boss_arena",
    name: "Thiên Cung / Boss Arena",
    subtitle: "Đấu trường Boss & Nguyên liệu hiếm",
    isSafeZone: false,
    isBossZone: true,
    minLevel: 10,
    requiredQuest: null,
    bgm: "bgm_boss_arena",
    primaryMaterial: "tu_kim_sa",
    width: 1600,
    height: 1200,
    spawnPoint: { x: 800, y: 980 },
    respawnPoint: { x: 800, y: 980 },
    npcs: [],
    portals: [
      { id: "portal_back_heaven", name: "Về Thiên Cung", targetZone: "thien_cung", x: 800, y: 1080 }
    ],
    hazards: [],
    chests: [
      { id: "chest_ba_1", tier: "epic", name: "Rương Tiên Bảo", x: 260, y: 600 },
      { id: "chest_ba_2", tier: "epic", name: "Rương Tiên Bảo", x: 1340, y: 600 }
    ],
    spawns: [
      { templateId: "hac_phong_dai_vuong", x: 500, y: 420 },
      { templateId: "kim_si_dai_bang_vuong", x: 800, y: 340 },
      { templateId: "dong_hai_long_vuong", x: 1120, y: 420 }
    ]
  }
};

var QUESTS = {
  q_tutorial_thien_cung: {
    id: "q_tutorial_thien_cung",
    name: "Nhập Môn Thiên Cung",
    zoneId: "thien_cung",
    type: "tutorial",
    description: "Gặp Thái Bạch Kim Tinh tại Thiên Cung để làm quen điều khiển cơ bản và mở Con Đường Tu Tiên.",
    objectives: [
      { id: "talk_guide", type: "talk", target: "npc_huong_dan", required: 1, label: "Nói chuyện với NPC Hướng Dẫn" }
    ],
    rewards: { exp: 50, gold: 100, items: { ve_thien_cung: 1 } },
    nextQuest: "q_con_duong_tu_tien"
  },
  q_con_duong_tu_tien: {
    id: "q_con_duong_tu_tien",
    name: "Con Đường Tu Tiên",
    zoneId: "thien_cung",
    type: "choose_path",
    description: "Chọn hướng khởi đầu (Kiếm tu / Pháp tu / Hộ pháp) và một Công pháp đầu tiên. Sau này vẫn có thể học thêm các công pháp khác.",
    objectives: [
      { id: "choose_path", type: "choose_path", target: "any", required: 1, label: "Chọn hướng tu tiên & công pháp khởi đầu" }
    ],
    rewards: { exp: 80, gold: 200, items: {} },
    nextQuest: "q_hoa_qua_son_1"
  },
  q_hoa_qua_son_1: {
    id: "q_hoa_qua_son_1",
    name: "Khảo Nghiệm Hoa Quả Sơn",
    zoneId: "hoa_qua_son",
    type: "hunt",
    description: "Tới Hoa Quả Sơn tiêu diệt 5 Yêu Lang và thu thập 3 Linh Thiết, sau đó nhận Kiếm Sắt và quay về Lò Rèn nâng cấp.",
    objectives: [
      { id: "kill_yeu_lang", type: "kill", target: "yeu_lang", required: 5, label: "Hạ Yêu Lang" },
      { id: "collect_linh_thiet", type: "collect", target: "linh_thiet", required: 3, label: "Thu thập Linh Thiết" }
    ],
    rewards: { exp: 200, gold: 500, weaponId: "kiem_sat", items: { sach_hoa_cau_thuat: 1 } },
    nextQuest: "q_hoa_diem_son_1"
  },
  q_hoa_diem_son_1: {
    id: "q_hoa_diem_son_1",
    name: "Thử Lửa Hỏa Diệm Sơn",
    zoneId: "hoa_diem_son",
    type: "hunt",
    description: "Đánh bại 5 Hỏa Diệm Yêu (tránh vũng lửa và dung nham) để thu thập Hỏa Tinh.",
    objectives: [
      { id: "kill_hoa_diem_yeu", type: "kill", target: "hoa_diem_yeu", required: 5, label: "Hạ Hỏa Diệm Yêu" },
      { id: "collect_hoa_tinh", type: "collect", target: "hoa_tinh", required: 3, label: "Thu thập Hỏa Tinh" }
    ],
    rewards: { exp: 420, gold: 1200, items: { sach_loi_quang: 1 } },
    nextQuest: "q_hac_phong_son_1"
  },
  q_hac_phong_son_1: {
    id: "q_hac_phong_son_1",
    name: "Đoạt Huyền Thiết Hắc Phong",
    zoneId: "hac_phong_son",
    type: "hunt",
    description: "Hạ 3 Hắc Hùng Tinh tinh anh tại Hắc Phong Sơn.",
    objectives: [
      { id: "kill_hac_hung_tinh", type: "kill", target: "hac_hung_tinh", required: 3, label: "Hạ Hắc Hùng Tinh" }
    ],
    rewards: { exp: 800, gold: 2500, items: { huyen_thiet: 3, sach_chuong_an: 1 } },
    nextQuest: "q_luu_sa_ha_1"
  },
  q_luu_sa_ha_1: {
    id: "q_luu_sa_ha_1",
    name: "Đãi Tử Kim Sa",
    zoneId: "luu_sa_ha",
    type: "hunt",
    description: "Đánh bại 4 Sa Yêu Thủy Quái tại Lưu Sa Hà.",
    objectives: [
      { id: "kill_sa_yeu", type: "kill", target: "sa_yeu_thuy_quai", required: 4, label: "Hạ Sa Yêu Thủy Quái" }
    ],
    rewards: { exp: 1300, gold: 4000, items: { tu_kim_sa: 3, sach_ho_the_kim_quang: 1 } },
    nextQuest: "q_long_cung_1"
  },
  q_long_cung_1: {
    id: "q_long_cung_1",
    name: "Thăm Dò Long Cung",
    zoneId: "long_cung",
    type: "hunt",
    description: "Đánh bại 3 Hà Binh Giải Tướng tại Long Cung.",
    objectives: [
      { id: "kill_ha_binh", type: "kill", target: "ha_binh_giai_tuong", required: 3, label: "Hạ Hà Binh Giải Tướng" }
    ],
    rewards: { exp: 2000, gold: 6500, items: { long_cung_thiet: 2, ve_thien_cung: 1 } },
    nextQuest: null
  }
};

var BASIC_CHAIN_UPGRADES = {
  gay_go: { nextWeaponId: "kiem_sat", gold: 200, materials: { linh_thiet: 2 }, successRate: 1.0 },
  kiem_sat: { nextWeaponId: "kiem_thep", gold: 600, materials: { linh_thiet: 5, hoa_tinh: 3 }, successRate: 1.0 },
  kiem_thep: { nextWeaponId: "kiem_lua", gold: 2500, materials: { hoa_tinh: 10, huyen_thiet: 6 }, successRate: 1.0 },
  kiem_lua: { nextWeaponId: "kiem_huyen_thoai", gold: 10000, materials: { tu_kim_sa: 8, long_cung_thiet: 5, dinh_hai_than_thiet: 1 }, successRate: 1.0 }
};

var MYTHIC_CRAFT_RECIPES = {
  nhu_y_kim_co_bong: { gold: 1000, materials: { linh_thiet: 5 } },
  no_lien_chau: { gold: 1000, materials: { linh_thiet: 5 } }
};

var MYTHIC_TIER_UPGRADES = {
  1: { gold: 5000, materials: { linh_thiet: 20, hoa_tinh: 5 }, successRate: 1.0 },
  2: { gold: 20000, materials: { huyen_thiet: 40, hoa_tinh: 15, tu_kim_sa: 3 }, successRate: 0.90 },
  3: { gold: 60000, materials: { tu_kim_sa: 30, long_cung_thiet: 10, phuong_vu: 5 }, successRate: 0.75 },
  4: { gold: 150000, materials: { dinh_hai_than_thiet: 5, long_cung_thiet: 20, phuong_vu: 10 }, successRate: 0.60 }
};

var DAILY_BOSS_LIMIT = 3;
var CC_IMMUNITY_DURATION_MS = 4000;

module.exports = {
  OPCODES: OPCODES,
  STARTER_STATS: STARTER_STATS,
  APPEARANCE_OPTIONS: APPEARANCE_OPTIONS,
  REALMS: REALMS,
  PATHS: PATHS,
  WEAPONS: WEAPONS,
  WEAPON_SKILLS: WEAPON_SKILLS,
  ARMORS: ARMORS,
  GONGFAS: GONGFAS,
  ITEMS: ITEMS,
  ENEMY_TEMPLATES: ENEMY_TEMPLATES,
  CHEST_TIERS: CHEST_TIERS,
  ZONES: ZONES,
  QUESTS: QUESTS,
  BASIC_CHAIN_UPGRADES: BASIC_CHAIN_UPGRADES,
  MYTHIC_CRAFT_RECIPES: MYTHIC_CRAFT_RECIPES,
  MYTHIC_TIER_UPGRADES: MYTHIC_TIER_UPGRADES,
  DAILY_BOSS_LIMIT: DAILY_BOSS_LIMIT,
  CC_IMMUNITY_DURATION_MS: CC_IMMUNITY_DURATION_MS
};
