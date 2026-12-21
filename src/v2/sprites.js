/* 新版（v64.3）戰鬥角色立繪：18 隻憶獸的動漫風 SVG（粗墨線、兩階賽璐璐陰影、大眼高光）。
 * 每隻都對應設計文件裡的造型；不需要圖檔，畫面縮放不糊。玩家立繪沿用 ART.char 的動漫肖像。 */

var V2Sprites = (function(){
  var INK = "#1a1022";
  var uid = 0;

  function aura(id, c1, c2){
    return '<radialGradient id="' + id + '" cx="50%" cy="55%" r="55%"><stop offset="0" stop-color="' + c1 + '" stop-opacity=".55"/><stop offset=".6" stop-color="' + c2 + '" stop-opacity=".18"/><stop offset="1" stop-color="' + c2 + '" stop-opacity="0"/></radialGradient>';
  }
  function grad(id, c1, c2, vertical){
    return '<linearGradient id="' + id + '" x1="0" y1="0" x2="' + (vertical ? 0 : 1) + '" y2="1"><stop offset="0" stop-color="' + c1 + '"/><stop offset="1" stop-color="' + c2 + '"/></linearGradient>';
  }
  /* 動漫大眼：眼白、漸層虹膜、瞳孔、兩點高光、粗上眼線 */
  function eye(p, cx, cy, r, iris, angry){
    var g = p + "ir" + Math.round(cx);
    return '<defs><radialGradient id="' + g + '" cx="50%" cy="35%" r="70%"><stop offset="0" stop-color="#fff6cf"/><stop offset=".35" stop-color="' + iris + '"/><stop offset="1" stop-color="' + INK + '"/></radialGradient></defs>' +
      '<ellipse cx="' + cx + '" cy="' + cy + '" rx="' + r + '" ry="' + (r * 1.22) + '" fill="#fff" stroke="' + INK + '" stroke-width="3.2"/>' +
      '<ellipse cx="' + cx + '" cy="' + (cy + r * .12) + '" rx="' + (r * .72) + '" ry="' + (r * .95) + '" fill="url(#' + g + ')"/>' +
      '<ellipse cx="' + cx + '" cy="' + (cy + r * .2) + '" rx="' + (r * .3) + '" ry="' + (r * .42) + '" fill="' + INK + '"/>' +
      '<ellipse cx="' + (cx - r * .3) + '" cy="' + (cy - r * .38) + '" rx="' + (r * .3) + '" ry="' + (r * .24) + '" fill="#fff"/>' +
      '<circle cx="' + (cx + r * .3) + '" cy="' + (cy + r * .45) + '" r="' + (r * .13) + '" fill="#fff"/>' +
      (angry ? '<path d="M' + (cx - r * 1.2) + ' ' + (cy - r * 1.55) + ' L' + (cx + r * 1.1) + ' ' + (cy - r * .95) + '" stroke="' + INK + '" stroke-width="5" stroke-linecap="round"/>'
             : '<path d="M' + (cx - r * 1.1) + ' ' + (cy - r * .85) + ' Q' + cx + ' ' + (cy - r * 1.75) + ' ' + (cx + r * 1.1) + ' ' + (cy - r * .85) + '" fill="none" stroke="' + INK + '" stroke-width="4.5" stroke-linecap="round"/>');
  }
  function shadow(){ return '<ellipse class="sp-shadow" cx="100" cy="208" rx="58" ry="9" fill="#000" opacity=".35"/>'; }
  function sparkles(c){
    return '<g class="sp-spark" fill="' + (c || "#fff6d6") + '"><path d="M28 40 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3z"/><path d="M170 60 l2 6 6 2 -6 2 -2 6 -2 -6 -6 -2 6 -2z"/><path d="M160 150 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z"/></g>';
  }
  function wrap(p, defs, body, cls){
    return '<svg class="v2-sprite ' + (cls || "") + '" viewBox="0 0 200 220" aria-hidden="true"><defs>' + defs + '</defs>' + shadow() + '<g class="sp-body">' + body + '</g></svg>';
  }

  var DRAW = {
    /* 霧影：一團帶著大眼睛的霧，尾巴捲起來 */
    mistling:function(p){
      return wrap(p, aura(p + "a", "#cfe3ff", "#6f8fb8") + grad(p + "b", "#eef4ff", "#9fb4cf", true),
        '<ellipse cx="100" cy="120" rx="86" ry="80" fill="url(#' + p + 'a)"/>' +
        '<path d="M48 150 C30 120 40 70 82 60 C110 40 158 58 160 104 C176 118 170 156 140 162 C150 182 120 196 104 178 C88 198 54 186 62 168 C40 170 36 158 48 150 Z" fill="url(#' + p + 'b)" stroke="' + INK + '" stroke-width="4.5" stroke-linejoin="round"/>' +
        '<path d="M60 156 C80 170 130 172 150 150 C140 168 92 176 60 156 Z" fill="#7d93b3" opacity=".55"/>' +
        eye(p, 82, 112, 13, "#5f8fd6") + eye(p, 124, 112, 13, "#5f8fd6") +
        '<path d="M96 140 Q104 134 112 140" fill="none" stroke="' + INK + '" stroke-width="3.5" stroke-linecap="round"/>' +
        '<ellipse cx="68" cy="132" rx="8" ry="4" fill="#f3a3b8" opacity=".7"/><ellipse cx="138" cy="132" rx="8" ry="4" fill="#f3a3b8" opacity=".7"/>' +
        sparkles("#e6f0ff"));
    },
    /* 低語：幽靈，嘴是一個漩渦，旁邊飄著字 */
    whisper:function(p){
      return wrap(p, aura(p + "a", "#d9c4ff", "#6b4fa8") + grad(p + "b", "#f4ecff", "#a993d6", true),
        '<ellipse cx="100" cy="115" rx="84" ry="84" fill="url(#' + p + 'a)"/>' +
        '<path d="M58 190 L58 96 C58 52 142 52 142 96 L142 190 L128 176 L114 192 L100 176 L86 192 L72 176 Z" fill="url(#' + p + 'b)" stroke="' + INK + '" stroke-width="4.5" stroke-linejoin="round"/>' +
        '<path d="M126 70 C140 84 142 120 140 186 L128 176 C132 130 132 96 118 74 Z" fill="#8a72bf" opacity=".5"/>' +
        eye(p, 84, 104, 11, "#9b6bff", true) + eye(p, 118, 104, 11, "#9b6bff", true) +
        '<path d="M100 150 m-12 0 a12 12 0 1 0 24 0 a8 8 0 1 0 -16 0 a4 4 0 1 0 8 0" fill="none" stroke="' + INK + '" stroke-width="3.5"/>' +
        '<g font-family="Noto Serif TC,serif" font-weight="900" fill="#fff" stroke="' + INK + '" stroke-width="1.2"><text x="12" y="70" font-size="20">……</text><text x="150" y="92" font-size="18">噓</text><text x="146" y="160" font-size="16">聽</text></g>');
    },
    /* 帳蛾：翅膀是一張張收據的燈蛾 */
    moth:function(p){
      var wing = function(side){
        var s = side < 0 ? "scale(-1,1) translate(-200,0)" : "";
        return '<g transform="' + s + '"><path d="M104 96 C130 50 186 44 190 70 C194 96 160 112 110 112 Z" fill="#fffaf0" stroke="' + INK + '" stroke-width="4" stroke-linejoin="round"/>' +
          '<path d="M108 116 C148 118 178 134 168 158 C156 180 124 150 106 122 Z" fill="#f2ead8" stroke="' + INK + '" stroke-width="4" stroke-linejoin="round"/>' +
          '<path d="M128 70 L174 66 M126 80 L178 78 M122 90 L170 92 M120 128 L150 136 M118 138 L144 152" stroke="#9a8f7a" stroke-width="2.5" stroke-linecap="round"/>' +
          '</g>' + (side > 0 ? '<text x="140" y="104" font-size="11" font-family="Noto Sans TC,sans-serif" fill="#b35a3a" font-weight="700">×2</text>' : "");
      };
      return wrap(p, aura(p + "a", "#ffe2a6", "#c98a2a"),
        '<ellipse cx="100" cy="112" rx="90" ry="80" fill="url(#' + p + 'a)"/>' + wing(1) + wing(-1) +
        '<ellipse cx="100" cy="118" rx="16" ry="38" fill="#8a6a4a" stroke="' + INK + '" stroke-width="4"/>' +
        '<path d="M90 100 Q100 106 110 100 M88 118 Q100 124 112 118 M90 136 Q100 142 110 136" stroke="#5a4030" stroke-width="3" fill="none"/>' +
        '<path d="M94 82 C84 60 70 56 64 60 M106 82 C116 60 130 56 136 60" stroke="' + INK + '" stroke-width="3.5" fill="none" stroke-linecap="round"/>' +
        eye(p, 92, 92, 6.5, "#ffb347", true) + eye(p, 108, 92, 6.5, "#ffb347", true) + sparkles("#ffe9b0"));
    },
    /* 拒門者：門框裡伸出的巨大蒼白手臂，手腕有燙疤、袖口有茶漬 */
    doorarm:function(p){
      return wrap(p, aura(p + "a", "#ffd79a", "#8a5a2a") + grad(p + "s", "#fbf1e6", "#cdb8a6") + grad(p + "d", "#6b4a32", "#3a2618", true),
        '<ellipse cx="100" cy="110" rx="92" ry="92" fill="url(#' + p + 'a)"/>' +
        '<rect x="26" y="18" width="148" height="190" rx="6" fill="url(#' + p + 'd)" stroke="' + INK + '" stroke-width="5"/>' +
        '<rect x="40" y="32" width="120" height="176" fill="#2a1b12" stroke="' + INK + '" stroke-width="3"/>' +
        '<circle cx="150" cy="122" r="5" fill="#e9c46a" stroke="' + INK + '" stroke-width="2"/>' +
        '<path d="M58 26 C70 20 130 20 142 26" stroke="#ffdca0" stroke-width="3" fill="none" opacity=".6"/>' +
        '<path d="M70 206 L80 120 C70 100 52 92 50 76 C48 62 62 58 70 66 L82 82 C80 60 84 44 94 44 C104 44 106 58 106 74 C110 56 120 50 128 56 C136 62 132 80 128 92 C140 82 152 88 148 102 C144 116 130 124 124 130 L118 206 Z" fill="url(#' + p + 's)" stroke="' + INK + '" stroke-width="5" stroke-linejoin="round"/>' +
        '<path d="M104 120 C112 140 114 176 112 206 L118 206 L124 130 C118 122 112 120 104 120 Z" fill="#b8a08c" opacity=".6"/>' +
        '<rect x="72" y="168" width="52" height="40" rx="4" fill="#3d5a80" stroke="' + INK + '" stroke-width="4.5"/>' +
        '<ellipse cx="98" cy="170" rx="24" ry="6" fill="none" stroke="#8b5a2b" stroke-width="4" opacity=".85"/>' +
        '<path d="M86 148 C92 142 104 142 108 150" stroke="#c0605a" stroke-width="4" fill="none" stroke-linecap="round"/>' +
        '<path d="M88 154 C94 150 102 150 106 156" stroke="#d98a80" stroke-width="2.5" fill="none" stroke-linecap="round"/>');
    },
    /* 鈴蟲：殼是一支發亮手機的甲蟲 */
    bellbug:function(p){
      return wrap(p, aura(p + "a", "#a6f3d8", "#2a8a6a") + grad(p + "b", "#3a4a5e", "#1a2230", true),
        '<ellipse cx="100" cy="120" rx="88" ry="78" fill="url(#' + p + 'a)"/>' +
        '<path d="M60 186 L44 202 M80 188 L72 206 M140 186 L156 202 M120 188 L128 206" stroke="' + INK + '" stroke-width="5" stroke-linecap="round"/>' +
        '<rect x="56" y="70" width="88" height="124" rx="22" fill="url(#' + p + 'b)" stroke="' + INK + '" stroke-width="5"/>' +
        '<rect x="66" y="84" width="68" height="84" rx="8" fill="#7ff0c8" stroke="' + INK + '" stroke-width="3"/>' +
        '<path d="M100 104 a14 14 0 0 1 14 14 L114 132 L86 132 L86 118 a14 14 0 0 1 14 -14 Z" fill="#fff" stroke="' + INK + '" stroke-width="3"/>' +
        '<circle cx="100" cy="138" r="4" fill="' + INK + '"/>' +
        '<path d="M70 66 C60 46 46 40 38 44 M130 66 C140 46 154 40 162 44" stroke="' + INK + '" stroke-width="4" fill="none" stroke-linecap="round"/>' +
        eye(p, 84, 62, 9, "#2ad1a0") + eye(p, 116, 62, 9, "#2ad1a0") +
        '<g class="sp-ring" stroke="#e9fff6" stroke-width="4" fill="none" stroke-linecap="round"><path d="M154 94 q10 20 0 40"/><path d="M166 84 q16 30 0 60"/><path d="M46 94 q-10 20 0 40"/><path d="M34 84 q-16 30 0 60"/></g>');
    },
    /* 徘徊者：看不見的人，只有虛線輪廓、腳印和樓梯 */
    pacer:function(p){
      return wrap(p, aura(p + "a", "#c7d2ff", "#4a5a9a"),
        '<ellipse cx="100" cy="110" rx="92" ry="92" fill="url(#' + p + 'a)"/>' +
        '<path d="M20 206 L20 180 L60 180 L60 154 L100 154 L100 128 L140 128 L140 102 L180 102 L180 206 Z" fill="#2d3550" stroke="' + INK + '" stroke-width="4" stroke-linejoin="round"/>' +
        '<path d="M20 180 L60 180 M60 154 L100 154 M100 128 L140 128 M140 102 L180 102" stroke="#8a96c8" stroke-width="3"/>' +
        '<g fill="none" stroke="#e8edff" stroke-width="4" stroke-dasharray="9 7" stroke-linecap="round"><circle cx="112" cy="40" r="17"/><path d="M112 58 C90 62 86 86 90 104 L96 128 M112 58 C134 62 138 84 134 104 L128 128 M94 70 L70 98 M130 70 L150 92"/></g>' +
        '<g fill="#e8edff" opacity=".85"><ellipse cx="40" cy="175" rx="6" ry="3"/><ellipse cx="84" cy="149" rx="6" ry="3"/><ellipse cx="122" cy="123" rx="6" ry="3"/><ellipse cx="162" cy="97" rx="6" ry="3"/></g>' +
        '<g font-family="Noto Sans TC,sans-serif" font-weight="900" fill="#fff" stroke="' + INK + '" stroke-width="1.2" font-size="15"><text x="24" y="150">咚</text><text x="150" y="70">咚</text></g>');
    },
    /* 虛諾：大頭、笑容固定的慶典吉祥物，背後拉鍊開著 */
    hollowdoll:function(p){
      return wrap(p, aura(p + "a", "#ffc2e0", "#b0487a") + grad(p + "b", "#ffd6e7", "#f08cb8", true),
        '<ellipse cx="100" cy="116" rx="90" ry="84" fill="url(#' + p + 'a)"/>' +
        '<path d="M62 150 C56 180 60 200 76 204 L124 204 C140 200 144 180 138 150 Z" fill="#7fc8f8" stroke="' + INK + '" stroke-width="4.5" stroke-linejoin="round"/>' +
        '<path d="M100 156 L100 204" stroke="' + INK + '" stroke-width="3" stroke-dasharray="4 4"/>' +
        '<path d="M56 160 C40 150 34 132 44 126 M144 160 C160 150 166 132 156 126" stroke="' + INK + '" stroke-width="12" stroke-linecap="round"/>' +
        '<path d="M56 160 C40 150 34 132 44 126 M144 160 C160 150 166 132 156 126" stroke="#ffd6e7" stroke-width="6" stroke-linecap="round"/>' +
        '<circle cx="100" cy="94" r="62" fill="url(#' + p + 'b)" stroke="' + INK + '" stroke-width="5"/>' +
        '<circle cx="52" cy="46" r="18" fill="#ffd6e7" stroke="' + INK + '" stroke-width="4.5"/><circle cx="148" cy="46" r="18" fill="#ffd6e7" stroke="' + INK + '" stroke-width="4.5"/>' +
        '<path d="M66 82 Q78 70 90 82 M110 82 Q122 70 134 82" fill="none" stroke="' + INK + '" stroke-width="5" stroke-linecap="round"/>' +
        '<path d="M70 104 Q100 140 130 104 Q100 120 70 104 Z" fill="#fff" stroke="' + INK + '" stroke-width="4" stroke-linejoin="round"/>' +
        '<ellipse cx="62" cy="104" rx="10" ry="6" fill="#ff7aa8" opacity=".6"/><ellipse cx="138" cy="104" rx="10" ry="6" fill="#ff7aa8" opacity=".6"/>' +
        '<path d="M150 120 L162 150 L152 148 L160 172" fill="none" stroke="#5a5a6a" stroke-width="4" stroke-linecap="round"/>');
    },
    /* 白面：戴空白面具的高挑少女，別著褪色的星星髮夾 */
    whiteface:function(p){
      return wrap(p, aura(p + "a", "#e6e6ff", "#6a6aa8") + grad(p + "h", "#4a3a5a", "#231a30", true) + grad(p + "c", "#f4f0ff", "#b8b0d8", true),
        '<ellipse cx="100" cy="110" rx="92" ry="94" fill="url(#' + p + 'a)"/>' +
        '<path d="M50 90 C42 140 44 186 56 206 L144 206 C156 186 158 140 150 90 Z" fill="url(#' + p + 'h)" stroke="' + INK + '" stroke-width="4.5" stroke-linejoin="round"/>' +
        '<path d="M70 120 C64 150 64 190 72 206 L128 206 C136 190 136 150 130 120 C118 132 82 132 70 120 Z" fill="url(#' + p + 'c)" stroke="' + INK + '" stroke-width="4" stroke-linejoin="round"/>' +
        '<path d="M88 130 L100 146 L112 130" fill="none" stroke="' + INK + '" stroke-width="3"/>' +
        '<path d="M52 72 C52 26 148 26 148 72 C150 100 140 116 130 120 L70 120 C60 116 50 100 52 72 Z" fill="url(#' + p + 'h)" stroke="' + INK + '" stroke-width="4.5"/>' +
        '<ellipse cx="100" cy="82" rx="30" ry="36" fill="#fbfbff" stroke="' + INK + '" stroke-width="4"/>' +
        '<path d="M80 74 Q88 70 94 76 M106 76 Q112 70 120 74" stroke="#d0d0e0" stroke-width="2.5" fill="none"/>' +
        '<path d="M60 50 C70 38 90 34 100 38 C88 46 76 62 70 80 C64 66 60 58 60 50 Z" fill="#3a2c48" stroke="' + INK + '" stroke-width="3"/>' +
        '<path d="M128 40 l4 9 10 1 -8 6 3 10 -9 -5 -9 5 3 -10 -8 -6 10 -1z" fill="#e8d9a0" stroke="' + INK + '" stroke-width="2.5" opacity=".85"/>');
    },
    /* 啞鶯：唱著缺一小節的歌的金色小鳥 */
    mutebird:function(p){
      return wrap(p, aura(p + "a", "#ffe58a", "#c99a1a") + grad(p + "b", "#ffe89a", "#e0a82a", true),
        '<ellipse cx="100" cy="116" rx="84" ry="80" fill="url(#' + p + 'a)"/>' +
        '<path d="M84 178 L80 200 M112 178 L116 200" stroke="' + INK + '" stroke-width="4.5" stroke-linecap="round"/>' +
        '<path d="M40 130 C30 120 34 96 52 96 C60 70 96 58 122 72 C150 84 158 118 146 146 C134 176 92 186 64 172 C48 166 42 150 40 130 Z" fill="url(#' + p + 'b)" stroke="' + INK + '" stroke-width="5" stroke-linejoin="round"/>' +
        '<path d="M70 120 C80 104 110 102 118 124 C108 142 80 144 70 120 Z" fill="#f6c65a" stroke="' + INK + '" stroke-width="3.5"/>' +
        '<path d="M140 94 L170 86 L146 106 Z" fill="#ff9f43" stroke="' + INK + '" stroke-width="4" stroke-linejoin="round"/>' +
        eye(p, 118, 90, 10, "#d98a1a") +
        '<g fill="#fff" stroke="' + INK + '" stroke-width="2.5"><path d="M160 40 L160 62 a6 5 0 1 1 -4 -4 L156 40 Z"/><path d="M180 64 L180 82 a6 5 0 1 1 -4 -4 L176 64 Z"/></g>' +
        '<path d="M168 30 L190 52" stroke="#e05a4a" stroke-width="4" stroke-linecap="round"/>' + sparkles("#fff3b0"));
    },
    /* 易調者：戴金冠、沒有臉的指揮 */
    tuner:function(p){
      return wrap(p, aura(p + "a", "#ffd27a", "#8a3a6a") + grad(p + "c", "#2a2440", "#12101e", true),
        '<ellipse cx="100" cy="110" rx="92" ry="94" fill="url(#' + p + 'a)"/>' +
        '<path d="M44 206 C46 150 60 110 100 104 C140 110 154 150 156 206 Z" fill="url(#' + p + 'c)" stroke="' + INK + '" stroke-width="5" stroke-linejoin="round"/>' +
        '<path d="M100 104 L84 150 L100 206 L116 150 Z" fill="#fff" stroke="' + INK + '" stroke-width="3"/>' +
        '<path d="M92 112 L100 122 L108 112" fill="#c0392b" stroke="' + INK + '" stroke-width="2.5"/>' +
        '<ellipse cx="100" cy="74" rx="30" ry="34" fill="#e9e3f4" stroke="' + INK + '" stroke-width="4.5"/>' +
        '<path d="M80 72 Q100 64 120 72" stroke="#c8c0d8" stroke-width="3" fill="none"/>' +
        '<path d="M70 42 L78 18 L90 34 L100 12 L110 34 L122 18 L130 42 Z" fill="#f5c542" stroke="' + INK + '" stroke-width="4" stroke-linejoin="round"/>' +
        '<circle cx="100" cy="30" r="4" fill="#e05a4a"/>' +
        '<path d="M150 140 C162 120 172 100 186 70" stroke="' + INK + '" stroke-width="7" stroke-linecap="round"/><path d="M150 140 C162 120 172 100 186 70" stroke="#fff" stroke-width="3" stroke-linecap="round"/>' +
        '<circle cx="146" cy="146" r="9" fill="#e9e3f4" stroke="' + INK + '" stroke-width="3.5"/>' + sparkles("#ffe7a0"));
    },
    /* 沉百合：從湖裡浮上來的枯萎百合 */
    lily:function(p){
      return wrap(p, aura(p + "a", "#d8f0e0", "#4a7a6a") + grad(p + "f", "#fbf6e8", "#d6c79a", true),
        '<ellipse cx="100" cy="120" rx="86" ry="84" fill="url(#' + p + 'a)"/>' +
        '<path d="M30 196 C60 186 140 186 170 196" stroke="#5a8aa8" stroke-width="5" fill="none" stroke-linecap="round"/>' +
        '<path d="M100 200 C96 170 104 150 100 120" stroke="#5a6a3a" stroke-width="7" fill="none" stroke-linecap="round"/>' +
        '<path d="M100 200 C80 204 60 198 50 206 M100 200 C120 206 140 198 152 206" stroke="#6a5a3a" stroke-width="4" fill="none"/>' +
        '<path d="M100 172 C80 160 64 166 58 176 C74 178 88 178 100 172 Z" fill="#7a8a4a" stroke="' + INK + '" stroke-width="3.5"/>' +
        '<path d="M100 120 C72 110 52 84 56 60 C72 70 88 86 100 104 C112 86 128 70 144 60 C148 84 128 110 100 120 Z" fill="url(#' + p + 'f)" stroke="' + INK + '" stroke-width="4.5" stroke-linejoin="round"/>' +
        '<path d="M100 104 C96 76 98 52 104 36 C114 56 110 84 100 104 Z" fill="#efe3bf" stroke="' + INK + '" stroke-width="4"/>' +
        '<path d="M64 74 C60 90 64 98 70 104 M138 74 C142 90 138 98 132 104" stroke="#b09a5a" stroke-width="3" fill="none"/>' +
        eye(p, 88, 96, 7, "#6a8a5a") + eye(p, 112, 96, 7, "#6a8a5a") +
        '<g fill="#9ad0f0" stroke="' + INK + '" stroke-width="2"><path d="M60 140 q5 8 0 12 q-5 -4 0 -12z"/><path d="M144 134 q5 8 0 12 q-5 -4 0 -12z"/></g>');
    },
    /* 秤衛：盔甲上掛著天秤的守衛（一端藥盒、一端婚戒） */
    scale:function(p){
      return wrap(p, aura(p + "a", "#c9d6e8", "#4a5a7a") + grad(p + "m", "#d6dde8", "#7a8aa0", true),
        '<ellipse cx="100" cy="110" rx="92" ry="94" fill="url(#' + p + 'a)"/>' +
        '<path d="M58 206 L64 150 L136 150 L142 206 Z" fill="#5a6a80" stroke="' + INK + '" stroke-width="4.5" stroke-linejoin="round"/>' +
        '<path d="M52 150 C50 110 66 92 100 90 C134 92 150 110 148 150 Z" fill="url(#' + p + 'm)" stroke="' + INK + '" stroke-width="5" stroke-linejoin="round"/>' +
        '<path d="M100 92 L100 150" stroke="' + INK + '" stroke-width="3"/>' +
        '<path d="M70 50 C70 24 130 24 130 50 L130 84 C130 92 70 92 70 84 Z" fill="url(#' + p + 'm)" stroke="' + INK + '" stroke-width="5"/>' +
        '<rect x="78" y="56" width="44" height="8" rx="3" fill="' + INK + '"/>' +
        '<g class="sp-glint"><circle cx="90" cy="60" r="3" fill="#7fd3ff"/><circle cx="110" cy="60" r="3" fill="#7fd3ff"/></g>' +
        '<path d="M100 22 L100 8" stroke="#c0392b" stroke-width="8" stroke-linecap="round"/>' +
        '<path d="M100 112 L100 128 M60 116 L140 116" stroke="#e9c46a" stroke-width="5" stroke-linecap="round"/>' +
        '<path d="M60 116 L48 140 L72 140 Z M140 116 L128 140 L152 140 Z" fill="none" stroke="#e9c46a" stroke-width="3"/>' +
        '<rect x="50" y="132" width="20" height="10" rx="2" fill="#fff" stroke="' + INK + '" stroke-width="2.5"/>' +
        '<circle cx="140" cy="134" r="6" fill="none" stroke="#f5c542" stroke-width="3.5"/>');
    },
    /* 催鈴：綁著心事紙條的銅鈴 */
    bell:function(p){
      return wrap(p, aura(p + "a", "#ffe0a0", "#a8742a") + grad(p + "b", "#f2c46a", "#a8742a"),
        '<ellipse cx="100" cy="118" rx="86" ry="80" fill="url(#' + p + 'a)"/>' +
        '<path d="M100 26 L100 44" stroke="' + INK + '" stroke-width="6" stroke-linecap="round"/><circle cx="100" cy="24" r="8" fill="#a8742a" stroke="' + INK + '" stroke-width="4"/>' +
        '<path d="M60 156 C60 90 70 50 100 46 C130 50 140 90 140 156 L156 172 L44 172 Z" fill="url(#' + p + 'b)" stroke="' + INK + '" stroke-width="5" stroke-linejoin="round"/>' +
        '<path d="M120 60 C132 80 136 120 138 160 L150 170 L130 170 C128 120 124 84 112 58 Z" fill="#8a5a1a" opacity=".45"/>' +
        '<path d="M72 70 C70 90 70 110 72 130" stroke="#fff3c4" stroke-width="5" stroke-linecap="round" fill="none"/>' +
        '<circle cx="100" cy="184" r="10" fill="#7a5a2a" stroke="' + INK + '" stroke-width="4"/>' +
        '<path d="M100 184 L92 206" stroke="#6a5a4a" stroke-width="2.5"/><rect x="80" y="196" width="18" height="12" fill="#fffaf0" stroke="' + INK + '" stroke-width="2" transform="rotate(-12 89 202)"/>' +
        eye(p, 86, 110, 9, "#d98a1a", true) + eye(p, 114, 110, 9, "#d98a1a", true) +
        '<path d="M90 140 Q100 132 110 140" fill="none" stroke="' + INK + '" stroke-width="3.5" stroke-linecap="round"/>' +
        '<g class="sp-ring" stroke="#fff3c4" stroke-width="4" fill="none" stroke-linecap="round"><path d="M164 100 q10 16 0 32"/><path d="M36 100 q-10 16 0 32"/></g>');
    },
    /* 緘默者：兜帽修士，嘴上封著一枚蠟封 */
    silent:function(p){
      return wrap(p, aura(p + "a", "#d6d0e8", "#5a4a7a") + grad(p + "r", "#8a8aa0", "#3a3a50", true),
        '<ellipse cx="100" cy="110" rx="92" ry="94" fill="url(#' + p + 'a)"/>' +
        '<path d="M40 206 C42 140 56 96 100 90 C144 96 158 140 160 206 Z" fill="url(#' + p + 'r)" stroke="' + INK + '" stroke-width="5" stroke-linejoin="round"/>' +
        '<path d="M100 110 L100 206" stroke="#2a2a3a" stroke-width="3"/>' +
        '<path d="M56 120 C40 100 44 40 100 26 C156 40 160 100 144 120 C130 106 70 106 56 120 Z" fill="url(#' + p + 'r)" stroke="' + INK + '" stroke-width="5" stroke-linejoin="round"/>' +
        '<path d="M70 112 C70 70 130 70 130 112 C120 124 80 124 70 112 Z" fill="#1a1626"/>' +
        '<ellipse cx="88" cy="94" rx="6" ry="4" fill="#cfd8ff"/><ellipse cx="112" cy="94" rx="6" ry="4" fill="#cfd8ff"/>' +
        '<circle cx="100" cy="112" r="13" fill="#c0392b" stroke="' + INK + '" stroke-width="3.5"/>' +
        '<path d="M94 108 L106 116 M106 108 L94 116" stroke="#7a1d1d" stroke-width="2.5"/>' +
        '<path d="M100 99 L97 106 L102 110 L99 118" stroke="#ffd6c4" stroke-width="2" fill="none"/>' +
        '<g fill="#e9c46a" stroke="' + INK + '" stroke-width="2.5"><circle cx="66" cy="160" r="6"/><circle cx="134" cy="160" r="6"/></g>');
    },
    /* 懸言：懸在半空的霧，不斷浮出半句話 */
    hang:function(p){
      return wrap(p, aura(p + "a", "#e0d8ff", "#7a5aa8") + grad(p + "b", "#f4f0ff", "#b6a6dc", true),
        '<ellipse cx="100" cy="104" rx="92" ry="92" fill="url(#' + p + 'a)"/>' +
        '<path d="M40 110 C26 80 50 50 80 56 C92 30 136 32 146 60 C176 62 182 102 158 116 C168 140 140 156 120 146 C108 164 72 162 66 142 C40 148 26 128 40 110 Z" fill="url(#' + p + 'b)" stroke="' + INK + '" stroke-width="4.5" stroke-linejoin="round"/>' +
        eye(p, 84, 96, 12, "#8a6ad6") + eye(p, 122, 96, 12, "#8a6ad6") +
        '<ellipse cx="103" cy="128" rx="9" ry="6" fill="' + INK + '"/>' +
        '<g font-family="Noto Serif TC,serif" font-weight="900" fill="#fff" stroke="' + INK + '" stroke-width="1.4"><text x="20" y="188" font-size="22">其實……</text><text x="120" y="190" font-size="20">我—</text><text x="140" y="38" font-size="18">那天</text></g>');
    },
    /* 遠影：永遠走在前面的背影 */
    farshadow:function(p){
      return wrap(p, aura(p + "a", "#ffe0b0", "#5a4a6a") + grad(p + "c", "#3a3a52", "#1a1a28", true),
        '<ellipse cx="100" cy="110" rx="92" ry="94" fill="url(#' + p + 'a)"/>' +
        '<path d="M20 206 L100 150 L180 206 Z" fill="#2a2a3a" opacity=".5"/>' +
        '<g class="sp-walk"><path d="M70 206 C72 160 74 120 100 100 C126 120 128 160 130 206 L112 206 L104 160 L96 160 L88 206 Z" fill="url(#' + p + 'c)" stroke="' + INK + '" stroke-width="5" stroke-linejoin="round"/>' +
        '<path d="M76 120 C64 140 62 158 66 170 M124 120 C136 140 138 158 134 170" stroke="' + INK + '" stroke-width="10" stroke-linecap="round"/>' +
        '<path d="M76 120 C64 140 62 158 66 170 M124 120 C136 140 138 158 134 170" stroke="#3a3a52" stroke-width="5" stroke-linecap="round"/>' +
        '<circle cx="100" cy="76" r="24" fill="#2a2030" stroke="' + INK + '" stroke-width="5"/>' +
        '<path d="M80 70 C82 50 118 50 120 70 C110 62 90 62 80 70 Z" fill="#4a3a50"/></g>' +
        '<path d="M100 40 C120 30 150 36 168 26" stroke="#ffe0b0" stroke-width="3" fill="none" opacity=".6"/>');
    },
    /* 殘刻：一扇不斷闔上的門形霧影，門縫裡透著光 */
    doorshade:function(p){
      return wrap(p, aura(p + "a", "#fff2c4", "#6a5a3a") + grad(p + "d", "#3a3046", "#1a1626", true) + grad(p + "l", "#fffbe6", "#ffd27a"),
        '<ellipse cx="100" cy="110" rx="92" ry="94" fill="url(#' + p + 'a)"/>' +
        '<path d="M40 206 L40 60 C40 24 160 24 160 60 L160 206 Z" fill="url(#' + p + 'd)" stroke="' + INK + '" stroke-width="5"/>' +
        '<path class="sp-crack" d="M96 40 L104 40 L106 206 L94 206 Z" fill="url(#' + p + 'l)"/>' +
        '<path d="M60 70 L88 70 L88 196 L60 196 Z M112 70 L140 70 L140 196 L112 196 Z" fill="none" stroke="#5a4a6a" stroke-width="3"/>' +
        eye(p, 74, 120, 9, "#ffb347", true) + eye(p, 126, 120, 9, "#ffb347", true) +
        '<g font-family="Noto Sans TC,sans-serif" font-weight="900" fill="#fff" stroke="' + INK + '" stroke-width="1.2" font-size="16"><text x="164" y="80">喀</text><text x="16" y="150">嚓</text></g>');
    },
    /* 喚影：在你身後、不斷呼喚你的影子 */
    caller:function(p){
      return wrap(p, aura(p + "a", "#cfe6ff", "#3a5a8a") + grad(p + "c", "#2a3a5a", "#101828", true),
        '<ellipse cx="100" cy="110" rx="92" ry="94" fill="url(#' + p + 'a)"/>' +
        '<path d="M56 206 C58 150 70 112 100 104 C130 112 142 150 144 206 Z" fill="url(#' + p + 'c)" stroke="' + INK + '" stroke-width="5" stroke-linejoin="round"/>' +
        '<path d="M124 120 C142 100 150 80 152 56" stroke="' + INK + '" stroke-width="11" stroke-linecap="round"/><path d="M124 120 C142 100 150 80 152 56" stroke="#2a3a5a" stroke-width="6" stroke-linecap="round"/>' +
        '<path d="M144 50 L148 36 M152 50 L156 34 M160 52 L166 40" stroke="' + INK + '" stroke-width="5" stroke-linecap="round"/>' +
        '<circle cx="100" cy="80" r="26" fill="#1c2a44" stroke="' + INK + '" stroke-width="5"/>' +
        '<ellipse cx="90" cy="78" rx="5" ry="7" fill="#bfe0ff"/><ellipse cx="110" cy="78" rx="5" ry="7" fill="#bfe0ff"/>' +
        '<ellipse cx="100" cy="94" rx="6" ry="5" fill="#0a0f1a"/>' +
        '<g class="sp-ring" stroke="#bfe0ff" stroke-width="4" fill="none" stroke-linecap="round"><path d="M128 84 q12 10 0 22"/><path d="M140 76 q20 18 0 38"/></g>');
    }
  };

  function foe(id){
    var f = DRAW[id] || DRAW.mistling;
    uid += 1;
    return f("sp" + id.replace(/[^a-z]/g, "") + uid);
  }
  function has(id){ return !!DRAW[id]; }
  function ids(){ return Object.keys(DRAW); }

  return { foe:foe, has:has, ids:ids };
})();

export { V2Sprites };
