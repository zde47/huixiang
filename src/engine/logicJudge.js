/* 純規則：推理結構、免判定條件與守護者答題判讀。禁止 DOM。 */
import { SUGGESTION_SETS, DANGER_EVENTS, KEY_EVENTS } from '../data/events.js';
import { GUARDIAN_TRIAL_KEYS, GUARDIAN_RIDDLE_KEYS } from '../data/regions.js';
import { IntentParser, guardianTrialMatch } from './intent.js';

function needsCheck(skelId, intentId, text){
  if (skelId === "guardian") return true;
  if (typeof TAVERN_SKELS !== "undefined" && TAVERN_SKELS[skelId]){
    /* 酒館委託：關鍵行動判定；日常休整（無實質獎勵）與單純離開免判定 */
    if (intentId === "flee" || intentId === "advance") return false;
    var toc = outcomeForIntent(TAVERN_SKELS[skelId], intentId, text || "");
    var te = toc.sEff || {};
    if (!te.item && !te.flag && !(te.gold > 0) && !(te.sup > 0) && (te.hp || 0) > 0 && (te.hp || 0) < 18)
      return false;
    return true;
  }
  if (intentId === "advance") return false;
  if (DANGER_EVENTS[skelId]) return true;              /* 危險：任何做法都要判定 */
  if (KEY_EVENTS[skelId]) return intentId !== "flee";  /* 關鍵抉擇/套話/解謎判定，離開免判定 */
  if (["attack","threaten","lie","sneak"].indexOf(intentId) >= 0) return true;
  /* 日常免判定保留，但實質獎勵（道具/線索/領悟/金幣/補給）恢復判定，
     不能靠日常措辭保證全額領獎；營火回血是休息本分，維持免判定打折結算。 */
  if (S && S.current && S.current.skel && S.current.skel.id === skelId){
    var oc = outcomeForIntent(S.current.skel, intentId, text || "");
    var e = oc.sEff || {};
    if (e.item || e.clue || e.flag || (e.gold || 0) > 0 || (e.sup || 0) > 0) return true;
    if ((e.hp || 0) >= 18 && skelId !== "campfire") return true;
  }
  return false;
}

/* 公開管線（唯一定義）：checkModeTextCore → SpecStages 文案分流
 * （非謎題幕不掛推理提示）。story 酒館/收穫提示 hook 整合時
 * 插入 Core 與 SpecStages 之間。 */
function checkModeText(skelId){
  var r = (typeof HookPipeline !== "undefined")
    ? HookPipeline.around("checkModeText", checkModeTextCore, this, arguments)
    : checkModeTextCore(skelId);
  if (typeof SpecStages !== "undefined" && SpecStages) r = SpecStages.checkModeTextPost(r, skelId);
  return r;
}
function checkModeTextCore(skelId){
  if (typeof TAVERN_SKELS !== "undefined" && TAVERN_SKELS[skelId])
    return "酒館委託：關鍵行動需要判定，寫出推理（證據＋結論）可直接通過；休整與單純離開免判定（收穫打折）。";
  if (skelId === "guardian") return "需要判定。回答試煉之問：說出你在這片土地上看到的線索（證據）＋你的結論，可直接通過；猜錯會被震退並扣評價。";
  if (DANGER_EVENTS[skelId]) return "危險：需要判定。寫出你的推理（證據＋結論），可直接通過。";
  if (KEY_EVENTS[skelId]) return "關鍵抉擇：需要判定；寫出推理，或單純離開（「離開」「不關我的事」），可免判定。";
  return "日常行動多半免判定（收穫打折）；但有實質獎勵、動手、威脅、說謊、潛行的做法需要判定——每張卡下方標示為準。";
}

/* ---------- 玩家邏輯跳過判定（關鍵詞版） ---------- */
var LOGIC_KEYS = {
  ambush:{ strong:["左眼","舊傷","食物引開","背包裡的食物"], weak:["弱點","盯著背包","怕火","聲響引開"] },
  trap:{ strong:["銘文的順序","銅線的走向","誘餌是假","先剪","順序按下"], weak:["銅線","銘文","機關","誘餌"] },
  liar:{ strong:["引路費","近路是真的","想收錢","眼神飄","話裡的破綻","三個破綻","靴子是乾的","乾靴子","裙襬是乾的","沒涉過溪","沒有涉過溪"], weak:["破綻","說謊","眼神","近路","靴子","乾的","涉過溪","裙襬"] },
  faction:{ strong:["有人挑撥","從中挑撥","說詞矛盾","雙方都被騙"], weak:["挑撥","真相","矛盾","誤會"] },
  runes:{ strong:["重複的符號","重複出現","藏寶註記","前人留下","文字流動的規律"], weak:["規律","符號","古文字","註記"] },
  altar:{ strong:["古代旅人的提醒","符文是提醒","獻上願望","誠心"], weak:["符文","提醒","燭火","願望"] },
  rift:{ strong:["歸還之門的形狀","波形的規律","光流的規律"], weak:["波形","光流","規律","門的形狀"] },
  echo:{ strong:["門前回頭","門前猶豫","轉身離開","答應過她","會回來"], weak:["猶豫","回頭","遺憾","上一輪"] },
  crossroad:{ strong:["苔蘚的方向","水流的方向","苔蘚長在","往低處流"], weak:["苔蘚","水流","地貌","方向"] },
  lostpack:{ strong:["捕獸夾","主人不會回來","先確認機關"], weak:["機關","失主","背包口"] },
  merchant:{ strong:["哪件是真貨","成色不對","布包角落","隱藏好貨"], weak:["真貨","成色","價格寫在臉上"] },
  disaster:{ strong:["亂流的間隙","亂流的節奏","最弱的那一拍","抓準時機"], weak:["間隙","節奏","時機","掩護"] }
};

var GUARDIAN_LOGIC = {
  forest:["答應過她","會回來","年輪","舊徽章"],
  ruins:["碎片不是鑰匙","不是鑰匙","是欠條","欠條"],
  market:["一段記憶","當票","贖回","抵押"],
  lake:["沒說出口","倒影留下","銀鏡背面"],
  mountain:["門開的時候","我回頭了","沒寄出的信","回頭了"],
  city:["替離開的人守門","留下的人","守門"]
};

/* 推理管線具名插槽：順序鍵＝MANIFEST 位置，越大越外。
 * settlement=53、spec=51、guard=48 為最外三層（前守衛與結構
 * 後判定），story 推理補漏以較低順序鍵註冊，post 依舊鏈
 * 由內而外：core(31) → bridge(39) → understand(40) → guard(48)。 */
var JudgePipeline = {
  judgeStoryAct:null,       /* 31 story/core：手記線索守護者證據 (r,text,skelId,regionId)=>r */
  judgeBridgeAssert:null,   /* 39 story/bridge：事實+斷言推理 (r,text,skelId,regionId)=>r */
  judgeUnderstandFuzzy:null /* 40 story/understand：同義/場景證據 (r,text,skelId,regionId)=>r */
};
var LogicJudge = {
  /* 公開管線（唯一定義，順序鍵由外而內）：53 SettlementStages
     前守衛 → 51 SpecStages liar 型式 → 48 GuardStages 前守衛 →
     40 understand ← 39 bridge ← 31 core ← judgeCore，post 再由
     內而外回到 48 GuardStages 結構後判定（堆疊降級/結構直過）。 */
  judge:function(text, skelId, regionId){
    if (typeof SettlementStages !== "undefined" && SettlementStages){
      var s = SettlementStages.judgePre(text);
      if (s) return s;
    }
    if (typeof SpecStages !== "undefined" && SpecStages){
      var p = SpecStages.judgePre(text, skelId, regionId);
      if (p) return p;
    }
    if (typeof GuardStages !== "undefined" && GuardStages){
      var g = GuardStages.judgePre(text, skelId);
      if (g) return g;
    }
    var r = LogicJudge.judgeCore(text, skelId, regionId);
    if (JudgePipeline.judgeStoryAct) r = JudgePipeline.judgeStoryAct(r, text, skelId, regionId);
    if (JudgePipeline.judgeBridgeAssert) r = JudgePipeline.judgeBridgeAssert(r, text, skelId, regionId);
    if (JudgePipeline.judgeUnderstandFuzzy) r = JudgePipeline.judgeUnderstandFuzzy(r, text, skelId, regionId);
    if (typeof GuardStages !== "undefined" && GuardStages)
      r = GuardStages.judgePost(r, text, skelId, regionId);
    return r;
  },
  judgeCore:function(text, skelId, regionId){
    var t = String(text || "");
    var cards = SUGGESTION_SETS[skelId] || [];
    cards.forEach(function(c){
      var filled = (typeof fillSuggestion === "function" && S) ? fillSuggestion(c.text) : c.text;
      if (filled && t.indexOf(filled) >= 0) t = t.split(filled).join(" ");
    });
    t = t.trim();
    function hits(list){
      return (list || []).filter(function(k){
        var at = t.indexOf(k);
        return at >= 0 && !IntentParser._negated(t, at);
      });
    }
    /* 「他說有近路，眼神卻往別處飄，我拆穿他」也是推理：轉折詞算推論，拆穿／識破算結論 */
    var reasoning = /(因為|所以|因此|代表|說明|證明|也就是說|換句話說|既然|可見|這表示|意味著|卻|可是|但是|明明)/.test(t);
    var conclusion = /(所以|因此|我會|我承諾|我決定|我選擇|我先|應該|就能|才會|代表|說明|意味|我答應|我回答|拆穿|識破|揭穿|點破)/.test(t);
    if (skelId === "guardian"){
      /* 統一標準：本區殘響線索（證據）＋結論/謎底，缺一不可；別區的線索不算 */
      var evidence = hits(GUARDIAN_LOGIC[regionId] || []);
      var riddle = hits(GUARDIAN_RIDDLE_KEYS[regionId] || []);
      var otherRegion = Object.keys(GUARDIAN_LOGIC).some(function(rid){
        return rid !== regionId && hits(GUARDIAN_LOGIC[rid]).length > 0;
      });
      if (evidence.length >= 1 && (reasoning || conclusion || riddle.length >= 1) && t.length >= 10)
        return { pass:true, reason:"evidence+conclusion", hits:evidence.concat(riddle) };
      if (otherRegion && !evidence.length)
        return { pass:false, reason:"wrong-region", guess:true };
      var attempted = reasoning || conclusion || riddle.length > 0 || evidence.length > 0;
      return { pass:false, reason:"miss", guess:attempted && t.length >= 8 };
    }
    /* 第 3 幕乾靴子：事實對比句（證據＋對比）免判定，不必湊結論詞 */
    if (skelId === "liar" && /(靴子|裙襬|鞋)[^，。；]{0,8}乾/.test(t) &&
        /(卻|明明|可是|但是|應該|若|如果|涉過溪|溪水|濕)/.test(t) && t.length >= 10)
      return { pass:true, reason:"dry-boots", hits:["靴子","乾的"] };
    if (!reasoning || !conclusion || t.length < 12) return { pass:false, reason:"no-reasoning" };
    var keys = LOGIC_KEYS[skelId] || (typeof TAVERN_SKELS !== "undefined" && TAVERN_SKELS[skelId]
      ? { strong:["鈴鐺","尾巴尖","怕狗","銀線葉","毒草","甜味","核心","怕鹽","怕火","停頓"],
          weak:["足跡","魚乾","霧鈴草","史萊姆","鹽","煙","溪流","屋頂"] } : null);
    if (!keys) return { pass:false, reason:"no-keys" };
    var strongHit = hits(keys.strong), weakHit = hits(keys.weak);
    if (strongHit.length >= 1)
      return { pass:true, reason:"keyword", hits:strongHit.concat(weakHit) };
    if (weakHit.length >= 2) return { pass:false, reason:"partial", hits:weakHit, bonus:2 };
    return { pass:false, reason:"miss" };
  }
};
export { LogicJudge, LOGIC_KEYS, GUARDIAN_LOGIC, needsCheck, checkModeText, checkModeTextCore, guardianTrialMatch, JudgePipeline };
