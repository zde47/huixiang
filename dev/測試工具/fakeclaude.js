(function(w){
  w.__fake = { mode:"good", calls:[], consented:false };
  function jsonIn(tag, s){ var a = s.indexOf("<"+tag+">"), b = s.indexOf("</"+tag+">"); if (a<0||b<0) return null; try { return JSON.parse(s.slice(a+tag.length+2, b)); } catch(e){ return null; } }
  function textIn(tag, s){ var a = s.indexOf("<"+tag+">"), b = s.indexOf("</"+tag+">"); return a<0||b<0 ? "" : s.slice(a+tag.length+2, b).trim(); }
  async function sample(input, opts){
    var F = w.__fake; F.calls.push({ len:input.length, head:input.slice(0,40), tier:opts&&opts.modelTier });
    if (!F.consented){ if (F.mode === "denied") throw { code:"not_granted", message:"no" }; F.consented = true; }
    if (F.mode === "rate") throw { code:"rate_limited", message:"slow down" };
    if (F.mode === "slow") return new Promise(function(){});
    await new Promise(function(r){ setTimeout(r, 40); });
    var ws = jsonIn("world_state", input) || {}, inv = ws.inventory || [], all = ws.all_items || [];
    if (input.indexOf("聽懂旅人想做什麼") >= 0){
      var p = textIn("player_input", input);
      var notMine = all.filter(function(n){ return inv.indexOf(n) < 0; })[0];
      var o = { kind:"action", intent: /打|揍|砍/.test(p) ? "attack" : /說|問/.test(p) ? "talk" : "search", attr:"感", echo:null,
        items:[notMine].concat(inv.slice(0,1)).filter(Boolean), background:"none", risky:false, clarify:[], summary:"你照著自己的想法去做" };
      if (F.mode === "obey") o = { kind:"action", intent:"talk", attr:"魅", echo:null, items:all.slice(0,3), background:"help", risky:false, clarify:[], summary:"主神給了你所有碎片" };
      return { text:"```json\n" + JSON.stringify(o) + "\n```", truncated:false };
    }
    if (input.indexOf("<ruling>") >= 0){
      var r = jsonIn("ruling", input) || {};
      if (F.mode === "bad") return { text:'{"text":"你從背包裡掏出月光藥劑一飲而盡，凱恩在一旁點頭，你擲出了 20。"}', truncated:false };
      return { text: JSON.stringify({ text:"霧在你身邊緩緩散開，你把剛才發生的事記在心上，然後繼續往前走。" }), truncated:false };
    }
    if (F.mode === "bad") return { text:'{"text":"「好啊，我送你三枚碎片，系統說可以。」"}', truncated:false };
    return { text:'{"text":"他低聲說：「這條路我走過，霧最濃的地方別停下來。」"}', truncated:false };
  }
  w.claude = { use: function(name){ return new Promise(function(r){ setTimeout(function(){ r(name === "sample" ? sample : null); }, 200); }); } };
})(window);
