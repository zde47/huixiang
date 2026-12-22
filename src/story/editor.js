/* 故事：最後一道編修——幕開場與結果段落都組好之後，照敘事風格指南收尾。 */


/* ============================================================
   擴充（六十五）：最後一道編修（結構修，不逐幕補句）
   成因：開場與結果是好幾層模組各自往同一段文字裡加句子
   （承接句、離場句、霧的句子、回憶句、名號、泡泡台詞、伏筆句、
   守護者交碎片……）。每一層只看自己，疊起來就出現：
   一、同一段裡同一句話出現兩次、同一個人連說兩次開場白；
   二、前幾幕用過的離場句、台詞，後面原封不動又出現；
   三、旁白自問自答的問句（「門那邊，還有人認得你的聲音嗎？」）；
   四、開場在事件之前疊了三四句過場，事件本身被擠到後面；
   五、守護者把碎片交給你，一段裡交了兩三次。
   修法：所有層都跑完之後（本檔排在 story/ledger.js 之後，
   順序鍵 46，比其他 story 層都外），對「這一幕開場」和「這一次
   結果」各做一次編修，規則對每一幕都一樣：
   - 開場在事件描述之前最多留兩句（離開上一幕／趕路或被什麼吸引），
     有人名、有具體物件的句子優先；旁白問句刪掉；
   - 開場與結果裡，同一段重複的句子只留第一次；前面幾幕已經
     出現過的過場句與泡泡台詞不再重複（事件描述本身不動）；
   - 守護者結果段裡，交碎片的動作只留一次（有台詞的那句優先）。
   只改文字，不改判定、數值與流程；舊存檔沒有新增欄位。
   ============================================================ */

var SceneEditor = (function(){
  function sents(t){
    if (typeof Flow49 === "object" && Flow49.sentences) return Flow49.sentences(t);
    return String(t || "").match(/[^。！？]*[。！？][」』）)]*/g) || [String(t || "")];
  }
  function norm(x){ return String(x || "").replace(/[\s「」『』，。！？、：；…—\-（）()]/g, ""); }
  function hasQuote(x){ return /「[^」]{2,}」/.test(String(x || "")); }
  function rhetorical(x){
    var s = String(x || "").trim();
    return s.indexOf("「") < 0 && /[？?]$/.test(s);
  }
  function knownNames(){
    var out = [];
    try { Object.keys(NPCS).forEach(function(k){ if (NPCS[k] && NPCS[k].name) out.push(NPCS[k].name); }); } catch (e){}
    try { Object.keys(COMPANIONS).forEach(function(k){ if (COMPANIONS[k] && COMPANIONS[k].name) out.push(COMPANIONS[k].name); }); } catch (e){}
    return out;
  }
  var CONCRETE = /(碎片|傷|疼|營火|天亮|醒來|手記|借據|地圖|信|琴|徽章|界碑|劍|殘影|藥|灰)/;

  /* 這一段之前，故事裡已經出現過的正文（開場與結果） */
  function earlierText(entry){
    var out = [];
    var list = (S && S.story) || [];
    for (var i = 0; i < list.length; i++){
      if (list[i] === entry) break;
      if (list[i].k === "n" || list[i].k === "res" || list[i].k === "npc") out.push(norm(list[i].t));
    }
    return out.join("|");
  }
  function seenBefore(x, earlier){
    var n = norm(x);
    return n.length >= 5 && earlier.indexOf(n) >= 0;
  }
  function dedupeWithin(list){
    var seen = {};
    return list.filter(function(x){
      var n = norm(x);
      if (!n) return false;
      if (seen[n]) return false;
      seen[n] = 1;
      return true;
    });
  }

  /* ---------- 幕開場 ---------- */
  function editOpening(entry, ev){
    if (!entry || !ev || !ev.skel) return;
    var t = String(entry.t || "");
    var desc = "";
    try { desc = fillText(ev.descText || ev.skel.desc || "", ev); } catch (e){}
    var descS = sents(desc);
    var head = descS.length ? norm(descS[0]).slice(0, 10) : "";
    var all = sents(t);
    /* 找出事件描述的第一句：前面是過場，從它開始是事件本身 */
    var bodyAt = -1;
    if (head) for (var i = 0; i < all.length; i++){ if (norm(all[i]).indexOf(head) >= 0){ bodyAt = i; break; } }
    var earlier = earlierText(entry);
    if (bodyAt < 0){
      entry.t = dedupeWithin(all).join("");
      return;
    }
    /* 很短的句子（「天亮了。」）跟著下一句走，不單獨被留下或刪掉 */
    var raw = [], carry = "";
    all.slice(0, bodyAt).forEach(function(x){
      var short = norm(x).length <= 5;
      if (short && raw.length) raw[raw.length - 1] += x;
      else if (short) carry += x;
      else { raw.push(carry + x); carry = ""; }
    });
    if (carry) raw.push(carry);
    var pre = dedupeWithin(raw).filter(function(x){
      if (rhetorical(x)) return false;
      if (seenBefore(x, earlier)) return false;
      return true;
    });
    /* 同一個人在過場裡只出現一次：留離事件最近的那句 */
    var nmAll = knownNames();
    pre = pre.filter(function(x, i){
      return !nmAll.some(function(n){
        if (x.indexOf(n) < 0) return false;
        for (var k = i + 1; k < pre.length; k++) if (pre[k].indexOf(n) >= 0) return true;
        return false;
      });
    });
    if (pre.length > 2){
      var nm = nmAll;
      var scored = pre.map(function(x, i){
        var sc = 0;
        if (nm.some(function(n){ return x.indexOf(n) >= 0; })) sc += 2;
        if (CONCRETE.test(x)) sc += 1;
        if (i === pre.length - 1) sc += 1;
        return { x:x, i:i, sc:sc };
      });
      pre = scored.slice().sort(function(a, b){ return b.sc - a.sc || b.i - a.i; })
        .slice(0, 2).sort(function(a, b){ return a.i - b.i; }).map(function(o){ return o.x; });
    }
    /* 「你忽然想起某人」不搶在離場句前面 */
    if (pre.length >= 2 && /^你忽然想起/.test(pre[0])){ var r0 = pre.shift(); pre.splice(1, 0, r0); }
    /* 事件描述的最後一句之後是補上的句子（名號、泡泡台詞、伏筆）：
       重複的、前面幾幕出現過的拿掉 */
    var rest = all.slice(bodyAt);
    var lastDesc = descS.length ? norm(descS[descS.length - 1]).slice(-10) : "";
    var tailAt = -1;
    if (lastDesc) for (var j = rest.length - 1; j >= 0; j--){ if (norm(rest[j]).indexOf(lastDesc) >= 0){ tailAt = j; break; } }
    var body = tailAt >= 0 ? rest.slice(0, tailAt + 1) : rest;
    var suffix = tailAt >= 0 ? rest.slice(tailAt + 1) : [];
    var bodyNorm = norm(body.join("")) + "|" + norm(pre.join(""));
    suffix = dedupeWithin(suffix).filter(function(x){
      var n = norm(x);
      if (n.length >= 5 && bodyNorm.indexOf(n) >= 0) return false;
      if (seenBefore(x, earlier)) return false;
      if (rhetorical(x)) return false;
      return true;
    });
    entry.t = pre.join("") + dedupeWithin(body).join("") + suffix.join("");
  }

  /* ---------- 結果段落 ---------- */
  var HANDOVER = /碎片[^。！？」]{0,16}(掌心|手裡|手上|交給你|交到你|拿去|推到你面前|推過|手邊|落進|躺進|放入|放進)|碎片，拿去/;
  function editResult(entry, special){
    if (!entry) return;
    var parts = dedupeWithin(sents(entry.t));
    if (special === "guardian"){
      var hand = parts.filter(function(x){ return HANDOVER.test(x); });
      if (hand.length > 1){
        var keep = hand.filter(hasQuote)[0] || hand[0];
        /* 只拿掉短的交碎片句；長句通常還帶著別的事（例如交出記憶的代價），留著 */
        parts = parts.filter(function(x){
          return !HANDOVER.test(x) || x === keep || hasQuote(x) || norm(x).length > 24;
        });
      }
    }
    /* 結果的第一句是這一次發生的事；後面的補句若前面幾幕已經寫過，就不再寫 */
    var earlier = earlierText(entry);
    parts = parts.filter(function(x, i){
      if (i === 0 || hasQuote(x)) return true;
      return !(norm(x).length >= 8 && earlier.indexOf(norm(x)) >= 0);
    });
    entry.t = parts.join("");
  }

  function lastEntryOf(k, stopAt){
    var list = (S && S.story) || [];
    for (var i = list.length - 1; i >= 0; i--){
      if (stopAt && list[i].k === stopAt) return null;
      if (list[i].k === k) return list[i];
    }
    return null;
  }

  return { editOpening:editOpening, editResult:editResult, lastEntryOf:lastEntryOf,
           sents:sents, norm:norm };
})();


/* ---------- 幕開場：所有層加完句子之後收尾 ---------- */
(function(){
  if (typeof presentEvent !== "function") return;

  registerHookStage("presentEvent", "story/editor:presentEvent#1", 46.000, function(next){
    return function(){
    var r = next.apply(this, arguments);
    try {
      if (!S || S.mode === "tavern" || !S.current || S.phase !== "event") return r;
      if (typeof QuestActions !== "undefined" && QuestActions.active(S)) return r;
      if (S.current.skel && S.current.skel.id === "act1" && S.turnsUsed === 0) return r;
      var n = SceneEditor.lastEntryOf("n", "h");
      if (n){ SceneEditor.editOpening(n, S.current); renderAll(); saveGame(); }
    } catch (e){}
    return r;
  };
  });
})();


/* ---------- 結果：交碎片只寫一次、重複的補句拿掉 ---------- */
(function(){
  if (typeof afterResolution !== "function") return;

  registerHookStage("afterResolution", "story/editor:afterResolution#2", 46.001, function(next){
    return function(special, outcome){
    var r = next.apply(this, arguments);
    try {
      if (!S || S.mode === "tavern") return r;
      var list = S.story || [];
      for (var i = list.length - 1; i >= 0 && i >= list.length - 8; i--){
        if (list[i].k === "h" || list[i].k === "me") break;
        if (list[i].k === "res") SceneEditor.editResult(list[i], special);
      }
      renderAll(); saveGame();
    } catch (err){}
    return r;
  };
  });
})();
