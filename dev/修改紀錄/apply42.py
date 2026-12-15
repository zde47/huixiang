import sys, os
# 擴充（四十二）：從成因修——事實記錄（Facts）、理解層（Understand）、說明與規則同源、模型模式不再前攔後補、語句文法、冷卻計算
MARK = "擴充（四十二）"
HERE = os.path.dirname(os.path.abspath(__file__))
MOD = open(os.path.join(HERE, "fix42.js"), encoding="utf-8").read()

def rep(s, old, new, count=1, name=""):
    n = s.count(old)
    assert n == count, "anchor %s found %d times (want %d)" % (name or old[:50], n, count)
    return s.replace(old, new)

def client(s):
    # 成因一：手記與幕間事實改由 Facts 判斷（實際發生的事），不再用 S.acts[n] 的有無
    s = rep(s, 'if (guardian && S.acts[S.regionIdx + 1] && S.acts[S.regionIdx + 1].ok){\n      r.parts.push(["手記的線索", 2]); r.total += 2;\n    }',
            'var clue42 = guardian ? Facts.clue(S.regionIdx) : null;\n    if (clue42){ r.parts.push([clue42, 2]); r.total += 2; }', name="bonus")
    s = rep(s, 'var a = S.acts[S.regionIdx + 1];\n    if (!a) return r;',
            'var a = S.acts[S.regionIdx + 1];\n    if (!a || !Facts.canCite(S.regionIdx)) return r;', name="actev")
    s = rep(s, '(S.acts[S.regionIdx + 1] ? "或手記裡讀到的事" : "")', 'Facts.clueNote(S.regionIdx)', name="note")
    s = rep(s, 'facts.push(["答應過把寫手記的人的名字帶回家","讀出了寫手記的人的真名","燒掉了手記的最後一頁"][S.acts[3].idx] || "讀完了手記");',
            'facts.push(Facts.act3Fact());', name="facts")
    s = rep(s, '"\\n你回家後寫下的第一個名字，是寫手記的那個人的名字。",',
            '"\\n你回家後寫下的第一個名字，是" + Facts.writer() + "的名字。",', name="home")
    s = rep(s, 'descText: (seenCount > 0 && EVENT_DESC2[sk.id]) ? EVENT_DESC2[sk.id] : sk.desc };',
            'descText: Facts.desc(sk, (seenCount > 0 && EVENT_DESC2[sk.id]) ? EVENT_DESC2[sk.id] : sk.desc) };', name="desc")
    s = rep(s, 'if (res) res.t = String(res.t) + pickLine(person ? FAIL_AFTER.person : FAIL_AFTER.place, sid.length);',
            'if (res){ var fa42 = failAfterLine(e, person, res.t); if (fa42) res.t = String(res.t) + fa42; }', name="failafter")
    # 成因二：關鍵字層之前先過一次理解層
    old = 'S.log.push({ turn:S.turnsUsed + 1, type:"intent-parse", input:text, parsed:parse, phase:S.phase, teller:!!parse.llm });'
    s = rep(s, old, old + '\n  try { Understand.prepare(text, parse); } catch (e42){}', name="parse")
    # 成因五：拼接句改由有文法的函式產生
    s = rep(s, 'resText += "你原本還想順手" + cfg.extraIntents.join("、") +\n        "，但眼前的局面只容你先做完這一件事——那一步，留到下一幕再說。";',
            'resText += extraIntentLine(cfg.extraIntents);', name="shun")
    s = rep(s, 'resText += cfg._guessWrongRegion\n        ? regionNow().guardian + "緩緩搖頭：「那是別片土地的帳。」威壓把你震退，胸口悶痛。"\n        : regionNow().guardian + "緩緩搖頭，威壓把你震退。那不是它要的答案。";',
            'resText += guessWrongLine(cfg, resText);', name="guess")
    # 成因四：模型改寫的是整段結果，不再只換中間一塊再接回規則層的尾巴
    s = rep(s, 'Teller.narrate(resEntry, tellCore, resText.indexOf(tellCore), cfg, outcome, deltas, cfg._invBefore || []);',
            'Teller.narrate(resEntry, (resText.indexOf(tellCore) >= 0 ? resText.slice(resText.indexOf(tellCore)) : tellCore), resText.indexOf(tellCore), cfg, outcome, deltas, cfg._invBefore || []);', name="narr")
    s = rep(s, '      if (entry.t !== full || !j.text) return;\n      entry.t = full.slice(0, coreIdx) + j.text + full.slice(coreIdx + core.length);',
            '      if (!j.text || coreIdx < 0 || String(entry.t).slice(0, coreIdx) !== full.slice(0, coreIdx)) return;\n      entry.t = full.slice(0, coreIdx) + j.text;', name="merge")
    # 成因三：技能、授權、面板的說明與規則用同一份計算
    s = rep(s, 'if (ask.attr === "all" || ask.attr === attr){', 'if (skillFits(ask, attr)){', name="fit1")
    s = rep(s, '(ask2.attr === "all" || ask2.attr === cfg.attr)', 'skillFits(ask2, cfg.attr)', name="fit2")
    s = rep(s, '(sk.attr === "all" ? "任意" : ATTR_NAME[sk.attr])', 'skillAttrName(sk)', count=3, name="attrname")
    s = rep(s, 'effect:v.effect || null, custom:true,', 'effect:v.effect || null, attrs:v.attrs || null, custom:true,', count=3, name="lit")
    s = rep(s, "rows.map(function(r){ return \"<div class='vc-row'>\" + esc(r) + \"</div>\"; })",
            "rows.map(function(r){ return \"<div class='vc-row'>\" + authRow(r) + \"</div>\"; })", name="auth")
    s = rep(s, 'parts.push([ATTR_NAME[attr] + "修正", mod]);', 'parts.push([ATTR_NAME[attr] + "屬性（" + S.stats[attr] + "）", mod]);', name="rolllabel")
    s = rep(s, "\"</span><span class='am'>基礎判定 \" + fmtSigned(bonus) + \"</span></div>\"",
            "\"</span><span class='am'>屬性 \" + fmtSigned(attrMod(S.stats[a])) + (bonus !== attrMod(S.stats[a]) ? \" · 常駐合計 \" + fmtSigned(bonus) : \"\") + \"</span></div>\"", name="panel")
    s = rep(s, 'toast("這一趟路先停在這裡，回大廳點任意處就能接著走。");',
            'toast("這一趟路先停在這裡。在大廳按「接著走這一趟路」就能回來。");', name="toast")
    s = rep(s, 'var turn = clamp(S.turnsUsed + ((S.phase === "event" && !S.awaiting && !S.busy &&',
            'var turn = clamp(S.turnsUsed + ((S.phase === "event" && !S.awaiting && !(S.busy && !S._listening) &&', name="turn")
    s = rep(s, '\'<span class="hpwrap"><span class="hpbar\'', '\'<span class="hpwrap"><span class="hpk">HP</span><span class="hpbar\'', name="hp")
    s = rep(s, '\'<span class="suptag">補給<b>\'', '\'<span class="suptag">補給 <b>\'', name="sup")
    s = rep(s, 'S.busy ? "擲骰中…"', '(S.busy ? (S._listening ? "霧在聽…" : "擲骰中…")', name="busy")
    # the replacement above opened a paren; close it right after the ternary's else branch
    s = rep(s, '(S.busy ? (S._listening ? "霧在聽…" : "擲骰中…") : "行動";', '(S.busy ? (S._listening ? "霧在聽…" : "擲骰中…") : "行動");', name="busy2")
    s = rep(s, '{ hp:-5, bond:-1, text:"威脅沒嚇住對方，反而激怒了它。" }', '{ hp:-5, bond:-1, text:"威脅沒嚇住對方，反而激怒了對方。" }', name="threat")
    s = rep(s, 'resText += consequenceTail(cfg, outcome);', 'resText += aftermathOnce(resText, consequenceTail(cfg, outcome));', name="tail")
    s = rep(s, '  var G = "「" + R.guardian + "」";', '  var G = R.guardian;', name="G")
    s = rep(s, 'if (ask2.debuff && ask2.debuff.indexOf("HP -5") >= 0) cfg._skillDebuffHp = 5;',
            'var hp42 = ask2.debuff && /HP -(\\d+)/.exec(ask2.debuff); if (hp42) cfg._skillDebuffHp = +hp42[1];', name="debuffhp")
    s = rep(s, 'return { name:n, person:/^(lone|person|vendor|group|comp:|npc:)/.test(idt),',
            'return { name:(/^(lone|person|vendor|group|comp:|npc:)/.test(idt) ? personRef(n) : n), person:/^(lone|person|vendor|group|comp:|npc:)/.test(idt),', name="personref")
    i = s.rfind("\n</script>")
    assert i > 0
    return s[:i] + "\n" + MOD + s[i:]

def core(s):
    old = s[s.index('    "7. 第一句先寫旅人做了什麼'):]
    line = old[:old.index("\n") + 1]
    s = rep(s, line, line + '    "8. template 裡已經寫到的道具、掉落、後果只寫一次，不要另外補一段；template 裡沒有的道具與數值不要新增。",\n', name="srv8")
    s = rep(s, 'template: clip(payload.template, 400)', 'template: clip(payload.template, 700)', name="clip")
    return s

def main():
    idx, web, srv = sys.argv[1], sys.argv[2], sys.argv[3]
    for path, is_web in ((idx, False), (web, True)):
        s = open(path, encoding="utf-8").read()
        assert MARK not in s, "already applied: " + path
        s = client(s)
        if is_web: s = core(s)
        open(path, "w", encoding="utf-8").write(s)
    s = open(srv, encoding="utf-8").read()
    assert '"8. template 裡已經寫到' not in s
    s = core(s)
    open(srv, "w", encoding="utf-8").write(s)
    print("ok")

if __name__ == "__main__":
    main()
