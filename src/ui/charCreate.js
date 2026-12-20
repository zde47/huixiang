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

function parseCharacter(name, bg, avatar, alloc, gender){
  var idDef = typeof identityById === "function" ? identityById(avatar) : (IDENTITIES[0] || { id:"student", name:"學生", stats:{ "力":10,"敏":12,"智":13,"魅":12,"感":13 }, skill:{ name:"學得快", attr:"智", desc:"失敗後，下一次同類判定 +2" }, item:"筆記本", defaultNames:{ m:"林默", f:"林澄" } });
  var g = (gender === "f") ? "f" : "m";
  var defName = (idDef.defaultNames && idDef.defaultNames[g]) || "無名旅人";
  name = stripTags(name) || defName;
  var bgRaw = stripTags(bg);
  var autoBg = idDef.name + "（" + (g === "f" ? "女" : "男") + "） · " + (idDef.skill ? idDef.skill.name : "");
  bg = bgRaw ? cleanBgText(bgRaw) : autoBg;
  var bgCut = !!bgRaw && bg.replace(/[，。；;\s]/g, "") !== bgRaw.replace(/[，。；;\s]/g, "");
  var stats = Object.assign({}, idDef.stats || { "力":12, "敏":12, "智":12, "魅":12, "感":12 });
  if (alloc){
    ATTRS.forEach(function(a){ if (alloc[a] != null) stats[a] = clamp(Math.round(alloc[a]), 7, 18); });
  }
  var traits = [];
  if (idDef.skill){
    traits.push({ name:idDef.skill.name, attr:idDef.skill.attr || "智", desc:idDef.skill.desc });
  }
  var weakness = null;
  WEAKNESS_RULES.forEach(function(r){
    if (!weakness && r.kw.some(function(w){ return bg.indexOf(w) >= 0; }))
      weakness = { name:r.name, attr:r.attr, desc:r.desc };
  });
  if (!weakness){
    var pool = GENERIC_WEAKNESSES.filter(function(w){ return !traits.length || w.attr !== traits[0].attr; });
    var pick = RNG.pick(pool.length ? pool : GENERIC_WEAKNESSES);
    weakness = { name:pick.name, attr:pick.attr, desc:pick.desc };
  }
  return { name:name, bg:bg, avatar:idDef.id, gender:g, traits:traits, skill:idDef.skill || null,
    weakness:weakness, stats:stats, cheat:false, bgCut:bgCut, gold:30 };
}

/* 公開管線（唯一定義）：showSummonRevealCore → SpecStages
 * 開局三卡緊湊化後處理。 */
function showSummonReveal(){
  var r = showSummonRevealCore();
  if (typeof SpecStages !== "undefined" && SpecStages) r = SpecStages.showSummonRevealPost(r);
  return r;
}
function showSummonRevealCore(){
  var R = regionNow();
  var idDef = typeof identityById === "function" ? identityById(S.identity) : {};
  var card = typeof echoCardById === "function" ? echoCardById(S.echoCard) : null;
  var cross = typeof crossingById === "function" ? crossingById(S.crossing) : null;
  var an = anomalyObj();
  preloadArt();
  $("summon-stage").innerHTML = sceneImg(R.id) + regionParticles(R.id) + anomalyOverlay(S.anomaly) +
    '<div class="hero"><div class="fig">' + playerArt(S.identity) + "</div></div>";
  var statText = ATTRS.map(function(a){ return a + S.stats[a]; }).join(" ");
  var cards = [
    { kind:"旅 人 身 分", name:S.charName + " · " + (idDef.name || "旅人"), fig:playerArt(S.identity),
      desc:(idDef.skill ? "身分技能〈" + idDef.skill.name + "〉：" + idDef.skill.desc + "。" : "") +
        " 起始物件〈" + (idDef.item || "隨身物") + "〉 · 弱點〈" + S.weakness.name + "〉 · " + statText },
    { kind:card && card.hidden ? "隱 藏 回 響 卡" : "回 響 卡", name:card ? card.name : "未接來電",
      desc:card ? ((card.desc || "") + (card.quote ? "「" + card.quote + "」" : "")) : "", fig:"" },
    { kind:"穿 越 開 端", name:cross ? (cross.name || cross.title) : an.name,
      desc:cross ? (cross.opening + "隨身帶著〈" + cross.item + "〉。") : an.desc, fig:"" }
  ];
  $("summon-cards").innerHTML = cards.map(function(c){
    return '<div class="card"><div class="face back">◆<small>' + c.kind + '</small></div>' +
      '<div class="face front"><span class="kind">' + c.kind + '</span>' +
      (c.fig ? '<div class="fig">' + c.fig + "</div>" : "") +
      '<span class="name">' + esc(c.name) + '</span><span class="desc">' + esc(c.desc) + "</span></div></div>";
  }).join("");
  showView("summon");
  saveGame();
  window.scrollTo(0, 0);
  var btn = $("btn-enter");
  btn.disabled = true;
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var els = $("summon-cards").querySelectorAll(".card");
  els.forEach(function(el, i){ setTimeout(function(){ el.classList.add("flip"); }, reduced ? 30 : 350 + i * 450); });
  setTimeout(function(){ btn.disabled = false; }, reduced ? 80 : 350 + els.length * 450);
}


/* ---------- 創角（點選式：現代身分 + 性別 + 靈魂三問，免配點） ---------- */
var ALLOC = { "力":10, "敏":12, "智":14, "魅":12, "感":12 };
var ALLOC_TOTAL = 60, ALLOC_MIN = 7, ALLOC_MAX = 18, ALLOC_TOUCHED = false;

function allocSum(){ return ATTRS.reduce(function(a,x){ return a + (ALLOC[x] || 10); }, 0); }
function renderAlloc(){}
function setAllocFromStats(stats){
  if (!stats) return;
  ATTRS.forEach(function(a){ ALLOC[a] = clamp(stats[a] || 10, ALLOC_MIN, ALLOC_MAX); });
}

var selectedAvatar = "student";
var selectedGender = "m";
var soulAnswers = { q1:"a", q2:"a", q3:"a" };

function renderIdentityPreview(){
  var el = $("id-preview"); if (!el) return;
  var idDef = typeof identityById === "function" ? identityById(selectedAvatar) : IDENTITIES[0];
  if (!idDef) return;
  var defNm = (idDef.defaultNames && idDef.defaultNames[selectedGender]) || "旅人";
  var statsHtml = ATTRS.map(function(a){
    return "<span><b>" + ATTR_NAME[a] + "</b> " + idDef.stats[a] + "（" + fmtSigned(attrMod(idDef.stats[a])) + "）</span>";
  }).join("");
  el.innerHTML = "<div><b>" + esc(idDef.name) + "</b>（預設名：" + esc(defNm) + "） · 固定技能 <b>〈" + esc(idDef.skill.name) + "〉</b>：" + esc(idDef.skill.desc) + "</div>" +
    "<div>隨身物件：<b>〈" + esc(idDef.item) + "〉</b> · 屬性總和 60（自動配置，免手動配點）</div>" +
    '<div class="idp-stats">' + statsHtml + "</div>";
  var nameInp = $("char-name");
  if (nameInp) nameInp.placeholder = "留空自動使用預設名「" + defNm + "」";
}

function renderGenderPicker(){
  var el = $("gender-picker"); if (!el) return;
  var opts = [["m", "男"], ["f", "女"]];
  el.innerHTML = opts.map(function(o){
    var on = selectedGender === o[0];
    return '<button type="button" class="gender-opt' + (on ? " selected" : "") + '" data-gender="' + o[0] + '" aria-pressed="' + on + '">' + o[1] + "</button>";
  }).join("");
  Array.prototype.forEach.call(el.querySelectorAll("[data-gender]"), function(btn){
    btn.addEventListener("click", function(){ selectGender(btn.getAttribute("data-gender")); });
  });
}

function renderAvatarPicker(){
  var picker = $("avatar-picker"); if (!picker) return;
  picker.innerHTML = IDENTITIES.map(function(it){
    return '<button type="button" class="avatar-opt' + (it.id === selectedAvatar ? " selected" : "") +
      '" data-avatar="' + it.id + '" aria-pressed="' + (it.id === selectedAvatar) + '">' +
      '<span class="fig" style="display:block">' + playerArt(it.id, selectedGender) + "</span>" + esc(it.name) +
      "<small>技能〈" + esc(it.skill ? it.skill.name : "") + '〉<span class="ao-k"> · 隨身</span><span class="ao-it">〈' + esc(it.item) + "〉</span></small></button>";
  }).join("");
  Array.prototype.forEach.call(picker.querySelectorAll("[data-avatar]"), function(btn){
    btn.addEventListener("click", function(){
      selectAvatar(btn.getAttribute("data-avatar"));
    });
  });
}

function selectGender(g){
  selectedGender = (g === "f") ? "f" : "m";
  renderGenderPicker();
  renderAvatarPicker();
  renderIdentityPreview();
}

function renderSoulQuestions(){
  var el = $("soul-questions"); if (!el || typeof SOUL_QUESTIONS === "undefined") return;
  el.innerHTML = SOUL_QUESTIONS.map(function(q){
    var cur = soulAnswers[q.id] || q.options[0].id;
    soulAnswers[q.id] = cur;
    return '<div class="soul-q"><div class="sq-title">' + esc(q.title) + '</div><div class="soul-opts">' +
      q.options.map(function(o){
        var on = cur === o.id;
        return '<button type="button" class="soul-opt' + (on ? " selected" : "") + '" data-sq="' + q.id + '" data-sk="' + o.id + '" aria-pressed="' + on + '">' + esc(o.label) + "</button>";
      }).join("") + "</div></div>";
  }).join("");
  Array.prototype.forEach.call(el.querySelectorAll("[data-sq]"), function(btn){
    btn.addEventListener("click", function(){
      var qid = btn.getAttribute("data-sq"), key = btn.getAttribute("data-sk");
      soulAnswers[qid] = key;
      renderSoulQuestions();
    });
  });
}

function currentCharInput(){
  var name = stripTags(($("char-name") || {}).value || "");
  var idDef = typeof identityById === "function" ? identityById(selectedAvatar) : IDENTITIES[0];
  var defName = (idDef && idDef.defaultNames && idDef.defaultNames[selectedGender]) || "無名旅人";
  return {
    name: name || defName,
    bg: "",
    avatar: selectedAvatar,
    gender: selectedGender,
    answers: Object.assign({}, soulAnswers)
  };
}

function selectAvatar(id){
  var ok = IDENTITIES.some(function(x){ return x.id === id; });
  selectedAvatar = ok ? id : IDENTITIES[0].id;
  var picker = $("avatar-picker");
  if (picker){
    Array.prototype.forEach.call(picker.querySelectorAll("[data-avatar]"), function(b){
      var on = b.getAttribute("data-avatar") === selectedAvatar;
      b.classList.toggle("selected", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }
  renderIdentityPreview();
}
