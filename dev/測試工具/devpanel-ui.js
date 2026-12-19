// 開發者工具（?dev=1）流程檢查（jsdom；無真 layout，寬度、溢位與截圖需真瀏覽器）
// 用法：node dev/測試工具/devpanel-ui.js [index.html|web/index.html]（不帶參數兩份都跑）
// 檢查：非 dev 網址零節點；dev 網址的快捷列／浮動鈕／彈窗；一鍵開局直達第 1 幕與各跳轉；
//       全程（含結算）正式 meta／圖鑑／史冊／存檔四個鍵不變；抽屜只剩一顆開啟鈕；dev CSS 宣告值。
const fs = require('fs'), path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');
const ROOT = path.join(__dirname, '..', '..');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
const check = (n, c, x) => { c ? pass++ : fail++; console.log((c ? 'ok  ' : 'FAIL ') + n + (c ? '' : ' :: ' + (x || ''))); };
const FORMAL = ['huixiang_meta_v1', 'huixiang_codex_v1', 'huixiang_runs_v1', 'huixiang_save_v2', 'huixiang_prev_v1'];

async function open(file, search) {
  const dom = new JSDOM(fs.readFileSync(file, 'utf8'), {
    runScripts: 'dangerously', pretendToBeVisual: true,
    url: 'https://zde47.github.io/huixiang/' + search, virtualConsole: new VirtualConsole(),
    beforeParse(w) {
      w.matchMedia = q => ({ matches: false, media: q, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
      w.Element.prototype.scrollIntoView = function () {}; w.scrollTo = () => {};
      if (w.HTMLMediaElement) w.HTMLMediaElement.prototype.play = () => Promise.resolve();
      w.fetch = () => Promise.reject(new Error('offline'));
      /* 正式資料：已成長旅人、進行中存檔、一筆史冊、圖鑑 */
      w.localStorage.setItem('huixiang_meta_v1', JSON.stringify({ v: 1, travelers: [{ id: 't-real', name: '正式旅人', bg: '書店店員',
        avatar: 'student', stats: { 力: 14, 敏: 10, 智: 10, 魅: 10, 感: 12 }, traits: [], level: 4, xp: 3, skills: [], grown: true }],
        activeId: 't-real', safebox: { cap: 4, items: [] }, grace: 7, graceEarned: 9, queue: [{ name: '藥水', from: 'safebox' }], quests: {} }));
      w.localStorage.setItem('huixiang_runs_v1', JSON.stringify([{ clientRunId: 'real-1', endedAt: '2026-12-01T00:00:00Z', devDirty: false }]));
      w.localStorage.setItem('huixiang_prev_v1', JSON.stringify({ identity: '正式旅人', ending: '平靜歸還' }));
      w.localStorage.setItem('huixiang_codex_v1', JSON.stringify({ endings: { 'return-calm': true }, npcs: {}, guardians: {}, regions: {}, runs: 1, bestScore: 10, bestGrade: 'C' }));
    }
  });
  await sleep(900);
  return dom;
}
const formal = w => JSON.stringify(FORMAL.map(k => w.localStorage.getItem(k)));

async function run(file) {
  const tag = path.relative(ROOT, file);
  /* 非 dev 網址 */
  {
    const dom = await open(file, '?seed=1');
    const w = dom.window, d = w.document;
    check(tag + ' 非 dev：沒有快捷列', d.querySelectorAll('.dev-quickbar').length === 0);
    check(tag + ' 非 dev：沒有浮動鈕與彈窗', !d.getElementById('dev-fab') && !d.getElementById('dev-modal'));
    check(tag + ' 非 dev：抽屜 dev 區隱藏且為空', d.getElementById('dev-wrap').hidden && d.getElementById('dev-wrap').children.length === 0);
    check(tag + ' 非 dev：devQuickStart 不動作', w.eval('devQuickStart("act1")') === false && w.eval('S') === null);
    w.close();
  }
  /* dev 網址 */
  const dom = await open(file, '?dev=1');
  const w = dom.window, d = w.document, ev = js => w.eval(js);
  const before = formal(w);
  const homeBar = d.querySelector('#view-home > .dev-quickbar'), startBar = d.querySelector('#view-start > .dev-quickbar');
  check(tag + ' 封面頂部快捷列', !!homeBar && d.getElementById('view-home').firstElementChild === homeBar);
  check(tag + ' 大廳頂部快捷列', !!startBar && d.getElementById('view-start').firstElementChild === startBar);
  const labels = homeBar ? [...homeBar.querySelectorAll('button')].map(b => b.textContent) : [];
  check(tag + ' 快捷列五顆按鈕', JSON.stringify(labels) === JSON.stringify(['⚡ Dev 一鍵開局', '區 2', '區 3', '守護者', '歸還之門']), labels.join('|'));
  check(tag + ' 浮動鈕「Dev 工具」', d.getElementById('dev-fab') && d.getElementById('dev-fab').textContent === 'Dev 工具');
  check(tag + ' 彈窗預設關閉', d.getElementById('dev-modal').hidden === true);

  /* 封面一鍵開局：不經大廳、創角、召喚 */
  homeBar.querySelector('[data-dev-quick="act1"]').click();
  await sleep(400);
  check(tag + ' 一鍵開局直達遊戲畫面', !d.getElementById('view-game').hidden && d.getElementById('view-summon').hidden && d.getElementById('view-home').hidden);
  check(tag + ' 標記 devDirty', ev('S.devDirty') === true);
  check(tag + ' 沙盒旅人、平均屬性', ev('S.travelerId') === 'dev-sandbox' && ev('JSON.stringify(S.stats)') === JSON.stringify({ 力: 11, 敏: 11, 智: 12, 魅: 11, 感: 11 }) && ev('S.level') === 1);
  /* presentEvent 呈現後 schedIdx 前進一格；第 1 幕＝目前事件就是排程第一格、尚未用掉回合 */
  check(tag + ' 第 1 幕', ev('S.turnsUsed') === 0 && ev('S.regionIdx') === 0 && ev('S.current.skel.id') === ev('S.schedule[0].skel'),
    ev('JSON.stringify([S.turnsUsed, S.schedIdx, S.current && S.current.skel.id])'));
  check(tag + ' 開局後正式鍵不變', formal(w) === before);

  /* 浮動鈕開彈窗 */
  d.getElementById('dev-fab').click(); await sleep(50);
  const modal = d.getElementById('dev-modal');
  check(tag + ' 彈窗開啟', !modal.hidden);
  check(tag + ' 兩欄：左控制右狀態', modal.querySelectorAll('.dev-modal-body > .dev-col').length === 2 &&
    !!modal.querySelector('.dev-col:first-child #dev-controls #dev-diag-out') && !!modal.querySelector('.dev-col:last-child #dev-state') && !!modal.querySelector('.dev-col:last-child #dev-log'));
  let ws = null; try { ws = JSON.parse(d.getElementById('dev-state').textContent); } catch (e) {}
  check(tag + ' World State 是當局 JSON', ws && ws.seed === ev('S.seed') && ws.traveler_id === 'dev-sandbox');
  check(tag + ' 決策軌跡有內容', d.getElementById('dev-log').textContent.length > 10);
  check(tag + ' 本局按鈕可用', [...modal.querySelectorAll('[data-needs-run]')].every(b => !b.disabled));

  /* CSS 宣告值（jsdom 不評估 @media，這裡量的是桌機規則） */
  const cs = el => w.getComputedStyle(el);
  const row = modal.querySelector('#dev-controls .dev-row');
  check(tag + ' .dev-row 為 flex wrap', cs(row).display === 'flex' && cs(row).flexWrap === 'wrap', cs(row).display + '/' + cs(row).flexWrap);
  const btn = modal.querySelector('[data-dev-region="1"]');
  check(tag + ' 控制鈕不再整行 100%', cs(btn).width !== '100%' && cs(btn).minHeight === '44px' && cs(btn).minWidth === '44px', cs(btn).width + ' ' + cs(btn).minHeight);
  const inp = d.getElementById('dev-diag-input');
  check(tag + ' 輸入框深色主題、44px', cs(inp).minHeight === '44px' && /15, 28, 21|#0f1c15/i.test(cs(inp).backgroundColor), cs(inp).backgroundColor);
  const pre = d.getElementById('dev-state');
  check(tag + ' 狀態字級 .9rem、限高 min(50vh, 460px)', cs(pre).fontSize === '.9rem' || cs(pre).fontSize === '0.9rem' || cs(pre).fontSize === '14.4px', cs(pre).fontSize);
  check(tag + ' 狀態限高', /min\(50vh,\s*460px\)/.test(cs(pre).maxHeight), cs(pre).maxHeight);
  check(tag + ' 彈窗寬 min(900px, 94vw)', /min\(900px,\s*94vw\)/.test(cs(modal.querySelector('.dev-modal-card')).width), cs(modal.querySelector('.dev-modal-card')).width);
  check(tag + ' 數值增減為格線', cs(modal.querySelector('.dev-adj')).display === 'grid');

  /* 本局跳轉、數值、d20、診斷 */
  modal.querySelector('[data-dev-region="2"]').click(); await sleep(200);
  check(tag + ' 跳區 2 並關閉彈窗', ev('S.regionIdx') === 1 && modal.hidden);
  d.getElementById('dev-fab').click(); await sleep(50);
  const gold0 = ev('S.gold');
  modal.querySelector('[data-dev-adj="gold:1"]').click();
  check(tag + ' 金幣＋', ev('S.gold') === gold0 + 1);
  modal.querySelector('[data-dev-d20="20"]').click();
  check(tag + ' 強制 d20', ev('S._devForceD20') === 20);
  d.getElementById('dev-diag-input').value = '我仔細觀察四周';
  modal.querySelector('[data-dev-diag="1"]').click();
  check(tag + ' 意圖診斷輸出', /"intent"/.test(d.getElementById('dev-diag-out').textContent));
  d.querySelector('#dev-modal .dev-close').click();
  check(tag + ' ✕ 關閉', modal.hidden);

  /* 抽屜：只剩一顆開啟鈕 */
  const wrap = d.getElementById('dev-wrap');
  check(tag + ' 抽屜 dev 區只剩開啟鈕', !wrap.hidden && wrap.children.length === 1 && wrap.textContent.trim() === '開啟寬版開發者面板' && !d.querySelector('#drawer #dev-state'));
  d.getElementById('dev-open-wide').click(); await sleep(50);
  check(tag + ' 抽屜鈕開啟寬版彈窗', !modal.hidden);

  /* 彈窗內一鍵開局：區 3、守護者、歸還之門 */
  modal.querySelector('.dev-quick [data-dev-quick="region3"]').click(); await sleep(300);
  check(tag + ' 一鍵區 3', ev('S.regionIdx') === 2 && ev('S.devDirty') === true && modal.hidden);
  startBar.querySelector('[data-dev-quick="guardian"]').click(); await sleep(300);
  check(tag + ' 一鍵守護者', ev('S.phase') === 'guardian' && ev('S.devDirty') === true, ev('S.phase'));
  startBar.querySelector('[data-dev-quick="gate"]').click(); await sleep(300);
  check(tag + ' 一鍵歸還之門', ev('S.shards') >= 3 && ev('S.devDirty') === true && !d.getElementById('view-game').hidden, ev('S.phase'));

  /* 結算：主試煉結局走完 endRun */
  ev('saveGame(); syncTravelerFromRun(); endRun("lost-hp"); 1'); await sleep(600);
  check(tag + ' dev 局結算只進記憶體史冊', ev('RunHistory.devRuns().length') >= 1 && ev('RunHistory.devRuns()[0].devDirty') === true);
  check(tag + ' 全程正式 meta／圖鑑／史冊／存檔／上一位旅人不變', formal(w) === before);
  w.close();
}

(async () => {
  const files = process.argv[2] ? [path.resolve(process.argv[2])] : [path.join(ROOT, 'index.html'), path.join(ROOT, 'web', 'index.html')];
  for (const f of files) await run(f);
  console.log('\ndevpanel-ui: ' + pass + '/' + (pass + fail));
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
