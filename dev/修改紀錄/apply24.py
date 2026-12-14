# apply24：圖鑑擴充——道具、霧中之敵、路上的事；走過、拿過才解鎖，沒解鎖只顯示 ？？？
import sys
def rep(s, a, b, n=1):
    c = s.count(a)
    assert c == n, (a[:60], c)
    return s.replace(a, b)
JS = r'''/* ---------- 圖鑑擴充：道具、霧中之敵、路上的事（解鎖後才顯示名字） ---------- */
var CODEX_EXTRA_CATS = ["items", "foes", "sides"];
function codexNorm(c){
  CODEX_EXTRA_CATS.forEach(function(k){ if (!c[k] || typeof c[k] !== "object") c[k] = {}; });
  return c;
}
(function(){
  var lc = loadCodex;
  loadCodex = function(){ return codexNorm(lc.apply(this, arguments)); };
})();
function codexItemList(){ return Object.keys(ITEMS).filter(function(n){ return n !== "鼓脹的錢袋"; }); }
var CODEX_FOE_SKELS = ["bandits", "wolves", "revenant", "chain_revenge", "chain_faction3"];
var CODEX_FOE_NAME = { bandits:"劫道的傭兵", wolves:"霧狼群的頭狼", revenant:"披甲的殘兵", chain_revenge:"找上門的人", chain_faction3:"挑撥兩營的信差" };
function codexFoeList(){
  return REGIONS.map(function(r){ return { id:"cr_" + r.id, name:r.creature, desc:r.name + "的魔物", art:monsterArt(r.id) }; })
    .concat(CODEX_FOE_SKELS.filter(function(id){ return skelById(id); }).map(function(id){
      return { id:id, name:CODEX_FOE_NAME[id] || skelById(id).name, desc:skelById(id).name, art:propArt(EVENT_ACTOR[id] || "traveler") };
    }));
}
function codexSideList(){
  return SKELETONS.filter(function(sk){
    var k = kindOf(sk.id);
    return k && k !== "fight" && k !== "act" && !SUPPLY_SKELS[sk.id] && !sk.quest;
  }).map(function(sk){
    var reg = null;
    if (sk.region) REGIONS.forEach(function(r){ if (r.id === sk.region) reg = r.name; });
    return { id:sk.id, name:sk.name, desc:(KIND_NAME[kindOf(sk.id)] || "路上") + (reg ? " · " + reg : "") + (sk.chain ? " · 後續" : ""),
      art:propArt(EVENT_ACTOR[sk.id] || "traveler", sk.region) };
  });
}
function codexSeeItems(){
  if (!S || !S.inventory) return;
  var c = loadCodex(), changed = false;
  S.inventory.forEach(function(n){ if (ITEMS[n] && !c.items[n]){ c.items[n] = true; changed = true; } });
  if (changed) saveCodex(c);
}
function codexSeeCheck(e){
  if (!e || !e.skel) return;
  var k = kindOf(e.skel);
  if (e.skel === "ambush") codexUnlock("foes", "cr_" + e.region);
  else if (k === "fight"){ if (CODEX_FOE_SKELS.indexOf(e.skel) >= 0) codexUnlock("foes", e.skel); }
  else if (k && k !== "act" && !SUPPLY_SKELS[e.skel]) codexUnlock("sides", e.skel);
}
(function(){
  var sg = saveGame;
  saveGame = function(){
    try { codexSeeItems(); } catch (err){}
    return sg.apply(this, arguments);
  };
  var sac = storyAfterCheck;
  storyAfterCheck = function(special, outcome){
    var e = S && S.log[S.log.length - 1];
    var fresh = e && e.type === "check" && !e._story && S.mode !== "tavern" && !special;
    sac.apply(this, arguments);
    if (fresh) try { codexSeeCheck(e); } catch (err){}
  };
  var cp = codexProgress;
  codexProgress = function(c){
    c = codexNorm(c || loadCodex());
    var p = cp(c);
    var extra = [[c.items, codexItemList()], [c.foes, codexFoeList()], [c.sides, codexSideList()]];
    extra.forEach(function(x){
      p.total += x[1].length;
      p.got += x[1].filter(function(it){ return x[0][typeof it === "string" ? it : it.id]; }).length;
    });
    return p;
  };
  var ch = codexHtml;
  codexHtml = function(){
    var c = loadCodex(), h = ch.apply(this, arguments);
    function cat(title, list, got){
      var n = list.filter(function(it){ return got[it.id]; }).length;
      return '<div class="codex-cat">' + title + '<span class="prog">' + n + " / " + list.length + '</span></div><div class="codex-grid">' +
        list.map(function(it){ return codexCard(!!got[it.id], it.art, it.name, it.desc); }).join("") + "</div>";
    }
    var items = codexItemList().map(function(n){
      return { id:n, name:n, desc:(ITEMS[n].desc || "").replace(/^被動：|^使用：/, ""), art:'<span class="codex-icon">' + itemIcon(n) + "</span>" };
    });
    h += cat("道具", items, c.items) + cat("霧中之敵", codexFoeList(), c.foes) + cat("路上的事", codexSideList(), c.sides);
    return h;
  };
})();
'''
CSS = '''      .codex-card .fig .codex-icon{ display:flex; align-items:center; justify-content:center; aspect-ratio:1/1; color:var(--gold); background:rgba(0,0,0,.25); }
      .codex-card .fig .codex-icon svg{ width:55%; height:55%; }
      .codex-card.locked .fig .codex-icon{ color:var(--ink-soft); opacity:.35; }
'''
for p in sys.argv[1:]:
    s = open(p, encoding="utf-8").read()
    s = rep(s, "/* ---------- 連鎖：說謊者、陣營、殘影的後續", JS + "/* ---------- 連鎖：說謊者、陣營、殘影的後續")
    s = rep(s, "      .codex-card .cn{ font-size:.82rem;", CSS + "      .codex-card .cn{ font-size:.82rem;")
    open(p, "w", encoding="utf-8").write(s)
    print("ok", p)
