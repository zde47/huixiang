// Phase 2 介面與流程檢查（jsdom；無真 layout，寬度溢位與截圖需真瀏覽器）
// 用法：node dev/測試工具/phase2-ui.js [index.html|web/index.html]
// 檢查：大廳 9 格（桌機 3×3）＋帳號列、主試煉結算寫入旅途史冊、devDirty 不寫、找貓結算寫入且只記一次、
//       史冊篩選與細節、帳號彈窗降級、開機不發雲端請求。
const fs = require('fs'), path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');
const ROOT = path.join(__dirname, '..', '..');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
const check = (n, c, x) => { c ? pass++ : fail++; console.log((c ? 'ok  ' : 'FAIL ') + n + (c ? '' : ' :: ' + (x || ''))); };

async function run(file, width) {
  const web = /web[\\/]index\.html$/.test(file);
  const calls = [];
  const dom = new JSDOM(fs.readFileSync(file, 'utf8'), {
    runScripts: 'dangerously', pretendToBeVisual: true,
    url: 'https://zde47.github.io/huixiang/', virtualConsole: new VirtualConsole(),
    beforeParse(w) {
      Object.defineProperty(w, 'innerWidth', { value: width, configurable: true });
      w.matchMedia = q => { const m = /max-width:(\d+)px/.exec(q);
        return { matches: m ? width <= +m[1] : false, media: q, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} }; };
      w.Element.prototype.scrollIntoView = function () {}; w.scrollTo = () => {};
      if (w.HTMLMediaElement) w.HTMLMediaElement.prototype.play = () => Promise.resolve();
      w.fetch = (u) => { calls.push(String(u)); return Promise.reject(new Error('offline')); };
    }
  });
  const w = dom.window, ev = js => w.eval(js);
  await sleep(900);
  const tag = path.basename(path.dirname(file)) + '/' + path.basename(file) + '@' + width;
  const icons = ev('document.querySelectorAll("#view-start .hall-icons > .hall-icon").length');
  check(tag + ' 大廳 9 格圖示（含說書人之席；桌機 3×3）', icons === 9, icons);
  /* jsdom 不評估 @media，欄數以樣式文字檢查；實際 cascade 由 css-snapshot.js 驗 */
  const css = ev('Array.prototype.map.call(document.querySelectorAll("style"),function(e){return e.textContent;}).join("")');
  check(tag + ' 圖示欄數規則：桌機 3 欄、手機 2 欄', /#view-start \.hall-icons\{grid-template-columns:repeat\(3,minmax\(0,1fr\)\)\}[\s\S]*@media \(max-width:640px\)\{\nhtml body #view-start \.hall-icons\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)\}/.test(css));
  check(tag + ' 旅途史冊與旅人帳號入口', ev('!!document.getElementById("btn-history") && !!document.getElementById("btn-account")'));
  check(tag + ' 開機不發雲端請求', !calls.some(u => /supabase/.test(u)), calls.join(','));
  const sub = ev('document.getElementById("account-sub").textContent');
  check(tag + ' 帳號狀態文字', web ? /網頁版/.test(sub) : /未登入/.test(sub), sub);
  const mh = sel => ev(`(function(){var e=document.querySelector(${JSON.stringify(sel)});return e?getComputedStyle(e).minHeight:"none";})()`);
  check(tag + ' 帳號列觸控高度 >=44px', parseFloat(mh('#btn-account')) >= 44, mh('#btn-account'));

  /* 主試煉：開局後直接結算 */
  ev(`localStorage.clear(); document.getElementById("btn-new-journey").click();
      document.getElementById("btn-trial-gate").click();
      document.getElementById("char-name").value="史冊測";
      var b=document.getElementById("char-bg"); b.value="一個在城裡賣書的店員"; b.dispatchEvent(new Event("input"));
      document.getElementById("alloc-avg").click(); document.getElementById("seed-input").value="P2-1";
      document.getElementById("btn-summon").click(); 1`);
  await sleep(3200);
  ev('document.getElementById("btn-enter").click(); 1'); await sleep(900);
  const runId = ev('S.runId');
  check(tag + ' newRun 產生 runId', typeof runId === 'string' && runId.length > 8, runId);
  ev('endRun("return-calm"); 1'); await sleep(300);
  let runs = JSON.parse(ev('localStorage.getItem("huixiang_runs_v1")||"[]"'));
  check(tag + ' 主試煉結算寫入史冊', runs.length === 1 && runs[0].clientRunId === runId && runs[0].mode === 'main', JSON.stringify(runs).slice(0, 200));
  ev('try{ onRunEnded(buildRunRecord(S)); }catch(e){} 1');
  runs = JSON.parse(ev('localStorage.getItem("huixiang_runs_v1")||"[]"'));
  check(tag + ' 同局重複結算只記一次', runs.length === 1);

  /* devDirty 局 */
  ev(`showView("start"); showHallHome(); document.getElementById("btn-trial-gate").click();
      document.getElementById("seed-input").value="P2-dev"; document.getElementById("btn-summon").click(); 1`);
  await sleep(3200);
  ev('document.getElementById("btn-enter").click(); S.devDirty = true; endRun("lost-hp"); 1'); await sleep(300);
  runs = JSON.parse(ev('localStorage.getItem("huixiang_runs_v1")||"[]"'));
  check(tag + ' devDirty 不寫史冊', runs.length === 1 && ev('RunHistory.devRuns().length') === 1, runs.length);

  /* 找貓：接委託後中止，走 finish → creditResult */
  ev(`showView("start"); showHallHome(); document.getElementById("btn-quests").click(); 1`); await sleep(400);
  /* dev 局保留了存檔，接委託要按兩次確認 */
  ev('var qb=document.querySelector(\'[data-sys="quest"][data-arg="cat"]\'); qb.click(); if (!document.getElementById("home-modal").hidden) qb.click(); 1'); await sleep(1200);
  const catOk = ev('!!(typeof S !== "undefined" && S && S.questRun && S.quest==="cat")');
  check(tag + ' 找貓委託開局', catOk);
  ev('QuestActions.abandon(); 1'); await sleep(600);
  runs = JSON.parse(ev('localStorage.getItem("huixiang_runs_v1")||"[]"'));
  const cat = runs.filter(r => r.mode === 'tavern' && r.quest === 'cat');
  check(tag + ' 找貓結算寫入史冊', cat.length === 1 && cat[0].ending === 'tavern-fail', JSON.stringify(runs.map(r => [r.mode, r.quest, r.ending])));
  ev('try{ QuestActions.beforeNewRun(); }catch(e){} 1');
  runs = JSON.parse(ev('localStorage.getItem("huixiang_runs_v1")||"[]"'));
  check(tag + ' 找貓不重記', runs.filter(r => r.quest === 'cat').length === 1);

  /* 旅途史冊彈窗 */
  ev('showView("start"); showHallHome(); document.getElementById("btn-history").click(); 1'); await sleep(200);
  check(tag + ' 史冊彈窗兩筆', ev('document.querySelectorAll("#home-modal-body .hist-row").length') === 2);
  check(tag + ' 史冊入口局數', /已記 2 局/.test(ev('document.getElementById("history-sub").textContent')));
  check(tag + ' 篩選鈕 3 個且 >=44px', ev('document.querySelectorAll("[data-hist-filter]").length') === 3 && parseFloat(mh('[data-hist-filter]')) >= 44);
  ev('document.querySelector(\'[data-hist-filter="tavern"]\').click(); 1');
  check(tag + ' 篩選酒館委託', ev('document.querySelectorAll("#home-modal-body .hist-row").length') === 1);
  ev('document.querySelector(\'[data-hist-filter="main"]\').click(); 1');
  const mainRow = ev('document.querySelector("#home-modal-body .hist-row").textContent');
  check(tag + ' 主試煉列含旅人/判語/結局', /史冊測/.test(mainRow) && /分/.test(mainRow) && /平靜回家/.test(mainRow), mainRow);
  ev('document.querySelector("#home-modal-body .hist-row").click(); 1');
  const det = ev('document.getElementById("home-modal-body").textContent');
  check(tag + ' 細節頁欄位', ['特質與弱點', '天賦與異象', '路線', '同行者'].every(k => det.includes(k)), det.slice(0, 120));
  check(tag + ' 複製文字/JSON 鈕', ev('document.querySelectorAll("[data-hist-copy]").length') === 2);
  check(tag + ' 彈窗單層捲動', ev('getComputedStyle(document.getElementById("home-modal-body")).overflowY') === 'auto' &&
    ev('Array.prototype.every.call(document.querySelectorAll("#home-modal-body *"),function(e){var o=getComputedStyle(e).overflowY;return o!=="auto"&&o!=="scroll";})'));

  /* 旅人帳號彈窗 */
  ev('closeHomeModal(); document.getElementById("btn-account").click(); 1'); await sleep(200);
  const acct = ev('document.getElementById("home-modal-body").textContent');
  if (web) {
    check(tag + ' 網頁版帳號：只顯示說明', /GitHub Pages/.test(acct) && !ev('!!document.getElementById("acct-email")'), acct.slice(0, 80));
  } else {
    check(tag + ' 本機版帳號：Email 表單', ev('!!document.getElementById("acct-email") && !!document.getElementById("acct-pw")'));
    check(tag + ' 輸入框 >=44px', parseFloat(mh('#acct-email')) >= 44, mh('#acct-email'));
    ev('document.querySelector(\'[data-acct="mode"][data-arg="otp"]\').click(); 1');
    check(tag + ' 切換驗證碼登入', ev('!!document.getElementById("acct-code")'));
    ev('document.querySelector(\'[data-acct="otp-send"]\').click(); 1');
    check(tag + ' Email 格式錯誤不發請求', /正確的 Email/.test(ev('document.getElementById("acct-msg").textContent')) && !calls.some(u => /supabase/.test(u)));
  }
  check(tag + ' 全程無雲端請求（未登入）', !calls.some(u => /supabase/.test(u)), calls.join(','));
  dom.window.close();
}

/* 模擬雲端（mock fetch）：Email 登入 → 首次同步遇到旅人超過 3 位 → 同步合併選擇彈窗 */
async function cloudFlow(file, width) {
  const db = { profile: { user_id: 'u1', meta: { v: 1, travelers: [{ id: 'c1', name: '雲甲', level: 4 }, { id: 'c2', name: '雲乙', level: 2 }],
    activeId: 'c1', safebox: { cap: 6, items: [] }, grace: 30, graceEarned: 60, queue: [], quests: {} },
    codex: { endings: { stay: true }, npcs: {}, guardians: {}, regions: {}, runs: 2, bestScore: 1600, bestGrade: 'A' },
    prev_run: null, active_save: null, client_updated_at: '2026-12-18T00:00:00+00:00' }, runs: [], calls: [] };
  const res = (status, body) => ({ ok: status < 400, status, text: async () => (body === undefined ? '' : JSON.stringify(body)) });
  const dom = new JSDOM(fs.readFileSync(file, 'utf8'), {
    runScripts: 'dangerously', pretendToBeVisual: true,
    url: 'https://zde47.github.io/huixiang/', virtualConsole: new VirtualConsole(),
    beforeParse(w) {
      Object.defineProperty(w, 'innerWidth', { value: width, configurable: true });
      w.matchMedia = q => ({ matches: width <= 640, media: q, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
      w.Element.prototype.scrollIntoView = function () {}; w.scrollTo = () => {};
      if (w.HTMLMediaElement) w.HTMLMediaElement.prototype.play = () => Promise.resolve();
      w.localStorage.setItem('huixiang_meta_v1', JSON.stringify({ v: 1, travelers: [{ id: 'l1', name: '本甲', level: 3 }, { id: 'l2', name: '本乙', level: 1 }],
        activeId: 'l1', safebox: { cap: 4, items: ['藥水'] }, grace: 5, graceEarned: 20, queue: [], quests: {} }));
      w.fetch = async (url, init) => {
        url = String(url);
        db.calls.push({ url, h: Object.assign({}, init.headers) });
        if (!/supabase\.co/.test(url)) throw new Error('offline');
        const u = new URL(url), auth = init.headers.Authorization;
        if (u.pathname === '/auth/v1/token') return res(200, { access_token: 'user-jwt', refresh_token: 'rt', expires_in: 3600, user: { id: 'u1', email: 'p@example.com' } });
        if (auth !== 'Bearer user-jwt') return res(401, {});
        if (u.pathname === '/rest/v1/player_profiles') {
          if (init.method === 'GET') return res(200, [db.profile]);
          const row = JSON.parse(init.body)[0]; Object.assign(db.profile, row); return res(201, [db.profile]);
        }
        if (u.pathname === '/rest/v1/run_records') {
          if (init.method === 'GET') return res(200, db.runs);
          JSON.parse(init.body).forEach(r => db.runs.push(r)); return res(201);
        }
        return res(404, {});
      };
    }
  });
  const w = dom.window, ev = js => w.eval(js);
  await sleep(900);
  const tag = 'mock-cloud ' + path.basename(path.dirname(file)) + '/' + path.basename(file) + '@' + width;
  ev('showView("start"); showHallHome(); document.getElementById("btn-account").click(); 1');
  ev(`document.getElementById("acct-email").value="p@example.com"; document.getElementById("acct-pw").value="secret-pass";
      document.querySelector('[data-acct="signin"]').click(); 1`);
  await sleep(1500);
  check(tag + ' 登入後跳出同步合併選擇', ev('document.getElementById("home-modal-title").textContent') === '同步合併選擇');
  check(tag + ' 四位旅人可勾選', ev('document.querySelectorAll("input[name=sync-traveler]").length') === 4);
  check(tag + ' 未選滿前不能確認', ev('document.getElementById("sync-confirm").disabled') === true);
  check(tag + ' 選擇前本機旅人不變', JSON.parse(ev('localStorage.getItem("huixiang_meta_v1")')).travelers.length === 2);
  check(tag + ' 選擇前雲端旅人不變', db.profile.meta.travelers.length === 2);
  check(tag + ' 圖鑑已先聯集', JSON.parse(ev('localStorage.getItem("huixiang_codex_v1")')).endings.stay === true);
  check(tag + ' 選項列觸控高度 >=44px', parseFloat(ev('getComputedStyle(document.querySelector(".sync-opt")).minHeight')) >= 44);
  ev(`['l1','c1','c2'].forEach(function(id){ var x=document.querySelector('input[name=sync-traveler][value="'+id+'"]'); x.checked=true; x.dispatchEvent(new Event("change")); }); 1`);
  check(tag + ' 選滿 3 位可確認', ev('document.getElementById("sync-confirm").disabled') === false);
  ev('document.getElementById("sync-confirm").click(); 1');
  await sleep(800);
  const local = JSON.parse(ev('localStorage.getItem("huixiang_meta_v1")'));
  check(tag + ' 合併後本機 3 位', local.travelers.map(t => t.id).sort().join() === 'c1,c2,l1', JSON.stringify(local.travelers));
  check(tag + ' 合併後雲端一致', db.profile.meta.travelers.map(t => t.id).sort().join() === 'c1,c2,l1');
  check(tag + ' 恩賜取大', local.grace === 30);
  check(tag + ' 帳號列顯示信箱', /p@example\.com/.test(ev('document.getElementById("account-sub").textContent')), ev('document.getElementById("account-sub").textContent'));
  const bad = db.calls.filter(c => c.h.apikey !== 'sb_publishable_25J6uxy4Uo1kBXNA7elpUw_rFMZGkuD' ||
    (c.h.Authorization && c.h.Authorization !== 'Bearer user-jwt') || /sb_publishable_/.test(c.h.Authorization || ''));
  check(tag + ' 每個請求都帶 apikey、Bearer 只放使用者 token', bad.length === 0 && db.calls.length > 0, JSON.stringify(bad.slice(0, 2)));
  check(tag + ' 登入請求不帶 Authorization', db.calls.filter(c => c.url.includes('/auth/v1/token')).every(c => !c.h.Authorization));
  ev('openAccount(); document.querySelector(\'[data-acct="signout"]\').click(); 1'); await sleep(300);
  check(tag + ' 登出不刪本機', !!ev('localStorage.getItem("huixiang_meta_v1")') && !ev('localStorage.getItem("huixiang_auth_v1")'));
  dom.window.close();
}

(async () => {
  const files = process.argv[2] ? [path.resolve(process.argv[2])] : [path.join(ROOT, 'index.html'), path.join(ROOT, 'web', 'index.html')];
  for (const f of files) for (const wd of [1100, 390, 375, 360]) await run(f, wd);
  for (const f of files) if (!/web[\\/]index\.html$/.test(f)) for (const wd of [1100, 360]) await cloudFlow(f, wd);
  console.log('\nphase2-ui: ' + pass + '/' + (pass + fail));
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
