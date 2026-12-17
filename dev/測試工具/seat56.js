// v56 說書人之席離席測試：node seat56.js [html]
// 入座（真測試）→ 離席 → 無 LLM 主線一輪 + 找貓自由輸入不發請求。
const fs = require('fs'), path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');
const file = process.argv[2] || path.join(__dirname, '..', '..', 'index.html');
let queue = [], calls = [];
const dom = new JSDOM(fs.readFileSync(file, 'utf8'), {
  runScripts: 'dangerously', pretendToBeVisual: true,
  url: 'https://zde47.github.io/huixiang/', virtualConsole: new VirtualConsole(),
  beforeParse(w) {
    w.matchMedia = q => ({ matches: false, media: q, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
    w.Element.prototype.scrollIntoView = function () {}; w.scrollTo = () => {};
    if (w.HTMLMediaElement) w.HTMLMediaElement.prototype.play = () => Promise.resolve();
    w.fetch = (url, opt) => {
      calls.push({ url: String(url), body: opt && opt.body ? JSON.parse(opt.body) : null });
      const r = queue.shift();
      if (!r) return Promise.reject(new Error('no mock'));
      return Promise.resolve({ ok: r.status < 400, status: r.status, json: () => Promise.resolve(r.j) });
    };
  }
});
const w = dom.window, ev = js => w.eval(js), sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
const check = (n, c, x) => { c ? pass++ : fail++; console.log((c ? 'ok  ' : 'FAIL ') + n + (c ? '' : ' :: ' + (x || ''))); };
const chat = content => ({ status: 200, j: { choices: [{ message: { content } }] } });
const intentOk = JSON.stringify({ kind: 'action', intent: 'search', attr: '感', echo: null, items: [], background: 'none', stance: 'neutral', risky: false, clarify: [], summary: '觀察' });
(async () => {
  await sleep(900);
  check('版號 v56', ev('window.GAME_VERSION') === 'v56', ev('window.GAME_VERSION'));
  // 開席：離席按鈕存在
  ev('window.openTellerSeat(); 1'); await sleep(400);
  check('離席按鈕存在', ev('!!document.getElementById("by-leave")'));
  // 入座：填金鑰，第一次警告、第二次真測試
  ev('document.getElementById("by-key").value="test-key-123456"; document.getElementById("by-save").click(); 1');
  await sleep(200);
  queue = [chat(intentOk), chat(JSON.stringify({ text: '你蹲下來，霧貼著地面慢慢流，遠處的水聲一下一下。你把手按在濕冷的石頭上，等霧散開一點。' }))];
  ev('document.getElementById("by-save").click(); 1');
  await sleep(1200);
  check('入座真測試通過 Teller.on', ev('Teller.on') === true && ev('Teller.tellerState55()') === 'verified',
    ev('String(Teller.on)+" "+Teller.tellerState55()'));
  check('入座 session 有金鑰+驗證', ev('!!sessionStorage.getItem("huixiang_byok_v1") && !!sessionStorage.getItem("huixiang_byok_verified_v1")'));
  // 離席一鍵
  ev('document.getElementById("by-leave").click(); 1'); await sleep(300);
  check('離席 Teller.on=false', ev('Teller.on') === false);
  check('離席狀態 off', ev('Teller.tellerState55()') === 'off', ev('Teller.tellerState55()'));
  check('離席清 session 金鑰+驗證', ev('!sessionStorage.getItem("huixiang_byok_v1") && !sessionStorage.getItem("huixiang_byok_verified_v1") && sessionStorage.getItem("huixiang_teller_off_v1")==="1"'));
  check('離席文案無說書人', /無說書人/.test(ev('document.getElementById("by-status").textContent')),
    ev('document.getElementById("by-status").textContent'));
  // init/_post 不得復活、不發請求
  const callsBefore = calls.length;
  ev('Teller.init(); Teller.on=true; 1'); await sleep(200);
  const post = await ev('Teller._post("intent",{text:"看霧",ctx:{}},1000).then(()=>({ok:true}),e=>({ok:false,code:e.code}))');
  check('離席 init/on 不復活', ev('Teller.on') === false);
  check('離席 _post 拒絕不發請求', post.ok === false && post.code === 'off' && calls.length === callsBefore,
    JSON.stringify(post) + ' calls ' + callsBefore + '->' + calls.length);
  // 清除金鑰也等於離席（重新入座後再清）
  ev('document.getElementById("home-modal-close").click(); window.openTellerSeat(); 1'); await sleep(400);
  check('重開席位仍顯示離席', /無說書人/.test(ev('document.getElementById("by-status").textContent')),
    ev('document.getElementById("by-status").textContent'));
  queue = [chat(intentOk), chat(JSON.stringify({ text: '你蹲下來，霧貼著地面慢慢流，遠處的水聲一下一下。你把手按在濕冷的石頭上，等霧散開一點。' }))];
  ev('document.getElementById("by-key").value="test-key-123456"; document.getElementById("by-save").click(); 1');
  await sleep(1500);
  check('離席後可重新入座', ev('Teller.on') === true, ev('document.getElementById("by-status").textContent'));
  ev('document.getElementById("by-clear").click(); 1'); await sleep(300);
  check('清除金鑰＝離席', ev('Teller.on') === false && ev('Teller.tellerState55()') === 'off' &&
    /無說書人/.test(ev('document.getElementById("by-status").textContent')),
    ev('document.getElementById("by-status").textContent'));
  ev('document.getElementById("home-modal-close").click(); 1'); await sleep(200);
  // 無 LLM 主線一輪
  ev(fs.readFileSync(path.join(__dirname, 'helpers.js'), 'utf8'));
  ev(fs.readFileSync(path.join(__dirname, 'step.js'), 'utf8'));
  ev(`document.getElementById("btn-new-journey").click(); document.getElementById("btn-trial-gate").click();
      document.getElementById("char-name").value="測"; var b=document.getElementById("char-bg");
      b.value="一個在城裡賣書的店員"; b.dispatchEvent(new Event("input"));
      document.getElementById("alloc-avg").click(); document.getElementById("seed-input").value="42";
      document.getElementById("btn-summon").click(); 1`);
  await sleep(3500); ev('document.getElementById("btn-enter").click(); 1'); await sleep(1200);
  const callsRun = calls.length;
  let last = '';
  for (let i = 0; i < 400; i++) {
    last = ev('(function(){ if (S && S.busy) return "busy"; return __step({}); })()');
    if (last === 'END' || /stuck|ERR/.test(last)) break;
    await sleep(320);
  }
  const out = JSON.parse(ev('JSON.stringify({ending:S.ending||null,phase:S.phase,shards:S.shards})'));
  check('無 LLM 主線一輪到結局', last === 'END' && out.phase === 'ended', last + ' ' + JSON.stringify(out));
  check('無 LLM 一輪零請求', calls.length === callsRun, callsRun + '->' + calls.length);
  // 找貓自由輸入退規則、不發請求
  ev('localStorage.clear(); showView("start"); showHallHome(); document.getElementById("btn-quests").click(); 1');
  await sleep(500);
  ev('document.querySelector(\'[data-sys="quest"][data-arg="cat"]\').click(); 1');
  await sleep(800);
  check('找貓已開始', ev('S.quest') === 'cat' && ev('QuestActions.active(S)') === true, ev('String(S.quest)'));
  const callsCat = calls.length;
  const sent = await ev('QuestActions.freeInput("我問老婆婆，煤球平常愛去哪裡")');
  await sleep(400);
  check('找貓自由輸入退規則不發請求', sent === false && calls.length === callsCat,
    'sent=' + sent + ' calls ' + callsCat + '->' + calls.length);
  console.log('\nseat56: ' + pass + '/' + (pass + fail) + ' (' + path.basename(file) + ')');
  dom.window.close();
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
