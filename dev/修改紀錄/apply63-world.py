#!/usr/bin/env python3
"""v63-world：新世界觀（現代雨夜白霧遺憾）＋全事件大家來找碴線索尋找系統＋水彩墨線美術與 50 張 16:9 搜證畫布。
兩份 html（index.html、web/index.html）從模組化 src/ 同步建置，版號維持 v63；酒館模式（4 件委託與 27 張受保護圖資）完整保留。
冪等：重複執行僅驗證模組完整度、確保 build.mjs 清單齊全、同步重建兩份 html 並執行單元測試，不會重複注入。"""
import argparse
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]

VERSION = "v63"
TARGET_HTMLS = ["index.html", "web/index.html"]

# 依載入順序必須存在於 scripts/build.mjs MANIFEST 的新模組
MANIFEST_REQUIRED = [
    ("data/hotspots.js", "data/events.js"),
    ("assets/hotspotArt.js", "assets/art.js"),
    ("assets/eventCanvases.js", "assets/hotspotArt.js"),
    ("ui/hotspots.js", "ui/stage.js"),
    ("ui/battleFx.js", "ui/hotspots.js"),
]

# 本次改版新增檔案（線索系統、畫布圖資、美術匯入與合成腳本）
ADDED_FILES = [
    "src/data/hotspots.js",
    "src/assets/hotspotArt.js",
    "src/assets/eventCanvases.js",
    "src/ui/hotspots.js",
    "src/ui/battleFx.js",
    "scripts/import-art.py",
    "scripts/build-event-canvases.py",
    "scripts/art-manifest.json",
]

# 本次改版異動檔案（新世界觀、視覺風格、線索整合、說書人規則與測試）
MODIFIED_FILES = [
    # 進入點、模板與建置
    "src/main.js",
    "src/index.template.html",
    "scripts/build.mjs",
    # 純資料層（新世界觀與事件）
    "src/data/character.js",
    "src/data/regions.js",
    "src/data/npcs.js",
    "src/data/items.js",
    "src/data/skills.js",
    "src/data/endings.js",
    "src/data/events.js",
    # 美術圖資（嚴格保護酒館 27 張）
    "src/assets/art.js",
    "src/assets/artExtra.js",
    # 規則引擎層
    "src/engine/intent.js",
    "src/engine/logicJudge.js",
    "src/engine/facts.js",
    "src/engine/authority.js",
    "src/engine/narrator.js",
    "src/engine/resolver.js",
    "src/engine/guard.js",
    "src/engine/settlementGuard.js",
    # 狀態與存檔層
    "src/state/store.js",
    "src/state/storage.js",
    "src/state/mutations.js",
    "src/state/traveler.js",
    # 故事流程層
    "src/story/core.js",
    "src/story/era.js",
    "src/story/conditions.js",
    "src/story/bridge.js",
    "src/story/voice.js",
    "src/story/flow.js",
    "src/story/ledger.js",
    "src/story/supplement.js",
    "src/story/understand.js",
    "src/story/heal.js",
    # 介面、樣式與開發面板
    "src/ui/cover.js",
    "src/ui/charCreate.js",
    "src/ui/hall.js",
    "src/ui/status.js",
    "src/ui/stage.js",
    "src/ui/dialogue.js",
    "src/ui/choices.js",
    "src/ui/present.js",
    "src/ui/drawer.js",
    "src/ui/end.js",
    "src/ui/recap.js",
    "src/ui/account.js",
    "src/ui/history.js",
    "src/ui/spec.js",
    "src/dev/devPanel.js",
    "src/styles/base.css",
    "src/styles/hall.css",
    "src/styles/stage.css",
    # 說書人與伺服器
    "src/teller/prompts.js",
    "src/teller/webTeller.js",
    "src/teller/client.js",
    "src/teller/verify.js",
    "server.js",
    # 測試
    "tests/engine.test.mjs",
]

ALL_6_REGIONS = ["forest", "ruins", "market", "lake", "mountain", "city"]

ALL_44_EVENTS = [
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

# 酒館模式受保護圖資（絕不覆寫）
TAVERN_PROTECTED = {
    "cr-cat", "cr-dog", "cr-slime", "cr-bees", "cr-puppies",
    "cr-slimebig", "cr-slimecore", "cr-slimegroup",
    "npc-aling", "npc-farmer", "npc-fishvendor", "npc-herbalist",
    "npc-oldwoman", "npc-retired", "npc-impostor", "npc-picker",
    "sc-farm", "sc-herbfield", "sc-tavern", "sc-warehouse",
    "sc-bellgrass", "sc-bluedoor", "sc-catinvestigate",
    "sc-grayalley", "sc-grayrain", "sc-herbmist", "sc-warehousein",
}


def verify_files_exist() -> None:
    missing = [rel for rel in ADDED_FILES + MODIFIED_FILES if not (ROOT / rel).exists()]
    assert not missing, f"缺少必要檔案：{missing}"


def ensure_build_manifest(check_only: bool) -> list[str]:
    """確保 scripts/build.mjs 的 MANIFEST 包含線索與畫布模組（冪等）。"""
    p = ROOT / "scripts/build.mjs"
    src = p.read_text(encoding="utf-8")
    inserted = []
    for mod, after in MANIFEST_REQUIRED:
        token = f"'{mod}',"
        if token in src:
            continue
        anchor = f"'{after}',"
        assert anchor in src, f"scripts/build.mjs 找不到錨點 {anchor}"
        if not check_only:
            src = src.replace(anchor, f"{anchor}\n  {token}", 1)
        inserted.append(mod)
    if inserted and not check_only:
        p.write_text(src, encoding="utf-8")
    return inserted


def verify_world_and_hotspots() -> dict[str, int]:
    """檢查新世界觀資料、77 個線索物件、50 張畫布、禁詞過濾與酒館 27 張受保護圖資。"""
    hs_src = (ROOT / "src/data/hotspots.js").read_text(encoding="utf-8")
    for rk in ALL_6_REGIONS:
        assert re.search(rf"\b{rk}:\{{\s*id:\"relic_{rk}\"", hs_src), f"hotspots.js 缺少地區遺物：{rk}"
    for ev in ALL_44_EVENTS:
        assert re.search(rf"\n\s{{2}}{re.escape(ev)}:\[", hs_src), f"hotspots.js 缺少事件線索：{ev}"
    hotspot_ids = re.findall(r'id:"([^"]+)"', hs_src)

    art_svg_src = (ROOT / "src/assets/hotspotArt.js").read_text(encoding="utf-8")
    missing_svgs = [hid for hid in hotspot_ids if f"{hid}:" not in art_svg_src]
    assert not missing_svgs, f"hotspotArt.js 缺少 SVG 物件圖層：{missing_svgs}"

    canvas_src = (ROOT / "src/assets/eventCanvases.js").read_text(encoding="utf-8")
    m = re.search(r"var SCENES = (\{.*?\});", canvas_src, re.S)
    assert m, "eventCanvases.js 找不到 SCENES 物件"
    scenes = json.loads(m.group(1))
    expected_scenes = set(ALL_6_REGIONS + ALL_44_EVENTS)
    assert set(scenes.keys()) == expected_scenes, (
        f"eventCanvases.js 畫布鍵值不符：缺 {sorted(expected_scenes - set(scenes))}、"
        f"多 {sorted(set(scenes) - expected_scenes)}"
    )

    # 驗證酒館 27 張圖資完好存在
    extra_src = (ROOT / "src/assets/artExtra.js").read_text(encoding="utf-8")
    tavern_present = sum(1 for k in TAVERN_PROTECTED if f'"{k}": "data:image/' in extra_src or f'"{k}":"data:image/' in extra_src)
    assert tavern_present == len(TAVERN_PROTECTED), (
        f"artExtra.js 酒館受保護圖資缺漏（實有 {tavern_present} / {len(TAVERN_PROTECTED)}）"
    )

    # 驗證玩家可見模板不含舊稱禁詞
    tpl = (ROOT / "src/index.template.html").read_text(encoding="utf-8")
    assert "主神" not in tpl, "src/index.template.html 不得出現禁詞「主神」"

    # 驗證新世界觀核心常數
    ch_src = (ROOT / "src/data/character.js").read_text(encoding="utf-8")
    for token in ("IDENTITIES", "SOUL_QUESTIONS", "ECHO_CARDS", "CROSSING_ORIGINS", "REACTIONS"):
        assert token in ch_src, f"src/data/character.js 缺少 {token}"

    return {
        "regions": len(ALL_6_REGIONS),
        "events": len(ALL_44_EVENTS),
        "hotspots": len(hotspot_ids),
        "canvases": len(scenes),
        "tavern_protected": tavern_present,
    }


def rebuild_art_if_requested(art_dir: str) -> None:
    cmd = [sys.executable, str(ROOT / "scripts/build-event-canvases.py"), "--src", art_dir]
    subprocess.run(cmd, cwd=ROOT, check=True)


def run_build() -> None:
    subprocess.run(["node", str(ROOT / "scripts/build.mjs")], cwd=ROOT, check=True)


def verify_html_bundles() -> None:
    for rel in TARGET_HTMLS:
        p = ROOT / rel
        html = p.read_text(encoding="utf-8")
        assert f'GAME_VERSION = "{VERSION}"' in html, f"{rel} 版號異常（預期 {VERSION}）"
        for marker in ("EVENT_HOTSPOTS", "HOTSPOT_IMG_SLOTS", "investigate-modal", "TAVERN_QUESTS", "IDENTITIES"):
            assert marker in html, f"{rel} 缺少核心標記：{marker}"
        assert "{{" not in html, f"{rel} 殘留未替換模板佔位符"
        print(f"{rel}: 已同步 v63-world（{len(html)} 字元），版號 {VERSION}")


def run_tests() -> None:
    subprocess.run(["node", "--test", "tests/engine.test.mjs", "tests/phase2.test.mjs", "tests/devtools.test.mjs"], cwd=ROOT, check=True)


def main() -> None:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(line_buffering=True)
    ap = argparse.ArgumentParser(description="v63-world 新世界觀與線索尋找系統建檔／同步套用腳本")
    ap.add_argument("--art-dir", default="", help="選填：指定 AI 實圖資料夾，先重建 50 張畫布與主舞台圖資再建置")
    ap.add_argument("--check-only", action="store_true", help="僅檢查檔案與規則完整度，不重寫建置產物")
    ap.add_argument("--skip-test", action="store_true", help="略過 node --test 單元測試")
    args = ap.parse_args()

    verify_files_exist()
    inserted = ensure_build_manifest(check_only=args.check_only)
    if inserted:
        print(f"scripts/build.mjs: {'待補入' if args.check_only else '已補入'} MANIFEST 模組 {inserted}")
    else:
        print("scripts/build.mjs: MANIFEST 已同步（含 hotspots／hotspotArt／eventCanvases）")

    if args.art_dir and not args.check_only:
        rebuild_art_if_requested(args.art_dir)

    stats = verify_world_and_hotspots()
    print(
        f"檢核通過：{stats['regions']} 座現代地區、{stats['events']} 個主線事件、"
        f"{stats['hotspots']} 個線索物件、{stats['canvases']} 張 16:9 搜證畫布、"
        f"酒館受保護圖資 {stats['tavern_protected']}/27 張。"
    )

    if not args.check_only:
        run_build()
    verify_html_bundles()

    if not args.skip_test:
        run_tests()

    print(f"完成。版號維持 {VERSION}，未推送。")


if __name__ == "__main__":
    main()
