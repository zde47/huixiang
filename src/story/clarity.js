/* 故事：讓第一次玩的人看得懂目標——用場景帶出，不加說明文字。 */


/* ============================================================
   擴充（六十六）：目標看得懂（結構修，不逐幕補句）
   成因：第一次玩的人會卡在五個地方——
   一、為什麼要回家：開場只說被召喚，門通回家要到結局才看見；
   二、碎片是什麼：手記寫「碎片不是鑰匙」，要到最後一頁才講清楚；
   三、守護者的題目：答案藏在別人的徽章上，玩家以為在問自己；
   四、時間限制：故事裡從沒響過鐘，撤退時才冒出「鐘聲響起」；
   五、前任旅人：諾瓦、徽章的主人、守門的人分不清。
   修法（本檔排在 story/editor.js 之後，順序鍵 46.5，比編修層更外，
   加上的句子不會被編修層刪掉）：
   - 每區開場那條線索之後，接一個玩家親手做的動作（森林把徽章收進口袋）；
   - 拿到碎片時，眼前閃過一段不屬於你的記憶，掌心記號補上一個缺角；
   - 每區走到一半，遠處響一聲鐘（第一聲由手記封底的小字說明鐘的意思）；
   - 第一次見諾瓦時，他認出你口袋裡的徽章；第二次見面，他說出
     守門的人跟他同一輪進來，以及想留下的人需要什麼。
   只改文字，不改判定、數值與流程；舊存檔沒有新增必要欄位。
   ============================================================ */

var Clarity = (function(){
  /* 每區開場線索之後，玩家親手做的一個動作 */
  var CLUE_ACT = {
    forest:"你把徽章從樹皮裡摳出來，放進口袋。",
    ruins:"你蹲下來，用指腹把那四個字描了一遍。",
    market:"你把當票上的灰撣掉，看了一眼，又壓回灰燼堆底下。",
    lake:"你把手探進水裡，指尖離鏡背還差一截，那行字跟著水紋晃了一下。",
    mountain:"你把信折好，塞回石堆底下。",
    city:"你把手放在那行字上，石頭冰得發疼。"
  };
  /* 拿到第幾枚碎片時閃過的記憶（碎片是前人被收走的記憶） */
  var SHARD_MEMORY = [
    "那一瞬間，你眼前閃過一段不屬於你的畫面：一個女人把外套搭在椅背上，站在門口往外看了很久。畫面散去，掌心記號的第一個缺角補上了。",
    "你眼前閃過一隻手，在帳本最後一行簽名，筆尖停在半空，墨滴了下來。那不是你的手。記號的第二個缺角補上了。",
    "你眼前閃過最後一段畫面：有人背對一扇開著的門坐下，把鑰匙放在膝上，再也沒有起身。記號的最後一個缺角也補上了。"
  ];

  function lastOf(kind){
    var list = (S && S.story) || [];
    for (var i = list.length - 1; i >= 0; i--){
      if (list[i].k === kind) return list[i];
      if (list[i].k === "h" && kind !== "h") return null;
    }
    return null;
  }
  function addTo(entry, line, front){
    if (!entry || !line || String(entry.t || "").indexOf(line) >= 0) return false;
    entry.t = front ? line + entry.t : String(entry.t || "") + line;
    return true;
  }
  function firstMate(){
    var p = (S && S.party && S.party[0]) || null;
    return p && typeof COMPANIONS !== "undefined" && COMPANIONS[p.id] ? COMPANIONS[p.id].name : "";
  }
  function bellLine(n){
    var mate = firstMate();
    if (n === 1){
      /* 手記還在身上才翻得開；丟了、沒拿的人，從路邊的刻字讀到同一句 */
      var hasJ = typeof Facts === "object" && Facts.hasJournal && Facts.hasJournal();
      return hasJ ? "遠處的霧裡響了一聲鐘，悶悶的。你翻開手記，在中間一頁的邊角找到一行你先前沒注意到的小字：「鐘響四次，霧就合上。」"
                  : "遠處的霧裡響了一聲鐘，悶悶的。腳邊的石頭上有人用指甲刻了一行字，旁邊畫著那枚記號：「鐘響四次，霧就合上。」";
    }
    if (n === 2) return "遠處又響了一聲鐘。" + (mate ? mate + "抬頭數了數：「第二聲了。」" : "你在心裡數著，第二聲。");
    return "第三聲鐘響了。" + (mate ? mate + "沒再數，只是腳步快了一點。" : "下一聲響起之前，你得走到門前。");
  }
  function shardMemory(before){
    if (!S || S.mode === "tavern" || !(S.shards > before)) return;
    var list = (typeof Scenes === "object" && Scenes.SHARD_MEMORY) || SHARD_MEMORY;
    var line = list[Math.max(0, Math.min(2, S.shards - 1))];
    var res = lastOf("res");
    if (res) addTo(res, line);
    else if (typeof pushStory === "function") pushStory("res", line);
  }
  return { CLUE_ACT:CLUE_ACT, lastOf:lastOf, addTo:addTo, firstMate:firstMate, bellLine:bellLine, shardMemory:shardMemory };
})();


/* 每區開場：線索之後接一個動作 */
(function(){
  if (typeof presentInterlude !== "function") return;
  registerHookStage("presentInterlude", "story/clarity:presentInterlude#1", 46.500, function(next){
    return function(){
      var r = next.apply(this, arguments);
      try {
        if (S && S.mode !== "tavern"){
          var R = regionNow(), clue = REGION_CLUES[R.id], act = Clarity.CLUE_ACT[R.id];
          var n = Clarity.lastOf("n");
          if (n && clue && act && String(n.t || "").indexOf(clue) >= 0 && String(n.t).indexOf(act) < 0){
            var i = String(n.t).indexOf(clue) + clue.length;
            n.t = String(n.t).slice(0, i) + act + String(n.t).slice(i);
            renderAll();
          }
        }
      } catch (e){}
      return r;
    };
  });
})();


/* 每區走到一半響一聲鐘；諾瓦認出徽章、說出守門的人 */
(function(){
  if (typeof presentEvent !== "function") return;
  registerHookStage("presentEvent", "story/clarity:presentEvent#2", 46.500, function(next){
    return function(){
      var r = next.apply(this, arguments);
      try {
        if (!S || S.mode === "tavern" || S.phase !== "event" || !S.current || !S.current.skel) return r;
        var n = Clarity.lastOf("n"), sk = S.current.skel.id, changed = false;
        if (!n) return r;
        /* 鐘：每區只響一次，在這一區走到一半之後的第一幕。
           撿手記那一幕、水下鐘樓那一幕不響（會跟那一幕自己的東西撞在一起），往後挪一幕；
           第一區還沒撿到手記時也往後挪，等撿到再響 */
        S._bells = S._bells || {};
        var mid = Math.floor((typeof regionEventCount === "function" ? regionEventCount() : 6) / 2);
        var journalYet = typeof Facts === "object" && Facts.journal ? Facts.journal() !== "none" : true;
        var bellClash = sk === "act1" || sk === "belltower" || (!Object.keys(S._bells).length && !journalYet);
        if (S.regionIdx <= 2 && S.eventInRegion >= mid && !S._bells[S.regionIdx] && !bellClash){
          S._bells[S.regionIdx] = 1;
          var count = Object.keys(S._bells).length;
          changed = Clarity.addTo(n, Clarity.bellLine(count), true) || changed;
        }
        /* 諾瓦第一次出現：認出口袋裡的徽章 */
        if (sk === "echo" && (S.regionClues || []).indexOf("forest") >= 0)
          changed = Clarity.addTo(n, "他的目光落在你口袋裡露出的徽章上，伸手想碰，又縮了回去：「那是我的。我答應過她，會回來。」") || changed;
        /* 第二次見面：守門的人跟他同一輪進來；想留下的人需要什麼。
           守門的人是最後一區的守護者，所以往最後一區的方向看；人已經在那一區，就往霧的深處看 */
        if (sk === "chain_echo2"){
          var last = (S.regions || [])[2], here = regionNow().id;
          var look = (!last || last === here) ? "他朝霧的深處看了一眼" : "他朝" + regionName(last) + "的方向看了一眼";
          changed = Clarity.addTo(n, look + "：「守在那道門前的人，跟我同一輪進來。我回頭了，他留下了。想留下的人，得有這裡的人肯留他。」") || changed;
        }
        if (changed){ renderAll(); saveGame(); }
      } catch (e){}
      return r;
    };
  });
})();


/* 拿到碎片：閃過一段不屬於你的記憶（擲骰通過、交東西換、以血換都一樣） */
(function(){
  if (typeof afterResolution === "function"){
    registerHookStage("afterResolution", "story/clarity:afterResolution#3", 46.500, function(next){
      return function(){
        var before = S ? (S.shards || 0) : 0;
        var r = next.apply(this, arguments);
        try { Clarity.shardMemory(before); renderAll(); saveGame(); } catch (e){}
        return r;
      };
    });
  }
  function wrap(orig){
    return function(){
      var before = S ? (S.shards || 0) : 0;
      var r = orig.apply(this, arguments);
      try { Clarity.shardMemory(before); renderAll(); } catch (e){}
      return r;
    };
  }
  if (typeof tradeGuardianCore === "function") tradeGuardianCore = wrap(tradeGuardianCore);
  if (typeof bloodPactGuardianCore === "function") bloodPactGuardianCore = wrap(bloodPactGuardianCore);
})();

