/* ============================================================
   擴充（四十五）：真瀏覽器複測兩項，從成因修
   一、過場提沒見過的人：npcId 被排程指派、metNpc 在開場文字推出後
       就設 true，後續過場／回顧把「指派過」當「玩家看見過」。
       改為「實際呈現」才算見過：首次出場在開場文字裡明說名號，
       並記入 _seenNpc；過場、回顧、事實守門只引用 _seenNpc 裡的人，
       沒見過就走無人稱寫法。舊存檔由已呈現的故事文字推回 _seenNpc。
   二、離開類結果近義重複：行動句、結果句、補句三層各自寫一次
       「轉身離開／留在身後」，拼接時沒有語意去重。
       改為同一段文字裡同一語意（離開、震退喘氣）只留一句，
       留資訊量最高的那句，其餘同義句拿掉；不針對單一句刪字。
   ============================================================ */

/* ---------- 一、實際呈現才算見過 ---------- */
var SeenNpc = (function(){
  function ensure(){
    if (!S) return {};
    if (!S._seenNpc){
      S._seenNpc = {};
      /* 舊存檔相容：故事裡真的出現過名字（敘述或台詞署名），才算見過 */
      (S.story || []).forEach(function(e){
        var t = String(e.t || "") + " " + String(e.who || "");
        Object.keys(NPCS).forEach(function(id){
          if (t.indexOf(NPCS[id].name) >= 0) S._seenNpc[id] = true;
        });
      });
    }
    return S._seenNpc;
  }
  function seen(id){ return !!(id && ensure()[id]); }
  function mark(id){ if (id) ensure()[id] = true; }
  function intro(id){
    var n = NPCS[id]; if (!n) return "";
    return "來人先報了名號：「" + n.name + "。」——" + n.title + "。";
  }
  /* 沒見過的人：名字換成稱號，不假裝玩家認得 */
  function scrub(t, hereId){
    if (!S || S.mode === "tavern") return t;
    var out = String(t == null ? "" : t);
    Object.keys(NPCS).forEach(function(id){
      if (id === hereId || seen(id)) return;
      var n = NPCS[id].name;
      if (out.indexOf(n) >= 0) out = out.split(n).join(NPCS[id].title);
    });
    return out;
  }
  return { ensure:ensure, seen:seen, mark:mark, intro:intro, scrub:scrub };
})();

(function(){
  /* 首次出場：開場文字裡明說名號，呈現了才記為見過 */
  var pe = presentEvent;
  presentEvent = function(){
    var r = pe.apply(this, arguments);
    try {
      if (S && S.mode !== "tavern" && S.current && S.current.npcId && NPCS[S.current.npcId]){
        var id = S.current.npcId;
        if (!SeenNpc.seen(id)){
          for (var i = S.story.length - 1; i >= 0; i--){
            if (S.story[i].k === "h") break;
            if (S.story[i].k === "n"){
              if (S.story[i].t.indexOf(SeenNpc.intro(id)) < 0)
                S.story[i].t += SeenNpc.intro(id);
              break;
            }
          }
          SeenNpc.mark(id);
          renderAll();
        }
      }
    } catch (e){}
    return r;
  };
  /* 過場：上一幕的人沒實際見過，就不寫他的離場句，走無人稱承接 */
  var pc = prevConsequence;
  prevConsequence = function(prev, nextNpcId, R){
    try {
      if (prev && prev.npcId && !SeenNpc.seen(prev.npcId)){
        var p2 = {}; for (var k in prev) p2[k] = prev[k];
        p2.npcId = null;
        return pc.call(this, p2, null, R);
      }
      if (nextNpcId && !SeenNpc.seen(nextNpcId)) nextNpcId = null;
    } catch (e){}
    return pc.call(this, prev, nextNpcId, R);
  };
  /* 回顧／收束想起的人：只算實際見過的 */
  if (typeof World === "object" && World.state){
    var ws = World.state;
    World.state = function(){
      var st = ws.apply(this, arguments);
      try { if (st && st.met) st.met = st.met.filter(function(id){ return SeenNpc.seen(id); }); } catch (e){}
      return st;
    };
  }
  if (typeof Tags === "object" && Tags.payoffLine){
    var tp = Tags.payoffLine;
    Tags.payoffLine = function(st){
      try { if (st && st.met) st.met = st.met.filter(function(id){ return SeenNpc.seen(id); }); } catch (e){}
      return tp.apply(this, arguments);
    };
  }
  /* 事實守門：metNpc 不再是依據，沒見過的名字一律換稱號（眼前這位除外） */
  if (typeof FactGuard === "object" && FactGuard.clean){
    var fc = FactGuard.clean;
    FactGuard.clean = function(t, ev){
      var here = (ev && ev.npcId) || (S && S.current && S.current.npcId) || null;
      return SeenNpc.scrub(fc.apply(this, arguments), here);
    };
  }
})();

/* ---------- 二、同一段文字同一語意只留一句 ---------- */
var SemanticDedupe = (function(){
  var GROUPS = [
    /(轉身離開|轉身走進霧裡|沒有多停留|就讓它留在身後|把這件事留在身後|把剛才的事留在身後|留在身後，腳下沒有停|你沒有回頭。霧|身後安靜下來|那一幕留在原地|繞開了，腳步聲)/,
    /(震退|退回門檻外|扶著膝蓋|喘著氣重新站穩|喘氣.*站直)/
  ];
  function sentences(t){
    return String(t || "").match(/[^。！？!?]+[。！？!?」]*/g) || [];
  }
  function fix(t){
    var parts = sentences(t);
    if (parts.length < 2) return t;
    GROUPS.forEach(function(re){
      var hits = [];
      parts.forEach(function(p, i){ if (re.test(p)) hits.push(i); });
      if (hits.length < 2) return;
      /* 留資訊量最高（最長）的一句，放在第一次出現的位置 */
      var best = hits[0];
      hits.forEach(function(i){ if (parts[i].length > parts[best].length) best = i; });
      var keep = parts[best];
      hits.forEach(function(i){ parts[i] = null; });
      parts[hits[0]] = keep;
    });
    var out = parts.filter(Boolean).join("");
    return out || t;
  }
  return { fix:fix };
})();

(function(){
  if (typeof Narration === "object" && Narration.ensure){
    var ne = Narration.ensure, na = Narration.apply;
    Narration.ensure = function(){ return SemanticDedupe.fix(ne.apply(this, arguments)); };
    if (na) Narration.apply = function(){ return SemanticDedupe.fix(na.apply(this, arguments)); };
  }
  var ps = pushStory;
  pushStory = function(k, t, extra){
    try {
      if (S && S.mode !== "tavern" && (k === "res" || k === "n") && typeof t === "string")
        t = SemanticDedupe.fix(t);
    } catch (e){}
    return ps.call(this, k, t, extra);
  };
})();
