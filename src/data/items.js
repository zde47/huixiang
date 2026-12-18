/* 純資料：道具、裝備、商店與恩賜表。禁止 DOM。 */


var ITEMS = {
  "藥水":{ use:"hp", val:30, desc:"回復 30 HP" },
  "治療繃帶":{ use:"hp", val:18, desc:"回復 18 HP" },
  "星塵粉":{ use:"bonusAll", val:3, desc:"使用：下一次判定 +3（守護者戰前先撒一把）" },
  "命運骰子":{ use:"reroll", desc:"判定失敗後可重擲一次；戰前使用則失敗時自動重擲" },
  "回響鈴":{ use:"echoBell", desc:"搖響它：霧裡的人會抬起頭，下一次判定 +2" },
  "筆記本":{ use:"bonus", attr:"智", val:5, desc:"使用：下一次智力判定 +5" },
  "缺口長劍":{ passive:{ attr:"力", val:1 }, desc:"被動：力量判定 +1" },
  "殘缺法杖":{ passive:{ attr:"智", val:1 }, desc:"被動：智力判定 +1" },
  "護符":{ passive:{ reduceFail:2 }, desc:"被動：判定失敗傷害 -2" },
  "鼓脹的錢袋":{ passive:{}, desc:"商人的家底" },
  "細長劍":{ passive:{ attr:"力", val:1 }, desc:"被動：力量判定 +1" },
  "石藥缽":{ passive:{ attr:"智", val:1 }, desc:"被動：智力判定 +1" },
  "魯特琴":{ passive:{ attr:"魅", val:1 }, desc:"被動：魅力判定 +1" },
  "舊鑰匙串":{ passive:{ attr:"敏", val:1 }, desc:"被動：敏捷判定 +1" },
  "長燭":{ passive:{ attr:"感", val:1 }, desc:"被動：感知判定 +1" },
  "鍛錘":{ passive:{ attr:"力", val:1 }, desc:"被動：力量判定 +1" },
  "長弓":{ passive:{ attr:"感", val:1 }, desc:"被動：感知判定 +1" },
  "提燈":{ passive:{ attr:"感", val:1 }, desc:"被動：感知判定 +1" },
  "星核":{ use:"bonusAll", val:5, desc:"稀有：使用後下一次判定 +5" },
  "月光藥劑":{ use:"hp", val:50, desc:"稀有：回復 50 HP" }
};

/* 事件掉落的消耗道具池 */
var DROP_POOL = ["星塵粉","命運骰子","治療繃帶","回響鈴","藥水","星塵粉","治療繃帶"];

var GRACE_SHOP = [
  { name:"補給", price:12, desc:"開局補給 +1（休整回復 HP）" },
  { name:"治療繃帶", price:15, desc:"開局帶入 · 回復 18 HP" },
  { name:"藥水", price:20, desc:"開局帶入 · 回復 30 HP" },
  { name:"星塵粉", price:25, desc:"開局帶入 · 下一次判定 +3" },
  { name:"命運骰子", price:25, desc:"開局帶入 · 判定失敗後可重擲一次" },
  { name:"回響鈴", price:30, desc:"開局帶入 · 下一次判定 +2" },
  { name:"護符", price:60, desc:"開局帶入 · 被動：判定失敗傷害 -2（限一件）", unique:true }
];

var SAFEBOX_EXPAND = { 4:60, 6:120 };



var SHOP_ITEMS = [
  { name:"補給", price:18, desc:"補給 +1" },
  { name:"治療繃帶", price:15, desc:"回復 18 HP" },
  { name:"藥水", price:25, desc:"回復 30 HP" },
  { name:"星塵粉", price:30, desc:"下一次判定 +3" },
  { name:"命運骰子", price:30, desc:"判定失敗後可重擲一次" },
  { name:"回響鈴", price:35, desc:"下一次判定 +2 · 羈絆 +1" },
  { name:"護符", price:45, desc:"被動：判定失敗傷害 -2（限一件）", unique:true }
];

/* ---------- 背包圖案 ---------- */
var ITEM_ICONS = {
  "藥水":'<path d="M10 3h4M11 3v5l-4 7a3 3 0 0 0 3 4h4a3 3 0 0 0 3-4l-4-7V3"/><path d="M8 15h8"/>',
  "月光藥劑":'<path d="M10 3h4M11 3v5l-4 7a3 3 0 0 0 3 4h4a3 3 0 0 0 3-4l-4-7V3"/><path d="M15 12a3 3 0 1 1-3-4 4 4 0 1 0 3 4z"/>',
  "治療繃帶":'<rect x="4" y="9" width="16" height="7" rx="3" transform="rotate(-30 12 12)"/><path d="M12 9v6M9 12h6"/>',
  "星塵粉":'<path d="M12 3l2 6 6 1-5 4 2 6-5-4-5 4 2-6-5-4 6-1z"/>',
  "星核":'<path d="M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3z"/><circle cx="12" cy="12" r="2"/>',
  "命運骰子":'<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1.4"/><circle cx="15" cy="15" r="1.4"/><circle cx="15" cy="9" r="1.4"/><circle cx="9" cy="15" r="1.4"/>',
  "回響鈴":'<path d="M6 16v-5a6 6 0 0 1 12 0v5l2 3H4z"/><path d="M10 21a2 2 0 0 0 4 0"/>',
  "筆記本":'<rect x="6" y="3" width="13" height="18"/><path d="M6 7H4M6 12H4M6 17H4M9 8h7M9 12h7"/>',
  "缺口長劍":'<path d="M5 19L16 8M16 8l3-5-1 6-4 1M5 15l4 4M3 21l3-1-2-2z"/>',
  "殘缺法杖":'<path d="M6 21L15 6M15 6l4-3-1 5M13 4l2 2M18 8l2 1"/>',
  "護符":'<circle cx="12" cy="14" r="6"/><path d="M12 8V3M9 5l3 3 3-3M12 11l1 2 2 0-2 2 1 2-2-1-2 1 1-2-2-2 2 0z"/>',
  "鼓脹的錢袋":'<path d="M9 4h6l-1 3c4 1 6 4 6 8a8 6 0 0 1-16 0c0-4 2-7 6-8z"/><path d="M9 8h6"/>',
  "細長劍":'<path d="M5 19L16 8M16 8l3-5-1 6-4 1M5 15l4 4"/>',
  "石藥缽":'<path d="M4 12h16a8 6 0 0 1-16 0zM14 4l5 6"/>',
  "魯特琴":'<circle cx="9" cy="15" r="6"/><path d="M13 11L20 4M17 4h3v3"/>',
  "舊鑰匙串":'<circle cx="8" cy="8" r="4"/><path d="M11 11l8 8M16 16l3-1M14 18l2-2"/>',
  "長燭":'<path d="M10 21V10h4v11zM12 3c2 2 2 4 0 6-2-2-2-4 0-6z"/>',
  "鍛錘":'<path d="M4 8h11v5H4zM12 10l7 10"/>',
  "長弓":'<path d="M7 3a13 13 0 0 1 0 18M7 3l10 9-10 9M17 12H9"/>',
  "提燈":'<path d="M9 3h6M10 3v3h4V3M8 21h8l-1-13H9zM12 11a2 3 0 1 0 .01 0"/>'
};


/* ============================================================
   擴充（二）：裝備。武器、護具、飾物各一格，換裝不花時間。
   舊存檔沒有 S.equip，第一次用到時從背包自動補上，進度不變。
   ============================================================ */
var EQUIP_SLOTS = { weapon:"武器", armor:"護具", charm:"飾物" };

var EQUIP_ORDER = ["weapon","armor","charm"];

var EQUIP_LINES = {
  weapon:["你把{n}握進手裡，掂了掂重量，手腕自己找到了角度。","{n}換到了手上。刃口映著霧，像在等第一下。"],
  armor:["你把{n}繫緊，肩膀沉了一點，心裡卻穩了一點。","{n}貼上身子，冷冷的，很快就和體溫一樣了。"],
  charm:["你把{n}收在離心口最近的地方。","{n}換到了身上，霧裡有什麼輕輕應了一聲。"]
};

var EQUIP_VERB_RE = /(裝備|換上|戴上|穿上|披上|繫上|佩上|換成|改用|改拿|拿上|握上)/;
export { ITEMS };
