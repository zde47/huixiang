/* 純規則：隨機、屬性修正、加成上限與擲骰基礎。禁止 DOM。 */
import { REGIONS } from '../data/regions.js';

/* ============================================================
   回響大陸 試玩版 — 本機規則引擎模擬 GM
   架構：意圖解析（關鍵字）→ 程式裁定（d20）→ GM 敘事（模板）
   ============================================================ */

/* ---------- 可重現隨機：seed → mulberry32 ---------- */
function hashSeed(str){
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++){
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function makeRng(seedStr){
  let a = hashSeed(seedStr) || 1;
  return {
    next(){ a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; },
    int(n){ return Math.floor(this.next() * n); },
    range(lo, hi){ return lo + this.int(hi - lo + 1); },
    pick(arr){ return arr[this.int(arr.length)]; },
    shuffle(arr){ const x = arr.slice(); for (let i = x.length - 1; i > 0; i--){ const j = this.int(i + 1); const t = x[i]; x[i] = x[j]; x[j] = t; } return x; },
    state(){ return a; },
    setState(v){ a = v | 0; }
  };
}

function clamp(v, lo, hi){ return Math.max(lo, Math.min(hi, v)); }

function skelById(id){ for (var i=0;i<SKELETONS.length;i++) if (SKELETONS[i].id===id) return SKELETONS[i];
  return (typeof TAVERN_SKELS !== "undefined" && TAVERN_SKELS[id]) || null; }

function regionNow(){ for (var i=0;i<REGIONS.length;i++) if (REGIONS[i].id===S.regions[S.regionIdx]) return REGIONS[i]; return REGIONS[0]; }

function attrMod(score){ return Math.floor((score - 10) / 2); }
function checkOutcome(d20,total,dc){
  return d20 === 20 ? "crit" : d20 === 1 ? "fumble" : total >= dc ? "success" : "fail";
}
export { checkOutcome };

function fmtSigned(v){ return (v > 0 ? "+" : "") + v; }

function talentBonus(attr){
  if (!S) return 0;
  if (S.talent === "lucky") return 1;
  if (S.talent === "sharp" && attr === "感") return 2;
  if (S.talent === "silver" && attr === "魅") return 2;
  return 0;
}

function anomalyBonus(attr){
  if (!S) return 0;
  if (S.anomaly === "tide" && attr === "智") return 2;
  if (S.anomaly === "night" && attr === "感") return -1;
  return 0;
}

function passiveBonus(attr){
  var v = 0;
  if (!S) return 0;
  S.inventory.forEach(function(name){
    var it = ITEMS[name];
    if (it && it.passive && it.passive.attr === attr) v += it.passive.val || 0;
  });
  return v;
}

function failReduction(){
  var v = 0;
  if (S.talent === "tough") v += 3;
  S.inventory.forEach(function(name){
    var it = ITEMS[name];
    if (it && it.passive && it.passive.reduceFail) v += it.passive.reduceFail;
  });
  return v;
}

function attTier(v){ return v >= 2 ? "high" : (v <= -2 ? "low" : "mid"); }

function regionName(id){ for (var i=0;i<REGIONS.length;i++) if (REGIONS[i].id===id) return REGIONS[i].name; return id; }

function identityObj(){
var base = IDENTITIES[0];
for (var i=0;i<IDENTITIES.length;i++) if (IDENTITIES[i].id===S.identity) base = IDENTITIES[i];
return { id:base.id, name:(S && S.charName) || base.name, desc:base.desc};
}

function ctxTags(ctx){
  var tags = {};
  if (!ctx) return null;
  if (ctx.intent) tags[ctx.intent] = 1;
  if (ctx.skelId) tags[ctx.skelId] = 1;
  var t = String(ctx.text || "");
  if (/攻擊|迎擊|揮|砍|揍|推開|硬撐|承受|挑戰/.test(t)) tags.attack = 1;
  if (/包紮|治療|煮|療傷/.test(t)) tags.heal = 1;
  if (/交談|調停|安撫|質問|訴說|說服|回答|真心話|禮儀|覲見/.test(t)) tags.talk = 1;
  if (/祈禱|獻上願望/.test(t)) tags.pray = 1;
  if (/觀察|識破|鑑定|檢查|看穿|直視|幻象/.test(t)) tags.search = 1;
  if (/解讀|分析|研究|回想|拆解|謎語|銘文|契約|條款|古文字/.test(t)) tags.think = 1;
  if (/攀|跳|衝|潛入|背起|躍|銀鈴|銀鏡|隘口|狂風/.test(t)) tags.move = 1;
  if (/討價|殺價|買|獻上.*金幣|還價/.test(t)) tags.trade = 1;
  if (/承諾|保證|答應/.test(t)) tags.promise = 1;
  if (/假裝|將計就計|編造|說謊|撒謊/.test(t)) tags.lie = 1;
  if (/潛行|悄悄|偷偷/.test(t)) tags.sneak = 1;
  if (/逃|離開|躲避|閃避|撤退/.test(t)) tags.flee = 1;
  if (/威脅|恐嚇|露一手|不敢耍/.test(t)) tags.threaten = 1;
  if (/幫助|扶起|分享|站到/.test(t)) tags.help = 1;
  if (/水|湖|河|涉|潛/.test(t)) tags.water = 1;
  if (/高|崖|樹冠|山隘|斷崖/.test(t)) tags.height = 1;
  if (/黑|暗|夜/.test(t)) tags.dark = 1;
  if (/火|營火|燭/.test(t)) tags.fire = 1;
  return tags;
}

function traitRelevant(t, ctx){
  var tags = ctxTags(ctx);
  if (!tags) return true;
  var list = TRAIT_TAGS[t.name] || [];
  return list.some(function(x){ return tags[x]; });
}

function weaknessRelevant(ctx){
  var tags = ctxTags(ctx);
  if (!tags || !S.weakness) return true;
  var list = WEAKNESS_TAGS[S.weakness.name] || [];
  if (list.some(function(x){ return tags[x]; })) return true;
  if (S.weakness.name === "怕水" && tags.water) return true;
  if (S.weakness.name === "怕高" && tags.height) return true;
  if (S.weakness.name === "怕黑" && tags.dark) return true;
  if (S.weakness.name === "怕火" && tags.fire) return true;
  return false;
}

function traitBonus(attr, ctx){
if (!S ||!S.traits) return 0;
var v = 0;
S.traits.forEach(function(t){ if (t.attr === attr && traitRelevant(t, ctx)) v += 1;});
return Math.min(2, v);
}

function weaknessPenalty(attr, ctx){
if (!S ||!S.weakness) return 0;
return (S.weakness.attr === attr && weaknessRelevant(ctx)) ? -1 : 0;
}

function insightBonus(){ return Math.min(2, (S && S.guardianFails ? S.guardianFails : 0)); }

/* 守護者重試的代價：洞察只多一點，威壓卻壓得更重（淨難度逐次升高）；同一位守護者最多三次 */
var GUARDIAN_TRIES = 3;

function guardianPressure(){ return Math.min(6, (S && S.guardianFails ? S.guardianFails * 2 : 0)); }

function guardianTriesLeft(){ return Math.max(0, GUARDIAN_TRIES - ((S && S.guardianFails) || 0)); }

var BONUS_CAP = 6;
 /* 道具/領悟加成上限，防星塵粉無限疊加必過 */
/* 公開管線（唯一定義）：GuardStages 全域加成總量（計入各屬性
 * 上限）→ bonusNextTotalCore（單屬性）。 */
function bonusNextTotal(attr){
  if (typeof GuardStages !== "undefined" && GuardStages){
    var v = GuardStages.bonusNextTotalAll(attr);
    if (v != null) return v;
  }
  return bonusNextTotalCore(attr);
}
function bonusNextTotalCore(attr){
  if (!S || !S.bonusNext) return 0;
  return (S.bonusNext.all || 0) + (attr ? (S.bonusNext.byAttr[attr] || 0) : 0);
}

/* 公開管線（唯一定義）：GuardStages 全域加成疊加 → addBonusNextCore。 */
function addBonusNext(val, attr){
  if (typeof GuardStages !== "undefined" && GuardStages){
    var v = GuardStages.addBonusNextAll(val, attr);
    if (v != null) return v;
  }
  return addBonusNextCore(val, attr);
}
function addBonusNextCore(val, attr){
  if (!S.bonusNext) S.bonusNext = { all:0, byAttr:{} };
  var room = BONUS_CAP - bonusNextTotalCore(attr || null);
  var add = Math.max(0, Math.min(val, room));
  if (attr) S.bonusNext.byAttr[attr] = (S.bonusNext.byAttr[attr] || 0) + add;
  else S.bonusNext.all = (S.bonusNext.all || 0) + add;
  return add;
}

function xpNeed(level){ return level * 30;}

function affixDcMod(){ return (S.current && S.current.affix) ? S.current.affix.dcMod : 0; }

function talentObj(){ for (var i=0;i<TALENTS.length;i++) if (TALENTS[i].id===S.talent) return TALENTS[i]; return TALENTS[0]; }

function anomalyObj(){ for (var i=0;i<ANOMALIES.length;i++) if (ANOMALIES[i].id===S.anomaly) return ANOMALIES[i]; return ANOMALIES[0]; }
export { hashSeed, makeRng, attrMod, fmtSigned, attTier, xpNeed, BONUS_CAP, regionNow, clamp, bonusNextTotal, bonusNextTotalCore, addBonusNext, addBonusNextCore };
