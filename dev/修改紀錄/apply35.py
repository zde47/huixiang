#!/usr/bin/env python3
"""擴充（三十四）：治療類行動的判讀與旁白、小螢幕首屏。
1 用道具治療、包紮：
  - 「把繃帶拿出來替他包紮」判成治療沒錯，但很多事件把治療對到不相干的選項（朝聖隊對到分乾糧、藥婆對到花 12 金幣買繃帶），旁白就答非所問。
  - 「給他繃帶」「拿藥水給他喝」這類拿治療道具幫人的說法，原本算「幫忙」，一樣落到分乾糧。現在算治療。
  - 一般事件（不牽動遭遇戰應對、夥伴、連鎖、主線幕、關鍵事件）：對到的選項跟治療無關時，改走治療結果（智力判定），替人治療得羈絆，替自己治療回復 HP，不扣補給也不花金幣。
  - 會牽動劇情的事件：規則照舊（仍算那個選項），只在旁白前補一句「先處理好傷口」，讓文字對得上。
  - 「使用＋道具名」（喝藥水、用治療繃帶）照舊直接用掉道具。
  - 換個說法用道具（拿出繃帶、點亮長燭、擲命運骰子、拿提燈照路），原本會被 NPC 回「我沒聽懂」，現在當作使用那件道具；「把藥水給孩子」算治療。
  - 打字用道具但沒用掉（HP 已滿、被動道具、命運骰子已啟用）時，原本只跳一下提示，對白框像沒反應；現在同一句也寫進對白。
2 小螢幕（高度 720 以下）首屏看得到整張第一張建議卡：場景圖再矮一點、對白行高與留白縮小、「建議行動」標題貼近卡片。
不動說書人介面，不動存檔格式。
用法：python3 apply35.py <index.html> [...]"""
import sys, json

MARK = "擴充（三十四）"
ANCHOR = 'document.addEventListener("DOMContentLoaded", init);\n</script>'

CSS = r"""
@media (max-width:640px) and (max-height:720px){
  html body .stage{ height:clamp(150px,24dvh,220px); }
  html body #bubble-dock{ margin:5px 0 0; }
  html body .dialogue{ padding:9px 16px 8px; }
  html body .dialogue .d-title{ margin-bottom:1px; }
  html body .dialogue .d-text{ line-height:1.6; }
  html body #action-area{ margin-top:6px; }
  html body .hint-card.hint-head{ padding:2px 2px 0; }
  html body .hint-card.hint-head + .suggest-grid, html body .hint-card.hint-head + .hint-card + .suggest-grid{ margin-top:-4px; }
}
"""

JS = r"""
/* MARK：治療類行動的判讀與旁白、小螢幕首屏，見 dev/修改紀錄/apply35.py */
(function(){
  var st = document.createElement("style"); st.id = "screen-fit-35"; st.textContent = CSSTEXT;
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function(){ document.head.appendChild(st); });
  else document.head.appendChild(st);
})();
var HEAL_ITEM_RE = /繃帶|藥水|藥劑|藥草|傷藥|藥膏|止血|敷藥/;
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
  var base = outcomeForIntent;
  outcomeForIntent = function(sk, intentId, text){
    var t = text || "";
    /* 拿治療道具幫人（給他繃帶、拿藥水給他喝）算治療，不算分補給 */
    if (intentId === "help" && HEAL_ITEM_RE.test(t)) intentId = "heal";
    var oc = base.call(this, sk, intentId, t);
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
})();
/* 解析不出意圖也不出道具、但提到背包裡的道具並帶著動作時，當作用那件道具；
   拿治療道具給別人，算治療。避免 NPC 回「我沒聽懂」 */
(function(){
  if (typeof IntentParser === "undefined" || typeof IntentParser.parse !== "function") return;
  var base = IntentParser.parse;
  var USE_RE = /用|使用|拿出|掏出|取出|拿|點亮|點燃|點起|擲|丟|搖|戴|喝|撒|照|翻開|吹/;
  IntentParser.parse = function(text, ctx){
    var r = base.apply(this, arguments);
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
        var hr = base.call(this, "替對方包紮傷口", ctx);
        if (hr && hr.intent === "heal") return hr;
      }
      if (!USE_RE.test(t)) return r;
      var ir = base.call(this, "使用" + hit, ctx);
      if (ir && ir.item) return ir;
    } catch (e){}
    return r;
  };
})();
/* 打字用道具卻沒用掉（HP 已滿、被動道具、已啟用）時，原本只跳 2.6 秒的提示，
   對白框只剩「你：……」像沒反應；把同一句也寫進對白 */
(function(){
  if (typeof useItem !== "function" || typeof toast !== "function") return;
  var bt = toast, bu = useItem, said = null;
  toast = function(m){ said = m; return bt.apply(this, arguments); };
  useItem = function(name){
    said = null;
    var n = (S && S.inventory) ? S.inventory.length : 0, sl = (S && S.story) ? S.story.length : 0;
    var r = bu.apply(this, arguments);
    try {
      if (said && S && S.story && S.story.length === sl && S.inventory.length === n){
        var last = S.story[sl - 1];
        if (last && last.k === "me"){ pushStory("sys", said); renderAll(); }
      }
    } catch (e){}
    return r;
  };
})();
"""

ONE = []


def apply(path):
    s = open(path, encoding="utf-8").read()
    if MARK in s:
        print(path, "已套用過，略過"); return
    assert s.count(ANCHOR) == 1, path
    for old, new, n in ONE:
        c = s.count(old)
        assert c == n, (path, old[:60], c)
        s = s.replace(old, new)
    js = JS.replace("MARK", MARK).replace("CSSTEXT", json.dumps(CSS, ensure_ascii=False))
    s = s.replace(ANCHOR, js + ANCHOR)
    open(path, "w", encoding="utf-8").write(s)
    print(path, "ok")


if __name__ == "__main__":
    for p in sys.argv[1:]:
        apply(p)
