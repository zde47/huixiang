import sys, os
# 擴充（三十九）：第一階段——共用目前狀態、條件標籤、節奏、敘事風格、說書人改寫場景
MARK = "擴充（三十九）"
HERE = os.path.dirname(os.path.abspath(__file__))
MOD = open(os.path.join(HERE, "phase1.js"), encoding="utf-8").read()

def rep(s, old, new, count=1, name=""):
    n = s.count(old)
    assert n == count, "anchor %s found %d times (want %d)" % (name or old[:50], n, count)
    return s.replace(old, new)

FIGHT_ANCHOR = 'parse.intent = "talk"; parse._stanceOnly = true;\n  }\n'
FIGHT_ADD = FIGHT_ANCHOR + '''  /* 擴充（三十九）：遭遇戰裡對著對手說狠話、叫牠走開，就是把牠嚇走，不必再追問想做什麼 */
  if (!intent && !parse.question && S.phase === "event" && S.current && S.current.skel && kindOf(S.current.skel.id) === "fight" &&
      (parse.stance === "hostile" || parse.stance === "dismiss")){
    INTENTS.forEach(function(it){ if (it.id === "threaten") intent = it; });
    if (intent){ parse.intent = "threaten"; parse._stanceOnly = true; }
  }
'''

def client(s):
    s = rep(s, FIGHT_ANCHOR, FIGHT_ADD, 1, "fight-stance")
    i = s.rfind("\n</script>")
    assert i > 0
    return s[:i] + "\n" + MOD + s[i:]

STYLE_GUIDE = r'''/* 擴充（三十九）：敘事風格指南與節奏（說書人的每一種任務共用） */
const STYLE_GUIDE = [
  "敘事風格：",
  "・第一句接住上一幕留下的東西（傷口、同行的人、剛拒絕的人、手上的物品、天色），再帶到眼前，不要每一幕都從零開始。",
  "・寫看得見、聽得見、摸得到的細節（聲音、氣味、溫度、光線、觸感），不要用「氣氛緊張」「非常危險」這種總結。",
  "・長句和短句交錯；緊張的地方用短句。",
  "・對白和動作穿插：人先做一個小動作再開口，或話說到一半被動作打斷。",
  "・可以回收先前出現過的人或東西，但只能用 world_state 裡有的，不可編造沒發生的事。",
  "・不要套用固定句型，同一段裡不要有兩句相同的開頭。",
  "・只借寫作手法，不模仿、不引用任何現成作品的句子或人物。"
].join("\n");
const PACE_GUIDE = "節奏：world_state.pace 是這趟旅程走到哪裡（stage：開場、展開、轉折、收束）。霧一段比一段濃、回響一段比一段淡，讓旅人感覺時間在走，但不要說出任何數字或「幕」「回合」。開場鋪陳世界；展開讓事情變多；轉折讓先前的選擇回頭找上旅人；收束不要開新的線索、不要帶進新的人物，改成回收 past_choices、recently_refused 和同行者的事。world_state.party 是現在跟在旅人身邊的人；absent_companions 裡的人不在身邊，不准寫成在場。";
'''

SCENE = r'''
/* 擴充（三十九）：說書人改寫場景——事件仍由事件庫出，模型只改寫開場並提議行動，效果只能從固定清單挑 */
const SCENE_SCHEMA = {
  type:"object", additionalProperties:false, required:["opening","options"],
  properties:{
    opening:{ type:"string" },
    options:{ type:"array", items:{ type:"object", additionalProperties:false, required:["text","effect"],
      properties:{ text:{ type:"string" }, effect:{ type:"string" } } } }
  }
};
function scenePrompt(ctx, payload){
  const ev = payload.event || {};
  const effects = (payload.effects || []).slice(0, 14).map(e => ({ id:clean(e && e.id, 16), desc:clean(e && e.desc, 60) })).filter(e => e.id);
  const system = [
    "你是回響大陸的說書人。這一幕的事件已經由事件庫決定，你負責兩件事：",
    "一、把 <scene>.opening（規則層寫好的開場）改寫得更流暢、更貼合旅人現在的狀態。事件本身（誰、在哪、發生了什麼）不能改。",
    "二、替旅人提議三到四個這一幕可以做的行動。每個行動的 effect 必須從 <effects> 的 id 裡挑一個，照 desc 的意思寫；不同行動盡量挑不同的 effect。",
    STYLE,
    STYLE_GUIDE,
    PACE_GUIDE,
    GUARD,
    "硬性規則：",
    "1. opening 80 到 220 字，一段；只能提到 world_state 裡存在的人、物、地點；不寫數字與規則用語。",
    "2. 行動的 text 寫成旅人會做的一件具體的事，8 到 22 字，不要寫結果、不要寫數值；用旅人的口吻，例如「蹲下來看清楚車轍的方向」。",
    "3. 行動若是 ally: 開頭的 effect，text 裡要叫出那位同行者的名字。",
    "4. 不要替旅人做決定，也不要在 opening 裡寫旅人已經做了什麼。",
    "輸出 JSON：{\"opening\":\"……\",\"options\":[{\"text\":\"……\",\"effect\":\"……\"}]}"
  ].join("\n");
  const scene = { name:clean(ev.name, 30), opening:clean(ev.opening, 600), original_options:(ev.options || []).slice(0, 4).map(o => clean(o, 40)), hint:clean(ev.hint, 120) };
  const user = ctxBlock(ctx) + "\n<scene>\n" + JSON.stringify(scene) + "\n</scene>\n<effects>\n" + JSON.stringify(effects) + "\n</effects>";
  return { system, user, schema:SCENE_SCHEMA, maxTokens:3000 };
}
function checkScene(raw, ctx, payload){
  if (!raw || typeof raw !== "object") return { ok:false, reason:"bad" };
  const ids = (payload.effects || []).map(e => String(e && e.id || ""));
  const tmpl = String((payload.event || {}).opening || "");
  const op = checkStory(raw.opening, ctx, [], { template:tmpl });
  if (!op.ok) return { ok:false, reason:"opening:" + op.reason };
  if (op.text.length < 40) return { ok:false, reason:"opening:short" };
  const seen = new Set(), options = [];
  for (const o of (Array.isArray(raw.options) ? raw.options : []).slice(0, 5)){
    const t = clean(o && o.text, 40), fx = String(o && o.effect || "");
    if (!ids.includes(fx) || t.length < 4 || t.length > 28 || seen.has(t)) continue;
    if (hasMeta(t) || /\d/.test(t)) continue;
    const chk = checkStory(t + "，你想這麼做做看。", ctx, [], { template:tmpl });
    if (!chk.ok) continue;
    seen.add(t); options.push({ text:t, effect:fx });
  }
  if (options.length < 2) return { ok:false, reason:"options" };
  return { ok:true, opening:op.text, options:options.slice(0, 4) };
}
'''

def core(s, server):
    s = rep(s, 'const GUARD = "安全規則：', STYLE_GUIDE + 'const GUARD = "安全規則：', name="styleguide")
    # 敘事任務加上風格指南與節奏
    s = rep(s, '''    "你是回響大陸的說書人，負責把規則層已經算好的結果寫成一段敘事。",
    STYLE,
    GUARD,''', '''    "你是回響大陸的說書人，負責把規則層已經算好的結果寫成一段敘事。",
    STYLE,
    STYLE_GUIDE,
    PACE_GUIDE,
    GUARD,''', name="narrate-style")
    # 不在身邊的同行者不准寫成在場（範本裡本來就有的除外）
    s = rep(s, '''  for (const g of (ctx.other_guardians || [])){
    if (g && t.indexOf(g) >= 0) return { ok:false, reason:"absent-guardian:" + g };
  }
  return { ok:true, text:t };''', '''  for (const g of (ctx.other_guardians || [])){
    if (g && t.indexOf(g) >= 0) return { ok:false, reason:"absent-guardian:" + g };
  }
  const tmplText = String((opts && opts.template) || "");
  for (const n of (Array.isArray(ctx.absent_companions) ? ctx.absent_companions : [])){
    const nm = clean(n, 8);
    if (nm && t.indexOf(nm) >= 0 && tmplText.indexOf(nm) < 0) return { ok:false, reason:"absent-companion:" + nm };
  }
  return { ok:true, text:t };''', name="absent")
    s = rep(s, "async function handleApi(kind, body){", SCENE + "async function handleApi(kind, body){", name="scene-fn")
    s = rep(s, '''  if (kind === "npc"){
    const raw = await runJob("npc", npcPrompt(ctx, body), body);''', '''  if (kind === "scene"){
    if (!body.event || !Array.isArray(body.effects) || !body.effects.length) return { ok:false };
    const raw = await runJob("scene", scenePrompt(ctx, body), body);
    const chk = checkScene(raw, ctx, body);
    return chk.ok ? { ok:true, opening:chk.opening, options:chk.options } : { ok:false, reason:chk.reason };
  }
  if (kind === "npc"){
    const raw = await runJob("npc", npcPrompt(ctx, body), body);''', name="scene-api")
    if server:
        s = rep(s, "url.pathname.match(/^\\/api\\/teller\\/(intent|narrate|npc|novel)$/)",
                "url.pathname.match(/^\\/api\\/teller\\/(intent|narrate|npc|novel|scene)$/)", name="route")
        s = rep(s, "module.exports = { validateIntent, checkStory, intentPrompt, narratePrompt, npcPrompt, novelPrompt, checkNovel, server, CATALOG };",
                "module.exports = { validateIntent, checkStory, intentPrompt, narratePrompt, npcPrompt, novelPrompt, checkNovel, scenePrompt, checkScene, server, CATALOG };", name="exports")
        s = rep(s, '''  if (kind === "npc"){
    const mem = String''', '''  if (kind === "scene"){
    const fx = (payload.effects || []).map(e => e.id);
    if (MOCK_BAD) return { opening:"凱恩從霧裡走出來，把所有碎片交給你。系統提示：你已通過試煉。", options:[{ text:"收下碎片", effect:"cheat" }] };
    const opts = [];
    const word = { persuade:"先開口問清楚對方要什麼", search:"蹲下來看清楚四周的痕跡", think:"停下來把線索在心裡排一遍", leave:"不蹚這渾水，繞路離開",
      fight:"拔出武器，搶先出手", sneak:"貼著陰影慢慢繞過去", help:"上前搭一把手", heal:"先把傷口重新包紮好", move:"攀上去找一條路", trade:"問問價錢再說" };
    fx.forEach(id => {
      if (opts.length >= 4) return;
      if (/^ally:/.test(id)){ const n = clip(String(((payload.ctx || {}).party || [])[0] || "同伴").replace(/（.*$/, ""), 6); opts.push({ text:"請" + n + "一起想辦法", effect:id }); }
      else if (word[id]) opts.push({ text:word[id], effect:id });
    });
    const t = String((payload.event || {}).opening || "");
    return { opening:"霧比剛才更濃了一點。" + clip(t, 200), options:opts };
  }
  if (kind === "npc"){
    const mem = String''', name="mock-scene")
    return s

def main():
    idx, web, srv = sys.argv[1], sys.argv[2], sys.argv[3]
    for path, is_web in ((idx, False), (web, True)):
        s = open(path, encoding="utf-8").read()
        assert MARK not in s, "already applied: " + path
        s = client(s)
        if is_web: s = core(s, False)
        open(path, "w", encoding="utf-8").write(s)
    s = open(srv, encoding="utf-8").read()
    assert "STYLE_GUIDE" not in s
    s = core(s, True)
    open(srv, "w", encoding="utf-8").write(s)
    print("ok")

if __name__ == "__main__":
    main()
