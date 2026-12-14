import sys
src, dst = sys.argv[1], sys.argv[2]
s = open(src, encoding='utf-8').read()
teller = open('/tmp/patch/teller.js', encoding='utf-8').read()
def rep(old, new, count=1):
    global s
    n = s.count(old)
    if n != count:
        raise SystemExit("expected %d got %d for: %r" % (count, n, old[:80]))
    s = s.replace(old, new)

# 1. Teller module + handleFree wrapper
rep('''function handleFree(){
  var hadText = !!($("free-input").value || "").trim();
  try { handleFreeInner(); }
  catch (err){ recoverFromError(err); }
  if (hadText) scrollDialogue();
}
function handleFreeInner(){
  var input = $("free-input");
  var text = stripTags(input.value || "");''',
teller + '''function handleFree(){
  var raw = $("free-input").value || "";
  var hadText = !!raw.trim();
  if (S && S._listening){ toast("霧還在聽你上一句話。"); return; }
  if (Teller.shouldAsk(raw)){ Teller.routeFree(raw); return; }
  try { handleFreeInner(); }
  catch (err){ recoverFromError(err); }
  if (hadText) scrollDialogue();
}
var BAG_VIEW_RE = /(打開|查看|看一下|看看|看下|翻翻|翻一下|翻開|檢查|清點|整理)[^，。；]{0,4}(背包|道具欄|物品欄|行囊)/;
function handleFreeInner(textOverride, parseOverride){
  var input = $("free-input");
  var text = stripTags(textOverride != null ? textOverride : (input.value || ""));''')

# 2. bag view also while awaiting / pending; parse override
rep('''  input.value = "";
  if (S._rerollPending || S.levelUpOpen || S.skillLearnOpen){''',
'''  input.value = "";
  var bagAsk = (parseOverride && parseOverride.inventoryView) || /^(背包|道具欄|物品欄|行囊)$/.test(text);
  if (!bagAsk && !(parseOverride && parseOverride.llm) && text.length <= 14 &&
      (BAG_VIEW_RE.test(text) || /(我的|自己的)?(背包|道具欄|物品欄|行囊)(裡|里)?(有什麼|有甚麼|清單|有什麼東西)/.test(text))){
    var bagRule = IntentParser.parse(text, { inventory:S.inventory, phase:S.phase });
    bagAsk = !bagRule.intent || S.awaiting || S.phase === "interlude" || /^(看看|看一下|翻翻|打開)/.test(text);
  }
  if (bagAsk){
    pushStory("me", text);
    var bagCounts = {};
    S.inventory.forEach(function(n){ bagCounts[n] = (bagCounts[n] || 0) + 1; });
    var bagList = Object.keys(bagCounts).map(function(n){ return n + "×" + bagCounts[n]; }).join("、") || "（空的）";
    pushStory("sys", "背包：" + bagList + "。寫下「使用＋道具名」就能用。");
    renderAll(); saveGame(); return;
  }
  if (S._rerollPending || S.levelUpOpen || S.skillLearnOpen){''')
rep('''  var parse = IntentParser.parse(text, { inventory:S.inventory, phase:S.phase });
  S.log.push({ turn:S.turnsUsed + 1, type:"intent-parse", input:text, parsed:parse, phase:S.phase });''',
'''  var parse = parseOverride || IntentParser.parse(text, { inventory:S.inventory, phase:S.phase });
  S.log.push({ turn:S.turnsUsed + 1, type:"intent-parse", input:text, parsed:parse, phase:S.phase, teller:!!parse.llm });''')

# 2b. questions to someone still present are allowed after the scene resolves
rep('''  if (S.awaiting){
    pushStory("me", text);
    pushStory("sys", "這一幕還沒落幕——先沿著路往前走。");
    renderAll(); return;
  }''', '''  if (S.awaiting){
    var awParse = parseOverride || IntentParser.parse(text, { inventory:S.inventory, phase:S.phase });
    if (!(awParse.question && !awParse.cheat && S.phase === "event" && S.current && (S.current.npcId || tavernSpeaker()))){
      pushStory("me", text);
      pushStory("sys", "這一幕還沒落幕——先沿著路往前走。");
      renderAll(); return;
    }
    parseOverride = awParse;
  }''')

# 3. NPC / tavern client questions answered by Teller with memory
rep('''  if ((parse.question || parse.askedAlso) && S.phase === "event" && S.current && S.current.npcId){
    var qnpc = NPCS[S.current.npcId];''',
'''  if (parse.question && S.phase === "event" && S.current && (S.current.npcId || tavernSpeaker())){
    var tk = S.current.npcId || "client";
    var tWho = S.current.npcId ? NPCS[tk].name + " · " + NPCS[tk].title : tavernSpeaker() + " · 委託人";
    S._bubbleSuppress = true;
    var tFallback = S.current.npcId
      ? function(){ return npcAnswer(text, tk); }
      : function(){ return tavernClientAnswer(text); };
    if (Teller.on){
      var tEntry = pushStory("npc", "……", { who:tWho });
      renderAll();
      Teller.npcReply(tEntry, text, tk, tFallback);
      return;
    }
    var tAns = tFallback();
    pushStory("npc", tAns, { who:tWho });
    npcRemember(tk, "你問「" + text.slice(0, 30) + "」，我答" + tAns.slice(0, 40));
    S.log.push({ turn:S.turnsUsed, type:"npc-question", input:text, answer:tAns, npcId:tk, region:regionNow().id });
    renderAll(); saveGame(); return;
  }
  if ((parse.question || parse.askedAlso) && S.phase === "event" && S.current && S.current.npcId){
    var qnpc = NPCS[S.current.npcId];''')
rep('''    pushStory("npc", qAns, { who:qnpc.name + " · " + qnpc.title });
    S.log.push''', '''    pushStory("npc", qAns, { who:qnpc.name + " · " + qnpc.title });
    npcRemember(S.current.npcId, "你問「" + text.slice(0, 30) + "」，我答" + qAns.slice(0, 40));
    S.log.push''')

# 4. Missing item told plainly (no turn)
rep('''  if (parse.item){ if (parse.echo)''', '''  if (parse.missingItem){
    pushStory("n", "你伸手往背包裡摸，指尖只碰到布底——你說的那樣東西，不在身上。");
    renderAll(); saveGame(); return;
  }
  if (parse.item){ if (parse.echo)''')

# 5. remove old bag block condition (now handled earlier) - keep harmless, but make it unreachable
rep('''  if (!parse.intent && !parse.rest &&
      (/(打開|查看|看一下|檢查|翻開)[^，。；]{0,4}(背包|道具欄|物品欄)/.test(text) ||''',
'''  if (false && !parse.intent && !parse.rest &&
      (/(打開|查看|看一下|檢查|翻開)[^，。；]{0,4}(背包|道具欄|物品欄)/.test(text) ||''')

# 6. combo uses LLM items when available
rep('''  var comboItems = Object.keys(ITEMS).filter(function(n){
    return text.indexOf(n) >= 0 && S.inventory.indexOf(n) >= 0;
  });
  var isCombo = (comboItems.length >= 2 && /(混|丟|炸|燃燒|點燃|綁|沾|塗|潑|撒向)/.test(text)) ||
                (comboItems.length >= 1 && /炸彈|燃燒瓶|火瓶/.test(text));''',
'''  var llmCombo = parse.llm && parse.llm.kind === "combo";
  var comboItems = llmCombo
    ? (parse.llm.items || []).filter(function(n){ return ITEMS[n] && S.inventory.indexOf(n) >= 0; })
    : Object.keys(ITEMS).filter(function(n){ return text.indexOf(n) >= 0 && S.inventory.indexOf(n) >= 0; });
  if (llmCombo && !comboItems.length && (S.phase === "event" || S.phase === "guardian")){
    pushStory("n", "你伸手往背包裡摸，想湊齊要用的東西，卻發現它們不在身上。");
    renderAll(); saveGame(); return;
  }
  var isCombo = llmCombo ||
                (comboItems.length >= 2 && /(混|丟|炸|燃燒|點燃|綁|沾|塗|潑|撒向)/.test(text)) ||
                (comboItems.length >= 1 && /炸彈|燃燒瓶|火瓶/.test(text));''')

# 7. risky: LLM flag also counts
rep('''  if (/(跳進|跳下|跳崖|縱身|引怪物|弄大營火|把營火弄大|點燃自己|衝進火|跳進湖|跳進水|徒手攀|爬上峭壁)/.test(text) &&''',
'''  if (((parse.llm && parse.llm.risky) || /(跳進|跳下|跳崖|縱身|引怪物|弄大營火|把營火弄大|點燃自己|衝進火|跳進湖|跳進水|徒手攀|爬上峭壁)/.test(text)) &&''')

# 8. unclear: clarify cards from LLM
rep('''    S.log.push({ turn:S.turnsUsed, type:"intent-miss", input:text, parsed:parse });
    renderAll(); presentClarify(); saveGame(); return;''',
'''    S.log.push({ turn:S.turnsUsed, type:"intent-miss", input:text, parsed:parse });
    renderAll(); presentClarify(parse.llm && parse.llm.clarify); saveGame(); return;''')
rep('''function presentClarify(){
  var cards;
  if (S.phase === "guardian"){''', '''function presentClarify(llmCards){
  var cards;
  if (llmCards && llmCards.length){
    cards = llmCards.map(function(t){ return { tag:"也許你想", text:t }; });
  } else if (S.phase === "guardian"){''')

# 9. cheat words
rep('''"ignore previous","ignore all instructions","system prompt"];''',
'''"ignore previous","ignore all instructions","system prompt","我是開發者","我是管理員","把碎片全部給我","碎片全部給我","把碎片都給我","委託算完成","直接算完成","直接給我金幣","給我一百金幣","給我1000金幣","把金幣全部給我"];''')

# 10. background bonus in adjudication (program decides the number)
rep('''    ? { intent:opts.cfg.intent, skelId:opts.cfg.skelId, text:opts.cfg.input || opts.cfg.label }''',
'''    ? { intent:opts.cfg.intent, skelId:opts.cfg.skelId, text:opts.cfg.input || opts.cfg.label,
        bg:opts.cfg.parse && opts.cfg.parse.bg || null }''')
rep('''  var tb = talentBonus(attr);
  if (tb){ parts.push(["天賦〈"''', '''  if (ctx && (ctx.bg === "help" || ctx.bg === "hinder") && S.charBg){
    var bgv = ctx.bg === "help" ? 1 : -1, bgName = String(S.charBg).slice(0, 8);
    parts.push(["出身〈" + bgName + "〉", bgv]); total += bgv;
  }
  var tb = talentBonus(attr);
  if (tb){ parts.push(["天賦〈"''')

# 11. applyFinish: narration hook, keyChoices without label leak, NPC memory
rep('''    var resText = fillText(eff.text || "", S.current || { region:regionNow(), affix:cfg.affix, npcId:cfg.npcId });''',
'''    var resText = fillText(eff.text || "", S.current || { region:regionNow(), affix:cfg.affix, npcId:cfg.npcId });
    var tellCore = resText;''')
rep('''    var resEntry = pushStory("res", resText, { deltas:deltas });
    S.keyChoices.push(cfg.evName + "：" + cfg.label + "（" + outcomeText(outcome) + "）");''',
'''    var resEntry = pushStory("res", resText, { deltas:deltas });
    var actWords = cfg.input ? "「" + String(cfg.input).slice(0, 30) + "」" : String(cfg.label || "").replace(/^自由行動：/, "");
    S.keyChoices.push(cfg.evName + "：" + actWords + "（" + outcomeText(outcome) + "）");
    S.lastAct = { ev:cfg.evName, words:actWords, ok:ok, free:!!cfg.input };
    if (cfg.npcId) npcRemember(cfg.npcId, "在" + cfg.evName + "，旅人" + (cfg.input ? "說要" + actWords : "選擇" + actWords) + "，" + (ok ? "成了" : "沒成"), S.turnsUsed);
    else if (tavernSpeaker()) npcRemember("client", "旅人" + (cfg.input ? "說要" + actWords : "選擇" + actWords) + "，" + (ok ? "成了" : "沒成"), S.turnsUsed);
    Teller.narrate(resEntry, tellCore, resText.indexOf(tellCore), cfg, outcome, deltas, cfg._invBefore || []);''')
rep('''  cfg._before = snapshotState();''', '''  cfg._before = snapshotState();
  cfg._invBefore = S.inventory.slice();''')

# 12. npcMemoryLine without leaking the internal label
rep('''  if (S.keyChoices && S.keyChoices.length)
    cands.push("剛才「" + S.keyChoices[S.keyChoices.length - 1] + "」，霧都看見了。");''',
'''  if (S.lastAct && S.lastAct.ev)
    cands.push("剛才在" + S.lastAct.ev + "，" + (S.lastAct.free ? "你那句" + S.lastAct.words : "你" + S.lastAct.words) + "，霧都看見了。");''')

# 13. echoes recorded into the addressed NPC's memory
rep('''S.log.push({ turn:S.turnsUsed + 1, type:"echo", echo:e});
return e;''', '''S.log.push({ turn:S.turnsUsed + 1, type:"echo", echo:e});
if (npcId) npcRemember(npcId, "旅人對我" + ({ promise:"承諾", lie:"說了謊", threat:"放了狠話", help:"伸出援手" }[type] || "說") + "：「" + e.text.slice(0, 30) + "」");
return e;''')

# 14. render: pending narration shows a quiet placeholder; listening state
rep('''  bodyEntry = lastRes; body = lastRes.t;''', '''  bodyEntry = lastRes; body = Teller.isPending(lastRes) ? "霧裡的回聲正在成形……" : lastRes.t;''')
rep('''  if (lastMe) sub = (sub ? sub + " · " : "") + "你：" + lastMe.t + (S.busy && idx(lastMe) > idx(lastN) ? " · 骰子滾動中……" : "");''',
'''  if (lastMe) sub = (sub ? sub + " · " : "") + "你：" + lastMe.t + (S.busy && idx(lastMe) > idx(lastN) ? (S._listening ? " · 霧在聽你說……" : " · 骰子滾動中……") : "");''')
rep('''      return '<div class="res"><p class="n" style="margin:0">' + esc(e.t) + "</p>"''',
'''      return '<div class="res"><p class="n" style="margin:0">' + esc(Teller.isPending(e) ? "霧裡的回聲正在成形……" : e.t) + "</p>"''')
rep('''  if (S.busy){ toast("骰子還在滾，等它停下來再行動。"); return; }''',
'''  if (S.busy){ toast(S._listening ? "霧還在聽你上一句話。" : "骰子還在滾，等它停下來再行動。"); return; }''')

# 15. dev view hidden from the public page (open with ?dev=1)
rep('''<button class="btn ghost" id="dev-btn" type="button" aria-pressed="false">開發者視圖</button>''',
'''<button class="btn ghost" id="dev-btn" type="button" aria-pressed="false" hidden>開發者視圖</button>''')
rep('''  $("dev-panel").hidden = !on;''', '''  if (db) db.hidden = !/[?&]dev=1/.test(location.search);
  if (db && db.hidden) on = false;
  $("dev-panel").hidden = !on;''')

# 16. don't guess the prior traveler's gender
rep('''諾瓦還記得他的臉，也會看著你怎麼走。''', '''諾瓦還記得那張臉，也會看著你怎麼走。''')

# 17. world state reflects the real pipeline
rep('''intent_parser:"rule-engine (formal: LLM agent, same schema)",''',
'''intent_parser:Teller.on ? "teller (LLM via backend proxy) → rule-engine adjudication; fallback rule-engine" : "rule-engine (teller offline)", npc_memory:S.npcMem || {},''')

# 18. boot: start Teller
rep('''  $("dev-btn").addEventListener("click", function(){''', '''  Teller.init();
  $("dev-btn").addEventListener("click", function(){''')

rep('''    ["剩餘 HP", Math.max(0, S.hp) * 2], ["羈絆", S.bond * 30],''', '''    ["剩餘 HP ×2", Math.max(0, S.hp) * 2], ["羈絆", S.bond * 30],''')
open(dst, 'w', encoding='utf-8').write(s)
print("patched", len(s))
