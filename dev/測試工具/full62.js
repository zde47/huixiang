// v58 三輪完整遊玩：node full58.js
const fs = require('fs'), path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function run(file, seed, mode) {
  const dom = new JSDOM(fs.readFileSync(file, 'utf8'), {
    runScripts: 'dangerously', pretendToBeVisual: true, url: 'http://localhost:8787/',
    virtualConsole: new VirtualConsole(),
    beforeParse(w) {
      w.matchMedia = q => ({ matches: false, media: q, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
      w.Element.prototype.scrollIntoView = function () {}; w.scrollTo = () => {};
      if (w.HTMLMediaElement) w.HTMLMediaElement.prototype.play = () => Promise.resolve();
      w.fetch = () => Promise.reject(new Error('offline'));
    }
  });
  const w = dom.window, ev = js => w.eval(js);
  await sleep(700);
  ev(fs.readFileSync(path.join(__dirname, 'helpers.js'), 'utf8'));
  ev(fs.readFileSync(path.join(__dirname, 'step.js'), 'utf8'));
  ev(`document.getElementById("btn-new-journey").click(); document.getElementById("btn-trial-gate").click();
      document.getElementById("char-name").value="測"; var b=document.getElementById("char-bg");
      b.value="一個在城裡賣書的店員"; b.dispatchEvent(new Event("input"));
      document.getElementById("alloc-avg").click(); document.getElementById("seed-input").value=${JSON.stringify(seed)};
      document.getElementById("btn-summon").click(); 1`);
  await sleep(3500); ev('document.getElementById("btn-enter").click(); 1'); await sleep(1200);
  const say = mode === 'say'
    ? `{say:function(S){ var L=["我想幫忙","我蹲下來看看地上的痕跡","我想先問清楚你要什麼","小心地繞過去"];
        if (S.turnsUsed%3!==1 || window.__saidAt===S.turnsUsed+":"+S.schedIdx) return null;
        window.__saidAt=S.turnsUsed+":"+S.schedIdx; return L[(S.turnsUsed+S.regionIdx)%L.length]; }}`
    : '{}';
  let last = '';
  for (let i = 0; i < 400; i++) {
    last = ev(`(function(){ if (S && S.busy) return "busy"; return __step(${say}); })()`);
    if (last === 'END' || /stuck|ERR/.test(last)) break;
    await sleep(mode === 'say' ? 650 : 320);
  }
  const out = JSON.parse(ev('JSON.stringify({ending:S.ending||null,phase:S.phase,turns:S.turnsUsed,shards:S.shards,view:__view()})'));
  console.log(path.basename(path.dirname(file)) + '/' + path.basename(file), seed, mode, last, JSON.stringify(out));
  dom.window.close();
  return last === 'END' && out.phase === 'ended';
}
(async () => {
  const root = path.join(__dirname, '..', '..');
  const results = [];
  results.push(await run(path.join(root, 'index.html'), '42', 'click'));
  results.push(await run(path.join(root, 'web', 'index.html'), '7', 'say'));
  results.push(await run(path.join(root, 'index.html'), '99', 'click'));
  console.log('full62:', results.filter(Boolean).length + '/3 到結局');
  process.exit(results.every(Boolean) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
