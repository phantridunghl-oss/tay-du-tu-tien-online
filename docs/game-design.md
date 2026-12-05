# Tài Liệu Thiết Kế Game — Tây Du Tu Tiên Online (MVP)

## 1. Tầm nhìn & Phong cách
- **Tên dự án**: Tây Du Tu Tiên Online (tên tạm)
- **Thể loại**: Nhập vai hành động tiên hiệp 2D góc nhìn từ trên xuống (Top-down Action MORPG)
- **Phong cách hình ảnh**: Fantasy Á Đông kết hợp huyền ảo Tây Du, đồ họa vector/hình khối 2D sắc nét, tương phản cao để dễ đọc vị trí quái, dấu hiệu kỹ năng và nhân vật từ xa.
- **Nền tảng mục tiêu**: Chạy mượt trên PC (chuột + bàn phím WASD/mũi tên) và ưu tiên mở rộng sang Mobile (Virtual Joystick + cụm nút kỹ năng hình quạt thuận tay cái, viewport tự thích ứng).

---

## 2. Kiến trúc hệ thống & Bảo mật
```
[Godot 4.x Client (PC / Mobile)]
       │
       ├── HTTPS / REST (Bearer JWT & Basic Server Key)
       │     ├─ Đăng nhập / Đăng ký Email (Nakama Email Auth + bcrypt)
       │     └─ RPC: tải/tạo nhân vật, nhiệm vụ, lò rèn, công pháp, tổ đội, BXH
       │
       └── WebSocket (Authoritative Match: "zone_match", 10 ticks/s)
             ├─ Đồng bộ di chuyển nhiều người chơi trong cùng khu vực
             ├─ Xác thực đánh thường, né tránh, kỹ năng vũ khí & 6 công pháp
             ├─ AI Quái / Boss + cảnh báo trên mặt đất + rớt đồ cá nhân
             └─ Chat khu vực & chat tổ đội thời gian thực
       │
       ▼
[Nakama 3.x Server + Goja JS Runtime] ◄──► [PostgreSQL 16]
```

### Nguyên tắc bảo mật & bền vững dữ liệu
1. **Xử lý mật khẩu an toàn**: Người dùng đăng ký/đăng nhập bằng email & mật khẩu qua API xác thực chuẩn của Nakama. Hook `beforeAuthenticateEmail` kiểm tra định dạng email và yêu cầu mật khẩu tối thiểu 8 ký tự (có chữ và số), tuyệt đối không ghi log mật khẩu. Nakama tự động băm mật khẩu bằng **bcrypt** trước khi lưu vào bảng `users` trong PostgreSQL.
2. **Authoritative Storage (`permissionWrite: 0`)**: Hồ sơ nhân vật (`characters/profile`), kho đồ (`characters/warehouse`) và tổ đội được máy chủ ghi trực tiếp vào PostgreSQL thông qua Nakama Storage Engine, không cho phép client tự ghi đè.
3. **Đổi thiết bị giữ nguyên tiến trình**: Mọi hành động quan trọng (lên cấp, nhặt `Linh Thiết`, hoàn thành nhiệm vụ, đổi vũ khí/công pháp, rèn trang bị, di chuyển về khu vực an toàn) đều lưu tức thì lên máy chủ. Khi đăng nhập ở thiết bị khác, client gọi RPC `character_get` và nhận lại đúng nhân vật, cấp độ, trang bị, túi đồ, công pháp, nhiệm vụ và điểm an toàn gần nhất (`lastSafeZone`).

---

## 3. Nhân vật, Tùy biến & Cảnh giới Tu Tiên

### 3.1. Tạo nhân vật & Chỉ số khởi đầu
- Người chơi tự do nhập **Tên nhân vật**, chọn **Giới tính/kiểu tóc** (Nam / Nữ), **Màu tóc** (6 màu), **Màu trang phục** (mặc định áo xanh ngọc Tán Tu + 6 màu), và **Khuôn mặt 2D** (4 biểu cảm).
- Nhân vật mới là **Tán tu tập sự** mặc trang phục xanh, xuất phát ở **Cấp 1** tại **Thiên Cung** với chỉ số gốc cân bằng:
  - **HP**: `100`
  - **Linh lực (MP)**: `50`
  - **Công (ATK)**: `5`
  - **Phòng (DEF)**: `2`
  - **Tốc độ (SPD)**: `100`
  - **Chí mạng**: `5%` (sát thương chí mạng `150%`)
  - **Vũ khí mặc định**: **Gậy Gỗ** (Cấp 1, +5 sát thương, miễn phí, dùng được cho mọi hướng).

### 3.2. Hệ thống 14 Đại Cảnh Giới (Cấp 1 → 9999)
| STT | Cảnh giới | Cấp độ | Giới | Phân bậc hiển thị |
|---:|---|---:|---|---|
| 1 | Luyện Khí | 1 – 13 | Hạ | Tầng 1 → Tầng 13 |
| 2 | Trúc Cơ | 14 – 50 | Hạ | Sơ kỳ / Trung kỳ / Hậu kỳ / Đại viên mãn |
| 3 | Kết Đan | 51 – 120 | Hạ | Sơ kỳ → Đại viên mãn |
| 4 | Nguyên Anh | 121 – 250 | Hạ | Sơ kỳ → Đại viên mãn |
| 5 | Hóa Thần | 251 – 450 | Hạ | Sơ kỳ → Đại viên mãn |
| 6 | Luyện Hư | 451 – 750 | Hạ | Sơ kỳ → Đại viên mãn |
| 7 | Hợp Thể | 751 – 1200 | Hạ | Sơ kỳ → Đại viên mãn |
| 8 | Đại Thừa | 1201 – 1900 | Hạ | Sơ kỳ → Đại viên mãn |
| 9 | Độ Kiếp | 1901 – 2800 | Hạ | Sơ kỳ → Đại viên mãn |
| 10 | Chân Tiên | 2801 – 4000 | Tiên | Sơ kỳ → Đỉnh phong |
| 11 | Kim Tiên | 4001 – 5400 | Tiên | Sơ kỳ → Đỉnh phong |
| 12 | Thái Ất Ngọc Tiên | 5401 – 7000 | Tiên | Sơ kỳ → Đỉnh phong |
| 13 | Đại La Kim Tiên | 7001 – 8500 | Tiên | Sơ kỳ → Đỉnh phong |
| 14 | Đạo Tổ | 8501 – 9999 | Tiên | Sơ kỳ → Đỉnh phong |

Công thức chỉ số nhân vật theo cấp `L` (chỉ số gốc cấp 1 cộng thêm tăng trưởng theo cấp và hệ số cảnh giới `1.25^(tier-1)` ở giai đoạn đầu để giữ nhịp chơi mượt trên MVP, đồng thời tính đầy đủ mốc 14 cảnh giới).

### 3.3. Nhiệm vụ "Con Đường Tu Tiên" (3 Hướng Khởi Đầu)
Sau khi hoàn tất hướng dẫn tại **Thiên Cung**, nhân vật nhận nhiệm vụ **Con Đường Tu Tiên** và chọn 1 trong 3 hướng khởi đầu (nhưng **không bị khóa vĩnh viễn**, có thể học các công pháp khác sau này):
1. **Kiếm tu**: sát thương tầm trung, linh hoạt cơ động (+5% Chí mạng, gợi ý Công pháp khởi đầu `Kiếm Khí`, Bị động `Kiếm Tâm Quyết`).
2. **Pháp tu**: sát thương phép thuật diện rộng, tiêu hao linh lực (+20% Linh lực tối đa, gợi ý `Hỏa Cầu Thuật`, Bị động `Linh Hải Quyết`).
3. **Hộ pháp**: phòng thủ vững chắc, tạo khiên và bảo vệ tổ đội (+20% HP & Phòng thủ, gợi ý `Hộ Thể Kim Quang`, Bị động `Kim Thân Quyết`).

Giới hạn ô trang bị Công pháp đồng thời: **tối đa 1 Chủ động + 1 Phòng thủ + 1 Bị động**.

---

## 4. Hệ thống Vũ khí & Trang bị

### 4.1. Chuỗi Vũ khí Cơ bản (5 Cấp)
| Cấp | Tên vũ khí | Sát thương | Cách nhận / Nâng cấp | Hiệu ứng đặc trưng |
|---:|---|---:|---|---|
| 1 | **Gậy Gỗ** | 5 | Nhận miễn phí khi tạo nhân vật | Vũ khí trung tính, phù hợp mọi hướng |
| 2 | **Kiếm Sắt** | 12 | Thưởng hoàn thành chuỗi nhiệm vụ **Hoa Quả Sơn** | Đòn chém sắc bén ổn định |
| 3 | **Kiếm Thép** | 25 | Rèn từ Kiếm Sắt + `10 Linh Thiết` + `5 Hỏa Tinh` | Tăng 5% chí mạng |
| 4 | **Kiếm Lửa** | 45 | Rèn từ Kiếm Thép + `15 Hỏa Tinh` + `10 Huyền Thiết` | Gây hiệu ứng **thiêu đốt nhẹ** (DOT 3s) |
| 5 | **Kiếm Huyền Thoại** | 80 | Rèn từ Kiếm Lửa + `15 Tử Kim Sa` + `10 Long Cung Thiết` + `2 Định Hải Thần Thiết` | Ánh tím huyền ảo + kỹ năng đặc biệt **Huyền Quang Trảm** |

*Khi đổi vũ khí, sprite nhân vật 2D phải cập nhật ngay vũ khí cầm trên tay và bảng chỉ số/kỹ năng cập nhật tức thì.*

### 4.2. Vũ khí Thần khí MVP
1. **Như Ý Kim Cô Bổng** (Hoàn thiện ở MVP):
   - **Hai Pháp Tướng** (chuyển đổi qua `Thu Phóng Tự Như`, hồi 3s):
     - **Tiểu Tướng**: tốc chạy +20%, đánh nhanh cơ động, né vũng lửa `Hỏa Diệm Yêu`.
     - **Đại Tướng**: tầm quét rộng (+65% bán kính), sát thương cao (+35%), đòn sau khi biến tăng 30% sát thương, chuyên dọn đàn Yêu Lang và phản công `Kim Sí Đại Bàng`.
   - **Nội tại `Tề Thiên Chiến Ý`**: đánh trúng tích Chiến Ý; đủ 100 kích hoạt **Bạo Thể** trong 6s (+tốc đánh, giảm hồi chiêu).
   - **4 Kỹ năng**:
     - `Định Hải Thần Châm` (14s, 18 MP): cắm trụ gây rung chấn diện rộng & choáng 1.5s–2s (khắc chế Hắc Hùng Tinh).
     - `Cân Đẩu Vân Phi Kích` (12s, 15 MP): lao lên không trung đập xuống (Đại Tướng nổ gấp đôi), khắc chế Sa Yêu Thủy Quái ẩn cát và đuổi theo Kim Sí Đại Bàng Vương.
     - `Thất Thập Nhị Biến` (35s, 25 MP): triệu hồi 3–4 phân thân tấn công vòng sau lưng trong 8s (khắc chế Hà Binh Giải Tướng chắn phía trước).
     - `Đại Náo Thiên Cung` (90s, 35 MP): đập 3–5 nhịp liên tiếp, **miễn nhiễm khống chế** khi thi triển (khắc chế choáng pha 2 của Hắc Phong Đại Vương).
   - **Giáp đồng bộ `Tề Thiên Hoàng Kim Bộ`** (4 món: Mũ `Phượng Sí Tử Kim Quán`, Áo `Tỏa Tử Hoàng Kim Giáp`, Hộ tay `Kim Tinh Hộ Uyển`, Giày `Bộ Vân Lý` — mở hiệu ứng bộ 2 món ở cấp 2 và 4 món ở cấp 4).
   - **Nâng cấp 5 cấp × 5 sao**: `Phàm Thiết` (100 ATK) → `Huyền Thiết` (180) → `Tử Kim` (300) → `Thần Thiết` (480) → `Như Ý Kim Cô` (750). Thất bại không tụt cấp, giữ 50% nguyên liệu và tích **Phúc Duyên** (đủ 100 điểm bảo đảm 100% thành công).
2. **Nỏ Liên Châu** (Hoàn thiện ở MVP):
   - Vũ khí tầm xa với cơ chế tài nguyên **0–8 Linh Tiễn**: mỗi đòn đánh thường `Liên Châu Tật Xạ` (3 tiễn × 60% ATK) hồi 1 Linh Tiễn; hết tiễn nạp lại 2 giây.
   - **Nội tại `Cao Lỗ Truyền Thừa`**: khi đủ 8 Linh Tiễn, đòn kế tiếp bắn thêm 1 tiễn ngọc và hồi mana.
   - **4 Kỹ năng**: `Tam Tinh Phân Ảnh` (6s, 3 Linh Tiễn — quạt 3 tia xuyên giáp), `Thiên Cơ Khóa Mục` (12s — đánh dấu chậm 30% & chắc chắn chí mạng đòn kế), `Địa Võng Tiễn` (15s, 2 Linh Tiễn — vùng lưới giữ chân & DOT 4s), `Vạn Tiễn Quy Tông` (40s, tiêu hao toàn bộ Linh Tiễn — mưa tiễn 5 nhịp, +10% sát thương mỗi viên).
   - Nâng cấp 5 cấp ngoại hình & sức mạnh: `Mộc Nỏ` → `Thanh Ngọc` → `Bích Ngọc` → `Linh Ngọc` → `Thần Nỏ Cao Lỗ`.
3. **Tru Tiên Tứ Kiếm** (`Tru Tiên`, `Lục Tiên`, `Hãm Tiên`, `Tuyệt Tiên`):
   - Hiển thị trong giao diện Vũ khí & Lò Rèn dưới trạng thái **Nội dung sắp có (Coming Soon)** cho bản cập nhật hậu MVP.

---

## 5. Hệ thống Công pháp (6 Cơ bản + 3 Bị động)
Người chơi chọn **1 Công pháp** khi hoàn tất hướng dẫn; **5 Công pháp còn lại** mở qua nhiệm vụ, boss hoặc sách kỹ năng rơi ra. Mỗi công pháp có **Cấp 1–5**, được máy chủ xác thực toàn bộ sát thương, tiêu hao linh lực, hồi chiêu và hiệu ứng khống chế.

| # | Tên Công pháp | Loại ô | Tác dụng & Hiệu ứng 2D | Cấp 1 (cân bằng thấp) | Cấp 5 (tối đa) |
|---|---|---|---|---|---|
| 1 | **Kiếm Khí** | Chủ động | Phóng luồng kiếm khí chém thẳng tầm trung | 1.25× ATK, 8 MP, CD 3.0s | 1.85× ATK, 12 MP, CD 2.2s |
| 2 | **Hỏa Cầu Thuật** | Chủ động | Bắn cầu lửa phát nổ diện rộng (cam-đỏ) | 1.15× ATK (r 75), 14 MP, CD 5.0s | 1.75× ATK (r 110), 20 MP, CD 3.8s |
| 3 | **Băng Tiễn** | Chủ động | Bắn mũi tên băng xuyên mục tiêu, xác suất làm chậm/đóng băng | 1.10× ATK, chậm 20% 1.5s (35% tỉ lệ), 12 MP, CD 5.5s | 1.65× ATK, chậm 35% 2.2s / băng 0.8s (55%), 18 MP, CD 4.2s |
| 4 | **Lôi Quang** | Chủ động | Sét đánh thẳng xuống vùng mục tiêu, gây choáng ngắn | 1.20× ATK, choáng 0.6s (40% tỉ lệ), 15 MP, CD 7.0s | 1.80× ATK, choáng 1.1s (65%), 22 MP, CD 5.4s |
| 5 | **Hộ Thể Kim Quang** | Phòng thủ | Tạo vòng khiên lục bảo hấp thụ sát thương trong thời gian ngắn | Khiên 20% MaxHP (4s), 14 MP, CD 10.0s | Khiên 40% MaxHP (6s), 20 MP, CD 7.5s |
| 6 | **Chưởng Ấn** | Chủ động | Sóng chưởng tím đẩy lùi mục tiêu và tạo khoảng cách | 1.15× ATK, đẩy lùi 90px, 12 MP, CD 6.0s | 1.70× ATK, đẩy lùi 150px, 18 MP, CD 4.5s |

*Chống lạm dụng khống chế*: Sau khi hết hiệu ứng choáng/đóng băng, mục tiêu (đặc biệt quái/Boss) nhận trạng thái **Kháng khống chế 4 giây** do máy chủ áp đặt để không bao giờ bị khóa cứng vô tận ở cấp thấp.

---

## 6. Thế giới, Khu vực & Boss
- **Thiên Cung (Sảnh chờ an toàn trên mây)**: Nền đá hình học trên biển mây ngọc–vàng (không đặt rương báu). Gồm 6 điểm tương tác:
  1. **NPC Hướng Dẫn (Thái Bạch Kim Tinh)**: Nhiệm vụ tân thủ & chọn *Con Đường Tu Tiên*.
  2. **Lò Rèn (Thái Thượng Lão Quân)**: Rèn vũ khí, nâng sao/cấp (Phúc Duyên), đổi 10 mảnh hiếm → 1 nguyên liệu.
  3. **Kho Đồ Thiên Cung**: Cất/rút vật phẩm an toàn giữa các thiết bị.
  4. **Cổng Dịch Chuyển**: Mở danh sách 6 khu vực & Boss Arena.
  5. **Bảng Xếp Hạng (Phong Thần Bảng)**: Top cấp độ, lực chiến & số lần hạ Boss.
  6. **Khu Chọn Tổ Đội**: Tạo/tham gia/rời tổ đội tối đa 4 người.
- **6 Khu vực phiêu lưu**:
  1. **Hoa Quả Sơn** (Mở từ Lv 1): Bãi cỏ xanh ngọc, **Yêu Lang** đi bầy, rơi **Linh Thiết**, nhiệm vụ tân thủ thưởng **Kiếm Sắt**.
  2. **Hỏa Diệm Sơn** (Lv 5 + xong Q Hoa Quả Sơn): Đất tro núi lửa, **dòng dung nham** gây sát thương theo giây nếu giẫm phải, **Hỏa Diệm Yêu** chết để lại vũng lửa 4s, rơi **Hỏa Tinh**.
  3. **Hắc Phong Sơn** (Lv 8): Rừng đá tối phủ sương, tinh anh **Hắc Hùng Tinh** đòn chậm nhưng mạnh, rơi **Huyền Thiết**.
  4. **Lưu Sa Hà** (Lv 12): Bờ cát vàng & sông ngọc, **Sa Yêu Thủy Quái** ẩn dưới cát trồi lên đánh lén, rơi **Tử Kim Sa**.
  5. **Kim Sí Lĩnh** (Lv 14): Vách núi ánh kim, tinh anh **Kim Sí Đại Bàng**, rơi **Phượng Vũ**.
  6. **Long Cung** (Lv 16): Đáy biển ngọc lam & san hô, tinh anh **Hà Binh Giải Tướng** mai cua giảm 50% sát thương chính diện, rơi **Long Cung Thiết**.
  7. **Thiên Cung / Boss Arena** (Lv 10+): 3 Boss khu vực (`Hắc Phong Đại Vương`, `Kim Sí Đại Bàng Vương`, `Đông Hải Long Vương`), mỗi Boss có:
     - **Cảnh báo kỹ năng trên mặt đất (Telegraph 1.8s)** hiển thị vòng tròn/hình quạt đỏ rõ ràng trước khi gây sát thương.
     - **Phần thưởng cá nhân** cho mọi người chơi tham gia đánh Boss (hệ thống không tranh cướp loot).
     - **Thời gian hồi sinh** (15 giây ở MVP test, cấu hình được) và **giới hạn chống farm quá mức**: tối đa **3 lượt nhận thưởng Boss mỗi ngày**, vượt mức cần tiêu hao **Vé Thiên Cung**.
- **Hiệu ứng môi trường & Cơ chế Rương Báu**:
  - Mỗi bản đồ có **hiệu ứng hạt linh khí đặc trưng** (mây ngọc Thiên Cung, phấn hoa Hoa Quả Sơn, tàn lửa Hỏa Diệm Sơn, chướng khí Hắc Phong Sơn, cát vàng Lưu Sa Hà, lông kim Kim Sí Lĩnh, bọt nước Long Cung) trên nền bản đồ 16:9 sắc nét (`1500×836`).
  - **Rương Báu 3 cấp** (`Rương Gỗ Linh Khí`, `Rương Huyền Thiết`, `Rương Tiên Bảo`) xuất hiện tại các khu mạo hiểm (**Thiên Cung sảnh chờ an toàn không đặt rương**). Mở rương qua máy chủ (`OPEN_CHEST` / `chest_open`) thưởng Vàng, EXP, nguyên liệu đặc trưng khu vực và tỉ lệ rơi sách Công pháp / Mảnh hiếm / `Vé Thiên Cung`, kèm **hồi chiêu cá nhân 120 giây** lưu trên PostgreSQL (đổi thiết bị vẫn giữ đúng bộ đếm hồi chiêu).

---

## 7. Giao thức Mạng & OpCodes (Authoritative Match)
| OpCode | Chiều | Tên | Dữ liệu chính |
|---:|---|---|---|
| `1` | C → S | `MOVE` | `{ x, y, vx, vy, dirX, dirY }` |
| `2` | C → S | `BASIC_ATTACK` | `{ dirX, dirY }` |
| `3` | C → S | `DODGE` | `{ dirX, dirY }` |
| `4` | C → S | `USE_SKILL` | `{ skillId, targetX, targetY }` |
| `5` | C → S | `SWITCH_STANCE` | `{}` (Đổi Tiểu Tướng / Đại Tướng) |
| `6` | C → S | `USE_GONGFA` | `{ gongfaId, targetX, targetY }` |
| `7` | C → S | `ZONE_CHAT` | `{ channel: "zone" \| "party", text }` |
| `8` | C → S | `PICKUP_LOOT` | `{ dropId }` |
| `9` | C → S | `INTERACT` | `{ targetId }` |
| `10` | C → S | `OPEN_CHEST` | `{ chestId }` |
| `100` | S → C | `SNAPSHOT` | Trạng thái toàn bộ players, enemies, chests, hazards, projectiles, cooldowns |
| `101` | S → C | `PLAYER_EVENT` | Hiệu ứng tung chiêu, mở rương, khiên, đổi vũ khí/Pháp tướng |
| `102` | S → C | `ENEMY_EVENT` | Quái tấn công, chết, hồi sinh, vũng lửa |
| `103` | S → C | `BOSS_TELEGRAPH` | `{ bossId, skillId, x, y, radius, durationMs, shape }` |
| `104` | S → C | `LOOT_DROP` | Phần thưởng cá nhân đã lưu máy chủ (`exp`, `gold`, `items`) |
| `105` | S → C | `CHAT_BROADCAST` | `{ channel, senderName, senderId, text, timestamp }` |
| `106` | S → C | `QUEST_PROGRESS` | Cập nhật tiến độ nhiệm vụ & thông báo lên cấp |
| `107` | S → C | `ERROR_NOTICE` | Cảnh báo hồi chiêu, thiếu linh lực, hết lượt Boss |
| `108` | S → C | `CHEST_REWARD` | `{ chestId, chestName, tier, gold, exp, items, readyAt, profile, stats }` |

---

## 8. Phạm vi Vertical Slice (Ưu tiên hoàn thiện trước)
Luồng kiểm chứng end-to-end bắt buộc chạy thông suốt cả phía server test lẫn client:
1. Đăng ký / Đăng nhập an toàn (email + mật khẩu).
2. Tạo nhân vật tùy biến ngoại hình → xuất hiện tại **Thiên Cung** với chỉ số cấp 1 & **Gậy Gỗ**.
3. Tương tác NPC Hướng Dẫn → hoàn thành hướng dẫn & chọn hướng **Con Đường Tu Tiên** + 1 **Công pháp** khởi đầu.
4. Dịch chuyển sang **Hoa Quả Sơn** (hiển thị nhiều người chơi cùng khu vực, đồng bộ di chuyển, chat khu vực).
5. Đánh **Yêu Lang** (đánh thường + Công pháp) → nhận **Linh Thiết** cá nhân & hoàn thành nhiệm vụ nhận **Kiếm Sắt**.
6. Quay về **Thiên Cung** → mở **Lò Rèn** nâng cấp vũ khí.
7. Đăng nhập lại ở phiên mới (mô phỏng đổi thiết bị) → tải đúng nhân vật, cấp độ, vũ khí trên tay, túi đồ, nhiệm vụ và vị trí an toàn gần nhất.
