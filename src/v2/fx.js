/* 新版（v64.3）動畫式戰鬥：漫畫效果線＋大字擬聲。全部用 SVG 與 CSS 畫，不需要圖檔。
 * 打＝拳印、看穿＝眼睛、說＝嘴巴、逃＝逃跑畫面、防守＝盾牌；憶獸打中你＝爪痕。
 * 只負責「播一段動畫，播完呼叫 done」，不碰遊戲狀態。系統開啟「減少動態效果」時直接略過。 */

var V2FX = (function(){
  var INK = "#16100c";

  function reduced(){
    try { return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (e){ return false; }
  }

  /* ---------- 向量圖 ---------- */
  function fistSvg(){
    return '<svg class="fx-fist" viewBox="0 0 160 140" aria-hidden="true">' +
      '<g stroke="' + INK + '" stroke-width="6" stroke-linejoin="round" stroke-linecap="round">' +
      /* 手腕與袖口 */
      '<path d="M8 62 L46 56 L50 98 L10 104 Z" fill="#3d5a80"/>' +
      '<path d="M40 57 L50 56 L54 97 L44 99 Z" fill="#e8eef7"/>' +
      /* 拳頭本體 */
      '<path d="M50 50 C60 34 90 30 118 34 C140 37 150 50 150 70 C150 96 136 112 110 114 C86 116 62 110 52 100 Z" fill="#ffe2c4"/>' +
      /* 四個指節 */
      '<path d="M112 36 C126 36 134 44 132 54" fill="none"/>' +
      '<path d="M118 56 C132 56 142 62 140 74" fill="none"/>' +
      '<path d="M118 76 C132 77 140 84 136 95" fill="none"/>' +
      '<path d="M110 96 C122 99 126 106 120 112" fill="none"/>' +
      /* 拇指 */
      '<path d="M70 60 C84 54 104 58 108 70 C110 78 98 82 84 80 C74 79 68 72 70 60 Z" fill="#ffd2ab"/>' +
      '</g>' +
      '<path d="M66 44 C80 38 96 38 108 40" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none" opacity=".8"/>' +
      '</svg>';
  }
  function eyeSvg(){
    return '<svg class="fx-eye" viewBox="0 0 220 120" aria-hidden="true">' +
      '<defs><radialGradient id="fxIris" cx="50%" cy="42%" r="60%"><stop offset="0" stop-color="#ffe08a"/><stop offset=".45" stop-color="#e9a83a"/><stop offset="1" stop-color="#7a3d12"/></radialGradient></defs>' +
      '<g class="fx-eye-lid">' +
      '<path d="M10 64 C50 8 170 8 210 64 C170 112 50 112 10 64 Z" fill="#fff" stroke="' + INK + '" stroke-width="7"/>' +
      '<circle cx="110" cy="62" r="40" fill="url(#fxIris)" stroke="' + INK + '" stroke-width="5"/>' +
      '<circle cx="110" cy="64" r="17" fill="' + INK + '"/>' +
      '<ellipse cx="94" cy="46" rx="12" ry="9" fill="#fff"/><circle cx="126" cy="80" r="5" fill="#fff"/>' +
      '</g>' +
      /* 睫毛 */
      '<path d="M18 52 L2 36 M40 30 L30 10 M70 18 L66 0 M150 18 L156 0 M180 30 L192 10 M202 52 L218 36" stroke="' + INK + '" stroke-width="7" stroke-linecap="round"/>' +
      '</svg>';
  }
  function mouthSvg(){
    return '<svg class="fx-mouth" viewBox="0 0 180 140" aria-hidden="true">' +
      '<path d="M14 36 C60 24 120 24 166 36 C160 98 126 128 90 128 C54 128 20 98 14 36 Z" fill="#7a1d2a" stroke="' + INK + '" stroke-width="7" stroke-linejoin="round"/>' +
      '<path d="M22 40 C66 32 114 32 158 40 L154 54 C112 46 68 46 26 54 Z" fill="#fff" stroke="' + INK + '" stroke-width="4"/>' +
      '<path d="M50 104 C66 86 114 86 130 104 C118 120 62 120 50 104 Z" fill="#f07c8a" stroke="' + INK + '" stroke-width="4"/>' +
      '</svg>' +
      '<svg class="fx-voice" viewBox="0 0 120 120" aria-hidden="true"><path d="M10 30 L60 18 M10 60 L70 60 M10 90 L60 102" stroke="#fff" stroke-width="9" stroke-linecap="round"/><path d="M10 30 L60 18 M10 60 L70 60 M10 90 L60 102" stroke="' + INK + '" stroke-width="4" stroke-linecap="round"/></svg>';
  }
  function shieldSvg(){
    return '<svg class="fx-shield" viewBox="0 0 140 170" aria-hidden="true">' +
      '<defs><linearGradient id="fxSh" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8fc0ec"/><stop offset="1" stop-color="#2f5d8f"/></linearGradient></defs>' +
      '<path d="M70 8 L130 30 C130 96 108 140 70 162 C32 140 10 96 10 30 Z" fill="url(#fxSh)" stroke="' + INK + '" stroke-width="7" stroke-linejoin="round"/>' +
      '<path d="M70 26 L114 42 C112 92 96 124 70 142 C44 124 28 92 26 42 Z" fill="none" stroke="#e9d38a" stroke-width="6"/>' +
      '<path d="M70 52 L80 78 L106 80 L86 96 L92 122 L70 108 L48 122 L54 96 L34 80 L60 78 Z" fill="#f3cf86" stroke="' + INK + '" stroke-width="4" stroke-linejoin="round"/>' +
      '<path class="fx-shine" d="M30 34 L54 26 L40 120 L26 98 Z" fill="#fff" opacity=".55"/>' +
      '</svg>';
  }
  function runnerSvg(){
    return '<svg class="fx-runner" viewBox="0 0 160 160" aria-hidden="true">' +
      '<g stroke="' + INK + '" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" fill="none">' +
      '<circle cx="98" cy="30" r="18" fill="#ffe2c4"/>' +
      '<path d="M90 50 L72 98" stroke-width="16" stroke="#3d5a80"/>' +
      '<path d="M90 50 L72 98" stroke-width="6"/>' +
      '<path d="M86 60 L118 74 L136 62"/><path d="M84 62 L56 66 L40 50"/>' +
      '<path d="M72 98 L100 116 L96 148"/><path d="M72 98 L50 128 L20 124"/>' +
      '</g>' +
      '<path d="M108 22 C112 18 116 22 112 28" stroke="' + INK + '" stroke-width="4" fill="none"/>' +
      '<path d="M120 10 L128 2 M124 20 L136 16" stroke="#7fd3ff" stroke-width="5" stroke-linecap="round"/>' +
      '</svg>';
  }
  function clawSvg(){
    return '<svg class="fx-claw" viewBox="0 0 200 200" aria-hidden="true">' +
      ['M40 30 L150 170','M70 20 L180 150','M20 70 L120 190'].map(function(d){
        return '<path d="' + d + '" stroke="#fff" stroke-width="22" stroke-linecap="round"/><path d="' + d + '" stroke="#e0463a" stroke-width="12" stroke-linecap="round"/>';
      }).join("") + '</svg>';
  }
  function burstSvg(color){
    /* 尖刺爆圈 */
    var pts = [], n = 18, i;
    for (i = 0; i < n * 2; i++){
      var r = i % 2 ? 46 + (i * 7 % 13) : 96 - (i * 11 % 17), a = Math.PI * i / n;
      pts.push((100 + r * Math.cos(a)).toFixed(1) + "," + (100 + r * Math.sin(a)).toFixed(1));
    }
    return '<svg class="fx-burst" viewBox="0 0 200 200" aria-hidden="true"><polygon points="' + pts.join(" ") + '" fill="' + (color || "#fff6d6") + '" stroke="' + INK + '" stroke-width="6" stroke-linejoin="round"/></svg>';
  }
  function dustSvg(){
    return '<svg class="fx-dust" viewBox="0 0 120 60" aria-hidden="true"><g fill="#e8e2d6" stroke="' + INK + '" stroke-width="4"><circle cx="20" cy="40" r="16"/><circle cx="48" cy="34" r="20"/><circle cx="80" cy="42" r="14"/></g></svg>';
  }

  /* ---------- 舞台 ---------- */
  function layer(){
    var L = document.createElement("div");
    L.className = "fx-layer";
    L.setAttribute("aria-hidden", "true");
    document.body.appendChild(L);
    return L;
  }
  function centerOf(el){
    if (!el || !el.getBoundingClientRect) return { x:window.innerWidth / 2, y:window.innerHeight / 2 };
    var r = el.getBoundingClientRect();
    return { x:r.left + r.width / 2, y:r.top + r.height / 2 };
  }
  function word(text, tone){
    return '<div class="fx-word ' + (tone || "") + '"><span>' + text + '</span></div>';
  }

  /* kind：hit／see／talk／flee／guard／ring／item／claw；ok：成功與否；target：目標元素 */
  function play(kind, o, done){
    o = o || {};
    if (reduced() || typeof document === "undefined"){ if (done) done(); return; }
    var L = layer(), at = centerOf(o.target), html = "", ms = 950;
    var ok = !!o.ok, crit = !!o.crit;
    L.classList.add("k-" + kind, ok ? "ok" : "miss");
    L.style.setProperty("--fx-cx", at.x + "px");
    L.style.setProperty("--fx-cy", at.y + "px");
    if (crit) L.classList.add("crit");
    var focus = '<div class="fx-focus"></div>';
    if (kind === "hit"){
      html = focus + '<div class="fx-anchor" style="left:' + at.x + 'px;top:' + at.y + 'px">' +
        (ok ? burstSvg(crit ? "#ffe066" : "#fff6d6") : '<div class="fx-whiff"></div>') + fistSvg() +
        word(ok ? (crit ? "會心一擊！" : "砰！") : "揮空！", ok ? "red" : "gray") + '</div>';
    } else if (kind === "see"){
      html = focus + '<div class="fx-anchor" style="left:' + at.x + 'px;top:' + at.y + 'px"><div class="fx-scan"></div>' + eyeSvg() +
        word(ok ? "看穿！" : "看不透……", ok ? "gold" : "gray") + '</div>';
    } else if (kind === "talk"){
      html = focus + '<div class="fx-anchor" style="left:' + at.x + 'px;top:' + at.y + 'px">' + mouthSvg() +
        '<div class="fx-bubble">' + (o.line ? o.line : "聽我說！") + '</div>' +
        word(ok ? "說中了！" : "……沒用", ok ? "pink" : "gray") + '</div>';
    } else if (kind === "flee"){
      ms = 1050;
      html = '<div class="fx-speed"></div><div class="fx-runway">' + runnerSvg() + dustSvg() + '</div>' +
        word(ok ? "溜——！" : "被擋住了！", ok ? "blue" : "gray");
    } else if (kind === "guard"){
      html = focus + '<div class="fx-anchor" style="left:' + at.x + 'px;top:' + at.y + 'px">' + shieldSvg() + word("守！", "blue") + '</div>';
    } else if (kind === "ring"){
      html = focus + '<div class="fx-anchor" style="left:' + at.x + 'px;top:' + at.y + 'px"><div class="fx-rings"><i></i><i></i><i></i></div>' + word("鈴——", "gold") + '</div>';
    } else if (kind === "item"){
      ms = 700;
      html = '<div class="fx-anchor" style="left:' + at.x + 'px;top:' + at.y + 'px"><div class="fx-sparkle"></div>' + word(o.text || "使用！", "green") + '</div>';
    } else if (kind === "claw"){
      ms = 650;
      html = '<div class="fx-anchor" style="left:' + at.x + 'px;top:' + at.y + 'px">' + clawSvg() + word(o.text || "嗚！", o.mind ? "blue" : "red") + '</div>';
      L.classList.add("flash-" + (o.mind ? "blue" : "red"));
    }
    if (o.who) html += '<div class="fx-who" style="left:' + at.x + 'px;top:' + at.y + 'px"><span>' + o.who + '</span></div>';
    L.innerHTML = html;
    var finished = false;
    function end(){
      if (finished) return;
      finished = true;
      if (L.parentNode) L.parentNode.removeChild(L);
      if (done) done();
    }
    L.addEventListener("click", end);
    setTimeout(end, ms);
  }

  /* 依序播放多段 */
  function chain(list, done){
    var i = 0;
    (function next(){
      if (i >= list.length){ if (done) done(); return; }
      var s = list[i++];
      play(s.kind, s, next);
    })();
  }

  return { play:play, chain:chain, reduced:reduced };
})();

export { V2FX };
