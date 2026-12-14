# apply22：試煉系列卡、酒館委託天數期限、失敗傳回大廳
import sys, re
def rep(s, a, b, n=1):
    c = s.count(a)
    assert c == n, (a[:60], c)
    return s.replace(a, b)
for p in sys.argv[1:]:
    s = open(p, encoding="utf-8").read()
    # 1. 天數期限與時鐘
    s = rep(s, "function openQuests(){", r'''var QUEST_DAYS = { cat:3, herb:3, slime:4, letter:3 };
var DAY_PARTS = ["清晨", "午後", "入夜"];
var NUM_ZH = ["零","一","二","三","四","五","六","七","八","九","十"];
function questDays(id){ return QUEST_DAYS[id] || 3; }
function tavernClock(slots){
  var s = slots == null ? (S.qSlots || 0) : slots;
  return "第 " + (Math.floor(s / 3) + 1) + " 天 · " + DAY_PARTS[s % 3];
}
function tavernDaysLeftText(){
  var left = questDays(S.quest) * 3 - (S.qSlots || 0);
  if (left <= 0) return "期限已到";
  return "期限還剩 " + left + " 段時光";
}
function tavernTimeStep(ok, deltas){
  S.qSlots = (S.qSlots || 0) + (ok ? 1 : 2);
  var limit = questDays(S.quest) * 3;
  deltas.push({ t:"⧗ " + (ok ? "" : "多耗了一段時光 · ") + "到了" + tavernClock() +
    (S.qSlots >= limit ? "（期限已到）" : ""), up:ok });
  if (S.qSlots > limit || (S.qSlots >= limit && S.eventInRegion + 1 < 6)) S._questLate = true;
}
var RETURN_CODA = "\n\n腳下的霧忽然收攏，一聲比一聲近的鐘響把你往上拉。再睜眼時，你躺在主神大廳冰冷的石階上，" +
  "衣角還沾著方才那條路的塵土。主神之聲淡淡落下：「再來。」";
function openQuests(){''')
    # 2. 他界之門改成系列卡
    a = s.index("function openQuests(){")
    b = s.index("function startTavern(questId){")
    newOpen = r'''function openQuests(){
  var m = loadMeta(), t = activeTraveler(m), clears = (t && t.clears) || {};
  var done1 = TAVERN_QUESTS.filter(function(q){ return clears["quest-" + q.id]; }).length;
  var h = "<span class='locked-kicker'>他 界 之 門 · 試 煉 系 列</span>" +
    "<p class='locked-oracle'>「彼門之後，霧色殊異。」</p>" +
    sysNote("白話說明：門後的試煉分成兩個系列。<b>酒館新手系列</b>是四件短委託，每件約 6 幕，各有<b>天數期限</b>：" +
      "判定成功走一段時光，失敗多耗一段，期限過了就會被傳回大廳。<b>碎片之路系列</b>是主試煉，要走過三個區域。" +
      "每位旅人<b>第一次通過</b>某場試煉，恩賜全額；之後再走同一場只算三成。" +
      (t ? "目前出發的旅人：<b>" + esc(t.name) + "</b> · Lv." + t.level + "。" : "尚無旅人檔案，將以創角表單的旅人出發。"));
  h += "<div class='series-head'><b>酒館新手系列</b><span class='sys-tag'>給剛到大陸的旅人</span>" +
    (t ? "<span class='sys-tag gold'>這位旅人已通過 " + done1 + " / " + TAVERN_QUESTS.length + "</span>" : "") + "</div>";
  h += TAVERN_QUESTS.map(function(q){
    var rec = m.quests[q.id] || {}, n = clears["quest-" + q.id] || 0, d = questDays(q.id);
    return "<div class='sys-card'><div class='sys-card-head'><b>" + esc(q.name) + "</b>" +
      "<span class='sys-tag'>" + esc(q.client) + "</span>" +
      "<span class='sys-tag'>⧗ " + NUM_ZH[d] + "天內</span>" +
      (n ? "<span class='sys-tag'>已通過 " + n + " 次 · 再走只算三成</span>" : (t ? "<span class='sys-tag gold'>首次通過 · 恩賜全額</span>" : "")) +
      (rec.best ? "<span class='sys-tag gold'>最高判語 " + esc(rec.best) + "</span>" : "") + "</div>" +
      "<p>" + esc(q.desc) + "</p><p class='sys-reward'>" + esc(q.reward.replace("（約 6 回合）", "")) + "（約 6 幕，期限 " + NUM_ZH[d] + " 天）</p>" +
      "<button type='button' class='btn sys-btn' data-sys='quest' data-arg='" + q.id + "'>接下委託 · " + esc(q.name) + "</button></div>";
  }).join("");
  var nMain = clears.main || 0;
  h += "<div class='series-head'><b>碎片之路系列</b><span class='sys-tag'>主試煉</span>" +
    (t ? "<span class='sys-tag gold'>這位旅人已通過 " + nMain + " 次</span>" : "") + "</div>" +
    "<div class='sys-card'><div class='sys-card-head'><b>回響大陸 · 三枚碎片</b>" +
    (nMain ? "<span class='sys-tag'>再走只算三成</span>" : (t ? "<span class='sys-tag gold'>首次通過 · 恩賜全額</span>" : "")) + "</div>" +
    "<p>三個區域、三位守護者、三枚碎片，最後是歸還之門。路上的人會記得你說過的話。約 16 幕，鐘聲響起前要走完。</p>" +
    "<button type='button' class='btn sys-btn' data-sys='main-trial'>走向試煉之門</button></div>";
  openHomeModal("他界之門", h);
  bindModalButtons();
}
'''
    s = s[:a] + newOpen + s[b:]
    s = rep(s, '''  if (act === "quest"){
    var hasSave = false;''', '''  if (act === "main-trial"){
    closeHomeModal();
    pendingNewTraveler = false;
    openHallCreate(false);
    return;
  }
  if (act === "quest"){
    var hasSave = false;''')
    # 3. 判定後走時間
    s = rep(s, "    afterResolution(cfg.special, outcome); /* 先定下一步，副標才不會寫錯狀態 */",
        "    if (S.mode === \"tavern\" && S.phase === \"event\" && cfg.special !== \"guardian\" && cfg.special !== \"risky\") tavernTimeStep(ok, deltas);\n"
        "    afterResolution(cfg.special, outcome); /* 先定下一步，副標才不會寫錯狀態 */")
    s = rep(s, '''      S.pendingNext = S.eventInRegion >= 6 ? "tavern-end" : "event";''',
        '''      S.pendingNext = S._questLate ? "tavern-late" : (S.eventInRegion >= 6 ? "tavern-end" : "event");''')
    s = rep(s, '''  else if (n === "tavern-end") endTavern(true);''',
        '''  else if (n === "tavern-end") endTavern(true);
  else if (n === "tavern-late") endTavern(false, "late");''')
    # 4. 結局文字：失敗傳回大廳
    s = rep(s, "function endTavern(completed){", "function endTavern(completed, why){")
    s = rep(s, '''    : "你在委託途中倒下了，酒館的人把你抬回來，灌了碗熱湯。委託沒能完成，但霧記得你努力過——養好傷，再來接一次。";''',
        '''    : (why === "late"
      ? tavernClock() + "，委託的期限過了，你還差 " + (6 - S.eventInRegion) + " 幕的路。" + q.client + "沒有再等下去。" + RETURN_CODA
      : "你在委託途中倒下了，酒館的人把你抬回來，灌了碗熱湯。委託沒能完成，但霧記得你努力過——養好傷，再來接一次。" + RETURN_CODA);''')
    s = rep(s, '''$("end-story").textContent = E.text.replace("{route}", S.regions.map(regionName).join("、")) + echoText;''',
        '''$("end-story").textContent = E.text.replace("{route}", S.regions.map(regionName).join("、")) + echoText +
  (type.indexOf("lost") === 0 ? RETURN_CODA.replace("再來。", "殘影留在霧裡，你被拉了回來。再來。") : "");''')
    # 5. 狀態列、路線頁、幕名顯示時間
    s = rep(s, '''  ? '<span><b class="shards">✦' + (S.questWins || 0) + "/6</b></span>"''',
        '''  ? '<span><b class="shards">✦' + (S.questWins || 0) + "/6</b></span>" + '<span class="daytag">⧗ ' + tavernClock() + "</span>"''')
    s = rep(s, '''Math.min(6, S.eventInRegion + 1) + " / 6 幕 · 已完成 " + (S.questWins || 0) + " 幕）</span>"''',
        '''Math.min(6, S.eventInRegion + 1) + " / 6 幕 · 已完成 " + (S.questWins || 0) + " 幕）</span>" +
    '<span>⧗ ' + tavernClock() + "，" + tavernDaysLeftText() + "（期限 " + NUM_ZH[questDays(S.quest)] + " 天）</span>"''')
    s = rep(s, '''  var plate = S.mode === "tavern" ? "◆ " + questById(S.quest).title + " · 第 " + (S.eventInRegion + 1) + " 幕"''',
        '''  var plate = S.mode === "tavern" ? "◆ " + questById(S.quest).title + " · 第 " + (S.eventInRegion + 1) + " 幕 · " + tavernClock()''')
    # 6. CSS
    s = rep(s, "      .sys-card-head{ display:flex; flex-wrap:wrap; gap:8px; align-items:center; }",
        "      .sys-card-head{ display:flex; flex-wrap:wrap; gap:8px; align-items:center; }\n"
        "      .series-head{ display:flex; flex-wrap:wrap; gap:8px; align-items:center; margin:18px 0 6px; padding-bottom:6px; border-bottom:1px solid var(--line, rgba(120,100,70,.35)); }\n"
        "      .series-head b{ font-size:1.18rem; letter-spacing:.2em; }\n"
        "      .daytag{ font-family:\"Noto Sans TC\",sans-serif; font-size:.8rem; white-space:nowrap; }")
    open(p, "w", encoding="utf-8").write(s)
    print("ok", p)
# 追加（同日）：期限結局文字「最後一步沒趕上」、每幕開頭提示時辰與剩餘時光（q0Days、eventOpening）
# 追加：採藥委託描述「天黑前」改為「三天內」，與期限一致
