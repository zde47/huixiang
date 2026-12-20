/* 純資料：現代隨身道具、護具、舊物攤與恩賜表（並保留酒館委託相容道具）。禁止 DOM。 */

var ITEMS = {
  /* ---- 新版現代消耗品與救命物 ---- */
  "醫療繃帶":{ use:"hp", val:18, desc:"回復 18 體力" },
  "止痛藥":{ use:"hp", val:30, desc:"回復 30 體力" },
  "熱薑茶":{ use:"mind", val:25, desc:"回復 25 心神，讓腦袋清醒下來" },
  "備用行動電源":{ use:"bonusAll", val:3, desc:"使用：照明與檢索，下一次判定 +3" },
  "幸運硬幣":{ use:"reroll", desc:"保命道具：判定失敗或觸發致命失手時可重擲一次" },
  "錄音筆":{ use:"echoBell", desc:"播放記下的線索：心神 +10，下一次判定 +2" },
  "隨身急救包":{ use:"hp", val:45, desc:"護理師配備：回復 45 體力" },
  "薄荷糖罐":{ use:"mind", val:40, desc:"稀有：強烈涼意拉回神智，回復 40 心神" },
  "老式底片相機":{ use:"bonusAll", val:5, desc:"稀有：拍下霧中輪廓，下一次判定 +5" },
  "筆記本":{ use:"bonus", attr:"智", val:5, desc:"使用：翻看記下的細節，下一次智力判定 +5" },

  /* ---- 現代隨身被動道具／裝備 ---- */
  "折疊雨傘":{ passive:{ attr:"力", val:1 }, desc:"順手物件：力量判定 +1（能用來架開或敲退魘）" },
  "折疊扳手":{ passive:{ attr:"力", val:1 }, desc:"順手物件：力量判定 +1（拆解與防身都可靠）" },
  "識別證夾":{ passive:{ attr:"魅", val:1 }, desc:"隨身物件：魅力判定 +1" },
  "防風手套":{ passive:{ attr:"敏", val:1 }, desc:"隨身物件：敏捷判定 +1" },
  "紅筆與教案夾":{ passive:{ attr:"魅", val:1 }, desc:"隨身物件：魅力判定 +1" },
  "隨身素描本":{ passive:{ attr:"感", val:1 }, desc:"隨身物件：感知判定 +1" },
  "舊枕頭":{ passive:{ reduceFail:2 }, desc:"護身物件：判定失敗傷害 -2（還留著家裡的味道）" },
  "沒訊號的手機":{ passive:{ attr:"感", val:1 }, desc:"隨身物件：感知判定 +1（螢幕微光能照亮近處）" },
  "家門鑰匙":{ passive:{ attr:"敏", val:1 }, desc:"隨身物件：敏捷判定 +1（提醒你門就在不遠處）" },
  "冰涼的門把":{ passive:{ attr:"力", val:1 }, desc:"順手物件：力量判定 +1" },
  "厚外套":{ passive:{ reduceFail:3, mods:{ "敏":-1 } }, desc:"護身衣物：判定失敗傷害 -3，敏捷判定 -1" },
  "護身符":{ passive:{ reduceFail:2 }, desc:"護身物件：判定失敗傷害 -2" },
  "灰色舊帳本":{ passive:{}, desc:"渡口木箱底的舊帳本，最後一行寫著：「這筆，不用還了。我等過了。」" },

  /* ---- 酒館委託與舊存檔相容道具（主線不掉落，確保酒館模式完全不受影響） ---- */
  "藥水":{ use:"hp", val:30, desc:"回復 30 HP", legacy:true },
  "治療繃帶":{ use:"hp", val:18, desc:"回復 18 HP", legacy:true },
  "星塵粉":{ use:"bonusAll", val:3, desc:"使用：下一次判定 +3", legacy:true },
  "命運骰子":{ use:"reroll", desc:"判定失敗後可重擲一次；戰前使用則失敗時自動重擲", legacy:true },
  "回響鈴":{ use:"echoBell", desc:"搖響它：下一次判定 +2", legacy:true },
  "缺口長劍":{ passive:{ attr:"力", val:1 }, desc:"被動：力量判定 +1", legacy:true },
  "殘缺法杖":{ passive:{ attr:"智", val:1 }, desc:"被動：智力判定 +1", legacy:true },
  "護符":{ passive:{ reduceFail:2 }, desc:"被動：判定失敗傷害 -2", legacy:true },
  "鼓脹的錢袋":{ passive:{}, desc:"商人的家底", legacy:true },
  "細長劍":{ passive:{ attr:"力", val:1 }, desc:"被動：力量判定 +1", legacy:true },
  "石藥缽":{ passive:{ attr:"智", val:1 }, desc:"被動：智力判定 +1", legacy:true },
  "魯特琴":{ passive:{ attr:"魅", val:1 }, desc:"被動：魅力判定 +1", legacy:true },
  "舊鑰匙串":{ passive:{ attr:"敏", val:1 }, desc:"被動：敏捷判定 +1", legacy:true },
  "長燭":{ passive:{ attr:"感", val:1 }, desc:"被動：感知判定 +1", legacy:true },
  "鍛錘":{ passive:{ attr:"力", val:1 }, desc:"被動：力量判定 +1", legacy:true },
  "長弓":{ passive:{ attr:"感", val:1 }, desc:"被動：感知判定 +1", legacy:true },
  "提燈":{ passive:{ attr:"感", val:1 }, desc:"被動：感知判定 +1", legacy:true },
  "星核":{ use:"bonusAll", val:5, desc:"稀有：使用後下一次判定 +5", legacy:true },
  "月光藥劑":{ use:"hp", val:50, desc:"稀有：回復 50 HP", legacy:true }
};

/* 事件掉落的現代消耗道具池 */
var DROP_POOL = ["備用行動電源","幸運硬幣","醫療繃帶","熱薑茶","止痛藥","錄音筆","醫療繃帶"];

var GRACE_SHOP = [
  { name:"補給", price:12, desc:"開局補給 +1（休整回復體力與心神）" },
  { name:"醫療繃帶", price:15, desc:"開局帶入 · 回復 18 體力" },
  { name:"熱薑茶", price:18, desc:"開局帶入 · 回復 25 心神" },
  { name:"止痛藥", price:20, desc:"開局帶入 · 回復 30 體力" },
  { name:"備用行動電源", price:25, desc:"開局帶入 · 下一次判定 +3" },
  { name:"幸運硬幣", price:25, desc:"開局帶入 · 保命重擲一次" },
  { name:"錄音筆", price:30, desc:"開局帶入 · 心神 +10，下一次判定 +2" },
  { name:"護身符", price:60, desc:"開局帶入 · 護身：判定失敗傷害 -2（限一件）", unique:true }
];

var SAFEBOX_EXPAND = { 4:60, 6:120 };

var SHOP_ITEMS = [
  { name:"補給", price:18, desc:"補給 +1" },
  { name:"醫療繃帶", price:15, desc:"回復 18 體力" },
  { name:"熱薑茶", price:18, desc:"回復 25 心神" },
  { name:"止痛藥", price:25, desc:"回復 30 體力" },
  { name:"備用行動電源", price:30, desc:"下一次判定 +3" },
  { name:"幸運硬幣", price:30, desc:"保命重擲一次" },
  { name:"錄音筆", price:35, desc:"心神 +10 · 下一次判定 +2" },
  { name:"護身符", price:45, desc:"護身：判定失敗傷害 -2（限一件）", unique:true }
];

/* ---------- 背包圖案 ---------- */
var ITEM_ICONS = {
  "止痛藥":'<rect x="6" y="8" width="12" height="8" rx="4" transform="rotate(-30 12 12)"/><path d="M10 10l4 4"/>',
  "醫療繃帶":'<rect x="4" y="9" width="16" height="7" rx="3" transform="rotate(-30 12 12)"/><path d="M12 9v6M9 12h6"/>',
  "隨身急救包":'<rect x="4" y="7" width="16" height="12" rx="2"/><path d="M9 7V5h6v2M12 10v6M9 13h6"/>',
  "熱薑茶":'<path d="M5 10h11v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4v-6z"/><path d="M16 11h2a2 2 0 0 1 0 4h-2M8 6c0-1 1-2 1-3M12 6c0-1 1-2 1-3"/>',
  "薄荷糖罐":'<rect x="5" y="7" width="14" height="11" rx="3"/><path d="M5 11h14M9 15h6"/>',
  "備用行動電源":'<rect x="6" y="4" width="12" height="16" rx="2"/><path d="M13 8l-3 4h4l-3 4"/>',
  "老式底片相機":'<rect x="4" y="7" width="16" height="12" rx="2"/><circle cx="12" cy="13" r="3"/><path d="M8 7l1.5-2h5L16 7"/>',
  "幸運硬幣":'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><path d="M12 8v8"/>',
  "錄音筆":'<rect x="8" y="3" width="8" height="18" rx="3"/><circle cx="12" cy="9" r="2"/><path d="M10 15h4"/>',
  "折疊雨傘":'<path d="M4 12a8 8 0 0 1 16 0z"/><path d="M12 12v7a2 2 0 0 1-4 0"/>',
  "折疊扳手":'<path d="M6 18l9-9"/><path d="M14 5a4 4 0 0 0 5 5l-2 2-5-5z"/>',
  "識別證夾":'<rect x="6" y="6" width="12" height="14" rx="2"/><path d="M10 6V4h4v2M9 12h6M9 15h4"/>',
  "防風手套":'<path d="M7 12V6a1 1 0 0 1 2 0v4V5a1 1 0 0 1 2 0v5V6a1 1 0 0 1 2 0v5V8a1 1 0 0 1 2 0v8a4 4 0 0 1-4 4H9a3 3 0 0 1-2-3z"/>',
  "紅筆與教案夾":'<rect x="5" y="5" width="11" height="15" rx="1.5"/><path d="M18 6l-5 10M8 10h5M8 14h4"/>',
  "隨身素描本":'<path d="M6 4h12v16H6z"/><path d="M9 4v16M12 9h4M12 13h4"/>',
  "舊枕頭":'<rect x="4" y="7" width="16" height="10" rx="4"/><path d="M8 10q4 2 8 0"/>',
  "沒訊號的手機":'<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2M9 8l6 6M15 8l-6 6"/>',
  "家門鑰匙":'<circle cx="8" cy="12" r="3.5"/><path d="M11.5 12H20M17 12v3M20 12v2"/>',
  "冰涼的門把":'<circle cx="9" cy="12" r="3.5"/><path d="M12.5 12H19v3"/>',
  "厚外套":'<path d="M8 3l4 2 4-2 4 4-3 3v11H7V10L4 7z"/><path d="M9 13h6M9 17h6"/>',
  "護身符":'<path d="M12 3l6 4v10l-6 4-6-4V7z"/><path d="M12 8v8M9 12h6"/>',
  "灰色舊帳本":'<path d="M6 4h11a2 2 0 0 1 2 2v14H8a2 2 0 0 1-2-2V4z"/><path d="M9 9h7M9 13h7M9 17h5"/>',
  "筆記本":'<path d="M6 4h11a2 2 0 0 1 2 2v14H8a2 2 0 0 1-2-2V4z"/><path d="M9 9h6M9 13h6M9 17h4"/>',
  /* 舊版／酒館圖案保留 */
  "藥水":'<path d="M10 3h4M11 3v5l-4 7a3 3 0 0 0 3 4h4a3 3 0 0 0 3-4l-4-7V3"/><path d="M8 15h8"/>',
  "月光藥劑":'<path d="M10 3h4M11 3v5l-4 7a3 3 0 0 0 3 4h4a3 3 0 0 0 3-4l-4-7V3"/><path d="M15 12a3 3 0 1 1-3-4 4 4 0 1 0 3 4z"/>',
  "治療繃帶":'<rect x="4" y="9" width="16" height="7" rx="3" transform="rotate(-30 12 12)"/><path d="M12 9v6M9 12h6"/>',
  "星塵粉":'<path d="M12 3l2 6 6 1-5 4 2 6-5-4-5 4 2-6-5-4 6-1z"/>',
  "星核":'<path d="M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3z"/><circle cx="12" cy="12" r="2"/>',
  "命運骰子":'<polygon points="12,3 20,8 20,16 12,21 4,16 4,8"/><path d="M12 3v18M4 8l8 5 8-5"/>',
  "回響鈴":'<path d="M18 16H6c1.5-1.5 2-4 2-6a4 4 0 0 1 8 0c0 2 .5 4.5 2 6z"/><path d="M10 19a2 2 0 0 0 4 0"/>',
  "護符":'<path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/><circle cx="12" cy="11" r="2"/>',
  "殘缺法杖":'<path d="M5 19L15 9"/><circle cx="17" cy="7" r="2.5"/><path d="M17 3v1M21 7h-1M17 11v-1"/>'
};

var EQUIP_SLOTS = { weapon:"順手物件", armor:"護身衣物", charm:"隨身小物" };

var EQUIP_ORDER = ["weapon", "armor", "charm"];

var EQUIP_LINES = {
  weapon:["你把{n}握進手心，掂了掂重量，順手不少。", "你把{n}拿在手裡，心裡踏實了幾分。"],
  armor:["你把{n}穿戴妥當，擋住霧裡的寒氣。", "你整了整身上的{n}，腳步穩了些。"],
  charm:["你把{n}掛到順手摸得到的位置。", "你把{n}收進貼身口袋，指尖一碰就安心不少。"]
};

var EQUIP_VERB_RE = /(裝備|換上|穿上|戴上|掛上|拿起|握緊|掏出|換回|改戴|改穿|改拿)/;

export { ITEMS, DROP_POOL, GRACE_SHOP, SAFEBOX_EXPAND, SHOP_ITEMS, ITEM_ICONS, EQUIP_SLOTS, EQUIP_ORDER, EQUIP_LINES, EQUIP_VERB_RE };
