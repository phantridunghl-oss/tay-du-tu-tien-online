#!/usr/bin/env python3
"""
Trình sinh tài nguyên placeholder 100% nguyên bản (CC0/MIT) cho Tây Du Tu Tiên Online.
- Sinh toàn bộ icon PNG 64x64 hình khối 2D sắc nét vào `client/assets/icons/`.
- Sinh 7 đoạn nhạc nền WAV ngũ cung Á Đông vào `client/assets/audio/`.
Không sử dụng hay sao chép bất kỳ hình ảnh/âm thanh bản quyền nào từ bên ngoài.
"""

import math
import os
import struct
import wave
from PIL import Image, ImageDraw

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ICON_DIR = os.path.join(BASE_DIR, "assets", "icons")
AUDIO_DIR = os.path.join(BASE_DIR, "assets", "audio")


def new_icon(bg=(24, 29, 43, 255), border=(85, 102, 130, 255)):
    img = Image.new("RGBA", (64, 64), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([2, 2, 61, 61], radius=12, fill=bg, outline=border, width=2)
    return img, d


def save_icon(img, name):
    os.makedirs(ICON_DIR, exist_ok=True)
    img.save(os.path.join(ICON_DIR, name), "PNG")


def generate_icons():
    # --- 6 Công pháp cơ bản ---
    # 1. Kiếm khí (chém cong xanh lam)
    img, d = new_icon((18, 28, 42, 255), (72, 198, 239, 255))
    d.pieslice([10, 12, 58, 56], start=195, end=330, fill=(72, 210, 248, 255))
    d.pieslice([18, 20, 56, 54], start=195, end=330, fill=(18, 28, 42, 255))
    d.line([12, 42, 30, 38], fill=(130, 235, 255, 255), width=3)
    d.line([14, 48, 26, 46], fill=(130, 235, 255, 255), width=2)
    save_icon(img, "gongfa_kiem_khi.png")

    # 2. Hỏa cầu thuật (cầu lửa cam-vàng)
    img, d = new_icon((36, 20, 18, 255), (240, 118, 46, 255))
    d.polygon([(12, 32), (34, 18), (34, 46)], fill=(195, 74, 24, 255))
    d.ellipse([24, 16, 54, 46], fill=(242, 126, 36, 255))
    d.ellipse([32, 24, 46, 38], fill=(252, 208, 70, 255))
    save_icon(img, "gongfa_hoa_cau_thuat.png")

    # 3. Băng tiễn (mũi tên băng xuyên)
    img, d = new_icon((18, 30, 44, 255), (120, 205, 250, 255))
    d.polygon([(10, 25), (18, 32), (10, 39)], fill=(118, 200, 248, 255))
    d.line([16, 32, 42, 32], fill=(160, 226, 255, 255), width=4)
    d.polygon([(38, 20), (54, 32), (38, 44)], fill=(215, 244, 255, 255), outline=(85, 175, 230, 255))
    save_icon(img, "gongfa_bang_tien.png")

    # 4. Lôi quang (tia sét vàng)
    img, d = new_icon((32, 28, 18, 255), (242, 198, 56, 255))
    d.polygon([(35, 10), (20, 34), (31, 34), (25, 54), (45, 28), (34, 28)], fill=(250, 210, 62, 255), outline=(196, 146, 20, 255))
    save_icon(img, "gongfa_loi_quang.png")

    # 5. Hộ thể kim quang (vòng khiên lục bảo)
    img, d = new_icon((16, 34, 28, 255), (76, 196, 134, 255))
    d.ellipse([12, 12, 52, 52], outline=(82, 205, 142, 255), width=4)
    d.ellipse([20, 20, 44, 44], outline=(112, 224, 165, 255), width=2)
    d.ellipse([28, 28, 36, 36], fill=(92, 215, 152, 255))
    save_icon(img, "gongfa_ho_the_kim_quang.png")

    # 6. Chưởng ấn (sóng ấn tím)
    img, d = new_icon((30, 20, 42, 255), (168, 108, 255, 255))
    d.ellipse([13, 13, 51, 51], outline=(168, 108, 255, 255), width=3)
    for angle in range(0, 360, 45):
        rad = math.radians(angle)
        x1 = 32 + int(math.cos(rad) * 11)
        y1 = 32 + int(math.sin(rad) * 11)
        x2 = 32 + int(math.cos(rad) * 18)
        y2 = 32 + int(math.sin(rad) * 18)
        d.line([x1, y1, x2, y2], fill=(182, 128, 255, 255), width=2)
    d.ellipse([23, 23, 41, 41], fill=(168, 108, 255, 255))
    save_icon(img, "gongfa_chuong_an.png")

    # --- Chuỗi vũ khí cơ bản + Thần khí + Tru Tiên (locked) ---
    # Gậy Gỗ
    img, d = new_icon((34, 28, 22, 255), (150, 105, 62, 255))
    d.rounded_rectangle([12, 27, 52, 37], radius=4, fill=(138, 86, 40, 255))
    d.rounded_rectangle([10, 25, 18, 39], radius=2, fill=(112, 66, 28, 255))
    save_icon(img, "wpn_gay_go.png")

    # Kiếm Sắt, Thép, Lửa, Huyền Thoại
    swords = [
        ("wpn_kiem_sat.png", (165, 178, 192, 255), (120, 130, 145, 255), (110, 72, 38, 255)),
        ("wpn_kiem_thep.png", (212, 224, 236, 255), (225, 180, 58, 255), (96, 62, 34, 255)),
        ("wpn_kiem_lua.png", (250, 145, 42, 255), (168, 62, 28, 255), (72, 42, 32, 255)),
        ("wpn_kiem_huyen_thoai.png", (168, 120, 255, 255), (236, 192, 62, 255), (62, 42, 92, 255)),
    ]
    for fname, blade, guard, hilt in swords:
        img, d = new_icon()
        d.rounded_rectangle([9, 28, 20, 36], radius=2, fill=hilt)
        d.rounded_rectangle([19, 21, 24, 43], radius=2, fill=guard)
        d.polygon([(24, 25), (48, 25), (56, 32), (48, 39), (24, 39)], fill=blade)
        d.line([26, 32, 49, 32], fill=(255, 255, 255, 180), width=2)
        save_icon(img, fname)

    # Như Ý Kim Cô Bổng
    img, d = new_icon((38, 22, 20, 255), (242, 196, 68, 255))
    d.rounded_rectangle([12, 27, 52, 37], radius=3, fill=(195, 42, 34, 255))
    d.rect = [10, 24, 18, 40]
    d.rounded_rectangle([10, 24, 19, 40], radius=2, fill=(246, 202, 72, 255))
    d.rounded_rectangle([45, 24, 54, 40], radius=2, fill=(246, 202, 72, 255))
    d.line([26, 28, 26, 36], fill=(246, 202, 72, 255), width=2)
    d.line([38, 28, 38, 36], fill=(246, 202, 72, 255), width=2)
    save_icon(img, "wpn_kim_co_bong.png")

    # Nỏ Liên Châu
    img, d = new_icon((18, 36, 32, 255), (62, 205, 168, 255))
    d.arc([16, 12, 50, 52], start=270, end=90, fill=(64, 218, 178, 255), width=5)
    d.line([34, 14, 34, 50], fill=(215, 232, 240, 255), width=2)
    d.rounded_rectangle([12, 28, 48, 36], radius=2, fill=(142, 92, 48, 255))
    d.polygon([(46, 27), (56, 32), (46, 37)], fill=(128, 246, 210, 255))
    save_icon(img, "wpn_no_lien_chau.png")

    # Tru Tiên Tứ Kiếm (Coming Soon)
    img, d = new_icon((26, 22, 32, 255), (120, 110, 138, 255))
    colors = [(220, 72, 72, 200), (76, 200, 112, 200), (76, 162, 235, 200), (178, 108, 245, 200)]
    for idx, col in enumerate(colors):
        x = 17 + idx * 9
        d.polygon([(x, 48), (x + 4, 16), (x + 8, 48)], fill=col)
    d.rounded_rectangle([22, 32, 42, 48], radius=3, fill=(218, 180, 78, 230))
    save_icon(img, "wpn_tru_tien_locked.png")

    # --- 7 Nguyên liệu + Vé Thiên Cung ---
    # Linh Thiết
    img, d = new_icon((26, 30, 38, 255), (186, 200, 218, 255))
    d.polygon([(18, 46), (14, 28), (30, 14), (48, 22), (46, 44)], fill=(175, 192, 214, 255), outline=(235, 242, 250, 255))
    save_icon(img, "mat_linh_thiet.png")

    # Hỏa Tinh
    img, d = new_icon((36, 20, 18, 255), (242, 110, 46, 255))
    d.polygon([(32, 12), (48, 32), (32, 52), (16, 32)], fill=(242, 102, 38, 255), outline=(255, 204, 96, 255))
    d.polygon([(32, 20), (40, 32), (32, 44), (24, 32)], fill=(255, 196, 72, 255))
    save_icon(img, "mat_hoa_tinh.png")

    # Huyền Thiết
    img, d = new_icon((22, 24, 30, 255), (105, 115, 132, 255))
    d.polygon([(14, 40), (22, 22), (50, 22), (42, 40)], fill=(68, 76, 92, 255), outline=(145, 158, 180, 255))
    save_icon(img, "mat_huyen_thiet.png")

    # Tử Kim Sa
    img, d = new_icon((34, 24, 38, 255), (218, 174, 78, 255))
    d.ellipse([16, 22, 48, 50], fill=(168, 118, 212, 255), outline=(242, 200, 82, 255))
    d.ellipse([22, 28, 42, 44], fill=(242, 202, 86, 255))
    save_icon(img, "mat_tu_kim_sa.png")

    # Long Cung Thiết
    img, d = new_icon((16, 34, 44, 255), (56, 188, 220, 255))
    d.polygon([(14, 38), (24, 20), (50, 20), (42, 38)], fill=(48, 158, 204, 255), outline=(138, 232, 248, 255))
    save_icon(img, "mat_long_cung_thiet.png")

    # Phượng Vũ
    img, d = new_icon((38, 18, 22, 255), (242, 168, 56, 255))
    d.polygon([(16, 48), (28, 24), (48, 12), (40, 36)], fill=(218, 56, 48, 255), outline=(250, 206, 74, 255))
    save_icon(img, "mat_phuong_vu.png")

    # Định Hải Thần Thiết
    img, d = new_icon((20, 32, 40, 255), (245, 206, 76, 255))
    d.rounded_rectangle([14, 24, 50, 40], radius=4, fill=(238, 192, 62, 255), outline=(92, 234, 224, 255), width=2)
    d.ellipse([28, 28, 36, 36], fill=(92, 234, 224, 255))
    save_icon(img, "mat_dinh_hai_than_thiet.png")

    # Vé Thiên Cung
    img, d = new_icon((28, 26, 42, 255), (244, 204, 88, 255))
    d.rounded_rectangle([12, 20, 52, 44], radius=5, fill=(240, 194, 72, 255), outline=(255, 242, 178, 255), width=2)
    d.ellipse([26, 26, 38, 38], fill=(56, 195, 175, 255))
    save_icon(img, "item_ve_thien_cung.png")

    # --- Pháp Tướng & 4 Kỹ năng Kim Cô Bổng ---
    img, d = new_icon((18, 36, 36, 255), (78, 228, 198, 255))
    d.polygon([(16, 48), (34, 14), (46, 26), (26, 48)], fill=(78, 228, 198, 255))
    save_icon(img, "stance_tieu_tuong.png")

    img, d = new_icon((40, 22, 18, 255), (242, 188, 56, 255))
    d.polygon([(18, 16), (46, 16), (48, 36), (32, 50), (16, 36)], fill=(230, 82, 44, 255), outline=(246, 204, 76, 255))
    save_icon(img, "stance_dai_tuong.png")

    img, d = new_icon((18, 28, 42, 255), (72, 212, 226, 255))
    d.rounded_rectangle([27, 10, 37, 48], radius=3, fill=(244, 196, 68, 255), outline=(212, 54, 44, 255))
    d.ellipse([14, 42, 50, 54], outline=(92, 232, 242, 255), width=2)
    save_icon(img, "skill_dinh_hai.png")

    img, d = new_icon((18, 34, 38, 255), (108, 226, 204, 255))
    d.ellipse([12, 28, 34, 46], fill=(120, 232, 214, 255))
    d.ellipse([26, 26, 52, 46], fill=(162, 244, 228, 255))
    d.polygon([(32, 46), (22, 24), (42, 24)], fill=(244, 198, 72, 255))
    save_icon(img, "skill_can_dau_van.png")

    img, d = new_icon((32, 26, 18, 255), (246, 206, 78, 255))
    d.ellipse([14, 18, 32, 44], fill=(246, 204, 74, 160))
    d.ellipse([32, 18, 50, 44], fill=(246, 204, 74, 160))
    d.ellipse([23, 14, 41, 46], fill=(252, 220, 108, 255), outline=(214, 58, 42, 255))
    save_icon(img, "skill_72_bien.png")

    img, d = new_icon((40, 18, 18, 255), (250, 196, 54, 255))
    d.ellipse([10, 10, 54, 54], outline=(246, 198, 62, 255), width=3)
    d.rounded_rectangle([24, 14, 40, 50], radius=4, fill=(224, 58, 42, 255), outline=(252, 212, 82, 255))
    save_icon(img, "skill_dai_nao.png")


def generate_pentatonic_wav(path, root_freq, tempo_hz, mood_bright=True):
    sample_rate = 16000
    duration_sec = 4.0
    total_samples = int(sample_rate * duration_sec)
    # Ngũ cung Á Đông (C-D-E-G-A hoặc C-Eb-F-G-Bb cho khu nguy hiểm)
    ratios = [1.0, 1.125, 1.25, 1.5, 1.667, 2.0] if mood_bright else [1.0, 1.189, 1.334, 1.5, 1.781, 2.0]
    pattern = [0, 2, 3, 4, 3, 2, 1, 0]

    os.makedirs(AUDIO_DIR, exist_ok=True)
    with wave.open(path, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        frames = bytearray()
        step_samples = int(sample_rate / tempo_hz)
        for i in range(total_samples):
            t = i / sample_rate
            step_idx = (i // step_samples) % len(pattern)
            local_t = (i % step_samples) / step_samples
            freq = root_freq * ratios[pattern[step_idx]]
            env = math.sin(math.pi * min(1.0, local_t)) ** 0.7
            # Âm thanh nhẹ nhàng không gắt (sóng sin + harmonic bậc 2 nhỏ + pad gốc)
            val = (
                0.55 * math.sin(2.0 * math.pi * freq * t)
                + 0.18 * math.sin(2.0 * math.pi * (freq * 2.0) * t)
                + 0.22 * math.sin(2.0 * math.pi * (root_freq * 0.5) * t)
            ) * env * 0.28
            sample = max(-32767, min(32767, int(val * 32767)))
            frames.extend(struct.pack("<h", sample))
        wf.writeframes(bytes(frames))


def generate_audio():
    tracks = [
        ("bgm_thien_cung.wav", 293.66, 2.0, True),
        ("bgm_hoa_qua_son.wav", 329.63, 2.5, True),
        ("bgm_hoa_diem_son.wav", 220.00, 3.0, False),
        ("bgm_hac_phong_son.wav", 196.00, 2.0, False),
        ("bgm_luu_sa_ha.wav", 246.94, 2.0, True),
        ("bgm_long_cung.wav", 261.63, 2.0, True),
        ("bgm_kim_si_linh.wav", 349.23, 3.0, True),
        ("bgm_boss_arena.wav", 174.61, 4.0, False),
    ]
    for fname, freq, tempo, bright in tracks:
        generate_pentatonic_wav(os.path.join(AUDIO_DIR, fname), freq, tempo, bright)


if __name__ == "__main__":
    generate_icons()
    generate_audio()
    print(f"Generated {len(os.listdir(ICON_DIR))} icons and {len(os.listdir(AUDIO_DIR))} audio tracks.")
