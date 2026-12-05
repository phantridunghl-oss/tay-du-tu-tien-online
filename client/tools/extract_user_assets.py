#!/usr/bin/env python3
"""
Trình trích xuất, cắt tách nền và chuẩn hóa toàn bộ tài nguyên thật (Bản đồ, Quái/Boss,
Vũ khí 5 cấp, Bộ Icon Nguyên liệu & Kỹ năng) từ các file `.docx` của tác giả dự án
vào `client/assets/`.
"""

import io
import os
import zipfile
from collections import deque
from PIL import Image

UPLOAD_DIR = "/home/antigravity/upload"
CLIENT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MAPS_DIR = os.path.join(CLIENT_DIR, "assets", "maps")
ENEMIES_DIR = os.path.join(CLIENT_DIR, "assets", "sprites", "enemies")
WEAPONS_DIR = os.path.join(CLIENT_DIR, "assets", "weapons")
ICONS_DIR = os.path.join(CLIENT_DIR, "assets", "icons")


def read_docx_image(docx_name: str, member_path: str) -> Image.Image:
    path = os.path.join(UPLOAD_DIR, docx_name)
    with zipfile.ZipFile(path, "r") as z:
        return Image.open(io.BytesIO(z.read(member_path))).convert("RGBA")


def bfs_remove_border_bg(img: Image.Image, tolerance: int = 24, remove_neutral_gray_grid: bool = False) -> Image.Image:
    """Xóa nền liên thông với viền ảnh bằng BFS flood-fill, giữ nguyên chi tiết bên trong nhân vật."""
    im = img.convert("RGBA")
    w, h = im.size
    px = im.load()

    # Lấy mẫu màu nền từ 4 góc
    corners = [px[0, 0], px[w - 1, 0], px[0, h - 1], px[w - 1, h - 1]]
    bg_r = sum(c[0] for c in corners) / 4.0
    bg_g = sum(c[1] for c in corners) / 4.0
    bg_b = sum(c[2] for c in corners) / 4.0

    def is_bg_pixel(r: int, g: int, b: int, a: int) -> bool:
        if a < 15:
            return True
        dist = abs(r - bg_r) + abs(g - bg_g) + abs(b - bg_b)
        if dist <= tolerance * 3:
            return True
        if remove_neutral_gray_grid:
            # Xóa thêm đường gióng xám sáng nối liền viền trên concept sheet
            mn = min(r, g, b)
            mx = max(r, g, b)
            if mn > 175 and (mx - mn) < 18:
                return True
        return False

    visited = bytearray(w * h)
    q = deque()

    for x in range(w):
        for y in (0, h - 1):
            r, g, b, a = px[x, y]
            if is_bg_pixel(r, g, b, a):
                idx = y * w + x
                visited[idx] = 1
                q.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            idx = y * w + x
            if not visited[idx]:
                r, g, b, a = px[x, y]
                if is_bg_pixel(r, g, b, a):
                    visited[idx] = 1
                    q.append((x, y))

    while q:
        cx, cy = q.popleft()
        px[cx, cy] = (0, 0, 0, 0)
        for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
            if 0 <= nx < w and 0 <= ny < h:
                nidx = ny * w + nx
                if not visited[nidx]:
                    r, g, b, a = px[nx, ny]
                    if is_bg_pixel(r, g, b, a):
                        visited[nidx] = 1
                        q.append((nx, ny))

    # Khử viền răng cưa nhẹ cho pixel tiếp giáp vùng trong suốt
    for y in range(1, h - 1):
        for x in range(1, w - 1):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            dist = abs(r - bg_r) + abs(g - bg_g) + abs(b - bg_b)
            if dist < tolerance * 3.8:
                adj_trans = any(px[nx, ny][3] == 0 for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)))
                if adj_trans:
                    px[x, y] = (r, g, b, int(a * 0.45))
    return im


def fit_in_square(im: Image.Image, size: int, bottom_align: bool = False, pad: int = 8) -> Image.Image:
    bbox = im.getbbox()
    if bbox:
        im = im.crop(bbox)
    max_side = size - pad * 2
    im.thumbnail((max_side, max_side), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    dx = (size - im.width) // 2
    dy = (size - pad - im.height) if bottom_align else (size - im.height) // 2
    canvas.paste(im, (dx, max(0, dy)), im)
    return canvas


def extract_maps():
    os.makedirs(MAPS_DIR, exist_ok=True)
    map_specs = [
        ("UI Icon 2.docx", "word/media/image1.png", "map_thien_cung.png"),
        ("UI Icon 2.docx", "word/media/image2.png", "map_hoa_qua_son.png"),
        ("UI Icon 3.docx", "word/media/image1.png", "map_hoa_diem_son.png"),
        ("UI Icon 3.docx", "word/media/image2.png", "map_hac_phong_son.png"),
        ("UI Icon 4.docx", "word/media/image1.png", "map_luu_sa_ha.png"),
        ("UI Icon 4.docx", "word/media/image2.png", "map_long_cung.png"),
        ("UI Icon 4.docx", "word/media/image3.png", "map_kim_si_linh.png"),
        ("UI Icon 5.docx", "word/media/image1.png", "map_boss_arena.png"),
        ("UI Icon 5.docx", "word/media/image2.png", "map_boss_kim_si.png"),
        ("UI Icon 5.docx", "word/media/image3.png", "map_boss_long_cung.png"),
    ]
    for doc, member, out_name in map_specs:
        im = read_docx_image(doc, member).convert("RGB")
        # Cắt bỏ dấu sao nhỏ ở góc dưới phải (2.5%) và chuẩn hóa kích thước 1500x836 (16:9 sắc nét)
        w, h = im.size
        im = im.crop((0, 0, int(w * 0.975), int(h * 0.975)))
        im = im.resize((1500, 836), Image.Resampling.LANCZOS)
        im.save(os.path.join(MAPS_DIR, out_name), "PNG", optimize=True)
    print(f"Extracted {len(map_specs)} maps.")


def remove_enclosed_pure_white(im: Image.Image, thresh: int = 230) -> Image.Image:
    """Xóa các vùng trắng tinh / xanh mint nhạt khép kín bên trong khung nét đứt / dây nỏ."""
    px = im.load()
    w, h = im.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a > 0 and min(r, g, b) >= thresh:
                px[x, y] = (0, 0, 0, 0)
    return im


def mask_circle_badge(im: Image.Image) -> Image.Image:
    """Giữ đúng vùng huy chương tròn trung tâm để loại bỏ dấu sao ở góc ảnh."""
    bbox = im.getbbox()
    if bbox:
        im = im.crop(bbox)
    w, h = im.size
    cx, cy = w * 0.5, h * 0.5
    rad = min(w, h) * 0.505
    px = im.load()
    for y in range(h):
        for x in range(w):
            if ((x - cx) ** 2 + (y - cy) ** 2) > (rad ** 2):
                px[x, y] = (0, 0, 0, 0)
    return im


def extract_enemies():
    os.makedirs(ENEMIES_DIR, exist_ok=True)
    specs = [
        ("yeu_lang.png", "word/media/8751e8dbe16477da2b0cda0181be0b62d721224f.jpg", (0.04, 0.03, 0.47, 0.94), 24, True),
        ("hoa_diem_yeu.png", "word/media/a6ebb189f5fde1b7c591e0a44ca6be17b3377de1.jpg", (0.02, 0.14, 0.56, 0.86), 24, True),
        ("sa_yeu_thuy_quai.png", "word/media/45a6d10fe3c29da864e895011c422671d44e04ec.jpg", (0.02, 0.03, 0.48, 0.875), 24, True),
        ("hac_hung_tinh.png", "word/media/53f93ae57bb351352ee066ad8f4cdf8b1c9eb882.jpg", (0.01, 0.04, 0.48, 0.87), 22, False),
        ("ha_binh_giai_tuong.png", "word/media/c8dd281d4c90798d68718cf5732ade9bd5ebe15e.jpg", (0.01, 0.04, 0.48, 0.96), 22, False),
        ("kim_si_dai_bang.png", "word/media/81b4e37227f59d85fc585bf0c3e5c647399ff8fd.jpg", (0.02, 0.04, 0.49, 0.96), 22, False),
        ("hac_phong_dai_vuong.png", "word/media/70dc0796418fd2552f81917145f16b4a0719b14b.jpg", (0.01, 0.04, 0.48, 0.96), 22, False),
        ("kim_si_dai_bang_vuong.png", "word/media/9a1e858a97d546f9959200bb3eddff1d398dcb69.jpg", (0.01, 0.04, 0.54, 0.96), 22, False),
        ("dong_hai_long_vuong.png", "word/media/dd7217cb28691b6200e5f4ebc734051b600e2c64.jpg", (0.02, 0.03, 0.48, 0.96), 22, False),
    ]
    for out_name, member, box, tol, kill_grid in specs:
        im = read_docx_image("Quai va Boss nang cap kim co.docx", member)
        w, h = im.size
        crop = im.crop((int(w * box[0]), int(h * box[1]), int(w * box[2]), int(h * box[3])))
        clean = bfs_remove_border_bg(crop, tolerance=tol, remove_neutral_gray_grid=kill_grid)
        final = fit_in_square(clean, 256, bottom_align=True, pad=10)
        final.save(os.path.join(ENEMIES_DIR, out_name), "PNG", optimize=True)
    print(f"Extracted {len(specs)} enemy/boss sprites.")


def extract_icons():
    os.makedirs(ICONS_DIR, exist_ok=True)
    # 1. Bộ 7 nguyên liệu + Vé Thiên Cung (image1.png: 1537x858)
    mats_sheet = read_docx_image("UI Icon 1.docx", "word/media/image1.png")
    mat_names = [
        ["mat_linh_thiet.png", "mat_hoa_tinh.png", "mat_huyen_thiet.png", "mat_tu_kim_sa.png"],
        ["mat_long_cung_thiet.png", "mat_phuong_vu.png", "mat_dinh_hai_than_thiet.png", "item_ve_thien_cung.png"],
    ]
    col_x = [(30, 385), (390, 760), (770, 1140), (1150, 1500)]
    row_y = [(80, 405), (455, 765)]
    for r_i in range(2):
        for c_i in range(4):
            x0, x1 = col_x[c_i]
            y0, y1 = row_y[r_i]
            cell = mats_sheet.crop((x0, y0, x1, y1))
            clean = bfs_remove_border_bg(cell, tolerance=16)
            final = fit_in_square(clean, 128, bottom_align=False, pad=8)
            final.save(os.path.join(ICONS_DIR, mat_names[r_i][c_i]), "PNG", optimize=True)

    # 2. Bộ 2 Pháp Tướng & 4 Kỹ năng Kim Cô Bổng (image2.png: 1537x858)
    sk_sheet = read_docx_image("UI Icon 1.docx", "word/media/image2.png")
    stance_boxes = [
        ("stance_dai_tuong.png", (280, 28, 725, 410)),
        ("stance_tieu_tuong.png", (810, 28, 1255, 410)),
        ("skill_dinh_hai.png", (30, 460, 380, 825)),
        ("skill_can_dau_van.png", (395, 460, 745, 825)),
        ("skill_72_bien.png", (760, 460, 1110, 825)),
        ("skill_dai_nao.png", (1125, 460, 1465, 808)),
    ]
    for fname, box in stance_boxes:
        cell = sk_sheet.crop(box)
        clean = mask_circle_badge(bfs_remove_border_bg(cell, tolerance=20))
        final = fit_in_square(clean, 128, bottom_align=False, pad=6)
        final.save(os.path.join(ICONS_DIR, fname), "PNG", optimize=True)
    print("Extracted 14 real UI icons (materials + ticket + stances + skills).")


def extract_weapons():
    os.makedirs(WEAPONS_DIR, exist_ok=True)
    # Như Ý Kim Cô Bổng 5 cấp (staff_levels.png: 761x841)
    staff_sheet = read_docx_image("Nhu_Y_Kim_Co_Bong.docx", "word/media/staff_levels.png")
    staff_bands = [(95, 165), (248, 315), (398, 470), (534, 636), (685, 812)]
    for idx, (y0, y1) in enumerate(staff_bands, 1):
        crop = staff_sheet.crop((20, y0, 745, y1))
        clean = remove_enclosed_pure_white(bfs_remove_border_bg(crop, tolerance=18), 235)
        bbox = clean.getbbox()
        if bbox:
            clean = clean.crop(bbox)
        clean.save(os.path.join(WEAPONS_DIR, f"kim_co_lv{idx}.png"), "PNG", optimize=True)
        if idx == 5:
            diag = clean.rotate(35, resample=Image.Resampling.BICUBIC, expand=True)
            icon = fit_in_square(diag, 128, bottom_align=False, pad=6)
            icon.save(os.path.join(ICONS_DIR, "wpn_kim_co_bong.png"), "PNG", optimize=True)

    # Nỏ Liên Châu 5 cấp (nlc_levels.png: 761x1337)
    nlc_sheet = read_docx_image("No_Lien_Chau.docx", "word/media/nlc_levels.png")
    nlc_bands = [(22, 271), (288, 527), (544, 783), (798, 1039), (1062, 1320)]
    for idx, (y0, y1) in enumerate(nlc_bands, 1):
        crop = nlc_sheet.crop((270, y0, 752, y1))
        clean = remove_enclosed_pure_white(bfs_remove_border_bg(crop, tolerance=22), 230)
        bbox = clean.getbbox()
        if bbox:
            clean = clean.crop(bbox)
        clean.save(os.path.join(WEAPONS_DIR, f"no_lien_chau_lv{idx}.png"), "PNG", optimize=True)
        if idx == 5:
            icon = fit_in_square(clean, 128, bottom_align=False, pad=6)
            icon.save(os.path.join(ICONS_DIR, "wpn_no_lien_chau.png"), "PNG", optimize=True)
    print("Extracted 10 mythic weapon level sprites (Kim Co Bong 1-5 & No Lien Chau 1-5).")


def make_verify_sheet(out_path: str):
    w, h = 1080, 760
    board = Image.new("RGB", (w, h), (30, 34, 42))
    px = board.load()
    for y in range(h):
        for x in range(w):
            if ((x // 16) + (y // 16)) % 2 == 0:
                px[x, y] = (46, 52, 64)

    # Hàng 1: 9 quái & boss (115x115)
    enemies = [
        "yeu_lang.png", "hoa_diem_yeu.png", "sa_yeu_thuy_quai.png",
        "hac_hung_tinh.png", "ha_binh_giai_tuong.png", "kim_si_dai_bang.png",
        "hac_phong_dai_vuong.png", "kim_si_dai_bang_vuong.png", "dong_hai_long_vuong.png",
    ]
    for i, fn in enumerate(enemies):
        im = Image.open(os.path.join(ENEMIES_DIR, fn)).convert("RGBA")
        im.thumbnail((112, 112), Image.Resampling.LANCZOS)
        board.paste(im, (12 + i * 118, 16), im)

    # Hàng 2: 14 icon + 2 weapon icons
    icons = [
        "mat_linh_thiet.png", "mat_hoa_tinh.png", "mat_huyen_thiet.png", "mat_tu_kim_sa.png",
        "mat_long_cung_thiet.png", "mat_phuong_vu.png", "mat_dinh_hai_than_thiet.png", "item_ve_thien_cung.png",
        "stance_dai_tuong.png", "stance_tieu_tuong.png",
        "skill_dinh_hai.png", "skill_can_dau_van.png", "skill_72_bien.png", "skill_dai_nao.png",
        "wpn_kim_co_bong.png", "wpn_no_lien_chau.png",
    ]
    for i, fn in enumerate(icons):
        im = Image.open(os.path.join(ICONS_DIR, fn)).convert("RGBA")
        im.thumbnail((60, 60), Image.Resampling.LANCZOS)
        row = i // 8
        col = i % 8
        board.paste(im, (20 + col * 130, 160 + row * 72), im)

    # Hàng 4-5: 5 cấp Kim Cô Bổng & 5 cấp Nỏ Liên Châu
    for lv in range(1, 6):
        st = Image.open(os.path.join(WEAPONS_DIR, f"kim_co_lv{lv}.png")).convert("RGBA")
        st.thumbnail((190, 90), Image.Resampling.LANCZOS)
        board.paste(st, (20 + (lv - 1) * 210, 330), st)

        nlc = Image.open(os.path.join(WEAPONS_DIR, f"no_lien_chau_lv{lv}.png")).convert("RGBA")
        nlc.thumbnail((190, 140), Image.Resampling.LANCZOS)
        board.paste(nlc, (20 + (lv - 1) * 210, 460), nlc)

    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    board.save(out_path, "PNG")
    print("Saved verification sheet:", out_path)


if __name__ == "__main__":
    extract_maps()
    extract_enemies()
    extract_icons()
    extract_weapons()
    verify_path = "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/02302fcd-f709-462e-aad9-cb064cba77c7/scratch/verify_cutouts.png"
    make_verify_sheet(verify_path)
