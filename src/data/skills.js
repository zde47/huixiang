/* 純資料：記憶烙印（隨身經驗技能庫）與平衡規則表。禁止 DOM。 */

/* ---------- 記憶烙印：旅途成長領悟的技能 ----------
   旅途中升級給屬性或特質；每 2 級累積一份烙印，回霧的邊緣領取。
   可領份數＝floor(等級 / 2) − 已有技能數，舊存檔相容。 */
var AUTH_TRADES = [
  { id:"uses", label:"次數減 1", note:"每趟路少用一次" },
  { id:"cd", label:"冷卻加 2 幕", note:"用完要等更久" },
  { id:"hp", label:"使用後體力 -6", note:"硬撐著發力，向身體收費" }
];

var AUTH_V = null;

/* ---------- 經驗技能庫（現代非奇幻版本，保留舊 ID 相容既有存檔） ---------- */
var SKILL_LIBRARY = [
  { id:"hawk", name:"冷靜觀察", icon:"◎", attr:"感", bonus:3, uses:3, cooldown:2, desc:"看清細節與破綻：下一次感知判定 +3。" },
  { id:"flame", name:"全力一搏", icon:"✦", attr:"力", bonus:3, uses:3, cooldown:2, desc:"咬牙使出全部力氣：下一次力量判定 +3。" },
  { id:"gale", name:"快步抽身", icon:"≋", attr:"敏", bonus:3, uses:3, cooldown:2, desc:"抓住空檔迅速閃開：下一次敏捷判定 +3。" },
  { id:"whisper", name:"誠懇開口", icon:"♪", attr:"魅", bonus:3, uses:3, cooldown:2, desc:"把最要緊的話說到點子上：下一次魅力判定 +3。" },
  { id:"sage", name:"拆解思路", icon:"☰", attr:"智", bonus:3, uses:3, cooldown:2, desc:"把零碎線索迅速拼起來：下一次智力判定 +3。" },
  { id:"resonance", name:"記憶錨點", icon:"◆", attr:"all", bonus:2, uses:2, cooldown:3, desc:"抓住真實記憶穩住自己：下一次任意判定 +2。" },
  { id:"aegis", name:"穩住心神", icon:"⬡", attr:"all", bonus:2, uses:3, cooldown:2, desc:"深呼吸壓住慌亂：下一次任意判定 +2。" }
];

var SEAL_RULES = [
  { kw:["讀心","讀取心思","看穿心思"], sealed:"察覺情緒", note:"讀心超出常人所能，改為「察覺情緒」：只能從語氣與表情讀出情緒。" },
  { kw:["時間停止","停止時間","暫停時間"], sealed:"專注一瞬", note:"時間無法停止，改為「專注一瞬」：在危急時反應快上一拍。" },
  { kw:["復活","起死回生","不死"], sealed:"咬牙撐住", note:"沒有起死回生，改為「咬牙撐住」：倒下前勉力保住最後一口氣。" },
  { kw:["秒殺","一擊必殺","瞬殺"], sealed:"看準要害", note:"無法一擊必殺，改為「看準要害」：出手更準，仍有上限。" },
  { kw:["全知","預知未來","看見未來"], sealed:"直覺預警", note:"無法預知未來，改為「直覺預警」：提前察覺不對勁的一角。" },
  { kw:["控制","操控","洗腦","支配"], sealed:"動搖對方", note:"無法支配意志，改為「動搖對方」：用話語影響對方的決定。" },
  { kw:["瞬移","傳送","任意門"], sealed:"熟悉捷徑", note:"沒有傳送術，改為「熟悉捷徑」：總能找到最短的退路。" },
  { kw:["無敵","無限","永遠","所有","全部","任何","必中","絕對","魔法","火球","禁咒"], sealed:"有限領悟", note:"這片霧裡沒有劍與魔法，領悟必須有次數、冷卻與上限。" }
];

export { SKILL_LIBRARY, AUTH_TRADES, SEAL_RULES };
