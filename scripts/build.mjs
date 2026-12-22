#!/usr/bin/env node
/* 建置：從同一套 src/ 模組產出兩份自足單檔
 *   index.html     本機 server（/api/teller/*）＋ GitHub Pages BYOK
 *   web/index.html 網頁版（WebTeller）
 * 模組以 ES module 撰寫（可被 node --test 直接 import 純引擎層）；
 * 建置時移除 import/export 行，依 MANIFEST 順序串接成單一 script scope，
 * 保留既有全域名稱（存檔相容與既有回歸工具都依賴它）。
 * MANIFEST 順序即功能模組的註冊順序：資料 → 引擎 → 狀態 → 介面核心 →
 * 故事核心 → 說書人 → 故事功能層 → 找貓 → 守衛 → 開發者 → 進入點。
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

const MANIFEST = [
  'main.js',
  'core/hooks.js',
  'config/supabase.js', /* Phase 2：雲端公開設定（未填即純單機） */
  'data/character.js',
  'data/regions.js',
  'data/npcs.js',
  'data/items.js',
  'data/skills.js',
  'teller/legacyQuestIntent.js',
  'teller/rulingProtocol.js',
  'engine/customAuthority.js',
  'data/endings.js',
  'data/events.js',
  'assets/art.js',
  'engine/dice.js',
  'engine/intent.js',
  'engine/logicJudge.js',
  'engine/facts.js',
  'engine/authority.js',
  'engine/narrator.js',
  'engine/resolver.js',
  'state/storage.js',
  'state/store.js',
  'state/history.js', /* Phase 2：旅途史冊本機紀錄 */
  'state/mutations.js',
  'ui/status.js',
  'ui/stage.js',
  'ui/dialogue.js',
  'ui/choices.js',
  'ui/drawer.js',
  'ui/hall.js',
  'ui/charCreate.js',
  'ui/present.js',
  'ui/end.js',
  'ui/recap.js',
  'ui/cover.js',
  'teller/client.js',
  'story/core.js',
  'story/era.js',
  /* web build 在此插入 teller/webTeller.js */
  'teller/seat.js',
  'story/supplement.js',
  'ui/layout.js',
  'story/heal.js',
  'teller/novel.js',
  'story/conditions.js',
  'story/bridge.js',
  'story/understand.js',
  'story/voice.js',
  'teller/prompts.js',
  'teller/byok.js',
  'story/flow.js',
  'story/ledger.js',
  'story/editor.js', /* 最後一道編修：開場與結果組好後統一收尾 */
  'story/clarity.js', /* 目標看得懂：線索動作、碎片記憶、鐘聲、諾瓦與守門人 */
  'story/cast.js', /* 同一個人最多連續出現兩幕：連鎖往後挪、一般事件和後面的格子對調 */
  'story/proof.js', /* 守護者前的準備：每區三件證據、進區聽到題目、門前加值與說出答案 */
  'story/scenes.js', /* 開場與每區進場各由一處寫成完整場景，不再多層補句拼接 */
  'ui/fogText.js', /* 劇情文字從霧裡一字一字浮現，點一下整段顯示 */
  'engine/objectTransfer.js',
  'engine/worldMutations.js',
  'data/quests/cat.js',
  'quests/catFreedom.js',
  'engine/authorityIntent.js',
  'engine/authorityUniversal.js',
  'engine/authorityBalance.js',
  'quests/catActions.js',
  'engine/guard.js',
  'teller/verify.js',
  'teller/leave.js',
  'ui/spec.js',
  'assets/artExtra.js',
  'engine/settlementGuard.js',
  'state/traveler.js',
  'cloud/merge.js', /* Phase 2：純合併邏輯 */
  'cloud/supabaseClient.js', /* Phase 2：原生 fetch 的 Auth／REST 用戶端 */
  'cloud/sync.js', /* Phase 2：同步狀態機與全域 CloudSync */
  'ui/history.js', /* Phase 2：旅途史冊彈窗 */
  'ui/account.js', /* Phase 2：旅人帳號與同步合併選擇 */
  'dev/devPanel.js',
  'core/installHooks.js', /* 最後：全部 feature 模組（含 dev）載入後統一安裝 hook */
];

/* CSS 順序刻意不等於檔名字母序：mobile 早期層必須排在 hall/stage 之前，
 * stage.css 尾段是全域規格層（原 ui58，實際生效順序最後），
 * fixes.css 是第一階段修正層，排最後以同權重平手勝出。 */
const CSS_ORDER = ['tokens.css', 'base.css', 'mobile.css', 'hall.css', 'stage.css', 'fixes.css'];

function read(rel) {
  return readFileSync(join(ROOT, rel), 'utf8');
}

/* 移除 ESM import/export 行（模組間以全域名稱溝通，串接後同 scope）。
 * 只處理行首的 import ... from '...' 與 export { ... }; / export default ...;
 * export function/var/const 保留宣告本身。 */
function stripModuleSyntax(code, rel) {
  const out = [];
  for (const line of code.split('\n')) {
    if (/^\s*import\s+.*\sfrom\s+['"][^'"]+['"];?\s*$/.test(line)) continue;
    if (/^\s*import\s+['"][^'"]+['"];?\s*$/.test(line)) continue;
    if (/^\s*export\s*\{[^}]*\};?\s*$/.test(line)) continue;
    if (/^\s*export\s+default\s+/.test(line)) continue;
    out.push(line.replace(/^(\s*)export\s+(?=(function|var|let|const|class)\b)/, '$1'));
  }
  const joined = out.join('\n');
  if (/(^|\n)\s*(import|export)\s/.test(joined)) {
    throw new Error(rel + ' 仍有未處理的 import/export，請改用行首單行形式');
  }
  return joined;
}

function buildJs(web) {
  const parts = [];
  for (const rel of MANIFEST) {
    parts.push('/* ===== src/' + rel + ' ===== */\n' + stripModuleSyntax(read('src/' + rel), rel));
    if (web && rel === 'teller/client.js') {
      parts.push('/* ===== src/teller/webTeller.js（僅網頁版） ===== */\n' +
        stripModuleSyntax(read('src/teller/webTeller.js'), 'teller/webTeller.js'));
    }
  }
  return parts.join('\n');
}

function buildCss() {
  return CSS_ORDER.map((name) => '/* ===== src/styles/' + name + ' ===== */\n' + read('src/styles/' + name)).join('\n');
}

const WEB_META = '<meta name="claude:search" content="回響大陸是一款暗黑木刻塔羅風格的文字冒險，像桌上角色扮演的跑團。你捏一名旅人，在霧中的大陸擲骰、選擇或自由寫下行動，集齊碎片、接酒館委託，由說書人把結果說成故事。畫面是黑底木刻版畫與塔羅牌框。" />';

function build(web) {
  const template = read('src/index.template.html');
  const js = buildJs(web);
  /* 語法檢查：串接後整段 script 必須能解析 */
  new vm.Script('"use strict";\n' + js, { filename: web ? 'web/index.html<script>' : 'index.html<script>' });
  const html = template
    .replace('{{WEB_META}}', web ? '    ' + WEB_META + '\n    ' : '')
    .replace('{{CSS}}', () => buildCss())
    .replace('{{JS}}', () => js);
  if (html.includes('{{')) throw new Error('模板仍有未替換的佔位符');
  const out = web ? join(ROOT, 'web/index.html') : join(ROOT, 'index.html');
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, html);
  console.log((web ? 'web/index.html' : 'index.html') + '  ' + html.length + ' chars  ' + html.split('\n').length + ' lines');
}

build(false);
build(true);
console.log('build ok');
