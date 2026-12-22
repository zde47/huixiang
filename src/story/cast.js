/* 故事：同一個人最多連續出現兩幕。

   成因：連鎖事件（說謊的旅人→熟面孔→討債的人、沒了結的事）照「過幾幕再來」排進隨機格，
   補給格的商人也是莉姆，幾條線同時到期時，同一個人會連續出場三、四幕，讀起來像原地打轉。
   修法（排程層，只調換順序，不增減幕數、不改判定與數值）：
   - 要端上來的這一幕，如果出場的人和前兩幕都是同一個，就先不排：
     連鎖事件往後挪一幕（下一個隨機格再來，不會被丟掉）；
     一般事件（商人、說謊的旅人、諾瓦等）和這一區後面第一個換了人的格子對調。
   - 中間隔了別的事再碰面，開場本來就用「上次／上回」交代，不必另補。
   - 每一區重新算（中間隔著守護者和換區）。 */

var Cast = (function(){
  function npcOfLogSkel(skel){
    var L = (S && S.log) || [];
    for (var i = L.length - 1; i >= 0; i--)
      if (L[i].type === "event-start" && L[i].skel === skel) return L[i].npcId || null;
    return null;
  }
  /* 一條連鎖會讓誰出場 */
  function ofChain(c){
    if (!c) return null;
    if (c.npc) return c.npc;
    if (c.skel === "chain_amends"){
      var who = S._amendsWho && S._amendsWho[c.from];
      if (who && who.npcId) return who.npcId;
      return c.from ? npcOfLogSkel(c.from) : null;
    }
    var sk = typeof skelById === "function" ? skelById(c.skel) : null;
    if (sk && sk.npc && sk.npc !== "any") return sk.npc;
    return c.from ? npcOfLogSkel(c.from) : null;
  }
  /* 排程裡一格會讓誰出場 */
  function ofEntry(e){
    if (!e) return null;
    if (e.npc) return e.npc;
    var sk = typeof skelById === "function" ? skelById(e.skel) : null;
    return sk && sk.npc && sk.npc !== "any" ? sk.npc : null;
  }
  /* 這一區已經端上來的幕，最後兩幕是不是同一個人 */
  function blocked(p){
    if (!p) return false;
    var t = (S && S._castTrail) || [];
    return t.length >= 2 && t[t.length - 1] === p && t[t.length - 2] === p;
  }
  function regionEnd(){
    var counts = (S && S.regionCounts) || [6, 6, 6], end = 0;
    for (var i = 0; i <= S.regionIdx; i++) end += counts[i] || 6;
    return Math.min(end, S.schedule.length);
  }
  /* 端上來之前：會讓同一個人連出第三幕的，往後挪 */
  function before(){
    var entry = S.schedule[S.schedIdx];
    if (!entry) return;
    var chainTaken = false;
    if (entry.slot === "r" && S.chains && S.chains.length){
      for (var i = 0; i < S.chains.length; i++){
        var c = S.chains[i];
        if (S.turnsUsed < c.at) continue;
        if (blocked(ofChain(c))){
          c.at = S.turnsUsed + 1;              /* 下一個隨機格再來 */
          S.log.push({ turn:S.turnsUsed + 1, type:"cast-defer", skel:c.skel, who:ofChain(c) });
          continue;
        }
        chainTaken = true;                     /* 這一格會由這條連鎖接手 */
        break;
      }
    }
    if (chainTaken) return;
    var p = ofEntry(entry);
    if (!blocked(p) || entry.slot === "act") return;
    var end = regionEnd();
    for (var j = S.schedIdx + 1; j < end; j++){
      var other = S.schedule[j];
      if (!other || other.slot === "act" || ofEntry(other) === p) continue;
      S.schedule[S.schedIdx] = other; S.schedule[j] = entry;
      S.log.push({ turn:S.turnsUsed + 1, type:"cast-swap", skel:entry.skel, with:other.skel, who:p });
      return;
    }
  }
  function after(){
    if (!S.current || !S.current.skel) return;
    var p = S.current.npcId || null;
    if (S.current.skel.id === "chain_amends"){
      var from = null, L = S.log || [];
      for (var i = L.length - 1; i >= 0; i--) if (L[i].type === "chain" && L[i].skel === "chain_amends"){ from = L[i].from; break; }
      var who = from && S._amendsWho && S._amendsWho[from];
      p = (who && who.npcId) || (from ? npcOfLogSkel(from) : null) || p;
    }
    S._castTrail = (S._castTrail || []).concat([p]).slice(-4);
  }
  return { ofChain:ofChain, ofEntry:ofEntry, blocked:blocked, before:before, after:after };
})();

(function(){
  if (typeof presentEvent === "function"){
    registerHookStage("presentEvent", "story/cast:presentEvent#1", 46.600, function(next){
      return function(){
        try { if (S && S.mode !== "tavern" && !(typeof QuestActions === "object" && QuestActions.active && QuestActions.active(S))) Cast.before(); } catch (e){}
        var r = next.apply(this, arguments);
        try { if (S && S.mode !== "tavern") Cast.after(); } catch (e){}
        return r;
      };
    });
  }
  /* 換區時重新算：中間隔著守護者和一段路 */
  if (typeof presentInterlude === "function"){
    registerHookStage("presentInterlude", "story/cast:presentInterlude#2", 46.600, function(next){
      return function(){
        try { if (S) S._castTrail = []; } catch (e){}
        return next.apply(this, arguments);
      };
    });
  }
})();
