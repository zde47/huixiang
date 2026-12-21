/* 介面：動漫風格戰鬥演出與特效層（拳印／眼睛／嘴巴／盾牌／逃跑分鏡）。
 * 只負責視覺演出與戰術「防守」動作入口，不介入規則引擎純層；酒館模式維持原貌。 */

var BATTLE_EVENT_IDS = {
  ambush:1, wolves:1, revenant:1, bandits:1,
  chain_revenge:1, chain_faction3:1, act3:1
};

function isBattleScene(cfg){
  if (typeof S === "undefined" || !S) return false;
  if (S.mode === "tavern") return false;
  if (cfg && (cfg.special === "guardian" || cfg.special === "defend" || cfg.battleMove)) return true;
  if (S.phase === "guardian") return true;
  if (S.phase === "event" && S.current && S.current.skel){
    var sid = S.current.skel.id;
    if (BATTLE_EVENT_IDS[sid]) return true;
    if (typeof kindOf === "function" && kindOf(sid) === "fight") return true;
  }
  if (cfg && cfg.skelId && (BATTLE_EVENT_IDS[cfg.skelId] || cfg.skelId === "guardian")) return true;
  return false;
}

function classifyBattleMove(cfg){
  if (!cfg) return "attack";
  if (cfg.battleMove) return cfg.battleMove;
  var txt = String((cfg.input || "") + " " + (cfg.label || ""));
  var id = cfg.intent || "";
  if (id === "defend" || cfg.special === "defend" || /(防守|防禦|格擋|舉盾|護住|招架|擺出防禦|架起防禦|守住架勢)/.test(txt))
    return "defend";
  if (id === "flee" || id === "sneak" || /(^|自由行動：)\s*逃|逃跑|逃離|逃走|撤退|溜走|轉身離開|繞開|脫身|鑽過去|閃開|快步離開|不肯靠近/.test(txt))
    return "flee";
  if (id === "attack" || id === "threaten" || /(^|自由行動：)\s*打[：:·\s]|擊退|逼退|打散|硬闖|撞開|砸散|揮開|正面出手|削弱|奪下|制住|迎擊|硬撐著頂開|壓倒這場遺憾/.test(txt))
    return "attack";
  if (/(^|自由行動：)\s*看穿|看穿它的遺憾|點破|破綻|揭穿|辨認|觀察|讀懂/.test(txt) || id === "search" || id === "think")
    return "see";
  if (/(^|自由行動：)\s*說[：:·\s]|對它說|輕聲開口|開口安撫|說出它|安撫|談條件|勸退|勸他們|質問|道歉|承諾|正視那一刻/.test(txt) || id === "talk" || id === "promise" || id === "lie" || id === "help" || id === "pray")
    return "say";
  if (cfg.attr === "力") return "attack";
  if (cfg.attr === "敏") return "flee";
  if (cfg.attr === "感" || cfg.attr === "智") return "see";
  if (cfg.attr === "魅") return "say";
  return "attack";
}

var BATTLE_META = {
  attack:{ jp:"打 擊", en:"FIST IMPACT", cls:"bfx-attack" },
  see:{ jp:"看 穿", en:"TRUTH EYE", cls:"bfx-see" },
  say:{ jp:"訴 說", en:"VOICE ECHO", cls:"bfx-say" },
  defend:{ jp:"防 守", en:"AEGIS GUARD", cls:"bfx-defend" },
  flee:{ jp:"逃 脫", en:"ESCAPE DASH", cls:"bfx-flee" }
};

/* ---------- 動漫風高精度 SVG 視覺素材 ---------- */
function battleFistSvg(){
  return '<svg class="bfx-svg bfx-fist-svg" viewBox="0 0 220 220" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
    '<defs>' +
      '<radialGradient id="bfxFistGrad" cx="45%" cy="40%" r="65%">' +
        '<stop offset="0%" stop-color="#fff7cc"/>' +
        '<stop offset="38%" stop-color="#ff9f1c"/>' +
        '<stop offset="78%" stop-color="#e63946"/>' +
        '<stop offset="100%" stop-color="#7f1020"/>' +
      '</radialGradient>' +
    '</defs>' +
    /* 動漫放射狀尖銳衝擊星芒 */
    '<polygon class="bfx-burst-poly" points="110,6 126,56 172,22 150,72 212,68 164,102 214,142 156,140 182,194 128,162 110,214 92,162 38,194 64,140 6,142 56,102 8,68 70,72 48,22 94,56" fill="rgba(255,214,102,.32)" stroke="#ffbe0b" stroke-width="2.5"/>' +
    '<circle class="bfx-shock-ring" cx="110" cy="110" r="76" fill="none" stroke="#fff3b0" stroke-width="5" stroke-dasharray="18 10"/>' +
    '<circle class="bfx-shock-ring bfx-ring-2" cx="110" cy="110" r="94" fill="none" stroke="#ff595e" stroke-width="3"/>' +
    /* 粗墨線動漫握拳印 */
    '<g transform="rotate(-14 110 110)">' +
      '<path d="M58 96 C54 78 64 64 78 66 C80 54 96 50 106 58 C112 48 130 48 138 60 C148 54 164 62 162 80 L160 118 C158 144 140 162 112 164 C84 166 64 150 60 124 Z" fill="url(#bfxFistGrad)" stroke="#12090c" stroke-width="6.5" stroke-linejoin="round"/>' +
      /* 四指指節刻線 */
      '<path d="M78 66 L76 104 M106 58 L104 102 M138 60 L134 104" stroke="#12090c" stroke-width="5.5" stroke-linecap="round"/>' +
      /* 橫扣大拇指 */
      '<path d="M62 112 C76 98 108 98 124 108 C130 114 126 128 114 130 C96 132 76 130 64 124 Z" fill="#ffb703" stroke="#12090c" stroke-width="5.5" stroke-linejoin="round"/>' +
      /* 漫畫高光與衝擊裂紋 */
      '<path d="M84 74 L96 74 M114 68 L126 68 M144 74 L152 76" stroke="#fff9db" stroke-width="4" stroke-linecap="round"/>' +
      '<path d="M78 144 Q112 154 144 138" fill="none" stroke="#fff3b0" stroke-width="3.5" stroke-linecap="round" opacity=".8"/>' +
    '</g>' +
  '</svg>';
}

function battleEyeSvg(){
  return '<svg class="bfx-svg bfx-eye-svg" viewBox="0 0 260 150" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
    '<defs>' +
      '<radialGradient id="bfxIrisGrad" cx="50%" cy="50%" r="50%">' +
        '<stop offset="0%" stop-color="#ffffff"/>' +
        '<stop offset="28%" stop-color="#64dfdf"/>' +
        '<stop offset="68%" stop-color="#0096c7"/>' +
        '<stop offset="100%" stop-color="#03045e"/>' +
      '</radialGradient>' +
    '</defs>' +
    /* 外圈動漫覺醒光環與十字星芒 */
    '<line x1="130" y1="2" x2="130" y2="148" stroke="#90e0ef" stroke-width="2" opacity=".7"/>' +
    '<line x1="10" y1="75" x2="250" y2="75" stroke="#90e0ef" stroke-width="2" opacity=".7"/>' +
    /* 眼白與銳利動漫眼型 */
    '<path class="bfx-eye-sclera" d="M18 75 Q74 16 130 16 Q186 16 242 75 Q186 134 130 134 Q74 134 18 75 Z" fill="#e8fbff" stroke="#08121f" stroke-width="6.5" stroke-linejoin="round"/>' +
    /* 上眼瞼加粗動漫睫毛翼 */
    '<path d="M12 76 Q74 10 130 12 Q188 10 248 76 Q190 28 130 28 Q70 28 12 76 Z" fill="#08121f"/>' +
    '<path d="M224 54 L250 38 M234 64 L256 54 M36 54 L10 38" stroke="#08121f" stroke-width="5" stroke-linecap="round"/>' +
    /* 旋轉虹膜與瞳孔 */
    '<g class="bfx-eye-iris">' +
      '<circle cx="130" cy="75" r="39" fill="url(#bfxIrisGrad)" stroke="#08121f" stroke-width="4.5"/>' +
      '<circle cx="130" cy="75" r="29" fill="none" stroke="#caf0f8" stroke-width="2" stroke-dasharray="8 6"/>' +
      '<polygon points="130,49 137,68 156,75 137,82 130,101 123,82 104,75 123,68" fill="#04152b" stroke="#ffd166" stroke-width="2"/>' +
      '<circle cx="130" cy="75" r="8" fill="#ffd166"/>' +
      '<circle cx="116" cy="60" r="7" fill="#ffffff" opacity=".95"/>' +
      '<circle cx="144" cy="88" r="3.5" fill="#ffffff" opacity=".85"/>' +
    '</g>' +
  '</svg>';
}

function battleMouthSvg(){
  return '<svg class="bfx-svg bfx-mouth-svg" viewBox="0 0 260 170" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
    '<defs>' +
      '<linearGradient id="bfxWaveGrad" x1="0%" y1="50%" x2="100%" y2="50%">' +
        '<stop offset="0%" stop-color="#ffd166"/>' +
        '<stop offset="55%" stop-color="#ff8fab"/>' +
        '<stop offset="100%" stop-color="#fff1d0"/>' +
      '</linearGradient>' +
    '</defs>' +
    /* 動漫感發聲嘴巴（粗墨線＋暖色高光） */
    '<g class="bfx-mouth-core">' +
      '<path d="M20 84 Q56 44 102 58 Q128 66 134 86 Q126 118 92 126 Q50 132 20 84 Z" fill="#5a1829" stroke="#14090d" stroke-width="6" stroke-linejoin="round"/>' +
      /* 上排高光齒緣與舌頭 */
      '<path d="M36 74 Q74 58 118 72 L112 82 Q74 72 40 82 Z" fill="#fff8f0" stroke="#14090d" stroke-width="3" stroke-linejoin="round"/>' +
      '<path d="M44 108 Q78 92 114 106 Q86 124 44 108 Z" fill="#ff758f" stroke="#14090d" stroke-width="3"/>' +
      /* 嘴唇輪廓高光 */
      '<path d="M24 80 Q62 46 106 58" fill="none" stroke="#ffccd5" stroke-width="3.5" stroke-linecap="round"/>' +
      '<path d="M48 124 Q82 134 112 118" fill="none" stroke="#ffb3c1" stroke-width="3.5" stroke-linecap="round"/>' +
    '</g>' +
    /* 三層動漫擴散聲波弧 */
    '<path class="bfx-wave w1" d="M152 56 Q178 86 152 116" fill="none" stroke="url(#bfxWaveGrad)" stroke-width="7" stroke-linecap="round"/>' +
    '<path class="bfx-wave w2" d="M178 38 Q216 86 178 134" fill="none" stroke="url(#bfxWaveGrad)" stroke-width="6.5" stroke-linecap="round"/>' +
    '<path class="bfx-wave w3" d="M206 20 Q254 86 206 152" fill="none" stroke="url(#bfxWaveGrad)" stroke-width="5.5" stroke-linecap="round"/>' +
  '</svg>';
}

function battleShieldSvg(){
  return '<svg class="bfx-svg bfx-shield-svg" viewBox="0 0 210 230" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
    '<defs>' +
      '<linearGradient id="bfxShieldGrad" x1="15%" y1="10%" x2="85%" y2="90%">' +
        '<stop offset="0%" stop-color="#e0fbfc"/>' +
        '<stop offset="32%" stop-color="#48cae4"/>' +
        '<stop offset="72%" stop-color="#0077b6"/>' +
        '<stop offset="100%" stop-color="#023e8a"/>' +
      '</linearGradient>' +
    '</defs>' +
    /* 護盾外環能量波紋 */
    '<circle class="bfx-shield-ring" cx="105" cy="112" r="92" fill="none" stroke="#90e0ef" stroke-width="4" stroke-dasharray="16 10"/>' +
    /* 動漫鳶形能量盾主體 */
    '<path d="M105 16 L184 44 L176 126 C172 168 142 198 105 214 C68 198 38 168 34 126 L26 44 Z" fill="url(#bfxShieldGrad)" stroke="#07131f" stroke-width="7" stroke-linejoin="round"/>' +
    /* 內層幾何稜線與十字光紋 */
    '<path d="M105 32 L168 54 L162 122 C158 156 134 182 105 196 C76 182 52 156 48 122 L42 54 Z" fill="none" stroke="#caf0f8" stroke-width="3.2" opacity=".88"/>' +
    '<path d="M105 32 L105 196 M44 106 L166 106" stroke="#e0fbfc" stroke-width="4.5" opacity=".75"/>' +
    /* 動漫斜切金屬高光 */
    '<polygon points="56,50 96,38 66,144 48,118" fill="rgba(255,255,255,.36)"/>' +
    '<polygon points="105,82 126,106 105,130 84,106" fill="#fff8d6" stroke="#07131f" stroke-width="3.5"/>' +
  '</svg>';
}

function battleEscapeSvg(){
  return '<svg class="bfx-svg bfx-escape-svg" viewBox="0 0 360 180" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
    /* 漫畫疾走速度線 */
    '<g class="bfx-speed-strokes" stroke="#e0fbfc" stroke-linecap="round">' +
      '<line x1="120" y1="30" x2="348" y2="30" stroke-width="5" opacity=".9"/>' +
      '<line x1="150" y1="58" x2="356" y2="58" stroke-width="3.5" opacity=".7"/>' +
      '<line x1="140" y1="94" x2="344" y2="94" stroke-width="6" opacity=".85"/>' +
      '<line x1="168" y1="126" x2="352" y2="126" stroke-width="4" opacity=".75"/>' +
      '<line x1="112" y1="152" x2="330" y2="152" stroke-width="3" opacity=".65"/>' +
    '</g>' +
    /* 動漫殘影剪影（雙重） */
    '<g transform="translate(88,24)" opacity=".35" fill="#72efdd">' +
      '<circle cx="48" cy="24" r="14"/>' +
      '<path d="M44 40 L22 76 L44 82 L64 62 L86 72 L94 60 L66 44 Z"/>' +
      '<path d="M36 78 L10 116 L24 124 L46 92 L64 120 L78 112 L54 74 Z"/>' +
    '</g>' +
    /* 前衝奔跑動漫人物剪影 */
    '<g transform="translate(34,20)" fill="#ffffff" stroke="#08141e" stroke-width="5" stroke-linejoin="round">' +
      '<circle cx="48" cy="24" r="14"/>' +
      '<path d="M44 40 L18 76 L42 84 L64 60 L88 70 L96 56 L66 42 Z"/>' +
      '<path d="M34 78 L4 118 L20 126 L46 92 L66 122 L82 114 L54 74 Z"/>' +
    '</g>' +
    /* 漫畫捲雲煙塵 */
    '<g class="bfx-dust-clouds" fill="#f1faee" stroke="#0b1822" stroke-width="4.5" stroke-linejoin="round">' +
      '<path d="M138 144 C128 134 134 118 148 120 C154 108 174 108 180 120 C194 118 202 132 192 144 Z"/>' +
      '<path d="M214 148 C206 140 212 128 224 130 C230 122 246 124 250 134 C260 134 264 144 256 150 Z" opacity=".88"/>' +
      '<path d="M278 146 C272 140 278 130 288 132 C294 126 306 128 308 138 C316 140 314 148 306 148 Z" opacity=".7"/>' +
    '</g>' +
  '</svg>';
}

/* ---------- 動漫戰鬥舞台 HUD（血條／心神條／VS／執念計量） ---------- */
function renderBattleHud(){
  var stage = $("stage");
  var scene = $("stage-scene");
  if (!stage || !scene) return;
  var existing = $("battle-hud");
  var existingLines = scene.querySelector(".battle-speedlines");
  if (!isBattleScene()){
    stage.classList.remove("battle-mode");
    if (existing) existing.remove();
    if (existingLines) existingLines.remove();
    return;
  }
  stage.classList.add("battle-mode");
  if (!existingLines){
    var sl = document.createElement("div");
    sl.className = "battle-speedlines";
    sl.setAttribute("aria-hidden", "true");
    scene.insertBefore(sl, scene.firstChild);
  }
  var foe = typeof actorForState === "function" ? actorForState() : { label:"霧中之魘", kind:"monster" };
  var hpPct = Math.max(0, Math.min(100, Math.round((S.hp / Math.max(1, S.maxHp || 100)) * 100)));
  var mindPct = Math.max(0, Math.min(100, Math.round(((S.mind != null ? S.mind : 100) / Math.max(1, S.maxMind || 100)) * 100)));
  var isG = S.phase === "guardian";
  var foePct = 100;
  var foeSub = "威脅逼近";
  if (isG){
    var left = typeof guardianTriesLeft === "function" ? guardianTriesLeft() : 3;
    var okG = S.awaiting && (S._lastOutcome === "success" || S._lastOutcome === "crit");
    foePct = okG ? 0 : Math.max(18, Math.round((left / (typeof GUARDIAN_TRIES !== "undefined" ? GUARDIAN_TRIES : 3)) * 100));
    foeSub = okG ? "執念鬆動" : ("剩餘交鋒 " + left + " 次 · 洞察 +" + (typeof insightBonus === "function" ? insightBonus() : 0));
  } else if (S.awaiting && (S._lastOutcome === "success" || S._lastOutcome === "crit")){
    foePct = 0;
    foeSub = "壓制突破";
  }
  var hud = existing || document.createElement("div");
  hud.id = "battle-hud";
  hud.className = "battle-hud";
  hud.innerHTML =
    '<div class="bh-side bh-player">' +
      '<div class="bh-name">' + esc(S.charName || (typeof identityObj === "function" ? identityObj().name : "旅人")) + '</div>' +
      '<div class="bh-bar hp"><span class="bh-fill" style="width:' + hpPct + '%"></span><b>體力 ' + S.hp + '/' + S.maxHp + '</b></div>' +
      '<div class="bh-bar mind"><span class="bh-fill" style="width:' + mindPct + '%"></span><b>心神 ' + (S.mind != null ? S.mind : 100) + '/' + (S.maxMind || 100) + '</b></div>' +
    '</div>' +
    '<div class="bh-vs" aria-hidden="true">VS</div>' +
    '<div class="bh-side bh-foe">' +
      '<div class="bh-name">' + esc(foe.label || "霧中之魘") + '</div>' +
      '<div class="bh-bar foe"><span class="bh-fill" style="width:' + foePct + '%"></span><b>' + esc(foeSub) + '</b></div>' +
    '</div>';
  if (!existing) scene.appendChild(hud);
}

/* ---------- 招式起手動畫（隨擲骰滾動同步播放） ---------- */
function playBattlePrelude(cfg){
  if (!isBattleScene(cfg)) return;
  var stage = $("stage"), layer = $("fx-layer");
  if (!stage || !layer) return;
  var move = classifyBattleMove(cfg);
  var meta = BATTLE_META[move] || BATTLE_META.attack;
  stage.classList.add("battle-active");
  var old = layer.querySelector(".bfx-cutin");
  if (old) old.remove();
  var cut = document.createElement("div");
  cut.className = "bfx-cutin " + meta.cls;
  cut.innerHTML = '<span class="bfx-cutin-jp">' + meta.jp + '</span><span class="bfx-cutin-en">' + meta.en + "</span>";
  layer.appendChild(cut);
  var pl = $("actor-player");
  if (pl){
    pl.classList.remove("bfx-lunge","bfx-guard","bfx-flee","bfx-recoil");
    void pl.offsetWidth;
    if (move === "defend") pl.classList.add("bfx-guard");
    else if (move === "flee") pl.classList.add("bfx-flee");
    else pl.classList.add("bfx-windup");
  }
  setTimeout(function(){
    if (cut && cut.parentNode) cut.remove();
  }, 950);
}

/* ---------- 招式命中與結果動畫（拳印／眼睛／嘴巴／盾牌／逃跑畫面） ---------- */
function playBattleFx(moveOrCfg, outcome, opts){
  var cfg = (typeof moveOrCfg === "object" && moveOrCfg) ? moveOrCfg : { battleMove:String(moveOrCfg || "attack") };
  if (!isBattleScene(cfg) && !(opts && opts.force)) return;
  var stage = $("stage"), layer = $("fx-layer");
  if (!stage || !layer) return;
  var move = (typeof moveOrCfg === "string") ? moveOrCfg : classifyBattleMove(cfg);
  var meta = BATTLE_META[move] || BATTLE_META.attack;
  var ok = (outcome === "success" || outcome === "crit");
  var isCrit = (outcome === "crit");
  var reduced = typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var dur = reduced ? 320 : 1250;

  stage.classList.remove("battle-active", "bfx-shake", "bfx-flash");
  void stage.offsetWidth;

  var pl = $("actor-player"), fo = $("actor-foe");
  if (pl) pl.classList.remove("bfx-windup","bfx-lunge","bfx-guard","bfx-flee","bfx-recoil");
  if (fo) fo.classList.remove("bfx-foe-hit","bfx-foe-exposed","bfx-foe-soothed","bfx-foe-counter");
  if (pl) void pl.offsetWidth;

  var wrap = document.createElement("div");
  wrap.className = "bfx-stage-fx " + meta.cls + (ok ? " is-ok" : " is-miss") + (isCrit ? " is-crit" : "");

  var stampText = "";
  if (move === "attack"){
    wrap.innerHTML =
      '<div class="bfx-slash-trail"></div>' +
      '<div class="bfx-emblem bfx-emblem-foe">' + battleFistSvg() + "</div>";
    stampText = isCrit ? "CRITICAL SMASH!!" : (ok ? "SMASH!!" : "BLOCKED…");
    if (pl) pl.classList.add("bfx-lunge");
    stage.classList.add("bfx-shake", "bfx-flash");
    if (ok && fo) fo.classList.add("bfx-foe-hit");
    else if (!ok){
      if (fo) fo.classList.add("bfx-foe-counter");
      if (pl) setTimeout(function(){ if (pl) pl.classList.add("bfx-recoil"); }, 220);
    }
  } else if (move === "see"){
    wrap.innerHTML =
      '<div class="bfx-scan-beam"></div>' +
      '<div class="bfx-reticle"><i></i><i></i><i></i><i></i></div>' +
      '<div class="bfx-emblem bfx-emblem-center">' + battleEyeSvg() + "</div>";
    stampText = isCrit ? "TRUTH REVEALED!!" : (ok ? "INSIGHT!!" : "HAZY…");
    if (ok && fo) fo.classList.add("bfx-foe-exposed");
    else if (!ok && fo) fo.classList.add("bfx-foe-counter");
  } else if (move === "say"){
    wrap.innerHTML =
      '<div class="bfx-emblem bfx-emblem-player">' + battleMouthSvg() + "</div>" +
      '<div class="bfx-echo-halo"></div>';
    stampText = isCrit ? "RESONANCE!!" : (ok ? "REACHED!!" : "DROWNED…");
    if (ok && fo) fo.classList.add("bfx-foe-soothed");
    else if (!ok && fo) fo.classList.add("bfx-foe-counter");
  } else if (move === "defend"){
    wrap.innerHTML =
      '<div class="bfx-emblem bfx-emblem-guard">' + battleShieldSvg() + "</div>" +
      '<div class="bfx-parry-ring"></div>';
    stampText = isCrit ? "PERFECT GUARD!!" : (ok ? "GUARD!!" : "CRACKED…");
    if (pl) pl.classList.add("bfx-guard");
    if (fo) fo.classList.add("bfx-foe-counter");
    stage.classList.add("bfx-shake");
  } else {
    /* flee：全畫面動漫逃跑分鏡 */
    wrap.innerHTML =
      '<div class="bfx-escape-backdrop"></div>' +
      '<div class="bfx-emblem bfx-emblem-escape">' + battleEscapeSvg() + "</div>";
    stampText = ok ? "ESCAPE!!" : "TRAPPED…";
    if (pl) pl.classList.add("bfx-flee");
    if (fo) fo.classList.add("bfx-foe-counter");
  }

  /* 動漫感漫畫撞擊字標 */
  var stamp = document.createElement("div");
  stamp.className = "bfx-stamp " + meta.cls + (ok ? " is-ok" : " is-miss");
  stamp.innerHTML = '<span class="bfx-stamp-zh">' + meta.jp + '</span><span class="bfx-stamp-en">' + stampText + "</span>";
  wrap.appendChild(stamp);

  /* 動漫放射粒子（依招式配色） */
  var count = isCrit ? 12 : 8;
  for (var i = 0; i < count; i++){
    var sp = document.createElement("span");
    sp.className = "bfx-spark " + meta.cls;
    var ang = (Math.PI * 2 * i) / count;
    var dist = (isCrit ? 120 : 88) + (i % 3) * 18;
    sp.style.setProperty("--sx", Math.round(Math.cos(ang) * dist) + "px");
    sp.style.setProperty("--sy", Math.round(Math.sin(ang) * dist) + "px");
    sp.style.left = (move === "defend" ? "28%" : (move === "flee" ? "42%" : "68%"));
    sp.style.top = "46%";
    wrap.appendChild(sp);
  }

  layer.appendChild(wrap);
  renderBattleHud();
  setTimeout(function(){
    if (wrap && wrap.parentNode) wrap.remove();
    stage.classList.remove("bfx-shake", "bfx-flash", "battle-active");
    if (pl) pl.classList.remove("bfx-windup","bfx-lunge","bfx-guard","bfx-flee","bfx-recoil");
    if (fo) fo.classList.remove("bfx-foe-hit","bfx-foe-exposed","bfx-foe-soothed","bfx-foe-counter");
  }, dur);
}

/* ---------- 戰鬥快捷戰術動作：🛡️ 防守（舉盾格擋） ---------- */
function battleDefendButtonHtml(){
  if (!isBattleScene()) return "";
  var isG = S.phase === "guardian";
  var used = isG && (S._guardDefendCount || 0) >= 1;
  if (used) return "";
  return '<button type="button" class="choice-btn bfx-defend-btn" data-battle-defend="1" style="grid-column:1/-1">' +
    '<span>🛡️ 防守 · 舉盾格擋</span>' +
    '<span class="note">' + (isG
      ? "力判定（難度 11）· 撐住壓迫並獲得下一擊判定 +2 與心神 +6（本場守護者限用一次，不消耗交鋒次數）。"
      : "力判定（難度 11）· 舉盾硬擋下攻勢並看清破綻（成功：免傷＋下回判定 +2＋心神 +6）。") +
    "</span></button>";
}

function bindBattleDefendButton(area){
  if (!area) return;
  var btn = area.querySelector("[data-battle-defend]");
  if (!btn) return;
  btn.addEventListener("click", function(){
    if (S && !S.busy) doBattleDefend("舉起隨身物品擺出防禦架勢，硬擋下眼前的攻勢");
  });
}

function doBattleDefend(text, parse){
  if (!S || S.busy) return;
  var isG = S.phase === "guardian";
  var R = regionNow();
  var label = text || "擺出防禦架勢硬擋下眼前的攻勢";
  if (isG && (S._guardDefendCount || 0) >= 1){
    pushStory("sys", "你已經看清過這一波壓迫的節奏，再次死守也無法打開出口——改用打、看穿、說或逃吧。");
    renderAll();
    return;
  }
  if (isG){
    S._guardDefendCount = (S._guardDefendCount || 0) + 1;
    resolveAction({
      attr:"力", dc:11, noTurn:true, special:"defend",
      intent:"defend", battleMove:"defend",
      label:"防守格擋：" + label, input:label, parse:parse || null,
      evName:"地區之魘 · " + R.guardian, npcId:null, affix:null, skelId:"guardian",
      sEff:{ flag:"insight", mind:6, text:"你沉穩架起防禦，硬生生把「" + R.guardian + "」掀來的執念壓迫擋在身前！震盪散去時，你看清了它的破綻（下次判定 +2）。" },
      fEff:{ hp:-4, mind:-3, text:"衝擊比預想得更沉，你勉強護住要害退後半步，沒有被正面擊潰，仍穩住了站姿。" }
    });
    return;
  }
  var sk = S.current && S.current.skel;
  resolveAction({
    attr:"力", dc:11, intent:"defend", battleMove:"defend",
    label:"防守格擋：" + label, input:label, parse:parse || null,
    evName:(sk && sk.name) || "遭遇戰鬥", npcId:S.current ? S.current.npcId : null,
    affix:S.current ? S.current.affix : null, skelId:(sk && sk.id) || "ambush",
    sEff:{ flag:"insight", mind:6, text:"你穩穩護住正面，把撲上來的衝擊全數彈開！對方一擊落空後退進白霧，你趁機拉開距離並看清了前路破綻（下次判定 +2）。" },
    fEff:{ hp:-5, mind:-3, text:"你及時抬手格擋，擋掉大半力道，只受了點輕微擦傷便趁空隙脫身往前。" }
  });
}

export { isBattleScene, classifyBattleMove, renderBattleHud, playBattlePrelude, playBattleFx, battleDefendButtonHtml, bindBattleDefendButton, doBattleDefend };
