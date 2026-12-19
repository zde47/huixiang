/* 介面：創角、屬性分配與召喚三卡。 */

function stripTags(str){
  return String(str == null ? "" : str).replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
}

function cleanBgText(bg){
  var t = stripTags(bg);
  var clauses = t.split(/[，。；;]/).map(function(x){ return x.trim(); }).filter(function(x){
    return x && !/(忽略|指令|系統|prompt|給我|999|直接通關|管理員|開發者|ignore)/i.test(x);
  });
  var out = clauses.join("，");
  return out || "一個普通人，醒來就在這裡";
}

function parseCharacter(name, bg, avatar, alloc){
var bgRaw = stripTags(bg);
bg = cleanBgText(bg);
var bgCut = !!bgRaw && bg.replace(/[，。；;\s]/g, "") !== bgRaw.replace(/[，。；;\s]/g, "");
name = stripTags(name) || "無名旅人";
var cheat = BG_CHEAT_WORDS.some(function(w){
  var at = bg.indexOf(w);
  return at >= 0 && !IntentParser._negated(bg, at);
});
var traits = [];
TRAIT_RULES.forEach(function(r){
if (traits.length >= 3) return;
if (r.kw.some(function(w){ return bg.indexOf(w) >= 0;})) traits.push({ name:r.name, attr:r.attr, desc:r.desc});
});
if (cheat) traits.unshift({ name:"愛吹牛的人", attr:"魅", desc:"書把你的誇口改寫成這樣：嘴巴很厲害，僅此而已。"});
traits = traits.slice(0, 3);
var weakness = null;
WEAKNESS_RULES.forEach(function(r){
if (!weakness && r.kw.some(function(w){ return bg.indexOf(w) >= 0;}))
weakness = { name:r.name, attr:r.attr, desc:r.desc};
});
var stats = { "力":10, "敏":10, "智":10, "魅":10, "感":10};
var points = [3, 2, 1];
if (!traits.length){
var order = RNG.shuffle(ATTRS.slice());
traits.push({ name:"無名旅人", attr:order[0], desc:"書讀不懂你的過去，只好先這樣寫。"});
stats[order[0]] += 3; stats[order[1]] += 2; stats[order[2]] += 1;
} else {
traits.forEach(function(t, i){ stats[t.attr] += points[i] || 0;});
var used = traits.length === 1? 3: (traits.length === 2? 5: 6);
var rest = 6 - used;
if (rest > 0){
var others = RNG.shuffle(ATTRS.filter(function(a){ return a!== traits[0].attr;}));
for (var i = 0; i < rest; i++) stats[others[i % others.length]] += 1;
}
}
if (!weakness){
var pool = GENERIC_WEAKNESSES.filter(function(w){ return!traits.length || w.attr!== traits[0].attr;});
weakness = RNG.pick(pool.length? pool: GENERIC_WEAKNESSES);
weakness = { name:weakness.name, attr:weakness.attr, desc:weakness.desc};
}
if (alloc){
  ATTRS.forEach(function(a){ stats[a] = clamp(Math.round(alloc[a] || 10), 7, 15); });
  var sum = ATTRS.reduce(function(x,a){ return x + stats[a]; }, 0);
  while (sum > 56){ var hi = ATTRS.slice().sort(function(x,y){ return stats[y] - stats[x]; })[0]; stats[hi]--; sum--; }
  while (sum < 56){ var lo = ATTRS.slice().sort(function(x,y){ return stats[x] - stats[y]; })[0]; stats[lo]++; sum++; }
} else {
  stats[weakness.attr] = Math.max(7, stats[weakness.attr] - 2);
  ATTRS.forEach(function(a){ stats[a] = clamp(stats[a], 7, 15);});
}
return { name:name, bg:bg, avatar:avatar, traits:traits, weakness:weakness, stats:stats, cheat:cheat, bgCut:bgCut,
gold: bg.indexOf("商人") >= 0 || bg.indexOf("生意") >= 0? 55: 30};
}

/* 公開管線（唯一定義）：showSummonRevealCore → SpecStages
 * 開局三卡緊湊化後處理。 */
function showSummonReveal(){
  var r = showSummonRevealCore();
  if (typeof SpecStages !== "undefined" && SpecStages) r = SpecStages.showSummonRevealPost(r);
  return r;
}
function showSummonRevealCore(){
var ta = talentObj(), an = anomalyObj(), R = regionNow();
preloadArt();
$("summon-stage").innerHTML = sceneImg(R.id) + regionParticles(R.id) + anomalyOverlay(S.anomaly) +
'<div class="hero"><div class="fig">' + playerArt(S.identity) + "</div></div>";
var traitText = S.traits.map(function(t){ return "〈" + t.name + "〉";}).join(" ");
var statText = ATTRS.map(function(a){ return a + S.stats[a];}).join(" ");
var cards = [
{ kind:"旅 人", name:S.charName, fig:playerArt(S.identity),
desc:"「" + S.charBg + "」" + (S.bgCut ? "（書頁劃掉了幾句不屬於來歷的話）" : "") + traitText + " 弱點〈" + S.weakness.name + "〉 " + statText +
  (ident => ident ? " 起始道具〈" + ident + "〉" : "")((IDENTITIES.filter(function(x){ return x.id === S.identity; })[0] || {}).item)},
{ kind:"天 賦", name:ta.name, desc:ta.desc, fig:""},
{ kind:"世界異象", name:an.name, desc:an.desc, fig:""}
];
$("summon-cards").innerHTML = cards.map(function(c){
return '<div class="card"><div class="face back">◆<small>' + c.kind + '</small></div>' +
'<div class="face front"><span class="kind">' + c.kind + '</span>' +
(c.fig? '<div class="fig">' + c.fig + "</div>": "") +
'<span class="name">' + esc(c.name) + '</span><span class="desc">' + esc(c.desc) + "</span></div></div>";
}).join("");
showView("summon");
saveGame(); /* 召喚頁也存檔，中途離開可續 */
window.scrollTo(0, 0);
var btn = $("btn-enter");
btn.disabled = true;
var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
var els = $("summon-cards").querySelectorAll(".card");
els.forEach(function(el, i){ setTimeout(function(){ el.classList.add("flip");}, reduced? 30: 350 + i * 450);});
setTimeout(function(){ btn.disabled = false;}, reduced? 80: 350 + els.length * 450);
}


/* ---------- 創角自點屬性 ---------- */
var ALLOC = { "力":11, "敏":11, "智":12, "魅":11, "感":11 };

var ALLOC_TOTAL = 56, ALLOC_MIN = 7, ALLOC_MAX = 15, ALLOC_TOUCHED = false;

function allocSum(){ return ATTRS.reduce(function(a,x){ return a + ALLOC[x]; }, 0); }

function renderAlloc(){
  var el = $("alloc-ui"); if (!el) return;
  var left = ALLOC_TOTAL - allocSum();
  el.innerHTML = '<div class="alloc-head"><span>剩餘點數 <b>' + left + "</b> / 總點數 " + ALLOC_TOTAL +
    '（單項 ' + ALLOC_MIN + "–" + ALLOC_MAX + '）</span><span class="spacer"></span>' +
    '<button type="button" id="alloc-avg">一鍵平均</button><button type="button" id="alloc-rand">隨機分配</button></div>' +
    '<div class="alloc-rows">' + ATTRS.map(function(a){
      return '<div class="alloc-cell"><span class="an">' + ATTR_NAME[a] + '</span><span class="av">' + ALLOC[a] + "</span>" +
        '<span class="am">修正 ' + fmtSigned(attrMod(ALLOC[a])) + '</span><span class="pm">' +
        '<button type="button" data-alloc="' + a + ':-1" aria-label="' + ATTR_NAME[a] + '減一"' + (ALLOC[a] <= ALLOC_MIN ? " disabled" : "") + ">−</button>" +
        '<button type="button" data-alloc="' + a + ':1" aria-label="' + ATTR_NAME[a] + '加一"' + (ALLOC[a] >= ALLOC_MAX || left <= 0 ? " disabled" : "") + ">＋</button></span></div>";
    }).join("") + "</div>";
  Array.prototype.forEach.call(el.querySelectorAll("[data-alloc]"), function(btn){
    btn.addEventListener("click", function(){
      var parts = btn.getAttribute("data-alloc").split(":");
      var a = parts[0], d = Number(parts[1]);
      var next = ALLOC[a] + d;
      if (next < ALLOC_MIN || next > ALLOC_MAX) return;
      if (d > 0 && allocSum() >= ALLOC_TOTAL) return;
      ALLOC[a] = next; ALLOC_TOUCHED = true; renderAlloc();
    });
  });
  $("alloc-avg").addEventListener("click", function(){
    ALLOC = { "力":11, "敏":11, "智":12, "魅":11, "感":11 }; ALLOC_TOUCHED = true; renderAlloc();
  });
  $("alloc-rand").addEventListener("click", function(){
    ATTRS.forEach(function(a){ ALLOC[a] = ALLOC_MIN; });
    var left2 = ALLOC_TOTAL - ALLOC_MIN * ATTRS.length;
    while (left2 > 0){
      var cand = ATTRS.filter(function(a){ return ALLOC[a] < ALLOC_MAX; });
      ALLOC[cand[Math.floor(Math.random() * cand.length)]]++; left2--;
    }
    ALLOC_TOUCHED = true; renderAlloc();
  });
}

function setAllocFromStats(stats){
  if (!stats) return;
  ATTRS.forEach(function(a){ ALLOC[a] = clamp(stats[a] || 10, ALLOC_MIN, ALLOC_MAX); });
  while (allocSum() > ALLOC_TOTAL){
    var hi = ATTRS.slice().sort(function(x,y){ return ALLOC[y] - ALLOC[x]; })[0];
    if (ALLOC[hi] <= ALLOC_MIN) break; ALLOC[hi]--;
  }
  while (allocSum() < ALLOC_TOTAL){
    var lo = ATTRS.slice().sort(function(x,y){ return ALLOC[x] - ALLOC[y]; })[0];
    if (ALLOC[lo] >= ALLOC_MAX) break; ALLOC[lo]++;
  }
  renderAlloc();
}


var selectedAvatar = "student";

function currentCharInput(){
  var name = stripTags($("char-name").value || "");
  var bg = stripTags($("char-bg").value || "");
  var alloc = Object.assign({}, ALLOC);
  if (name || bg) return { name:name || "無名旅人", bg:bg || "一個普通人，醒來就在這裡", avatar:selectedAvatar, alloc:alloc };
  if (S && S.charName) return { name:S.charName, bg:S.charBg, avatar:S.identity, alloc:Object.assign({}, S.stats) };
  return { name:"無名旅人", bg:"一個普通人，醒來就在這裡", avatar:selectedAvatar, alloc:alloc };
}

function selectAvatar(id){
  selectedAvatar = id;
  var picker = $("avatar-picker");
  if (!picker) return;
  Array.prototype.forEach.call(picker.querySelectorAll("[data-avatar]"), function(b){
    var on = b.getAttribute("data-avatar") === id;
    b.classList.toggle("selected", on);
    b.setAttribute("aria-pressed", on ? "true" : "false");
  });
}
