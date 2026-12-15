import sys, os
MARK = "擴充（三十八）"
HERE = os.path.dirname(os.path.abspath(__file__))
MOD = open(os.path.join(HERE, "verdict.js"), encoding="utf-8").read()

def rep(s, old, new, count=1, name=""):
    n = s.count(old)
    assert n == count, "anchor %s found %d times (want %d)" % (name or old[:50], n, count)
    return s.replace(old, new)

def client(s):
    s = rep(s, "/* ---------- 每次結算後：夥伴反應、遭遇戰、連鎖、手記 ---------- */",
            MOD + "\n/* ---------- 每次結算後：夥伴反應、遭遇戰、連鎖、手記 ---------- */", name="insert")
    s = rep(s, "  var eff = Object.assign({}, effIn || {});\n",
            "  var eff = Object.assign({}, effIn || {});\n  Verdict.gate(eff, cfg); /* 一致性檢查：態度冷淡、嘲諷、敵意時，不套用拉近關係的效果 */\n", name="gate")
    s = rep(s, '"guessWrong","_guessWrongRegion","_rerolled","_rerollPromptShown"]',
            '"guessWrong","_guessWrongRegion","_rerolled","_rerollPromptShown",\n   "optionIdx","stance","stanceCues","stanceSrc","verdictRoute","verdict"]', name="serialize")
    s = rep(s, "function resolveAction(cfg){\n  if (S.busy) return;\n  S.busy = true;\n",
            "function resolveAction(cfg){\n  if (S.busy) return;\n  S.busy = true;\n  if (!cfg.verdict) cfg.verdict = Verdict.build(cfg); /* 這次行動唯一的判定結果，後面所有效果都照它 */\n", name="build")
    s = rep(s, '{ id:"think", attr:"智", words:["思考","想一想","想想看",',
            '{ id:"think", attr:"智", words:["思考","想一想","想想看","想事情","想一下","沉思","琢磨","盤算","理一理","理清",', name="thinkwords")
    s = rep(s, '} else if (se.kind === "bond"){', '} else if (se.kind === "bond" && !Verdict.cold(cfg)){', name="skillbond")
    s = rep(s, 'var rareKind = RNG.pick(S.shards > 0 ? ["item","dialogue","resonance"] : ["item","dialogue"]);',
            'var rareKind = RNG.pick(S.shards > 0 ? ["item","dialogue","resonance"] : ["item","dialogue"]);\n      if (rareKind === "dialogue" && Verdict.cold(cfg)) rareKind = "item";', name="rare")
    s = rep(s, 'type:"check", event:cfg.evName, skel:cfg.skelId || null,',
            'type:"check", event:cfg.evName, skel:cfg.skelId || null, verdict:cfg.verdict || null,', name="log")
    s = rep(s, 'var cfg = { attr:opt.attr, dc:dc, label:opt.t, sEff:opt.s, fEff:opt.f, evName:sk.name, npcId:ev.npcId, affix:ev.affix, skelId:sk.id };',
            'var cfg = { attr:opt.attr, dc:dc, label:opt.t, sEff:opt.s, fEff:opt.f, evName:sk.name, npcId:ev.npcId, affix:ev.affix, skelId:sk.id, optionIdx:idx, stance:"choice" };', name="choose")
    s = rep(s, 'label:opt.t, input:text, parse:parse, intent:"yield",',
            'label:opt.t, input:text, parse:parse, intent:"yield", optionIdx:yo.opt,', name="yield")
    s = rep(s, "  var intent = null;\n  INTENTS.forEach(function(it){ if (it.id === parse.intent) intent = it; });\n  /* 創意用法",
            "  var intent = null;\n  INTENTS.forEach(function(it){ if (it.id === parse.intent) intent = it; });\n"
            "  /* 先判定態度（接受、拒絕、不理、嘲諷、敵意），之後走哪個結果、套哪些效果都照它 */\n"
            "  var stj = Stance.judge(text, parse);\n"
            "  parse.stance = stj.stance; parse.stanceCues = stj.cues; parse.stanceSrc = stj.src;\n"
            "  /* 反問、嘲諷式的問句（「誰要跟你走？」「騙誰啊」）照態度走，不當成單純發問 */\n"
            "  if (!intent && (!parse.question || parse.stance !== \"neutral\") && !parse.cheat && !parse.modern && parse.stance !== \"neutral\" &&\n"
            "      ((S.phase === \"guardian\" && Stance.negative(parse.stance)) ||\n"
            "       (S.phase === \"event\" && S.current && S.current.skel && Verdict.offerScene(S.current.skel, S.current)))){\n"
            "    INTENTS.forEach(function(it){ if (it.id === \"talk\") intent = it; });\n"
            "    parse.intent = \"talk\"; parse._stanceOnly = true;\n"
            "  }\n"
            "  /* 創意用法", name="stance")
    s = rep(s, "    renderAll(); presentClarify(parse.llm && parse.llm.clarify, safeQuote(text)); saveGame(); return;\n  }\n  if (parse.echo) recordEcho(parse.echo, text, S.current ? S.current.npcId : null);",
            "    renderAll(); presentClarify(parse.llm && parse.llm.clarify, safeQuote(text)); saveGame(); return;\n  }\n  if (parse.echo && !Verdict.echoBlocked(parse.echo, parse.stance)) recordEcho(parse.echo, text, S.current ? S.current.npcId : null);", name="echo")
    s = rep(s, 'if (sk.id === "merchant" && intent.id === "trade" && S.gold < 15){',
            'if (sk.id === "merchant" && intent.id === "trade" && S.gold < 15 && !Stance.negative(parse.stance)){', name="merchant")
    s = rep(s, "var oc = yh ? yh : outcomeForIntent(sk, intent.id, text);",
            "var oc = yh ? yh : Verdict.route(sk, intent.id, text, parse);", name="route")
    s = rep(s, "noCheck:daily, extraIntents:(isSuggestionText(text) ? [] : extra),",
            "noCheck:daily, extraIntents:(isSuggestionText(text) ? [] : extra),\n      optionIdx:oc.optionIdx, stance:parse.stance, stanceCues:parse.stanceCues, stanceSrc:parse.stanceSrc, verdictRoute:oc.verdictRoute || null,", name="resolvecfg")
    s = rep(s, "    var idx = optionIndexOf(sk, e);\n    if (idx === null) idx",
            "    var idx = Verdict.optionOf(sk, e);\n    if (idx === null) idx", name="fight")
    old = """  if (sk && COMP_EVENT[sk.id] && ok){
    var ci = optionIndexOf(sk, e);
    if (ci !== 2) joinParty(COMP_EVENT[sk.id], sk.name);
  }
  if (sk && sk.id === "chain_gang" && ok){
    var gi = optionIndexOf(sk, e);
    if (gi === 0){ S.feats.gang = 1; S.notoriety++; joinParty("gang", sk.name); }
    else if (gi === 1){ S.feats.tribute++; S.notoriety++; tags.push("threat"); }
  }
  if (sk && sk.act){
    var ai = optionIndexOf(sk, e);
    S.acts[sk.act] = { ok:ok, idx:ai == null ? 0 : ai };
    S.log.push({ turn:S.turnsUsed, type:"act", act:sk.act, ok:ok, choice:ai });
  }"""
    new = """  /* 同行、入夥、上繳只從這次的判定結果（選項＋態度）推出來；對不上的不套用 */
  if (sk && ok) Verdict.boundEffects(sk, e).forEach(function(fx){
    if (fx === "join") joinParty(COMP_EVENT[sk.id], sk.name);
    else if (fx === "gang"){ S.feats.gang = 1; S.notoriety++; joinParty("gang", sk.name); }
    else if (fx === "tribute"){ S.feats.tribute++; S.notoriety++; tags.push("threat"); }
  });
  if (sk && sk.act){
    var ai = Verdict.optionOf(sk, e);
    S.acts[sk.act] = { ok:ok, idx:ai, stance:e.verdict ? e.verdict.stance : null };
    S.log.push({ turn:S.turnsUsed, type:"act", act:sk.act, ok:ok, choice:ai });
  }"""
    s = rep(s, old, new, name="story")
    s = rep(s, '  if (S.phase === "guardian"){\n    if (intent.id === "yield") intent = yieldFallback(text, parse, "talk");',
            '  if (S.phase === "guardian"){\n'
            '    /* 拒絕、不理、嘲諷都不是在接受試煉：不花次數、不給碎片，守護者照樣等著 */\n'
            '    if (Stance.negative(parse.stance) && parse.stance !== "hostile" && intent.id !== "attack" && intent.id !== "threaten"){\n'
            '      var GR = regionNow();\n'
            '      pushStory("n", parse.stance === "mock"\n'
            '        ? "你的話裡帶著笑。" + GR.guardian + "聽完，一個字也沒回，碎片的光反而暗了一點。它還在等你真正開口。"\n'
            '        : "你搖了搖頭，沒有接下試煉。" + GR.guardian + "沒有動，碎片的光也沒有動。它在等你真正開口。");\n'
            '      S.log.push({ turn:S.turnsUsed, type:"guardian-declined", input:text, stance:parse.stance, region:GR.id });\n'
            '      renderAll(); saveGame(); return;\n'
            '    }\n'
            '    if (intent.id === "yield") intent = yieldFallback(text, parse, "talk");', name="guardian")
    s = rep(s, '  if (a.idx === 0) return "「你答應了要把那個名字帶回去。」"',
            '  if (a.idx == null) return "「你讀過那本手記了。」" + g + "說，「讀完之後怎麼對待它，你沒有說，霧也就不替你說。」";\n  if (a.idx === 0) return "「你答應了要把那個名字帶回去。」"', name="actnull")
    return s

def core(s):
    s = rep(s, 'required:["kind","intent","attr","echo","items","background","risky","clarify","summary"]',
            'required:["kind","intent","attr","echo","items","background","stance","risky","clarify","summary"]', name="req")
    s = rep(s, 'background:{ type:"string", enum:["help","hinder","none"] },',
            'background:{ type:"string", enum:["help","hinder","none"] },\n    stance:{ type:"string", enum:["accept","neutral","decline","dismiss","mock","hostile"] },', name="schema")
    s = rep(s, '"risky：是否主動做會受傷的冒險舉動',
            '"stance：旅人對眼前這個人或這個提議的態度。accept 答應、接受；neutral 沒有表態；decline 客氣地拒絕；dismiss 不理會、打發、叫對方走開；mock 嘲諷、說反話、敷衍；hostile 辱罵、威脅、動手。反話照真正的意思判（「呵呵你好厲害喔」是 mock），否定句（「不要跟他走」「我不需要同伴」）是 decline。",\n    "risky：是否主動做會受傷的冒險舉動', name="prompt")
    s = rep(s, 'background: ["help","hinder","none"].includes(o.background) ? o.background : "none",',
            'background: ["help","hinder","none"].includes(o.background) ? o.background : "none",\n    stance: ["accept","neutral","decline","dismiss","mock","hostile"].includes(o.stance) ? o.stance : "neutral",', name="validate")
    return s

def mock(s):
    old = 'const pick = (id, attr) => ({ kind:"action", intent:id, attr, echo:null, items, background:"none", risky:false, clarify:[], summary:clip(t, 20) });'
    new = ('const stance = /(滾|閉嘴|去死|廢物)/.test(t) ? "hostile" : /(呵呵|笑死|最好是|好棒棒)/.test(t) ? "mock" : /(無視|不理|別理|懶得|走開)/.test(t) ? "dismiss" : /(不要|不用|算了|拒絕|婉拒|沒興趣)/.test(t) ? "decline" : "neutral";\n'
           '    const pick = (id, attr) => ({ kind:"action", intent:id, attr, echo:null, items, background:"none", stance, risky:false, clarify:[], summary:clip(t, 20) });\n'
           '    /* 測試用：故意把「無視他」聽成交談，模擬說書人沒抓到態度的情況；結算仍要靠規則層的態度判讀擋下 */\n'
           '    if (/(無視|不理)/.test(t)) return Object.assign(pick("talk","魅"), { stance:"neutral" });')
    return rep(s, old, new, name="mock")

for f in sys.argv[1:]:
    s = open(f, encoding="utf-8").read()
    if MARK in s:
        print("skip", f); continue
    base = os.path.basename(f)
    if base == "server.js":
        s = mock(core(s)); s = s.replace("const GUARD =", "/* " + MARK + "：stance 欄位 */\nconst GUARD =", 1)
    else:
        s = client(s)
        if "INTENT_SCHEMA" in s: s = core(s)
    assert MARK in s
    open(f, "w", encoding="utf-8").write(s)
    print("ok", f)
