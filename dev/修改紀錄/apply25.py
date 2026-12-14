# apply25: 委託與事件的建議卡、自由輸入，在規則層與路線都找不到時，改用建議卡比對推回選項
import sys
MARK = "(function(){\n  var baseParse = IntentParser.parse;"
ADD = r'''/* ============================================================
   擴充（二十五）：建議卡比對。規則層與場景路線都抓不到意圖時，
   拿玩家的話跟這一幕的建議卡（和選項名稱）比字，最像的那張就當作要做的事。
   ============================================================ */
function cardBigrams(s){
  s = String(s || "").replace(/[\s，。、！？；：「」『』（）,.!?;:()…—\-]/g, "");
  var out = {};
  for (var i = 0; i < s.length - 1; i++) out[s.substr(i, 2)] = 1;
  return out;
}
function cardRouteIndex(text){
  if (!S || S.phase !== "event" || !S.current || !S.current.skel) return -1;
  var sk = S.current.skel, sets = SUGGESTION_SETS[sk.id] || [], opts = sk.options || [];
  var t = String(text || "").trim(); if (t.length < 2) return -1;
  var tb = cardBigrams(t), best = -1, bestScore = 0, second = 0;
  for (var i = 0; i < Math.max(sets.length, opts.length); i++){
    if (!opts[i]) continue;
    var card = sets[i] ? sets[i].text : "", tag = sets[i] ? sets[i].tag : "";
    if (card && (t === card || t.indexOf(card) >= 0 || card.indexOf(t) >= 0 && t.length >= 4)) return i;
    if (tag && tag.length >= 2 && t.indexOf(tag) >= 0) return i;
    var cb = cardBigrams(card + "｜" + (opts[i].t || "")), hit = 0;
    Object.keys(tb).forEach(function(k){ if (cb[k]) hit++; });
    if (hit > bestScore){ second = bestScore; bestScore = hit; best = i; }
    else if (hit > second) second = hit;
  }
  return (bestScore >= 2 && bestScore > second) ? best : -1;
}
(function(){
  var baseRoute = sceneRouteIntent;
  sceneRouteIntent = function(text){
    var got = baseRoute.apply(this, arguments);
    if (got) return got;
    var idx = cardRouteIndex(text);
    if (idx < 0) return null;
    var sk = S.current.skel, map = INTENT_OPTION_MAP[sk.id] || {}, opt = sk.options[idx] || {};
    var cands = Object.keys(map).filter(function(k){ return map[k] === idx && k !== "flee" && k !== "advance"; });
    var same = cands.filter(function(k){ return INTENTS.some(function(it){ return it.id === k && it.attr === opt.attr; }); });
    return same[0] || cands[0] || ATTR_INTENT[opt.attr] || "search";
  };
})();
(function(){
  /* 建議卡原文被當成「休息」等指令時，以這一幕的卡片為準 */
  var p0 = IntentParser.parse;
  IntentParser.parse = function(text){
    var out = p0.apply(this, arguments);
    try {
      if (out && !out.intent && out.rest && S && S.phase === "event" && S.current && S.current.skel){
        var t = String(text || "").trim();
        var hit = (SUGGESTION_SETS[S.current.skel.id] || []).some(function(c){ return c.text === t; });
        if (hit){
          var id = sceneRouteIntent(t);
          if (id){ out.intent = id; out.rest = false; out.unknown = false;
            INTENTS.forEach(function(it){ if (it.id === id){ out.attr = it.attr; } }); }
        }
      }
    } catch(e){}
    return out;
  };
})();

'''
for f in sys.argv[1:]:
    s = open(f, encoding="utf-8").read()
    if "擴充（二十五）" in s: print("skip", f); continue
    i = s.find(MARK)
    assert i > 0, f
    s = s[:i] + ADD + s[i:]
    open(f, "w", encoding="utf-8").write(s); print("ok", f)
