// v59 介面量測（jsdom 結構+computed style；無 layout，截圖需真瀏覽器）：node ui56.js [html]
const fs = require('fs'), path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');
const file = process.argv[2] || path.join(__dirname, '..', '..', 'index.html');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
const check = (n, c, x) => { c ? pass++ : fail++; console.log((c ? 'ok  ' : 'FAIL ') + n + (c ? '' : ' :: ' + (x || ''))); };
async function run(width) {
  const dom = new JSDOM(fs.readFileSync(file, 'utf8'), {
    runScripts: 'dangerously', pretendToBeVisual: true,
    url: 'https://zde47.github.io/huixiang/', virtualConsole: new VirtualConsole(),
    beforeParse(w) {
      Object.defineProperty(w, 'innerWidth', { value: width, configurable: true });
      w.matchMedia = q => {
        const m = /max-width:(\d+)px/.exec(q);
        return { matches: m ? width <= +m[1] : false, media: q, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} };
      };
      w.Element.prototype.scrollIntoView = function () {}; w.scrollTo = () => {};
      if (w.HTMLMediaElement) w.HTMLMediaElement.prototype.play = () => Promise.resolve();
      w.fetch = () => Promise.reject(new Error('offline'));
    }
  });
  const w = dom.window, ev = js => w.eval(js);
  await sleep(900);
  const label = width > 640 ? 'desktop' : 'mobile';
  check(label + ' 版號 v63', ev('window.GAME_VERSION') === 'v63');
  check(label + ' v60封面style+桌面書圖', ev('!!document.getElementById("cover60-style") && document.getElementById("desk-bg").src.indexOf("data:image/webp")===0 && document.getElementById("book-cover-img").src.indexOf("data:image/webp")===0'));
  check(label + ' v60封面不裁切置中', ev('document.getElementById("cover60-style").textContent.indexOf("object-position:center!important")>=0'));
  check(label + ' ui56+ui58 style 注入', ev('!!document.getElementById("ui56-style") && !!document.getElementById("ui58-style")'));
  const css = ev('document.getElementById("ui58-style").textContent');
  const css57 = ev('document.getElementById("ui57-style").textContent');
  check(label + ' 左卡跨兩列右卡堆疊', /nth-child\(1\)\{grid-column:1!important;grid-row:1\/3/.test(css57) && /nth-child\(3\)\{grid-column:2!important;grid-row:2/.test(css57));
  check(label + ' 全卡等高拉伸', /align-items:stretch/.test(css) && css.includes('.lvl-card,.suggest-card,.shop-btn'));
  check(label + ' 按鈕輸入共用規格', css.includes('--ui-btn-h:48px') && css.includes('#view-game .inputrow input'));
  check(label + ' hover觸控不黏+focus金框', css.includes('@media (hover:none)') && css.includes(':focus-visible'));
  check(label + ' 彈窗抽屜dvh上限', css.includes('max-height:min(88dvh,900px)') && css.includes('#drawer{width:min(430px,100vw)'));
  const css62 = ev('document.getElementById("fix62-style") ? document.getElementById("fix62-style").textContent : ""');
  check(label + ' 大廳八按鈕等寬等高', css62.includes('grid-auto-rows:1fr') && css62.includes('repeat(4,minmax(0,1fr))') && css62.includes('height:100%'));
  check(label + ' 大廳同一中軸寬度基準', css62.includes('.hall-home{width:100%') && css62.includes('max-width:760px') && css62.includes('.trial-gate,html body #view-start .hall-resume{width:min(360px,100%)'));
  check(label + ' 大廳文字同列對齊', css62.includes('grid-template-rows:40px auto') && css62.includes('justify-items:center') && css62.includes('text-indent:.16em'));
  check(label + ' 大廳手機兩欄等高', css62.includes('@media (max-width:640px)') && css62.includes('repeat(2,minmax(0,1fr))'));
  const css63 = ev('document.getElementById("fix63-style") ? document.getElementById("fix63-style").textContent : ""');
  check(label + ' 大廳單欄撐滿同一中軸', css63.includes('grid-template-columns:minmax(0,1fr)') && css63.includes('justify-content:stretch') && css63.includes('.hi-plain{letter-spacing:0'));
  check(label + ' 大廳子元素全寬置中', css63.includes('width:100%!important') && css63.includes('justify-self:center') && css63.includes('text-align:center'));
  check(label + ' 大廳按鈕數8', ev('document.querySelectorAll(".hall-icons > .hall-icon").length') === 8,
    ev('document.querySelectorAll(".hall-icons > .hall-icon").length'));
  check(label + ' 手機單欄與等分', css.includes('@media (max-width:640px)') && css.includes('.hall-icons{grid-template-columns:repeat(2')); 
  ev(`document.getElementById("btn-new-journey").click();
      document.getElementById("btn-trial-gate").click();
      document.getElementById("char-name").value="無名旅人";
      var b=document.getElementById("char-bg"); b.value="一個普通人，醒來就在這裡";
      b.dispatchEvent(new Event("input"));
      document.getElementById("alloc-avg").click();
      document.getElementById("seed-input").value="42";
      document.getElementById("btn-summon").click(); 1`);
  await sleep(2600);
  check(label + ' 三卡結構', ev('document.querySelectorAll("#summon-cards .card").length') === 3);
  check(label + ' 旅人卡拆行(來歷/特質弱點/屬性5)', ev(`!!document.querySelector("#summon-cards .summon-bg") &&
    !!document.querySelector("#summon-cards .summon-meta") &&
    document.querySelectorAll("#summon-cards .summon-stats span").length===5`),
    ev('document.querySelector("#summon-cards .card .front").innerText'));
  check(label + ' 天賦異象分行', ev('document.querySelectorAll("#summon-cards .summon-lines").length') === 2);
  const spec = sel => JSON.parse(ev(`JSON.stringify((function(){var e=document.querySelector(${JSON.stringify(sel)});
    if(!e)return null;var s=getComputedStyle(e);
    return {minHeight:s.minHeight,padding:s.padding,fontSize:s.fontSize,lineHeight:s.lineHeight};})())`));
  ev('document.getElementById("btn-enter").click(); 1'); await sleep(2200);
  const main = { choice: spec('#choices .choice-btn'), input: spec('#free-input'),
    send: spec('#free-send'), status: spec('#statusbar'), dialogue: spec('#dialogue') };
  console.log(label, 'main', JSON.stringify(main));
  ev(`localStorage.clear(); showView("start"); showHallHome();
      document.getElementById("btn-quests").click(); 1`); await sleep(600);
  ev('document.querySelector(\'[data-sys="quest"][data-arg="cat"]\').click(); 1'); await sleep(1200);
  const cat = { choice: spec('#choices .choice-btn'), input: spec('#free-input'),
    send: spec('#free-send'), status: spec('#statusbar'), dialogue: spec('#dialogue'), info: spec('#cat-scene-info') };
  console.log(label, 'cat', JSON.stringify(cat));
  const same = (a, b) => a && b && a.minHeight === b.minHeight && a.padding === b.padding && a.fontSize === b.fontSize;
  check(label + ' 主支線按鈕同規格', same(main.choice, cat.choice), JSON.stringify({ main: main.choice, cat: cat.choice }));
  check(label + ' 主支線輸入同規格', same(main.input, cat.input), JSON.stringify({ main: main.input, cat: cat.input }));
  check(label + ' 主支線送出同規格', same(main.send, cat.send), JSON.stringify({ main: main.send, cat: cat.send }));
  check(label + ' 主支線狀態列同規格', same(main.status, cat.status), JSON.stringify({ main: main.status, cat: cat.status }));
  check(label + ' 主支線對話框同規格', main.dialogue && cat.dialogue && main.dialogue.padding === cat.dialogue.padding,
    JSON.stringify({ main: main.dialogue, cat: cat.dialogue }));
  dom.window.close();
}
(async () => {
  await run(1100);
  await run(390);
  console.log('\nui63: ' + pass + '/' + (pass + fail) + ' (' + path.basename(file) + ')');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
