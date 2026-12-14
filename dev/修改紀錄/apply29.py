# apply29：擲骰合理性總檢修。
# 原則：只有「有風險、結果不確定」才擲骰；自願付出代價（交錢、投降、丟食物、道歉、照對方說的做）、
# 單純交付、承諾、打聽、道別一律免擲骰；補上常見說法；修正「離開」被當成有獎勵或要擲骰的選項。
# 用法：python3 apply29.py index.html [web/index.html ...]   另：python3 apply29.py --llm server.js llm/server.groq.js
import sys

def rep(s, old, new, count=1):
    n = s.count(old)
    assert n == count, (old[:80], n, count)
    return s.replace(old, new)

LLM_OLD_IDS = '["promise","lie","threaten","help","heal","attack","sneak","flee","trade","pray","talk","search","think","move","advance"]'
LLM_NEW_IDS = '["promise","lie","threaten","help","heal","attack","sneak","flee","trade","yield","pray","talk","search","think","move","advance"]'
LLM_OLD_DESC = 'trade 交易、pray'
LLM_NEW_DESC = 'trade 交易（含討價還價）、yield 順從對方的要求而自願付出代價（交出錢袋、付錢了事、付船資、投降、放下武器、答應條件、賠罪道歉、丟下食物引開野獸、照對方說的做）、pray'

def patch_llm(s):
    s = rep(s, LLM_OLD_IDS, LLM_NEW_IDS)
    s = rep(s, LLM_OLD_DESC, LLM_NEW_DESC)
    return s

def W(words):
    return ",".join('"%s"' % w for w in words.split())

YIELD_WORDS = W("""留下錢袋 留下錢 交出錢袋 交出錢 交出金幣 交出財物 錢袋給 錢給他 錢給她 錢給你 錢給他們 錢都給 把錢給 給錢 交錢
付買路錢 給買路錢 交買路錢 給他們錢 給他錢 給她錢 錢袋丟給 丟出錢袋 乖乖交出 交出來 破財消災 花錢消災 投降 舉手投降 舉起雙手
認輸 求饒 服軟 認栽 放下武器 丟下武器 收起武器 照他說的 照她說的 照你說的 照他們說的 聽他的 聽他們的 照辦 答應條件 答應他的條件
接受條件 道歉 賠罪 賠不是 認錯 賠錢 賠償 還錢 錢還給 東西還給 還給他們 還一部分 丟下食物 丟下乾糧 留下食物 留下乾糧 丟出乾糧 丟食物 丟乾糧
食物丟給 乾糧丟給 付船資 付船錢 付錢給他 獻上金幣""")

ADD = {
 "talk": W("坐下來 搖頭 問他 問她 問對方 問問 聊聊 聊一聊 打招呼 搭話 攀談 寒暄 自我介紹 道謝 謝謝 感謝 謝過 握手 點頭 揮手 聽他說 聽她說 聽他講 聽故事 聽一段 敲門 接受 同意 成交 拒絕 婉拒 不用了 收下 讓他跟 讓她跟 讓他加入 讓她加入 加入我們 帶上他 帶上她 一起走 同行 作證 唸信 讀給 唸給"),
 "search": W("等一下 等等看 等待 靜觀其變 看看四周 四處看看 看一看 瞧瞧 張望 讀信 閱讀 翻閱 看地圖 看手記 讀手記"),
 "flee": W("讓開 快跑 跑開 跑掉 退後 退回 跑吧"),
 "help": W("交給 交還 還給 交到 遞過去 放他走 放她走 放了他 放了她 饒了他 饒了她 饒過 擁抱"),
 "trade": W("買東西 買點 買些 買補給 買乾糧 買藥"),
 "think": W("想一想 想想看 點燈 生火 點火"),
 "move": W("照著地圖 照地圖"),
 "sneak": W("躲到 躲在 藏到"),
 "promise": W("答應"),
}

LATE = r'''
/* ============================================================
   擴充（二十九）：擲骰只在有風險、結果不確定時。
   自願付出代價（交錢、投降、丟食物、道歉、照對方說的做）直接成立、扣掉代價、不擲骰；
   單純交付、承諾、打聽、道別也不擲骰。錢或補給不夠就直接說明、不耗回合。
   ============================================================ */
var YIELD_RE = /(留下|交出|交上|丟下|丟出|丟給|奉上|獻上|付|給|還|賠)[^，。；]{0,6}(錢袋|錢|金幣|財物|買路|船資|食物|乾糧|補給)|投降|認輸|求饒|服軟|認栽|舉手|舉起雙手|放下武器|丟下武器|收起武器|照(他|她|你)們?說的|聽(他|她)們?的|照辦|答應(他的|他們的)?條件|接受條件|道歉|賠罪|賠不是|認錯|破財消災|花錢消災|乖乖交出|交出來|還一部分/;
var YIELD_BLOCK = /(假裝|騙|趁機|趁他|趁她|趁牠|偷襲|交上來|上繳|勒索|要他們|要霧狼幫|叫他們|逼他|逼她|然後(砍|打|攻擊|刺|偷)|再(砍|打|攻擊|偷))/;
function yieldKind(text, parse){
  text = String(text || "");
  var ids = ((parse && parse.intents) || []).map(function(x){ return x.id; });
  if (parse && parse.intent) ids.push(parse.intent);
  if (ids.indexOf("yield") < 0){
    var m = YIELD_RE.exec(text);
    if (!m || IntentParser._negated(text, m.index)) return null;
  }
  if (YIELD_BLOCK.test(text)) return null;
  if (["attack","threaten","lie","sneak"].some(function(id){ return ids.indexOf(id) >= 0; })) return null;
  if (/(道歉|賠罪|賠不是|認錯)/.test(text) && !/(錢|金幣|賠錢|賠償)/.test(text)) return "apologize";
  if (/(食物|乾糧|補給|肉)/.test(text)) return "food";
  if (/(錢|金幣|財物|買路|船資|銀幣|賠|還)/.test(text)) return "pay";
  return "submit";
}
/* 順從不成立時（例如「假裝交錢、趁機砍他」），改用句子裡的其他做法 */
function yieldFallback(text, parse, forced){
  var ids = ((parse && parse.intents) || []).map(function(x){ return x.id; }).filter(function(id){ return id !== "yield"; });
  var pick = forced || ["attack","threaten","sneak","lie"].filter(function(id){ return ids.indexOf(id) >= 0; })[0] || ids[0] ||
    (/(食物|乾糧|錢|金幣)/.test(text || "") ? "help" : "talk");
  if (parse){ parse.intents = ((parse.intents) || []).filter(function(x){ return x.id !== "yield"; }); parse.intent = pick; }
  return INTENTS.filter(function(x){ return x.id === pick; })[0];
}
var BARGAIN_RE = /(討價|殺價|還價|議價|便宜|折扣|打折|講價)/;
/* 回傳 { s:結果 } 直接成立；{ refuse:台詞 } 做不到、不耗回合；{ opt:選項 } 改走該選項；null 照一般流程 */
function yieldOutcome(sk, kind, text){
  var id = sk.id, g = S.gold, p;
  if (id === "bandits"){
    if (kind === "apologize") return null;
    if (g >= 20){ p = Math.max(10, Math.floor(g / 2));
      return { s:{ gold:-p, text:"你解下錢袋丟過去。領頭的掂了掂，抓走一大把，又把剩下的丟回你懷裡：「留點買麵包。」刀背一收，三個人讓出了路。" } }; }
    if (g > 0) return { s:{ gold:-g, text:"你把整個錢袋丟了過去。領頭的掂了掂，嫌輕，啐了一口，還是讓開了路。" } };
    if (S.sup > 0) return { s:{ sup:-1, text:"你翻開空空的錢袋給他們看。領頭的皺起眉，伸手從你背包裡抓走一份乾糧：「窮鬼。滾吧。」" } };
    return { s:{ text:"你攤開空空的雙手。領頭的打量你半天，罵了一聲晦氣，揮手讓你過去。" } };
  }
  if (id === "chain_revenge"){
    if (g > 0){ p = Math.min(10, g);
      return { s:{ gold:-p, bond:1, text:"你把錢袋裡的金幣倒出一部分，放在路中間，往後退了三步。帶頭的那個彎腰撿起來數了數，刀慢慢收回鞘裡：「這次就算了。」" } }; }
    return { s:{ hp:-5, bond:1, text:"你身上沒有錢可還，只能站著讓他們出這口氣。一拳落在你肚子上，帶頭的那個收回手：「兩清。」" } };
  }
  if (id === "wolves" || id === "ambush"){
    var foe = id === "wolves" ? "狼群" : "{creature}";
    if (kind === "apologize") return null;
    if (kind === "pay") return { refuse:"你把錢袋丟出去，" + foe + "連看都沒看一眼。牠們要的不是這個。" };
    if (S.sup <= 0) return { refuse:"你翻遍背包，已經沒有能丟給" + foe + "的食物了。得換個辦法。" };
    return { s:{ sup:-1, text: id === "wolves"
      ? "你解下一份乾糧丟向狼群外側。頭狼先低頭嗅了嗅，叼起來走開，其他的狼跟著退了，讓出一道縫。你沒有回頭，慢慢走了過去。"
      : "你把一份乾糧丟到遠處，{creature}追著味道竄了過去。你趁牠低頭的空檔離開，什麼都沒拿到，但人好好的。" } };
  }
  if (id === "revenant"){
    if (kind === "food" || kind === "pay") return { refuse:"盔甲裡只有霧，它不收東西。斷劍仍舊對著你：「口令。」" };
    return { s:{ hp:-3, text:"你放下武器，退後一步。空盔甲用斷劍的平面把你推出它守的那條路，力道不輕。你繞了遠路，什麼也沒拿到。" } };
  }
  if (id === "chain_faction3")
    return { s:{ text:"你舉起雙手，退出了廢棚。送信的人沒有追出來。兩邊營地的事，就先留在身後。" } };
  if (id === "merchant"){
    if (kind !== "pay" || BARGAIN_RE.test(text || "")) return null;
    if (g < 18) return { refuse:"「不講價是 18 枚，你錢袋裡不夠。」莉姆把補給收回布包，「想便宜一點，就跟我討價還價。」", who:"莉姆 · 貨攤主人" };
    return { s:{ gold:-18, sup:2, text:"你照價付了 18 枚金幣。莉姆數也不數就收進袖子，把兩份補給推到你面前：「爽快的客人，我喜歡。」" } };
  }
  var OPT = { ferry:0, smith:1, altar:2, hermit:0, comp_thief:2, dicestall:0, qcat6:0, qherb6:0, qletter6:0 };
  var FOOD_OPT = { pilgrims:1, qcat5:2, qherb5:2 };
  if (kind === "food" && FOOD_OPT[id] != null) return { opt:FOOD_OPT[id] };
  if (OPT[id] != null && (kind === "pay" || kind === "submit" || /^q/.test(id))) return { opt:OPT[id] };
  return null;
}
/* 不需要擲骰的選項：交付、承諾、打聽、照價付錢、分東西、道別、放人走 */
var NO_ROLL_OPTS = { ferry:[0], smith:[1], altar:[2], pilgrims:[1], comp_bard:[1,2], comp_hunter:[2], comp_thief:[2],
  chain_grateful:[1,2], chain_gang:[0,2], chain_revenge:[1], courier:[0], act3:[0,2],
  qcat1:[0,1], qherb1:[0,1], qslime1:[0,1], qletter1:[0,1], qcat5:[2], qherb5:[2],
  qcat6:[0,2], qherb6:[0,2], qletter5:[0,2], qletter6:[0,1,2] };
Object.keys(NO_ROLL_OPTS).forEach(function(id){
  var sk = skelById(id); if (!sk || !sk.options) return;
  NO_ROLL_OPTS[id].forEach(function(i){ if (sk.options[i]){ sk.options[i].attr = null; sk.options[i].dc = 0; } });
});
/* 「離開」只是離開：不拿獎勵、不擲骰（原本會被當成某個要擲骰或有獎勵的選項） */
var FLEE_LEAVE = { chain_faction3:1, chain_grateful:1, chain_liar2:1, chain_faction2:1, chain_echo2:1, ferry:1, bridge:1 };
Object.keys(FLEE_LEAVE).forEach(function(id){ if (INTENT_OPTION_MAP[id]) delete INTENT_OPTION_MAP[id].flee; });
function leaveOutcome(sk){
  var s = sk.id === "bridge"
    ? (S && S.sup > 0 ? { sup:-1, text:"你沒有上橋，沿著谷邊找了一條遠路，多走了大半天，吃掉一份乾糧。" }
                      : { hp:-5, text:"你沒有上橋，沿著谷邊找了一條遠路。路很難走，你餓著肚子撐完了大半天。" })
    : (sk.id === "ferry" ? { text:"你沒有上船，沿著湖岸繞了一大圈。倒影沒有跟過來。" }
                        : { text:"你沒有多停留，轉身走進霧裡。這一段路，就讓它留在身後。" });
  return { attr:null, dc:0, sEff:s, fEff:s, label:sk.name + " · 離開" };
}
(function(){
  var base = outcomeForIntent;
  outcomeForIntent = function(sk, intentId, text){
    if (intentId === "flee" && sk && FLEE_LEAVE[sk.id]) return leaveOutcome(sk);
    return base.apply(this, arguments);
  };
})();
var SUP_REFUSE = { pilgrims:1, qcat5:1, qherb5:1 };
function cantAfford(sk, opt){
  var s = (opt && opt.s) || {};
  if ((s.gold || 0) < 0 && S.gold < -s.gold)
    return "你摸了摸錢袋，還差 " + (-s.gold - S.gold) + " 枚金幣。這件事得先放一放，或換個做法。";
  if ((s.sup || 0) < 0 && S.sup < -s.sup && SUP_REFUSE[sk.id])
    return "你翻遍背包，已經沒有能分出去的補給了。得換個做法。";
  return null;
}
function refuseNoTurn(text, who, input){
  pushStory(who ? "npc" : "n", fillText(text, S.current), who ? { who:who } : undefined);
  S.log.push({ turn:S.turnsUsed, type:"cost-refused", input:input || null, gold:S.gold, sup:S.sup, region:regionNow().id });
  renderAll(); saveGame();
}
/* 事件階段的順從處理；回傳 true 表示已經處理完 */
function handleYield(text, parse){
  var ev = S.current, sk = ev && ev.skel;
  if (!sk || S.phase !== "event") return false;
  var kind = yieldKind(text, parse);
  if (!kind) return false;
  var yo = yieldOutcome(sk, kind, text);
  if (!yo) return false;
  if (yo.refuse){ refuseNoTurn(yo.refuse, yo.who, text); return true; }
  if (yo.opt != null){
    var opt = sk.options[yo.opt]; if (!opt) return false;
    if (opt.attr){ /* 賭局之類本來就看運氣的，照原本判定 */
      return { attr:opt.attr, dc:eventDc(opt), sEff:opt.s, fEff:opt.f, label:opt.t, optionIdx:yo.opt };
    }
    var why = cantAfford(sk, opt);
    if (why){ refuseNoTurn(why, null, text); return true; }
    resolveAction({ attr:null, dc:0, label:opt.t, input:text, parse:parse, intent:"yield",
      sEff:opt.s, fEff:opt.s, evName:sk.name, npcId:ev.npcId, affix:ev.affix, skelId:sk.id });
    return true;
  }
  resolveAction({ attr:null, dc:0, label:"自由行動：" + text, input:text, parse:parse, intent:"yield",
    sEff:yo.s, fEff:yo.s, evName:sk.name, npcId:ev.npcId, affix:ev.affix, skelId:sk.id });
  return true;
}
(function(){
  var base = chooseOption;
  chooseOption = function(idx){
    var ev = S.current, sk = ev && ev.skel, opt = sk && sk.options && sk.options[idx];
    if (sk && sk.id === "chain_revenge" && idx === 1){ handleYield("把搜刮來的東西還一部分", { intents:[{ id:"yield" }], intent:"yield" }); return; }
    if (opt && !opt.attr){
      var why = cantAfford(sk, opt);
      if (why){ refuseNoTurn(why, null, opt.t); return; }
    }
    return base.apply(this, arguments);
  };
})();
/* 卡片與提示：照實標示免判定 */
var YIELD_HINT = {
  bandits:"照他們說的留下錢袋，可免判定（會被拿走一部分金幣）。",
  chain_revenge:"把搜刮來的東西還一部分，可免判定。",
  wolves:"丟下一份食物引開狼群，可免判定。",
  ambush:"丟出一份食物引開牠，可免判定。",
  revenant:"放下武器退開，可免判定（會被推出去）。",
  merchant:"不講價、照價買（18 枚金幣換 2 份補給）可免判定。"
};
(function(){
  var base = checkModeText;
  checkModeText = function(skelId){
    if (typeof TAVERN_SKELS !== "undefined" && TAVERN_SKELS[skelId])
      return "酒館委託：交付、承諾、打聽、分東西免判定；討價還價、動手這類關鍵行動需要判定，寫出推理（證據＋結論）可直接通過。";
    var t = base.apply(this, arguments);
    return YIELD_HINT[skelId] ? t + YIELD_HINT[skelId] : t;
  };
  var meta = suggestionMeta;
  suggestionMeta = function(text, card){
    if (card && card.meta) return card.meta;
    try {
      if (S.phase === "event" && S.current && S.current.skel){
        var p = IntentParser.parse(text, { inventory:S.inventory, phase:S.phase });
        var k = yieldKind(text, p), yo = k ? yieldOutcome(S.current.skel, k, text) : null;
        if (yo && (yo.s || (yo.opt != null && !(S.current.skel.options[yo.opt] || {}).attr)))
          return "<b>免判定</b> · 照對方的要求付出代價";
      }
    } catch (e){}
    return meta.apply(this, arguments);
  };
})();
/* 一兩個字的回答 */
var EXACT_INTENT = { "好":"talk", "好啊":"talk", "好吧":"talk", "好的":"talk", "行":"talk", "可以":"talk", "不要":"talk", "不行":"talk", "不了":"talk",
  "跑":"flee", "快逃":"flee", "逃":"flee", "算了":"flee", "躲":"sneak", "笑":"talk", "唱":"talk", "唱歌":"talk", "買":"trade", "等":"search", "看":"search" };
/* 規則判讀補漏：「給琪可一點錢」「吃點東西」這類說法 */
(function(){
  var p0 = IntentParser.parse;
  IntentParser.parse = function(text){
    var out = p0.apply(this, arguments);
    try {
      var t = String(text || "");
      if (out && !out.intent && !out.cheat && !out.modern && !out.item && !out.rest && !/[？?]\s*$/.test(t)){
        var m = YIELD_RE.exec(t);
        var ex = EXACT_INTENT[t.replace(/[\s，。！!～~…]+$/g, "")];
        if (ex){
          out.intent = ex; out.unknown = false; out.question = false; out.intents = [{ id:ex, idx:0, word:t }];
          INTENTS.forEach(function(it){ if (it.id === ex){ out.attr = it.attr; out.echo = out.echo || it.echo || null; } });
        } else if (m && !IntentParser._negated(t, m.index) && !YIELD_BLOCK.test(t)){
          out.intent = "yield"; out.attr = "魅"; out.unknown = false; out.question = false;
          out.intents = [{ id:"yield", idx:m.index, word:m[0] }];
        } else if (/(吃東西|吃點東西|吃乾糧|吃飯|填飽肚子|填肚子)/.test(t) && !IntentParser._negated(t, t.search(/吃|填/))){
          out.rest = true; out.unknown = false; out.question = false;
        }
      }
    } catch (e){}
    return out;
  };
})();
/* 舊存檔：進行中的事件改用新的規則 */
(function(){
  var lg = loadGame;
  loadGame = function(){
    var ok = lg.apply(this, arguments);
    try {
      if (ok && S && S.current && S.current.skel && !S.current.guardian){
        var fresh = skelById(S.current.skel.id);
        if (fresh && fresh.options) S.current.skel = fresh;
      }
    } catch (e){}
    return ok;
  };
})();
'''

def patch_game(s):
    # A. yield 意圖
    s = rep(s, '  { id:"pray", attr:"魅", words:["祈禱",',
            '  { id:"yield", attr:"魅", words:[' + YIELD_WORDS + '] },\n  { id:"pray", attr:"魅", words:["祈禱",')
    s = rep(s, '  advance:{ s:{}, f:{}, sPre:"", fPre:"" }\n};',
            '  advance:{ s:{}, f:{}, sPre:"", fPre:"" },\n  yield:{ s:{}, f:{}, sPre:"", fPre:"" }\n};')
    s = rep(s, 'advance:"前進", rest:"休息" };', 'advance:"前進", rest:"休息", yield:"順從" };')
    s = rep(s, 'var STRONG = ["attack","threaten","flee","sneak","trade","pray","heal","help","move","promise","lie"];',
               'var STRONG = ["attack","threaten","flee","sneak","trade","yield","pray","heal","help","move","promise","lie"];')
    # E. 常見說法
    anchors = {
      "talk": '  { id:"talk", attr:"魅", words:["交談",',
      "search": '  { id:"search", attr:"感", words:["搜查",',
      "flee": '  { id:"flee", attr:"敏", words:["逃跑",',
      "help": '  { id:"help", attr:"魅", echo:"help", words:["幫助",',
      "trade": '  { id:"trade", attr:"魅", words:["討價還價",',
      "think": '  { id:"think", attr:"智", words:["思考",',
      "sneak": '  { id:"sneak", attr:"敏", words:["潛行",',
      "promise": '  { id:"promise", attr:"魅", echo:"promise", words:["承諾",',
      "move": '  { id:"move", attr:"敏", words:["攀爬",',
    }
    for k, a in anchors.items():
        s = rep(s, a, a + ADD[k] + ",")
    # B. 事件階段：順從先處理；無判定選項不打折、錢不夠不耗回合
    s = rep(s, '''    var ev = S.current, sk = ev.skel;
    /* 沒錢不能成交：商人討價買補給需至少 15 金幣，不足直接被拒、不耗回合 */''',
'''    var ev = S.current, sk = ev.skel;
    /* 自願付出代價：直接成立、不擲骰（擴充二十九） */
    var yh = handleYield(text, parse);
    if (yh === true) return;
    if (intent.id === "yield") intent = yieldFallback(text, parse);
    if (sk.id === "merchant" && intent.id === "trade" && !BARGAIN_RE.test(text) &&
        [1, 2].indexOf(outcomeForIntent(sk, "trade", text).optionIdx) < 0){
      var myo = yieldOutcome(sk, "pay", text);
      if (myo && myo.refuse){ refuseNoTurn(myo.refuse, myo.who, text); return; }
      if (myo && myo.s){
        resolveAction({ attr:null, dc:0, label:"自由行動：" + text, input:text, parse:parse, intent:"trade",
          sEff:myo.s, fEff:myo.s, evName:sk.name, npcId:ev.npcId, affix:ev.affix, skelId:sk.id });
        return;
      }
    }
    /* 沒錢不能成交：商人討價買補給需至少 15 金幣，不足直接被拒、不耗回合 */''')
    s = rep(s, '''    var oc = outcomeForIntent(sk, intent.id, text);
    if (sk.id === "merchant" && oc.optionIdx === 1 && S.gold < 18){''',
'''    var oc = yh ? yh : outcomeForIntent(sk, intent.id, text);
    if (!oc.attr && oc.optionIdx != null){
      var whyNo = cantAfford(sk, sk.options[oc.optionIdx]);
      if (whyNo){ refuseNoTurn(whyNo, null, text); return; }
    }
    if (sk.id === "merchant" && oc.optionIdx === 1 && S.gold < 18){''')
    s = rep(s, '''    var daily = !logic.pass && !needsCheck(sk.id, intent.id, text);''',
'''    var daily = !logic.pass && !needsCheck(sk.id, intent.id, text);
    if (!oc.attr || oc.dc <= 0) daily = false; /* 本來就不必擲骰的做法，收穫照算 */''')
    # 守護者：順從當作交談
    s = rep(s, '''  if (S.phase === "guardian"){
    if (intent.id === "flee"){''', '''  if (S.phase === "guardian"){
    if (intent.id === "yield") intent = yieldFallback(text, parse, "talk");
    if (intent.id === "flee"){''')
    # 掉落道具只給真的擲骰成功的行動
    s = rep(s, 'if (ok && !cfg.noCheck && cfg.special !== "guardian" && (outcome === "crit" || RNG.next() < 0.25)){',
               'if (ok && !cfg.noCheck && cfg.attr && cfg.dc > 0 && cfg.special !== "guardian" && (outcome === "crit" || RNG.next() < 0.25)){')
    # F. 卡片說明：無判定選項不寫「收穫打折」
    s = rep(s, '''  var skelId = S.phase === "guardian" ? "guardian" : S.current.skel.id;
  if (!needsCheck(skelId, intent.id, text)) return "<b>免判定</b> · 日常推進（收穫打折）";''',
'''  var skelId = S.phase === "guardian" ? "guardian" : S.current.skel.id;
  if (S.phase !== "guardian"){
    var oc0 = outcomeForIntent(S.current.skel, intent.id, text);
    if (!oc0.attr || oc0.dc <= 0) return "<b>免判定</b> · 照做就成，收穫照算";
  }
  if (!needsCheck(skelId, intent.id, text)) return "<b>免判定</b> · 日常推進（收穫打折）";''')
    # 後段：規則表、包裝
    s = rep(s, 'var CODEX_FOE_SKELS = [', LATE + 'var CODEX_FOE_SKELS = [')
    # G. 網頁版內建的說書人提示（若有）
    if LLM_OLD_IDS in s:
        s = patch_llm(s)
    return s

if __name__ == "__main__":
    args = sys.argv[1:]
    llm = False
    if args and args[0] == "--llm":
        llm = True; args = args[1:]
    for path in args:
        src = open(path, encoding="utf-8").read()
        out = patch_llm(src) if llm else patch_game(src)
        open(path, "w", encoding="utf-8").write(out)
        print("patched", path)
