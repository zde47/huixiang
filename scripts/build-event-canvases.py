#!/usr/bin/env python3
"""
為全主線 6 座地區 + 44 個事件建置統一水彩墨線雨夜風格的：
  1. 專屬 16:9 搜證畫布（src/assets/eventCanvases.js → HOTSPOT_IMG_SLOTS.scenes）
  2. 主舞台對應事件圖（更新 src/assets/art.js 與 src/assets/artExtra.js；嚴格保護 27 張酒館圖資）
  3. 全數 33 張合成畫布的視覺座標校對拼圖（輸出至 scratch/ 供逐張目測校準每個線索物件的實體落點）

優先使用真實 AI 生成圖（目前 17 張：6 區底圖 + 11 個事件畫布）；
尚未輪到 AI 生成額度的 33 個事件，完全以 20 張真實手繪水彩墨線 AI 圖做專屬暗房構圖
（獨特景別裁切／鏡像／色溫光影／雨霧漸層／手電光束／VHS 掃描線錯位／白霧溶解），
絕不疊加生硬的平塗色塊，維持 100% 統一的手繪水彩質感；
日後只要放入 inv_<id>.jpg 重新執行，即可自動一鍵替換為獨立 AI 實圖。
"""
import argparse
import base64
import io
import json
import random
import re
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw, ImageEnhance, ImageFilter, ImageOps

ROOT = Path(__file__).resolve().parent.parent
ART_JS = ROOT / "src" / "assets" / "art.js"
EXTRA_JS = ROOT / "src" / "assets" / "artExtra.js"
CANVAS_JS = ROOT / "src" / "assets" / "eventCanvases.js"
MANIFEST_JSON = ROOT / "scripts" / "art-manifest.json"

TAVERN_PROTECTED = {
    "cr-cat", "cr-dog", "cr-slime", "cr-bees", "cr-puppies",
    "cr-slimebig", "cr-slimecore", "cr-slimegroup",
    "npc-aling", "npc-farmer", "npc-fishvendor", "npc-herbalist",
    "npc-oldwoman", "npc-retired", "npc-impostor", "npc-picker",
    "sc-farm", "sc-herbfield", "sc-tavern", "sc-warehouse",
    "sc-bellgrass", "sc-bluedoor", "sc-catinvestigate",
    "sc-grayalley", "sc-grayrain", "sc-herbmist", "sc-warehousein",
}

W, H = 1280, 720  # 2x supersampled canvas; downsampled to 640x360 WebP


def normalize_stem(filename: str) -> str:
    stem = Path(filename).stem.lower()
    return re.sub(r"_\d{10,16}$", "", stem)


def find_ai_files(src_dir: Path) -> dict[str, Path]:
    found = {}
    for p in sorted(src_dir.iterdir()):
        if p.suffix.lower() not in {".jpg", ".jpeg", ".png", ".webp"}:
            continue
        stem = normalize_stem(p.name)
        found[stem] = p  # latest timestamp wins if duplicates exist
    return found


def im_to_webp_uri(im: Image.Image, size: tuple[int, int], quality: int = 72, centering=(0.5, 0.5)) -> tuple[str, int]:
    out = ImageOps.fit(im.convert("RGB"), size, method=Image.Resampling.LANCZOS, centering=centering)
    buf = io.BytesIO()
    out.save(buf, format="WEBP", quality=quality, method=6)
    raw = buf.getvalue()
    return "data:image/webp;base64," + base64.b64encode(raw).decode("ascii"), len(raw)


def load_base(path: Path, centering=(0.5, 0.5), brightness=1.0, color=1.0, flip=False) -> Image.Image:
    with Image.open(path) as im:
        im = ImageOps.exif_transpose(im).convert("RGB")
        if flip:
            im = ImageOps.mirror(im)
        im = ImageOps.fit(im, (W, H), method=Image.Resampling.LANCZOS, centering=centering)
        if brightness != 1.0:
            im = ImageEnhance.Brightness(im).enhance(brightness)
        if color != 1.0:
            im = ImageEnhance.Color(im).enhance(color)
        return im.convert("RGBA")


def crop_zoom(
    path: Path,
    box=(0.0, 0.0, 1.0, 1.0),
    flip=False,
    brightness=0.94,
    contrast=1.04,
    color=0.94,
    tint=None,
    tint_alpha=24,
) -> Image.Image:
    """從真實水彩墨線 AI 圖裁切指定比例區域並調整光影色溫，保留 100% 手繪筆觸質感。"""
    with Image.open(path) as raw:
        im = ImageOps.exif_transpose(raw).convert("RGB")
        if flip:
            im = ImageOps.mirror(im)
        iw, ih = im.size
        x0 = max(0, min(iw - 2, int(iw * box[0])))
        y0 = max(0, min(ih - 2, int(ih * box[1])))
        x1 = max(x0 + 2, min(iw, int(iw * box[2])))
        y1 = max(y0 + 2, min(ih, int(ih * box[3])))
        im = im.crop((x0, y0, x1, y1))
        im = ImageOps.fit(im, (W, H), method=Image.Resampling.LANCZOS, centering=(0.5, 0.5))
        if brightness != 1.0:
            im = ImageEnhance.Brightness(im).enhance(brightness)
        if contrast != 1.0:
            im = ImageEnhance.Contrast(im).enhance(contrast)
        if color != 1.0:
            im = ImageEnhance.Color(im).enhance(color)
        rgba = im.convert("RGBA")
        if tint is not None and tint_alpha > 0:
            ov = Image.new("RGBA", (W, H), (tint[0], tint[1], tint[2], tint_alpha))
            rgba.alpha_composite(ov)
        return rgba


def add_glow(canvas: Image.Image, cx: int, cy: int, radius: int, rgb: tuple[int, int, int], alpha: int = 115):
    ov = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)
    for step in range(9, 0, -1):
        r = int(radius * step / 9)
        a = int(alpha * (1.0 - (step - 1) / 9.0) ** 1.8)
        d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=(rgb[0], rgb[1], rgb[2], a))
    ov = ov.filter(ImageFilter.GaussianBlur(radius=max(8, radius // 7)))
    canvas.alpha_composite(ov)


def add_flashlight_beam(canvas: Image.Image, origin=(1040, 210), target_a=(220, 660), target_b=(760, 720)):
    beam = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(beam)
    d.polygon([origin, target_a, target_b], fill=(244, 234, 192, 68))
    beam = beam.filter(ImageFilter.GaussianBlur(radius=28))
    canvas.alpha_composite(beam)
    add_glow(canvas, origin[0], origin[1], 130, (250, 240, 200), 130)


def add_vhs_glitch(canvas: Image.Image, seed: int = 201):
    """記憶坍塌專用：微妙的 VHS 掃描線水平像素錯位與輕度紅青色偏，保留水彩畫質。"""
    rng = random.Random(seed)
    rgb = canvas.convert("RGB")
    r, g, b = rgb.split()
    r = ImageChops.offset(r, 4, 0)
    b = ImageChops.offset(b, -4, 0)
    glitched = Image.merge("RGB", (r, g, b))
    for _ in range(11):
        y = rng.randint(24, H - 40)
        bh = rng.randint(5, 18)
        shift = rng.choice([-28, -20, -14, 14, 20, 28])
        strip = glitched.crop((0, y, W, y + bh))
        strip = ImageChops.offset(strip, shift, 0)
        glitched.paste(strip, (0, y))
    out = glitched.convert("RGBA")
    ov = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    od = ImageDraw.Draw(ov)
    for y in range(0, H, 6):
        od.line((0, y, W, y), fill=(12, 22, 32, 22), width=1)
    out.alpha_composite(ov)
    return out


def add_rift_seam(canvas: Image.Image, cx: int = 665, cy: int = 315):
    """現實裂縫專用：白霧裡垂直裂開的一道柔和暖金記憶光縫。"""
    add_glow(canvas, cx, cy, 290, (242, 198, 118), 110)
    ov = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)
    d.polygon([
        (cx - 8, cy - 170), (cx + 12, cy - 155),
        (cx + 22, cy), (cx + 10, cy + 165),
        (cx - 12, cy + 150), (cx - 20, cy - 10),
    ], fill=(255, 236, 182, 155))
    d.polygon([
        (cx - 2, cy - 150), (cx + 5, cy - 140),
        (cx + 8, cy), (cx + 3, cy + 145),
        (cx - 5, cy + 135), (cx - 7, cy - 8),
    ], fill=(255, 250, 232, 220))
    ov = ov.filter(ImageFilter.GaussianBlur(radius=14))
    canvas.alpha_composite(ov)


def add_mist_dissolve(canvas: Image.Image, side: str = "right", strength: float = 0.85, rgb=(226, 236, 242)):
    """柔和地將畫面一側溶解進發光的純白霧氣裡（用於 act2 / chain_echo2）。"""
    ov = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)
    steps = 48
    for i in range(steps):
        t = i / (steps - 1)
        a = int(245 * strength * (t ** 1.65))
        if side == "right":
            x0 = int(W * (0.36 + 0.64 * i / steps))
            x1 = int(W * (0.36 + 0.64 * (i + 1) / steps)) + 1
            d.rectangle((x0, 0, x1, H), fill=(rgb[0], rgb[1], rgb[2], a))
        elif side == "bottom":
            y0 = int(H * (0.48 + 0.52 * i / steps))
            y1 = int(H * (0.48 + 0.52 * (i + 1) / steps)) + 1
            d.rectangle((0, y0, W, y1), fill=(rgb[0], rgb[1], rgb[2], a))
    ov = ov.filter(ImageFilter.GaussianBlur(radius=18))
    canvas.alpha_composite(ov)


def add_rain_and_fog(canvas: Image.Image, seed: int, fog_alpha: int = 44, rain_count: int = 75, vignette: int = 34):
    rng = random.Random(seed)
    ov = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)
    if fog_alpha > 0:
        for i in range(4):
            y0 = int(H * (0.54 + i * 0.11))
            d.rectangle((0, y0, W, H), fill=(196, 214, 226, fog_alpha // (5 - i)))
    for _ in range(rain_count):
        x = rng.randint(-40, W + 40)
        y = rng.randint(0, H)
        ln = rng.randint(22, 62)
        a = rng.randint(20, 56)
        d.line((x, y, x - int(ln * 0.18), y + ln), fill=(210, 228, 240, a), width=1)
    canvas.alpha_composite(ov)
    if vignette > 0:
        vig = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        vd = ImageDraw.Draw(vig)
        for k in range(5):
            pad = k * 30
            a = max(4, vignette - k * 6)
            vd.rectangle((pad, pad, W - pad, H - pad), outline=(6, 11, 17, a), width=30)
        vig = vig.filter(ImageFilter.GaussianBlur(radius=10))
        canvas.alpha_composite(vig)


def compose_event_canvas(ev_id: str, ai: dict[str, Path]) -> Image.Image:
    """為 33 個尚未有獨立 AI 圖的事件以純手繪水彩墨線實圖做暗房構圖（絕不使用生硬幾何色塊）。"""
    p_forest = ai["bg_forest"]
    p_ruins = ai["bg_ruins"]
    p_market = ai["bg_market"]
    p_lake = ai["bg_lake"]
    p_mountain = ai["bg_mountain"]
    p_city = ai["bg_city"]
    p_desk = ai["desk"]
    p_cover = ai["cover"]
    p_lost = ai["endlost"]
    p_ferry = ai.get("inv_ferry", p_lake)
    p_runes = ai.get("inv_runes", p_mountain)
    p_altar = ai.get("inv_altar", p_forest)
    p_courier = ai.get("inv_courier", p_mountain)
    p_merch = ai.get("inv_merchant", p_market)
    p_alley = ai.get("inv_ambush", p_market)
    p_trav = ai.get("inv_traveler", p_market)
    p_fac = ai.get("inv_faction", p_lake)
    p_echo = ai.get("inv_echo", p_forest)

    # --- 核心通用事件 ---
    if ev_id == "lostpack":
        # 鏡像拉近潮濕騎樓柱腳與磨石子地
        im = crop_zoom(p_trav, (0.08, 0.22, 0.88, 1.00), flip=True, brightness=0.88, color=0.86, tint=(18, 34, 48), tint_alpha=24)
        add_glow(im, 420, 190, 280, (226, 184, 118), 65)
        add_rain_and_fog(im, 104, fog_alpha=38, rain_count=75)
        return im

    if ev_id == "crossroad":
        # 霧雨十字路口全幅實繪（斑馬線積水 + 路牌牆角 + 白霧路口）
        im = crop_zoom(p_lost, (0.0, 0.0, 1.0, 1.0), flip=False, brightness=0.95, contrast=1.05, color=0.96)
        add_glow(im, 485, 270, 220, (236, 212, 166), 55)
        add_rain_and_fog(im, 105, fog_alpha=36, rain_count=80)
        return im

    if ev_id == "rift":
        # 拉近十字路口遠端吞沒街道的白霧深處，正中裂開一道發光的暖金記憶縫隙
        im = crop_zoom(p_lost, (0.34, 0.06, 1.00, 0.84), flip=False, brightness=0.78, contrast=1.08, color=0.82, tint=(12, 22, 34), tint_alpha=38)
        add_rift_seam(im, cx=665, cy=315)
        add_rain_and_fog(im, 106, fog_alpha=54, rain_count=45)
        return im

    if ev_id == "trap":
        # 鏡像緊湊裁切暗巷雜物與車架轉角，局部暖橘警示光暈
        im = crop_zoom(p_alley, (0.10, 0.16, 0.88, 0.96), flip=True, brightness=0.84, contrast=1.08, color=0.90, tint=(36, 24, 16), tint_alpha=22)
        add_glow(im, 640, 410, 250, (228, 166, 88), 75)
        add_rain_and_fog(im, 113, fog_alpha=46, rain_count=85)
        return im

    if ev_id == "disaster":
        # 記憶亂流坍塌：鏡像十字街口 + VHS 掃描線水平錯位 + 紅青色偏
        im = crop_zoom(p_lost, (0.02, 0.02, 0.98, 0.98), flip=True, brightness=0.84, contrast=1.12, color=0.84, tint=(18, 32, 44), tint_alpha=28)
        im = add_vhs_glitch(im, seed=201)
        add_glow(im, 260, 410, 220, (124, 202, 214), 60)
        add_rain_and_fog(im, 201, fog_alpha=50, rain_count=90)
        return im

    if ev_id == "campfire":
        # 拉近路燈暖光籠罩的公園避雨長椅特寫，營造溫暖歇腳感
        im = crop_zoom(p_altar, (0.08, 0.14, 0.86, 0.92), flip=False, brightness=0.96, contrast=1.04, color=1.06, tint=(44, 28, 12), tint_alpha=24)
        add_glow(im, 540, 240, 340, (246, 202, 124), 95)
        add_rain_and_fog(im, 202, fog_alpha=24, rain_count=45, vignette=28)
        return im

    if ev_id == "liar":
        # 鏡像雨棚攤販巷口：左側濕亮雨地、右側棚下乾燥區域形成對比
        im = crop_zoom(p_merch, (0.00, 0.10, 0.96, 1.00), flip=True, brightness=0.92, contrast=1.05, color=0.94)
        add_glow(im, 920, 340, 300, (238, 194, 118), 75)
        add_glow(im, 320, 520, 220, (118, 168, 192), 50)
        add_rain_and_fog(im, 203, fog_alpha=36, rain_count=80)
        return im

    # --- 地區專屬事件 ---
    if ev_id == "armory":
        # 醫院長廊拉近右側推車、診療間門口與白綠牆面
        im = crop_zoom(p_ruins, (0.24, 0.08, 1.00, 0.90), flip=False, brightness=0.92, contrast=1.06, color=0.88, tint=(14, 38, 42), tint_alpha=28)
        add_glow(im, 640, 120, 320, (176, 226, 232), 75)
        add_rain_and_fog(im, 108, fog_alpha=32, rain_count=0, vignette=34)
        return im

    if ev_id == "dicestall":
        # 夜市巷內拉近暖光麵攤桌面與木凳區域
        im = crop_zoom(p_market, (0.24, 0.20, 1.00, 0.96), flip=False, brightness=0.94, contrast=1.06, color=1.04, tint=(38, 24, 10), tint_alpha=20)
        add_glow(im, 790, 260, 310, (246, 198, 108), 85)
        add_rain_and_fog(im, 109, fog_alpha=30, rain_count=60)
        return im

    if ev_id == "belltower":
        # 黃昏空教室鏡像拉近靠窗木課桌與黑板前緣，夕陽暖橘映照＋微小紅燈微光
        im = crop_zoom(p_city, (0.04, 0.14, 0.88, 0.96), flip=True, brightness=0.94, contrast=1.05, color=1.04, tint=(42, 24, 14), tint_alpha=22)
        add_glow(im, 320, 260, 320, (242, 178, 104), 80)
        add_glow(im, 980, 360, 70, (230, 82, 70), 85)
        add_rain_and_fog(im, 110, fog_alpha=28, rain_count=10, vignette=30)
        return im

    # --- 旅途奇遇事件 ---
    if ev_id == "smith":
        # 拉近雨棚折疊工作桌與暖黃吊燈特寫
        im = crop_zoom(p_merch, (0.22, 0.08, 1.00, 0.92), flip=False, brightness=0.94, contrast=1.06, color=1.05, tint=(44, 28, 12), tint_alpha=24)
        add_glow(im, 740, 250, 320, (246, 198, 110), 90)
        add_rain_and_fog(im, 204, fog_alpha=30, rain_count=60)
        return im

    if ev_id == "bridge":
        # 霧夜月台拉近濕滑台緣、鐵欄杆與遠處白霧深處的微弱綠光出口
        im = crop_zoom(p_lake, (0.12, 0.08, 0.94, 0.92), flip=False, brightness=0.90, contrast=1.06, color=0.88, tint=(14, 30, 38), tint_alpha=28)
        add_glow(im, 640, 270, 175, (120, 214, 168), 95)
        add_rain_and_fog(im, 205, fog_alpha=58, rain_count=95)
        return im

    if ev_id == "pilgrims":
        # 鏡像高架橋下避雨廣場，冷霧裡透出一點暖色手電餘光
        im = crop_zoom(p_fac, (0.02, 0.10, 0.92, 0.96), flip=True, brightness=0.88, contrast=1.04, color=0.90, tint=(18, 28, 40), tint_alpha=24)
        add_glow(im, 340, 340, 280, (232, 188, 118), 75)
        add_rain_and_fog(im, 206, fog_alpha=46, rain_count=80)
        return im

    if ev_id == "hermit":
        # 拉近深夜溫暖小攤櫥窗與吧檯，雨夜中最安心的暖黃避風港
        im = crop_zoom(p_market, (0.30, 0.10, 1.00, 0.90), flip=False, brightness=0.96, contrast=1.04, color=1.08, tint=(48, 30, 12), tint_alpha=26)
        add_glow(im, 850, 310, 360, (248, 200, 112), 100)
        add_rain_and_fog(im, 207, fog_alpha=24, rain_count=55, vignette=28)
        return im

    # --- 危機衝突事件 ---
    if ev_id == "bandits":
        # 封面雨巷截出 16:9 壓迫巷口視角，冷暗陰影與微弱街燈對峙感
        im = crop_zoom(p_cover, (0.00, 0.42, 1.00, 0.92), flip=False, brightness=0.80, contrast=1.10, color=0.84, tint=(16, 22, 32), tint_alpha=34)
        add_glow(im, 820, 320, 240, (220, 162, 92), 70)
        add_rain_and_fog(im, 301, fog_alpha=44, rain_count=95, vignette=42)
        return im

    if ev_id == "wolves":
        # 童年霧林拉近幽暗樹影與濃霧小路，左側路燈迎風缺口透出微冷青光
        im = crop_zoom(p_forest, (0.00, 0.14, 0.84, 0.94), flip=False, brightness=0.76, contrast=1.10, color=0.80, tint=(12, 26, 38), tint_alpha=36)
        add_glow(im, 420, 360, 230, (124, 198, 212), 85)
        add_rain_and_fog(im, 302, fog_alpha=60, rain_count=90, vignette=44)
        return im

    if ev_id == "revenant":
        # 停電樓梯間拉近陰暗鐵門與向下階梯，冷白霧光自門縫透出
        im = crop_zoom(p_mountain, (0.08, 0.12, 0.92, 0.96), flip=False, brightness=0.76, contrast=1.12, color=0.76, tint=(12, 20, 32), tint_alpha=38)
        add_glow(im, 640, 280, 250, (172, 206, 224), 85)
        add_rain_and_fog(im, 303, fog_alpha=54, rain_count=35, vignette=46)
        return im

    # --- 四位同伴遇見事件 ---
    if ev_id == "comp_bard":
        # 鏡像郵差石階，暖黃暮光灑在靜謐台階角落
        im = crop_zoom(p_courier, (0.06, 0.18, 0.92, 0.98), flip=True, brightness=0.94, contrast=1.04, color=1.04, tint=(40, 26, 14), tint_alpha=24)
        add_glow(im, 820, 320, 300, (240, 192, 118), 80)
        add_rain_and_fog(im, 311, fog_alpha=34, rain_count=55)
        return im

    if ev_id == "comp_hunter":
        # 鏡像霧林道路＋柔和斜射強光手電筒光束掃過泥地
        im = crop_zoom(p_forest, (0.10, 0.22, 0.96, 1.00), flip=True, brightness=0.78, contrast=1.08, color=0.84, tint=(12, 24, 34), tint_alpha=32)
        add_flashlight_beam(im, origin=(1020, 220), target_a=(260, 660), target_b=(760, 720))
        add_rain_and_fog(im, 312, fog_alpha=46, rain_count=85)
        return im

    if ev_id == "comp_thief":
        # 封面雨巷鏡像裁切 16:9，機車與騎樓巷角水窪在霓虹街燈下反光
        im = crop_zoom(p_cover, (0.00, 0.46, 1.00, 0.96), flip=True, brightness=0.90, contrast=1.06, color=0.96, tint=(18, 28, 40), tint_alpha=20)
        add_glow(im, 420, 360, 260, (236, 188, 114), 70)
        add_rain_and_fog(im, 313, fog_alpha=34, rain_count=75)
        return im

    if ev_id == "comp_mason":
        # 騎樓拉近右側鐵門與濕水泥地，冷藍雨夜工作燈光感
        im = crop_zoom(p_trav, (0.14, 0.12, 0.98, 0.96), flip=False, brightness=0.88, contrast=1.06, color=0.88, tint=(16, 28, 40), tint_alpha=26)
        add_glow(im, 420, 260, 260, (234, 190, 118), 70)
        add_rain_and_fog(im, 314, fog_alpha=38, rain_count=75)
        return im

    # --- 記憶鏈後續事件 ---
    if ev_id == "chain_grateful":
        im = crop_zoom(p_trav, (0.00, 0.14, 0.88, 0.96), flip=False, brightness=0.96, contrast=1.03, color=1.04, tint=(38, 26, 14), tint_alpha=20)
        add_glow(im, 760, 300, 300, (242, 200, 126), 80)
        add_rain_and_fog(im, 341, fog_alpha=30, rain_count=55)
        return im

    if ev_id == "chain_revenge":
        im = crop_zoom(p_alley, (0.00, 0.08, 0.84, 0.92), flip=False, brightness=0.78, contrast=1.12, color=0.82, tint=(28, 16, 20), tint_alpha=30)
        add_glow(im, 320, 380, 220, (140, 186, 204), 60)
        add_rain_and_fog(im, 342, fog_alpha=46, rain_count=90, vignette=42)
        return im

    if ev_id == "chain_gang":
        im = crop_zoom(p_fac, (0.20, 0.16, 1.00, 0.96), flip=False, brightness=0.86, contrast=1.06, color=0.90, tint=(26, 24, 18), tint_alpha=24)
        add_glow(im, 860, 300, 280, (234, 186, 108), 75)
        add_rain_and_fog(im, 343, fog_alpha=42, rain_count=80)
        return im

    if ev_id == "chain_liar2":
        im = crop_zoom(p_merch, (0.00, 0.22, 0.84, 0.98), flip=False, brightness=0.86, contrast=1.06, color=0.88, tint=(18, 28, 38), tint_alpha=24)
        add_glow(im, 720, 340, 280, (236, 192, 118), 75)
        add_rain_and_fog(im, 344, fog_alpha=38, rain_count=75)
        return im

    if ev_id == "chain_liar3":
        # 鏡像拉近渡口雨棚木書桌近景，暖燈照在桌面上對質借條
        im = crop_zoom(p_ferry, (0.06, 0.20, 0.88, 0.98), flip=True, brightness=0.90, contrast=1.06, color=0.96, tint=(36, 24, 14), tint_alpha=22)
        add_glow(im, 740, 300, 290, (242, 198, 120), 85)
        add_rain_and_fog(im, 345, fog_alpha=30, rain_count=40)
        return im

    if ev_id == "chain_faction2":
        # 郵差石階特寫：兩張匿名紙條並置於濕潤石階角落
        im = crop_zoom(p_courier, (0.08, 0.24, 0.92, 1.00), flip=False, brightness=0.88, contrast=1.06, color=0.90, tint=(18, 28, 38), tint_alpha=24)
        add_glow(im, 640, 340, 280, (226, 188, 124), 70)
        add_rain_and_fog(im, 346, fog_alpha=40, rain_count=70)
        return im

    if ev_id == "chain_faction3":
        # 鏡像拉近雨夜公園深處木椅涼亭角
        im = crop_zoom(p_altar, (0.14, 0.16, 0.94, 0.96), flip=True, brightness=0.84, contrast=1.08, color=0.86, tint=(16, 28, 34), tint_alpha=28)
        add_glow(im, 780, 320, 280, (232, 188, 114), 75)
        add_rain_and_fog(im, 347, fog_alpha=44, rain_count=80)
        return im

    if ev_id == "chain_echo2":
        # 鏡像拉近霧中熟悉人影，下半與右側柔焦溶解進純白濃霧
        im = crop_zoom(p_echo, (0.14, 0.08, 0.88, 0.88), flip=True, brightness=0.86, contrast=1.05, color=0.80, tint=(20, 30, 42), tint_alpha=24)
        add_mist_dissolve(im, side="bottom", strength=0.68, rgb=(226, 238, 244))
        add_glow(im, 660, 340, 300, (226, 240, 248), 95)
        add_rain_and_fog(im, 348, fog_alpha=52, rain_count=55)
        return im

    if ev_id == "chain_amends":
        # 鏡像拉近地下道安靜潮濕的長走道
        im = crop_zoom(p_runes, (0.06, 0.16, 0.94, 0.98), flip=True, brightness=0.88, contrast=1.04, color=0.88, tint=(24, 28, 34), tint_alpha=22)
        add_glow(im, 540, 280, 300, (232, 192, 126), 75)
        add_rain_and_fog(im, 349, fog_alpha=36, rain_count=65)
        return im

    # --- 個人夢魘三幕（真實手繪室內雨夜書桌／溶解記憶／破曉門縫） ---
    if ev_id == "act1":
        # 完整保留真實手繪雨夜書桌（杯子 31%,44%、手機 63%,84%、檯燈暖光），只加柔和懷舊光暈
        im = crop_zoom(p_desk, (0.0, 0.0, 1.0, 1.0), flip=False, brightness=0.98, contrast=1.03, color=1.02)
        add_glow(im, 540, 240, 340, (246, 206, 134), 60)
        add_rain_and_fog(im, 401, fog_alpha=18, rain_count=0, vignette=26)
        return im

    if ev_id == "act2":
        # 同一張記憶書房漸漸褪色：右側窗景柔和溶解進翻湧純白濃霧裡
        im = crop_zoom(p_desk, (0.0, 0.0, 1.0, 1.0), flip=False, brightness=0.90, contrast=1.02, color=0.62, tint=(24, 34, 46), tint_alpha=24)
        add_mist_dissolve(im, side="right", strength=0.92, rgb=(232, 240, 246))
        add_glow(im, 960, 320, 340, (238, 246, 252), 105)
        add_rain_and_fog(im, 402, fog_alpha=34, rain_count=0, vignette=22)
        return im

    # act3: 封面雨夜巷口裁切出門縫暖晨光——左側冷暗牆壁（掛鐘）對比右側溫柔破曉門光（67%,58%）
    im = crop_zoom(p_cover, (0.00, 0.34, 1.00, 0.84), flip=False, brightness=0.90, contrast=1.06, color=0.96)
    add_glow(im, 855, 415, 340, (252, 224, 160), 125)
    add_glow(im, 855, 415, 160, (255, 246, 214), 110)
    add_rain_and_fog(im, 403, fog_alpha=26, rain_count=15, vignette=26)
    return im


def replace_js_object_entry(src: str, block_header: str, key: str, data_uri: str) -> str:
    m_start = re.search(block_header, src)
    if not m_start:
        raise RuntimeError(f"找不到區塊：{block_header}")
    brace_open = src.find("{", m_start.start())
    depth = 0
    in_str = False
    esc = False
    end = -1
    for i in range(brace_open, len(src)):
        ch = src[i]
        if in_str:
            if esc:
                esc = False
            elif ch == "\\":
                esc = True
            elif ch == '"':
                in_str = False
        else:
            if ch == '"':
                in_str = True
            elif ch == "{":
                depth += 1
            elif ch == "}":
                depth -= 1
                if depth == 0:
                    end = i
                    break
    block = src[brace_open:end + 1]
    pat = re.compile(rf'(\b{re.escape(key)}\s*:\s*)"data:image/[^"]+"')
    if not pat.search(block):
        raise RuntimeError(f"在 {block_header} 找不到 {key}")
    new_block = pat.sub(lambda m: m.group(1) + f'"{data_uri}"', block, count=1)
    return src[:brace_open] + new_block + src[end + 1:]


def update_extra_json_block(src: str, var_prefix: str, updates: dict[str, str]) -> str:
    if not updates:
        return src
    idx = src.find(var_prefix)
    if idx < 0:
        raise RuntimeError(f"找不到 {var_prefix}")
    line_end = src.find("\n", idx)
    if line_end < 0:
        line_end = len(src)
    line = src[idx:line_end]
    eq = line.find("=")
    semi = line.rfind(";")
    obj = json.loads(line[eq + 1:semi].strip())
    for k, uri in updates.items():
        if k in TAVERN_PROTECTED:
            print(f"  [SKIP PROTECTED TAVERN] {k}")
            continue
        obj[k] = uri
    new_line = line[:eq + 1] + " " + json.dumps(obj, ensure_ascii=False) + ";"
    return src[:idx] + new_line + src[line_end:]


def parse_hotspot_coords(hs_src: str) -> dict[str, list[tuple[str, int, int, int, int]]]:
    coords: dict[str, list[tuple[str, int, int, int, int]]] = {}
    # 6 地區遺憾遺物
    for rk in ("forest", "ruins", "market", "lake", "mountain", "city"):
        m = re.search(rf'\b{rk}:\{{\s*id:"([^"]+)"[^\n]*\n[^\n]*?x:(\d+),\s*y:(\d+),\s*w:(\d+),\s*h:(\d+)', hs_src)
        if m:
            coords[rk] = [(m.group(1), int(m.group(2)), int(m.group(3)), int(m.group(4)), int(m.group(5)))]
    # 44 個主線事件
    ev_blocks = re.split(r'\n\s{2}([a-z0-9_]+):\[', hs_src)
    for i in range(1, len(ev_blocks), 2):
        ek = ev_blocks[i]
        blk = ev_blocks[i + 1].split("\n  ]")[0]
        items = []
        for m in re.finditer(r'id:"([^"]+)"[^\n]*?x:(\d+),\s*y:(\d+),\s*w:(\d+),\s*h:(\d+)', blk):
            items.append((m.group(1), int(m.group(2)), int(m.group(3)), int(m.group(4)), int(m.group(5))))
        coords[ek] = items
    return coords


def render_proof_sheet(keys: list[str], canvas_images: dict[str, Image.Image], coords: dict, out_path: Path):
    tw, th = 420, 236
    cols = 4
    rows = (len(keys) + cols - 1) // cols
    sheet = Image.new("RGB", (tw * cols, th * rows), (10, 14, 20))
    for idx, sk in enumerate(keys):
        tile = canvas_images[sk].convert("RGB").resize((tw, th), Image.Resampling.LANCZOS)
        td = ImageDraw.Draw(tile)
        # 微弱 10% 校對格線刻度（只畫在邊緣不干擾視覺）
        for p in range(10, 100, 10):
            gx, gy = int(tw * p / 100), int(th * p / 100)
            td.line((gx, 0, gx, 6), fill=(120, 160, 180), width=1)
            td.line((gx, th - 6, gx, th), fill=(120, 160, 180), width=1)
            td.line((0, gy, 6, gy), fill=(120, 160, 180), width=1)
            td.line((tw - 6, gy, tw, gy), fill=(120, 160, 180), width=1)
        for hid, x, y, bw, bh in coords.get(sk, []):
            cx, cy = int(tw * x / 100), int(th * y / 100)
            rx, ry = int(tw * bw / 200), int(th * bh / 200)
            td.rectangle((cx - rx, cy - ry, cx + rx, cy + ry), outline=(255, 214, 96), width=2)
            td.ellipse((cx - 4, cy - 4, cx + 4, cy + 4), fill=(116, 234, 246))
            td.text((max(4, cx - rx), max(22, cy - ry - 12)), f"{hid}({x},{y})", fill=(255, 240, 175))
        td.rectangle((0, 0, 148, 20), fill=(10, 16, 24))
        td.text((6, 4), sk, fill=(244, 214, 134))
        sheet.paste(tile, ((idx % cols) * tw, (idx // cols) * th))
    sheet.save(out_path, format="JPEG", quality=88)
    print(f"已輸出視覺校對拼圖：{out_path} ({len(keys)} 格)")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", required=True, help="AI 生成圖所在資料夾")
    ap.add_argument("--proof-dir", default="", help="輸出全數合成畫布目測校對圖的資料夾")
    args = ap.parse_args()

    ai = find_ai_files(Path(args.src))
    print(f"偵測到 {len(ai)} 個已生成 AI 圖檔：{sorted(ai.keys())}")

    scenes_uris: dict[str, str] = {}
    canvas_images: dict[str, Image.Image] = {}

    # 1. 六座地區 16:9 搜證底圖（全部為真實 AI 水彩墨線圖！）
    region_centering = {
        "forest": (0.5, 0.72),
        "ruins": (0.5, 0.62),
        "market": (0.5, 0.68),
        "lake": (0.5, 0.5),
        "mountain": (0.5, 0.5),
        "city": (0.5, 0.5),
    }
    art_src = ART_JS.read_text(encoding="utf-8")
    for rk, cen in region_centering.items():
        p = ai[f"bg_{rk}"]
        im_full = load_base(p, centering=cen, brightness=1.0, color=1.0)
        canvas_images[rk] = im_full
        uri, sz = im_to_webp_uri(im_full, (640, 360), quality=72)
        scenes_uris[rk] = uri
        if rk in ("lake", "mountain", "city"):
            bg_uri, bg_sz = im_to_webp_uri(ImageOps.exif_transpose(Image.open(p)), (520, 520), quality=80, centering=(0.5, 0.5))
            art_src = replace_js_object_entry(art_src, r"var\s+ART_BG\s*=", rk, bg_uri)
            print(f"  [ART_BG] {rk} ({bg_sz/1024:.1f} KB)")
        print(f"  [CANVAS AI REGION] {rk} ({sz/1024:.1f} KB)")

    # 2. 全部 44 個主線事件 16:9 搜證畫布（優先真實 AI inv_<id>，其餘以真實水彩底圖暗房構圖）
    all_events = [
        "ambush", "trap", "merchant", "traveler", "runes", "disaster", "campfire",
        "liar", "faction", "rift", "echo", "altar", "crossroad", "lostpack",
        "hollow", "armory", "dicestall", "ferry", "eyrie", "belltower",
        "smith", "courier", "bridge", "pilgrims", "hermit",
        "bandits", "wolves", "revenant",
        "comp_bard", "comp_hunter", "comp_thief", "comp_mason",
        "chain_grateful", "chain_revenge", "chain_gang",
        "chain_liar2", "chain_liar3", "chain_faction2", "chain_faction3",
        "chain_echo2", "chain_amends",
        "act1", "act2", "act3",
    ]
    ai_event_keys = []
    comp_event_keys = []
    for ev in all_events:
        ai_key = f"inv_{ev}"
        if ai_key in ai:
            im = load_base(ai[ai_key], centering=(0.5, 0.5), brightness=1.0, color=1.0)
            ai_event_keys.append(ev)
            tag = "AI"
        else:
            im = compose_event_canvas(ev, ai)
            comp_event_keys.append(ev)
            tag = "DARKROOM"
        canvas_images[ev] = im
        uri, sz = im_to_webp_uri(im, (640, 360), quality=70)
        scenes_uris[ev] = uri
        print(f"  [CANVAS {tag:8s}] {ev:16s} ({sz/1024:.1f} KB)")

    # 3. 同步升級主舞台事件圖（ART_EV / ART.extra / ART.extra2），嚴格不碰酒館 27 張圖
    ev_stage_map = {
        "monster": "ambush",
        "stall": "merchant",
        "trap": "trap",
        "campfire": "campfire",
        "rift": "rift",
        "altar": "altar",
        "door": "act3",
        "disaster": "disaster",
        "crossroad": "crossroad",
        "lostpack": "lostpack",
        "runes": "runes",
        "traveler": "traveler",
    }
    for ev_key, src_ev in ev_stage_map.items():
        uri, sz = im_to_webp_uri(canvas_images[src_ev], (440, 440), quality=78, centering=(0.5, 0.5))
        art_src = replace_js_object_entry(art_src, r"var\s+ART_EV\s*=", ev_key, uri)
        print(f"  [ART_EV] {ev_key} <- {src_ev} ({sz/1024:.1f} KB)")
    ART_JS.write_text(art_src, encoding="utf-8")

    extra1_map = {
        "sc-hollow": "hollow",
        "sc-armory": "armory",
        "sc-dicestall": "dicestall",
        "sc-belltower": "belltower",
        "sc-bridge": "bridge",
        "sc-pilgrims": "pilgrims",
        "npc-ferryman": "ferry",
        "npc-courier": "courier",
        "npc-smith": "smith",
        "npc-hermit": "hermit",
        "npc-bandits": "bandits",
        "cr-chick": "eyrie",
        "cr-wolves": "wolves",
        "cr-revenant": "revenant",
    }
    extra2_map = {
        "sc-hermithut": "hermit",
        "sc-journal": "act1",
        "sc-boundary": "act2",
        "sc-lastpage": "act3",
        "npc-factioncamps": "faction",
        "npc-gang": "chain_gang",
        "npc-grateful": "chain_grateful",
        "npc-revenge": "chain_revenge",
        "npc-provocateur": "chain_faction3",
    }
    extra1_updates = {k: im_to_webp_uri(canvas_images[v], (440, 440), quality=76)[0] for k, v in extra1_map.items()}
    extra2_updates = {k: im_to_webp_uri(canvas_images[v], (440, 440), quality=76)[0] for k, v in extra2_map.items()}
    extra_src = EXTRA_JS.read_text(encoding="utf-8")
    extra_src = update_extra_json_block(extra_src, "ART.extra =", extra1_updates)
    extra_src = update_extra_json_block(extra_src, "ART.extra2=", extra2_updates)
    EXTRA_JS.write_text(extra_src, encoding="utf-8")
    print(f"  [ART.extra] 已更新 {len(extra1_updates)} 張、[ART.extra2] 已更新 {len(extra2_updates)} 張（酒館 27 張受保護未動）")

    # 4. 寫出 src/assets/eventCanvases.js（載入時自動註冊進 HOTSPOT_IMG_SLOTS.scenes）
    js_lines = [
        "/* 圖資：全主線 6 座地區 + 44 個事件專屬 16:9 水彩墨線搜證畫布（自動匯入 HOTSPOT_IMG_SLOTS.scenes）。 */",
        "(function(){",
        "  if (typeof HOTSPOT_IMG_SLOTS === \"undefined\") return;",
        "  var SCENES = " + json.dumps(scenes_uris, ensure_ascii=False) + ";",
        "  Object.keys(SCENES).forEach(function(k){ HOTSPOT_IMG_SLOTS.scenes[k] = SCENES[k]; });",
        "})();",
        "",
    ]
    CANVAS_JS.write_text("\n".join(js_lines), encoding="utf-8")
    print(f"\n寫入 {CANVAS_JS} 完成：共 {len(scenes_uris)} 張 16:9 畫布（AI 實繪 {6 + len(ai_event_keys)} 張＋純水彩暗房構圖 {len(comp_event_keys)} 張），檔案大小 {CANVAS_JS.stat().st_size/1024:.1f} KB")

    # 5. 產出全部 33 張合成畫布的目測座標校對拼圖（分 3 頁，逐張檢查實體落點）
    if args.proof_dir:
        pdir = Path(args.proof_dir)
        pdir.mkdir(parents=True, exist_ok=True)
        hs_src = (ROOT / "src" / "data" / "hotspots.js").read_text(encoding="utf-8")
        coords = parse_hotspot_coords(hs_src)
        render_proof_sheet(comp_event_keys[0:12], canvas_images, coords, pdir / "proof_comp_1.jpg")
        render_proof_sheet(comp_event_keys[12:24], canvas_images, coords, pdir / "proof_comp_2.jpg")
        render_proof_sheet(comp_event_keys[24:], canvas_images, coords, pdir / "proof_comp_3.jpg")

    # 6. 更新 art-manifest.json 紀錄已完成與待補的 AI 畫布清單
    if MANIFEST_JSON.exists():
        mf = json.loads(MANIFEST_JSON.read_text(encoding="utf-8"))
        done = set(mf.get("completed", []))
        for k in ("bg_lake", "bg_mountain", "bg_city",
                  "inv_ferry", "inv_runes", "inv_altar", "inv_eyrie", "inv_courier",
                  "inv_merchant", "inv_ambush", "inv_traveler", "inv_faction", "inv_echo", "inv_hollow"):
            if k in ai:
                done.add(k)
        mf["completed"] = sorted(done)
        mf["pending"] = [p for p in mf.get("pending", []) if p.get("key") not in done]
        mf["pendingEventCanvases"] = [f"inv_{ev}" for ev in all_events if f"inv_{ev}" not in ai]
        MANIFEST_JSON.write_text(json.dumps(mf, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"已更新 {MANIFEST_JSON}（已完成 AI 圖 {len(done)} 張；尚有 {len(mf['pendingEventCanvases'])} 張事件畫布待額度恢復後可一鍵替換）")


if __name__ == "__main__":
    main()
