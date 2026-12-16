import sys, os
# 擴充（四十四）：結果區只顯示這一回合、同行者短寫、句子不重複、同伴請求、自創權柄、舞台剪影與版面
MARK = "擴充（四十四）"
HERE = os.path.dirname(os.path.abspath(__file__))
MOD = open(os.path.join(HERE, "fix44.js"), encoding="utf-8").read()

def rep(s, old, new, count=1, name=""):
    n = s.count(old)
    assert n == count, "anchor %s found %d times (want %d)" % (name or old[:50], n, count)
    return s.replace(old, new)

SILHOUETTE = ('<span class="fig-none" aria-hidden="true"><svg viewBox="0 0 100 120" xmlns="http://www.w3.org/2000/svg">'
              '<path d="M50 8c-11 0-19 9-19 21 0 8 4 15 10 18-15 5-27 17-31 34L4 120h92l-6-39c-4-17-16-29-31-34 6-3 10-10 10-18 0-12-8-21-19-21z" '
              'fill="#0b130e" stroke="rgba(217,180,92,.35)" stroke-width="1.2"/></svg></span>')

def client(s):
    # 一、結果區：以上一段結果為界，這一回合之前的輸入與骰子不算
    s = rep(s, 'function idx(e){ return e ? tail.indexOf(e) : -1; }',
            'function idx(e){ return e ? tail.indexOf(e) : -1; }\n'
            '/* 一回合＝上一段結果之後到這一段結果；更早的輸入與骰子屬於上一回合（擴充四十四） */\n'
            'if (lastRes){ var prevRes = -1; for (var pr = idx(lastRes) - 1; pr >= 0; pr--){ if (tail[pr].k === "res"){ prevRes = pr; break; } }\n'
            '  if (lastMe && idx(lastMe) < prevRes) lastMe = null;\n'
            '  if (lastRoll && idx(lastRoll) < prevRes) lastRoll = null; }', name="dialogue")
    s = rep(s, '  pushStory("res", text, { deltas:deltas });',
            '  pushStory("me", kind === "gold" ? "以物換門：交出 " + GUARDIAN_TRADE_GOLD + " 枚金幣" : "讓" + ((COMPANIONS[compId] || {}).name || "同伴") + "留下來替你守門");\n'
            '  pushStory("res", text, { deltas:deltas });', name="trade-me")
    # 二、同行者：全名與短寫各一份，版面決定顯示哪一份
    s = rep(s, '''    if (S.party.length) bits.push('<span class="partytag">同行 <b>' + esc(partyNames().join("、")) + "</b></span>");''',
            '''    if (S.party.length){ var pn44 = partyNames(); bits.push('<span class="partytag" title="同行：' + esc(pn44.join("、")) + '">同行 <b class="pt-full">' + esc(pn44.join("、")) + '</b><b class="pt-short">' + esc(pn44.length > 1 ? pn44[0] + "等 " + pn44.length + " 人" : pn44[0]) + "</b></span>"); }''', name="party")
    # 三、失敗的「就差一點」與結果補句，由挑句器挑
    s = rep(s, '      resText = (nmMap[cfg.intent] || "就差一點。霧在最後一刻偏了方向，你伸手抓了個空——但它偏的方向，你看懂了。") + resText;',
            '      resText = (typeof nearMissLine === "function" ? nearMissLine(cfg) : (nmMap[cfg.intent] || nmMap.think)) + resText;', name="nearmiss")
    s = rep(s, '    S._afterN = (S._afterN || 0) + 1;\n    return pool[S._afterN % pool.length];',
            '    if (typeof afterLine === "function") return afterLine(away ? "away" : (ok ? "ok" : "fail"));\n'
            '    S._afterN = (S._afterN || 0) + 1;\n    return pool[S._afterN % pool.length];', name="after")
    # 五、自創權柄：照實寫屬性、可取消、可改寫
    s = rep(s, '(v.attr === "all" ? "任意" : ATTR_NAME[v.attr]) + "判定 +" + sk.bonus',
            '(v.attr === "all" && !(v.attrs && v.attrs.length) ? "任意" : skillAttrName(v)) + "判定 +" + sk.bonus', name="rep-attr")
    s = rep(s, "\"<button type='button' class='btn ghost sys-btn' data-sys='auth-back'>改寫願望</button></div></div>\";",
            "\"<button type='button' class='btn ghost sys-btn' data-sys='auth-back'>改寫願望</button>\" +\n"
            "    \"<button type='button' class='btn ghost sys-btn' data-sys='auth-cancel'>取消</button></div></div>\";", name="auth-cancel-btn")
    s = rep(s, '''    '<button type="button" class="btn ghost" id="skill-reedit">改寫願望</button></div></div>';''',
            '''    '<button type="button" class="btn ghost" id="skill-reedit">改寫願望</button>' +\n    '<button type="button" class="btn ghost" id="skill-cancel">取消</button></div></div>';''', name="skill-cancel-btn")
    s = rep(s, '''  $("skill-reedit").addEventListener("click", function(){ S._skillVerdict = null; presentSkillLearn(); });''',
            '''  $("skill-reedit").addEventListener("click", function(){ S._skillVerdict = null; presentSkillLearn();\n'''
            '''    var n44 = $("skill-name"), d44 = $("skill-desc"); if (n44) n44.value = v.originalName || v.name || ""; if (d44) d44.value = v.desc || ""; });\n'''
            '''  $("skill-cancel").addEventListener("click", function(){ S._skillVerdict = null; presentSkillLearn(); });''', name="skill-cancel")
    s = rep(s, '(v.attr === "all" ? "任意判定" : ATTR_NAME[v.attr] + "判定")',
            '(v.attr === "all" && !(v.attrs && v.attrs.length) ? "任意判定" : skillAttrName(v) + "判定")', name="verdict-attr")
    s = rep(s, 'attrTxt(sk.attr) + " +" + sk.bonus',
            '(sk.attrs && sk.attrs.length ? skillAttrName(sk) : attrTxt(sk.attr)) + " +" + sk.bonus', name="owned-attr")
    s = rep(s, ''': "<div class='auth-del'><button type='button' class='btn ghost sys-btn' data-sys='auth-del' data-arg='" + esc(sk.id) + "'>從技能庫抹去</button></div>";''',
            ''': "<div class='auth-del'><button type='button' class='btn ghost sys-btn' data-sys='auth-edit' data-arg='" + esc(sk.id) + "'>改寫</button>" +\n'''
            '''          "<button type='button' class='btn ghost sys-btn' data-sys='auth-del' data-arg='" + esc(sk.id) + "'>從技能庫抹去</button></div>";''', name="lib-edit-btn")
    s = rep(s, '      DRAFT = { name:name, desc:desc };',
            '      DRAFT = { name:name, desc:desc, replaces:(DRAFT && DRAFT.replaces) || null };', name="draft-keep")
    s = rep(s, '      if (L.length >= LIB_MAX){ toast("技能庫已經放滿了，先抹去一份自創權柄。"); return; }',
            '      if (L.length >= LIB_MAX && !DRAFT.replaces){ toast("技能庫已經放滿了，先抹去一份自創權柄。"); return; }', name="libmax")
    s = rep(s, '      if (AUTH_V && AUTH_V.v) DRAFT = { name:AUTH_V.v.originalName || (DRAFT && DRAFT.name) || "", desc:AUTH_V.v.desc || (DRAFT && DRAFT.desc) || "" };',
            '      if (AUTH_V && AUTH_V.v) DRAFT = { name:AUTH_V.v.originalName || (DRAFT && DRAFT.name) || "", desc:AUTH_V.v.desc || (DRAFT && DRAFT.desc) || "", replaces:(DRAFT && DRAFT.replaces) || null };', name="back-keep")
    s = rep(s, '      var v = AUTH_V.v, k = authApplyTrades(v, AUTH_V.trades);',
            '      var v = AUTH_V.v, k = authApplyTrades(v, AUTH_V.trades);\n'
            '      if (DRAFT && DRAFT.replaces && !(t.skills || []).some(function(x){ return x.id === DRAFT.replaces; })) L = L.filter(function(x){ return x.id !== DRAFT.replaces; });', name="accept-replace")
    s = rep(s, '''    if (act === "auth-del"){ DEL = arg; openAuthority(); return; }''',
            '''    if (act === "auth-del"){ DEL = arg; openAuthority(); return; }\n'''
            '''    if (act === "auth-cancel"){ AUTH_V = null; DRAFT = null; openAuthority(); return; }\n'''
            '''    if (act === "auth-edit"){\n'''
            '''      var ed = L.filter(function(x){ return x.id === arg; })[0];\n'''
            '''      if (ed && (t.skills || []).some(function(x){ return x.id === arg; })){ toast("先把〈" + ed.name + "〉放回技能庫，才能改寫。"); return; }\n'''
            '''      if (ed){ AUTH_V = null; DRAFT = { name:ed.name, desc:ed.desc || "", replaces:ed.id }; }\n'''
            '''      openAuthority(); return;\n'''
            '''    }''', name="auth-edit")
    s = rep(s, '''    var d = DRAFT || { name:"", desc:"" };''',
            '''    var d = DRAFT || { name:"", desc:"" };\n'''
            '''    if (d.replaces){ var rp = L.filter(function(x){ return x.id === d.replaces; })[0]; if (rp) h += sysNote("正在改寫〈" + esc(rp.name) + "〉：重新交給主神裁定，接受後會取代技能庫裡原本那一份。"); }''', name="edit-note")
    # 六、沒有專屬人像：剪影，不把區域風景裁一塊當人像
    s = rep(s, '  function neutral(regionId){ return artImg(ART.bg(regionId || "forest")); }',
            "  function neutral(regionId){ return '" + SILHOUETTE + "'; }", name="neutral")
    s = rep(s, '    if (b && mq.matches){ dock.innerHTML = ""; dock.appendChild(b); dock.hidden = false; }',
            '    if (b && (mq.matches || String(b.textContent || "").length > 40)){ dock.innerHTML = ""; dock.appendChild(b); dock.hidden = false; }', name="dock")
    i = s.rfind("\n</script>")
    assert i > 0
    return s[:i] + "\n" + MOD + s[i:]

def main():
    idx, web = sys.argv[1], sys.argv[2]
    for path in (idx, web):
        s = open(path, encoding="utf-8").read()
        assert MARK not in s, "already applied: " + path
        s = client(s)
        open(path, "w", encoding="utf-8").write(s)
    print("ok")

if __name__ == "__main__":
    main()
