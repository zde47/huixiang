/* ============================================================
   v53 文本重整（成因重做）：三表先行，句池依表重寫
   表：時間線／資訊釋放／伏筆帳本（見 files/回響大陸-v53三表）
   本層只做成因機制，不做刪改表：
   一、資訊帳本 S._story53：每項情報只揭曉一次（真名 act3、
       諾瓦答案 chain_echo2、主題界碑、代價第二守護者）。
   二、引用來源：recordEcho 標 src（free/card），守護者只念
       自由輸入原話；舊存檔無標記者不念（寧缺勿錯）。
   三、高潮代價：第二枚碎片以「媽媽喊名字的聲音」交換，
       規則先預告（守護者開場），結局兌現（聽見字聽不見調子）。
   四、人物下落：凱恩門前送行分糧、洛恩刻完字琴聲完整，
       結局停在畫面，不補感慨。
   五、近義去重守衛：同一段內包含關係／同前綴的句子只留
       資訊較多的一句；空引號與懸空破折號在生成端清零。
   ============================================================ */
var Story53 = (function(){
  function st(){
    if (typeof S !== "object" || !S) return null;
    if (!S._story53) S._story53 = { revealed:{}, price:false, priceWarned:false };
    if (!S._story53.revealed) S._story53.revealed = {};
    return S._story53;
  }
  function reveal(id){
    var s = st(); if (!s) return false;
    if (s.revealed[id]) return false;
    s.revealed[id] = (S.turnsUsed || 0) + 1;
    try { S.log.push({ turn:S.turnsUsed, type:"story53-reveal", id:id }); } catch(e){}
    return true;
  }
  function lastEntry(kind){
    if (!S || !S.story) return null;
    for (var i = S.story.length - 1; i >= 0; i--){
      if (S.story[i].k === "h" && kind !== "h") break;
      if (S.story[i].k === kind) return S.story[i];
    }
    return null;
  }
  /* 近義去重：正規化後相同、包含、或同前 10 字且長度接近 → 留長者 */
  function norm(t){ return String(t).replace(/[，。！？、；：「」『』（）—…\s]/g, ""); }
  function dedupeNear(text){
    if (!text) return text;
    var parts = String(text).match(/[^。！？]*[。！？][」』）)]*/g);
    if (!parts) return text;
    var rest = String(text).slice(parts.join("").length);
    var kept = [];
    parts.forEach(function(sent){
      var n = norm(sent);
      if (n.length < 6){ kept.push(sent); return; }
      for (var i = 0; i < kept.length; i++){
        var k = norm(kept[i]);
        if (k.length < 6) continue;
        var dup = (k === n) || (k.indexOf(n) >= 0) || (n.indexOf(k) >= 0) ||
          (k.slice(0,10) === n.slice(0,10) && Math.abs(k.length - n.length) <= 8);
        if (dup){
          if (n.length > k.length) kept[i] = sent;
          return;
        }
      }
      kept.push(sent);
    });
    return kept.join("") + rest;
  }
  function guardText(text){
    if (!text) return text;
    var t = String(text)
      .replace(/：\s*「\s*」/g, "。")
      .replace(/「\s*」/g, "")
      .replace(/『\s*』/g, "")
      .replace(/——\s*。/g, "。")
      .replace(/沉默——(?=[^。！？]*[。！？])/g, "沉默。");
    return dedupeNear(t);
  }
  function guardRecent(){
    if (!S || !S.story || S.mode === "tavern") return;
    var changed = false;
    for (var i = S.story.length - 1; i >= 0; i--){
      var e = S.story[i];
      if (e.k === "h" && i < S.story.length - 1) break;
      if ((e.k === "n" || e.k === "res" || e.k === "npc") && e._53g !== e.t){
        e.t = guardText(e.t); e._53g = e.t; changed = true;
      }
    }
    if (changed){
      try { renderAll(); } catch(e){}
      try { saveGame(); } catch(e){}
    }
  }
  return { st:st, reveal:reveal, lastEntry:lastEntry, guardText:guardText, guardRecent:guardRecent };
})();
window.Story53 = Story53;

/* 二、引用來源標記：建議卡原文＝card，自己打的＝free */
(function(){
  if (typeof recordEcho !== "function") return;
  var re = recordEcho;
  recordEcho = function(type, text, npcId){
    var e = re.apply(this, arguments);
    try {
      var card = (typeof isSuggestionText === "function") && isSuggestionText(String(text || "").trim());
      if (e) e.src = card ? "card" : "free";
    } catch(err){ if (e && !e.src) e.src = "free"; }
    return e;
  };
})();

/* 三、代價預告：第二位守護者開場先講規則，不事後收費 */
(function(){
  if (typeof presentGuardian !== "function") return;
  var pg = presentGuardian;
  presentGuardian = function(){
    var r = pg.apply(this, arguments);
    try {
      var s = Story53.st();
      if (s && S.mode !== "tavern" && S.regionIdx === 1 && !s.priceWarned && !s.price){
        s.priceWarned = true;
        var n = Story53.lastEntry("n");
        if (n && n.t.indexOf("交出一段記憶") < 0)
          n.t += regionNow().guardian + "說：「門只認得交出記憶的人。這一枚碎片，要拿一段真的記憶來換——你自己的，最捨不得的那種。」";
        renderAll(); saveGame();
      }
    } catch(e){}
    Story53.guardRecent();
    return r;
  };
})();

/* 三＋一、代價兌付與情報揭曉登記（結算後） */
(function(){
  if (typeof afterResolution !== "function") return;
  var ar = afterResolution;
  afterResolution = function(special, outcome){
    var r = ar.apply(this, arguments);
    try {
      var s = Story53.st();
      var ok = outcome === "success" || outcome === "crit";
      if (s && S.mode !== "tavern"){
        if (special === "guardian" && ok && S.regionIdx === 1 && !s.price){
          s.price = true; Story53.reveal("price");
          var res = Story53.lastEntry("res");
          if (res && res.t.indexOf("喊你名字") < 0)
            res.t += "碎片落進掌心時，你腦子裡有什麼輕輕斷了——媽媽在廚房喊你名字的聲音，水壺叫得尖，她喊的那個調子，你想不起來了。記得她會喊，記不得怎麼喊。";
          renderAll(); saveGame();
        }
        var e = null, L = S.log || [];
        for (var i = L.length - 1; i >= 0; i--) if (L[i].type === "check"){ e = L[i]; break; }
        if (e && e.skel === "chain_echo2") Story53.reveal("nova-answer");
        if (e && e.skel === "act3") Story53.reveal("true-name");
        if (e && e.skel === "act2") Story53.reveal("theme");
      }
    } catch(err){}
    Story53.guardRecent();
    return r;
  };
})();

/* 五、開場守衛（去重／空引號） */
(function(){
  ["presentEvent","presentInterlude"].forEach(function(name){
    try {
      var fn = eval(name);
      if (typeof fn !== "function") return;
      var wrapped = function(){
        var r = fn.apply(this, arguments);
        Story53.guardRecent();
        return r;
      };
      eval(name + " = wrapped");
    } catch(e){}
  });
})();

/* 四、門前：凱恩送行、洛恩刻字（下落閉合，不清帳念清單） */
(function(){
  if (typeof presentGate !== "function") return;
  var pg = presentGate;
  presentGate = function(){
    var r = pg.apply(this, arguments);
    try {
      if (S && S.mode !== "tavern" && Story53.reveal("gate-farewell")){
        var n = Story53.lastEntry("n");
        if (n){
          if (n.t.indexOf("凱恩站在") < 0)
            n.t += "凱恩站在水裡，劍還是沒出鞘：「走吧。兩營的糧，我看著分。石像那邊，我會告訴他你走完了。」";
          if (n.t.indexOf("洛恩站在") < 0)
            n.t += "洛恩站在台階下，琴抱在懷裡，小刀停在琴盒那個沒刻完的字上，沒有落下去。";
          renderAll(); saveGame();
        }
      }
    } catch(e){}
    Story53.guardRecent();
    return r;
  };
})();

/* 三＋四、結局：代價兌現、琴聲完整，停在畫面 */
(function(){
  if (typeof endRun !== "function") return;
  var er = endRun;
  endRun = function(type){
    var r = er.apply(this, arguments);
    try {
      var s = Story53.st();
      var el = (typeof $ === "function") ? $("end-story") : null;
      if (s && el && S.mode !== "tavern" && type.indexOf("return") === 0){
        var t = el.textContent;
        if (s.price && t.indexOf("聽不見調子") < 0)
          t += "\n廚房傳來水燒開的聲音，壺嘴叫得尖。媽媽喊了什麼，你聽見了字，聽不見調子。";
        if (t.indexOf("琴聲完整") < 0)
          t += "\n你把徽章放在玄關的鞋櫃上，正面朝上。身後沒有琴聲——門那邊，洛恩把最後一筆刻完了，琴聲完整地響過一遍，你沒聽見。";
        el.textContent = Story53.guardText(t);
      }
    } catch(e){}
    return r;
  };
})();

/* LLM 改寫守衛：只清病句與近義重複，不刪內容 */
(function(){
  try {
    if (typeof Teller === "object" && Teller && typeof Teller._post === "function"){
      var prevPost = Teller._post;
      Teller._post = function(kind, body, ms){
        return prevPost.call(Teller, kind, body, ms).then(function(j){
          try {
            if (j && (kind === "narrate" || kind === "npc") && j.text) j.text = Story53.guardText(j.text);
            if (j && kind === "scene" && j.opening) j.opening = Story53.guardText(j.opening);
          } catch(e){}
          return j;
        });
      };
    }
  } catch(e){}
})();
