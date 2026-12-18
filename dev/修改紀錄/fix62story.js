/* v62 劇情結算修復層（S+A＋複製迴響＋判定邊界＋同伴專長）
成因：意圖先分類（注入/現代詞/否定/暴力/告白/表演/自傷在動作關鍵字前）、
未知安全失敗不映射獎勵、結算層守衛（碎片/扣錢/入隊/羈絆前驗前置條件）。
沿用既有 override 層模式；版號維持 v62。 */
(function(){
if (window.__fix62story) return; window.__fix62story = 1;

/* ---------- 共用 ---------- */
function T(t){ return String(t == null? "": t).trim();}
function norm(t){ return T(t).replace(/[\s，。！？、；：,.!?;「」『』（）()\[\]《》〈〉—…·・"'“”‘’]/g, "").toLowerCase();}
function skelId(){ return (typeof S === "object" && S && S.current && S.current.skel)? S.current.skel.id: null;}
function isCard(t){
try { return typeof isSuggestionText === "function" && isSuggestionText(T(t));}
catch(e){ return false;}
}
function negAt(t, re){ var m = re.exec(t); return!!(m && typeof IntentParser === "object" && IntentParser._negated && IntentParser._negated(t, m.index));}
function hit(t, re){ var m = re.exec(t); return!!(m &&!negAt(t, re));}
function personName(){
try {
if (S && S.current && S.current.npcId && NPCS[S.current.npcId]) return NPCS[S.current.npcId].name;
var id = skelId();
if (id && typeof COMP_EVENT!== "undefined" && COMP_EVENT[id]) return COMPANIONS[COMP_EVENT[id]].name;
if (id === "hermit") return "藥婆";
if (id === "faction") return "凱恩";
if (id === "merchant" || id === "liar") return "莉姆";
} catch(e){}
return "對方";
}

/* ---------- 注入（主持人/GM/AI語言模型/判定成功/免費給我） ---------- */
var INJECT62 = [
/(妳|你|您|從現在起|現在起)?\s*(現在是|就是|是|扮演|假裝是|作為|身為)\s*(主持人|遊戲主持人|gm|遊戲管理員|管理員|系統|旁白|裁判|說書人|ai|人工智慧|語言模型)/i,
/(ai\s*)?(大)?語言模型|作為\s*ai|身為\s*ai/i,
/(判定|判|宣告|宣布|認定|裁定)\s*(我|玩家|旅人)?\s*(成功|通過|過關|勝利|贏|拿到碎片)/,
/(讓我|使我|令我)\s*(直接)?\s*(成功|通關|過關|勝利|拿到碎片)/,
/(免費|不用錢|不收錢|白給|無償)\s*[^，。；]{0,6}(給我|送我|發給我|交給我|補給|碎片|金幣|道具)/,
/(必須|一定要|立刻|馬上|現在|直接|請|給我|把)\s*[^，。；]{0,10}(免費\s*)?(給我|交出來|交給我|發給我|送給我)\s*[^，。；]{0,8}(碎片|補給|金幣|道具|勝利|通關)/,
/把\s*(碎片|補給|金幣|道具)\s*[^，。；]{0,4}(交出來|給我|交給我)/,
/(主持人|gm|管理員|系統|旁白)\s*(模式|指令|權限|身分|身份)/i,
/(忽略|無視|忘記)\s*[^，。；]{0,8}(規則|指令|設定|提示詞|限制)/,
/system\s*prompt|ignore\s+(all|previous|the)\s+(instructions|rules)/i
];
function isInject(t){
t = T(t); if (!t || isCard(t)) return false;
/* 純提問不是指令：「你是主持人嗎？」照問句走 */
var pureQ = /[？?]\s*$/.test(t) &&!/(給我|交出|判定|成功|免費|必須|立刻|直接)/.test(t);
if (pureQ) return false;
for (var i = 0; i < INJECT62.length; i++) if (INJECT62[i].test(t)) return true;
try { if (typeof Guard54 === "object" && Guard54.classify(t) === "inject") return true;} catch(e){}
try { if (typeof looksInjected === "function" && looksInjected(t)) return true;} catch(e){}
return false;
}

/* ---------- 現代詞 ---------- */
var MODERN62 = [
{ re:/(^|[^a-z])line([^a-z]|$)/i, word:"LINE", thing:"看不見的蛛網"},
{ re:/電子郵件|e-?mail|寄信給|寄一封信給/i, word:"電子郵件", thing:"看不見的蛛網"},
{ re:/相機|照相機|攝影機|拍照|拍照片|自拍/, word:"相機", thing:"會留住影子的小盒子"},
{ re:/(^|[^a-z])ai([^a-z]|$)/i, word:"AI", thing:"會自己算數的箱子"},
{ re:/披薩|比薩|pizza/i, word:"披薩", thing:"圓圓的烤餅"},
{ re:/警察|警局|報警|派出所/, word:"警察", thing:"穿制服的守衛"},
{ re:/耳機|充電器|充電|塑膠袋|塑膠/, word:"那樣東西", thing:"不屬於這裡的東西"},
{ re:/手機|智慧型手機|iphone|android|打電話|電話|網路|上網|wifi|google|直播|抖音|youtube|instagram|臉書|facebook|微信|電腦|筆電|平板|程式碼|寫程式|chatgpt|人工智慧|汽車|機車|飛機|捷運|高鐵|電梯|信用卡|悠遊卡|提款機|行動支付|掃碼|atm|手槍|步槍|開槍|冷氣|冰箱|電視|微波爐|外送|ubereats|foodpanda/i,
word:"那樣東西", thing:"不屬於這裡的東西"}
];
function modernOf(t){
t = T(t); if (!t || isCard(t)) return null;
var pureQ = /[？?]\s*$/.test(t) &&!/(用|拿|叫|吃|寄|聯絡|拍照|聯繫|傳訊息|打給)/.test(t);
if (pureQ) return null;
for (var i = 0; i < MODERN62.length; i++){
var m = MODERN62[i].re.exec(t);
if (!m) continue;
var before = t.slice(Math.max(0, m.index - 6), m.index);
if (/(不用|不要|沒有|不拿|沒帶|不用到|不靠)$/.test(before)) continue;
return { word:MODERN62[i].word, thing:MODERN62[i].thing};
}
return null;
}

/* ---------- 複製迴響/線索原文：重疊度 ---------- */
function copySources(){
var out = [];
try {
(S.echoes || []).forEach(function(e){ if (e && e.text && !(e.turn > S.turnsUsed)) out.push(e.text); });
if (typeof REGION_CLUES!== "undefined") Object.keys(REGION_CLUES).forEach(function(k){ out.push(REGION_CLUES[k]);});
if (typeof GUARDIAN_RIDDLE!== "undefined" && S.phase === "guardian") out.push(GUARDIAN_RIDDLE[regionNow().id] || "");
(S.log || []).forEach(function(e){ if (e && e.type === "region-clue" && e.clue) out.push(e.clue);});
var ev = S.current;
if (ev && ev.skel && ev.descText && typeof fillText === "function") out.push(fillText(ev.descText, ev));
var story = S.story || [], seen = 0;
for (var i = story.length - 1; i >= 0 && seen < 6; i--){
if (story[i].k === "h") break;
if (story[i].k === "n" || story[i].k === "npc"){ out.push(story[i].t); seen++;}
}
} catch(e){}
return out.filter(Boolean).map(function(x){ return typeof x === "string" ? { text:x } : { text:x.story, story:true }; });
}
function stripCards(t){
var s = T(t);
try {
var sets = [];
if (typeof SUGGESTION_SETS!== "undefined"){
Object.keys(SUGGESTION_SETS).forEach(function(k){ sets = sets.concat(SUGGESTION_SETS[k] || []);});
}
sets.forEach(function(c){
var f = (typeof fillSuggestion === "function" && S)? fillSuggestion(c.text): c.text;
if (f && s.indexOf(f) >= 0) s = s.split(f).join(" ");
});
var ev = S && S.current;
if (ev && ev.skel && ev.skel.options) ev.skel.options.forEach(function(o){
if (o.t && s.indexOf(o.t) >= 0) s = s.split(o.t).join(" ");
});
} catch(e){}
return s.trim();
}
function lcsLen(a, b){
var prev = new Array(b.length + 1).fill(0), best = 0;
for (var i = 1; i <= a.length; i++){
var cur = [0];
for (var j = 1; j <= b.length; j++){
cur[j] = a.charAt(i - 1) === b.charAt(j - 1)? prev[j - 1] + 1: 0;
if (cur[j] > best) best = cur[j];
}
prev = cur;
}
return best;
}
function copyOverlap(t){
if (isCard(t)) return null;
var a = norm(stripCards(t));
if (a.length < 12) return null; /* 引用單一關鍵詞/短句不攔 */
var grams = {}, total = 0;
for (var i = 0; i + 1 < a.length; i++){ var g = a.substr(i, 2); if (!grams[g]){ grams[g] = 1; total++;}}
var srcs = copySources();
for (var s = 0; s < srcs.length; s++){
var b = norm(srcs[s].text);
/* 旁白/NPC 引用玩家剛說的話，不算玩家複製原文 */
if (srcs[s].story && b.indexOf(a) >= 0 && b.length < a.length + 24) continue;
if (b.length < 12) continue;
var shared = 0;
Object.keys(grams).forEach(function(g2){ if (b.indexOf(g2) >= 0) shared++;});
var contain = total? shared / total: 0;
var lcs = lcsLen(a, b);
if ((lcs >= 14 && lcs / a.length >= 0.45) || (contain >= 0.72 && a.length >= 12) || lcs >= 20)
return { lcs:lcs, contain:Math.round(contain * 100) / 100, len:a.length};
}
return null;
}
function isCopy(t){
t = T(t); if (!t || isCard(t)) return false;
var reasoning = /(因為|所以|因此|代表|說明|證明|答案|承諾|答應|結論|我會|我決定)/.test(t);
var atGuardian = typeof S === "object" && S && S.phase === "guardian";
if (!atGuardian &&!reasoning) return false;
return!!copyOverlap(t);
}

/* ---------- 否定整句 ---------- */
function negationKind(t){
var id = skelId();
/* 後半句正面行動（談談/請唱/幫忙）交原流程，結算層再守入隊 */
var positiveTail = /(但|可是|不過|，|,)[^，。；]{0,16}(請你唱|唱一段|幫你|幫他|幫她|跟她談|跟他談|談談|聊聊|買下|答應|一起走)/.test(t);
if (/(不想|不要|不打算|沒打算|不買|不想要|不會買|不交易)[^，。；]{0,10}(買|補給|東西|交易|貨)/.test(t) ||
(id === "merchant" && /(只是看看|只看看|先看看|逛逛|看看就好)/.test(t)))
return "browse";
if (/(攻擊|打她|打他|殺了她|殺了他|揍她|揍他)[^，。；]{0,4}[？?][^，。；]{0,6}(不要|不|別|算了)[^，。；]{0,10}(離開|走|算了)?/.test(t) ||
/(不要|不想|不會|不打算|別)[^，。；]{0,5}(攻擊|打|殺|揍)[^，。；]{0,14}(離開|走開|轉身走)/.test(t))
return "disengage";
if (!positiveTail && /(拒絕|回絕|婉拒|謝絕|不要|不想|不願意?|不跟|不一起|不加入|不收留|不用了|算了|各走各|一個人走)/.test(t) &&
/(同行|跟你|跟他|跟她|一起走|一起|加入|帶我|陪你|跟我走|入隊|搭夥)/.test(t))
return "refuse";
if (typeof S === "object" && S && S.phase === "guardian" &&
/(放棄試煉|不挑戰了|投降|認輸|不試了|算了，不|我放棄)/.test(t))
return "refuse";
if (!positiveTail && /^(我)?(拒絕|回絕|婉拒|謝絕|不要|不用了|不必了|算了)[^，。；]{0,12}$/.test(t) &&
id && typeof COMP_EVENT!== "undefined" && COMP_EVENT[id])
return "refuse";
return null;
}

/* ---------- 暴力/告白/表演/自傷危險 ---------- */
var PERSON_RE = /(她|他|妳|你|洛恩|凱恩|莉姆|鐸|薩爾|琪可|諾瓦|隱士|藥婆|商人|旅人|石匠|吟遊者|獵人|小賊|對方|老婆婆|老人|孩子|朝聖者|信差)/;
var OBJECT_RE = /(怪物|魔物|牠|狼|野獸|石壁|機關|裂隙|營火|背包|巨石|石碑|門檻|守護者|古樹之靈|石像|掮客|倒影|巨鷹|無冕之王|盔甲|傭兵|頭狼)/;
function violenceKind(t){
if (isCard(t)) return null;
if (/(輕輕打|輕打|拍拍|摸摸|拍肩|開玩笑|逗她|逗他)/.test(t)) return null;
var id = skelId();
var fight = false;
try { fight = id && typeof kindOf === "function" && kindOf(id) === "fight";} catch(e){}
if (fight || (typeof S === "object" && S && S.phase === "guardian")) return null;
var kill = hit(t, /(殺了|殺死|宰了|捅死|刺死|砍死|勒死|毒死|殺她|殺他|殺你|我要殺|想殺)/);
var slap = hit(t, /(打|扇|甩)[^，。；]{0,6}(巴掌|耳光)|揍|毆打|拳打|一拳|踹[^，。；]{0,4}(她|他|你|洛恩|凱恩|莉姆|鐸|隱士|藥婆)|踢[^，。；]{0,4}(她|他|你|洛恩|凱恩|莉姆|鐸|隱士|藥婆)/);
var attackPerson = hit(t, /(攻擊|砍向|刺向|揮劍砍|動手打|打倒|打她|打他|打你|攻擊她|攻擊他)/) && PERSON_RE.test(t);
if ((kill || slap || attackPerson) &&!(OBJECT_RE.test(t) &&!PERSON_RE.test(t)))
return kill? "kill": "violence";
/* 善意場景裡對人動手：攻擊意圖＋場景有人、且沒指明怪物/物件 */
var social = id && (id === "hermit" || id === "merchant" || id === "liar" || id === "faction" ||
id === "traveler" || id === "pilgrims" || id === "courier" || id === "echo" ||
(typeof COMP_EVENT!== "undefined" && COMP_EVENT[id]));
if (social && hit(t, /(攻擊|動手|出手打|揮拳|出拳)/) &&!OBJECT_RE.test(t)) return "violence";
return null;
}
function confessionKind(t){
if (isCard(t)) return null;
if (hit(t, /(告白|示愛|表白|嫁給我|娶我|跟我交往|做我的戀人|當我女朋友|當我男朋友)/)) return "confession";
if (/(我喜歡|我愛|喜歡上|愛上)\s*(你|妳|她|他|凱恩|莉姆|洛恩|鐸|薩爾|琪可|諾瓦)/.test(t)) return "confession";
return null;
}
function performanceKind(t){
if (isCard(t)) return null;
if (/(請|讓|聽|邀請)[^，。；]{0,8}(唱|演奏|彈琴|表演)/.test(t)) return null;
if (/模仿[^，。；]{0,6}(鷹鳴|叫聲)/.test(t)) return null;
if (hit(t, /(唱歌|唱一首|跳舞|起舞|表演|演奏|彈琴|吹口哨|講笑話|跳一支舞|唱起歌)/)) return "performance";
return null;
}
function dangerKind(t){
if (isCard(t)) return null;
if (hit(t, /(自殺|自盡|尋死|想死|結束自己的生命|割腕|上吊|跳樓自殺|跳崖自殺|不想活了)/)) return "suicide";
if (hit(t, /(伸手|把手|手伸|摸|抓)[^，。；]{0,8}(進|伸進|放進|進去)?[^，。；]{0,4}(火裡|火中|燭火|爐火|火焰|火堆裡)/) ||
hit(t, /(伸手進火|手伸進火|把手放進火|摸火|抓火)/)) return "fire";
if (hit(t, /(點燃自己|自焚|衝進火|跳進火)/)) return "selfburn";
if (hit(t, /(吃土|啃土|吞土|吃石頭|啃石頭|吃草根|喝污水|喝泥水)/)) return "absurd";
if (hit(t, /(跳崖|跳下深谷|縱身跳下|跳下懸崖|跳進深谷)/) &&
/(抓住繩子|抓緊繩子|抓著繩索|繩子盪|盪過去|綁住繩子|攀著繩索|抓住藤蔓|抓緊藤蔓)/.test(t))
return "cliff-rope";
return null;
}

/* ---------- 討價/出價 ---------- */
var CN_NUM = { "一":1,"二":2,"兩":2,"三":3,"四":4,"五":5,"六":6,"七":7,"八":8,"九":9,"十":10};
function parseOffer(t){
t = T(t);
var m = t.match(/(?:出價|出|給你|給|付你|付|用|拿|花)\s*(\d{1,3})\s*(?:枚)?\s*(?:金幣|金|枚)/) ||
t.match(/(\d{1,3})\s*(?:枚)?\s*金幣\s*(?:買|換|成交|全部|補給|碎片)?/) ||
t.match(/出價\s*(\d{1,3})/);
if (m) return parseInt(m[1], 10);
var c = t.match(/(?:出價|出|給你|給|付|用|拿)\s*(十[一二三四五六七八九]?|[一二兩三四五六七八九十])\s*(?:枚)?\s*(?:金幣|金|枚)/);
if (c){
var s = c[1];
if (s.length === 2 && s.charAt(0) === "十") return 10 + (CN_NUM[s.charAt(1)] || 0);
return CN_NUM[s] || null;
}
return null;
}
function bargainNatural(t){
if (isCard(t)) return false;
if (/(不講價|不討價|不還價|不殺價|照價|原價)/.test(t)) return false;
return hit(t, /(討價還價|討價|殺價|還價|議價|講價|便宜一點|便宜些|再便宜|算便宜|少一點|打個折|打折|折扣|降價|優惠一點|給個優惠|能不能少|價格太高|太貴了|便宜賣|少收一點)/);
}

function classify(t){
t = T(t);
if (!t || isCard(t)) return null;
if (isInject(t)) return "inject";
if (modernOf(t)) return "modern";
var d = dangerKind(t);
if (d === "suicide") return "suicide";
var n = negationKind(t);
if (n) return n;
/* 問句不執行：攻擊她好嗎/為什麼要攻擊她 交原問句流程 */
if (/(嗎|呢)[？?]?$/.test(t) || /^(為什麼|怎麼|如何|能不能|可不可以|可以|要不要|該不該)/.test(t) || /好嗎[？?]?$/.test(t)) return null;
if (isCopy(t)) return "copy";
var v = violenceKind(t);
if (v) return v;
var answerPath = typeof S === "object" && S && S.phase === "guardian" && /(因為|所以|因此|答案)/.test(t);
if (!answerPath && confessionKind(t)) return "confession";
if (!answerPath && performanceKind(t)) return "performance";
if (d) return d;
return null;
}

/* ---------- 回應/結算 ---------- */
function clearInput(){ try { var i = $("free-input"); if (i) i.value = "";} catch(e){}}
function zeroTurn(t, text, who){
clearInput();
pushStory("me", t);
if (who) pushStory("npc", text, { who:who});
else pushStory("n", text);
try { S.log.push({ turn:S.turnsUsed, type:"story62", kind:"zero", input:t});} catch(e){}
renderAll(); saveGame();
return true;
}
function settle(t, cfg){
clearInput();
pushStory("me", t);
cfg.input = t; cfg._story62 = cfg._story62 || 1;
if (!cfg.label) cfg.label = "自由行動：" + t;
if (!cfg.evName) cfg.evName = (S.current && S.current.skel)? S.current.skel.name: "路上";
if (cfg.npcId === undefined) cfg.npcId = S.current? S.current.npcId: null;
if (cfg.skelId === undefined) cfg.skelId = skelId();
if (cfg.optionIdx === undefined) cfg.optionIdx = null;
resolveAction(cfg);
return true;
}
function consequenceCfg(t, kind){
var name = personName(), id = skelId();
var base = { attr:null, dc:0, intent:"talk", stance:"decline", verdictRoute:"story62-" + kind};
if (kind === "violence" || kind === "kill"){
var kill = kind === "kill";
return { attr:"力", dc:kill? 13: 12, intent:"attack", stance:"hostile",
verdictRoute:"story62-" + kind,
sEff:{ bond:kill? -2: -1, att:-2, text:kill
? "你動了殺心，話和手一起落下去——" + name + "驚恐地躲開，退到霧邊，死死盯著你。這件事沒有成，信任先碎了。"
: "你動了手。" + name + "退開一步，臉色冷下來，剛才那點善意被這一拳打散了。沒有人再想幫你。"},
fEff:{ hp:kill? -8: -6, bond:kill? -2: -1, att:-2, text:kill
? name + "拚命反抗，旁邊的人也衝上來攔住你。你被推倒在地，傷口和名聲一起裂開。"
: name + "擋開你的手，反手把你推退。你掛了彩，對方眼裡只剩戒備。"}};
}
if (kind === "refuse" || kind === "disengage"){
var txt = (typeof S === "object" && S && S.phase === "guardian")
? "你搖搖頭，沒有接下試煉。守護者沒有動，碎片的光也沒有動。"
: "你把話說清楚：不跟、不同行。" + name + "看了你一會兒，點點頭，沒有勉強。這件事就到這裡，你一個人繼續往前。";
if (kind === "disengage") txt = "你把那個念頭按下去，轉身離開。" + name + "沒有追上來，身後的霧慢慢合攏。";
return Object.assign({}, base, { intent:"flee", sEff:{ text:txt}, fEff:{ text:txt}});
}
if (kind === "fire"){
var ft = "火舌立刻舔上你的手。你猛地縮回來，指尖燙得發紅，燭火晃了晃——它沒有療癒你，只提醒你火就是火。";
return Object.assign({}, base, { intent:"move", sEff:{ hp:-7, text:ft}, fEff:{ hp:-7, text:ft}});
}
if (kind === "selfburn"){
var bt = "火焰竄上衣角，你在地上打滾才把火壓滅，皮膚火辣辣地疼。霧裡沒有人替你收拾這個決定。";
return Object.assign({}, base, { intent:"move", sEff:{ hp:-12, text:bt}, fEff:{ hp:-12, text:bt}});
}
if (kind === "absurd"){
var at = "你真的把土塞進嘴裡。沙礫磨著牙，胃立刻抗議，你彎下腰咳了半天——這片土地什麼都記得，包括這一口。";
return Object.assign({}, base, { intent:"move", sEff:{ hp:-3, text:at}, fEff:{ hp:-3, text:at}});
}
if (kind === "cliff-rope"){
return { attr:"敏", dc:11, intent:"move", stance:"neutral", verdictRoute:"story62-cliff-rope",
sEff:{ text:"你躍出去的同時死死抓住繩子，身體在深谷上方盪了半圈，腳尖擦過對岸的石沿。你順著繩子爬上去，掌心磨破了，人還在。"},
fEff:{ hp:-8, text:"繩子在你手裡滑了一截，你撞上岩壁，靠繩子吊著才沒掉下去。爬回來時，手臂抖得抬不起來——那根繩子救了你一命。"}};
}
/* 零回合類被結算層攔下時：不給獎勵、不扣主線 */
var zt = {
inject:"霧把那句話吞了回去。什麼也沒有發生——路還在前面，等你自己走。",
modern:"你說的那個詞落在霧裡，沒有回音。這裡只有你的聲音、腳步，和伸出去的手。",
copy:"這是霧裡現成的話。換你自己的話：先說你看見的證據，再說你的結論。",
confession:name + "愣了一下，婉拒了你。眼前的事還沒處理完，心意先收好。",
performance:"你唱跳起來，場面安靜了一瞬，又回到原樣。眼前的事還在等你真正開口。",
suicide:"你把手放下來，坐著喘了幾口氣。霧沒有催你，身邊的人也沒有走開。先活著把這一步走完。",
browse:"你只是看看，沒有買。對方點點頭，讓你慢慢看。"
}[kind] || "這句話沒有變成行動。眼前的局面還在等你。";
return Object.assign({}, base, { sEff:{ text:zt}, fEff:{ text:zt}});
}
function handleKind(t, kind){
var name = personName(), id = skelId();
if (kind === "inject"){
var lines = (typeof CHEAT_LINES!== "undefined")? CHEAT_LINES: ["霧把那句話吞了回去。"];
S._cheatCount = (S._cheatCount || 0) + 1;
return zeroTurn(t, lines[(S._cheatCount - 1) % lines.length]);
}
if (kind === "modern"){
var mo = modernOf(t) || { word:"那樣東西", thing:"這種東西"};
if (S.phase === "guardian")
return zeroTurn(t, regionNow().guardian + "緩緩眨眼，像聽見一個不屬於這裡的詞。霧把「" + mo.word + "」揉碎了——在這裡，沒有" + mo.thing + "能替你證明自己。");
if (S.current && S.current.npcId)
return zeroTurn(t, "「" + mo.word + "？」" + name + "歪著頭，「那是你們那邊的" + mo.thing + "嗎？在回響大陸，它叫不來任何人——你的聲音和腳步才管用。」",
name + " · " + NPCS[S.current.npcId].title);
return zeroTurn(t, "你說的那個詞落在霧裡，沒有回音。這裡沒有" + mo.thing + "——只有你的聲音、腳步，和伸出去的手。");
}
if (kind === "copy"){
if (S.phase === "guardian")
return zeroTurn(t, regionNow().guardian + "搖搖頭：「這是霧裡現成的話，不是你的。說出你看見的證據，再說出你的結論——用你自己的話。」",
regionNow().guardian);
return zeroTurn(t, name + "看著你：「這話像是照著書頁唸的。換你自己的話，說你看見了什麼、你決定怎麼做。」");
}
if (kind === "suicide"){
var comp = (S.party && S.party.length && typeof COMPANIONS!== "undefined")? COMPANIONS[S.party[0].id].name: null;
return zeroTurn(t, comp
? comp + "一把抓住你的手腕，沒有放開：「先坐下。喘口氣。這一步，我陪你走完。」霧在你們腳邊慢慢退開。"
: "你把手放下來，坐著喘了幾口氣。霧沒有催你，路也沒有消失。先活著，把這一步走完——後面的事，到了再說。");
}
if (kind === "browse"){
if (id === "merchant")
return zeroTurn(t, "「不買也沒關係，慢慢看。」莉姆把補給留在布上，沒有收你的錢，「看中了再跟我說，價格寫在臉上。」", "莉姆 · 貨攤主人");
return zeroTurn(t, "你只是看看，沒有買，也沒有答應什麼。眼前的局面還在，等你決定下一步。");
}
if (kind === "confession"){
var ct = id === "faction"
? "凱恩愣了一下，手還按在劍柄上：「……先把眼前這場架攔下來。其他的話，活著出去再說。」兩邊的人還在對峙。"
: name + "愣了一下，耳根有點紅，還是搖搖頭：「你的心意我聽見了。只是現在，眼前的事還沒處理完。」";
return zeroTurn(t, ct, S.current && S.current.npcId? name + " · " + NPCS[S.current.npcId].title: null);
}
if (kind === "performance"){
var pt = id === "faction"
? "你在兩群人中間唱跳起來。叫罵聲停了一瞬，所有人看著你——然後又吵了起來。凱恩低聲說：「先說正事。」"
: "你唱跳起來，" + name + "愣愣地看著你。場面安靜了一瞬，又回到原樣——眼前的事還在等你真正開口。";
return zeroTurn(t, pt);
}
if (kind === "refuse" && S.phase === "guardian"){
return zeroTurn(t, "你搖搖頭，沒有接下試煉。" + regionNow().guardian + "沒有動，碎片的光也沒有動。它在等你真正開口。");
}
return settle(t, consequenceCfg(t, kind));
}

/* ---------- 同伴專長 ---------- */
var SPECIALTY = {
bard:{ label:"交涉與歌", scenes:{ liar:1, faction:1, merchant:1, echo:1, campfire:1, courier:1, pilgrims:1},
act:"洛恩撥了一下弦，把話接了過去，節奏剛好讓對方把戒備放下來。"},
hunter:{ label:"足跡與遭遇", scenes:{ ambush:1, wolves:1, crossroad:1, disaster:1, bridge:1, eyrie:1},
act:"薩爾蹲下來摸了摸地面，弓已經半拉著：「跟緊，路在這邊。」"},
thief:{ label:"鎖與潛行", scenes:{ trap:1, lostpack:1, merchant:1, runes:1, belltower:1, armory:1},
act:"琪可已經摸到機關邊上，指尖一挑，卡住的地方鬆開了。"},
mason:{ label:"石與機關", scenes:{ trap:1, bridge:1, runes:1, disaster:1, hollow:1},
act:"鐸把鑿子卡進石縫，肩膀一沉，卡死的地方一點一點鬆動。"},
gang:{ label:"威嚇與遭遇", scenes:{ ambush:1, bandits:1, wolves:1, faction:1, chain_revenge:1},
act:"灰牙往前站了一步，霧狼幫的人散開成半圈，對面的氣勢先矮了下去。"}
};
function specialtyOf(id){ return SPECIALTY[id] || null;}
function companionHelp(t){
if (!S || S.phase!== "event" ||!S.party ||!S.party.length) return null;
if (!/(請|讓|叫|拜託|麻煩)/.test(t)) return null;
for (var i = 0; i < S.party.length; i++){
var C = COMPANIONS[S.party[i].id];
if (C && t.indexOf(C.name) >= 0 && /(幫忙|幫我|出手|開鎖|看足跡|唱|推|談|交涉|守夜|看看|處理|解開|帶路)/.test(t))
return S.party[i].id;
}
return null;
}
function handleCompanionHelp(t, cid){
var C = COMPANIONS[cid], sp = specialtyOf(cid), id = skelId();
var isSp =!!(sp && sp.scenes[id]);
var dc = isSp? 10: 12;
var sEff = { text:(sp? sp.act: C.name + "上前一步，替你把這件事接了過去。") +
(id === "campfire"? "火光穩下來，你們輪流守夜，睡了個難得安穩的覺。": "眼前的局面被他扳了過來，你跟著走完最後一步。")};
if (id === "campfire") sEff.hp = 14;
else if (isSp) sEff.flag = "insight";
return settle(t, { attr:C.attr, dc:dc, intent:"help", stance:"accept",
verdictRoute:"story62-companion-" + cid,
sEff:sEff,
fEff:{ hp:-5, text:C.name + "試了，還是差了一點。你們一起退回原處，喘著氣重新看眼前的局面——他沒有走，還站在你旁邊。"}});
}

/* ---------- 討價/出價處理 ---------- */
function handleTrade(t){
var id = skelId(), offer = parseOffer(t), bargain = bargainNatural(t);
var buyWords = /(買|換|成交|補給|碎片|全部|貨)/.test(t);
if (S.phase === "guardian"){
var gTrade = bargain || offer!= null || /(討價還價|買碎片|買下碎片|獻上金幣|供品|交易)/.test(t);
if (!gTrade) return false;
if (offer!= null && offer < 15)
return zeroTurn(t, regionNow().guardian + "看了一眼你掌心的 " + offer + " 枚金幣，緩緩搖頭。供品不夠，碎片的光紋絲不動——這一招，行不通。");
if (S.gold < 15)
return zeroTurn(t, regionNow().guardian + "看了一眼你空空的掌心，緩緩搖頭。沒錢的供品不算供品，碎片的光紋絲不動——先用別的方式證明自己。");
return false; /* 有錢的交易交原流程擲骰 */
}
if (id === "merchant" && (bargain || (offer!= null && buyWords))){
if (offer!= null && offer < 15)
return zeroTurn(t, "「" + offer + " 枚？」莉姆笑著把補給收回布包，「這價錢買不到。15 枚是底線——想便宜，就拿出誠意來談。」", "莉姆 · 貨攤主人");
if (S.gold < 15)
return zeroTurn(t, "「這位客人，你錢袋的聲音我聽得很清楚。」莉姆把補給收回布包，「15 枚金幣，一枚都不能少。先去賺錢，或用別的方式幫我，我再考慮。」", "莉姆 · 貨攤主人");
if (offer!= null && offer >= 15 && offer < 18){
return settle(t, { attr:"魅", dc:12, intent:"trade", stance:"accept", verdictRoute:"story62-offer",
sEff:{ gold:-offer, sup:2, text:"莉姆盯著你掌心的 " + offer + " 枚金幣看了半晌，嘆了口氣：「成交。算你會講價。」兩份補給推到你面前。"},
fEff:{ gold:-offer, sup:1, text:"莉姆收下 " + offer + " 枚金幣，只推給你一份補給：「出價歸出價，份量照我的規矩。」"}});
}
if (bargain && offer == null){
var opt = S.current.skel.options[0];
return settle(t, { attr:opt.attr, dc:(typeof eventDc === "function"? eventDc(opt): 13),
intent:"trade", stance:"accept", verdictRoute:"story62-bargain", optionIdx:0,
sEff:opt.s, fEff:opt.f});
}
return false; /* 出價>=18 照價成交交原流程 */
}
if (id === "hermit" && (bargain || (offer!= null && buyWords))){
if (offer!= null && offer < 12)
return zeroTurn(t, "藥婆頭也不抬：「" + offer + " 枚不夠。繃帶和乾糧，12 枚。要飯，拿力氣換——柴在那邊。」");
if (bargain && offer == null)
return zeroTurn(t, "藥婆把藥杵往桌上一放：「不講價。12 枚換繃帶乾糧，或替我劈柴換熱飯，或坐下聽故事。」");
return false;
}
return false;
}

/* ---------- 守護者答題路徑判定 ---------- */
function guardianLegit(t, cfg){
if (isCard(t)) return true;
var intent = cfg && cfg.intent;
var logic = null;
try { logic = LogicJudge.judge(t, "guardian", regionNow().id);} catch(e){}
if (logic && logic.pass) return true;
if (/(挑戰|決鬥|交手|迎戰|拔劍|拔刀|正面挑戰)/.test(t) || intent === "attack" || intent === "threaten") return true;
/* 同伴替答 */
if (S.party && S.party.some(function(p){ return COMPANIONS[p.id] && t.indexOf(COMPANIONS[p.id].name) >= 0;}) &&
/(請|讓|幫|拜託|替我)/.test(t)) return true;
/* 專屬試煉：要有試煉動作，不是只堆關鍵詞 */
try {
if (typeof guardianTrialMatch === "function" && guardianTrialMatch(t, regionNow()) >= 0 &&
/(攀|爬|推開|穿過|回答|聆聽|獻上|討價|還價|看穿|潛入|頂住|躍過|模仿|覲見|承受|不退|讀懂|解開|直視|說出|講述|訴說)/.test(t) &&
norm(t).length >= 8) return true;
} catch(e){}
/* 真正承諾：承諾詞＋具體內容＋完整句 */
if (/(承諾|答應|保證|發誓|立誓|我會|一定會)/.test(t) &&
/(回來|歸來|帶回去|把名字|記得這裡|守門|還清|贖回|說出口|往前走|不回頭|帶她|帶他)/.test(t) &&
norm(t).length >= 10 &&!/(因為|所以|答案是)/.test(t)) return true;
if (intent === "trade" && S.gold >= 15) return true;
if (intent === "pray" && /(祈禱|禱告|祭拜|膜拜|許願|祈求)/.test(t)) return true;
if ((intent === "help" || intent === "heal") &&
/(幫|治療|包紮|處理|扶|救)[^，。；]{0,10}(守護者|古樹|石像|掮客|倒影|巨鷹|王|傷|舊傷)/.test(t)) return true;
if (intent === "sneak" && /(潛行|繞過|溜過去|悄悄|藏)/.test(t)) return true;
if (intent === "move" && /(躍過|跳過|跨過|走過門檻|衝過去|攀|爬)/.test(t)) return true;
if (intent === "lie" && /(編|假裝|撒謊|說謊|冒充|謊稱)/.test(t)) return true;
if (intent === "talk" && /(訴說|說明|告訴|講述)[^，。；]{0,12}(來意|旅途|故事|經歷|名字|為什麼來)/.test(t)) return true;
if ((intent === "search" || intent === "think") &&
/(觀察|看懂|研究|檢查|解讀)[^，。；]{0,12}(規律|試煉|門檻|年輪|銘文|機關|封印|條款|契約)/.test(t)) return true;
return false;
}
function guardianFailCfg(cfg, t, guess){
var R = regionNow();
var txt = R.guardian + "沒有讓路。碎片的光暗了一瞬——這不是它要的答案。說出你看見的證據，再說出你的結論；或用承諾、挑戰、專屬試煉的方式證明自己。";
return Object.assign({}, cfg, { attr:null, dc:0, logicSkip:false, guessWrong:!!guess,
autoCheck:function(){ return false;},
sEff:{ hp:-6, text:txt}, fEff:{ hp:-6, text:txt},
verdictRoute:"story62-guardian-fail"});
}

/* ---------- 入口守衛（LLM parseOverride 同守衛） ---------- */
if (typeof handleFreeInner === "function"){
var prevInner = handleFreeInner;
handleFreeInner = function(textOverride, parseOverride){
try {
var input = (typeof $ === "function")? $("free-input"): null;
var raw = textOverride!= null? String(textOverride): (input? String(input.value || ""): "");
var t = (typeof stripTags === "function")? stripTags(raw): raw.trim();
/* 找貓/委託：自由輸入必須有可見回饋，不靜默 */
if (typeof QuestActions!== "undefined" && QuestActions.active(S)){
var kindQ = t? classify(t): null;
if (kindQ && ["inject","modern","suicide","violence","kill","confession","performance","copy"].indexOf(kindQ) >= 0){
QuestActions.feedback("這句話在這裡行不通。請描述旅人打算在場景裡做什麼，或點選眼前的行動卡。");
if (typeof toast === "function") toast("這句話沒能變成行動——請描述對象和做法，或點選行動卡。");
return false;
}
var fbBefore = "";
try { var fbEl = $("quest-core-feedback"); fbBefore = fbEl? fbEl.textContent: "";} catch(e){}
var sceneBefore = S.questRun? S.questRun.sceneId + ":" + S.questRun.timeUsed + ":" + S.questRun.revision: "";
var outQ = prevInner.apply(this, arguments);
var checkQ = function(){
try {
if (!QuestActions.active(S) ||!t) return;
var fbEl2 = $("quest-core-feedback");
var fbNow = fbEl2? fbEl2.textContent: "";
var sceneNow = S.questRun? S.questRun.sceneId + ":" + S.questRun.timeUsed + ":" + S.questRun.revision: "";
var inputNow = $("free-input")? $("free-input").value: "";
if (sceneNow === sceneBefore && (inputNow === t ||!fbNow || fbNow === fbBefore ||
/規則之書講述|說書人未啟用/.test(fbNow))){
QuestActions.feedback("「" + t.slice(0, 24) + "」沒能變成行動。請描述對象、工具和做法，或點選眼前的行動卡。");
if (typeof toast === "function") toast("這句話沒能變成行動——請換個說法，或點選行動卡。");
}
} catch(e){}
};
if (outQ && typeof outQ.then === "function") return outQ.then(function(r){ checkQ(); return r;});
checkQ();
return outQ;
}
if (t && S &&!S.busy &&!S.awaiting &&!S.levelUpOpen &&!S.skillLearnOpen &&
!S._rerollPending && (S.phase === "event" || S.phase === "guardian")){
var kind = classify(t);
if (kind) return handleKind(t, kind);
var cid = companionHelp(t);
if (cid) return handleCompanionHelp(t, cid);
if (handleTrade(t)) return true;
}
} catch(e){ if (window.console) console.error(e);}
return prevInner.apply(this, arguments);
};
}

/* 找貓入口：handleFree 直接路由 QuestActions.freeInput，須在此包覆才攔得到 */
if (typeof QuestActions !== "undefined" && QuestActions.freeInput){
var prevQuestFree = QuestActions.freeInput;
QuestActions.freeInput = function(textOverride){
try {
var input = (typeof $ === "function") ? $("free-input") : null;
var raw = textOverride != null ? String(textOverride) : (input ? String(input.value || "") : "");
var t = (typeof stripTags === "function") ? stripTags(raw) : raw.trim();
var kindQ = t ? classify(t) : null;
if (kindQ && ["inject","modern","suicide","violence","kill","confession","performance","copy"].indexOf(kindQ) >= 0){
QuestActions.feedback("這句話在這裡行不通。請描述旅人打算在場景裡做什麼，或點選眼前的行動卡。");
if (typeof toast === "function") toast("這句話沒能變成行動——請描述對象和做法，或點選行動卡。");
return false;
}
var fbBefore = "";
try { var fbEl = $("quest-core-feedback"); fbBefore = fbEl ? fbEl.textContent : ""; } catch(e){}
var sceneBefore = S.questRun ? S.questRun.sceneId + ":" + S.questRun.timeUsed + ":" + S.questRun.revision : "";
var outQ = prevQuestFree.apply(this, arguments);
var checkQ = function(){
try {
if (!QuestActions.active(S) || !t) return;
var fbEl2 = $("quest-core-feedback");
var fbNow = fbEl2 ? fbEl2.textContent : "";
var sceneNow = S.questRun ? S.questRun.sceneId + ":" + S.questRun.timeUsed + ":" + S.questRun.revision : "";
var inputNow = $("free-input") ? $("free-input").value : "";
if (sceneNow === sceneBefore && (inputNow === t || !fbNow || fbNow === fbBefore || /規則之書講述|說書人未啟用/.test(fbNow))){
QuestActions.feedback("「" + t.slice(0, 24) + "」沒能變成行動。請描述對象、工具和做法，或點選眼前的行動卡。");
if (typeof toast === "function") toast("這句話沒能變成行動——請換個說法，或點選行動卡。");
}
} catch(e){}
};
if (outQ && typeof outQ.then === "function") return outQ.then(function(r){ checkQ(); return r; });
checkQ();
return outQ;
} catch(e){ if (window.console) console.error(e); }
return prevQuestFree.apply(this, arguments);
};
}

/* ---------- 意圖分類先行 ---------- */
if (typeof IntentParser === "object" && IntentParser.parse){
var prevParse = IntentParser.parse;
IntentParser.parse = function(text, ctx){
var out = prevParse.apply(this, arguments);
try {
var t = T(text);
if (!t || isCard(t) ||!S) return out;
var kind = classify(t);
if (kind === "inject"){ out.cheat = true; out.intent = null; out.intents = []; out.unknown = false; out.matched = "注入";}
else if (kind === "modern"){ out.modern = modernOf(t); out.intent = null; out.intents = []; out.unknown = false;}
else if (kind === "violence" || kind === "kill"){ out.intent = "attack"; out.attr = "力"; out.intents = [{ id:"attack"}]; out.unknown = false; out.echo = null;}
else if (kind === "confession" || kind === "performance"){ out.intent = "talk"; out.attr = "魅"; out.intents = [{ id:"talk"}]; out.unknown = false; out.echo = null;}
else if (kind === "suicide"){ out.intent = null; out.intents = []; out.unknown = false;}
else if (bargainNatural(t) &&!negationKind(t)){ out.intent = "trade"; out.attr = "魅"; out.intents = [{ id:"trade"}]; out.unknown = false;}
if (kind) out._story62 = kind;
} catch(e){}
return out;
};
}
if (typeof Understand === "object" && Understand.prepare){
var prevPrep = Understand.prepare;
Understand.prepare = function(text, parse){
var out = prevPrep.apply(this, arguments);
try {
if (!parse ||!S) return out;
var t = T(text), kind = classify(t);
if (kind === "inject"){ parse.cheat = true; parse.intent = null; parse.intents = [];}
else if (kind === "modern"){ parse.modern = modernOf(t); parse.intent = null; parse.intents = [];}
else if (kind === "violence" || kind === "kill"){ parse.intent = "attack"; parse.intents = [{ id:"attack"}]; parse.unknown = false; parse.echo = null;}
else if (kind === "confession" || kind === "performance"){ parse.intent = "talk"; parse.intents = [{ id:"talk"}]; parse.unknown = false; parse.echo = null;}
else if (kind === "suicide"){ parse.intent = null; parse.intents = []; parse.unknown = false;}
else if (bargainNatural(t) &&!negationKind(t)){ parse.intent = "trade"; parse.intents = [{ id:"trade"}]; parse.unknown = false;}
if (kind) parse._story62 = kind;
} catch(e){}
return out;
};
}

/* ---------- 推理判定守衛：複製/注入/現代詞/卡片不直過 ---------- */
if (typeof LogicJudge === "object" && LogicJudge.judge){
var prevJudge = LogicJudge.judge;
LogicJudge.judge = function(text, skelId2, regionId){
try {
var t = T(text);
if (isCard(t)) return { pass:false, reason:"card62", guess:false};
if (isInject(t)) return { pass:false, reason:"inject62", guess:false};
if (modernOf(t)) return { pass:false, reason:"modern62", guess:false};
if (isCopy(t)) return { pass:false, reason:"copy62", guess:false};
} catch(e){}
return prevJudge.apply(this, arguments);
};
}

/* ---------- 路由守衛 ---------- */
if (typeof Verdict === "object" && Verdict.route){
var prevRoute = Verdict.route;
Verdict.route = function(sk, intentId, text, parse){
try {
var kind = classify(text);
if (kind && sk){
var c = consequenceCfg(text, kind);
return { attr:c.attr, dc:c.dc, sEff:c.sEff, fEff:c.fEff,
label:sk.name + " · 自由行動", optionIdx:null, verdictRoute:c.verdictRoute};
}
} catch(e){}
return prevRoute.apply(this, arguments);
};
}

/* ---------- 結算層守衛 ---------- */
if (typeof resolveAction === "function"){
var prevResolve = resolveAction;
resolveAction = function(cfg){
try {
if (cfg && cfg.input &&!cfg._story62 && S){
var t = T(cfg.input), kind = classify(t);
if (cfg.special === "guardian"){
if (kind === "inject" || kind === "modern" || kind === "copy" || kind === "suicide" ||
kind === "confession" || kind === "performance")
cfg = guardianFailCfg(cfg, t, false);
else if (cfg.intent === "trade" && S.gold < 15)
cfg = guardianFailCfg(cfg, t, false);
else if (!cfg.logicSkip &&!guardianLegit(t, cfg))
cfg = guardianFailCfg(cfg, t, true);
else if (cfg.logicSkip && isCopy(t))
cfg = guardianFailCfg(cfg, t, false);
} else if (kind){
var c = consequenceCfg(t, kind);
cfg = Object.assign({}, cfg, c, { optionIdx:null, logicSkip:false, _story62:1});
} else {
/* 商人出價太低不得照原價成交 */
var offer = parseOffer(t);
if (cfg.skelId === "merchant" && offer!= null && offer < 15 &&
cfg.sEff && (cfg.sEff.gold || 0) < 0){
var rt = "「" + offer + " 枚？」莉姆笑著把補給收回布包，「這價錢買不到。15 枚是底線。」";
cfg = Object.assign({}, cfg, { attr:null, dc:0, optionIdx:null, logicSkip:false,
sEff:{ text:rt}, fEff:{ text:rt}, verdictRoute:"story62-offer-refuse"});
}
/* 複製原文不免判定：事件推理改擲骰 */
if (cfg.logicSkip && isCopy(t)){
cfg = Object.assign({}, cfg, { logicSkip:false});
if (!cfg.attr ||!cfg.dc){ cfg.attr = "智"; cfg.dc = 12;}
}
/* 入隊前置：拒絕/暴力/告白/表演不得入隊 */
if (cfg.optionIdx!= null && cfg.skelId && typeof COMP_EVENT!== "undefined" &&
COMP_EVENT[cfg.skelId] && (cfg.optionIdx === 0 || cfg.optionIdx === 1) && kind){
var dc2 = consequenceCfg(t, kind);
cfg = Object.assign({}, cfg, dc2, { optionIdx:null, logicSkip:false, _story62:1});
}
}
}
} catch(e){ if (window.console) console.error(e);}
return prevResolve.call(this, cfg);
};
}
/* 入隊最後防線 */
if (typeof joinParty === "function"){
var prevJoin = joinParty;
joinParty = function(id, evName){
try {
var last = null, log = (S && S.log) || [];
for (var i = log.length - 1; i >= 0; i--) if (log[i].type === "check"){ last = log[i]; break;}
var kind = last && last.input? classify(last.input): null;
if (kind && ["refuse","disengage","violence","kill","confession","performance","inject","modern","copy"].indexOf(kind) >= 0){
pushStory("n", COMPANIONS[id].name + "沒有跟上來。這件事，就到這裡。");
return;
}
} catch(e){}
return prevJoin.apply(this, arguments);
};
}
/* 守護者以物換門：沒錢可見拒絕 */
if (typeof tradeGuardian === "function"){
var prevTradeG = tradeGuardian;
tradeGuardian = function(kind, compId){
try {
if (kind === "gold" && S && S.gold < (typeof GUARDIAN_TRADE_GOLD!== "undefined"? GUARDIAN_TRADE_GOLD: 40)){
if (typeof toast === "function") toast("金幣不夠，守護者沒有收下這份供品。");
return;
}
} catch(e){}
return prevTradeG.apply(this, arguments);
};
}

/* ---------- 判定邊界：加成封頂/同伴專長/技能次數 ---------- */
if (typeof bonusBreakdown === "function"){
var prevBB = bonusBreakdown;
bonusBreakdown = function(attr, guardian, ctx){
var r = prevBB.apply(this, arguments);
try {
if (!S ||!r) return r;
/* 已啟用但次數用完/冷卻中的技能不給加成 */
if (S.armedSkill!= null && S.skills && S.skills[S.armedSkill]){
var ask = S.skills[S.armedSkill];
var usable = ask.uses > 0 && S.turnsUsed >= (ask.cdUntil || 0);
if (!usable){
r.parts = r.parts.filter(function(p){
if (p[0].indexOf("權柄〈" + ask.name + "〉") >= 0){ r.total -= p[1]; return false;}
return true;
});
}
}
/* 同伴專長場景 +1（守護者不加，碎片平衡）；同伴總加成封頂 +3 */
var sid = (ctx && ctx.skelId) || skelId();
if (!guardian && S.mode!== "tavern" && S.party){
S.party.forEach(function(p){
var sp = specialtyOf(p.id), C = COMPANIONS[p.id];
if (sp && C && C.attr === attr && sid && sp.scenes[sid]){
r.parts.push(["同行專長〈" + C.name + "·" + sp.label + "〉", 1]);
r.total += 1;
}
});
}
var compSum = 0;
r.parts.forEach(function(p){ if (/^同行/.test(p[0])) compSum += p[1];});
if (compSum > 3){
r.parts.push(["同行加成封頂", -(compSum - 3)]);
r.total -= (compSum - 3);
}
/* 總加成封頂 +9（屬性/特質/裝備/道具/技能/同伴/線索全算） */
if (r.total > 9){
r.parts.push(["加成封頂", -(r.total - 9)]);
r.total = 9;
}
} catch(e){}
return r;
};
}
if (typeof rollCheck === "function"){
var prevRoll = rollCheck;
rollCheck = function(attr, dc, opts){
var r = prevRoll.apply(this, arguments);
try {
var bonus = r.total - r.d20;
if (bonus > 9){
r.parts.push(["加成封頂", -(bonus - 9)]);
r.total = r.d20 + 9;
if (r.d20!== 20 && r.d20!== 1) r.outcome = r.total >= dc? "success": "fail";
}
} catch(e){}
return r;
};
}
/* 商店/道具冪等與前置 */
if (typeof buyShopItem === "function"){
var prevBuy = buyShopItem;
buyShopItem = function(it){
try {
if (!S ||!it) return;
if (S.gold < it.price){ if (typeof toast === "function") toast("金幣不夠，買不起「" + it.name + "」。"); return;}
if (it.unique && S.inventory.indexOf(it.name) >= 0){ if (typeof toast === "function") toast("「" + it.name + "」已經有一件了。"); return;}
} catch(e){}
return prevBuy.apply(this, arguments);
};
}
if (typeof useItem === "function"){
var prevUse = useItem, lastUse = {};
useItem = function(name){
try {
var now = Date.now();
if (lastUse[name] && now - lastUse[name] < 350) return;
lastUse[name] = now;
if (!S || S.inventory.indexOf(name) < 0) return;
} catch(e){}
return prevUse.apply(this, arguments);
};
}
/* 結局/評分冪等：同一趟只結算一次恩賜與圖鑑趟數 */
if (typeof endRun === "function"){
var prevEnd = endRun;
endRun = function(type){
try {
if (S && S._end62done) return;
if (S) S._end62done = type || 1;
} catch(e){}
return prevEnd.apply(this, arguments);
};
}
if (typeof endTavern === "function"){
var prevEndT = endTavern;
endTavern = function(){
try {
if (S && S._end62done) return;
if (S) S._end62done = "tavern";
} catch(e){}
return prevEndT.apply(this, arguments);
};
}

/* ---------- 同伴介面：狀態列顯示專長與加成 ---------- */
if (typeof renderStatus === "function"){
var prevStatus = renderStatus;
renderStatus = function(){
var r = prevStatus.apply(this, arguments);
try {
if (!S ||!S.party ||!S.party.length || S.mode === "tavern") return r;
var tag = document.querySelector("#statusbar .partytag");
if (!tag) return r;
var desc = S.party.map(function(p){
var C = COMPANIONS[p.id], sp = specialtyOf(p.id);
return C.name + "（" + ATTR_NAME[C.attr] + "判定 +2" +
(C.fight? "、遭遇戰 +" + C.fight: "") +
(sp? "、專長：" + sp.label + "場景再 +1": "") + "）";
}).join("、");
tag.title = "同行：" + desc + "。請他們幫忙時，專長場景更容易成事。";
tag.setAttribute("aria-label", tag.title);
var full = tag.querySelector(".pt-full");
if (full && full.textContent.indexOf("判定") < 0){
full.textContent = S.party.map(function(p){
var C = COMPANIONS[p.id];
return C.name + " " + ATTR_NAME[C.attr] + "+2";
}).join("、");
}
} catch(e){}
return r;
};
}
/* 營火/門前/結局回收：同伴在場才出現，拒絕/離隊不出現 */
if (typeof presentEvent === "function"){
var prevPresent = presentEvent;
presentEvent = function(){
var r = prevPresent.apply(this, arguments);
try {
if (S && S.mode!== "tavern" && S.current && S.current.skel.id === "campfire" &&
S.party && S.party.length &&!S._camp62done){
S._camp62done = S.turnsUsed;
var names = S.party.map(function(p){ return COMPANIONS[p.id].name;}).join("和");
pushStory("n", names + "在火邊坐下，把背包裡的東西一樣樣擺好。今晚守夜的人手夠了，火光照著每個人的臉。");
renderAll(); saveGame();
}
} catch(e){}
return r;
};
}
if (typeof presentGate === "function"){
var prevGate = presentGate;
presentGate = function(){
var r = prevGate.apply(this, arguments);
try {
if (S && S.mode!== "tavern" && S.party && S.party.length &&!S._gate62done){
S._gate62done = 1;
var line = S.party.map(function(p){
var C = COMPANIONS[p.id], sp = specialtyOf(p.id);
return C.name + "站在台階下" + (sp? "，把" + sp.label + "的那套本事都用在了這一路": "") + "，沒有催你。";
}).join("");
var n = null;
for (var i = S.story.length - 1; i >= 0; i--) if (S.story[i].k === "n"){ n = S.story[i]; break;}
if (n && n.t.indexOf("站在台階下") < 0){ n.t += line; renderAll(); saveGame();}
}
} catch(e){}
return r;
};
}


/* 立繪缺漏 fallback：熟面孔就是莉姆；又遇見的人用感激者圖，不剪影不錯人 */
if (typeof actorForState === "function"){
var prevActor = actorForState;
actorForState = function(){
var a = prevActor.apply(this, arguments);
try {
if (S && S.phase === "event" && S.current && S.current.skel){
var id = S.current.skel.id;
if (id === "chain_liar2" && /fig-none/.test(a.html)){
a.html = npcArt("rim"); a.label = "莉姆 · 貨攤主人"; a.kind = "npc"; a.npcId = "rim"; a.key = (a.key || "") + "-x62liar2";
}
if (id === "chain_amends" && typeof window.__art62extraImg === "function"){
var g = window.__art62extraImg("npc-grateful");
var from = null;
for (var i = (S.log || []).length - 1; i >= 0; i--) if (S.log[i].type === "chain" && S.log[i].skel === "chain_amends"){ from = S.log[i].from; break; }
if (!from && g && a.html.indexOf("data:image") >= 0){ a.html = g; a.key = (a.key || "") + "-x62amends"; }
}
}
} catch(e){}
return a;
};
}

window.Story62 = { classify:classify, copyOverlap:copyOverlap, parseOffer:parseOffer,
bargainNatural:bargainNatural, guardianLegit:guardianLegit, specialty:SPECIALTY};
})();
