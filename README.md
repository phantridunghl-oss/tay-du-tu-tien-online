# Tây Du Tu Tiên Online (MVP)

Dự án game tiên hiệp 2D góc nhìn từ trên xuống (top-down) lấy cảm hứng từ Tây Du và truyền thuyết thần khí Á Đông, xây dựng bằng **Godot 4.x** (PC & ưu tiên mở rộng sang Mobile) kết hợp **Nakama + PostgreSQL** làm máy chủ xác thực tài khoản, lưu trữ bền vững xuyên thiết bị và đồng bộ multiplayer thời gian thực.

Tài liệu thiết kế chi tiết: [docs/game-design.md](docs/game-design.md)

---

## 1. Tính năng MVP hiện có
- **Xác thực & Lưu dữ liệu xuyên thiết bị**:
  - Đăng nhập / Đăng ký bằng Email & Mật khẩu qua Nakama (Nakama tự động băm mật khẩu bằng **bcrypt** trong PostgreSQL, tuyệt đối không lưu mật khẩu dạng văn bản thường).
  - Tải đúng nhân vật, cấp độ, cảnh giới (14 bậc / 9999 cấp), ngoại hình 2D, vũ khí đang cầm, túi đồ, kho đồ, công pháp, nhiệm vụ và vị trí an toàn gần nhất khi đổi thiết bị.
  - Hộp thoại xử lý mất kết nối thân thiện & hỗ trợ Chơi thử cục bộ (Offline Demo) khi chưa khởi động Docker.
- **Nhân vật & Khởi đầu**:
  - Tùy biến tên, giới tính, màu tóc, màu trang phục (mặc định áo xanh Tán Tu), khuôn mặt 2D.
  - Chỉ số cân bằng cấp 1 (`HP 100`, `Linh lực 50`, `Công gốc 5`, `Phòng 2`, `Tốc độ 100`) và **Gậy Gỗ** (+5 sát thương).
  - Nhiệm vụ **"Con Đường Tu Tiên"**: chọn 1 trong 3 hướng (`Kiếm tu`, `Pháp tu`, `Hộ pháp`) + 1 Công pháp mở đầu; không bị khóa vĩnh viễn và trang bị tối đa `1 Chủ động + 1 Phòng thủ + 1 Bị động`.
- **Chiến đấu, Vũ khí & Công pháp**:
  - Chuỗi vũ khí 5 cấp: `Gậy Gỗ` → `Kiếm Sắt` (thưởng nhiệm vụ Hoa Quả Sơn) → `Kiếm Thép` → `Kiếm Lửa` (thiêu đốt) → `Kiếm Huyền Thoại` (ánh tím + Huyền Quang Trảm). Đổi vũ khí cập nhật ngay hình ảnh cầm tay trên nhân vật và chỉ số UI.
  - Hoàn thiện **Như Ý Kim Cô Bổng** (2 Pháp Tướng `Tiểu Tướng` / `Đại Tướng`, nội tại `Tề Thiên Chiến Ý` / `Bạo Thể`, 4 kỹ năng) và **Nỏ Liên Châu** (tầm xa, tích `0–8 Linh Tiễn`, nạp 2s, nội tại `Cao Lỗ Truyền Thừa`, 4 kỹ năng). **Tru Tiên Tứ Kiếm** hiển thị ở trạng thái *Sắp ra mắt (Coming Soon)*.
  - 6 Công pháp cơ bản (`Kiếm Khí`, `Hỏa Cầu Thuật`, `Băng Tiễn`, `Lôi Quang`, `Hộ Thể Kim Quang`, `Chưởng Ấn`) + 3 Bị động, có giao diện **Công pháp** xem chỉ số, trang bị & nâng cấp 1–5; được máy chủ kiểm tra năng lượng, hồi chiêu và chống choáng vô tận.
- **Thế giới Multiplayer, Môi trường & Rương Báu**:
  - Sảnh chờ **Thiên Cung** (NPC Hướng Dẫn, Lò Rèn, Kho Đồ, Cổng Dịch Chuyển, Phong Thần Bảng, Tổ Đội) + 7 bản đồ phiêu lưu & Boss (`Hoa Quả Sơn`, `Hỏa Diệm Sơn` có dung nham, `Hắc Phong Sơn`, `Lưu Sa Hà`, `Kim Sí Lĩnh`, `Long Cung`, `Thiên Cung / Boss Arena`).
  - Bản đồ top-down 16:9 độ phân giải cao (`1500×836`) kèm hiệu ứng hạt linh khí đặc trưng theo từng vùng (mây ngọc, tàn lửa dung nham, chướng khí, cát bay, lông kim, bọt biển).
  - **Cơ chế Mở Rương Có Quà** (3 cấp rương tại các khu phiêu lưu; sảnh Thiên Cung không có rương): thưởng Vàng, EXP, nguyên liệu khu vực và tỉ lệ rơi Sách Công Pháp / Mảnh hiếm / `Vé Thiên Cung`, hồi chiêu 120 giây lưu bền vững trên máy chủ PostgreSQL.
  - Hiển thị người chơi khác theo thời gian thực, chat khu vực/tổ đội, Boss có cảnh báo trên mặt đất, phần thưởng cá nhân và giới hạn 3 lượt/ngày (+ `Vé Thiên Cung`).

---

## 2. Cấu trúc thư mục Monorepo

```text
tay-du-tu-tien-online/
├── .env.example                 # Mẫu biến môi trường (KHÔNG commit file .env thật)
├── .github/workflows/ci.yml     # GitHub Actions kiểm tra server, client Godot & bảo mật
├── LICENSE                      # Giấy phép MIT
├── README.md                    # Tài liệu hướng dẫn tiếng Việt
├── docs/
│   └── game-design.md           # Tài liệu thiết kế game & luồng Vertical Slice
├── scripts/
│   ├── validate_godot_project.py # Kiểm tra tính toàn vẹn project Godot 4 / .tscn / .gd
│   └── check_secrets.py         # Kiểm tra bảo mật & .env.example
├── server/
│   ├── docker-compose.yml       # PostgreSQL 16 + Nakama 3.22.0
│   ├── local.yml                # Cấu hình Nakama runtime (không chứa khóa bí mật)
│   ├── package.json             # Scripts build, test và seed tài khoản
│   ├── sql/001_notes.sql        # Ghi chú lược đồ & bảo mật bcrypt/storage
│   ├── modules/index.js         # Bundle Goja JS biên dịch từ server/src/
│   ├── scripts/
│   │   ├── build.js             # Bundler zero-dependency (hỗ trợ --check)
│   │   └── seed_test_accounts.js # Tạo tài khoản thử nghiệm qua API Email Auth
│   ├── src/
│   │   ├── index.js             # InitModule của Nakama
│   │   ├── config/constants.js  # Hằng số OpCodes, Cảnh giới, Vũ khí, Công pháp, Map
│   │   ├── domain/              # Logic thuần: stats, character, combat, progression
│   │   └── nakama/              # Hook auth, storage, RPCs và Authoritative zone_match
│   └── tests/                   # Unit test & Integration test Vertical Slice
└── client/
    ├── project.godot            # Dự án Godot 4.3+ (PC + Mobile viewport & InputMap)
    ├── icon.svg
    ├── tools/generate_assets.py # Script tự sinh icon PNG & nhạc nền WAV gốc
    ├── assets/                  # Icon 2D & 8 bản nhạc nền WAV ngũ cung Á Đông
    ├── scenes/                  # Các scene .tscn (AppRoot, Login, Create, World, HUD, Panels)
    └── scripts/                 # GDScript 4 (autoloads, entities, world, UI)
```

---

## 3. Yêu cầu cài đặt
- **Docker & Docker Compose v2+** (để chạy PostgreSQL 16 + Nakama 3.22.0).
- **Godot Engine 4.3+** (Standard build, hỗ trợ GL Compatibility cho PC & Mobile).
- **Node.js 22+** (để build/kiểm tra module `server/modules/index.js`, chạy test và seed tài khoản).
- **Python 3.12 + Pillow** (nếu cần chạy lại trình sinh asset `client/tools/generate_assets.py` hoặc script validator CI).

---

## 4. Cấu hình môi trường & Chạy Server cục bộ

### Bước 1: Tạo file `.env` từ mẫu
```bash
cp .env.example .env
```
Mở `.env` và đổi toàn bộ giá trị `CHANGE_ME_...` thành mật khẩu / khóa bí mật riêng của bạn (đặc biệt là `POSTGRES_PASSWORD`, `NAKAMA_SERVER_KEY`, `NAKAMA_SESSION_ENCRYPTION_KEY`, `NAKAMA_REFRESH_ENCRYPTION_KEY`, `NAKAMA_HTTP_KEY`, `NAKAMA_CONSOLE_PASSWORD`).
> **Lưu ý bảo mật**: File `.env` đã nằm trong `.gitignore`. Tuyệt đối không đưa `.env` hoặc mật khẩu thật lên GitHub.

### Bước 2: Build module & chạy test máy chủ
```bash
node server/scripts/build.js
node --test server/tests/*.test.js
```

### Bước 3: Khởi động PostgreSQL + Nakama bằng Docker Compose
```bash
docker compose -f server/docker-compose.yml --env-file .env up -d
```
Kiểm tra trạng thái dịch vụ & console:
- Nakama API / WebSocket: `http://127.0.0.1:7350`
- Nakama Admin Console: `http://127.0.0.1:7351` (đăng nhập bằng `NAKAMA_CONSOLE_USERNAME` / `NAKAMA_CONSOLE_PASSWORD` trong `.env`).

---

## 5. Tạo tài khoản thử nghiệm & Chạy Client Godot 4

### Tạo nhanh 2 tài khoản thử nghiệm
Sau khi Docker Nakama đã chạy khỏe mạnh:
```bash
node server/scripts/seed_test_accounts.js
```
Lệnh sẽ đọc `TEST_ACCOUNT_1_EMAIL` / `TEST_ACCOUNT_1_PASSWORD` và `TEST_ACCOUNT_2_*` từ `.env` và đăng ký qua API chuẩn của Nakama (lưu bcrypt hash trong PostgreSQL). Bạn cũng có thể bấm tab **Đăng ký tài khoản** trực tiếp trong game.

### Mở & chạy Client Godot 4 (PC / Mobile)
1. Đặt biến môi trường kết nối (tuỳ chọn) hoặc nhập trực tiếp tại màn hình Đăng nhập của game:
   - Host: `127.0.0.1` | Port: `7350` | Server Key: đúng giá trị `NAKAMA_SERVER_KEY` trong `.env`.
2. Mở **Godot 4.3+**, chọn **Import** → trỏ tới `client/project.godot` → bấm **Run Project (F5)**.
3. *(Nếu chưa chạy Docker)*: Bấm nút **Chơi thử cục bộ** trên màn hình đăng nhập để trải nghiệm toàn bộ giao diện, chiến đấu, Lò rèn và lưu tạm trên máy.

### Hướng dẫn kiểm thử Vertical Slice & Đổi thiết bị
1. **Thiết bị 1 (cửa sổ Game 1)**: Đăng nhập `tanthu1@taydu.local` → Tạo nhân vật áo xanh cầm **Gậy Gỗ** → Vào **Thiên Cung** → Tới gặp **Thái Bạch Kim Tinh** (`E`) chọn hướng **Con Đường Tu Tiên** (ví dụ Kiếm Tu + Kiếm Khí).
2. **Thiết bị 2 (cửa sổ Game 2)**: Đăng nhập `tanthu2@taydu.local` → Tạo nhân vật → Cả hai đi qua **Cổng Dịch Chuyển** sang **Hoa Quả Sơn**.
3. **Multiplayer**: Thấy nhân vật kia di chuyển mượt theo thời gian thực, chat `[Khu vực]`, cùng đánh đàn **Yêu Lang** (`WASD`, Chuột trái/`J`, phím `1-4` hoặc Joystick/nút cảm ứng) → Cả hai nhận **Linh Thiết** cá nhân & kinh nghiệm.
4. **Nhận Kiếm Sắt & Rèn**: Hạ đủ 5 Yêu Lang + 3 Linh Thiết → Mở bảng Nhiệm vụ nhận **Kiếm Sắt** → Quay về **Thiên Cung** tới **Lò Rèn** nâng cấp vũ khí.
5. **Đổi thiết bị**: Tắt cửa sổ Game 1, mở lại trên máy/phiên mới và đăng nhập lại `tanthu1@taydu.local` → Nhân vật tự động tải lại đúng cấp độ, vũ khí cầm trên tay, túi đồ (`Linh Thiết`), công pháp và vị trí an toàn tại **Thiên Cung**.

---

## 6. Nguồn tài nguyên (Asset Credits)
- **Bản đồ Top-Down (10 bản đồ), Sprite Quái & Boss (9 mô hình), Bộ Icon Nguyên liệu/Pháp Tướng/Kỹ năng và Ngoại hình Vũ khí Thần Khí 5 cấp**: Trích xuất trực tiếp, cắt tách nền trong suốt bằng script [extract_user_assets.py](client/tools/extract_user_assets.py) từ bộ tài liệu thiết kế gốc do tác giả dự án cung cấp (`UI Icon 1–5.docx`, `Nhu_Y_Kim_Co_Bong.docx`, `No_Lien_Chau.docx`, `Quai va Boss nang cap kim co.docx`).
- **Biểu tượng cơ bản, nhân vật 2D hình khối & 8 bản nhạc nền ngũ cung WAV (`client/assets/audio/*.wav`)**: Sinh tự động 100% bằng script mã nguồn mở [generate_assets.py](client/tools/generate_assets.py) (giấy phép **MIT / CC0**), không sử dụng tài nguyên bản quyền của bên thứ ba.

---

## 7. Triển khai cơ bản lên VPS (Production)
1. Chuẩn bị máy chủ Linux có Docker + Docker Compose và tên miền trỏ IP (ví dụ `api.taydututien.example`).
2. Sao chép mã nguồn lên VPS, tạo `.env` từ `.env.example` với khóa ngẫu nhiên mạnh (`openssl rand -hex 32`) và `CLIENT_NAKAMA_USE_SSL=true`.
3. Chạy `docker compose -f server/docker-compose.yml --env-file .env up -d`.
4. Đặt **Nginx / Caddy** làm Reverse Proxy bật **HTTPS / WSS (TLS)** trỏ về cổng `7350` (và khóa cổng `7351` / `5432` chỉ cho phép IP quản trị hoặc SSH tunnel).
5. Thiết lập cron sao lưu định kỳ volume PostgreSQL (`pg_dump`).
6. Trong Godot 4:
   - **PC**: Export preset Windows / Linux / macOS.
   - **Mobile**: Cài Android Export Templates trong Godot 4, dùng preset Android (GL Compatibility) — HUD đã tích hợp sẵn **Virtual Joystick** và cụm nút kỹ năng cảm ứng.

---

## 8. Danh sách tính năng chưa thuộc MVP (Lộ trình hậu MVP)
- **Tru Tiên Tứ Kiếm** đầy đủ (4 chương nhiệm vụ Huyết Nguyệt Cổ Mộ, Thanh Diệp Cốc, Thủy Nguyệt Động, Ảnh Phong Tuyệt Địa và phó bản Tru Tiên Kiếm Trận 4 người; hiện đang hiển thị là *Sắp ra mắt*).
- **Chợ giao dịch / Đấu giá** giữa người chơi và hệ thống tiền nạp.
- **Bang hội (Tông môn)**, công thành chiến và PvP đấu trường liên server.
- **Tối ưu Asset Sprite Sheet & Hiệu ứng âm thanh (SFX) chiêu thức** chuyên sâu, animation khung xương 2D và đóng gói phát hành lên Google Play / App Store.
- **Bảng cân bằng full 9999 cấp** với phó bản Tiên Giới (từ Chân Tiên cấp 2801 tới Đạo Tổ 9999).
