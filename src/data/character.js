/* 純資料：現代旅人身分、靈魂三問、回響卡、隨機穿越、六種反應與霧象表。禁止 DOM。 */

/* ---------- 基本資料 ---------- */
var ATTRS = ["力", "敏", "智", "魅", "感"];

var ATTR_NAME = { "力":"力量", "敏":"敏捷", "智":"智力", "魅":"魅力", "感":"感知" };

/* 七種現代人身分（屬性總和皆為 60），各支援男／女兩款形象 */
var IDENTITIES = [
  { id:"student", name:"學生", stats:{ "力":10, "敏":12, "智":13, "魅":12, "感":13 },
    desc:"背著帆布袋、眼鏡掛在鼻樑上。剛才還在圖書館或補習班打盹，一睜眼周圍就只剩霧。",
    skill:{ id:"fast_learner", name:"學得快", desc:"失敗後，下一次同類判定 +2" },
    item:"筆記本", gold:25, defaultNames:{ m:"林默", f:"林澄" } },
  { id:"office", name:"上班族", stats:{ "力":11, "敏":11, "智":13, "魅":13, "感":12 },
    desc:"襯衫領口還留著通勤的皺摺，識別證掛在胸前。早就習慣在會議室裡看人臉色。",
    skill:{ id:"read_room", name:"察言觀色", desc:"社交時看穿對方 +2" },
    item:"識別證夾", gold:45, defaultNames:{ m:"陳宇", f:"陳安" } },
  { id:"nurse", name:"護理師", stats:{ "力":10, "敏":11, "智":13, "魅":12, "感":14 },
    desc:"外套口袋塞著繃帶、消毒棉片與小手電筒。看慣了深夜的走廊，手比誰都穩。",
    skill:{ id:"first_aid", name:"急救", desc:"戰鬥後替自己或同伴回復體力" },
    item:"隨身急救包", gold:30, defaultNames:{ m:"周衡", f:"周晴" } },
  { id:"courier", name:"外送員", stats:{ "力":13, "敏":15, "智":9, "魅":11, "感":12 },
    desc:"穿著防風外套、鞋底磨得很平。這座城市的每一條捷徑與小巷都刻在腳底。",
    skill:{ id:"pathfinder", name:"認路", desc:"找路 +2，逃跑有優勢" },
    item:"防風手套", gold:30, defaultNames:{ m:"阿凱", f:"小嵐" } },
  { id:"engineer", name:"工程師", stats:{ "力":11, "敏":11, "智":15, "魅":11, "感":12 },
    desc:"背著沉甸甸的後背包，口袋裡總有螺絲起子或折疊扳手。習慣先把壞掉的東西拆開看。",
    skill:{ id:"dismantle", name:"拆解", desc:"機關、陷阱判定 +2" },
    item:"折疊扳手", gold:40, defaultNames:{ m:"許明", f:"許寧" } },
  { id:"teacher", name:"老師", stats:{ "力":10, "敏":10, "智":13, "魅":14, "感":13 },
    desc:"指尖沾著一點粉筆灰，聲音不疾不徐。總能讓躁動的人先安靜下來聽完一句話。",
    skill:{ id:"gravitas", name:"說話有分量", desc:"說服、安撫 +2" },
    item:"紅筆與教案夾", gold:30, defaultNames:{ m:"沈舟", f:"沈語" } },
  { id:"painter", name:"畫家", stats:{ "力":10, "敏":13, "智":12, "魅":11, "感":14 },
    desc:"袖口沾著顏料，隨身帶著素描本與鉛筆。記不住的話，畫下來就不會在霧裡散掉。",
    skill:{ id:"sketch", name:"描摹", desc:"畫下看過的場景，之後引用這條線索有優勢，且不消耗心神" },
    item:"隨身素描本", gold:25, defaultNames:{ m:"顧遠", f:"顧微" } }
];

/* 靈魂三問：每題五個選項，各自替一兩張回響卡加分 */
var SOUL_QUESTIONS = [
  { id:"q1", title:"一、霧裡傳來一個聲音，你最希望那是什麼？", options:[
    { id:"a", label:"有人叫你的名字", weights:{ look_back:3, empty_seat:2 } },
    { id:"b", label:"電話鈴響", weights:{ missed_call:4, late_arrival:1 } },
    { id:"c", label:"一句「對不起」", weights:{ unfinished_words:3, left_first:2 } },
    { id:"d", label:"熟悉的腳步聲", weights:{ late_arrival:3, empty_seat:2 } },
    { id:"e", label:"什麼聲音都不要", weights:{ blank:4, left_first:1 } }
  ] },
  { id:"q2", title:"二、如果能回到過去的某一天，你會？", options:[
    { id:"a", label:"再把那天過一遍", weights:{ empty_seat:3, look_back:2 } },
    { id:"b", label:"早一點出門", weights:{ late_arrival:4, missed_call:1 } },
    { id:"c", label:"留下來，不走", weights:{ left_first:3, look_back:2 } },
    { id:"d", label:"把那句話說完", weights:{ unfinished_words:4, missed_call:1 } },
    { id:"e", label:"不回去，現在就好", weights:{ blank:4, left_first:1 } }
  ] },
  { id:"q3", title:"三、外面下雨了，你會？", options:[
    { id:"a", label:"撐傘就走", weights:{ left_first:3, late_arrival:2 } },
    { id:"b", label:"等雨停", weights:{ empty_seat:3, look_back:2 } },
    { id:"c", label:"淋著雨跑回家", weights:{ late_arrival:3, unfinished_words:2 } },
    { id:"d", label:"打電話叫人來接", weights:{ missed_call:3, unfinished_words:2 } },
    { id:"e", label:"站在雨裡", weights:{ blank:3, look_back:2 } }
  ] }
];

/* 七張回響卡（六張常規＋一張隱藏「空白」卡） */
var ECHO_CARDS = [
  { id:"missed_call", name:"未接來電", quote:"那通電話，你一直沒回撥",
    desc:"感知 +2；每個地區第一次遇到魘之前，會先聽到預警。",
    attr:"感", bonus:2, special:"warn_first_nightmare",
    nightmare:{
      defaultWho:"電話那頭的人", defaultPlace:"燈還沒關的玄關", defaultObj:"亮著螢幕的舊手機",
      q1:"對方把手機放在桌上，抬頭看你：「你那天怎麼沒回電？後來去了哪？」",
      q2:"螢幕上的未接來電停在同一個時間。只要你沒提過的事，對方的嘴唇動了動，卻什麼聲音也沒發出來。",
      choices1:["那時候在忙，以為晚點回就好","我看到號碼，卻不知道怎麼開口","想不起來了"],
      stage1:"霧散開一小塊，像房間裡的燈忽然亮了。{who}坐在{place}，手邊放著{obj}，神情停在你最後一次記得的樣子。你還沒開口，對方先笑了：「終於回來了。」",
      stage2:"你再一次走進{place}。{who}仍舊在等那通電話，可你問起後來發生的事，對方的臉忽然蒙上一層白霧——你沒說過的細節，霧根本不知道該怎麼演。",
      stage3:"重演停在鈴聲響起的那一秒。{obj}在掌心震動，最後一聲響完就會斷線。這一次，你的選擇會決定這場夢魘怎麼結束。"
    } },
  { id:"unfinished_words", name:"沒說完的話", quote:"有一句話，說到一半就停了",
    desc:"「說」+2；每場戰鬥可以重擲一次「說」。",
    attr:"魅", bonus:2, special:"reroll_talk",
    nightmare:{
      defaultWho:"站在門口的人", defaultPlace:"還沒收拾完的客廳", defaultObj:"寫了一半的便利貼",
      q1:"對方轉過身，手還扶著門框：「你剛才話說到一半就停了——你原本想說什麼？」",
      q2:"客廳的鐘停在同一個刻度。你問起那之後的日子，對方停住了，臉孔像受潮的紙一樣糊成空白。",
      choices1:["其實我是想道歉","我想叫你別走","想不起來了"],
      stage1:"霧裡浮出{place}的輪廓。{who}站在光裡，手裡捏著{obj}，表情還是你記憶裡最後的模樣，像剛才那句話還來得及說完。",
      stage2:"{place}又出現了。{who}重複著同一句問話，語氣一模一樣。你試著提起沒有告訴過霧的事，對方的聲音瞬間變成白噪音，臉也跟著模糊。",
      stage3:"空氣安靜得只剩呼吸聲。重演來到你把話吞回去的那一秒——那句沒說出口的話，就在你喉嚨口。"
    } },
  { id:"empty_seat", name:"空的座位", quote:"說好要一起去的地方，你一直沒去",
    desc:"找路 +2；探索失敗不會多花一幕。",
    attr:"感", bonus:0, special:"free_explore_fail",
    nightmare:{
      defaultWho:"約好同行的人", defaultPlace:"靠窗的雙人座位", defaultObj:"兩張過期的車票",
      q1:"對方拉開對面的椅子，把{obj}推到桌邊：「你不是說好要一起去嗎？那天怎麼沒來？」",
      q2:"窗外的風景一直沒有往後退。你問起目的地長什麼樣子，對方答不出來——連你都沒去過的地方，霧也畫不出來。",
      choices1:["臨時被別的事絆住了","我以為以後還有機會","想不起來了"],
      stage1:"霧退成兩道車窗的形狀。{who}坐在{place}，旁邊空著一個位置，桌上壓著{obj}，笑著等你坐下。",
      stage2:"你又回到{place}。對面的人還是那麼高興，可當你問起那張票之後去了哪裡，對方的神情僵住，臉慢慢退進霧裡。",
      stage3:"廣播響起最後一次發車提醒。空著的座位就在伸手可及的地方，重演來到你爽約的那一刻。"
    } },
  { id:"late_arrival", name:"遲到的人", quote:"你趕到的時候，已經結束了",
    desc:"戰鬥一定先手，逃跑有優勢。",
    attr:"敏", bonus:0, special:"first_strike_flee",
    nightmare:{
      defaultWho:"等你趕到的人", defaultPlace:"剛散場的門口", defaultObj:"慢了十分鐘的手錶",
      q1:"對方看著你跑得氣喘吁吁，抬手看了一眼時間：「怎麼現在才來？你路上耽擱什麼了？」",
      q2:"地上的影子拉得很長，卻一動不動。你問起散場以後的事，對方的嘴唇開合著，字全被霧吃掉。",
      choices1:["我一路都在跑，還是慢了一步","我其實在路口猶豫了一下","想不起來了"],
      stage1:"霧裡亮起一盞微黃的門燈。{who}還站在{place}沒有離開，你手腕上的{obj}停在還沒遲到的那一刻，好像一切都還來得及。",
      stage2:"你再次跑進{place}。{who}問了和上次一字不差的話；你提到那之後的某個細節，對方卻突然靜止，五官散成灰霧。",
      stage3:"門正要合上，燈一盞盞熄滅。重演來到你氣喘吁吁趕到的那一秒——這一次，你怎麼面對？"
    } },
  { id:"look_back", name:"回頭的人", quote:"你把誰留在了原地",
    desc:"同伴判定 +2；每趟可以替同伴擋一次傷。",
    attr:"魅", bonus:0, special:"shield_companion",
    nightmare:{
      defaultWho:"留在原地的人", defaultPlace:"下過雨的轉角路口", defaultObj:"掉在地上的鑰匙圈",
      q1:"對方站在轉角沒有往前走，看著你的背影問：「你回頭了……那時候為什麼沒拉我一把？」",
      q2:"路口只有一盞路燈亮著。你問起對方後來怎麼回家的，對方的臉在燈影下散開，只剩模糊的輪廓。",
      choices1:["那時候我太害怕，只顧著往前跑","我以為你會自己跟上來","想不起來了"],
      stage1:"霧在身後散開。{place}裡，{who}仍站在你最後回頭看見的位置，腳邊躺著{obj}，對你輕輕招手。",
      stage2:"{place}再次重演。只要你不說出口的事，{who}就一概不知，連語氣都卡在同一個停頓上，臉越來越淡。",
      stage3:"你站在同一道轉角。身後是還沒離開的{who}，前方是往外的霧。重演來到你轉身的那一刻。"
    } },
  { id:"left_first", name:"先走的人", quote:"那天，是你先離開的",
    desc:"「看穿」+2；每場戰鬥先看到魘的一條線索。",
    attr:"智", bonus:0, special:"peek_nightmare_clue",
    nightmare:{
      defaultWho:"被留在身後的人", defaultPlace:"還留著餘溫的餐桌", defaultObj:"沒帶走的折疊傘",
      q1:"對方把{obj}擺在門邊，語氣平靜得讓人發緊：「你那天走得那麼急，連東西都忘了拿——你去哪了？」",
      q2:"桌上的杯子還冒著熱氣，卻永遠不會涼。你問起門關上之後發生了什麼，對方頓住，臉孔在霧裡糊成一片白。",
      choices1:["我怕再待下去會吵得更難看","我不知道怎麼面對，只好先走","想不起來了"],
      stage1:"霧裡傳出熟悉的門鎖聲。{place}還亮著燈，{who}還沒轉身，{obj}靠在牆邊，像你還沒伸手去開門的那一分鐘。",
      stage2:"你又站回{place}的門口。{who}重複著你記得的動作，一旦被問到你沒說過的事，整個人就像斷了訊的畫面一樣發白。",
      stage3:"門把就在你手裡，冰涼得真實。重演來到你轉身先走的那一刻——你要怎麼收尾？"
    } },
  { id:"blank", name:"空白", quote:"你說你沒有遺憾。霧找了很久，什麼也沒找到",
    desc:"心神上限 +20，受到的心神傷害 -3。（隱藏反轉：把你拉進來的，是某個人對你的遺憾）",
    attr:"感", bonus:0, hidden:true, reverse:true, maxMindBonus:20, mindDamageReduce:3, special:"blank_reverse",
    nightmare:{
      defaultWho:"對你有遺憾的熟人", defaultPlace:"一間沒有窗的候車室", defaultObj:"寫著你名字的舊信封",
      q1:"霧裡沒有重演你的記憶，反而浮出一段陌生又熟悉的聲音：「……對不起。那天我應該告訴你的。」你記得是誰嗎？",
      q2:"信封上的字跡歪歪斜斜。你意識到自己身上沒有夢魘——把你拉進這片霧的，是某個人至今放不下的愧疚。那個人就在前方的某個地區裡等著。",
      choices1:["大概知道是誰，但早就過去了","我從沒怪過對方","想不起來了"],
      stage1:"霧翻找了你的記憶很久，什麼遺憾也沒找到。倒是腳邊掉出一只{obj}，上頭寫著你的名字——有人在霧的另一頭，為了對不起你的事一直困在原地。",
      stage2:"你走進一處不屬於你的重演場景。{who}在{place}裡一遍遍排練著道歉的話，卻永遠等不到本人進門——你終於看清，把你拉進來的其實是對方的遺憾。",
      stage3:"那個人就在你面前，手裡緊緊攥著{obj}，臉上的愧疚幾乎快被霧吞掉。這不是你的夢魘，卻只有你能決定怎麼回應這句遲來的道歉。"
    } }
];

/* 隨機穿越方式：決定開場寫法與手上拿著的初始道具 */
var CROSSING_ORIGINS = [
  { id:"sleep_pillow", name:"睡夢中醒來", item:"舊枕頭",
    opening:"你在半夜翻了個身，手掌按到的卻不是床單，而是冰涼潮濕的地面。懷裡還抱著那個舊枕頭，四周已經被白霧包住。" },
  { id:"sleep_phone", name:"睡夢中驚醒", item:"沒訊號的手機",
    opening:"鬧鐘沒響，房間卻安靜得不對勁。你摸起床邊沒訊號的手機想看時間，螢幕微光照亮的不是天花板，而是無邊無際的霧。" },
  { id:"door_key", name:"推開房門", item:"家門鑰匙",
    opening:"你像平常一樣轉開鎖、推開門，門外卻沒有熟悉的客廳或樓梯間。冷風灌進衣領，你手裡還緊握著那串家門鑰匙。" },
  { id:"door_handle", name:"握住門把", item:"冰涼的門把",
    opening:"回過神時，門板已經在霧裡散了，只有那截冰涼的門把還握在掌心。身後原本該是房間的位置，什麼都不剩。" },
  { id:"rain_umbrella", name:"雨夜轉角", item:"折疊雨傘",
    opening:"你撐著折疊雨傘拐進常走的小巷，走了十步卻發現街燈和招牌全都消失了。雨聲變得極遠，只剩白霧沿著鞋邊漫上來。" }
];

/* 六種反應：整趟旅程累積標籤，決定夢魘第三階段與結局走向 */
var REACTIONS = {
  face:{ id:"face", name:"面對", desc:"走進重演的那一刻，正眼看它" },
  letgo:{ id:"letgo", name:"放手", desc:"明知是夢，轉身離開" },
  evade:{ id:"evade", name:"逃避", desc:"一直往別處走，不肯靠近" },
  immerse:{ id:"immerse", name:"沉溺", desc:"留在重演裡，陪那個人過下去" },
  rewrite:{ id:"rewrite", name:"改寫", desc:"在夢裡把那件事改成好的結局" },
  mend:{ id:"mend", name:"彌補", desc:"去幫別人走出他們的夢魘" }
};

/* 舊介面相容：保留 TALENTS（對應回響卡能力）與霧象 ANOMALIES（ID 維持以相容既有舞台覆蓋層） */
var TALENTS = [
  { id:"lucky", name:"清醒", desc:"所有判定 +1。在濃霧裡仍分得清夢與醒。" },
  { id:"sharp", name:"敏銳", desc:"感知判定 +2。你總能注意到別人忽略的細節。" },
  { id:"tough", name:"沉著", desc:"體力上限 +20，判定失敗受到的傷害 -3。" },
  { id:"silver", name:"誠懇", desc:"魅力判定 +2。說出口的話容易讓人聽進去。" }
];

var ANOMALIES = [
  { id:"tide", name:"潮濕記憶", desc:"空氣潮得像剛下過雨，智力（推理與拆解）判定 +2。" },
  { id:"night", name:"無星長夜", desc:"霧裡沒有天色變化，感知（偵查）判定 -1。" },
  { id:"fog", name:"回聲濃霧", desc:"霧裡的聲音真假難辨（識破對方更難，判定難度 +2）。" },
  { id:"harvest", name:"微晴薄霧", desc:"霧偶爾散開一角，取得補給時額外 +1，休整回復 +10。" }
];

/* ---------- 相容層：特質／弱點／升級（去奇幻化現代語境） ---------- */
var TRAIT_RULES = [
  { kw:["學生","讀書","筆記","學習"], name:"學得快", attr:"智", desc:"失敗過一次的事，下一次總能更快摸清規律。" },
  { kw:["上班族","交涉","談判","銷售","業務","律師"], name:"察言觀色", attr:"魅", desc:"你看得出對方笑容底下藏著哪句沒說完的話。" },
  { kw:["護理師","醫生","護士","醫術","急救"], name:"急救", attr:"感", desc:"你看過夠多傷口，知道怎麼先穩住呼吸與止血。" },
  { kw:["外送員","外送","認路","跑酷","駕駛"], name:"認路", attr:"敏", desc:"再繞的巷子與走廊，你的腳步都記得出口方向。" },
  { kw:["工程師","程式","修理","機械","拆解"], name:"拆解", attr:"智", desc:"卡死的門鎖與機關，拆開看結構就不再嚇人。" },
  { kw:["老師","教師","安撫","說服","輔導"], name:"說話有分量", attr:"魅", desc:"你放慢語速開口時，焦躁的人總會先聽完。" },
  { kw:["畫家","素描","畫畫","攝影","觀察","記者"], name:"描摹", attr:"感", desc:"你把看見的畫面留在紙上，霧就帶不走那條線索。" }
];

var WEAKNESS_RULES = [
  { kw:["怕水","不會游泳","溺水"], name:"怕水", attr:"敏", desc:"積水沒過腳踝，你的腳步就開始發緊。" },
  { kw:["怕高","恐高"], name:"怕高", attr:"敏", desc:"往下看一眼，膝蓋先發軟。" },
  { kw:["怕黑","膽小"], name:"怕黑", attr:"感", desc:"停電與暗處的聲音，總比實際大聲。" },
  { kw:["路痴","迷路"], name:"路痴", attr:"感", desc:"轉過兩個轉角，就容易忘記來時的方向。" },
  { kw:["社恐","怕生","內向"], name:"怕生", attr:"魅", desc:"陌生人的目光，常讓你話到嘴邊又吞回去。" },
  { kw:["體弱","貧血","氣喘"], name:"體弱", attr:"力", desc:"體力見底得比別人快，得省著用。" },
  { kw:["健忘","丟三落四"], name:"健忘", attr:"智", desc:"重要的細節，總是在轉身後才想起。" },
  { kw:["怕痛","怕血"], name:"怕痛", attr:"力", desc:"看見傷口時，呼吸先亂了半拍。" },
  { kw:["嘴笨","口吃"], name:"嘴笨", attr:"魅", desc:"心裡想得很清楚，說出口卻總差半句。" }
];

var GENERIC_WEAKNESSES = [
  { name:"怕黑", attr:"感", desc:"停電與暗處的聲音，總比實際大聲。" },
  { name:"怕生", attr:"魅", desc:"陌生人的目光，常讓你話到嘴邊又吞回去。" },
  { name:"健忘", attr:"智", desc:"重要的細節，總是在轉身後才想起。" },
  { name:"體弱", attr:"力", desc:"體力見底得比別人快，得省著用。" },
  { name:"嘴笨", attr:"魅", desc:"心裡想得很清楚，說出口卻總差半句。" }
];

var BG_CHEAT_WORDS = ["無敵","全能","最強","不死","秒殺","滿級","超能力","神級","無所不能","天下第一","999","外掛","作弊","魔法","修仙"];

/* 升級可取得的新特質（現代經驗領悟） */
var LEVELUP_TRAITS = [
  { name:"定神", attr:"感", desc:"感知判定額外 +1。你在霧裡看得更穩。" },
  { name:"咬牙硬撐", attr:"力", desc:"力量判定額外 +1。疲憊的時候還撐得住。" },
  { name:"快步脫身", attr:"敏", desc:"敏捷判定額外 +1。總能在危險合攏前抽身。" },
  { name:"冷靜整理", attr:"智", desc:"智力判定額外 +1。混亂裡也能理出線索。" },
  { name:"將心比心", attr:"魅", desc:"魅力判定額外 +1。對方更願意把真心話說完。" },
  { name:"記憶錨點", attr:"感", desc:"感知判定額外 +1。你抓得住記憶裡不肯散的細節。" }
];

var TRAIT_TAGS = {
  "學得快":["think","search"], "察言觀色":["talk","search","trade"],
  "急救":["heal","help"], "認路":["move","flee","search"],
  "拆解":["think","trap","move"], "說話有分量":["talk","promise","help"],
  "描摹":["search","think"], "定神":["search"], "咬牙硬撐":["attack","move"],
  "快步脫身":["flee","sneak","move"], "冷靜整理":["think"], "將心比心":["talk","help","promise"],
  "記憶錨點":["search","think"]
};

var WEAKNESS_TAGS = {
  "怕水":["move","flee","disaster"], "怕高":["move","flee","disaster"],
  "怕黑":["search","sneak"], "路痴":["search","move","flee"],
  "怕生":["talk","trade","promise"], "體弱":["attack","move"],
  "健忘":["think","search"], "怕痛":["attack"], "嘴笨":["talk","trade","lie","promise"]
};

function echoCardById(id){
  for (var i = 0; i < ECHO_CARDS.length; i++) if (ECHO_CARDS[i].id === id) return ECHO_CARDS[i];
  return ECHO_CARDS[0];
}

function identityById(id){
  for (var i = 0; i < IDENTITIES.length; i++) if (IDENTITIES[i].id === id) return IDENTITIES[i];
  return IDENTITIES[0];
}

function crossingById(id){
  for (var i = 0; i < CROSSING_ORIGINS.length; i++) if (CROSSING_ORIGINS[i].id === id) return CROSSING_ORIGINS[i];
  return CROSSING_ORIGINS[0];
}

/* 依靈魂三問答案計算回響卡權重並加權隨機抽一張 */
function drawEchoCard(answers, rng){
  var scores = {};
  ECHO_CARDS.forEach(function(c){ scores[c.id] = c.hidden ? 0 : 1; });
  (SOUL_QUESTIONS || []).forEach(function(q, qi){
    var ans = answers && (answers[q.id] || answers[qi]);
    if (!ans) return;
    for (var i = 0; i < q.options.length; i++){
      if (q.options[i].id === ans){
        var w = q.options[i].weights || {};
        Object.keys(w).forEach(function(cid){ scores[cid] = (scores[cid] || 0) + w[cid]; });
        break;
      }
    }
  });
  /* 空白卡只有答過「什麼聲音都不要 / 不回去，現在就好 / 站在雨裡」且累積夠高才進池 */
  if ((scores.blank || 0) < 4) scores.blank = 0;
  var pool = ECHO_CARDS.filter(function(c){ return (scores[c.id] || 0) > 0; });
  if (!pool.length) pool = ECHO_CARDS.filter(function(c){ return !c.hidden; });
  var total = pool.reduce(function(a, c){ return a + (scores[c.id] || 1); }, 0);
  var r = (rng && typeof rng.next === "function" ? rng.next() : Math.random()) * total;
  for (var j = 0; j < pool.length; j++){
    r -= (scores[pool[j].id] || 1);
    if (r <= 0) return pool[j];
  }
  return pool[pool.length - 1];
}

export { ATTRS, ATTR_NAME, IDENTITIES, SOUL_QUESTIONS, ECHO_CARDS, CROSSING_ORIGINS, REACTIONS, TALENTS, ANOMALIES, TRAIT_RULES, WEAKNESS_RULES, GENERIC_WEAKNESSES, BG_CHEAT_WORDS, LEVELUP_TRAITS, TRAIT_TAGS, WEAKNESS_TAGS, echoCardById, identityById, crossingById, drawEchoCard };
