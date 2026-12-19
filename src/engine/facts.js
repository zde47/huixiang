/* 純規則：由實際歷史紀錄推導在隊／見過／承諾等事實。禁止 DOM。 */
import { COMPANIONS } from '../data/npcs.js';

function storyFeats(type){
  storyState();
  var f = {
    force:S.feats.force, plunder:S.feats.plunder, spare:S.feats.spare, tribute:S.feats.tribute, gang:S.feats.gang,
    joined:S.feats.joined, left:S.partyLeft.length, party:S.party.length, pacts:S.bloodPacts || 0, trades:S.feats.trades,
    lies:S.echoes.filter(function(e){ return e.type === "lie"; }).length,
    helps:S.echoes.filter(function(e){ return e.type === "help"; }).length,
    promises:S.echoes.filter(function(e){ return e.type === "promise"; }).length,
    stay:type === "stay", promisedName:!!(S.acts[3] && S.acts[3].idx === 0)
  };
  var firstFight = null;
  S.log.forEach(function(e){ if (!firstFight && e.type === "check" && e.approach === "force" && (e.outcome === "success" || e.outcome === "crit")) firstFight = e.event; });
  f.firstFight = firstFight;
  return f;
}

/* 留下守門的同行者和吵翻離開的，分開算 */
function gateKeeperIds(){
  return (S.log || []).filter(function(e){ return e.type === "companion-leave" && e.why === "留下替你守門"; }).map(function(e){ return e.companion; });
}

function leftIds(){ var g = gateKeeperIds(); return (S.partyLeft || []).filter(function(id){ return g.indexOf(id) < 0; }); }

function compNames(ids){ return ids.map(function(id){ return COMPANIONS[id].name; }).join("、"); }

function identityFacts(f){
  var facts = [];
  if (f.force) facts.push("正面打贏過" + cnNum(f.force) + "場仗");
  if (f.plunder) facts.push("搜刮過" + cnNum(f.plunder) + "次倒下的對手");
  if (f.spare) facts.push("饒過" + cnNum(f.spare) + "次對手");
  if (f.gang) facts.push("霧狼幫跟了你");
  if (f.tribute) facts.push("收過霧狼幫的買路錢");
  if (f.lies) facts.push("說過" + cnNum(f.lies) + "次謊");
  if (f.helps) facts.push("幫過" + cnNum(f.helps) + "次別人");
  if (f.promises) facts.push("許過" + cnNum(f.promises) + "個承諾");
  if (S.party.length) facts.push("身邊還跟著" + partyNames().join("和"));
  if (leftIds().length) facts.push(compNames(leftIds()) + "中途離開了你");
  if (gateKeeperIds().length) facts.push(compNames(gateKeeperIds()) + "留在守護者身邊，替你守門");
  if (f.pacts) facts.push("以血換過門");
  if (f.trades) facts.push("用身上的東西換過碎片");
  if (S.acts[3]) facts.push(Facts.act3Fact());
  return facts;
}


/* ============================================================
   擴充（四十二）：依測試回報，從共同成因修
   成因一：沒有記下「實際發生了什麼」→ Facts：手記、說謊者、殘影的狀態都從紀錄推出，後面的文字照它寫
   成因二：輸入理解由關鍵字層依序搶答 → Understand：先看推理、反問、對象、裝備、玩笑，再交給判讀
   成因三：說明與規則各算各的 → 面板、大廳、裁定報告、自創權柄都改用同一份計算
   成因四：接了模型時，規則層前攔後補 → 說書人拿到整段結果，回來時整段替換
   成因五：文字拼接沒有文法 → 行動句先分出「動作」與「說出口的話」，代名詞照身分
   成因六：冷卻只算「幕」，守護者的回合不算 → 不佔幕的行動也讓冷卻往前走
   ============================================================ */

/* ---------- 成因一：實際發生的事 ---------- */
var Facts = (function(){
  var DESTROY = /(劈爛|劈碎|劈開|劈成|撕爛|撕碎|撕掉|撕成|燒掉|燒了|燒成|點火燒|丟掉|丟進|丟到|扔掉|扔進|扔到|踢進|踢到|毀掉|毀了|砸爛|砸碎|踩爛|踩碎|踩進)/;
  var UNREAD = /(不(打算|想|要|願|去|必)?(翻開|翻|讀|看|打開)|沒(有)?(翻開|翻|讀|打開)|懶得(翻|讀|看)|看都不看|連看都不看)/;
  var AMNESIA = /(失憶|忘了自己|不記得自己|記不得自己|沒有記憶|想不起自己)/;
  function hit(t, re){
    var m = re.exec(String(t || ""));
    return !!(m && !IntentParser._negated(String(t), m.index));
  }
  function lastCheck(skel){
    var L = (S && S.log) || [];
    for (var i = L.length - 1; i >= 0; i--) if (L[i].type === "check" && L[i].skel === skel) return L[i];
    return null;
  }
  function routeOf(e){ return (e && e.verdict && e.verdict.route) || ""; }
  /* 手記：毀掉、沒拿、沒翻開、讀過、讀得零碎、循著路標、對霧喊 */
  function journal(){
    if (!S || !S.acts) return "none";
    var e = lastCheck("act1"), a = S.acts[1];
    if (!e && !a) return "none";
    var t = String((e && e.input) || ""), r = routeOf(e);
    if (/^journal-destroy/.test(r) || (t && hit(t, DESTROY))) return "gone";
    if (/^disengage|cold-farewell/.test(r)) return "left";
    if (t && UNREAD.test(t)) return "unread";
    var idx = a ? a.idx : null;
    if (idx === 0) return a.ok ? "read" : "skimmed";
    if (idx === 1) return "followed";
    if (idx === 2) return "called";
    return a && a.ok ? "read" : "skimmed";
  }
  function hasJournal(){ return ["read","skimmed","followed","called","unread"].indexOf(journal()) >= 0; }
  /* 看過手記上的筆跡（讀過，或循著手記裡畫的路標） */
  function knowsHand(){ return ["read","skimmed","followed"].indexOf(journal()) >= 0; }
  function writer(){ return knowsHand() ? "寫手記的那個人" : "寫那一頁的人"; }
  /* 守護者前能拿來當線索的東西：只有真的讀到、看到、聽到的才算 */
  function clue(regionIdx){
    if (!S || !S.acts) return null;
    var a = S.acts[regionIdx + 1];
    if (!a || !a.ok) return null;
    if (regionIdx === 0){
      var j = journal();
      if (j === "gone" || j === "left") return null;
      return ["手記的線索", "路標旁的刻字", "霧裡的回答"][a.idx] || (j === "read" ? "手記的線索" : null);
    }
    if (regionIdx === 1) return ["界碑上的稱號", "界碑上的筆跡"][a.idx] || null;
    if (regionIdx === 2) return ["答應帶回的名字", "讀出的真名", "只信自己的判斷"][a.idx] || null;
    return null;
  }
  function clueNote(regionIdx){
    var c = clue(regionIdx);
    if (!c) return "";
    return { "手記的線索":"或手記裡讀到的事", "路標旁的刻字":"或路標旁刻著的字", "霧裡的回答":"或霧裡應你的那句話",
             "界碑上的稱號":"或界碑上讀到的事", "界碑上的筆跡":"或界碑上比對出的事",
             "答應帶回的名字":"或那一頁上寫的事", "讀出的真名":"或那一頁上讀出的名字", "只信自己的判斷":"或你自己的判斷" }[c] || "";
  }
  function canCite(regionIdx){ return !!clue(regionIdx); }
  function act3Fact(){
    var a = S && S.acts && S.acts[3];
    if (!a) return "讀過那一頁";
    var w = writer();
    return ["答應過把" + w + "的名字帶回家", "讀出了" + w + "的真名", "燒掉了那最後一頁"][a.idx] || "讀過那一頁";
  }
  /* 說謊的旅人：上一次實際怎麼收場（下一次見面時對方怎麼記得你） */
  function liarFoe(ok, idx, e){
    var r = routeOf(e);
    if (r === "trust") return ok ? "上次收了你引路費的" : "上次把你騙進死路的";
    if (/^disengage|cold-farewell/.test(r)) return "上次被你晾在路口的";
    if (idx === 0) return ok ? "上次被你當場拆穿的" : "上次把你騙進死路的";
    if (idx === 1) return ok ? "上次被你反將一軍的" : "上次跟你互相試探的";
    if (idx === 2) return ok ? "上次被你當場逼問的" : "上次被你質問卻沒說實話的";
    return ok ? "上次被你看穿的" : "上次把你騙進死路的";
  }
  /* 諾瓦：聽完了、聽了一半、轉身不理 */
  function nova(){
    var e = lastCheck("echo");
    if (!e) return "none";
    var r = routeOf(e);
    if (/^disengage|cold-farewell/.test(r) || e.intent === "flee") return "ignored";
    return (e.outcome === "success" || e.outcome === "crit") ? "listened" : "half";
  }
  function amnesia(){ return !!(S && S.charBg && AMNESIA.test(String(S.charBg))); }
  /* 事件描述：照目前的事實換掉不成立的句子 */
  function desc(sk, base){
    var d = String(base == null ? (sk && sk.desc) || "" : base);
    try {
      if (!S || S.mode === "tavern" || !sk) return d;
      var j = journal();
      if (sk.id === "act2" && !knowsHand()){
        d = d.replace("是手記上的筆跡：", (j === "called" || j === "unread")
          ? "字跡說不上來在哪見過，只認得旁邊那枚記號："
          : "字跡你沒見過，旁邊畫著同一枚記號：");
      }
      if (sk.id === "act3" && !knowsHand()){
        d = d.replace("被撕掉的那一頁夾在{place}的石縫裡，像在等你。", "一頁被撕下來的紙夾在{place}的石縫裡，像有人特意留給你。紙上寫著：");
      }
      if (sk.id === "chain_echo2" && nova() === "ignored"){
        d = d.replace("「上次那句話，我說了一半。」", "「上次你沒停下來。這次，聽我說完。」");
      }
      if (sk.id === "rift" && amnesia()){
        d = d.replace("光裡隱約是你房間的一角——桌角、燈影，近得讓人喉嚨發緊。", "光裡隱約是一個房間的一角——桌角、燈影。你想不起那是哪裡，喉嚨卻先發緊了。")
             .replace("光裡還是你房間的一角，這一次，桌上的燈亮著。", "光裡還是那個房間的一角，這一次，桌上的燈亮著。你還是想不起那是哪裡。");
      }
    } catch (err){}
    return d;
  }
  return { journal:journal, hasJournal:hasJournal, knowsHand:knowsHand, writer:writer, clue:clue, clueNote:clueNote,
           canCite:canCite, act3Fact:act3Fact, liarFoe:liarFoe, nova:nova, amnesia:amnesia, desc:desc,
           DESTROY:DESTROY, destroyed:function(t){ return hit(t, DESTROY); }, lastCheck:lastCheck };
})();


/* 事實守門：還沒見過的人不出現在敘述裡；沒有碎片時不寫「背包裡的碎片」；同一句不連著出現兩次 */
var FactGuard = (function(){
  function presentIds(ev){
    var ids = {};
    try {
      if (ev && ev.npcId) ids[ev.npcId] = true;
      if (S && S.current && S.current.npcId) ids[S.current.npcId] = true;
      if (S && S.current && S.current.npc) ids[S.current.npc] = true;
    } catch (e){}
    return ids;
  }
  function names(t, ev){
    if (!S || !S.metNpc || S.mode === "tavern") return t;
    var here = presentIds(ev);
    Object.keys(NPCS).forEach(function(id){
      var n = NPCS[id].name;
      if (S.metNpc[id] || here[id] || t.indexOf(n) < 0) return;
      t = t.split(n + "看了你一眼").join("有人看了你一眼").split(n).join(NPCS[id].title);
    });
    return t;
  }
  function shards(t){
    if (!S || S.shards > 0) return t;
    return t.replace(/(背包裡|懷裡|你身上|口袋裡)的碎片/g, "掌心那枚記號");
  }
  function sentences(t){ return String(t || "").match(/[^。！？!?]+[。！？!?」]*/g) || []; }
  function dedupe(t, k){
    var seen = {}, prev = "";
    try {
      var L = S.story, c = 0;
      for (var i = L.length - 1; i >= 0 && c < 2; i--){ if (L[i].k === "n" || L[i].k === "res" || L[i].k === "npc"){ prev += L[i].t; c++; } }
    } catch (e){}
    var out = sentences(t).filter(function(s){
      var key = s.replace(/[\s。！？!?」「]/g, "");
      if (key.length < 8) return true;
      if (seen[key] || (k === "n" && prev.indexOf(key) >= 0)) return false;
      seen[key] = true; return true;
    }).join("");
    return out || t;
  }
  function clean(t, ev){ return shards(names(String(t == null ? "" : t), ev)); }
  return { clean:clean, dedupe:dedupe, names:names };
})();
export { Facts, FactGuard, gateKeeperIds, leftIds, compNames };
