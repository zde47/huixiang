/* 圖資：大家來找碴搜證畫布專用——全主線 43 事件＋6 地區遺物共 72 個水彩墨線隱藏物件圖層 + 外部 AI 實圖插槽。
 * 日後若以 AI 生成專屬搜證底圖或物件圖，只需寫入 HOTSPOT_IMG_SLOTS.scenes[key] / HOTSPOT_IMG_SLOTS.props[id]，
 * 系統會自動優先顯示該點陣圖，無需更動任何互動與座標邏輯。 */

var HOTSPOT_IMG_SLOTS = {
  scenes:{},
  props:{}
};

/* 72 個專屬透明底水彩墨線隱藏物件 SVG（色票與雨夜墨線一致，不含文字劇透，貼合畫布實體光影） */
var HOTSPOT_PROP_SVG = {
  /* === #0 六座地區遺憾遺物 === */
  relic_forest:
    '<svg viewBox="0 0 120 110" xmlns="http://www.w3.org/2000/svg">' +
    '<ellipse cx="62" cy="90" rx="44" ry="11" fill="rgba(5,9,14,.58)"/>' +
    '<path d="M22 76 C22 56,36 42,50 40 L63 40 C66 52,78 58,95 62 C104 64,107 72,104 80 L25 83 Z" fill="#8b96a3" stroke="#18212b" stroke-width="2.6" stroke-linejoin="round"/>' +
    '<path d="M24 78 L104 75 C106 81,102 86,94 87 L29 88 C23 87,22 82,24 78 Z" fill="#d8d4c8" stroke="#18212b" stroke-width="2.2"/>' +
    '<path d="M77 62 C88 61,99 65,103 74 L84 76 Z" fill="#e4dfd2" stroke="#18212b" stroke-width="1.8"/>' +
    '<path d="M51 42 L47 54 M57 46 L52 57 M64 51 L59 61" stroke="#e8e2d5" stroke-width="2.4" stroke-linecap="round"/>' +
    '<path d="M34 52 C40 46,47 45,50 48" stroke="#c8a66a" stroke-width="2" fill="none" opacity=".8"/>' +
    '</svg>',

  relic_ruins:
    '<svg viewBox="0 0 110 120" xmlns="http://www.w3.org/2000/svg">' +
    '<ellipse cx="56" cy="100" rx="38" ry="10" fill="rgba(5,9,14,.48)"/>' +
    '<path d="M24 22 L76 16 L88 92 L30 98 Z" fill="#d9cca8" stroke="#242b33" stroke-width="2.4" stroke-linejoin="round"/>' +
    '<path d="M76 16 L88 30 L74 32 Z" fill="#c1b28c" stroke="#242b33" stroke-width="1.8"/>' +
    '<path d="M34 38 L66 34 M36 49 L72 45 M38 60 L69 57 M40 72 L75 68 M42 82 L64 80" stroke="#465768" stroke-width="2.1" stroke-linecap="round" opacity=".78"/>' +
    '<path d="M55 52 L67 52 M61 46 L61 58" stroke="#9b433b" stroke-width="2.5" stroke-linecap="round" opacity=".85"/>' +
    '</svg>',

  relic_market:
    '<svg viewBox="0 0 110 120" xmlns="http://www.w3.org/2000/svg">' +
    '<ellipse cx="56" cy="102" rx="34" ry="9" fill="rgba(4,8,12,.55)"/>' +
    '<path d="M30 16 L80 20 L84 96 L74 92 L66 98 L58 92 L50 98 L42 92 L32 97 Z" fill="#d8d1be" stroke="#212830" stroke-width="2.3" stroke-linejoin="round"/>' +
    '<circle cx="66" cy="68" r="13" fill="rgba(166,118,62,.36)"/>' +
    '<path d="M40 34 L70 36 M40 46 L68 48 M40 58 L62 60 M40 72 L72 74" stroke="#36424e" stroke-width="2" stroke-linecap="round" opacity=".75"/>' +
    '</svg>',

  relic_lake:
    '<svg viewBox="0 0 130 90" xmlns="http://www.w3.org/2000/svg">' +
    '<ellipse cx="66" cy="74" rx="48" ry="9" fill="rgba(5,10,16,.52)"/>' +
    '<path d="M16 26 L108 20 C106 30,106 38,112 44 L112 66 L20 72 C24 62,24 52,16 46 Z" fill="#c7b28a" stroke="#1e2730" stroke-width="2.4" stroke-linejoin="round"/>' +
    '<path d="M34 32 L36 62 M86 28 L88 58" stroke="#6c593e" stroke-width="1.8" stroke-dasharray="4 4"/>' +
    '<path d="M44 41 L78 39 M45 51 L72 49" stroke="#2f3d4a" stroke-width="2.2" stroke-linecap="round"/>' +
    '<path d="M92 22 L108 20 L103 34 Z" fill="#a8936d" stroke="#1e2730" stroke-width="1.6"/>' +
    '</svg>',

  relic_mountain:
    '<svg viewBox="0 0 120 110" xmlns="http://www.w3.org/2000/svg">' +
    '<ellipse cx="60" cy="90" rx="42" ry="10" fill="rgba(4,7,11,.56)"/>' +
    '<circle cx="34" cy="48" r="15" fill="none" stroke="#8f6743" stroke-width="6"/>' +
    '<circle cx="34" cy="48" r="15" fill="none" stroke="#221914" stroke-width="1.8"/>' +
    '<path d="M48 48 L96 52 L96 62 L87 62 L87 57 L78 57 L78 64 L69 64 L69 55 L48 54 Z" fill="#9c734c" stroke="#221914" stroke-width="2.2" stroke-linejoin="round"/>' +
    '<path d="M36 60 C46 72,62 76,78 72 L73 84 C56 88,41 82,30 68 Z" fill="#d8cca9" stroke="#232a32" stroke-width="2"/>' +
    '<path d="M44 74 L68 78" stroke="#53493a" stroke-width="1.7" stroke-linecap="round"/>' +
    '</svg>',

  relic_city:
    '<svg viewBox="0 0 110 120" xmlns="http://www.w3.org/2000/svg">' +
    '<ellipse cx="56" cy="102" rx="40" ry="9" fill="rgba(6,10,16,.46)"/>' +
    '<rect x="20" y="16" width="72" height="84" rx="2" fill="#e2dccb" stroke="#1e252d" stroke-width="2.4"/>' +
    '<rect x="27" y="24" width="58" height="58" fill="#506578" stroke="#2b3844" stroke-width="1.6"/>' +
    '<path d="M27 64 Q44 50 56 60 T85 56 L85 82 L27 82 Z" fill="#2e3e4d"/>' +
    '<circle cx="44" cy="48" r="7" fill="#d3c2a4" opacity=".82"/>' +
    '<circle cx="65" cy="46" r="7" fill="#c7b597" opacity=".76"/>' +
    '<path d="M36 66 C36 58,52 58,52 66 M57 65 C57 57,73 57,73 65" fill="#24313d"/>' +
    '</svg>',

  /* === 11 個 AI 畫布事件專屬物件（貼合原畫實物透明融合） === */
  ferry_crate:
    '<svg viewBox="0 0 150 130" xmlns="http://www.w3.org/2000/svg">' +
    '<ellipse cx="75" cy="112" rx="58" ry="12" fill="rgba(4,8,12,.68)"/>' +
    '<path d="M22 48 L124 44 L132 104 L26 108 Z" fill="#4f3b2b" stroke="#16100b" stroke-width="2.6" stroke-linejoin="round"/>' +
    '<path d="M24 68 L127 65 M25 88 L130 85" stroke="#261b12" stroke-width="2.2"/>' +
    '<path d="M20 48 L36 32 L134 29 L124 44 Z" fill="#634b36" stroke="#16100b" stroke-width="2.4" stroke-linejoin="round"/>' +
    '<path d="M62 43 L112 36 L116 53 L66 59 Z" fill="#89929c" stroke="#1b222a" stroke-width="2.2"/>' +
    '<path d="M68 47 L107 42 M69 52 L98 48" stroke="#d5dde4" stroke-width="1.6" opacity=".82"/>' +
    '<rect x="70" y="59" width="12" height="10" rx="1.5" fill="#9a8356" stroke="#1a140d" stroke-width="1.8"/>' +
    '</svg>',

  /* 疊於 AI 原畫棧橋撐傘人影上：淡霧波紋與極薄重影輪廓，不遮擋原畫 */
  ferry_queue:
    '<svg viewBox="0 0 150 110" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M20 82 Q75 94 130 80" stroke="#9cd6df" stroke-width="1.8" fill="none" stroke-dasharray="6 5" opacity=".48"/>' +
    '<path d="M40 34 Q52 24 64 34 M88 30 Q100 20 112 30" stroke="#b6e2eb" stroke-width="1.8" fill="none" opacity=".52"/>' +
    '<circle cx="52" cy="54" r="14" fill="rgba(126,196,207,.10)" stroke="rgba(182,226,235,.32)" stroke-width="1.2"/>' +
    '<circle cx="100" cy="50" r="14" fill="rgba(126,196,207,.10)" stroke="rgba(182,226,235,.32)" stroke-width="1.2"/>' +
    '</svg>',

  /* 疊於 AI 地下道暖燈水泥牆上：無框透明粉筆與紅筆劃線 */
  runes_wall:
    '<svg viewBox="0 0 160 110" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M18 32 C46 26,74 36,104 29 C120 26,132 31,142 28" stroke="#efe9dc" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".78"/>' +
    '<path d="M16 54 C54 47,92 56,140 49" stroke="#f0c777" stroke-width="3.2" fill="none" stroke-linecap="round" opacity=".92"/>' +
    '<path d="M18 61 L138 57 M22 65 L132 62" stroke="#c8685c" stroke-width="2.1" stroke-linecap="round" opacity=".82"/>' +
    '<path d="M26 82 C58 76,86 86,126 78" stroke="#d5dde6" stroke-width="2" fill="none" stroke-linecap="round" opacity=".62"/>' +
    '</svg>',

  runes_corner:
    '<svg viewBox="0 0 110 100" xmlns="http://www.w3.org/2000/svg">' +
    '<ellipse cx="56" cy="78" rx="38" ry="11" fill="rgba(5,8,12,.52)"/>' +
    '<circle cx="40" cy="68" r="10" fill="#c79e54" stroke="#22190c" stroke-width="2"/>' +
    '<circle cx="58" cy="74" r="9" fill="#d9b468" stroke="#22190c" stroke-width="2"/>' +
    '<path d="M68 58 L92 50 L96 60 L72 68 Z" fill="#e5e2d8" stroke="#2a313a" stroke-width="2"/>' +
    '</svg>',

  /* 疊於 AI 公園木長椅真實椅背木條上：無木底框，直接刻痕融入 */
  altar_carving:
    '<svg viewBox="0 0 150 80" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M14 24 L56 22 L80 25 L128 20 M18 42 L68 40 L132 43 M28 58 L104 56" stroke="#f0d59c" stroke-width="2.3" fill="none" stroke-linecap="round" stroke-dasharray="9 4 5 3" opacity=".88"/>' +
    '<path d="M14 26 L56 24 L80 27 L128 22 M18 44 L68 42 L132 45" stroke="#23170d" stroke-width="1.3" fill="none" stroke-linecap="round" stroke-dasharray="9 4 5 3" opacity=".7"/>' +
    '</svg>',

  /* 疊於 AI 樓梯間真實捲縮流浪貓頸側：細小紅項圈與反光折紙角 */
  eyrie_collar:
    '<svg viewBox="0 0 100 90" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M24 44 C36 58,58 58,68 42" stroke="#a64a40" stroke-width="5.5" fill="none" stroke-linecap="round"/>' +
    '<circle cx="48" cy="57" r="6.5" fill="#e0b968" stroke="#22190c" stroke-width="1.8"/>' +
    '<path d="M56 46 L82 42 L78 62 L52 60 Z" fill="#ebe3ce" stroke="#232b34" stroke-width="2"/>' +
    '<path d="M60 51 L75 49 M59 56 L73 55" stroke="#4c5c6b" stroke-width="1.6"/>' +
    '</svg>',

  courier_card:
    '<svg viewBox="0 0 130 100" xmlns="http://www.w3.org/2000/svg">' +
    '<ellipse cx="66" cy="84" rx="48" ry="9" fill="rgba(4,8,13,.54)"/>' +
    '<rect x="16" y="20" width="98" height="62" rx="2" fill="#e5decb" stroke="#1e262e" stroke-width="2.4"/>' +
    '<path d="M68 28 L68 74 M26 38 L58 38 M26 48 L56 48 M26 58 L52 58" stroke="#455563" stroke-width="2" stroke-linecap="round"/>' +
    '<rect x="86" y="28" width="18" height="22" fill="#6f9bb0" stroke="#263642" stroke-width="1.5"/>' +
    '<circle cx="84" cy="48" r="10" fill="none" stroke="#4f83a0" stroke-width="1.6" stroke-dasharray="3 2"/>' +
    '</svg>',

  /* 疊於 AI 畫布林姐敞開帆布袋口上：僅紅繩護身符露出袋角 */
  merchant_corner:
    '<svg viewBox="0 0 110 120" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M38 34 C46 14,66 14,72 34" stroke="#c84c42" stroke-width="3.2" fill="none"/>' +
    '<path d="M34 36 L74 36 L79 88 L30 88 Z" fill="#a84940" stroke="#221210" stroke-width="2.4" stroke-linejoin="round"/>' +
    '<path d="M55 48 L55 76 M44 62 L66 62" stroke="#f0cd84" stroke-width="2.4" stroke-linecap="round"/>' +
    '</svg>',

  ambush_shadow:
    '<svg viewBox="0 0 140 140" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M36 96 C26 70,48 44,78 48 C108 52,114 82,92 100 C74 114,46 112,36 96 Z" fill="rgba(16,24,34,.32)" stroke="rgba(126,196,207,.55)" stroke-width="1.8" stroke-dasharray="6 5"/>' +
    '<ellipse cx="56" cy="76" rx="11" ry="6" transform="rotate(-24 56 76)" fill="#18232d" opacity=".78"/>' +
    '<ellipse cx="82" cy="64" rx="11" ry="6" transform="rotate(18 82 64)" fill="#18232d" opacity=".78"/>' +
    '<ellipse cx="76" cy="92" rx="11" ry="6" transform="rotate(155 76 92)" fill="#18232d" opacity=".72"/>' +
    '</svg>',

  ambush_crate:
    '<svg viewBox="0 0 110 100" xmlns="http://www.w3.org/2000/svg">' +
    '<circle cx="42" cy="58" r="11" fill="#d5ae62" stroke="#22190c" stroke-width="2"/>' +
    '<circle cx="62" cy="66" r="10" fill="#c39a50" stroke="#22190c" stroke-width="2"/>' +
    '<path d="M62 38 L86 34 L90 50 L66 54 Z" fill="#8fbcc6" stroke="#1e2a33" stroke-width="1.8" opacity=".88"/>' +
    '</svg>',

  traveler_pouch:
    '<svg viewBox="0 0 120 110" xmlns="http://www.w3.org/2000/svg">' +
    '<ellipse cx="60" cy="90" rx="42" ry="10" fill="rgba(5,9,14,.55)"/>' +
    '<rect x="24" y="34" width="72" height="52" rx="6" fill="#e4e0d5" stroke="#1e262f" stroke-width="2.4"/>' +
    '<path d="M26 46 L94 46" stroke="#9aa8b4" stroke-width="2"/>' +
    '<path d="M60 54 L60 76 M49 65 L71 65" stroke="#b94c42" stroke-width="4" stroke-linecap="round"/>' +
    '</svg>',

  traveler_receipt:
    '<svg viewBox="0 0 110 110" xmlns="http://www.w3.org/2000/svg">' +
    '<ellipse cx="56" cy="92" rx="36" ry="9" fill="rgba(4,8,13,.46)"/>' +
    '<path d="M22 24 L84 18 L90 84 L26 90 Z" fill="#dfd7c3" stroke="#212932" stroke-width="2.2"/>' +
    '<path d="M34 38 L74 34 M35 50 L68 47 M36 62 L76 58" stroke="#3c4e5e" stroke-width="2.1" stroke-linecap="round"/>' +
    '<circle cx="64" cy="70" r="9" fill="none" stroke="#b54b42" stroke-width="2.2"/>' +
    '</svg>',

  faction_tracks:
    '<svg viewBox="0 0 160 100" xmlns="http://www.w3.org/2000/svg">' +
    '<ellipse cx="34" cy="60" rx="13" ry="7" transform="rotate(-14 34 60)" fill="#202a33" opacity=".82"/>' +
    '<ellipse cx="68" cy="48" rx="13" ry="7" transform="rotate(-10 68 48)" fill="#202a33" opacity=".82"/>' +
    '<ellipse cx="102" cy="56" rx="13" ry="7" transform="rotate(14 102 56)" fill="#202a33" opacity=".82"/>' +
    '<ellipse cx="132" cy="42" rx="13" ry="7" transform="rotate(8 132 42)" fill="#202a33" opacity=".78"/>' +
    '<path d="M24 64 Q80 40 138 40" stroke="#e2b66d" stroke-width="1.6" fill="none" stroke-dasharray="5 5" opacity=".55"/>' +
    '</svg>',

  faction_tag:
    '<svg viewBox="0 0 110 110" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M26 20 L82 24 L76 86 L62 80 L50 88 L36 80 L22 86 Z" fill="#dfd5bc" stroke="#222830" stroke-width="2.2"/>' +
    '<path d="M36 38 L70 40 M35 50 L68 52 M34 62 L58 64" stroke="#42505d" stroke-width="2" stroke-linecap="round"/>' +
    '</svg>',

  echo_silhouette:
    '<svg viewBox="0 0 120 130" xmlns="http://www.w3.org/2000/svg">' +
    '<ellipse cx="60" cy="66" rx="46" ry="24" fill="rgba(126,196,207,.16)" stroke="rgba(182,226,235,.55)" stroke-width="1.8" stroke-dasharray="6 4"/>' +
    '<path d="M34 66 Q60 56 86 66 Q60 76 34 66 Z" fill="rgba(220,238,246,.14)"/>' +
    '</svg>',

  echo_note:
    '<svg viewBox="0 0 100 110" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M26 24 L78 20 L82 88 L28 92 Z" fill="#eae3ce" stroke="#202730" stroke-width="2.2"/>' +
    '<path d="M36 42 L70 39 M36 54 L66 52 M36 66 L62 64" stroke="#425261" stroke-width="2" stroke-linecap="round"/>' +
    '</svg>',

  hollow_radio:
    '<svg viewBox="0 0 130 120" xmlns="http://www.w3.org/2000/svg">' +
    '<ellipse cx="65" cy="100" rx="44" ry="10" fill="rgba(4,7,11,.65)"/>' +
    '<path d="M96 36 L112 10" stroke="#9fb0bd" stroke-width="2.4" stroke-linecap="round"/>' +
    '<rect x="20" y="36" width="88" height="58" rx="6" fill="#46545e" stroke="#161d24" stroke-width="2.6"/>' +
    '<rect x="28" y="45" width="44" height="40" rx="3" fill="#29343c" stroke="#182026" stroke-width="1.6"/>' +
    '<path d="M34 54 L66 54 M34 62 L66 62 M34 70 L66 70 M34 78 L66 78" stroke="#7c8f9c" stroke-width="1.8"/>' +
    '<rect x="78" y="47" width="22" height="14" rx="2" fill="#d9c08a" stroke="#1c2228" stroke-width="1.5"/>' +
    '<circle cx="89" cy="74" r="8" fill="#88959e" stroke="#1a2128" stroke-width="1.8"/>' +
    '</svg>',

  hollow_tin:
    '<svg viewBox="0 0 120 100" xmlns="http://www.w3.org/2000/svg">' +
    '<ellipse cx="60" cy="82" rx="44" ry="10" fill="rgba(5,9,13,.56)"/>' +
    '<path d="M18 46 L94 34 L104 64 L26 76 Z" fill="#6b7780" stroke="#1c2329" stroke-width="2.4" stroke-linejoin="round"/>' +
    '<path d="M22 50 L92 39" stroke="#c99361" stroke-width="3" opacity=".7"/>' +
    '<circle cx="38" cy="70" r="7" fill="#d5af64" stroke="#22190c" stroke-width="1.8"/>' +
    '</svg>',

  /* === 其餘 32 個事件專屬物件 === */
  lostpack_pocket:
    '<svg viewBox="0 0 140 150" xmlns="http://www.w3.org/2000/svg">' +
    '<ellipse cx="70" cy="132" rx="48" ry="12" fill="rgba(4,8,13,.6)"/>' +
    '<path d="M30 46 C30 28,110 28,110 46 L116 122 C116 130,24 130,24 122 Z" fill="#4b5a63" stroke="#161f26" stroke-width="2.6"/>' +
    '<path d="M34 66 L106 66 L108 114 L32 114 Z" fill="#3a474f" stroke="#161f26" stroke-width="2.2"/>' +
    '<path d="M38 66 L96 66" stroke="#c8a86b" stroke-width="2.8" stroke-dasharray="4 3"/>' +
    '<rect x="64" y="48" width="26" height="22" rx="5" fill="#e6e4dc" stroke="#222a32" stroke-width="2"/>' +
    '<path d="M77 53 L77 65 M71 59 L83 59" stroke="#b95149" stroke-width="2.4" stroke-linecap="round"/>' +
    '</svg>',

  crossroad_puddle:
    '<svg viewBox="0 0 160 100" xmlns="http://www.w3.org/2000/svg">' +
    '<ellipse cx="82" cy="56" rx="64" ry="26" fill="rgba(96,144,166,.34)" stroke="rgba(148,205,220,.55)" stroke-width="1.8"/>' +
    '<path d="M36 56 C56 48,96 48,124 58" stroke="#9cd6df" stroke-width="1.6" fill="none" opacity=".65"/>' +
    '<ellipse cx="52" cy="52" rx="11" ry="6" transform="rotate(-14 52 52)" fill="#202a33" opacity=".75"/>' +
    '<ellipse cx="96" cy="60" rx="11" ry="6" transform="rotate(8 96 60)" fill="#202a33" opacity=".72"/>' +
    '</svg>',

  crossroad_sign:
    '<svg viewBox="0 0 120 100" xmlns="http://www.w3.org/2000/svg">' +
    '<rect x="14" y="18" width="92" height="62" rx="5" fill="#2c4f6b" stroke="#14212d" stroke-width="2.8"/>' +
    '<rect x="20" y="24" width="80" height="50" rx="3" fill="none" stroke="#d9e4ec" stroke-width="1.8" opacity=".8"/>' +
    '<path d="M34 40 L54 40 M34 52 L58 52 M72 38 L86 38 L86 60 L72 60 Z" stroke="#edf4fa" stroke-width="3" fill="none" stroke-linecap="round"/>' +
    '<path d="M64 16 L108 16 L108 82 L54 82 C62 60,58 38,64 16 Z" fill="rgba(162,188,204,.35)"/>' +
    '</svg>',

  rift_light:
    '<svg viewBox="0 0 100 190" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M52 10 L68 58 L60 112 L72 178 L36 164 L44 102 L30 52 Z" fill="rgba(246,216,154,.26)"/>' +
    '<path d="M50 18 L60 62 L53 112 L61 170 L43 158 L48 106 L39 58 Z" fill="rgba(252,232,185,.78)" stroke="#f0c777" stroke-width="2"/>' +
    '<rect x="44" y="76" width="14" height="22" fill="#2a3a4a" opacity=".55"/>' +
    '<path d="M44 87 L58 87 M51 76 L51 98" stroke="#f8e3b0" stroke-width="1.5"/>' +
    '</svg>',

  trap_joint:
    '<svg viewBox="0 0 140 130" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M22 96 L112 34 L122 48 L32 110 Z" fill="#5e4b3a" stroke="#1a140f" stroke-width="2.4"/>' +
    '<path d="M26 36 L114 96 L104 110 L16 50 Z" fill="#4b3c2e" stroke="#1a140f" stroke-width="2.4"/>' +
    '<circle cx="68" cy="70" r="11" fill="#77848e" stroke="#1a2128" stroke-width="2.2"/>' +
    '<path d="M84 30 L108 30 L96 18 M108 30 L96 42" stroke="#eef4fa" stroke-width="2.8" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity=".88"/>' +
    '</svg>',

  disaster_cover:
    '<svg viewBox="0 0 120 110" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M24 72 L58 34 L94 72" stroke="#9cd6df" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity=".86"/>' +
    '<path d="M36 74 L82 74 M58 48 L58 68" stroke="#eef5fa" stroke-width="2.6" stroke-linecap="round" opacity=".8"/>' +
    '</svg>',

  disaster_tape:
    '<svg viewBox="0 0 110 110" xmlns="http://www.w3.org/2000/svg">' +
    '<ellipse cx="55" cy="88" rx="34" ry="9" fill="rgba(5,9,14,.55)"/>' +
    '<path d="M44 18 L66 18 L64 40 L46 40 Z M46 70 L64 70 L66 92 L44 92 Z" fill="#3a4550" stroke="#171e26" stroke-width="2"/>' +
    '<circle cx="55" cy="55" r="20" fill="#d8d2c3" stroke="#1a222b" stroke-width="2.6"/>' +
    '<path d="M55 43 L55 55 L64 60" stroke="#222b34" stroke-width="2.4" stroke-linecap="round" fill="none"/>' +
    '<path d="M44 42 L62 66" stroke="#788996" stroke-width="1.3" opacity=".75"/>' +
    '</svg>',

  campfire_note:
    '<svg viewBox="0 0 110 110" xmlns="http://www.w3.org/2000/svg">' +
    '<ellipse cx="55" cy="92" rx="32" ry="8" fill="rgba(4,8,12,.5)"/>' +
    '<path d="M24 30 L82 24 L86 84 L28 88 Z" fill="#efe0a2" stroke="#272d34" stroke-width="2.2"/>' +
    '<path d="M36 46 L72 43 M36 58 L70 55 M36 70 L60 68" stroke="#49535d" stroke-width="2" stroke-linecap="round"/>' +
    '</svg>',

  campfire_cup:
    '<svg viewBox="0 0 120 100" xmlns="http://www.w3.org/2000/svg">' +
    '<ellipse cx="60" cy="82" rx="40" ry="9" fill="rgba(4,8,12,.52)"/>' +
    '<rect x="22" y="34" width="48" height="38" rx="4" fill="#d9cab0" stroke="#1f252c" stroke-width="2.2"/>' +
    '<path d="M32 52 L60 52" stroke="#b95645" stroke-width="2.6" stroke-linecap="round"/>' +
    '<circle cx="84" cy="64" r="10" fill="#d7b064" stroke="#22190c" stroke-width="2"/>' +
    '<circle cx="96" cy="70" r="8" fill="#c79e54" stroke="#22190c" stroke-width="1.8"/>' +
    '</svg>',

  liar_dryprint:
    '<svg viewBox="0 0 140 100" xmlns="http://www.w3.org/2000/svg">' +
    '<ellipse cx="48" cy="54" rx="22" ry="11" transform="rotate(-12 48 54)" fill="rgba(226,216,196,.48)" stroke="#e2b66d" stroke-width="2" stroke-dasharray="5 3"/>' +
    '<ellipse cx="96" cy="58" rx="22" ry="11" transform="rotate(8 96 58)" fill="rgba(226,216,196,.48)" stroke="#e2b66d" stroke-width="2" stroke-dasharray="5 3"/>' +
    '</svg>',

  liar_puddle:
    '<svg viewBox="0 0 150 90" xmlns="http://www.w3.org/2000/svg">' +
    '<ellipse cx="75" cy="48" rx="58" ry="24" fill="rgba(102,158,176,.28)" stroke="rgba(156,214,223,.6)" stroke-width="1.8"/>' +
    '<path d="M52 46 C60 38,72 40,76 48 C68 54,56 54,52 46 Z" fill="#8d7850" stroke="#231c12" stroke-width="1.6"/>' +
    '</svg>',

  armory_note:
    '<svg viewBox="0 0 100 120" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M20 26 L78 20 L84 96 L24 100 Z" fill="#e6d690" stroke="#262c33" stroke-width="2.2"/>' +
    '<rect x="42" y="14" width="18" height="10" fill="rgba(216,228,236,.72)" stroke="#394652" stroke-width="1.2"/>' +
    '<path d="M32 44 L70 40 M33 56 L66 53" stroke="#3b4856" stroke-width="2.2" stroke-linecap="round"/>' +
    '<ellipse cx="54" cy="74" rx="18" ry="11" fill="none" stroke="#b6493f" stroke-width="2.4"/>' +
    '</svg>',

  armory_chart:
    '<svg viewBox="0 0 110 130" xmlns="http://www.w3.org/2000/svg">' +
    '<rect x="20" y="18" width="70" height="94" rx="3" fill="#5e7282" stroke="#1a242e" stroke-width="2.4"/>' +
    '<rect x="38" y="12" width="34" height="12" rx="2" fill="#9da9b3" stroke="#1a242e" stroke-width="1.8"/>' +
    '<rect x="28" y="30" width="54" height="72" fill="#e0dac9" stroke="#283440" stroke-width="1.6"/>' +
    '<path d="M36 46 L74 46 M36 58 L70 58 M36 70 L66 70" stroke="#42515f" stroke-width="2"/>' +
    '<circle cx="64" cy="84" r="9" fill="none" stroke="#b6493f" stroke-width="2.5"/>' +
    '</svg>',

  dice_scratch:
    '<svg viewBox="0 0 140 120" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M24 94 L116 26" stroke="#f0d598" stroke-width="3.4" stroke-linecap="round" opacity=".9"/>' +
    '<circle cx="48" cy="46" r="5" fill="#d7b064" stroke="#1b140d" stroke-width="1.8"/>' +
    '<circle cx="76" cy="40" r="5" fill="#d7b064" stroke="#1b140d" stroke-width="1.8"/>' +
    '<circle cx="92" cy="64" r="5.5" fill="#f0c777" stroke="#1b140d" stroke-width="1.8"/>' +
    '<path d="M92 64 L105 76" stroke="#f0c777" stroke-width="2.6" stroke-linecap="round"/>' +
    '<circle cx="64" cy="80" r="6.5" fill="#a9bcc9" stroke="#1c242c" stroke-width="1.8"/>' +
    '</svg>',

  bell_calendar:
    '<svg viewBox="0 0 120 130" xmlns="http://www.w3.org/2000/svg">' +
    '<ellipse cx="60" cy="112" rx="44" ry="9" fill="rgba(5,8,13,.55)"/>' +
    '<rect x="20" y="22" width="80" height="86" rx="3" fill="#e2dccd" stroke="#1d252e" stroke-width="2.4"/>' +
    '<rect x="20" y="22" width="80" height="20" rx="2" fill="#8f453d" stroke="#1d252e" stroke-width="2.2"/>' +
    '<path d="M34 56 L86 56 M34 72 L86 72 M34 88 L86 88 M52 44 L52 98 M70 44 L70 98" stroke="#536270" stroke-width="1.5" opacity=".65"/>' +
    '<circle cx="61" cy="80" r="10" fill="none" stroke="#c5453b" stroke-width="2.8"/>' +
    '</svg>',

  smith_blueprints:
    '<svg viewBox="0 0 130 110" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M16 24 L110 18 L114 88 L20 94 Z" fill="#cfdbe4" stroke="#1c2732" stroke-width="2.4"/>' +
    '<circle cx="52" cy="54" r="16" fill="none" stroke="#314b63" stroke-width="2.2"/>' +
    '<path d="M68 54 L98 52 M88 44 L98 52 L88 60 M36 78 L92 74" stroke="#314b63" stroke-width="2" fill="none"/>' +
    '</svg>',

  smith_coins:
    '<svg viewBox="0 0 110 100" xmlns="http://www.w3.org/2000/svg">' +
    '<circle cx="38" cy="64" r="10" fill="#d5ae62" stroke="#22190c" stroke-width="2"/>' +
    '<circle cx="56" cy="70" r="9" fill="#c39a50" stroke="#22190c" stroke-width="2"/>' +
    '<path d="M72 48 L92 54 L88 62 L68 56 Z" fill="#8b9aa6" stroke="#1b232a" stroke-width="1.8"/>' +
    '</svg>',

  bridge_bolts:
    '<svg viewBox="0 0 130 110" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M18 68 L112 46 L116 64 L22 86 Z" fill="#5e6a73" stroke="#192129" stroke-width="2.4"/>' +
    '<circle cx="44" cy="68" r="8" fill="#a86843" stroke="#231610" stroke-width="2"/>' +
    '<circle cx="76" cy="56" r="9" fill="#c27a4d" stroke="#231610" stroke-width="2"/>' +
    '<path d="M76 47 L76 32" stroke="#f0c777" stroke-width="2.2" stroke-dasharray="3 3"/>' +
    '</svg>',

  bridge_ribbon:
    '<svg viewBox="0 0 110 130" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M36 22 C44 48,74 52,82 78 C68 82,50 96,42 114" stroke="#e2b66d" stroke-width="8" fill="none" stroke-linecap="round"/>' +
    '<path d="M36 22 C44 48,74 52,82 78 C68 82,50 96,42 114" stroke="#221b12" stroke-width="2" fill="none"/>' +
    '</svg>',

  pilgrims_torch:
    '<svg viewBox="0 0 130 90" xmlns="http://www.w3.org/2000/svg">' +
    '<ellipse cx="65" cy="72" rx="46" ry="9" fill="rgba(4,8,13,.52)"/>' +
    '<path d="M22 44 L82 38 L86 58 L26 64 Z" fill="#465460" stroke="#161e26" stroke-width="2.4"/>' +
    '<path d="M82 34 L106 28 L110 64 L86 60 Z" fill="#6d7c88" stroke="#161e26" stroke-width="2.2"/>' +
    '<ellipse cx="108" cy="46" rx="5" ry="14" fill="#e9d292" opacity=".75"/>' +
    '</svg>',

  pilgrims_map:
    '<svg viewBox="0 0 120 110" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M18 26 L56 20 L84 28 L104 22 L100 84 L74 90 L48 82 L14 88 Z" fill="#dcd4c0" stroke="#202830" stroke-width="2.2"/>' +
    '<path d="M30 56 Q56 42 86 62" stroke="#456c82" stroke-width="2.2" fill="none" stroke-dasharray="5 3"/>' +
    '<path d="M52 44 Q62 32 72 44 M62 44 L62 56" stroke="#b64d42" stroke-width="2.2" fill="none"/>' +
    '</svg>',

  hermit_ledger:
    '<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">' +
    '<rect x="20" y="18" width="80" height="84" rx="2" fill="#ddd4bc" stroke="#222a32" stroke-width="2.2"/>' +
    '<rect x="28" y="26" width="64" height="12" fill="#3a4956"/>' +
    '<path d="M28 48 L88 48 M28 58 L84 58 M28 68 L76 68 M28 78 L88 78" stroke="#4e5d6b" stroke-width="2"/>' +
    '<path d="M32 72 L78 72" stroke="#c54c42" stroke-width="2.8" opacity=".82"/>' +
    '</svg>',

  hermit_box:
    '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">' +
    '<ellipse cx="50" cy="78" rx="34" ry="9" fill="rgba(4,8,12,.52)"/>' +
    '<circle cx="38" cy="64" r="10" fill="#d5ae62" stroke="#22190c" stroke-width="2"/>' +
    '<circle cx="58" cy="70" r="9" fill="#e2be72" stroke="#22190c" stroke-width="2"/>' +
    '</svg>',

  bandits_escape:
    '<svg viewBox="0 0 110 150" xmlns="http://www.w3.org/2000/svg">' +
    '<rect x="28" y="14" width="54" height="122" fill="rgba(126,196,207,.16)" stroke="rgba(166,220,232,.7)" stroke-width="2" stroke-dasharray="6 4"/>' +
    '<path d="M46 74 L68 74 L58 62 M68 74 L58 86" stroke="#d9f0f5" stroke-width="2.8" fill="none" stroke-linecap="round"/>' +
    '</svg>',

  bandits_bag:
    '<svg viewBox="0 0 130 110" xmlns="http://www.w3.org/2000/svg">' +
    '<ellipse cx="64" cy="90" rx="46" ry="10" fill="rgba(4,8,13,.56)"/>' +
    '<path d="M24 58 L64 46 L72 78 L30 84 Z" fill="#6b8294" stroke="#18222b" stroke-width="2.2"/>' +
    '<path d="M74 54 L106 48 L112 78 L78 84 Z" fill="#c9a870" stroke="#221b10" stroke-width="2.2"/>' +
    '<path d="M84 54 L94 64" stroke="#3c2d1b" stroke-width="2"/>' +
    '</svg>',

  wolves_gap:
    '<svg viewBox="0 0 140 140" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M26 74 C44 44,94 40,116 68" stroke="#9cd6df" stroke-width="2.6" fill="none" stroke-linecap="round" opacity=".75"/>' +
    '<path d="M34 90 C56 68,90 66,110 88" stroke="#d5eef4" stroke-width="2" fill="none" stroke-linecap="round" opacity=".68"/>' +
    '<circle cx="72" cy="70" r="24" fill="rgba(126,196,207,.12)" stroke="rgba(176,224,234,.45)" stroke-width="1.6" stroke-dasharray="5 4"/>' +
    '</svg>',

  wolves_speaker:
    '<svg viewBox="0 0 120 100" xmlns="http://www.w3.org/2000/svg">' +
    '<ellipse cx="60" cy="82" rx="42" ry="9" fill="rgba(4,8,12,.56)"/>' +
    '<rect x="20" y="30" width="80" height="48" rx="4" fill="#3a4550" stroke="#151c24" stroke-width="2.4"/>' +
    '<circle cx="44" cy="54" r="9" fill="#d9d2c0" stroke="#1c232b" stroke-width="1.8"/>' +
    '<circle cx="76" cy="54" r="9" fill="#d9d2c0" stroke="#1c232b" stroke-width="1.8"/>' +
    '<path d="M40 78 C54 92,84 86,102 74" stroke="#2b1e1b" stroke-width="2" fill="none"/>' +
    '</svg>',

  revenant_slip:
    '<svg viewBox="0 0 110 110" xmlns="http://www.w3.org/2000/svg">' +
    '<ellipse cx="56" cy="92" rx="34" ry="8" fill="rgba(4,8,12,.48)"/>' +
    '<path d="M24 22 L84 26 L78 86 L20 82 Z" fill="#e6dec8" stroke="#202830" stroke-width="2.2"/>' +
    '<path d="M34 40 L72 42 M33 52 L70 54 M32 64 L64 66" stroke="#3c4c5b" stroke-width="2.1" stroke-linecap="round"/>' +
    '</svg>',

  revenant_lock:
    '<svg viewBox="0 0 100 120" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M32 54 L32 34 C32 18,64 16,68 32" stroke="#8a7254" stroke-width="6.5" fill="none" stroke-linecap="round"/>' +
    '<rect x="24" y="52" width="52" height="44" rx="5" fill="#6f5a44" stroke="#1c150f" stroke-width="2.4"/>' +
    '<circle cx="50" cy="70" r="5" fill="#1c150f"/>' +
    '<path d="M50 74 L50 84" stroke="#1c150f" stroke-width="3.5" stroke-linecap="round"/>' +
    '</svg>',

  bard_sheet:
    '<svg viewBox="0 0 130 120" xmlns="http://www.w3.org/2000/svg">' +
    '<ellipse cx="64" cy="100" rx="44" ry="9" fill="rgba(4,8,13,.5)"/>' +
    '<path d="M20 22 L104 16 L110 90 L26 96 Z" fill="#e6dfc9" stroke="#1f2730" stroke-width="2.3"/>' +
    '<path d="M32 38 L94 34 M32 48 L94 44 M32 58 L94 54 M32 72 L78 69" stroke="#4b5a69" stroke-width="1.6"/>' +
    '<circle cx="48" cy="48" r="4.5" fill="#232c35"/><path d="M52 48 L52 32" stroke="#232c35" stroke-width="2"/>' +
    '<circle cx="72" cy="56" r="4.5" fill="#232c35"/><path d="M76 56 L76 40" stroke="#232c35" stroke-width="2"/>' +
    '</svg>',

  bard_pick:
    '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">' +
    '<ellipse cx="50" cy="80" rx="26" ry="7" fill="rgba(4,8,12,.48)"/>' +
    '<path d="M28 32 C38 20,62 20,72 32 C76 52,58 76,50 80 C42 76,24 52,28 32 Z" fill="#d8a95d" stroke="#22190c" stroke-width="2.4"/>' +
    '</svg>',

  hunter_print:
    '<svg viewBox="0 0 150 100" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M28 52 C42 32,84 30,116 44 C126 52,122 68,108 72 C76 76,42 74,28 52 Z" fill="#242e36" stroke="#7ec4cf" stroke-width="1.8" opacity=".82"/>' +
    '<path d="M46 42 L48 66 M66 40 L68 68 M86 42 L88 68 M104 46 L104 66" stroke="#4a5d6c" stroke-width="3"/>' +
    '</svg>',

  hunter_battery:
    '<svg viewBox="0 0 110 100" xmlns="http://www.w3.org/2000/svg">' +
    '<ellipse cx="56" cy="80" rx="34" ry="8" fill="rgba(4,8,12,.5)"/>' +
    '<rect x="26" y="42" width="44" height="22" rx="3" fill="#4f6d82" stroke="#18232c" stroke-width="2.2"/>' +
    '<rect x="70" y="47" width="6" height="12" fill="#d9b264" stroke="#18232c" stroke-width="1.6"/>' +
    '<rect x="26" y="42" width="14" height="22" fill="#d4a653" stroke="#18232c" stroke-width="1.8"/>' +
    '</svg>',

  thief_lace:
    '<svg viewBox="0 0 140 90" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M18 60 C46 42,68 74,98 44 C112 32,122 44,128 52" stroke="#e4dfd0" stroke-width="3.2" fill="none" stroke-linecap="round"/>' +
    '<path d="M22 66 C50 50,74 78,104 52" stroke="#9eb2c0" stroke-width="1.6" fill="none" stroke-dasharray="4 4" opacity=".75"/>' +
    '</svg>',

  thief_tag:
    '<svg viewBox="0 0 120 110" xmlns="http://www.w3.org/2000/svg">' +
    '<ellipse cx="60" cy="90" rx="38" ry="8" fill="rgba(4,8,12,.5)"/>' +
    '<rect x="22" y="28" width="76" height="54" rx="5" fill="#d8dfe6" stroke="#1f2832" stroke-width="2.4"/>' +
    '<rect x="30" y="36" width="24" height="28" fill="#6b8499"/>' +
    '<path d="M62 44 L88 44 M62 56 L84 56 M62 68 L80 68" stroke="#3c4f60" stroke-width="2.2"/>' +
    '</svg>',

  mason_fulcrum:
    '<svg viewBox="0 0 140 120" xmlns="http://www.w3.org/2000/svg">' +
    '<ellipse cx="70" cy="98" rx="50" ry="11" fill="rgba(4,8,12,.58)"/>' +
    '<rect x="26" y="64" width="46" height="24" rx="2" fill="#8f4f42" stroke="#221310" stroke-width="2.2"/>' +
    '<path d="M22 86 L118 32 L124 44 L28 96 Z" fill="#8594a0" stroke="#182129" stroke-width="2.4"/>' +
    '</svg>',

  mason_toolbox:
    '<svg viewBox="0 0 130 110" xmlns="http://www.w3.org/2000/svg">' +
    '<ellipse cx="64" cy="92" rx="44" ry="9" fill="rgba(4,8,12,.6)"/>' +
    '<rect x="22" y="42" width="84" height="44" rx="3" fill="#9c423b" stroke="#22100e" stroke-width="2.4"/>' +
    '<path d="M46 42 L46 30 L82 30 L82 42" stroke="#cfd8e0" stroke-width="3.2" fill="none"/>' +
    '<rect x="52" y="56" width="24" height="14" fill="#e5dec8" stroke="#22100e" stroke-width="1.6"/>' +
    '</svg>',

  grateful_note:
    '<svg viewBox="0 0 120 110" xmlns="http://www.w3.org/2000/svg">' +
    '<ellipse cx="60" cy="90" rx="38" ry="8" fill="rgba(4,8,12,.48)"/>' +
    '<path d="M24 24 L90 20 L94 84 L28 88 Z" fill="#e4d6b5" stroke="#232930" stroke-width="2.2"/>' +
    '<path d="M38 48 L76 46 L68 38 M76 46 L68 54 M38 66 L74 64" stroke="#425566" stroke-width="2.4" fill="none" stroke-linecap="round"/>' +
    '</svg>',

  revenge_alley:
    '<svg viewBox="0 0 110 150" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M28 18 L82 18 L76 134 L24 134 Z" fill="rgba(126,196,207,.16)" stroke="rgba(170,224,236,.68)" stroke-width="2" stroke-dasharray="6 4"/>' +
    '<path d="M42 74 L68 74 L58 62 M68 74 L58 86" stroke="#dff4f8" stroke-width="2.8" fill="none" stroke-linecap="round"/>' +
    '</svg>',

  gang_vest:
    '<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M26 22 L88 18 L94 94 L30 98 Z" fill="#e2dac5" stroke="#1f2730" stroke-width="2.3"/>' +
    '<path d="M38 38 L80 36 M38 50 L78 48 M38 62 L76 60 M38 74 L70 72" stroke="#3c4c5c" stroke-width="2"/>' +
    '<path d="M36 50 L78 48" stroke="#b94c42" stroke-width="2.4"/>' +
    '</svg>',

  liar2_map:
    '<svg viewBox="0 0 140 120" xmlns="http://www.w3.org/2000/svg">' +
    '<ellipse cx="70" cy="100" rx="50" ry="10" fill="rgba(4,8,13,.5)"/>' +
    '<path d="M18 26 L68 20 L122 28 L118 90 L66 96 L16 88 Z" fill="#dfd7c2" stroke="#202830" stroke-width="2.4"/>' +
    '<path d="M74 36 C92 42,102 64,90 78" stroke="#4d86a8" stroke-width="5" fill="none" stroke-linecap="round" opacity=".82"/>' +
    '<path d="M84 48 L100 64 M100 48 L84 64" stroke="#c54b42" stroke-width="2.6" stroke-linecap="round"/>' +
    '</svg>',

  liar3_iou:
    '<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M22 20 L92 18 L96 96 L24 98 Z" fill="#e4dcc8" stroke="#202830" stroke-width="2.4"/>' +
    '<path d="M34 38 L82 36 M34 52 L80 50 M34 66 L68 64" stroke="#3c4a58" stroke-width="2.1"/>' +
    '<circle cx="74" cy="78" r="12" fill="rgba(78,134,186,.22)" stroke="#4e86ba" stroke-width="2.4"/>' +
    '</svg>',

  faction2_notes:
    '<svg viewBox="0 0 150 110" xmlns="http://www.w3.org/2000/svg">' +
    '<rect x="14" y="20" width="56" height="70" rx="2" fill="#e5dec8" stroke="#1e2630" stroke-width="2.2"/>' +
    '<rect x="80" y="20" width="56" height="70" rx="2" fill="#e5dec8" stroke="#1e2630" stroke-width="2.2"/>' +
    '<path d="M24 38 L60 38 M24 52 L58 52 M90 38 L126 38 M90 52 L124 52" stroke="#3d4d5c" stroke-width="2"/>' +
    '<circle cx="48" cy="68" r="8" fill="none" stroke="#c44a42" stroke-width="2.4"/>' +
    '<circle cx="114" cy="68" r="8" fill="none" stroke="#c44a42" stroke-width="2.4"/>' +
    '</svg>',

  faction3_pad:
    '<svg viewBox="0 0 130 120" xmlns="http://www.w3.org/2000/svg">' +
    '<rect x="24" y="20" width="80" height="84" rx="3" fill="#e4dcc6" stroke="#1e262f" stroke-width="2.4"/>' +
    '<path d="M24 32 L104 32" stroke="#9b4c42" stroke-width="3"/>' +
    '<path d="M24 34 L38 28 L52 36 L68 29 L86 35 L104 30" stroke="#1e262f" stroke-width="1.6" fill="none"/>' +
    '<path d="M36 52 L90 52 M36 66 L86 66 M36 80 L76 80" stroke="#536372" stroke-width="2" opacity=".68"/>' +
    '</svg>',

  faction3_stash:
    '<svg viewBox="0 0 110 110" xmlns="http://www.w3.org/2000/svg">' +
    '<ellipse cx="55" cy="92" rx="36" ry="9" fill="rgba(4,8,12,.56)"/>' +
    '<rect x="26" y="34" width="58" height="54" rx="6" fill="#5e7282" stroke="#1a242c" stroke-width="2.4"/>' +
    '<ellipse cx="55" cy="34" rx="29" ry="9" fill="#8296a6" stroke="#1a242c" stroke-width="2.2"/>' +
    '<circle cx="52" cy="34" r="7" fill="#d9b264" stroke="#22190c" stroke-width="1.6"/>' +
    '</svg>',

  echo2_gap:
    '<svg viewBox="0 0 140 130" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M24 88 L116 88" stroke="#eef6fa" stroke-width="3" stroke-dasharray="8 5" opacity=".82"/>' +
    '<ellipse cx="70" cy="64" rx="42" ry="26" fill="rgba(232,244,250,.18)" stroke="rgba(218,236,246,.55)" stroke-width="1.8"/>' +
    '</svg>',

  amends_shoe:
    '<svg viewBox="0 0 130 100" xmlns="http://www.w3.org/2000/svg">' +
    '<ellipse cx="48" cy="58" rx="20" ry="9" transform="rotate(-14 48 58)" fill="#242e36" opacity=".76"/>' +
    '<path d="M68 42 C82 32,102 44,108 66" stroke="#6c7b86" stroke-width="5" fill="none" stroke-linecap="round"/>' +
    '<circle cx="88" cy="48" r="5" fill="#c9a86b" stroke="#22190c" stroke-width="1.6"/>' +
    '</svg>',

  act1_phone:
    '<svg viewBox="0 0 120 110" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M24 62 L66 30 L96 46 L54 80 Z" fill="rgba(164,218,236,.22)" stroke="rgba(218,242,250,.72)" stroke-width="2" stroke-dasharray="5 3"/>' +
    '<path d="M48 56 L68 44" stroke="#eef8fc" stroke-width="2.4" stroke-linecap="round" opacity=".82"/>' +
    '</svg>',

  act1_mug:
    '<svg viewBox="0 0 110 120" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M44 42 Q50 26 42 12 M62 40 Q68 24 60 10" stroke="#f2e6cf" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".76"/>' +
    '<ellipse cx="54" cy="56" rx="22" ry="9" fill="rgba(246,222,174,.18)" stroke="rgba(246,222,174,.65)" stroke-width="1.8" stroke-dasharray="4 3"/>' +
    '</svg>',

  act2_mirror:
    '<svg viewBox="0 0 120 150" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M26 52 C48 40,74 62,92 48 M28 90 C52 78,74 102,92 86" stroke="#f4fafc" stroke-width="2.6" fill="none" stroke-linecap="round" opacity=".8"/>' +
    '<rect x="18" y="18" width="84" height="114" rx="4" fill="rgba(232,244,250,.14)" stroke="rgba(218,238,248,.58)" stroke-width="2" stroke-dasharray="6 4"/>' +
    '</svg>',

  act2_frame:
    '<svg viewBox="0 0 110 120" xmlns="http://www.w3.org/2000/svg">' +
    '<rect x="18" y="18" width="74" height="84" rx="2" fill="#d9d3c4" stroke="#242c34" stroke-width="3"/>' +
    '<rect x="26" y="26" width="58" height="68" fill="#52677a"/>' +
    '<path d="M52 26 L84 26 L84 94 L42 94 C54 70,48 48,52 26 Z" fill="#e6edf2" opacity=".82"/>' +
    '</svg>',

  act3_clock:
    '<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">' +
    '<circle cx="60" cy="60" r="44" fill="#dcd6c6" stroke="#242e38" stroke-width="4"/>' +
    '<circle cx="60" cy="60" r="36" fill="none" stroke="#627280" stroke-width="1.5" stroke-dasharray="3 6"/>' +
    '<path d="M60 60 L60 32 M60 60 L82 60" stroke="#1e2730" stroke-width="3.2" stroke-linecap="round"/>' +
    '<path d="M60 60 L76 40" stroke="#c54c42" stroke-width="2" stroke-linecap="round"/>' +
    '</svg>',

  act3_doorlight:
    '<svg viewBox="0 0 100 180" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M38 14 L66 18 L64 164 L36 168 Z" fill="rgba(255,238,194,.28)" stroke="rgba(248,216,144,.75)" stroke-width="2" stroke-dasharray="6 4"/>' +
    '<path d="M48 28 L56 30 L55 152 L47 154 Z" fill="rgba(255,250,232,.42)"/>' +
    '</svg>'
};

function hotspotSceneBackdrop(regionId, skelId){
  if (skelId && HOTSPOT_IMG_SLOTS.scenes[skelId]) return HOTSPOT_IMG_SLOTS.scenes[skelId];
  if (regionId && HOTSPOT_IMG_SLOTS.scenes[regionId]) return HOTSPOT_IMG_SLOTS.scenes[regionId];
  return (typeof ART !== "undefined" && ART.bg) ? ART.bg(regionId) : "";
}

function hotspotPropVisual(hs){
  if (!hs) return "";
  if (HOTSPOT_IMG_SLOTS.props[hs.id]){
    return '<img class="inv-prop-img" src="' + HOTSPOT_IMG_SLOTS.props[hs.id] + '" alt="" draggable="false" />';
  }
  return HOTSPOT_PROP_SVG[hs.id] ||
    '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><circle cx="50" cy="50" r="24" fill="rgba(226,182,109,.55)" stroke="#1b242d" stroke-width="2.4"/></svg>';
}

export { HOTSPOT_IMG_SLOTS, HOTSPOT_PROP_SVG, hotspotSceneBackdrop, hotspotPropVisual };
