(function(){
  var out = [], n = 0;
  var ids = (typeof ALLIDS !== "undefined") ? ALLIDS : EXTRA_SKEL_IDS.slice();
  for (var i = 1; i <= 6; i++) ids.push("qletter" + i);
  var saveCur = S.current, savePh = S.phase;
  ids.forEach(function(id){
    var sk = skelById(id);
    S.phase = "event"; S.current = { skel:sk, npcId:null, affix:null };
    var cards = SUGGESTION_SETS[id] || [];
    cards.forEach(function(c, ci){
      [c.text, sk.options[ci].t].forEach(function(txt, k){
        n++;
        var p = IntentParser.parse(txt, { inventory:[], phase:"event" });
        var oc = p.intent ? outcomeForIntent(sk, p.intent, txt) : null;
        var got = oc ? oc.optionIdx : null;
        if (!p.intent || got !== ci) out.push(id + " card" + ci + (k ? "(opt)" : "") + " [" + txt + "] intent=" + p.intent + " → " + got);
      });
    });
  });
  S.current = saveCur; S.phase = savePh;
  return n + " checked\n" + (out.length ? out.join("\n") : "all ok");
})()
