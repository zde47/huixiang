/* 介面規格層：開局三卡緊湊化與守護者答題守衛（樣式見 styles/）。
 * 本檔只提供具名 stage（SpecStages），不再覆寫公開函式；
 * 公開管線在各原定義檔組裝（順序鍵：settlement53 → spec51 →
 * guard48 → story/ui<48 → *Core；showSummonReveal／checkModeText 只有
 * SpecStages 一層）。開局三卡與全遊戲介面規格見 styles/stage.css。 */
var SpecStages = (function(){
  /* ---------- 開局三卡緊湊化（showSummonReveal 後處理） ---------- */
  function esc56(t){
    return String(t == null ? "" : t).replace(/[&<>"']/g, function(c){
      return { "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c];
    });
  }
  function compactSummon(){
    var box = document.getElementById("summon-cards");
    if (!box || typeof S !== "object" || !S) return;
    var cards = box.querySelectorAll(".card");
    if (cards.length !== 3) return;
    var ident = (typeof IDENTITIES !== "undefined" ? IDENTITIES : [])
      .filter(function(x){ return x.id === S.identity; })[0] || {};
    var traits = (S.traits || []).map(function(t){ return "〈" + t.name + "〉"; }).join(" ");
    var stats = (typeof ATTRS !== "undefined" ? ATTRS : []).map(function(a){
      return "<span><b>" + esc56(a) + "</b>" + esc56(S.stats && S.stats[a]) + "</span>";
    }).join("");
    var d0 = cards[0].querySelector(".desc");
    if (d0) d0.innerHTML =
      "<p class='summon-bg'>「" + esc56(S.charBg) + "」" +
      (S.bgCut ? "<br>（書頁劃掉了幾句不屬於來歷的話）" : "") + "</p>" +
      "<span class='summon-meta'>" +
      (traits ? "<span><b>特質</b>" + esc56(traits) + "</span>" : "") +
      (S.weakness ? "<span><b>弱點</b>〈" + esc56(S.weakness.name) + "〉</span>" : "") +
      (ident.item ? "<span><b>起始道具</b>〈" + esc56(ident.item) + "〉</span>" : "") +
      "</span>" +
      (stats ? "<span class='summon-stats'>" + stats + "</span>" : "");
    [1, 2].forEach(function(i){
      var d = cards[i].querySelector(".desc");
      if (!d) return;
      var lines = d.textContent.split("。").map(function(s){ return s.trim(); }).filter(Boolean);
      d.innerHTML = "<span class='summon-lines'>" + lines.map(function(s){
        return "<span>" + esc56(s) + "。</span>";
      }).join("") + "</span>";
    });
  }
  function showSummonRevealPost(r){
    try { compactSummon(); } catch (e){}
    return r;
  }

  /* ---------- resolveAction 前處理 ----------
   * 守護者明確答題不擲骰：亂答走失敗結算，不靠骰過關；
   * 真 unknown 沒說清：澄清不結算（明確拒絕已由 Verdict 分流）。
   * 回傳 { cfg } 繼續管線，或 { handled:true } 已澄清攔截。 */
  function resolvePre(cfg){
    try {
      if (cfg && cfg.special === "guardian" && !cfg.logicSkip &&
          /^\s*(我的回答是|我的答案是|答案是)\s*[:：]/.test(String(cfg.input || ""))){
        cfg = Object.assign({}, cfg, { attr:null, dc:0, guessWrong:true,
          autoCheck:function(){ return false; } });
      }
      if (cfg && cfg.verdictRoute === "unknown-safe54"){
        pushStory("n", "你開口了，卻沒把意思說清。對方等著你再說一次。");
        if (typeof presentClarify === "function") presentClarify();
        renderAll(); saveGame();
        return { handled:true, cfg:cfg };
      }
    } catch(e){}
    return { handled:false, cfg:cfg };
  }

  /* ---------- Verdict.route 前處理：明確拒絕不進 unknown-safe ---------- */
  function routePre(parse){
    try {
      if (parse && parse.unknown && parse.stance && typeof Stance === "object" && Stance.negative(parse.stance)){
        return Object.assign({}, parse, { unknown:false });
      }
    } catch(e){}
    return parse;
  }

  /* ---------- LogicJudge.judge 前處理：liar 證據型式 ----------
   * 靴子/裙襬乾 + 沒涉溪 + 說謊三者齊備直過；否定不直過。
   * 回傳判定結果表示攔截，null 交給下一段。 */
  function judgePre(text, kind, regionId){
    try {
      var t = String(text || "");
      if ((kind === "liar" || regionId === "liar") &&
          /(靴子|裙襬|鞋)[^，。]{0,4}不是乾|不乾/.test(t)){
        return { pass:false, reason:"negated61", guess:true };
      }
      if ((kind === "liar" || regionId === "liar") &&
          /(靴子|裙襬|鞋)[^，。]{0,8}乾/.test(t) && !/(靴子|裙襬|鞋)[^，。]{0,4}不是乾|不乾|濕/.test(t) &&
          /(沒|沒有|未)[^，。]{0,4}(涉|走過|過溪|下水)/.test(t) &&
          /(說謊|騙|假)/.test(t)){
        return { pass:true, reason:"evidence61", hits:["靴子是乾的","沒涉過溪"] };
      }
    } catch(e){}
    return null;
  }

  /* ---------- checkModeText 後處理：提示文案分流 ----------
   * 真謎題幕保留推理，其餘關鍵幕改證據+決定。 */
  var PUZZLE = { liar:1, faction:1, runes:1, altar:1, rift:1, echo:1, guardian:1 };
  function checkModeTextPost(r, skelId){
    try {
      if (!PUZZLE[skelId] && /寫出推理/.test(r) && !/酒館委託|危險/.test(r))
        return "關鍵抉擇：需要判定；說出你看見的證據＋你的決定，或單純離開（「離開」「不關我的事」），可免判定。";
    } catch(e){}
    return r;
  }

  return {
    compactSummon:compactSummon,
    showSummonRevealPost:showSummonRevealPost,
    resolvePre:resolvePre,
    routePre:routePre,
    judgePre:judgePre,
    checkModeTextPost:checkModeTextPost
  };
})();
window.__compactSummon56 = SpecStages.compactSummon;

/* 武器卸下鈕 delegation */
document.addEventListener("click", function(ev){
  var b = ev.target && ev.target.closest ? ev.target.closest("[data-unequip]") : null;
  if (!b || !S) return;
  var name = b.getAttribute("data-unequip"), slot = equipSlotOf(name);
  if (!slot) return;
  if (!S.equipOff) S.equipOff = {};
  S.equipOff[slot] = true; S.equip[slot] = null;
  pushStory("item", "你把〈" + name + "〉卸下，收回背包裡。");
  S.log.push({ turn:S.turnsUsed, type:"unequip", item:name, slot:slot });
  renderAll(); saveGame();
  if (typeof openDrawer === "function") openDrawer("panel-pack");
});
