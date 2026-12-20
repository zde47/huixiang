/* 故事：治療類行動判讀、道具使用補漏。 */
/* 治療類行動的判讀與旁白 */

var HEAL_ITEM_RE = /繃帶|藥水|藥劑|藥草|傷藥|藥膏|止血|敷藥|止痛藥|急救包|薑茶/;

var HEAL_OPT_RE = /包紮|治療|傷|藥|醫|繃帶/;

var HEAL_OTHER_RE = /替|幫|給(他|她|牠|它|孩子|老人|對方|他們|她們|旅人)|他的|她的|牠的|孩子|老人|對方|他們|她們|旅人|傷者|受傷的人/;

function healStoryBound(sk){
  try {
    if (!sk) return true;
    if (sk.act) return true;
    if (typeof STORY_IDS !== "undefined" && STORY_IDS[sk.id]) return true;
    if (typeof COMP_EVENT !== "undefined" && COMP_EVENT[sk.id]) return true;
    if (typeof CHAIN_NEXT !== "undefined" && CHAIN_NEXT[sk.id]) return true;
    if (typeof KEY_EVENTS !== "undefined" && KEY_EVENTS[sk.id]) return true;
    if (/^chain_|^comp_|^act/.test(sk.id)) return true;
    if (typeof kindOf === "function" && kindOf(sk.id) === "fight") return true;
  } catch (e){ return true; }
  return false;
}

function healForOther(sk, text){
  if (/自己|我的傷|身上的傷/.test(text || "")) return false;
  if (HEAL_OTHER_RE.test(text || "")) return true;
  var a = (typeof EVENT_ACTOR !== "undefined" && sk) ? EVENT_ACTOR[sk.id] : null;
  return a === "traveler" || a === "npc";
}

(function(){
  if (typeof outcomeForIntent !== "function") return;
  
  registerHookStage("outcomeForIntent", "story/heal:outcomeForIntent#1", 36.000, function(next){
    return function(sk, intentId, text){
    var t = text || "";
    /* 拿治療道具幫人（給他繃帶、拿藥水給他喝）算治療，不算分補給 */
    if (intentId === "help" && HEAL_ITEM_RE.test(t)) intentId = "heal";
    var oc = next.call(this, sk, intentId, t);
    if (intentId !== "heal" || !oc || !sk) return oc;
    /* 「煮一鍋湯」也算治療，煮食照舊 */
    if (/煮|湯/.test(t)) return oc;
    /* 沒有專屬寫法、落到通用「處理好傷口」（替自己）的，若是替別人治療就改說替別人 */
    if (oc.optionIdx == null){
      if (oc.sEff && /^你處理好傷口，疼痛退了一些/.test(oc.sEff.text || "") && HEAL_OTHER_RE.test(t) && !/自己|我的傷|身上的傷/.test(t)){
        var o2 = {}; for (var k2 in oc) o2[k2] = oc[k2];
        o2.sEff = { bond:1, text:"你蹲下來，替受了傷的人清洗傷口、仔細纏好。對方的眉頭慢慢鬆開，低聲向你道謝。" };
        o2.fEff = { text:"你手忙腳亂，布條纏得鬆鬆垮垮。對方還是向你點了點頭。" };
        return o2;
      }
      return oc;
    }
    if (!sk.options) return oc;
    var opt = sk.options[oc.optionIdx] || {};
    var optText = (opt.t || "") + ((opt.s && opt.s.text) || "");
    /* 要花錢買的（藥婆的繃帶）不算治療本身 */
    if (HEAL_OPT_RE.test(optText) && !(opt.s && opt.s.gold < 0)) return oc;
    var other = healForOther(sk, t);
    if (!healStoryBound(sk)){
      /* 一般事件：照玩家說的去治療 */
      var dc = 11 + 1 + (typeof affixDcMod === "function" ? affixDcMod() : 0);
      var s = other
        ? { bond:1, text:"你蹲下來，替受了傷的人清洗傷口、仔細纏好。對方的眉頭慢慢鬆開，低聲向你道謝。" }
        : { hp:10, text:"你找了個能歇腳的地方，把身上的傷口重新處理好。疼痛退了一些，呼吸也順了。" };
      var f = other
        ? { text:"你手忙腳亂，布條纏得鬆鬆垮垮。對方還是向你點了點頭。" }
        : { text:"你手忙腳亂，傷口包得不太牢，還在隱隱作痛。" };
      return { attr:"智", dc:dc, sEff:s, fEff:f, custom:true, label:(sk.name || "這一幕") + " · 自由行動" };
    }
    /* 牽動劇情的事件：規則照舊，旁白先交代治療 */
    var act = (typeof EVENT_ACTOR !== "undefined") ? EVENT_ACTOR[sk.id] : null;
    var pre = (other && (act === "traveler" || act === "npc")) ? "你先停下來，替受了傷的人處理好傷口。"
      : (/自己|我的傷|身上的傷/.test(t) ? "你先草草處理了身上的傷。" : "你先停下來處理傷口。");
    var out = {};
    for (var k in oc) out[k] = oc[k];
    if (oc.sEff) out.sEff = Object.assign({}, oc.sEff, { text:pre + (oc.sEff.text || "") });
    if (oc.fEff) out.fEff = Object.assign({}, oc.fEff, { text:pre + (oc.fEff.text || "") });
    return out;
  };
  });
})();

/* 解析不出意圖也不出道具、但提到背包裡的道具並帶著動作時，當作用那件道具；
   拿治療道具給別人，算治療。避免 NPC 回「我沒聽懂」 */
(function(){
  if (typeof IntentParser === "undefined" || typeof IntentParser.parse !== "function") return;
  /* IntentPipeline 插槽，順序鍵 36；inner 為其內鏈，合成句重解析也走 inner（不重入本 stage/guard） */
  var USE_RE = /用|使用|拿出|掏出|取出|拿|點亮|點燃|點起|擲|丟|搖|戴|喝|撒|照|翻開|吹/;
  IntentPipeline.parseHealItem = function(text, ctx, inner){
    var r = inner(text, ctx);
    try {
      var t = String(text || "");
      if (!r || r.intent || r.item || r.missingItem || r.question || r.cheat || r.modern || r.rest || r.llm) return r;
      var inv = (ctx && ctx.inventory) || [];
      var hit = null, at = -1;
      inv.forEach(function(n){
        if (hit) return;
        var keys = [n];
        if (n.length >= 3) keys.push(n.slice(-2));
        keys.forEach(function(k){
          var i = t.indexOf(k);
          if (!hit && i >= 0 && !(IntentParser._negated && IntentParser._negated(t, i))){ hit = n; at = i; }
        });
      });
      if (!hit) return r;
      if (HEAL_ITEM_RE.test(hit) && (HEAL_OTHER_RE.test(t) || /遞|餵/.test(t)) && !/自己|我的傷/.test(t)){
        var hr = inner("替對方包紮傷口", ctx);
        if (hr && hr.intent === "heal") return hr;
      }
      if (!USE_RE.test(t)) return r;
      var ir = inner("使用" + hit, ctx);
      if (ir && ir.item) return ir;
    } catch (e){}
    return r;
  };
})();

/* 打字用道具卻沒用掉（HP 已滿、被動道具、已啟用）時，原本只跳 2.6 秒的提示，
   對白框只剩「你：……」像沒反應；把同一句也寫進對白 */
(function(){
  if (typeof useItem !== "function" || typeof toast !== "function") return;
  var said = null;
  registerHookStage("toast", "story/heal:toast#2", 36.001, function(next){
    return function(m){ said = m; return next.apply(this, arguments); };
  });
  registerHookStage("useItem", "story/heal:useItem#3", 36.002, function(next){
    return function(name){
    said = null;
    var n = (S && S.inventory) ? S.inventory.length : 0, sl = (S && S.story) ? S.story.length : 0;
    var r = next.apply(this, arguments);
    try {
      if (said && S && S.story && S.story.length === sl && S.inventory.length === n){
        var last = S.story[sl - 1];
        if (last && last.k === "me"){ pushStory("sys", said); renderAll(); }
      }
    } catch (e){}
    return r;
  };
  });
})();


