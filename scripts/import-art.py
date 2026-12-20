#!/usr/bin/env python3
"""
將新世界觀插畫（.jpg / .png / .webp）依對應規格裁切縮放並轉為 WebP data URI，
安全寫入 src/assets/art.js 與 src/assets/artExtra.js。
嚴格保護酒館模式專用的 27 張圖資，絕不覆寫。

用法：
  python scripts/import-art.py --src <圖片資料夾> [--derive-hall]
"""
import argparse
import base64
import io
import json
import os
import re
from pathlib import Path
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent
ART_JS = ROOT / "src" / "assets" / "art.js"
EXTRA_JS = ROOT / "src" / "assets" / "artExtra.js"

# 酒館模式專用 27 張圖資：鎖定保護，絕不覆寫
TAVERN_PROTECTED = {
    "cr-cat", "cr-dog", "cr-slime", "cr-bees", "cr-puppies",
    "cr-slimebig", "cr-slimecore", "cr-slimegroup",
    "npc-aling", "npc-farmer", "npc-fishvendor", "npc-herbalist",
    "npc-oldwoman", "npc-retired", "npc-impostor", "npc-picker",
    "sc-farm", "sc-herbfield", "sc-tavern", "sc-warehouse",
    "sc-bellgrass", "sc-bluedoor", "sc-catinvestigate",
    "sc-grayalley", "sc-grayrain", "sc-herbmist", "sc-warehousein",
}

ART_EXTRA_KEYS = {
    "comp-loen", "comp-sal", "comp-qike", "comp-duo", "comp-scout",
    "cr-vine", "cr-automaton", "cr-ashrat", "cr-mirror", "cr-golem",
    "cr-drowned", "cr-wolves", "cr-revenant", "cr-chick",
    "npc-ferryman", "npc-bandits", "npc-courier", "npc-debt",
    "npc-envoys", "npc-hermit", "npc-huiya", "npc-smith",
    "sc-armory", "sc-belltower", "sc-bridge", "sc-dicestall",
    "sc-hollow", "sc-pilgrims",
}

ART_EXTRA2_KEYS = {
    "sc-hall", "sc-enddesk", "sc-endstay", "sc-endlosttime",
    "sc-era-past", "sc-era-mirror", "sc-hermithut",
    "sc-journal", "sc-boundary", "sc-lastpage",
    "era-nova-young", "era-nova-mirror",
    "era-rim-young", "era-rim-mirror",
    "era-kain-young", "era-kain-mirror",
    "id-thiefking", "id-swordsman", "id-orator", "id-doctor",
    "id-captain", "id-gatekeeper", "id-shadow",
    "npc-alleyold", "npc-crossroadguide", "npc-factioncamps",
    "npc-gang", "npc-grateful", "npc-packowner",
    "npc-provocateur", "npc-revenge",
}

NPC_ALIASES = {
    "jianglai": "nova", "nova": "nova",
    "xiaoman": "rim", "rim": "rim",
    "lin": "kain", "kain": "kain",
}

EV_KEYS = {
    "monster", "stall", "trap", "campfire", "rift", "altar",
    "door", "disaster", "crossroad", "lostpack", "runes", "traveler",
}

REGION_KEYS = {"forest", "ruins", "market", "lake", "mountain", "city"}


def to_webp_uri(path: Path, size: tuple[int, int], quality: int = 82, centering=(0.5, 0.38)) -> tuple[str, int]:
    with Image.open(path) as im:
        im = ImageOps.exif_transpose(im).convert("RGB")
        im = ImageOps.fit(im, size, method=Image.Resampling.LANCZOS, centering=centering)
        buf = io.BytesIO()
        im.save(buf, format="WEBP", quality=quality, method=6)
        raw = buf.getvalue()
        b64 = base64.b64encode(raw).decode("ascii")
        return f"data:image/webp;base64,{b64}", len(raw)


def normalize_stem(filename: str) -> str:
    stem = Path(filename).stem.lower()
    # 移除 Nano Banana 自動附加的時間戳尾碼，例如 _1797684497384
    stem = re.sub(r"_\d{10,16}$", "", stem)
    return stem


def replace_js_object_entry(src: str, block_header: str, key: str, data_uri: str, allow_insert: bool = False) -> str:
    m_start = re.search(block_header, src)
    if not m_start:
        raise RuntimeError(f"找不到區塊：{block_header}")
    brace_open = src.find("{", m_start.start())
    # 找配對的 }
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
    if end < 0:
        raise RuntimeError(f"區塊括號未閉合：{block_header}")
    block = src[brace_open:end + 1]
    pat = re.compile(rf'(\b{re.escape(key)}\s*:\s*)"data:image/[^"]+"')
    if pat.search(block):
        new_block = pat.sub(lambda m: m.group(1) + f'"{data_uri}"', block, count=1)
        return src[:brace_open] + new_block + src[end + 1:]
    if allow_insert:
        insert_pos = end
        # 檢查前一個非空白字元是否需要補逗號
        j = insert_pos - 1
        while j > brace_open and src[j].isspace():
            j -= 1
        comma = "," if src[j] not in "{," else ""
        addition = f'{comma}\n  {key}:"{data_uri}"\n'
        return src[:j + 1] + addition + src[end:]
    raise RuntimeError(f"在 {block_header} 中找不到鍵值 {key}")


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


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", required=True, help="包含待匯入插畫的資料夾")
    ap.add_argument("--derive-hall", action="store_true", help="若無獨立 sc-hall，改由 cover 裁切霧的邊緣大廳橫幅")
    args = ap.parse_args()

    src_dir = Path(args.src)
    files = sorted([p for p in src_dir.iterdir() if p.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp"}])

    art_src = ART_JS.read_text(encoding="utf-8")
    extra_src = EXTRA_JS.read_text(encoding="utf-8")
    extra1_updates = {}
    extra2_updates = {}
    imported = []
    cover_path = None

    for p in files:
        stem = normalize_stem(p.name)
        if stem in TAVERN_PROTECTED:
            print(f"  [PROTECTED] 跳過酒館圖資：{p.name}")
            continue

        if stem == "desk":
            uri, kb = to_webp_uri(p, (1280, 800), quality=82, centering=(0.5, 0.5))
            art_src = replace_js_object_entry(art_src, r"var\s+ART\s*=", "desk", uri)
            imported.append(("ART.desk", kb))
        elif stem == "cover":
            cover_path = p
            uri, kb = to_webp_uri(p, (768, 1056), quality=82, centering=(0.5, 0.5))
            art_src = replace_js_object_entry(art_src, r"var\s+ART\s*=", "cover", uri)
            imported.append(("ART.cover", kb))
        elif stem == "endlost":
            uri, kb = to_webp_uri(p, (640, 418), quality=82, centering=(0.5, 0.5))
            art_src = replace_js_object_entry(art_src, r"var\s+ART\s*=", "endLost", uri)
            imported.append(("ART.endLost", kb))
        elif stem.startswith("bg_") and stem[3:] in REGION_KEYS:
            rk = stem[3:]
            uri, kb = to_webp_uri(p, (520, 520), quality=82, centering=(0.5, 0.5))
            art_src = replace_js_object_entry(art_src, r"var\s+ART_BG\s*=", rk, uri)
            imported.append((f"ART_BG.{rk}", kb))
        elif stem.startswith("guard_") and stem[6:] in REGION_KEYS:
            rk = stem[6:]
            uri, kb = to_webp_uri(p, (440, 440), quality=82, centering=(0.5, 0.35))
            art_src = replace_js_object_entry(art_src, r"var\s+ART_GUARDIAN\s*=", rk, uri)
            imported.append((f"ART_GUARDIAN.{rk}", kb))
        elif stem.startswith("char_"):
            ck = stem[5:]
            uri, kb = to_webp_uri(p, (440, 440), quality=82, centering=(0.5, 0.25))
            art_src = replace_js_object_entry(art_src, r"var\s+ART_CHAR\s*=", ck, uri, allow_insert=True)
            if ck == "student_m":
                art_src = replace_js_object_entry(art_src, r"var\s+ART_CHAR\s*=", "student", uri)
            imported.append((f"ART_CHAR.{ck}", kb))
        elif stem.startswith("npc_") and stem[4:] in NPC_ALIASES:
            nk = NPC_ALIASES[stem[4:]]
            uri, kb = to_webp_uri(p, (440, 440), quality=82, centering=(0.5, 0.25))
            art_src = replace_js_object_entry(art_src, r"var\s+ART_NPC\s*=", nk, uri)
            imported.append((f"ART_NPC.{nk}", kb))
        elif stem.startswith("ev_") and stem[3:] in EV_KEYS:
            ek = stem[3:]
            uri, kb = to_webp_uri(p, (440, 440), quality=82, centering=(0.5, 0.45))
            art_src = replace_js_object_entry(art_src, r"var\s+ART_EV\s*=", ek, uri)
            imported.append((f"ART_EV.{ek}", kb))
        else:
            dash_key = stem.replace("_", "-")
            if dash_key in ART_EXTRA_KEYS:
                uri, kb = to_webp_uri(p, (520, 520), quality=80, centering=(0.5, 0.35))
                extra1_updates[dash_key] = uri
                imported.append((f"ART.extra.{dash_key}", kb))
            elif dash_key in ART_EXTRA2_KEYS:
                uri, kb = to_webp_uri(p, (440, 440), quality=80, centering=(0.5, 0.35))
                extra2_updates[dash_key] = uri
                imported.append((f"ART.extra2.{dash_key}", kb))

    if args.derive_hall and "sc-hall" not in extra2_updates and cover_path is not None:
        uri, kb = to_webp_uri(cover_path, (520, 320), quality=82, centering=(0.5, 0.62))
        extra2_updates["sc-hall"] = uri
        imported.append(("ART.extra2.sc-hall (derived from cover)", kb))

    ART_JS.write_text(art_src, encoding="utf-8")
    if extra1_updates:
        extra_src = update_extra_json_block(extra_src, "ART.extra =", extra1_updates)
    if extra2_updates:
        extra_src = update_extra_json_block(extra_src, "ART.extra2=", extra2_updates)
    if extra1_updates or extra2_updates:
        EXTRA_JS.write_text(extra_src, encoding="utf-8")

    print(f"成功匯入 {len(imported)} 張新世界觀 WebP 圖資：")
    for name, b in imported:
        print(f"  - {name:<42} {b/1024:5.1f} KB")


if __name__ == "__main__":
    main()
