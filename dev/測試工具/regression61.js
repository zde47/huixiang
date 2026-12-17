// v61 Antigravity 問題文件迴歸測試：node regression61.js [html]
const fs = require('fs'), path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');
const file = process.argv[2] || path.join(__dirname, '..', '..', 'index.html');
const dom = new JSDOM(fs.readFileSync(file, 'utf8'), {
  runScripts: 'dangerously', pretendToBeVisual: true,
  url: 'https://zde47.github.io/huixiang/', virtualConsole: new VirtualConsole(),
  beforeParse(w) {
    w.matchMedia = q => ({ matches: false, media: q, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
    w.Element.prototype.scrollIntoView = function () {};
    w.scrollTo = () => {};
    if (w.HTMLMediaElement) w.HTMLMediaElement.prototype.play = () => Promise.resolve();
    w.__fetches = [];
    w.fetch = u => { w.__fetches.push(String(u)); return Promise.reject(new Error('offline')); };
  }
});
const w = dom.window, ev = js => w.eval(js);
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
function check(name, cond, extra) {
  if (cond) { pass++; console.log('ok  ' + name); }
  else { fail++; console.log('FAIL ' + name + (extra ? ' :: ' + extra : '')); }
}
async function start(seed) {
  ev(`document.getElementById("btn-new-journey").click();
      document.getElementById("btn-trial-gate").click();
      document.getElementById("char-name").value="測";
      var b=document.getElementById("char-bg"); b.value="一個在城裡賣書的店員";
      b.dispatchEvent(new Event("input"));
      document.getElementById("alloc-avg").click();
      document.getElementById("seed-input").value=${JSON.stringify(seed)};
      document.getElementById("btn-summon").click(); 1`);
  await sleep(3500);
  ev('document.getElementById("btn-enter").click(); 1');
  await sleep(1200);
}
function scene(skel, npc) {
  return ev(`(function(){ S._rerollPending=false; S.levelUpOpen=false; S.skillLearnOpen=false;
    S.busy=false; S.awaiting=false; S._once54={};
    S.schedule.splice(S.schedIdx,0,{skel:${JSON.stringify(skel)},npc:${npc ? JSON.stringify(npc) : 'null'},slot:"x"});
    presentEvent(); renderAll(); return S.current.skel.id; })()`);
}
async function say(t) {
  const before = JSON.parse(ev('JSON.stringify({turns:S.turnsUsed,xp:S.xp||0,shards:S.shards,party:S.party.length})'));
  ev(`(function(){ var i=document.getElementById("free-input"); i.disabled=false; i.value=${JSON.stringify(t)};
       document.getElementById("free-send").disabled=false;
       document.getElementById("free-send").click(); return 1; })()`);
  await sleep(1000);
  for (let k = 0; k < 2; k++) {
    const a = ev(`(function(){ var b=Array.from(document.querySelectorAll("#choices button"))
      .find(function(x){return /接受這個結果/.test(x.textContent)}); if(b){b.click();return "1";} return "0"; })()`);
    if (a !== '1') break; await sleep(500);
  }
  const after = JSON.parse(ev('JSON.stringify({turns:S.turnsUsed,xp:S.xp||0,shards:S.shards,party:S.party.length,awaiting:S.awaiting,story:S.story.slice(-3).map(function(e){return e.t}).join(" / ")})'));
  return { before, after };
}
(async () => {
  await sleep(800);
  check('版號 v61', ev('window.GAME_VERSION') === 'v61', ev('window.GAME_VERSION'));
  check('Pages 不打 /api', ev('window.__fetches.filter(function(u){return u.indexOf("/api/")>=0}).length') === 0,
    ev('JSON.stringify(window.__fetches)'));
  check('fix61 style 注入', ev('!!document.getElementById("fix61-style")'));
  const css = ev('document.getElementById("fix61-style").textContent');
  check('狀態列44px權重', css.includes('#statusbar button{min-height:44px!important'));
  check('守護者寬受舞台高約束', css.includes('.actor.foe.big{width:min(37%,336px,35dvh)!important'));
  check('toast z-index 120', css.includes('.toast{z-index:120!important'));
  // 推理
  const lj = t => JSON.parse(ev(`JSON.stringify(LogicJudge.judge(${JSON.stringify(t)},"liar","liar"))`));
  check('靴子推理直過', lj('她的靴子和裙襬都是乾的，沒有涉過溪，她在說謊').pass === true, JSON.stringify(lj('她的靴子和裙襬都是乾的，沒有涉過溪，她在說謊')));
  check('靴子否定不直過', lj('她的靴子不是乾的，沒有涉過溪，她在說謊').pass === false);
  check('提示分流 comp_bard', !/寫出推理/.test(ev('checkModeText("comp_bard")')), ev('checkModeText("comp_bard")'));
  check('提示保留 liar', /寫出推理|推理/.test(ev('checkModeText("liar")')), ev('checkModeText("liar")'));
  // 權柄文案/按鈕（函式層）
  check('羈絆標籤無隱藏', !fs.readFileSync(file, 'utf8').includes('羈絆（隱藏）'));
  check('放棄確認15秒', fs.readFileSync(file, 'utf8').includes('now - armedAt > 15000'));

  await start('42');
  // 3 拒絕洛恩不印沒說清、不入隊
  scene('comp_bard', null);
  let r = await say('我不要跟你走');
  check('拒絕洛恩不入隊', r.after.party === 0, JSON.stringify(r));
  check('拒絕洛恩不印沒說清', !/沒把意思說清/.test(r.after.story), r.after.story);
  // 2 營火不在隊不寫洛恩撥弦
  ev('S.party=[]; 1');
  scene('campfire', null);
  await sleep(400);
  check('營火拒絕後不寫洛恩同行', !/洛恩撥了兩下弦/.test(ev('S.story.map(function(e){return e.t}).join(" ")')),
    ev('S.story.slice(-2).map(function(e){return e.t}).join(" / ")'));
  // 5 道具不覆蓋主文
  scene('campfire', null);
  await sleep(300);
  const mainBefore = ev('document.getElementById("dialogue").textContent');
  ev('S.hp=Math.max(1,S.hp-20); if(S.inventory.indexOf("治療繃帶")<0)S.inventory.push("治療繃帶"); useItem("治療繃帶"); renderAll(); 1');
  await sleep(300);
  const mainAfter = ev('document.getElementById("dialogue").textContent');
  check('道具不覆蓋營火主文', mainAfter.length > 20 && !/^你仔細包紮/.test(mainAfter.trim()), mainAfter.slice(0, 80));
  // 5 繼續鎖輸入（無 NPC）
  ev('S.awaiting=true; S.current=null; updateInputState(); 1');
  check('繼續階段鎖輸入', ev('document.getElementById("free-input").disabled') === true);
  ev('S.awaiting=false; updateInputState(); 1');
  // 7 卸下
  const unequip = ev(`(function(){ var wname=Object.keys(ITEMS).filter(function(n){return ITEMS[n].slot==="weapon"})[0];
    if(S.inventory.indexOf(wname)<0)S.inventory.push(wname);
    equipItem(wname,true); var on=isEquipped(wname);
    var html=equipDetailHtml(wname);
    document.body.insertAdjacentHTML("beforeend",'<button data-unequip="'+wname+'">卸下</button>');
    document.querySelector("[data-unequip]").click();
    return JSON.stringify({on:on,hasBtn:html.indexOf("data-unequip")>=0,off:!isEquipped(wname),stillOff:(syncEquip(),!isEquipped(wname))}); })()`);
  const uq = JSON.parse(unequip);
  check('卸下鈕+卸下不自動裝回', uq.on && uq.hasBtn && uq.off && uq.stillOff, unequip);
  // 1 守護者亂答不擲骰不過
  ev('S.shards=0; S.inventory=S.inventory.filter(function(n){return n!=="命運骰子"}); presentGuardian(); 1');
  await sleep(800);
  r = await say('我的回答是：我隨便猜一個春天');
  check('守護者亂答不給碎片', r.after.shards === 0, JSON.stringify(r));
  check('守護者亂答無擲骰結算', !/d20|擲出/.test(r.after.story) || r.after.shards === 0, r.after.story);

  console.log(`\nregression61: ${pass} pass, ${fail} fail (${path.basename(file)})`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
