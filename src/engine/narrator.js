/* 純規則：離線敘事組裝、新版世界觀結果文字與結局計分素材。禁止 DOM。 */
import { REGIONS } from '../data/regions.js';

var ECHO_LABEL = { promise:"承諾", lie:"謊言", threat:"威脅", help:"善意", word:"話語" };

function recordEcho(type, text, npcId){
  var e = { type:type, text:safeQuote(text).slice(0, 60), region:regionNow().name, turn:S.turnsUsed + 1, npcId:npcId || null };
  S.echoes.push(e);
  if (!S._pendingEchoes) S._pendingEchoes = [];
  S._pendingEchoes.push(e);
  S.log.push({ turn:S.turnsUsed + 1, type:"echo", echo:e });
  if (npcId) npcRemember(npcId, "旅人對我" + ({ promise:"承諾", lie:"說了謊", threat:"放了狠話", help:"伸出援手" }[type] || "說") + "：「" + e.text.slice(0, 30) + "」");
  return e;
}

function echoReference(whoName){
  if (!S.echoes || !S.echoes.length) return null;
  var e = S.echoes[S.echoes.length - 1];
  var key = e.type + "|" + e.turn + "|" + e.text;
  if (S._echoRefKey === key) return null;
  S._echoRefKey = key;
  var who = whoName || "對方";
  var pre = {
    promise:"「你答應過的事，我在" + e.region + "就聽見風聲了。」" + who + "看著你，「在霧裡，說出口的話很重。」",
    lie:"「別隨口編理由。」" + who + "壓低聲音，「你在" + e.region + "說過的那句謊，這裡也有人記得。」",
    threat:"「你的脾氣傳得很快。」" + who + "沒有退，「" + e.region + "那邊的人，都聽過你的口氣。」",
    help:"「聽說你在" + e.region + "幫過人。」" + who + "的眼神柔和了一分，「在這片霧裡肯伸手的人不多。」",
    word:"「你在" + e.region + "說過的話，霧傳到這邊來了。」" + who + "多看了你一眼。"
  }[e.type] || "";
  return pre || null;
}

function mergeEff(base, extra, pre){
  var out = {};
  Object.keys(base || {}).forEach(function(k){ out[k] = base[k]; });
  Object.keys(extra || {}).forEach(function(k){
    if (k === "text") return;
    out[k] = (out[k] || 0) + extra[k];
  });
  out.text = (pre ? pre : "") + (base && base.text ? base.text : "");
  return out;
}

function customOutcome(sk, intentId){
  var id = sk.id;
  function C(attr, dc, s, f){ return { attr:attr, dc:dc + 1 + affixDcMod(), sEff:s, fEff:f, custom:true }; }
  var T = {
    ambush:{
      pray:C("魅",13,{ mind:4, text:"你閉眼穩住呼吸低聲安撫自己，{creature}在霧裡盤旋幾圈，終究沒能鑽進你的心防。" },
                    { hp:-6, mind:-8, text:"低語聲越逼越近，{creature}撞開你的防備，你連退數步。" }),
      talk:C("魅",12,{ mind:6, reaction:"mend", text:"你放慢聲音對{creature}說出它一直在等的那句回應，扭曲的黑影頓住，漸漸散回白霧。" },
                    { hp:-5, mind:-8, text:"{creature}沒聽進去，反覆的責怪聲震得你太陽穴發痛。" }),
      promise:C("魅",12,{ bond:1, mind:4, reaction:"face", text:"你向它承諾會記住這份遺憾，{creature}的低語漸漸平息，讓出了去路。" },
                    { hp:-5, mind:-7, text:"你的話太輕，{creature}沒有退讓，反倒猛撲上來。" }),
      lie:C("魅",13,{ text:"你故作鎮定轉移它的注意，趁執念鬆動的一瞬脫身離開。" },
                    { hp:-7, mind:-6, text:"謊話激怒了這團執念，黑影狠狠撞上你的肩膀。" }),
      help:C("魅",12,{ bond:1, mind:4, reaction:"mend", text:"你試著順著它的執念安撫情緒，{creature}終於停止躁動，退進霧裡。" },
                    { hp:-5, mind:-6, text:"它已經聽不進好意，撲上來刮傷了你的手臂。" }),
      heal:C("智",12,{ hp:8, text:"你邊退邊先替自己止血穩住呼吸，趁{creature}遲疑時拉開距離。" },
                    { hp:-6, mind:-4, text:"低頭包紮那半秒破綻太大，你被霧影狠狠撞翻。" }),
      trade:C("魅",13,{ gold:-5, text:"你順手把亮閃閃的零錢丟向遠處製造聲響，引開{creature}後迅速離開。" },
                    { hp:-7, mind:-5, text:"{creature}根本不在乎零錢，直接朝你撞了過來。" }),
      flee:C("敏",11,{ reaction:"evade", text:"你轉身全速衝進白霧甩開了{creature}，但身後屬於你自己的夢魘似乎又近了一分。" },
                    { hp:-8, mind:-6, text:"你慢了半拍，被{creature}撞得踉蹌跌倒，好不容易才甩開。" })
    },
    trap:{
      pray:C("魅",12,{ text:"你穩住呼吸仔細聽結構發出的細微聲響，趁鐵絲鬆弛那一瞬側身鑽過去。" },
                    { hp:-5, text:"雜物突然滑落，擦傷了你的小腿。" }),
      talk:C("魅",12,{ text:"你邊念著步驟邊替自己定神，一步步挪開鬆動的板子穿了過去。" },
                    { hp:-6, text:"一塊木板突然崩開，砸得你狼狽退回。" }),
      lie:C("魅",12,{ text:"你先丟了一塊石頭試探最危險的卡榫，等它彈開後輕鬆穿過。" },
                    { hp:-7, text:"石頭震塌了整排雜物，碎塊砸在你的腳邊。" }),
      help:C("力",12,{ bond:1, text:"你把最危險的鐵條搬到一旁卡穩，順手替後面經過的旅人清出一條縫。" },
                    { hp:-7, text:"鐵架比想像中沉，搬動時拉傷了肩膀。" }),
      heal:C("智",11,{ hp:8, text:"你先在障礙前喘口氣把小傷包好，再慢慢找空隙擠過去。" },
                    { hp:-4, text:"你耽擱得太久，雜物又滑下來一層。" }),
      flee:C("敏",11,{ text:"你退回去改走旁邊繞遠的通道，毫髮無傷。" },
                    { hp:-5, text:"繞路那邊也堆滿碎磚，你不小心絆了一跤。" })
    },
    merchant:{
      attack:C("力",13,{ att:-2, text:"你掀翻了林姐的折疊桌。她冷著臉把貨一捲：「這位客人，以後別來了。」" },
                    { hp:-6, att:-2, text:"林姐抄起防身折疊棍把你擋開，貨包一件都沒少。" }),
      threaten:C("力",12,{ att:-2, text:"你放了狠話，林姐眉頭都沒皺，直接把價錢翻倍，你只好空手離開。" },
                    { att:-1, text:"林姐根本不吃這套，低頭繼續整理帳本。" }),
      lie:C("魅",13,{ gold:10, att:-1, text:"你編了個熟客名義把價錢壓了下來，林姐半信半疑成交了，眼神卻把你記牢。" },
                    { gold:-10, att:-1, text:"林姐一眼看穿你在瞎掰，反手多收了你的錢。" }),
      sneak:C("敏",13,{ item:"醫療繃帶", att:-1, text:"你趁林姐轉身記帳順走一卷醫療繃帶，心跳快得要命。" },
                    { gold:-12, att:-2, text:"林姐一把按住你的手腕：「手腳不乾淨，照雙倍賠。」" }),
      help:C("魅",11,{ att:1, bond:1, sup:1, text:"你幫林姐把歪掉的折疊桌腳卡穩，她順手塞給你一份補給：「謝了，這份算請你。」" },
                    { text:"你越幫越亂，貨掉了一地，林姐嘆口氣揮手讓你別忙了。" }),
      heal:C("智",11,{ att:1, sup:1, text:"你幫林姐貼好被鐵框刮破的手指，她挑眉一笑，分了你一份乾糧。" },
                    { text:"林姐擺擺手：「小傷，別耽誤整理貨。」" }),
      promise:C("魅",12,{ att:1, sup:1, text:"你答應下次帶她找的實用品來換，林姐先賒了一份補給給你。" },
                    { att:-1, text:"林姐搖頭：「霧裡見不到明天，只收現錢。」" }),
      talk:C("魅",11,{ att:1, flag:"insight", text:"你跟林姐聊起前方的地區，她難得說了幾句實在提醒，省了你不少彎路。" },
                    { att:-1, text:"林姐只顧著盤點東西，沒透露多少有用的消息。" }),
      flee:C("敏",10,{ text:"你擺擺手離開舊物攤，什麼也沒買。" },
                    { text:"你走得太急撞到桌腳，道完歉才離開。" })
    },
    ferry:{
      attack:C("力",13,{ att:-2, text:"你剛想動手，雨棚裡的細雨忽然靜了一瞬。江萊收起笑意擋在小滿身前，語氣還是溫和卻不容靠近：「這裡不歡迎鬧事的客人。」" },
                    { mind:-8, att:-2, text:"你莫名覺得手腳發沉根本使不上力，只聽見雨聲放大得震耳，只好退回霧裡。" }),
      threaten:C("力",12,{ att:-2, text:"你試著逼問真相，江萊只是笑著搖頭替你倒茶：「旅人累壞了吧，喝口熱的歇歇。」什麼也問不出來。" },
                    { att:-1, mind:-4, text:"小滿皺眉停下毛筆，江萊把茶杯往旁收開，沒有再搭話。" }),
      talk:C("魅",10,{ att:1, mind:10, text:"你坐在雨棚下和江萊、小滿聊起平常的夏天。江萊總是笑著附和，偶爾把紙裁歪又被小滿念兩句，渡口安靜得讓人幾乎忘了外面的霧。" },
                    { mind:6, text:"兩人聊得自然，你在雨聲裡稍微喘過一口氣。" }),
      search:C("感",13,{ clue:"ledger", item:"灰色舊帳本", flag:"insight", text:"你留心掃過雨棚底下，在木箱角落翻出一本灰色舊帳本，最後一行寫著：「這筆，不用還了。我等過了。」" },
                    { text:"你四處打量，只注意到雨彷彿只落在渡口這一小塊地方，箱子被江萊的鞋尖擋住了。" }),
      flee:C("敏",10,{ text:"你朝兩人點頭道別，轉身走回白霧。身後的細雨聲卻久久沒有散去。" },
                    { text:"你走得匆忙，差點踩進雨棚邊的水窪。" })
    },
    traveler:{
      attack:C("力",11,{ bond:-1, text:"你對受困的旅人動了手，對方驚恐地往後爬開躲進霧裡。" },
                    { bond:-1, hp:-4, text:"對方拚命把你推開，你反而摔了一跤。" }),
      threaten:C("力",11,{ bond:-1, gold:6, text:"你逼對方交出零錢，對方發抖著照做了，可霧似乎變得更冷。" },
                    { bond:-1, text:"對方縮成一團不肯交出東西，氣氛僵得難受。" }),
      lie:C("魅",12,{ bond:-1, text:"你隨口指了個假方向打發對方，心裡不太踏實。" },
                    { text:"對方看穿你在敷衍，默默把頭低了下去。" }),
      promise:C("魅",11,{ bond:1, reaction:"mend", text:"你答應會記住路標回頭接應，對方眼裡總算有了點神采。" },
                    { text:"對方苦笑一下，沒敢真的相信。" }),
      trade:C("魅",12,{ sup:1, gold:-8, text:"你花點零錢買下對方多帶的乾糧，兩邊各取所需。" },
                    { text:"對方搖頭：「這份乾糧是我唯一的底氣。」" }),
      flee:C("敏",10,{ reaction:"evade", text:"你裝作沒看見快步離開，身後的求助聲追了你好一段路。" },
                    { text:"你走太快差點扭到腳踝。" })
    },
    echo:{
      attack:C("力",12,{ reaction:"rewrite", text:"你衝過去想打散眼前的身影，拳頭卻只穿過一片冷霧，四周只剩你的喘息聲。" },
                    { mind:-8, text:"拳頭落空的瞬間，熟悉又刺痛的記憶反撲上來，讓你頭暈目眩。" }),
      talk:C("魅",12,{ clue:"echo", bond:1, reaction:"face", text:"你停下來把心裡話說出口，霧裡的輪廓安靜了一瞬，緩緩淡去。" },
                    { mind:-6, text:"話說到一半卡在喉嚨，那股愧疚感又重了幾分。" }),
      flee:C("敏",10,{ reaction:"evade", text:"你轉身加快腳步離開，但身後那道聲音好像離得更近了。" },
                    { mind:-5, reaction:"evade", text:"你急著躲開，腳下拌了一跤，腦海裡還是那個聲音。" })
    },
    campfire:{
      attack:C("力",11,{ bond:-1, text:"你煩躁地踹翻了桌上的東西，好好的避風角沒法歇了。" },
                    { hp:-4, text:"熱水潑出來燙紅了你的手背。" }),
      talk:C("魅",11,{ hp:8, mind:12, text:"你在安靜的角落裡自言自語把思緒理了一遍，胸口的悶氣散掉不少。" },
                    { mind:4, text:"你喃喃念了半天，只稍微冷靜了一點。" }),
      flee:C("敏",10,{ text:"你沒停留，收起背包繼續往霧深處走。" },
                    { hp:-3, text:"摸黑趕路時不小心撞上桌角。" })
    },
    liar:{
      help:C("魅",11,{ att:1, bond:1, text:"你看出{npcName}其實也在霧裡慌了神，主動搭了把手，對方終於說了真話。" },
                    { text:"對方以為你好騙，笑容更敷衍了。" }),
      promise:C("魅",12,{ att:1, bond:1, text:"你答應不追究先前亂帶路的事，{npcName}鬆了口氣，把正確方向說了出來。" },
                    { att:-1, text:"{npcName}沒信你的保證，轉身溜進霧裡。" }),
      flee:C("敏",10,{ text:"你懶得理會{npcName}，直接走開。" },
                    { hp:-4, text:"你還是不小心拐進對方指的死巷，多繞了一圈。" }),
      trade:C("魅",12,{ gold:-10, att:1, text:"你付了帶路費，{npcName}這回倒是老老實實帶你抄了近路。" },
                    { gold:-10, att:-1, text:"收了錢後，{npcName}指的還是條繞遠的死路。" })
    },
    faction:{
      attack:C("力",13,{ att:-2, bond:-1, text:"你直接動手把最吵的那個拉開，兩邊人馬一時都被嚇住散開，氣氛卻變得冰冷。" },
                    { hp:-9, att:-2, bond:-1, text:"兩邊一起推你出去，混戰裡你挨了好幾下。" }),
      flee:C("敏",11,{ text:"你趁亂從側邊繞開這群爭執的人。" },
                    { hp:-5, text:"繞開時還是被推擠的人群撞了一下。" }),
      heal:C("智",11,{ bond:1, att:1, reaction:"mend", text:"你先替推擠中擦傷的人包紮，大家火氣跟著降下來，衝突慢慢散了。" },
                    { hp:-4, text:"你剛蹲下就被人撞歪了。" })
    },
    rift:{
      talk:C("魅",12,{ clue:"rift", mind:6, text:"你對著現實縫隙輕聲念出自己現在的名字與日期，光縫安靜下來，讓你重新記起醒著的感覺。" },
                    { mind:-5, text:"縫隙裡傳來模糊雜音，聽得人眼眶發熱卻記不清。" }),
      flee:C("敏",10,{ text:"你別開眼走開，光縫很快在背後合攏。" },
                    { mind:-4, text:"你想移開視線，房間裡的燈光卻像刻在眼底一樣久久不散。" })
    }
  };
  if (T[id] && T[id][intentId]) return T[id][intentId];
  var G = {
    attack:C("力",12,{ text:"你抄起手邊能用的東西正面硬碰，硬生生把眼前局面壓了下去。" },
                    { hp:-8, text:"你出手太急反而吃了虧，手臂還在發麻。" }),
    search:C("感",11,{ flag:"insight", text:"你仔細掃過現場的每處細節，終於看懂了關鍵所在。" },
                    { text:"霧把最關鍵的那一角蓋住了，你沒能看清。" }),
    think:C("智",12,{ flag:"insight", text:"你冷靜下來把看到的線索串在一起，立刻有了對策。" },
                    { text:"思緒一時打了結，只好先硬著頭皮往前。" }),
    talk:C("魅",12,{ bond:1, text:"你的語氣平穩真誠，緊繃的氣氛一點點鬆了下來。" },
                    { text:"話落進白霧裡，沒有換來回應。" }),
    pray:C("魅",12,{ mind:8, text:"你閉上眼深呼吸定下心神，總算穩住了眼前的局面。" },
                    { text:"只有潮濕的冷風吹過耳邊。" }),
    flee:C("敏",11,{ text:"你抓準空隙脫身拉開距離，先把命保住再說。" },
                    { hp:-6, text:"你慢了半拍，退開時擦傷了肩膀。" }),
    sneak:C("敏",12,{ text:"你壓低腳步貼著邊角悄悄繞過去，沒驚動任何動靜。" },
                    { hp:-6, text:"腳下踩到碎物發出脆響，暗處立刻有了反應。" }),
    help:C("魅",11,{ bond:1, reaction:"mend", text:"你伸手幫了一把，眼前的局面跟著溫和起來。" },
                    { text:"你想幫忙卻沒抓準時機，只能看著對方搖頭。" }),
    promise:C("魅",12,{ bond:1, text:"你認認真真許下承諾，對方第一次抬頭正眼看你。" },
                    { text:"承諾聽起來太輕，對方沒有回應。" }),
    lie:C("魅",12,{ gold:6, text:"你面不改色圓過去，順利全身而退。" },
                    { bond:-1, text:"話裡的漏洞太明顯，氣氛瞬間冷了下來。" }),
    threaten:C("力",12,{ bond:-1, text:"你沉下臉放了狠話，對方遲疑著退了半步。" },
                    { hp:-5, bond:-1, text:"強硬的語氣反倒激怒了對方。" }),
    trade:C("魅",12,{ gold:-8, sup:1, text:"你花零錢換到一份實用的補給，背包踏實了一點。" },
                    { gold:-8, text:"這筆交換你吃了點虧，臉色不太好看。" }),
    heal:C("智",11,{ hp:10, text:"你俐落地處理好傷口，疼痛退了不少。" },
                    { text:"手邊工具不足，傷口只草草止了血。" }),
    move:C("敏",12,{ text:"你穩住重心俐落穿過了眼前這段阻礙。" },
                    { hp:-7, text:"腳下一滑摔得不輕，半天才爬起來。" })
  };
  return G[intentId] || G.think;
}

function outcomeForIntent(sk, intentId, text){
  if ((intentId === "attack" || intentId === "threaten") &&
      ["faction","merchant","traveler","echo","altar","campfire","rift","runes","disaster","crossroad","lostpack","ferry"].indexOf(sk.id) >= 0){
    var cc = customOutcome(sk, intentId);
    cc.label = sk.name + " · 自由行動";
    return cc;
  }
  if (intentId === "flee" && sk.id === "ambush"){
    var cf = customOutcome(sk, "flee");
    cf.label = sk.name + " · 自由行動";
    return cf;
  }
  var routes = TEXT_ROUTES[sk.id] || [];
  var optIdx = null;
  for (var i = 0; i < routes.length; i++){
    var re = new RegExp(routes[i][0].source, "g"), m;
    while ((m = re.exec(text || "")) !== null){
      if (!IntentParser._negated(text || "", m.index)){ optIdx = routes[i][1]; break; }
      if (m.index === re.lastIndex) re.lastIndex++;
    }
    if (optIdx !== null) break;
  }
  if (optIdx === null && INTENT_OPTION_MAP[sk.id] && INTENT_OPTION_MAP[sk.id][intentId] != null)
    optIdx = INTENT_OPTION_MAP[sk.id][intentId];
  if (optIdx !== null && sk.options[optIdx]){
    var opt = sk.options[optIdx];
    return { attr:opt.attr, dc:eventDc(opt), sEff:opt.s, fEff:opt.f,
             label:opt.t, optionIdx:optIdx };
  }
  var c = customOutcome(sk, intentId);
  c.label = sk.name + " · 自由行動";
  return c;
}

/* 地區之魘（頭目戰）：打 / 看穿 / 說 / 逃 四種風格 */
function guardianOutcome(intentId, R){
  function C(attr, dc, s, f){ return { attr:attr, dc:dc + 1, sEff:s, fEff:f }; }
  var G = R.guardian;
  var T = {
    talk:C("魅",13,{ bond:1, mind:8, gold:10, reaction:"mend", text:"你穩住聲音說出它一直在等的那句回應。" + G + "停下動作，緊繃的執念一寸寸化開，露出了往前的路。" },
                   { hp:-5, mind:-8, text:G + "沒有停下來，你的話被反覆的低語蓋住——但也聽清了它真正卡住的那句。" }),
    promise:C("魅",13,{ bond:2, mind:6, gold:10, reaction:"face", text:"你的話落了地，" + G + "沉默半晌，讓開了被濃霧封死的出口。" },
                   { hp:-5, mind:-7, text:"你的承諾沒能觸到它的執念，低語再次壓了上來。" }),
    attack:C("力",14,{ gold:12, reaction:"rewrite", text:"你抄起隨身道具正面硬砸上去，生生震散了" + G + "最厚那層黑霧。出口終於顯露出來。" },
                   { hp:-12, mind:-5, text:G + "反撲的力道比想像中重，你被撞退數步，手臂發麻。" }),
    threaten:C("力",14,{ gold:10, bond:-1, reaction:"rewrite", text:"你強硬逼退了" + G + "的氣勢，趁執念晃動那一瞬衝過出口。" },
                   { hp:-10, mind:-6, bond:-1, text:"你的狠話反而激起更猛烈的罪惡感反撲，把你震退數步。" }),
    search:C("感",13,{ bond:1, mind:8, gold:10, reaction:"face", text:"你抓住了這座地區裡留下的證據，一語道破" + G + "背後的遺憾。黑霧瞬間散開，讓出了出口。" },
                   { hp:-4, mind:-9, text:"線索還差最後一塊，你被翻湧的低語逼退，但看清了更多破綻。" }),
    think:C("智",13,{ bond:1, mind:8, gold:10, reaction:"face", text:"你把地區裡看見的細節一條條對上，冷靜點破" + G + "不肯放手的理由。執念應聲瓦解。" },
                   { hp:-4, mind:-9, text:"推理在最後一步打結，低語灌進耳膜，你退回原點重新整理思緒。" }),
    pray:C("魅",13,{ bond:1, mind:10, gold:10, text:"你定下心神溫聲安撫，" + G + "的躁動漸漸平息，白霧往兩側散開。" },
                   { mind:-7, text:"單純的安撫還不夠，你得說出它真正卡住的結。" }),
    help:C("魅",13,{ bond:2, mind:8, gold:10, reaction:"mend", text:"你順著" + G + "反覆重複的動作替它收了尾。黑霧裡像傳來一聲輕嘆，路開了。" },
                   { hp:-5, mind:-6, text:"你還沒靠近就被排斥出來，得換個切入點。" }),
    heal:C("智",13,{ bond:1, hp:6, mind:6, gold:10, text:"你冷靜穩住自己與四周的混亂，一步步拆解了這場重演的死結。" },
                   { hp:-6, mind:-5, text:"雜音太吵，你的手被震開了。" }),
    lie:C("魅",15,{ gold:14, bond:-1, reaction:"rewrite", text:"你順著它的執念編了個讓它安心的假答案，" + G + "緩緩讓開路，只是背後一陣發涼。" },
                   { hp:-8, mind:-9, bond:-1, text:G + "立刻聽出你在敷衍，執念猛地反撲把你撞退。" }),
    sneak:C("敏",14,{ gold:10, reaction:"evade", text:"你趁執念重演到間隙時貼牆鑽過出口，沒正面硬碰。" },
                   { hp:-9, mind:-5, text:G + "封死了側邊的縫隙，把你硬逼回原地。" }),
    trade:C("魅",13,{ gold:-15, bond:1, text:"你留下身旁實用的小物件替它補上缺口，" + G + "終於停住，讓開通道。" },
                   { gold:-15, mind:-6, text:"東西不夠，執念紋絲不動。" }),
    move:C("敏",14,{ gold:10, text:"你抓準重演卡頓的那半秒衝出封鎖線，脫離了這隻魘的範圍。" },
                   { hp:-9, text:"腳下一滑沒衝過去，重重摔回原地。" })
  };
  return T[intentId] || T.talk;
}

function guardianTrialOutcome(text, R){
  var idx = guardianTrialMatch(text, R);
  if (idx < 0 || !R.trial || !R.trial[idx]) return null;
  var tr = R.trial[idx];
  var react = tr.style === "hit" ? "rewrite" : (tr.style === "see" ? "face" : (tr.style === "say" ? "mend" : null));
  return { attr:tr.attr, dc:tr.dc + 1, trial:tr.t,
    sEff:{ bond:1, mind:8, gold:10, reaction:react,
      text:"你用「" + tr.t + "」正面應對" + R.guardian + "。執念撐到極限終於散開，這座地區的出口就在眼前。" },
    fEff:{ hp:-6, mind:-7,
      text:"這一下沒能瓦解" + R.guardian + "的執念，你被震退半步，但已經看懂了它反覆卡住的節奏。" } };
}

/* ---------- 開局編織 / 現代旅人穿越開場 ---------- */
function traitNames(){ return S.traits.map(function(x){ return "〈" + x.name + "〉"; }).join("、").replace(/^〈無名旅人〉$/, "還沒摸清"); }

function wovenOpening(){
  var R = regionNow();
  var ident = (typeof identityById === "function") ? identityById(S.identity) : { name:"現代人", skill:{ name:"直覺", desc:"" } };
  var card = (typeof echoCardById === "function") ? echoCardById(S.echoCard) : { name:"未接來電", quote:"" };
  var cross = (typeof crossingById === "function") ? crossingById(S.crossing) : { opening:"你一睜眼，四周已經被白霧包圍。" };
  var reverseNote = card.reverse
    ? "霧在你心裡翻找了很久，卻沒找到你自己的遺憾——把你拉進來的，恐怕是某個對你抱著愧疚的人。"
    : "你手裡緊握著一張像舊票根似的回響卡：〈" + card.name + "〉——「" + card.quote + "」。";
  return cross.opening + "\n你是" + S.charName + "，一名普通的" + ident.name +
    "（技能〈" + (ident.skill ? ident.skill.name : "") + "〉）。這裡沒有劍與魔法，能靠的只有你的身分、隨身帶進來的東西，和清醒的記憶。" +
    reverseNote + "前方白霧退開一角，露出「" + R.name + "」的輪廓——那是某個留下來不肯走的人沉澱下來的夢魘。";
}

function bgReferenceLine(npc){
  return "「" + S.charName + "？」" + npc.name + "抬眼打量了你一下，「剛掉進這片霧沒多久吧？看你身上的東西還帶著外頭的氣味。」";
}

function pendingItemReference(){
  if (!S._usedItems || !S._usedItems.length) return null;
  var idx = S._itemRefIdx || 0;
  if (idx >= S._usedItems.length) return null;
  return S._usedItems[idx];
}

function npcLineFor(id){
  var npc = NPCS[id];
  if (!npc) return "";
  var arr = npc.lines[attTier(S.attitudes[id] || 0)];
  if (!Array.isArray(arr)) return arr;
  var n = (S._npcLineCount && S._npcLineCount[id]) || 0;
  return arr[n % arr.length];
}

var ITEM_TRACES = {
  "醫療繃帶":"手臂上新纏的醫療繃帶還透著淡淡消毒水味。",
  "止痛藥":"剛吞下的止痛藥慢慢起了效，抽痛退了許多。",
  "熱薑茶":"熱薑茶的暖意還留在胃裡，腦海清醒了不少。",
  "備用行動電源":"行動電源微弱的指示燈在口袋裡亮著一點光。",
  "幸運硬幣":"口袋裡那枚磨亮的硬幣還帶著掌心的餘溫。",
  "錄音筆":"錄音筆裡剛才那段自己的聲音，彷彿還留在耳邊。",
  "隨身急救包":"急救包裡整齊收好的藥味讓你安心了不少。",
  "薄荷糖罐":"舌根還留著薄荷糖清冽的涼意，雜音一時近不了身。",
  "老式底片相機":"相機方才閃光留下的輪廓，還清楚印在眼底。",
  "筆記本":"筆記本裡剛寫下的字跡還很清楚，在口袋裡沉甸甸的。",
  /* 酒館相容 */
  "藥水":"藥水的苦味還留在舌根，喉嚨裡有一點溫熱。",
  "月光藥劑":"月光藥劑的清涼還沿著傷口微微發亮。",
  "治療繃帶":"新包的繃帶勒著手臂，藥味淡淡的。",
  "星塵粉":"指尖還沾著星塵粉，在霧裡一閃一閃。",
  "星核":"星核的餘溫還留在掌心，像握過一顆小小的太陽。",
  "命運骰子":"掌心還留著命運骰子的熱度，像它隨時會自己翻面。",
  "回響鈴":"回響鈴的餘音還沒散，霧裡偶爾有人影抬頭。"
};

function itemTraceLine(name){
  return ITEM_TRACES[name] || ("你剛用過的「" + name + "」，效果還在身上留著。");
}

var TRAIT_SCENE = {
  "學得快":"失敗過一次的事，你這回摸清了節奏。",
  "察言觀色":"對方的眼神與停頓，早就被你看在眼裡。",
  "急救":"你下手穩而準，像看慣了深夜裡的突發狀況。",
  "認路":"再繞的巷子與走廊，你的腳步都記得方向。",
  "拆解":"把結構看成零件之後，眼前這道難題就不再嚇人。",
  "說話有分量":"你放慢語速開口時，對方不自覺把話聽完了。",
  "描摹":"你先前畫下來的細節，在這一刻派上了用場。",
  "定神":"你在濃霧裡穩住了目光，沒被雜音帶偏。",
  "咬牙硬撐":"你咬牙撐住了這一下。",
  "快步脫身":"你的動作快了半拍，剛好避開最糟的位置。",
  "冷靜整理":"你把零碎的線索理成一條線，答案自然浮出來。",
  "將心比心":"你說出了對方真正放不下的那個點。",
  "記憶錨點":"清醒的記憶把你從恍惚裡拉了回來。"
};

var WEAKNESS_SCENE = {
  "怕水":"積水聲在耳邊放大，膝蓋先緊了半分。",
  "怕高":"往下看了一眼，腳底先發虛。",
  "怕黑":"停電與暗處的動靜被放大，動作慢了半拍。",
  "路痴":"方向感一時散了，你遲疑了一下。",
  "怕生":"對方盯著你看時，話到嘴邊又卡住了。",
  "體弱":"體力比預期見底得快，手臂沉得抬不起來。",
  "健忘":"關鍵細節想起得晚了半拍。",
  "怕痛":"疼痛的預感先一步攥住了你。",
  "嘴笨":"心裡想得很完整，一開口卻差了半句。"
};

function traitSceneLine(t){
  return TRAIT_SCENE[t.name] || ("〈" + t.name + "〉的本事，在這一刻派上了用場。");
}

function traitWeaknessTail(cfg, outcome){
  var ok = outcome === "success" || outcome === "crit";
  if (!cfg.attr || cfg.noCheck) return "";
  if (S._traitTailTurn && S.turnsUsed - S._traitTailTurn < 3) return "";
  if (ok && cfg._traitApplied){
    var t = null;
    S.traits.forEach(function(x){ if (!t && x.attr === cfg.attr &&
      traitRelevant(x, { intent:cfg.intent, skelId:cfg.skelId, text:cfg.input || cfg.label })) t = x; });
    if (t && S.turnsUsed % 2 === 0){ S._traitTailTurn = S.turnsUsed; return traitSceneLine(t); }
  }
  if (!ok && cfg._weakApplied){
    S._traitTailTurn = S.turnsUsed;
    return WEAKNESS_SCENE[S.weakness.name] || "你的弱點在這時候拖住了你，動作慢了半拍。";
  }
  return "";
}

function rareNarrative(cfg){
  if (cfg._rareKind === "item") return "白霧散開一角，你腳邊躺著一件前人留下的實用品——〈" + cfg._rareItem + "〉，正好派得上用場。";
  if (cfg._rareKind === "dialogue") return "霧裡隱約傳來一聲輕輕的道謝，你沒看見是誰，緊繃的肩膀卻鬆了一點。";
  if (cfg._rareKind === "resonance") return "你深吸一口氣，腦海裡的霧忽然退開一截，整個人比剛才清醒許多。";
  return "";
}

/* ---------- 幕承接 ---------- */
var NPC_EXIT = {
  lin:"身後傳來折疊桌收合的清脆金屬聲，林姐揹起大布包，很快融進白霧裡。",
  jianglai:"江萊笑著朝你揮了揮手，轉身又低頭幫小滿壓起被風吹翹的稿紙。",
  xiaoman:"小滿朝你微微點頭，筆尖重新沾了墨，雨棚下的細雨彷彿永遠不會停。"
};

function prevConsequence(prev, nextNpcId, R){
  if (!prev) return "";
  if (prev.kind === "levelup") return "剛才在霧裡領悟的經驗還在腦海裡發熱，你整了整衣領重新往前。";
  if (prev.kind === "skill") return "那份記憶烙印沉穩地留在心底，你吐了口氣繼續往前走。";
  if (prev.npcId && nextNpcId && prev.npcId === nextNpcId && NPCS[prev.npcId])
    return NPCS[prev.npcId].name + "還沒走遠，你們在轉角又碰上了。";
  if (prev.npcId && NPC_EXIT[prev.npcId]) return NPC_EXIT[prev.npcId];
  var ok = prev.outcome === "success" || prev.outcome === "crit";
  var map = {
    ambush: ok ? R.creature + "的低語散進霧裡，你勒緊背包帶子繼續往前。"
               : "剛才的撞擊與低語還在耳邊發響，你咬牙把步子踩穩。",
    trap:"卡死的雜物留在身後，你拍拍袖口上的灰繼續走。",
    traveler:"受困旅人的道謝聲漸漸遠了，你回過頭看向霧裡。",
    runes:"牆上密密麻麻的字跡很快被白霧蓋住，你把有用的那句記在心裡。",
    disaster:"記憶坍塌總算停了下來，你抖掉肩上的灰塵往前走。",
    campfire:"短暫歇過一口氣後，你收起水壺迎著霧重新出發。",
    rift:"現實縫隙在身後合攏，房間裡那盞燈的溫度卻還留在眼底。",
    altar:"那盞昏黃小燈在身後縮成一個光點，心口稍微暖了些。",
    crossroad:"你選的那條走廊／巷口一路向前延伸，霧在兩側悄悄合攏。",
    lostpack:"那只帆布背包留在原地，很快就看不見了。"
  };
  if (map[prev.skelId]) return map[prev.skelId];
  if (typeof EXTRA_EXIT !== "undefined" && EXTRA_EXIT[prev.skelId]) return EXTRA_EXIT[prev.skelId];
  return ok ? "你把剛才的事留在身後，步子比來時穩了一些。"
            : "剛才的失手還壓在心口，但路還在前面，你沒有停下。";
}

function depthLine(R, pos){
  var variants = [
    ["你沿著" + R.trail + "往深處走，白霧在兩旁緩緩讓開。",
     "你踏上" + R.trail + "，腳步聲在潮濕空氣裡顯得格外清楚。"],
    ["前方的景物變得越來越像某個人的回憶，你放慢腳步。",
     "兩側的輪廓向中間靠攏，空氣裡浮著一絲揮不散的遺憾。"],
    [R.approach + "。地上的舊痕跡全都朝同一個方向延伸。",
     R.approach + "。霧裡的雜音停了一拍，像在聽你走近。"],
    ["這座地區已經走過大半，核心處的執念氣息越來越清晰。",
     "越往裡走，記憶重演的聲音越重，你離這座地區的魘越來越近。"],
    ["路邊留下許多前人停留過的痕跡，大家都曾走到這裡。",
     "風在這裡停住了，周圍安靜得只剩你的呼吸聲。"],
    [R.approach + "。所有的岔口到此為止，前方就是出口與守著它的魘。",
     R.approach + "。路走到了盡頭，霧氣在前方翻湧成形。"]
  ];
  var arr = variants[Math.min(pos, 5)];
  var line = arr[(S.turnsUsed + S.regionIdx) % arr.length];
  if (S.hp <= S.maxHp * 0.3 && pos > 0 && (!S._woundLineTurn || S.turnsUsed - S._woundLineTurn >= 3)){
    S._woundLineTurn = S.turnsUsed;
    line += "身上的傷每走一步都扯得發疼，你咬牙沒有停。";
  }
  return line;
}

function eventOpening(ev){
  if (S.mode === "tavern"){
    var leftSlots = questDays(S.quest) * 3 - (S.qSlots || 0);
    return fillText(ev.descText || ev.skel.desc, ev) + (S.eventInRegion > 0
      ? "\n（" + tavernClock() + "。" + (leftSlots <= 2 ? "天色不等人，期限只剩最後 " + leftSlots + " 段時光，再失手就趕不上了。" : "離期限還有 " + leftSlots + " 段時光。") + "）"
      : "\n（" + tavernClock() + "，" + q0Days() + "）");
  }
  var R = ev.region, pos = S.eventInRegion;
  var parts = [];
  var prev = S._lastScene;
  if (pos === 0){
    parts.push(depthLine(R, 0));
  } else {
    var cons = prevConsequence(prev, ev.npcId, R);
    if (cons) parts.push(cons);
    parts.push(depthLine(R, pos));
  }
  try { var lure41 = (typeof Bridge === "object") ? Bridge.lure(ev) : ""; if (lure41) parts.push(lure41); } catch (e){}
  parts.push(fillText(ev.descText || ev.skel.desc, ev));
  if (ev.affix){
    if (ev.skel.id === "traveler" && ev.affix.id === "hungry")
      parts.push("對方的眼神一直忍不住往你背包裡的水和乾糧飄。");
    else parts.push(ev.affix.note);
  }
  var usedRef = pendingItemReference();
  if (usedRef && S._bgRefDone){
    S._itemRefIdx = (S._itemRefIdx || 0) + 1;
    parts.push(itemTraceLine(usedRef.name));
  }
  return parts.join("");
}

function rememberScene(cfg, outcome){
  S._lastScene = { kind: cfg.special === "guardian" ? "guardian" : "event",
    skelId: cfg.skelId || null, npcId: cfg.npcId || null,
    regionId: regionNow().id, outcome: outcome, turn: S.turnsUsed };
}

function fillText(tpl, ev){
  var R = ev.region;
  return String(tpl || "")
    .replace(/\{place\}/g, R.place)
    .replace(/\{creature\}/g, R.creature)
    .replace(/\{thing\}/g, R.thing)
    .replace(/\{guardian\}/g, R.guardian)
    .replace(/\{affix\}/g, ev.affix ? ev.affix.name : "")
    .replace(/\{shelter\}/g, R.shelter || "掩護後")
    .replace(/\{npcName\}/g, (ev.npcId && NPCS[ev.npcId]) ? NPCS[ev.npcId].name : "對方")
    .replace(/\{npcLine\}/g, "")
    .replace(/\{name\}/g, S.charName || "旅人");
}

function actGuardianLine(){
  var R = regionNow();
  if (!R || !R.bossSay) return null;
  return "霧裡的執念翻湧成聲：" + R.bossSay;
}

function keeperEndLine(type){
  var g = gateKeeperIds(); if (!g.length) return "";
  var n = compNames(g);
  if (type === "face" || type === "letgo" || type === "mend" || type === "true-wake")
    return "\n" + n + "曾留在夢魘出口替你擋過一程。回到現實後，你把這個名字輕輕默念了一遍。";
  return "\n" + n + "還留在霧裡的某座地區出口，靜靜守著那道光。";
}

function computeIdentity(type){
  var f = storyFeats(type), best = END_IDENTITIES[END_IDENTITIES.length - 1], bestScore = 0;
  END_IDENTITIES.forEach(function(I){ var s = I.test(f); if (s > bestScore){ bestScore = s; best = I; } });
  var route = S.regions.map(regionName).join("、"), last = regionName(S.regions[S.regions.length - 1]);
  function fill(t){
    return t.replace(/\{name\}/g, S.charName || "旅人").replace(/\{route\}/g, route).replace(/\{last\}/g, last)
      .replace(/\{party\}/g, partyNames().join("和") || "同行的人")
      .replace(/\{crew\}/g, f.gang || f.tribute ? "互助會的人" : ((S.party.length || S.partyLeft.length) ? "跟過你的人" : "一路遇見的旅人"))
      .replace(/\{firstFight\}/g, f.firstFight ? "「" + f.firstFight + "」那次交手" : "第一次正面硬扛");
  }
  return { id:best.id, title:best.title, text:fill(best.text), ghost:fill(best.ghost || ""), facts:identityFacts(f) };
}

function isSuggestionText(text){
  var t = String(text || "").trim();
  if (!t || !S || !S.current) return false;
  var sk = S.current.skel || {}, list = [];
  (SUGGESTION_SETS[sk.id] || []).forEach(function(c){ list.push(fillSuggestion(c.text)); });
  (sk.options || []).forEach(function(o){ list.push(o.t); });
  if (S.current.guardian){
    var R = regionNow();
    (R.trial || []).forEach(function(tr){ list.push(tr.t); });
    (SUGGESTION_SETS.guardian || []).forEach(function(c){ list.push(fillSuggestion(c.text)); });
  }
  return list.some(function(x){ return x && String(x).trim() === t; });
}

function gEaseDc(d){
  if (!(d > 0) || typeof S === "undefined" || !S || S.mode === "tavern") return d;
  var cut = (S.regionIdx || 0) === 0 ? 2 : ((S.regionIdx || 0) === 1 ? 1 : 0);
  return cut ? Math.max(9, d - cut) : d;
}

function guardianFailText(){
  var R = regionNow(), n = (S && S.guardianFails) || 0, left = guardianTriesLeft() - 1;
  if (left <= 0)
    return R.guardian + "的執念徹底堵死了通道，再沒給出空隙。";
  if (left === 1)
    return R.guardian + "的低語壓得人耳膜發痛——這是最後一次機會，想清楚再出手。";
  if (n <= 0) return GUARDIAN_FAIL_LINE[R.id] || "";
  return [
    R.guardian + "仍在重複同一句遺憾。你還沒切中這座地區真正的線索。",
    "執念反撲把你推退半步。想想剛才在" + R.name + "看到的細節，也許能一語看穿它。"
  ][n % 2];
}

function storyChoiceLine(s){
  var m = /^(.+?)：(.+)（(大成功|成功|大失敗|失敗)）$/.exec(String(s || ""));
  if (!m) return String(s || "");
  var how = m[2].charAt(0) === "「" ? "說了" + m[2] : "選擇" + m[2];
  var end = { "大成功":"做得漂亮", "成功":"事情成了", "失敗":"沒能如願", "大失敗":"栽了個跟頭" }[m[3]];
  return "在「" + m[1] + "」，你" + how + "——" + end + "。";
}
export { guardianTrialOutcome, outcomeForIntent, customOutcome };
