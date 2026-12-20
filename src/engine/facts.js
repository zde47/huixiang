/* 純規則：由實際歷史紀錄推導在隊／見過／夢魘記憶與六種反應等事實。禁止 DOM。 */
import { COMPANIONS } from '../data/npcs.js';

function storyFeats(type){
  storyState();
  var rx = (S && S.reactions) || { face:0, letgo:0, evade:0, immerse:0, rewrite:0, mend:0 };
  var f = {
    force:S.feats.force, plunder:S.feats.plunder, spare:S.feats.spare, tribute:S.feats.tribute, gang:S.feats.gang,
    joined:S.feats.joined, left:S.partyLeft.length, party:S.party.length, pacts:S.bloodPacts || 0, trades:S.feats.trades,
    lies:S.echoes.filter(function(e){ return e.type === "lie"; }).length,
    helps:S.echoes.filter(function(e){ return e.type === "help"; }).length,
    promises:S.echoes.filter(function(e){ return e.type === "promise"; }).length,
    stay:type === "stay" || type === "immerse" || type === "early-settle",
    promisedName:!!(S.acts[3] && S.acts[3].idx === 0),
    face:rx.face || 0, letgo:rx.letgo || 0, evade:rx.evade || 0,
    immerse:rx.immerse || 0, rewrite:rx.rewrite || 0, mend:rx.mend || 0
  };
  var firstFight = null;
  S.log.forEach(function(e){ if (!firstFight && e.type === "check" && e.approach === "force" && (e.outcome === "success" || e.outcome === "crit")) firstFight = e.event; });
  f.firstFight = firstFight;
  return f;
}

/* 留下擋住地區之魘的同行者和吵翻離開的，分開算 */
function gateKeeperIds(){
  return (S.log || []).filter(function(e){ return e.type === "companion-leave" && e.why === "留下替你守門"; }).map(function(e){ return e.companion; });
}

function leftIds(){ var g = gateKeeperIds(); return (S.partyLeft || []).filter(function(id){ return g.indexOf(id) < 0; }); }

function compNames(ids){ return ids.map(function(id){ return COMPANIONS[id].name; }).join("、"); }

function identityFacts(f){
  var facts = [];
  if (f.face) facts.push("正面面對遺憾 " + cnNum(f.face) + " 次");
  if (f.letgo) facts.push("選擇放手 " + cnNum(f.letgo) + " 次");
  if (f.mend) facts.push("伸手彌補與幫過別人 " + cnNum(f.mend) + " 次");
  if (f.rewrite) facts.push("試圖改寫過去 " + cnNum(f.rewrite) + " 次");
  if (f.immerse) facts.push("沉溺在重演裡 " + cnNum(f.immerse) + " 次");
  if (f.evade) facts.push("逃避退開 " + cnNum(f.evade) + " 次");
  if (f.force) facts.push("正面打退過 " + cnNum(f.force) + " 次威脅");
  if (f.plunder) facts.push("拿走過 " + cnNum(f.plunder) + " 次別人的物資");
  if (f.spare) facts.push("放過 " + cnNum(f.spare) + " 次對手");
  if (f.gang) facts.push("互助會跟了你");
  if (f.lies) facts.push("說過 " + cnNum(f.lies) + " 次謊");
  if (f.helps) facts.push("幫過 " + cnNum(f.helps) + " 次別人");
  if (f.promises) facts.push("許過 " + cnNum(f.promises) + " 個承諾");
  if (S.party.length) facts.push("身邊還跟著" + partyNames().join("和"));
  if (leftIds().length) facts.push(compNames(leftIds()) + "中途離開了你");
  if (gateKeeperIds().length) facts.push(compNames(gateKeeperIds()) + "留在夢魘裡替你守住出口");
  if (f.pacts) facts.push("硬扛代價穿過地區之魘");
  if (S.clues && S.clues.ledger) facts.push("讀過渡口木箱底的灰色舊帳本");
  if (S.acts[3]) facts.push(Facts.act3Fact());
  return facts;
}

/* ---------- 實際發生的事與個人夢魘記憶白名單 ---------- */
var Facts = (function(){
  var DESTROY = /(劈爛|劈碎|劈開|劈成|撕爛|撕碎|撕掉|撕成|燒掉|燒了|燒成|點火燒|丟掉|丟進|丟到|扔掉|扔進|扔到|踢進|踢到|毀掉|毀了|砸爛|砸碎|踩爛|踩碎|踩進)/;
  var AMNESIA = /(失憶|忘了自己|不記得自己|記不得自己|沒有記憶|想不起自己|想不起來)/;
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
  /* 夢魘記憶白名單：只回傳玩家真的給過的細節，否則回傳回響卡預設的模糊指稱 */
  function cardNightmare(){
    var card = (S && S.echoCard && typeof echoCardById === "function") ? echoCardById(S.echoCard) : null;
    return (card && card.nightmare) || {
      defaultWho:"記憶裡的那個人", defaultPlace:"燈還沒關的舊房間", defaultObj:"一只停住的手錶",
      stage1:"霧散開一小塊，{who}站在{place}，手邊放著{obj}，神情停在你最後記得的樣子。",
      stage2:"{place}再次重演。只要是你沒說過的事，{who}便答不出來，臉孔漸漸糊進白霧。",
      stage3:"重演停在最難面對的那一秒。這一次，你的選擇就是這趟旅程的答案。"
    };
  }
  function nightmareWho(){
    var nm = S && S.nightmareMemory;
    return (nm && nm.who) || cardNightmare().defaultWho;
  }
  function nightmarePlace(){
    var nm = S && S.nightmareMemory;
    return (nm && nm.place) || cardNightmare().defaultPlace;
  }
  function nightmareObj(){
    var nm = S && S.nightmareMemory;
    return (nm && nm.obj) || cardNightmare().defaultObj;
  }
  /* 保留舊 API 名稱供相容 */
  function journal(){ return (S && S.acts && S.acts[1]) ? "read" : "none"; }
  function hasJournal(){ return !!(S && S.acts && S.acts[1]); }
  function knowsHand(){ return !!(S && S.acts && S.acts[1]); }
  function writer(){ return nightmareWho(); }
  /* 地區之魘前能拿來當線索的東西：優先本區記憶線索或畫家描摹線索 */
  function clue(regionIdx){
    if (!S) return null;
    var rid = S.regions && S.regions[regionIdx];
    if (S.paintedClues && rid && S.paintedClues.indexOf(rid) >= 0) return "描摹下的線索";
    if (S.regionClues && rid && S.regionClues.indexOf(rid) >= 0) return "地區遺憾線索";
    var a = S.acts && S.acts[regionIdx + 1];
    if (a && a.ok) return ["夢魘第一階段細節", "夢魘第二階段破綻", "最終選擇的覺悟"][regionIdx] || "記憶線索";
    return null;
  }
  function clueNote(regionIdx){
    var c = clue(regionIdx);
    if (!c) return "";
    return "或這座地區的" + c;
  }
  function canCite(regionIdx){ return !!clue(regionIdx); }
  function act3Fact(){
    var a = S && S.acts && S.acts[3];
    if (!a) return "走到了自己的夢魘面前";
    return ["在最後一刻選擇正面面對遺憾", "放下手邊一切選擇放手離開", "硬要改寫過去的結局",
            "選擇留在重演裡沉溺陪伴", "在最後一刻選擇逃避"][a.idx] || "做出了最後的選擇";
  }
  function liarFoe(ok, idx, e){
    var r = routeOf(e);
    if (r === "trust") return ok ? "上次收了你帶路費的" : "上次把你帶進死巷的";
    if (/^disengage|cold-farewell/.test(r)) return "上次被你晾在轉角的";
    if (idx === 0) return ok ? "上次被你當場拆穿的" : "上次把你帶進死巷的";
    if (idx === 1) return ok ? "上次被你反將一軍的" : "上次跟你互相試探的";
    if (idx === 2) return ok ? "上次被你當場逼問的" : "上次被你質問卻沒說實話的";
    return ok ? "上次被你看穿的" : "上次把你帶進死巷的";
  }
  function nova(){
    var e = lastCheck("echo");
    if (!e) return "none";
    var r = routeOf(e);
    if (/^disengage|cold-farewell/.test(r) || e.intent === "flee") return "ignored";
    return (e.outcome === "success" || e.outcome === "crit") ? "listened" : "half";
  }
  function amnesia(){ return !!(S && ((S.charBg && AMNESIA.test(String(S.charBg))) || (S.nightmareMemory && S.nightmareMemory.foggy > 0))); }
  /* 事件描述：個人夢魘三階段依回響卡與玩家已提供細節動態拼組 */
  function desc(sk, base){
    var d = String(base == null ? (sk && sk.desc) || "" : base);
    try {
      if (!S || S.mode === "tavern" || !sk) return d;
      if (sk.id === "act1" || sk.id === "act2" || sk.id === "act3"){
        var nm = cardNightmare();
        var tpl = sk.id === "act1" ? nm.stage1 : (sk.id === "act2" ? nm.stage2 : nm.stage3);
        var built = String(tpl || d)
          .replace(/\{who\}/g, nightmareWho())
          .replace(/\{place\}/g, nightmarePlace())
          .replace(/\{obj\}/g, nightmareObj());
        if (sk.id === "act1" && nm.q1) built += "\n" + nm.q1.replace(/\{who\}/g, nightmareWho()).replace(/\{obj\}/g, nightmareObj());
        if (sk.id === "act2"){
          if (nm.q2) built += "\n" + nm.q2.replace(/\{who\}/g, nightmareWho()).replace(/\{obj\}/g, nightmareObj());
          if (S.nightmareMemory && S.nightmareMemory.details && S.nightmareMemory.details.length)
            built += "你上次留下的那句「" + S.nightmareMemory.details[S.nightmareMemory.details.length - 1] + "」仍在房間裡輕輕迴盪。";
          else if (S.nightmareMemory && S.nightmareMemory.foggy > 0)
            built += "因為你上次說想不起來，整個房間大半角落都還泡在白霧裡。";
        }
        return built;
      }
      if (sk.id === "chain_echo2" && nova() === "ignored"){
        d = d.replace("「你走這麼遠，到底是想醒過來，還是想假裝沒發生過？」", "「上次你連頭都沒回。這一次，還要繼續跑嗎？」");
      }
      if (sk.id === "rift" && amnesia()){
        d = d.replace("透出你原本生活的一角", "透出一個房間的一角——桌角、燈影。你一時想不起細節，喉嚨卻先發緊了");
      }
    } catch (err){}
    return d;
  }
  return { journal:journal, hasJournal:hasJournal, knowsHand:knowsHand, writer:writer, clue:clue, clueNote:clueNote,
           canCite:canCite, act3Fact:act3Fact, liarFoe:liarFoe, nova:nova, amnesia:amnesia, desc:desc,
           nightmareWho:nightmareWho, nightmarePlace:nightmarePlace, nightmareObj:nightmareObj, cardNightmare:cardNightmare,
           DESTROY:DESTROY, destroyed:function(t){ return hit(t, DESTROY); }, lastCheck:lastCheck };
})();

/* 事實守門：還沒見過的人不出現在敘述裡；同一句不連著出現兩次 */
var FactGuard = (function(){
  function presentIds(ev){
    var ids = {};
    try {
      if (ev && ev.npcId) ids[ev.npcId] = true;
      if (S && S.current && S.current.npcId) ids[S.current.npcId] = true;
      if (S && S.current && S.current.npc) ids[S.current.npc] = true;
      if (S && S.current && S.current.skel && S.current.skel.id === "ferry"){
        ids.jianglai = true; ids.xiaoman = true;
      }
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
    if (!S || S.mode === "tavern") return t;
    return String(t || "").replace(/主神/g, "白霧");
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
