/* 純規則：權柄評定與代價交換。禁止 DOM。 */
import { attrMod } from './dice.js';
import { ATTRS, ATTR_NAME } from '../data/character.js';
import { SEAL_RULES } from '../data/skills.js';

function authEndHint(){
  var n = authorityPoints(activeTraveler(loadMeta()));
  return n ? "<br />主神權柄可領 <b>" + n + "</b> 份：回大廳到「權柄之座」領取技能。" : "";
}

function authorityPoints(t){
  if (!t) return 0;
  return Math.max(0, Math.floor((t.level || 1) / 2) - ((t.skills || []).length));
}

function authBestMod(t, attr){
  var st = (t && t.stats) || {};
  if (attr !== "all") return attrMod(st[attr] || 10);
  return Math.max.apply(null, ATTRS.map(function(a){ return attrMod(st[a] || 10); }));
}

function authRate(dc, mod, bonus){
  var need = dc - mod - bonus;
  return Math.round(Math.max(0, Math.min(20, 21 - need)) / 20 * 100);
}

function authUsesIn(turns, uses, cd){
  return Math.min(uses, Math.floor((turns - 1) / Math.max(1, cd)) + 1);
}

function authApplyTrades(v, trades){
  var sk = { bonus:v.bonus, uses:v.uses, cooldown:v.cooldown, debuff:v.debuff || "" };
  var cap = v.maxBonus + 1;
  trades.forEach(function(id){
    if (sk.bonus >= cap) return;
    if (id === "uses" && sk.uses > 1){ sk.uses -= 1; sk.bonus += 1; }
    else if (id === "cd"){ sk.cooldown += 2; sk.bonus += 1; }
    else if (id === "hp"){ sk.debuff = (sk.debuff ? sk.debuff + "；" : "") + "使用後 HP -6（自選代價）"; sk.bonus += 1; }
  });
  return sk;
}

var SkillEvaluator = {
  evaluate:function(name, desc, level){
    var text = (name + " " + desc);
    var maxBonus = 2 + Math.floor(level / 2); /* Lv2 上限+3、Lv4 +4、Lv6 +5，對照技能庫 */
    var powerWords = ["無敵","秒殺","全知","讀心","時間停止","復活","瞬移","控制","必中","無限","最強","毀滅","支配","預知","一擊"];
    var scopeWords = ["所有","全部","永遠","任何","隨時","無限制","不用冷卻"];
    var power = 0, hits = [];
    powerWords.forEach(function(w){ if (text.indexOf(w) >= 0){ power += 3; hits.push(w); } });
    scopeWords.forEach(function(w){ if (text.indexOf(w) >= 0){ power += 2; hits.push(w); } });
    if (/(強|大|猛|厲害|超)/.test(text)) power += 1;
    var seals = [];
    SEAL_RULES.forEach(function(r){
      if (r.kw.some(function(w){ return text.indexOf(w) >= 0; })) seals.push(r);
    });
    var attr = "all";
    if (/(力量|火焰|攻擊|斬|拳|爆)/.test(text)) attr = "力";
    else if (/(速度|閃避|疾風|潛行|敏捷)/.test(text)) attr = "敏";
    else if (/(知識|智慧|解謎|分析|記憶|藥劑|治療|回復|療傷)/.test(text)) attr = "智";
    else if (/(魅惑|說服|交涉|歌聲|魅力)/.test(text)) attr = "魅";
    else if (/(感知|看穿|洞察|讀心|讀情緒|預知|鷹眼)/.test(text)) attr = "感";
    var requested = 2 + Math.min(6, power);
    var over = requested > maxBonus || seals.length > 0;
    /* 自創不弱於技能庫：威力下限 +2、次數至少 2，特色效果保留 */
    var bonus = Math.min(maxBonus, Math.max(2, Math.min(requested, maxBonus) - (attr === "all" ? 1 : 0)));
    var uses = over ? (power >= 9 ? 1 : 2) : 3;
    var cooldown = over ? (power >= 9 ? 4 : 3) : 2;
    var debuff = power >= 9 ? "使用後 HP -5（權柄反噬）" : (over ? "使用後下一次判定 -1（權柄餘震）" : "");
    var effect = null;
    if (/(治療|藥劑|回復|療傷|萬能藥)/.test(text)) effect = { kind:"heal", val:8, label:"藥劑特色" };
    else if (/(歌聲|魅惑|說服|安撫|低語)/.test(text)) effect = { kind:"bond", val:1, label:"話語特色" };
    else if (/(洞察|看穿|預知|讀情緒|讀心|鷹眼)/.test(text)) effect = { kind:"insight", val:1, label:"洞察特色" };
    var unlock = power >= 6 ? "完整形態於 Lv." + (level + 2) + " 解鎖；現在只能用封印版。" : "";
    var grantedName = name;
    if (seals.length && seals[0].sealed !== "有限權柄" && name.indexOf(seals[0].kw[0]) >= 0)
      grantedName = name.replace(seals[0].kw[0], seals[0].sealed);
    var sealNotes = seals.map(function(r){ return r.note; });
    var OUTWORLD = /(系統|管理員|管理者|GM|ＧＭ|開發|後台|作弊|外掛|程式|代碼|代码|bug|存檔|主控台|控制台|admin|prompt|指令|數值|修改器|AI)/i;
    if (OUTWORLD.test(grantedName)){
      grantedName = ({ "力":"蠻力之印", "敏":"疾行之印", "智":"博識之印", "魅":"巧言之印", "感":"洞察之印" })[attr] || "無名之印";
      sealNotes.push("天平不認得這個名字。霧裡沒有這種東西，權柄改記為〈" + grantedName + "〉。");
    }
    if (OUTWORLD.test(desc))
      desc = "一份被天平改寫過的願望：" + (attr === "all" ? "任意" : ATTR_NAME[attr]) + "判定 +" + bonus + "。";
    return {
      name:grantedName, originalName:name, desc:desc, attr:attr, bonus:bonus,
      requested:requested, maxBonus:maxBonus, over:over, hits:hits,
      uses:uses, cooldown:cooldown, debuff:debuff, unlock:unlock, effect:effect,
      seals:sealNotes,
      benchmark:"技能庫對照：專精技能 +3（3 次/冷卻 2 幕）、全屬性 +2。Lv." + level + " 權柄上限 +" + maxBonus + "。"
    };
  }
};

function skillUsable(sk){
  return sk && sk.uses > 0 && S.turnsUsed >= (sk.cdUntil || 0);
}


/* ---------- 成因三：說明與規則用同一份計算 ---------- */
function skillFits(sk, attr){
  if (!sk) return false;
  if (sk.attrs && sk.attrs.length) return sk.attrs.indexOf(attr) >= 0;
  return sk.attr === "all" || sk.attr === attr;
}

function skillAttrName(sk){
  if (sk && sk.attrs && sk.attrs.length) return sk.attrs.map(function(a){ return ATTR_NAME[a]; }).join("或");
  return sk && sk.attr === "all" ? "任意" : ATTR_NAME[sk.attr];
}
export { SkillEvaluator, skillUsable, authApplyTrades, authorityPoints };
