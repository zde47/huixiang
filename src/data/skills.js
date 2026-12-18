/* 純資料：權柄技能庫與封印規則表。禁止 DOM。 */

/* ---------- 權柄之座：主神在大廳賦予技能 ----------
   旅途中升級只給屬性或特質；每 2 級累積一份權柄，回大廳在這裡領。
   可領份數＝floor(等級 / 2) − 已有技能數，舊存檔不必另存欄位。 */
var AUTH_TRADES = [
  { id:"uses", label:"次數減 1", note:"每趟路少用一次" },
  { id:"cd", label:"冷卻加 2 幕", note:"用完要等更久" },
  { id:"hp", label:"使用後 HP -6", note:"權柄向身體收費" }
];

var AUTH_V = null;

/* ---------- 技能庫與主神裁定 ---------- */
var SKILL_LIBRARY = [
  { id:"hawk", name:"鷹眼洞察", icon:"◎", attr:"感", bonus:3, uses:3, cooldown:2, desc:"看穿弱點與謊言：下一次感知判定 +3。" },
  { id:"flame", name:"烈焰斬", icon:"✦", attr:"力", bonus:3, uses:3, cooldown:2, desc:"權柄化作火焰：下一次力量判定 +3。" },
  { id:"gale", name:"疾風步", icon:"≋", attr:"敏", bonus:3, uses:3, cooldown:2, desc:"風替你讓路：下一次敏捷判定 +3。" },
  { id:"whisper", name:"魅惑低語", icon:"♪", attr:"魅", bonus:3, uses:3, cooldown:2, desc:"話語帶著回響：下一次魅力判定 +3。" },
  { id:"sage", name:"博學者之眼", icon:"☰", attr:"智", bonus:3, uses:3, cooldown:2, desc:"記憶在腦中翻動：下一次智力判定 +3。" },
  { id:"resonance", name:"回響共鳴", icon:"◆", attr:"all", bonus:2, uses:2, cooldown:3, desc:"與世界同頻：下一次任意判定 +2。" },
  { id:"aegis", name:"守護結界", icon:"⬡", attr:"all", bonus:2, uses:3, cooldown:2, desc:"結界護身：下一次任意判定 +2。" }
];

var SEAL_RULES = [
  { kw:["讀心","讀取心思","看穿心思"], sealed:"讀情緒", note:"讀心被封印降級為「讀情緒」：只能感受情緒，不能讀取想法。" },
  { kw:["時間停止","停止時間","暫停時間"], sealed:"遲緩感知", note:"時間停止被封印降級為「遲緩感知」：世界變慢一瞬，不能停下。" },
  { kw:["復活","起死回生","不死"], sealed:"瀕死保留", note:"復活被封印降級為「瀕死保留」：倒下時保留一口氣，不能真正復活。" },
  { kw:["秒殺","一擊必殺","瞬殺"], sealed:"重擊", note:"秒殺被封印降級為「重擊」：威力有上限，不能一擊定生死。" },
  { kw:["全知","預知未來","看見未來"], sealed:"洞察片段", note:"全知被封印降級為「洞察片段」：只看見一角，不能看見全部。" },
  { kw:["控制","操控","洗腦","支配"], sealed:"影響情緒", note:"控制被封印降級為「影響情緒」：能左右感受，不能支配意志。" },
  { kw:["瞬移","傳送","任意門"], sealed:"短距閃現", note:"瞬移被封印降級為「短距閃現」：只能移動一小段距離。" },
  { kw:["無敵","無限","永遠","所有","全部","任何","必中","絕對"], sealed:"有限權柄", note:"無限與絕對被天平削去：權柄必須有次數、冷卻與上限。" }
];
export { SKILL_LIBRARY, AUTH_TRADES, SEAL_RULES };
