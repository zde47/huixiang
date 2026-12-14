/* ============================================================
   擴充（二）：裝備。武器、護具、飾物各一格，換裝不耗回合。
   舊存檔沒有 S.equip，第一次用到時從背包自動補上，進度不變。
   ============================================================ */
var EQUIP_SLOTS = { weapon:"武器", armor:"護具", charm:"飾物" };
var EQUIP_ORDER = ["weapon","armor","charm"];
(function(){
  var slotOf = {
    "缺口長劍":"weapon","細長劍":"weapon","鍛錘":"weapon","長弓":"weapon","殘缺法杖":"weapon","灰燼短刀":"weapon",
    "護符":"armor","舊皮甲":"armor","鏡鱗披肩":"armor","石紋護腕":"armor",
    "石藥缽":"charm","魯特琴":"charm","舊鑰匙串":"charm","長燭":"charm","提燈":"charm","苔光墜子":"charm"
  };
  ITEMS["灰燼短刀"] = { passive:{ attr:"敏", val:1 }, desc:"" };
  ITEMS["舊皮甲"] = { passive:{ reduceFail:3, mods:{ "敏":-1 } }, desc:"" };
  ITEMS["鏡鱗披肩"] = { passive:{ attr:"感", val:1, reduceFail:1 }, desc:"" };
  ITEMS["石紋護腕"] = { passive:{ attr:"力", val:1, reduceFail:1 }, desc:"" };
  ITEMS["苔光墜子"] = { passive:{ attr:"魅", val:1 }, desc:"" };
  Object.keys(slotOf).forEach(function(n){
    var it = ITEMS[n]; if (!it) return;
    it.slot = slotOf[n];
    var p = it.passive || {}, bits = [];
    if (p.attr) bits.push(ATTR_NAME[p.attr] + "判定 +" + p.val);
    if (p.reduceFail) bits.push("判定失敗傷害 -" + p.reduceFail);
    if (p.mods) Object.keys(p.mods).forEach(function(a){ bits.push(ATTR_NAME[a] + "判定 " + fmtSigned(p.mods[a])); });
    it.desc = EQUIP_SLOTS[it.slot] + "：" + bits.join("，");
  });
  SHOP_ITEMS.forEach(function(x){ if (x.name === "護符") x.desc = "護具：判定失敗傷害 -2（限一件）"; });
  SHOP_ITEMS.push({ name:"舊皮甲", price:40, desc:"護具：判定失敗傷害 -3，敏捷判定 -1（限一件）", unique:true });
  GRACE_SHOP.forEach(function(x){ if (x.name === "護符") x.desc = "開局帶入 · 護具：判定失敗傷害 -2（限一件）"; });
  ITEM_ICONS["灰燼短刀"] = '<path d="M6 18L15 9M15 9l4-5-1 5-3 0M6 14l4 4M4 20l2-2"/>';
  ITEM_ICONS["舊皮甲"] = '<path d="M8 3l4 2 4-2 4 4-3 3v11H7V10L4 7z"/><path d="M9 13h6M9 17h6"/>';
  ITEM_ICONS["鏡鱗披肩"] = '<path d="M5 5q7-3 14 0l-2 15H7z"/><path d="M9 9l2 2 2-2 2 2M9 14l2 2 2-2 2 2"/>';
  ITEM_ICONS["石紋護腕"] = '<rect x="5" y="7" width="14" height="10" rx="2"/><path d="M9 7v10M15 7v10M5 12h4M15 12h4"/>';
  ITEM_ICONS["苔光墜子"] = '<path d="M8 3q4 5 8 0"/><path d="M12 5v4"/><path d="M12 9c3 3 3 7 0 11-3-4-3-8 0-11z"/>';
})();
function equipSlotOf(name){ var it = ITEMS[name]; return it && it.slot ? it.slot : null; }
function syncEquip(){
  if (!S) return {};
  if (!S.equip || typeof S.equip !== "object") S.equip = {};
  var inv = S.inventory || [];
  EQUIP_ORDER.forEach(function(slot){
    var cur = S.equip[slot];
    if (cur && (inv.indexOf(cur) < 0 || equipSlotOf(cur) !== slot)) cur = null;
    if (!cur){
      for (var i = 0; i < inv.length; i++) if (equipSlotOf(inv[i]) === slot){ cur = inv[i]; break; }
    }
    S.equip[slot] = cur || null;
  });
  return S.equip;
}
function equippedList(){
  var eq = syncEquip();
  return EQUIP_ORDER.map(function(s){ return eq[s]; }).filter(Boolean);
}
function isEquipped(name){ return equippedList().indexOf(name) >= 0; }
/* 生效的被動：已裝上的三格＋背包裡不佔格的被動物 */
function activePassives(){
  if (!S) return [];
  var out = equippedList().slice();
  (S.inventory || []).forEach(function(n){
    var it = ITEMS[n];
    if (it && it.passive && !it.slot) out.push(n);
  });
  return out;
}
passiveBonus = function(attr){
  var v = 0;
  if (!S) return 0;
  activePassives().forEach(function(name){
    var p = (ITEMS[name] || {}).passive || {};
    if (p.attr === attr) v += p.val || 0;
    if (p.mods && p.mods[attr]) v += p.mods[attr];
  });
  return v;
};
failReduction = function(){
  var v = 0;
  if (!S) return 0;
  if (S.talent === "tough") v += 3;
  activePassives().forEach(function(name){
    var p = (ITEMS[name] || {}).passive || {};
    if (p.reduceFail) v += p.reduceFail;
  });
  return v;
};
function equipNamesFor(attr){
  return activePassives().filter(function(n){
    var p = (ITEMS[n] || {}).passive || {};
    return p.attr === attr || (p.mods && p.mods[attr]);
  });
}
var EQUIP_LINES = {
  weapon:["你把{n}握進手裡，掂了掂重量，手腕自己找到了角度。","{n}換到了手上。刃口映著霧，像在等第一下。"],
  armor:["你把{n}繫緊，肩膀沉了一點，心裡卻穩了一點。","{n}貼上身子，冷冷的，很快就和體溫一樣了。"],
  charm:["你把{n}收在離心口最近的地方。","{n}換到了身上，霧裡有什麼輕輕應了一聲。"]
};
function equipItem(name, quiet){
  var slot = equipSlotOf(name);
  if (!S || !slot || S.inventory.indexOf(name) < 0) return false;
  syncEquip();
  var prev = S.equip[slot];
  if (prev === name){
    if (!quiet) pushStory("n", "〈" + name + "〉本來就在" + EQUIP_SLOTS[slot] + "格上，你只是把它扶正了些。");
    return true;
  }
  S.equip[slot] = name;
  var lines = EQUIP_LINES[slot];
  var line = lines[(S.turnsUsed + name.length) % lines.length].replace("{n}", "〈" + name + "〉");
  pushStory("res", line + (prev ? "〈" + prev + "〉收回背包裡。" : ""),
    { deltas:[{ t:EQUIP_SLOTS[slot] + "：" + name, up:true }] });
  S.log.push({ turn:S.turnsUsed, type:"equip", item:name, slot:slot, prev:prev || null, region:regionNow().id });
  return true;
}
var EQUIP_VERB_RE = /(裝備|換上|戴上|穿上|披上|繫上|佩上|換成|改用|改拿|拿上|握上)/;
function equipFromText(text){
  if (!S || !EQUIP_VERB_RE.test(text)) return false;
  var named = Object.keys(ITEMS).filter(function(n){ return ITEMS[n].slot && text.indexOf(n) >= 0; });
  if (!named.length) return false;
  pushStory("me", text);
  var owned = named.filter(function(n){ return S.inventory.indexOf(n) >= 0; });
  if (!owned.length){
    pushStory("n", "你伸手往背包裡摸，指尖只碰到布底——你說的那樣東西，不在身上。");
  } else {
    var bySlot = {};
    owned.forEach(function(n){ bySlot[equipSlotOf(n)] = n; });
    Object.keys(bySlot).forEach(function(s){ equipItem(bySlot[s], false); });
  }
  renderAll(); saveGame();
  return true;
}
(function(){
  var baseUse = useItem;
  useItem = function(name){
    var it = ITEMS[name];
    if (S && it && it.slot && !it.use && !S.busy && S.phase !== "ended" && S.inventory.indexOf(name) >= 0){
      equipItem(name, false); renderAll(); saveGame(); return;
    }
    return baseUse.apply(this, arguments);
  };
})();
function equipRowHtml(){
  if (!S) return "";
  var eq = syncEquip();
  return '<div class="equip-row">' + EQUIP_ORDER.map(function(s){
    return '<span class="eq-cell"><span class="eq-k">' + EQUIP_SLOTS[s] + "</span>" +
      (eq[s] ? '<span class="eq-v">' + itemIcon(eq[s]) + esc(eq[s]) + "</span>" : '<span class="eq-v none">空著</span>') + "</span>";
  }).join("") + "</div>";
}
function equipDetailHtml(name){
  var it = ITEMS[name] || {};
  if (!it.slot) return '<br /><span class="pd-desc">被動道具，效果自動生效。</span>';
  if (isEquipped(name)) return '<br /><span class="pd-desc">已裝在' + EQUIP_SLOTS[it.slot] + "格，效果生效中。</span>";
  var cur = syncEquip()[it.slot];
  return '<br /><span class="pd-desc">' + (cur ? "目前" + EQUIP_SLOTS[it.slot] + "格是〈" + esc(cur) + "〉，換上後它會收回背包。" : "這一格空著。") +
    '</span><br /><button type="button" data-use="' + esc(name) + '">換上</button>';
}

function equipSummary(){
  if (!S) return "";
  var eq = syncEquip(), on = EQUIP_ORDER.filter(function(k){ return eq[k]; });
  if (!on.length) return "";
  return "身上裝著：" + on.map(function(k){ return EQUIP_SLOTS[k] + "〈" + eq[k] + "〉"; }).join("、") + "。";
}
