import sys
src, dst = sys.argv[1], sys.argv[2]
s = open(src, encoding='utf-8').read()
def rep(old, new, count=1):
    global s
    n = s.count(old)
    if n != count:
        raise SystemExit("expected %d got %d for: %r" % (count, n, old[:90]))
    s = s.replace(old, new)
block = "\n".join(open('/tmp/patch/' + f, encoding='utf-8').read() for f in
                  ["expand_events.js", "expand_equip.js", "expand_quest.js"])

# A. 擴充區塊：itemIcon 之後（所有表都已定義）
rep('''  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + inner + "</svg>";
}
''', '''  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + inner + "</svg>";
}
''' + block + "\n")

# B. 行程表帶入區域
rep(": buildSchedule(RNG);", ": buildSchedule(RNG, regions);")

# C. 舞台與回顧的名牌
rep('''    return { html:propArt(kind, R.id), label:labels[kind] || sk.name, cls:"foe", kind:kind,''',
    '''    return { html:propArt(kind, R.id), label:sk.actorLabel || labels[kind] || sk.name, cls:"foe", kind:kind,''')
rep('''    return { html:propArt(kind, scene.region), label:labels[kind] || scene.title };''',
    '''    return { html:propArt(kind, scene.region), label:((skelById(scene.skel) || {}).actorLabel) || labels[kind] || scene.title };''')

# D. 離場餘韻
rep('''  if (map[prev.skelId]) return map[prev.skelId];''',
    '''  if (map[prev.skelId]) return map[prev.skelId];
  if (typeof EXTRA_EXIT !== "undefined" && EXTRA_EXIT[prev.skelId]) return EXTRA_EXIT[prev.skelId];''')

# E. 判定明細：裝備
rep('''    var items = S.inventory.filter(function(n){
      var it = ITEMS[n]; return it && it.passive && it.passive.attr === attr; }).join("、");
    parts.push(["道具〈" + items + "〉", pb]); total += pb;''',
'''    var items = equipNamesFor(attr).join("、");
    parts.push(["裝備〈" + items + "〉", pb]); total += pb;''')

# F. 背包：裝備列、格子標記、換上按鈕
rep('''    slots += '<button type="button" class="pack-slot' + (S._packSel === n ? " sel" : "") + '" data-pack="' + esc(n) +''',
    '''    slots += '<button type="button" class="pack-slot' + (S._packSel === n ? " sel" : "") + (isEquipped(n) ? " eq" : "") + '" data-pack="' + esc(n) +''')
rep('''            : '<br /><span class="pd-desc">被動道具，效果自動生效。</span>') + "</div>";''',
    '''            : equipDetailHtml(S._packSel)) + "</div>";''')
rep('''$("panel-pack").innerHTML = "<h3>背包</h3>" + '<div class="pack-grid">' + slots + "</div>" + detail +''',
    '''$("panel-pack").innerHTML = "<h3>背包</h3>" + equipRowHtml() + '<div class="pack-grid">' + slots + "</div>" + detail +''')
rep('''      .pack-slot.sel{''', '''      .pack-slot.eq::before{ content:""; position:absolute; left:4px; top:4px; width:6px; height:6px; background:var(--gold); transform:rotate(45deg); }
      .equip-row{ display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:6px; margin:0 0 8px; }
      .eq-cell{ border:1px solid var(--line-soft); padding:4px 6px; display:flex; flex-direction:column; gap:2px; min-width:0; font-family:"Noto Sans TC",sans-serif; }
      .eq-k{ font-size:.7rem; letter-spacing:.2em; color:var(--ink-soft); }
      .eq-v{ display:flex; align-items:center; gap:3px; font-size:.8rem; color:var(--gold); overflow-wrap:anywhere; min-width:0; }
      .eq-v svg{ width:15px; height:15px; flex:none; }
      .eq-v.none{ color:var(--ink-soft); }
      .pack-slot.sel{''')

# G. 文字換裝：不耗回合，在其他判讀之前
rep('''  if (S._rerollPending || S.levelUpOpen || S.skillLearnOpen){''',
    '''  if (equipFromText(text)) return;
  if (S._rerollPending || S.levelUpOpen || S.skillLearnOpen){''')

# H. 規則層：「用長劍砍牠」是攻擊，被動裝備只在明說使用時才算用道具
rep('''      if (text.indexOf(iname) < 0 || ctx.inventory.indexOf(iname) < 0) continue;''',
    '''      if (text.indexOf(iname) < 0 || ctx.inventory.indexOf(iname) < 0) continue;
      if (ITEMS[iname] && !ITEMS[iname].use && !/(使用)/.test(text)) continue;''')

# I. 委託數量
rep("其他試煉 · 三選一委託", "其他試煉 · 四選一委託")
rep("白話說明：這是主試煉之外的短篇委託，三選一，", "白話說明：這是主試煉之外的短篇委託，四選一，")
rep("找貓、採藥、打史萊姆三選一", "找貓、採藥、打史萊姆、送信四選一")

# J. 書中規矩：裝備白話說明
rep('''在大廳門前的圖示裡。</p>" +''', '''在大廳門前的圖示裡。</p>" +
  "<h3>裝備（武器、護具、飾物）</h3><p>武器、護具、飾物各有一格，只有裝在格上的那一件會生效，同一格的其他東西留在背包裡。開局會自動裝上手邊有的；之後在背包點道具按「換上」，或直接寫「換上鍛錘」「戴上護符」，換裝不耗回合。護具能減輕判定失敗的傷害，較重的護具會讓敏捷判定稍差。</p>" +''')

# K. 「要不要」「能不能」「可不可以」是問句，不是否定
rep('''    var prefix = text.slice(start, idx);''', '''    var prefix = text.slice(start, idx).replace(/([要能會可願肯是])不\\1/g, "$1$1");''')

# L. 「砍牠」「拿劍劈他」也是攻擊
rep('''words:["攻擊","砍向",''', '''words:["攻擊","砍向","砍牠","砍他","砍她","劈向","劈牠","斬向","斬牠","刺牠","刺他","砍過去",''')

# M. 看背包時說出身上裝著什麼
rep('''。寫下「使用＋道具名」就能用。");''', '''。" + equipSummary() + "寫下「使用＋道具名」就能用。");''', 2)

# N. 守護者卡「在討價還價中讓掮客心服口服」是說服，不是付供品：金幣少也能出手
rep('''    if (intent.id === "trade" && S.gold < 15){''', '''    if (intent.id === "trade" && S.gold < 15 && !/(討價還價|心服口服|說服|談判)/.test(text)){''')

open(dst, 'w', encoding='utf-8').write(s)
print("ok", len(s))
