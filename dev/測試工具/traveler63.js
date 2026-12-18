// v63 同名新角色迴歸：node traveler63.js [html]
const fs = require('fs'), path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');
const file = process.argv[2] || path.join(__dirname, '..', '..', 'index.html');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
const check = (n, c, x) => { c ? pass++ : fail++; console.log((c ? 'ok  ' : 'FAIL ') + n + (c ? '' : ' :: ' + (x || ''))); };
(async () => {
  const dom = new JSDOM(fs.readFileSync(file, 'utf8'), {
    runScripts: 'dangerously', pretendToBeVisual: true,
    url: 'https://zde47.github.io/huixiang/', virtualConsole: new VirtualConsole(),
    beforeParse(w) {
      w.matchMedia = q => ({ matches: false, media: q, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
      w.Element.prototype.scrollIntoView = function () {}; w.scrollTo = () => {};
      if (w.HTMLMediaElement) w.HTMLMediaElement.prototype.play = () => Promise.resolve();
      w.fetch = () => Promise.reject(new Error('offline'));
    }
  });
  const w = dom.window, ev = js => w.eval(js);
  await sleep(900);
  check('版號 v63', ev('window.GAME_VERSION') === 'v63');
  check('fix63 style 注入', ev('!!document.getElementById("fix63-style")'));
  const css = ev('document.getElementById("fix63-style").textContent');
  check('大廳單欄撐滿中軸', css.includes('grid-template-columns:minmax(0,1fr)') && css.includes('justify-content:stretch') && css.includes('width:100%'));
  // 舊存檔遷移：重複 ID + 同名兩檔案
  ev(`localStorage.setItem("huixiang_meta_v1", JSON.stringify({v:1,travelers:[
    {id:"dup",name:"阿澈",bg:"舊來歷",avatar:"knight",stats:{"力":18,"敏":10,"智":10,"魅":10,"感":10},traits:[],weakness:{name:"怕黑",attr:"感",desc:"x"},level:5,xp:99,skills:[{name:"舊技能",uses:1,maxUses:1}],talent:null,grown:true,clears:{main:2}},
    {id:"dup",name:"阿澈",bg:"另一人",avatar:"mage",stats:{"力":10,"敏":10,"智":15,"魅":10,"感":10},traits:[],weakness:{name:"健忘",attr:"智",desc:"y"},level:3,xp:40,skills:[],talent:null,grown:true}],
    activeId:"dup",safebox:{cap:4,items:[]},grace:0,graceEarned:0,queue:[],quests:{}}));
    window.__m = loadMeta(); 1`);
  check('舊檔重複ID遷移唯一', ev('__m.travelers[0].id !== __m.travelers[1].id && __m.travelers.length===2'));
  check('同名舊檔案各自保留', ev('__m.travelers[0].level===5 && __m.travelers[1].level===3 && __m.travelers[0].avatar==="knight"'));
  // 試煉之門改表單同名：第一次提示不建檔，第二次建立新同名角色
  ev(`refreshHallSystems(); prefillFromTraveler(activeTraveler(loadMeta()));
      document.getElementById("btn-trial-gate").click();
      document.getElementById("char-name").value="阿澈";
      document.getElementById("char-bg").value="全新來歷";
      selectAvatar("student");
      document.getElementById("seed-input").value="42";
      document.getElementById("btn-summon").click(); 1`);
  await sleep(300);
  check('同名改表單第一次只提示不套用', ev('loadMeta().travelers.length===2 && !S'));
  ev('document.getElementById("btn-summon").click(); 1');
  await sleep(600);
  check('第二次建立第三名同名角色', ev('loadMeta().travelers.length===3 && loadMeta().travelers.filter(t=>t.name==="阿澈").length===3'),
    ev('JSON.stringify(loadMeta().travelers.map(t=>[t.id,t.name,t.level]))'));
  check('新角色不套舊進度屬性肖像', ev('S.level===1 && S.xp===0 && S.skills.length===0 && S.identity==="student" && S.charBg==="全新來歷" && S.stats["力"]!==18'),
    ev('JSON.stringify({l:S.level,x:S.xp,sk:S.skills,id:S.identity,bg:S.charBg,st:S.stats})'));
  check('新角色ID與舊兩名皆不同', ev('loadMeta().travelers.map(t=>t.id).filter((v,i,a)=>a.indexOf(v)===i).length===3 && S.travelerId===loadMeta().activeId'));
  check('舊角色未被覆蓋', ev('loadMeta().travelers[0].level===5 && loadMeta().travelers[0].bg==="舊來歷" && loadMeta().travelers[1].level===3'));
  // 切換回舊同名角色
  ev(`var oldId = loadMeta().travelers[0].id;
      sysAction("traveler-switch", oldId, null); 1`);
  await sleep(300);
  check('切換回舊同名角色', ev('activeTraveler(loadMeta()).level===5 && document.getElementById("char-name").value==="阿澈" && document.getElementById("char-bg").value==="舊來歷"'));
  // 空座新增同名（座位已滿 3 名應擋下不落回舊檔）
  ev(`pendingNewTraveler = true;
      document.getElementById("char-name").value="阿澈";
      document.getElementById("char-bg").value="第四人";
      document.getElementById("btn-summon").click(); 1`);
  await sleep(300);
  check('座位滿新增被擋不覆蓋', ev('loadMeta().travelers.length===3 && loadMeta().travelers[0].level===5'));
  console.log('\ntraveler63: ' + pass + '/' + (pass + fail) + ' (' + path.basename(file) + ')');
  dom.window.close();
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
