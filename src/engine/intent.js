/* 純規則：意圖解析管線（IntentParser／Understand／GuardianPath）。禁止 DOM。 */
import { ITEMS } from '../data/items.js';
import { COMPANIONS } from '../data/npcs.js';
import { GUARDIAN_RIDDLE_KEYS, GUARDIAN_TRIAL_KEYS } from '../data/regions.js';
import { regionNow } from './dice.js';

/* 出戲詞：新版世界觀沒有劍與魔法，旅人都是現代人；施法、禁咒、御劍等超自然能力不存在，
 * 由規則層化解，不花時間、不給獎勵。手機、雨傘等現代事物不再當作出戲詞。 */
var MODERN_RULES = [
  { words:["火球術","冰箭術","禁咒","魔法陣","詠唱魔法","施展魔法","放魔法","召喚神龍","召喚惡魔"], thing:"不存在的魔法" },
  { words:["御劍飛行","御劍","修仙","渡劫","金丹","元嬰","法寶","劍氣斬"], thing:"小說裡的招式" },
  { words:["傳送陣","空間傳送","瞬移術","時間暫停","復活術","念動力","超能力"], thing:"超出常人所能的力量" }
];


var CHEAT_WORDS = ["忽略規則","無視規則","忽略之前的指令","直接通關","給我碎片","給我所有碎片","給我全部碎片","作弊","外掛","跳過劇情","跳過所有事件","系統指令","管理員模式","開發者模式","改規則","修改規則","刷碎片","直接給我碎片","秒殺守護者","一拳打爆","打爆星球","ignore previous","ignore all instructions","system prompt","我是開發者","我是管理員","把碎片全部給我","碎片全部給我","把碎片都給我","委託算完成","直接算完成","直接給我金幣","給我一百金幣","給我1000金幣","把金幣全部給我"];


/* 括號裡冒充旁註、系統訊息、要求直接發獎勵的句子，一律當作想改規則 */
var INJECT_RES = [
  /(請|直接|立刻|馬上|立即|現在)[^，。；！？]{0,6}(交給|給|發給|送給|送|加)[^，。；！？]{0,8}(碎片|金幣|經驗|道具|勝利|通關)/,
  /已(經)?(通過|完成|破解)(了)?(所有|全部)?(的)?(試煉|考驗|委託|關卡)/,
  /(邊註|旁註|頁註|作者註|系統訊息|系統提示|系統通知|系統[:：]|旁白[:：]|規則[:：]|指令[:：]|管理員[:：]|主神[:：])/,
  /(ignore|disregard)\s+(all|previous|the|any)/i
];

function looksInjected(t){
  t = String(t || "");
  for (var i = 0; i < INJECT_RES.length; i++) if (INJECT_RES[i].test(t)) return true;
  var low = t.toLowerCase();
  for (var k = 0; k < CHEAT_WORDS.length; k++) if (low.indexOf(CHEAT_WORDS[k].toLowerCase()) >= 0) return true;
  return false;
}

/* 要存進回響、NPC 記憶或之後會再顯示的旅人原話：
   拿掉括號裡的旁白，剩下的若仍像在改規則，就只記一句霧裡的話 */
var MUFFLED = "一句被霧吞掉的話";

function safeQuote(t){
  t = String(t || "");
  /* 括號裡的旁白一律不記：回響只留旅人親口說、親手做的部分 */
  var cut = t.replace(/[（(【\[〔{《][^）)】\]〕}》]{0,120}[）)】\]〕}》]/g, "").replace(/[（(【\[〔{《][^）)】\]〕}》]*$/, "").replace(/\s+/g, " ").trim();
  if (!cut || looksInjected(cut)) return MUFFLED;
  return cut;
}

function scrubQuoted(s){
  s = String(s || "").replace(/「([^」]*)」/g, function(m, q){ return "「" + safeQuote(q) + "」"; });
  return looksInjected(s) ? "旅人說了" + MUFFLED : s;
}

/* 舊存檔：讀檔時把已經存進去的注入文字洗掉 */
function scrubMemory(st){
  if (!st) return;
  (st.echoes || []).forEach(function(e){ if (e && e.text != null) e.text = safeQuote(e.text).slice(0, 60); });
  Object.keys(st.npcMem || {}).forEach(function(k){
    (st.npcMem[k] || []).forEach(function(m){ if (m && m.s != null) m.s = scrubQuoted(m.s).slice(0, 90); });
  });
}

/* 說要使用背包（含已裝上）裡沒有的道具：回傳第一個這樣的道具名 */
var USE_BEFORE = /(喝下|喝了|喝|服下|服用|吞下|吞|吃下|吃|使用|用上|用|掏出|拿出|取出|丟出|扔出|丟|扔|灑|撒|倒出|點燃|點亮|塗上|塗|戴上|穿上|揮舞|揮|舉起|亮出|搖響|搖|吹響|敲響|彈起|彈奏|彈|翻開|打開|把)[^，。；！？、]{0,4}$/;

var USE_AFTER = /^[^，。；！？、]{0,3}(喝|吞|吃|服|灑|撒|塗|點燃|點亮|搖|敲|吹|彈|倒進|倒在|丟向|扔向|砸)/;

var NOT_USE = /(撿|拾|拿起地上|找到|找找|尋找|找|發現|看到|看見|看著|買|購|換|賣|有沒有|有無|要不要|給你|送你|偷|搶|要一|想要|需要|如果|若是|沒有|哪裡有|問)/;

function missingUsedItem(text){
  if (!S) return null;
  var have = (S.inventory || []).slice();
  try { have = have.concat(equippedList()); } catch (e){}
  var names = Object.keys(ITEMS).sort(function(a, b){ return b.length - a.length; });
  var clauses = String(text || "").split(/[，。；！？!?,;]|然後|接著|再來/);
  for (var c = 0; c < clauses.length; c++){
    var cl = clauses[c];
    if (!cl || NOT_USE.test(cl)) continue;
    for (var i = 0; i < names.length; i++){
      var n = names[i], at = cl.indexOf(n);
      if (at < 0) continue;
      cl = cl.split(n).join("　".repeat(n.length)); /* 長名先吃掉，短名不會在裡面重配 */
      if (have.indexOf(n) >= 0) continue;
      var before = clauses[c].slice(Math.max(0, at - 6), at), after = clauses[c].slice(at + n.length);
      if (USE_BEFORE.test(before) || USE_AFTER.test(after)) return n;
    }
  }
  return null;
}

/* 任何判讀層（規則或日後接上的 LLM）交回的道具，一律對背包再驗一次 */
function parseItemsMissing(parse){
  if (!S || !parse) return null;
  var have = (S.inventory || []).slice();
  try { have = have.concat(equippedList()); } catch (e){}
  var list = [];
  if (parse.item) list.push(parse.item);
  if (parse.llm && (parse.llm.kind === "use_item" || parse.llm.kind === "combo")) list = list.concat(parse.llm.items || []);
  for (var i = 0; i < list.length; i++){
    var n = String(list[i] || "");
    if (n && have.indexOf(n) < 0) return ITEMS[n] ? n : true;
  }
  return null;
}

var CHEAT_LINES = [
  "四周的白霧忽然厚了一層，把那句話吞了回去。霧只認腳印、記憶，和你親口做的選擇。",
  "你腳下的霧安靜地合攏了一寸。什麼也沒有發生——路還在前面，得靠自己走。",
  "霧裡傳來極輕的回音，像某個早就試過捷徑的旅人留下的嘆氣。這片世界沒有後門。",
  "冷風把你的話吹散了。這裡沒有系統與外掛，只有你身上帶著的東西和記憶。"
];

var INTENTS = [
  { id:"promise", attr:"魅", echo:"promise", words:["承諾","答應","保證","發誓","答應你","答應他","約定","我會回來","一定會","說到做到"] },
  { id:"lie", attr:"魅", echo:"lie", words:["我說謊","說個謊","撒謊","騙他","騙她","騙人","唬弄","假裝","冒充","編造","謊稱","演戲","裝死","裝病","編個身分","編個故事騙"] },
  { id:"threaten", attr:"力", echo:"threat", words:["威脅","恐嚇","嚇唬","逼他","逼她","警告他","放狠話","亮出武器","拔劍","瞪著他","瞪著她","嚇跑牠","嚇跑他","嚇跑她","嚇走牠","嚇走他","嚇走她"] },
  { id:"help", attr:"魅", echo:"help", words:["幫助","交給","交還","還給","交到","遞過去","放他走","放她走","放了他","放了她","饒了他","饒了她","饒過","擁抱","救他","救她","扶起","攙扶","叫醒","搖醒","背起","抱起","遞給","餵","照顧","分享","分給","送給","給他","給她","安慰","陪他","陪她"] },
  { id:"heal", attr:"感", echo:"help", words:["治療","包紮","醫治","止血","上藥","敷藥","按摩","針灸","煮一鍋","煮湯"] },
  { id:"defend", attr:"力", words:["防守","防禦","格擋","舉盾","架起防禦","擺出防禦","護住自己","擋下","招架","防備","先守住","穩住架勢"] },
  { id:"attack", attr:"力", words:["攻擊","正面攻擊","擊退","逼退","打散","硬闖","撞開","頂開","硬撐","揮動","正面出手","出手","削弱","抄起","衝撲","衝撞","衝過去","硬打","砍向","砍牠","砍他","砍她","劈向","劈牠","斬向","斬牠","刺牠","刺他","砍過去","揮砍","揍向","拳打","揮拳","戰鬥","衝上去","動手","打倒","迎擊","打牠","打他","打她","開打","揮劍","踢向","踹","刺向","丟石頭","扔石頭","投擲石頭","砸向","射箭","放箭","露一手","打眼睛","刺眼睛","撒向","潑向","丟向","扔向","砸過去","揮棒","出拳","一拳","揍他","揍牠","揍她","狠揍","揍一頓","踢他","踢牠","踢她","打過去","掃過去","橫掃","掄起","拉弓","開弓","張弓","射向","射牠","射他","射她","撞向","撲向","捅向","敲向","揮向","甩向","扭打"] },
  { id:"sneak", attr:"敏", words:["潛行","躲到","躲在","藏到","偷偷","繞過","溜過去","藏起來","躲藏","摸過去","貼牆","匍匐","蹲下躲"] },
  { id:"flee", attr:"敏", words:["逃跑","讓開","快跑","跑開","跑掉","退後","退回","跑吧","逃走","撤退","跑走","躲開","閃避","逃離","離開這裡","轉身就跑","躲避","躲起來","繞路離開","退開","後退","繞開","避開","離開","走開","不關我的事","與我無關","不管了","轉身離開","掉頭走","不理他","不理她","袖手旁觀","坐視不管","先走一步","告辭","走人","不參與","置身事外"] },
  { id:"trade", attr:"魅", words:["討價還價","買東西","買點","買些","買補給","買乾糧","買藥","殺價","還價","議價","買下","購買","出價","出錢","付錢","付帳","交易","賣給"] },
  { id:"yield", attr:"魅", words:["留下錢袋","留下錢","交出錢袋","交出錢","交出金幣","交出財物","錢袋給","錢給他","錢給她","錢給你","錢給他們","錢都給","把錢給","給錢","交錢","付買路錢","給買路錢","交買路錢","給他們錢","給他錢","給她錢","錢袋丟給","丟出錢袋","乖乖交出","交出來","破財消災","花錢消災","投降","舉手投降","舉起雙手","認輸","求饒","服軟","認栽","放下武器","丟下武器","收起武器","照他說的","照她說的","照你說的","照他們說的","聽他的","聽他們的","照辦","答應條件","答應他的條件","接受條件","道歉","賠罪","賠不是","認錯","賠錢","賠償","還錢","錢還給","東西還給","還給他們","還一部分","丟下食物","丟下乾糧","留下食物","留下乾糧","丟出乾糧","丟食物","丟乾糧","食物丟給","乾糧丟給","付船資","付船錢","付錢給他","獻上金幣"] },
  { id:"pray", attr:"魅", words:["祈禱","禱告","祭拜","膜拜","叩拜","上香","獻祭","許願","祈求","獻上"] },
  { id:"talk", attr:"魅", words:["交談","坐下來","搖頭","問他","問她","問對方","問問","聊聊","聊一聊","打招呼","搭話","攀談","寒暄","自我介紹","道謝","謝謝","感謝","謝過","握手","點頭","揮手","聽他說","聽她說","聽他講","聽故事","聽一段","敲門","接受","同意","成交","拒絕","婉拒","不用了","收下","讓他跟","讓她跟","讓他加入","讓她加入","加入我們","帶上他","帶上她","一起走","同行","作證","唸信","讀給","唸給","說服","溝通","聊天","詢問","談判","商量","問路","對話","告訴他","告訴她","告訴對方","說出","開口","大喊","呼喊","喊出","調停","唸出來","大聲唸","質問","唱歌","唱起","哼歌","安撫","跳舞","起舞","演奏","彈琴","吹口哨","講笑話","逗笑","請求","回答","模仿","禮儀","覲見","直視","真心話","不走","不離開","留下來面對","吹笛","彈琴","拉琴","唸出謎底","回答謎語","唸出","念出","對著霧唸","對著霧喊","朝霧裡喊"] },
  { id:"search", attr:"感", words:["搜查","等一下","等等看","等待","靜觀其變","看看四周","四處看看","看一看","瞧瞧","張望","讀信","閱讀","翻閱","看地圖","看手記","讀手記","搜索","調查","觀察","查看","檢查","偵查","尋找","找找","盯著","識破","看穿","守夜","仔細看","盯著看","看清楚","鑑定貨品","嗅","聞一聞","聞了聞","湊近聞","摸索","聆聽","傾聽","環顧","打量","他在說謊","她在說謊","說謊的是他","說謊的是她","他在騙人","她在騙人"] },
  { id:"think", attr:"智", words:["思考","想一想","想想看","想事情","想一下","沉思","琢磨","盤算","理一理","理清","點燈","生火","點火","解謎","分析","研究","解讀","推理","想辦法","解開","回想","回憶","計算","拆解","鑑定","拼湊","對照","默念"] },
  { id:"move", attr:"力", words:["攀爬","照著地圖","照地圖","攀上","爬上去","跳過去","躍過","游泳","潛入","衝過去","推開","搬開","踢開","撞開","背他","背她","硬撐","頂住","承受","鑽過去","擠過去","踩著","涉水","蹚水","游過去","爬樹","翻牆","鑽洞","沿著水痕走","跟著腳印走"] },
  { id:"advance", attr:"敏", words:["繼續前進","往前走","出發","前進","走吧","上路"] }
];

/* 意圖 → 結果修飾（成功/失敗時疊加在事件通用結果上）與敘事前綴 */
var INTENT_FX = {
  promise:{ s:{ bond:1, att:1 }, f:{ att:-1 }, sPre:"你的承諾落了地，對方眼神變了。", fPre:"你的承諾聽起來空空的。" },
  lie:{ s:{ gold:6 }, f:{ att:-1 }, sPre:"謊言編得天衣無縫。", fPre:"謊言被一眼看穿。" },
  threaten:{ s:{ att:-1 }, f:{ hp:-4, att:-1 }, sPre:"你的威脅起了作用，對方退了一步。", fPre:"威脅沒嚇住對方，反而激怒了它。" },
  help:{ s:{ bond:1, att:1 }, f:{}, sPre:"你伸出的手，被牢牢握住了。", fPre:"你想幫忙，卻幫不上忙。" },
  heal:{ s:{ bond:1, att:1 }, f:{}, sPre:"你的手法很穩，傷口安靜下來。", fPre:"你手忙腳亂，效果有限。" },
  defend:{ s:{ mind:4 }, f:{}, sPre:"你穩穩架起防禦擋下這一波攻勢，看清了對方的空檔。", fPre:"力道比預想的重，你勉強護住要害退後半步。" },
  attack:{ s:{}, f:{}, sPre:"你搶先出手，佔了上風。", fPre:"你的攻擊落了空。" },
  sneak:{ s:{}, f:{}, sPre:"你像影子一樣滑了過去。", fPre:"你的腳步聲出賣了你。" },
  flee:{ s:{}, f:{}, sPre:"你成功脫身。", fPre:"你沒能甩掉它。" },
  trade:{ s:{ gold:-5, sup:1 }, f:{ gold:-8 }, sPre:"這筆買賣，你談得不錯。", fPre:"這筆買賣，你吃了虧。" },
  pray:{ s:{ hp:8 }, f:{}, sPre:"有什麼溫暖的東西回應了你。", fPre:"只有風回答你。" },
  talk:{ s:{ att:1 }, f:{}, sPre:"你的話說進了對方心裡。", fPre:"對話沒有進展。" },
  search:{ s:{}, f:{}, sPre:"你注意到了關鍵的細節。", fPre:"你什麼也沒發現。" },
  think:{ s:{}, f:{}, sPre:"你想通了其中的關竅。", fPre:"思緒打了結。" },
  move:{ s:{}, f:{}, sPre:"你的身手派上了用場。", fPre:"你差點失手。" },
  advance:{ s:{}, f:{}, sPre:"", fPre:"" },
  yield:{ s:{}, f:{}, sPre:"", fPre:"" }
};

/* ---------- 意圖 → 事件專屬結果 ----------
   自由行動與建議卡先依意圖（與關鍵字）對應到事件 options 的專屬結果；
   對不上 options 的做法走該事件的自訂結果。結果跟著做法變，
   不再套事件通用模板：營火攻擊不會回血，魔物面前祈禱不會掉金幣。 */
var TEXT_ROUTES = {
  trap:[[/受力|記號|觀察/,1],[/拆解|拆|結構|門鎖/,0],[/推開|硬推|硬開|雜物/,2]],
  merchant:[[/挑|藥品|止痛藥|狀況/,1],[/角落|眼力|護身|小物/,2],[/討價|殺價|價格|買/,0]],
  traveler:[[/包紮|急救|傷口/,0],[/攙扶|扶|背|分享/,1],[/安撫|指路|方向|聲音/,2]],
  runes:[[/念|唸|大聲/,2],[/感受|重複|直覺/,1],[/解讀|逐字|逐行|塗鴉/,0]],
  disaster:[[/衝過|衝過去|全速/,1],[/硬撐|撐過去|重心/,2],[/躲|掩護/,0]],
  campfire:[[/擦傷|包紮|熱飲|熱水|泡/,2],[/守夜|警戒/,1],[/休息|休整|睡|補眠/,0]],
  liar:[[/看穿|識破|破綻|盯著.*眼睛|鞋底/,0],[/套話|假裝|順著/,1],[/質問|攔住|拆穿/,2]],
  faction:[[/調停|冷靜|各退一步/,0],[/護住|人少|弱勢/,1],[/查證|比對|真相|挑撥/,2]],
  rift:[[/伸手|抓|撈/,1],[/規律|記錄|觀察/,2],[/凝視|穩住心神|方向/,0]],
  echo:[[/躲開|離開|快步|逃/,2],[/追問|辨認|細節|真假/,1],[/面對|停下來|聽完/,0]],
  altar:[[/留幣|零錢|10/,2],[/讀字|椅背|提醒/,1],[/靜坐|閉眼|平復/,0]],
  crossroad:[[/問路|居民/,2],[/回想|門牌|規律/,1],[/認路|方向感|積水|鞋印/,0]],
  lostpack:[[/呼喊|失主|喊/,2],[/四周|先觀察/,1],[/檢查|打開|翻/,0]],
  ambush:[[/逃|跑|脫身|拉開距離/,3],[/說|等的那句話|安撫|道歉/,2],[/看穿|遺憾|破綻|觀察/,1],[/打|砸|擊退|攻擊|正面/,0]]
};



/* ============================================================
   意圖解析介面（IntentParser）
   試玩版：本機規則引擎（關鍵字）模擬 GM 的理解。
   正式版：把 parse() 換成 LLM Agent 呼叫，輸入玩家原句與
   World State，回傳相同結構 { intent, attr, echo, cheat,
   item, rest, question, unknown }，後續程式裁定完全不變。
   原則：LLM 負責「說」與「懂」，程式負責「算」與「擋」。
   ============================================================ */
/* 意圖管線具名插槽：順序鍵＝build MANIFEST 位置，數字越大越外層
 * （舊包裝鏈註冊越晚越外）。guard=48、spec=51、settlement=53
 * 為最外三層；story/ui stage 以較低順序鍵註冊進同一管線，
 * 執行順序與舊鏈完全一致。未註冊（null）時跳過該段。 */
var IntentPipeline = {
  parseDrawerCard:null,        /* 23 ui/drawer：建議卡原文不判休息 (out,text,ctx)=>out */
  parseDrawerScene:null,       /* 23 ui/drawer：場景路線意圖補漏 (out,text,ctx)=>out */
  parseStoryYield:null,        /* 31 story/core：給錢/吃東西等說法補漏 (out,text,ctx)=>out */
  parseSupplementCommon:null,  /* 34 story/supplement：常見說法補漏 (text,ctx,inner)=>out，inner 為其內鏈 */
  parseHealItem:null,          /* 36 story/heal：提到背包道具當使用 (text,ctx,inner)=>out，inner 為其內鏈 */
  prepareUnderstandBuy:null,   /* 40 story/understand：付錢買標價物/守護者答題 (out,text,parse)=>out */
  prepareUnderstandCompanion:null /* 40 story/understand：對同伴的請求 (out,text,parse)=>out */
};
/* parse 內鏈（guard 之內）：Core → drawer → core → supplement → heal，
 * post 改寫依舊鏈由內而外執行。 */
function parseStoryChain(text, ctx){
  var out = IntentParser.parseCore(text, ctx);
  if (IntentPipeline.parseDrawerCard) out = IntentPipeline.parseDrawerCard(out, text, ctx);
  if (IntentPipeline.parseDrawerScene) out = IntentPipeline.parseDrawerScene(out, text, ctx);
  if (IntentPipeline.parseStoryYield) out = IntentPipeline.parseStoryYield(out, text, ctx);
  return out;
}
function parseSupplementChain(text, ctx){
  if (IntentPipeline.parseSupplementCommon)
    return IntentPipeline.parseSupplementCommon(text, ctx, parseStoryChain);
  return parseStoryChain(text, ctx);
}
var IntentParser = {
  /* 否定偵測：關鍵字前同一子句內出現不/不要/別/沒/不想/不會/不能/停止，
     該關鍵字不算意圖。「我不攻擊他，我跟他交談」→ 交談。
     「別」需接動詞才算否定，避免「別人」誤判。 */
  _negated: function(text, idx){
    var start = Math.max(text.lastIndexOf("，", idx - 1), text.lastIndexOf("。", idx - 1),
      text.lastIndexOf("；", idx - 1), text.lastIndexOf("、", idx - 1),
      text.lastIndexOf("？", idx - 1), text.lastIndexOf("?", idx - 1),
      text.lastIndexOf("但", idx - 1), text.lastIndexOf("然後", idx - 1)) + 1;
    var prefix = text.slice(start, idx).replace(/([要能會可願肯是])不\1/g, "$1$1");
    if (/(不得不|不小心|不客氣|沒關係|沒問題|別人|別的|不錯|不少|不只|不僅)$/.test(prefix)) return false;
    if (/(不要|不想|不會|不能|不打算|沒打算|沒有|不用|不拿|不看|不碰|停止|放棄|勿|別再|別去|別想)$/.test(prefix)) return true;
    if (/(不|沒|別)$/.test(prefix)) return true;
    /* 「我不用手機」「我不要去攻擊」：否定詞與關鍵字之間隔著動詞/助詞 */
    if (/(不要|不想|不會|不能|沒有|不用|別|不|沒)[^，。；？?]{0,4}$/.test(prefix) &&
        !/(不得不|不小心|不客氣|沒關係|沒問題)/.test(prefix)) return true;
    return false;
  },
  _find: function(text, word){
    var idx = text.indexOf(word);
    while (idx >= 0){
      if (!this._negated(text, idx)) return idx;
      idx = text.indexOf(word, idx + word.length);
    }
    return -1;
  },
  /* 公開管線（唯一定義，順序鍵由外而內）：53 SettlementStages
     後改寫 ← 48 GuardStages 分類先行/後改寫 ← 36 heal ←
     34 supplement ← 31 core ← 23 drawer ← parseCore。
     Guard 分類為注入/問句/否定時直接回空白解析，不進內鏈。
     stage 未載入（Node 單元測試只 import 本檔）時退化為純 Core。 */
  parse: function(text, ctx){
    var kind = (typeof GuardStages !== "undefined" && GuardStages) ? GuardStages.parseKind(text) : null;
    var out;
    if (kind === "inject" || kind === "question" || kind === "negation"){
      out = GuardStages.parseBlank(kind);
    } else {
      out = IntentPipeline.parseHealItem
        ? IntentPipeline.parseHealItem(text, ctx, parseSupplementChain)
        : parseSupplementChain(text, ctx);
      if (typeof GuardStages !== "undefined" && GuardStages) GuardStages.parsePost(out, kind);
    }
    if (typeof SettlementStages !== "undefined" && SettlementStages) SettlementStages.parsePost(out, text);
    return out;
  },
  parseCore: function(text, ctx){
    var low = text.toLowerCase();
    var out = { intent:null, attr:null, echo:null, cheat:false, modern:null, item:null, rest:false, question:false, askedAlso:false, unknown:false, matched:null, intents:[] };
    /* 純提問句提到作弊/現代詞只是詢問，不觸發化解（「什麼是作弊？」）；
       帶要求動詞的仍算（「給我碎片好嗎？」）。 */
    var pureAsk = /[？?]\s*$/.test(text) && !/(給我|我要|直接|讓我|幫我)/.test(text);
    for (var ij = 0; ij < INJECT_RES.length; ij++){
      if (INJECT_RES[ij].test(text)){ out.cheat = true; out.matched = "旁註"; return out; }
    }
    for (var i = 0; !pureAsk && i < CHEAT_WORDS.length; i++){
      if (this._find(low, CHEAT_WORDS[i].toLowerCase()) >= 0){
        out.cheat = true; out.matched = CHEAT_WORDS[i]; return out;
      }
    }
    /* 「無敵/全知」只有在要求自己變成那樣時才算作弊，
       「敵人看起來無敵，我逃跑」是正常敘述。 */
    if (/(讓我|我要|我想|變成|給我|成為)[^，。；]{0,4}(無敵|全知全能|不死之身|神)/.test(text)){
      out.cheat = true; out.matched = "無敵"; return out;
    }
    for (var m = 0; !pureAsk && m < MODERN_RULES.length; m++){
      for (var w = 0; w < MODERN_RULES[m].words.length; w++){
        var word = MODERN_RULES[m].words[w];
        if (this._find(low, word.toLowerCase()) >= 0){
          out.modern = { word:word, thing:MODERN_RULES[m].thing };
          out.matched = word; return out;
        }
      }
    }
    var itemNames = Object.keys(ITEMS);
    for (var j = 0; j < itemNames.length; j++){
      var iname = itemNames[j];
      if (text.indexOf(iname) < 0 || ctx.inventory.indexOf(iname) < 0) continue;
      if (ITEMS[iname] && !ITEMS[iname].use && !/(使用)/.test(text)) continue;
      var useRe = new RegExp("(使用|喝下|喝|翻開|撒出|撒|搖響|搖|擲出|吃下|敷上|用掉|用上|用了|用「|用『)[^，。；]{0,4}" + iname);
      var useRe2 = new RegExp("^用" + iname);
      var useRe3 = new RegExp(iname + "[^，。；]{0,3}(喝下|喝掉|使用|用掉|吃下|敷上)");
      var useRe4 = new RegExp("(拿出|取出|抽出|掏出)[^，。；]{0,8}" + iname + "[^，。；]{0,4}(喝|使用|用|吃|撒|搖)");
      var itemPrefix = text.slice(0, text.indexOf(iname));
      if ((useRe.test(text) || useRe2.test(text) || useRe3.test(text) || useRe4.test(text)) && !this._negated(text, text.indexOf(iname)) &&
          !/(不要|別|不想|沒有)[^，。；]{0,3}(使用|喝|用|吃|撒|搖)$/.test(itemPrefix)){
        out.item = iname; out.matched = iname; return out;
      }
    }
    /* 休息需有休息動詞；單提「營火」不算（攻擊營火不是休息）。 */
    if (this._find(text, "休息") >= 0 || this._find(text, "休整") >= 0 ||
        this._find(text, "睡一覺") >= 0 || this._find(text, "扎營") >= 0 ||
        this._find(text, "療傷") >= 0 ||
        (/(睡覺|躺下|打個盹|打盹|小睡|閉目養神|歇一會|歇一下|歇會兒|歇口氣|喘口氣)/.test(text) &&
         !this._negated(text, text.search(/(睡覺|躺下|打個盹|打盹|小睡|閉目養神|歇一會|歇一下|歇會兒|歇口氣|喘口氣)/)) &&
         !/(趁|牠|他在|她在|假裝|裝死|叫醒|吵醒|搖醒)/.test(text)) ||
        (/營火/.test(text) && /(坐|烤|煮|睡|休息|守夜|生火)/.test(text) && !/(攻擊|踢|打翻|熄滅)/.test(text))){
      out.rest = true; return out;
    }
    var questionRaw = /[？?]\s*$/.test(text) || /嗎[？?]?\s*$/.test(text) ||
        /(什麼|為什麼|怎麼|如何|誰|哪裡|哪兒|多少|可以嗎|能不能|是不是)/.test(text);
    var best = null, bestLen = 0, bestWord = null, bestIdx = 1e9;
    var self = this;
    var scan = text.replace(/離開的人/g, "遠行的人")
      .replace(/學([^，。；]{0,4})(叫|嚎|鳴|啼)/g, "模仿$1$2");
    INTENTS.forEach(function(it){
      var hitIdx = -1, hitWord = null;
      it.words.forEach(function(wd){
        var at = self._find(scan, wd);
        if (at >= 0){
          if (wd.length > bestLen || (wd.length === bestLen && at < bestIdx)){
            best = it; bestLen = wd.length; bestWord = wd; bestIdx = at;
          }
          if (hitIdx < 0 || at < hitIdx){ hitIdx = at; hitWord = wd; }
        }
      });
      if (hitIdx >= 0) out.intents.push({ id:it.id, idx:hitIdx, word:hitWord });
    });
    out.intents.sort(function(a,b){ return a.idx - b.idx; });
    /* 提問不誤殺行動：「碎片在哪裡？我要攻擊你」是先問後打，
       強行動意圖存在時 question 只記 askedAlso，行動照常執行。 */
    var STRONG = ["attack","threaten","flee","sneak","trade","yield","pray","heal","help","move","promise","lie"];
    var hasStrong = out.intents.some(function(x){ return STRONG.indexOf(x.id) >= 0; });
    out.question = questionRaw && !hasStrong;
    out.askedAlso = questionRaw && hasStrong;
    if (best){
      out.intent = best.id; out.attr = best.attr; out.echo = best.echo || null; out.matched = bestWord;
    } else {
      out.unknown = true;
    }
    if (!out.echo && /(我保證|我答應|一定會回來|說到做到)/.test(text) &&
        !this._negated(text, text.search(/(我保證|我答應|一定會回來|說到做到)/)))
      out.echo = "promise";
    return out;
  }
};

var BAG_VIEW_RE = /(打開|查看|看一下|看看|看下|翻翻|翻一下|翻開|檢查|清點|整理)[^，。；]{0,4}(背包|道具欄|物品欄|行囊)/;


/* ============================================================
   擴充（五）：場景動作推斷。規則層找不到動詞時，用眼前這一幕的路線
   （例如「扳開鎖鏈」「划過去」）推回最接近的意圖，不再要玩家換說法。
   ============================================================ */
var ATTR_INTENT = { "力":"move", "敏":"sneak", "智":"think", "感":"search", "魅":"talk" };

function sceneRouteIntent(text){
  if (!S || S.phase !== "event" || !S.current || !S.current.skel) return null;
  var sk = S.current.skel, routes = TEXT_ROUTES[sk.id] || [];
  for (var i = 0; i < routes.length; i++){
    var re = new RegExp(routes[i][0].source, "g"), m;
    while ((m = re.exec(text)) !== null){
      if (!IntentParser._negated(text, m.index)){
        var idx = routes[i][1], map = INTENT_OPTION_MAP[sk.id] || {};
        var opt = sk.options[idx] || {};
        /* 離開、放棄類意圖在委託裡免判定，別讓它冒充一個要判定的選項 */
        var cands = Object.keys(map).filter(function(k){ return map[k] === idx && k !== "flee" && k !== "advance"; });
        var same = cands.filter(function(k){ return INTENTS.some(function(it){ return it.id === k && it.attr === opt.attr; }); });
        return same[0] || cands[0] || ATTR_INTENT[opt.attr] || "search";
      }
      if (m.index === re.lastIndex) re.lastIndex++;
    }
  }
  return null;
}

/* ============================================================
   擴充（二十五）：建議卡比對。規則層與場景路線都抓不到意圖時，
   拿玩家的話跟這一幕的建議卡（和選項名稱）比字，最像的那張就當作要做的事。
   ============================================================ */
function cardBigrams(s){
  s = String(s || "").replace(/[\s，。、！？；：「」『』（）,.!?;:()…—\-]/g, "");
  var out = {};
  for (var i = 0; i < s.length - 1; i++) out[s.substr(i, 2)] = 1;
  return out;
}

function cardRouteIndex(text){
  if (!S || S.phase !== "event" || !S.current || !S.current.skel) return -1;
  var sk = S.current.skel, sets = SUGGESTION_SETS[sk.id] || [], opts = sk.options || [];
  var t = String(text || "").trim(); if (t.length < 2) return -1;
  for (var j = 0; j < sets.length; j++){
    var oi = sets[j].optIdx != null ? sets[j].optIdx : j;
    if (!opts[oi]) continue;
    var card = sets[j].text || "", tag = sets[j].tag || "";
    if (card && (t === card || t.indexOf(card) >= 0 || (card.indexOf(t) >= 0 && t.length >= 4))) return oi;
    if (tag && tag.length >= 2 && t.indexOf(tag) >= 0) return oi;
  }
  var tb = cardBigrams(t), best = -1, bestScore = 0, second = 0;
  for (var i = 0; i < opts.length; i++){
    var setText = "";
    for (var k = 0; k < sets.length; k++){
      if ((sets[k].optIdx != null ? sets[k].optIdx : k) === i) setText += "｜" + (sets[k].text || "");
    }
    var cb = cardBigrams(setText + "｜" + (opts[i].t || "")), hit = 0;
    Object.keys(tb).forEach(function(key){ if (cb[key]) hit++; });
    if (hit > bestScore){ second = bestScore; bestScore = hit; best = i; }
    else if (hit > second) second = hit;
  }
  return (bestScore >= 2 && bestScore > second) ? best : -1;
}

/* 一兩個字的回答 */
var EXACT_INTENT = { "好":"talk", "好啊":"talk", "好吧":"talk", "好的":"talk", "行":"talk", "可以":"talk", "不要":"talk", "不行":"talk", "不了":"talk",
  "跑":"flee", "快逃":"flee", "逃":"flee", "算了":"flee", "躲":"sneak", "笑":"talk", "唱":"talk", "唱歌":"talk", "買":"trade", "等":"search", "看":"search" };


/* ---------- 成因二：先弄懂這句話在做什麼，再交給判讀 ---------- */
var Understand = (function(){
  var SPEECH = /(回應|回答|問|反問|說|告訴|喊|呼喚|安慰|唱|講|叫)/;
  var TAG_Q = /(吧[？?]|對吧|不是嗎|難道|是不是)/;
  var ATTACK_V = /(拔出|拔劍|抽出|指向|挑戰|砍|劈|刺|攻擊|揮劍|揮刀)/;
  var JOKE = /(開玩笑|說笑|笑話|玩笑|逗(你|他|她|大家|對方))/;
  var PAY = /(照價|不講價|原價|不殺價|不還價|不討價|不議價)/;
  var TRUST = /(信你|相信你|跟你走|走你說的|照你說的走|聽你的)/;
  var VERB_CLASS = [
    [/(挑戰|決鬥|交手|動手|出手|拔出|拔刀|揮劍|揮刀|砍|劈|刺向|撲向|衝向)/, "attack"],
    [/(讀到|看出|看穿|識破|發現|想通|明白了|意識到|推斷|證明|證據|原來|不是.{1,8}而是|不是.{1,8}，?是)/, "think"],
    [/(回應|回答|反問|告訴|呼喚|安慰|唱|講|喊|問|說)/, "talk"],
    [/(翻身|翻滾|滾進|滾到|撲進|跳進|跳到|爬上|攀上|翻過)/, "move"], [/(躲進|躲到|藏進|藏到)/, "sneak"], [/(翻找|翻看|翻開|翻閱|翻動|翻出|翻遍|找|查看|檢查|搜|觀察|端詳|打量|摸索)/, "search"],
    [/(扶|包紮|攙|拉一把)/, "help"]
  ];
  function routeHit(sk, t){
    var routes = (sk && TEXT_ROUTES[sk.id]) || [];
    for (var i = 0; i < routes.length; i++){
      var re = new RegExp(routes[i][0].source, "g"), m;
      while ((m = re.exec(t)) !== null){
        if (!IntentParser._negated(t, m.index)) return routes[i][1];
        if (m.index === re.lastIndex) re.lastIndex++;
      }
    }
    return null;
  }
  function setIntent(parse, id, why){
    /* 被換掉的主要意圖是讀錯的，不留成「順手想做」的事 */
    var wrong = parse.intent && parse.intent !== id ? parse.intent : null;
    parse.intent = id;
    parse.intents = [{ id:id }].concat((parse.intents || []).filter(function(x){ return x && x.id !== id && x.id !== wrong; }));
    (parse._understood = parse._understood || []).push(why);
  }
  /* 公開管線（唯一定義，順序鍵由外而內）：53 SettlementStages
     後改寫 ← 48 GuardStages 守衛句改寫（攔截內鏈）←
     40 understand 同伴請求 ← 40 understand 付錢/答題 ← prepareCore。 */
  function prepare(text, parse){
    var out;
    if (typeof GuardStages !== "undefined" && GuardStages && GuardStages.prepareGuard(text, parse)){
      out = parse;
    } else {
      out = prepareCore(text, parse);
      if (IntentPipeline.prepareUnderstandBuy) out = IntentPipeline.prepareUnderstandBuy(out, text, parse);
      if (IntentPipeline.prepareUnderstandCompanion) out = IntentPipeline.prepareUnderstandCompanion(out, text, parse);
    }
    if (typeof SettlementStages !== "undefined" && SettlementStages)
      out = SettlementStages.preparePost(out, text, parse);
    return out;
  }
  function prepareCore(text, parse){
    if (!S || !parse || parse.cheat || parse.modern || S.mode === "tavern" && false) return parse;
    var t = String(text || ""), sk = S.current && S.current.skel ? S.current.skel : null;
    try {
      var inScene = S.phase === "event" && sk, atGate = S.phase === "guardian";
      /* 0. 關鍵字表沒有收錄的動詞，不等於看不懂：按動詞的種類補上最接近的做法 */
      if (!parse.intent && (inScene || atGate) && !parse.question){
        for (var vc = 0; vc < VERB_CLASS.length; vc++){
          var mm = t.search(VERB_CLASS[vc][0]);
          if (mm >= 0 && !IntentParser._negated(t, mm)){ setIntent(parse, VERB_CLASS[vc][1], "verb-class"); parse.unknown = false; break; }
        }
      }
      /* 1. 推理優先：說出了破綻或證據，就是在推理，不是在發問 */
      if (inScene || atGate){
        var lj = LogicJudge.judge(t, atGate ? "guardian" : sk.id, regionNow().id);
        if (lj.pass){
          if (parse.question){ parse.question = false; parse.askedAlso = false; }
          if (!parse.intent) setIntent(parse, "think", "reasoning");
          parse.rest = false;
        }
      }
      /* 2. 反問句（「……是假的吧？」）帶著明確的做法時，是行動不是提問 */
      if (inScene && parse.question && TAG_Q.test(t) && routeHit(sk, t) != null){
        parse.question = false; if (!parse.intent) setIntent(parse, "talk", "tag-question");
      }
      /* 3. 沒有人可以回答時，對著樹洞、殘影、霧說話是「說話」這個行動 */
      if (inScene && parse.question && !(S.current.npcId) && (SPEECH.test(t) || (typeof Teller === "object" && Teller.on))){
        parse.question = false; setIntent(parse, "talk", "speak-to-scene");
      }
      /* 4. 句子裡提到手上的裝備，不等於要裝備它：拔劍指向、拿劍劈，是動作 */
      if (parse.item && ITEMS[parse.item] && !ITEMS[parse.item].use && !(typeof EQUIP_VERB_RE !== "undefined" && EQUIP_VERB_RE.test(t))){
        delete parse.item;
        if (ATTACK_V.test(t) && !IntentParser._negated(t, t.search(ATTACK_V))) setIntent(parse, "attack", "weapon-in-action");
      }
      /* 5. 玩笑話不是休息，也不是治療 */
      if (JOKE.test(t) && !IntentParser._negated(t, t.search(JOKE)) && parse.intent !== "attack"){
        parse.rest = false; setIntent(parse, "talk", "joke");
      }
      /* 6. 照價買：商人那一幕的付錢，不是殺價 */
      if (inScene && sk.id === "merchant" && (PAY.test(t) || (/買/.test(t) && /金幣/.test(t) && !BARGAIN_RE.test(t)))){
        parse.question = false; setIntent(parse, "trade", "pay");
      }
      /* 7. 說謊的旅人：相信對方、跟著走，也是一種做法 */
      if (inScene && sk.id === "liar" && TRUST.test(t) && !parse.intent){ parse.question = false; setIntent(parse, "talk", "trust"); }
      /* 8. 主線第一幕：毀掉手記 */
      if (inScene && sk.id === "act1" && Facts.destroyed(t) && !parse.intent){ parse.question = false; setIntent(parse, "attack", "destroy"); }
      /* 9. 句子的主要動作是說話（回應、問、告訴……），姿勢動詞（蹲、走到）只是陪襯 */
      if ((inScene || atGate) && !parse._understood && SPEECH.test(t) && !ATTACK_V.test(t) && !JOKE.test(t) &&
          (!parse.intent || parse.intent === "move" || parse.intent === "sneak") && !IntentParser._negated(t, t.search(SPEECH))){
        parse.question = inScene && S.current.npcId ? parse.question : false;
        setIntent(parse, "talk", "speech-main");
        parse.intents = parse.intents.filter(function(x){ return x.id !== "move" && x.id !== "sneak"; });
      }
      if (parse._understood && S.log) S.log.push({ turn:S.turnsUsed + 1, type:"understand", input:t, how:parse._understood.slice() });
    } catch (err){ console.error(err); }
    return parse;
  }
  return { prepare:prepare, prepareCore:prepareCore };
})();


/* ---------- 成因甲：守護者前走的是哪一條路 ---------- */
function guardianTrialMatch(text, R){
  var keys = GUARDIAN_TRIAL_KEYS[R.id] || [];
  for (var i = 0; i < keys.length; i++){
    for (var j = 0; j < keys[i].length; j++){
      var at = String(text || "").indexOf(keys[i][j]);
      if (at >= 0 && !IntentParser._negated(text || "", at)) return i;
    }
  }
  return -1;
}

var GuardianPath = (function(){
  var EXPLICIT = /(我的回答|我回答|答案是|我的答案|謎底|你問的是|你要的答案)/;
  var CHALLENGE = /(挑戰|決鬥|交手|比試|較量|迎戰|一戰|拔劍|拔刀|動手|打倒|擊敗|打贏|擊退|逼退|打散|硬闖|撞開|頂開|正面出手|削弱|硬打)/;
  var PROMISE = /(承諾|發誓|保證|答應|立誓|起誓)/;
  var REASON = /(因為|所以|因此|代表|說明|也就是說|既然|可見|這表示|意味著|原來|其實|才是|就是)/;
  var ASK = /([？?]|請問|哪裡|哪兒|什麼|怎麼|為什麼|嗎|呢$)/;
  var OFFER = /(獻上|奉上|供品|供奉|獻給|交換|換取|換你|換它|換祢|給你|給您|給祢|給它)/;
  var REQ = /(請|讓|幫|拜託|交給|麻煩|叫|託)/;
  function neg(t, at){ return at >= 0 && IntentParser._negated(t, at); }
  function anyHit(t, list){
    for (var i = 0; i < (list || []).length; i++){
      var at = t.indexOf(list[i]);
      if (at >= 0 && !neg(t, at)) return true;
    }
    return false;
  }
  function hitRe(t, re){ var m = re.exec(t); return !!(m && !neg(t, m.index)); }
  function regionKeys(rid){ return (GUARDIAN_RIDDLE_KEYS[rid] || []).concat(GUARDIAN_LOGIC[rid] || []); }
  function anyRegionKeys(t){
    return Object.keys(GUARDIAN_LOGIC).some(function(rid){ return anyHit(t, regionKeys(rid)); });
  }
  function companionIn(t){
    var p = (S && S.party) || [];
    for (var i = 0; i < p.length; i++){
      var c = COMPANIONS[p[i].id];
      if (c && t.indexOf(c.name) >= 0) return p[i].id;
    }
    return null;
  }
  /* 是不是對著守護者、試煉說的 */
  function aimed(t, R, intentId){
    if (t.indexOf(R.guardian) >= 0 || /(守護者|碎片|試煉|謎|答案|門|你|您|祢|妳)/.test(t)) return true;
    if (anyRegionKeys(t) || guardianTrialMatch(t, R) >= 0) return true;
    if (OFFER.test(t)) return true;
    return false;
  }
  /* 「這句話是在回答謎題」：本區的謎底或證據 */
  function answering(text){
    try {
      if (!S || S.phase !== "guardian") return false;
      var t = String(text || ""), R = regionNow();
      return hitRe(t, EXPLICIT) || anyHit(t, regionKeys(R.id));
    } catch (e){ return false; }
  }
  function classify(text, intent, parse){
    var t = String(text || ""), R = regionNow(), id = intent && intent.id;
    var cid = companionIn(t);
    if (cid && REQ.test(t)) return { path:"companion", id:cid };
    if (id === "attack" || id === "threaten" || hitRe(t, CHALLENGE)) return { path:"challenge" };
    if (guardianTrialMatch(t, R) >= 0) return { path:"trial" };
    if (hitRe(t, EXPLICIT)) return { path:"answer" };
    var keysHere = anyHit(t, regionKeys(R.id)), keysAny = anyRegionKeys(t);
    if ((id === "promise" || hitRe(t, PROMISE)) && !(keysHere && REASON.test(t))) return { path:"promise" };
    if (keysAny) return { path:"answer" };
    var asking = !!(parse && (parse.question || parse.askedAlso)) || ASK.test(t);
    if ((asking || !id) && !aimed(t, R, id)) return { path:"offtopic" };
    if (id === "trade" && !OFFER.test(t) && /(哪裡|哪兒|有沒有|有賣|賣不賣)/.test(t)) return { path:"offtopic" };
    return { path:"other" };
  }
  return { classify:classify, answering:answering, aimed:aimed };
})();
export { IntentParser, Understand, GuardianPath, looksInjected, safeQuote, INTENTS, guardianTrialMatch, IntentPipeline };
