/* 純規則：離線敘事組裝、結果文字與結局計分素材。禁止 DOM。 */
import { REGIONS } from '../data/regions.js';

var ECHO_LABEL = { promise:"承諾", lie:"謊言", threat:"威脅", help:"善意", word:"話語"};

function recordEcho(type, text, npcId){
var e = { type:type, text:safeQuote(text).slice(0, 60), region:regionNow().name, turn:S.turnsUsed + 1, npcId:npcId || null};
S.echoes.push(e);
if (!S._pendingEchoes) S._pendingEchoes = [];
S._pendingEchoes.push(e);
S.log.push({ turn:S.turnsUsed + 1, type:"echo", echo:e});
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
promise:"「你答應過的事，我在" + e.region + "就聽說了。」" + who + "看著你，「在這裡，答應了就要做到。」",
lie:"「小心你的話。」" + who + "壓低聲音，「你在" + e.region + "說的那句謊，還有人記得。」",
threat:"「你的狠話傳得比你快。」" + who + "沒有退，「" + e.region + "那邊的人，都聽說了。」",
help:"「聽說你在" + e.region + "幫過人。」" + who + "的語氣緩了一點，「這裡的人，記恩也記仇。」",
word:"「你在" + e.region + "說過的話，我聽說了。」" + who + "多看了你一眼，「這裡，話傳得比腳步快。」"
}[e.type] || "";
return pre || null;
}

function mergeEff(base, extra, pre){
var out = {};
Object.keys(base || {}).forEach(function(k){ out[k] = base[k];});
Object.keys(extra || {}).forEach(function(k){
if (k === "text") return;
out[k] = (out[k] || 0) + extra[k];
});
out.text = (pre? pre: "") + (base && base.text? base.text: "");
return out;
}

function customOutcome(sk, intentId){
  var id = sk.id;
  function C(attr, dc, s, f){ return { attr:attr, dc:dc + 1 + affixDcMod(), sEff:s, fEff:f, custom:true }; }
  var T = {
    ambush:{
      pray:C("魅",13,{ text:"你閉眼祈禱，{creature}繞著你打轉，終究被遠處的聲響引開。你沒受傷，也什麼都沒拿到。" },
                    { hp:-8, text:"祈禱沒能擋住利爪，{creature}撲了上來，你帶著傷退開。" }),
      talk:C("魅",13,{ text:"你放低聲音安撫{creature}，牠遲疑地退回暗處，盯著你離開。" },
                    { hp:-7, text:"{creature}聽不懂你的話，只聽懂了你背包裡食物的味道。" }),
      promise:C("魅",13,{ text:"你承諾留下食物，{creature}叼走乾糧，喉嚨裡的低吼慢慢停了，轉身消失在暗處。", sup:-1 },
                    { hp:-6, text:"你的承諾太慢，{creature}已經撲了上來。" }),
      lie:C("魅",12,{ text:"你裝死倒地，{creature}嗅了嗅，失望地走開。演技救了你一命。" },
                    { hp:-8, text:"你裝得太假，{creature}一爪拍醒了你。" }),
      help:C("魅",12,{ text:"你丟出食物引開{creature}，趁牠低頭時退到安全處。", sup:-1 },
                    { hp:-6, text:"食物丟偏了，{creature}反而更盯著你。" }),
      heal:C("智",12,{ hp:10, text:"你邊退邊包紮舊傷，{creature}被藥味嗆得打了個噴嚏，退開了。" },
                    { hp:-6, text:"你低頭包紮的瞬間，{creature}撲了上來。" }),
      trade:C("魅",13,{ text:"你把亮晶晶的東西丟向遠處，{creature}追了過去。你趁機離開，錢袋輕了一點。", gold:-5 },
                    { hp:-7, text:"{creature}對交易沒興趣，對你比較有興趣。" }),
      flee:C("敏",12,{ text:"你轉身逃離，{creature}追了幾步，終究被霧擋住。你什麼都沒拿到，但命還在。" },
                    { hp:-8, text:"你逃得不夠快，{creature}的利爪划過你的背，你連滾帶爬才甩掉牠。" })
    },
    trap:{
      pray:C("魅",12,{ text:"你對著機關祈禱，銅線在寂靜中鬆了一格——你趁隙鑽了過去。" },
                    { hp:-5, text:"祈禱聲驚動了機關，碎石落下。" }),
      talk:C("魅",12,{ text:"你喊出前人刻在石上的口令，機關遲疑地停了半拍，你鑽了過去。" },
                    { hp:-6, text:"口令喊錯了，箭矢擦過你的耳際。" }),
      lie:C("魅",12,{ text:"你丟出假誘餌觸發機關，趁它重置時穿了過去。", sup:-1 },
                    { hp:-7, text:"誘餌沒騙過機關，捕獸夾咬住了你的靴子。" }),
      promise:C("魅",12,{ text:"你承諾不碰{thing}，貼著石壁一寸寸挪過去，銅線在你腳邊輕輕顫動，卻沒有彈起。" },
                    { hp:-6, text:"你嘴上承諾，腳卻踩中了銅線。" }),
      help:C("力",12,{ text:"你搬開碎石清出一條小路，又把鬆動的石塊推穩，通道口終於能讓人側身通過。", bond:1 },
                    { hp:-7, text:"碎石比想像中重，你閃了腰。" }),
      heal:C("智",11,{ hp:8, text:"你先在路障前包紮休息，恢復體力後慢慢擠了過去。" },
                    { hp:-4, text:"你休息得太久，碎石又落下一層，路更窄了。" }),
      trade:C("魅",12,{ text:"你把金幣塞進機關的齒輪縫，卡住它，鑽了過去。", gold:-8 },
                    { hp:-6, gold:-8, text:"金幣被齒輪吞了，機關照常運作。" }),
      flee:C("敏",11,{ text:"你退回去繞遠路，多花了些時間，但毫髮無傷。" },
                    { hp:-5, text:"退路也有機關，你被碎石絆倒。" }),
      threaten:C("力",13,{ text:"你對著機關大吼，震落的碎石反而卡住了銅線。運氣也是實力。" },
                    { hp:-8, text:"吼聲震落更多碎石，砸得你抱頭鼠竄。" })
    },
    merchant:{
      attack:C("力",13,{ att:-2, text:"你掀了莉姆的攤子。她不慌不忙收起貨品：「這位客人，黑名單見。」什麼都沒買到。" },
                    { hp:-6, att:-2, text:"莉姆身後的護衛把你架開，貨攤紋絲不動。" }),
      threaten:C("力",12,{ att:-2, text:"你放了狠話，莉姆笑容不變，價格卻翻了一倍。你只好空手離開。" },
                    { att:-1, text:"莉姆根本不吃這一套，轉身招呼下一位客人。" }),
      lie:C("魅",13,{ gold:10, att:-1, text:"你編了個身分唬住莉姆，低價拿走一批貨。她事後一定會記得。" },
                    { gold:-10, att:-1, text:"莉姆一眼看穿你的謊，反手讓你多付了錢。" }),
      sneak:C("敏",13,{ item:"星塵粉", att:-1, text:"你趁莉姆轉身，摸走一包星塵粉。貨攤後有人抬起頭，又慢慢低下去了。" },
                    { gold:-12, att:-2, text:"莉姆抓住你的手腕：「偷東西的客人，要付雙倍。」" }),
      pray:C("魅",11,{ hp:8, att:1, text:"你為莉姆的生意祈禱，她難得真心笑了，塞給你一杯熱茶。" },
                    { text:"莉姆聳聳肩：「祈禱不收，現金收。」" }),
      help:C("魅",11,{ att:1, bond:1, sup:1, text:"你幫莉姆扶正被風吹倒的貨架，她回贈一份乾糧：「這個人情，記帳上了。」" },
                    { text:"你越幫越忙，貨品撒了一地，莉姆嘆了口氣。" }),
      heal:C("智",11,{ att:1, sup:1, text:"你替莉姆包紮被貨箱劃傷的手，她挑眉：「醫術不錯，這份乾糧算診金。」" },
                    { text:"莉姆抽回手：「小傷而已，別耽誤我做生意。」" }),
      promise:C("魅",12,{ att:1, sup:1, text:"你承諾下次帶好貨來換，莉姆先賒給你一份補給：「我記帳，你記得還。」" },
                    { att:-1, text:"莉姆搖頭：「承諾我聽多了，現金比較實在。」" }),
      talk:C("魅",11,{ att:1, flag:"insight", text:"你問清每件貨的來歷，莉姆難得說了實話，還提醒你哪件最划算。" },
                    { att:-1, text:"莉姆笑咪咪地繞圈子，你什麼情報也沒問到。" }),
      flee:C("敏",10,{ text:"你轉身離開貨攤，莉姆的叫賣聲在身後漸漸遠了。什麼都沒買，錢包完好。" },
                    { text:"你走得太急，撞翻了路邊的籃子，只好幫忙撿完才離開。" })
    },
    traveler:{
      attack:C("力",11,{ bond:-1, text:"你對落難的旅人動手，對方驚恐地爬開，拖著傷腳躲進草叢，再也不敢出聲。" },
                    { bond:-1, hp:-4, text:"旅人拚命反抗，你反而被推倒在地，狼狽不堪。" }),
      threaten:C("力",11,{ bond:-1, gold:6, text:"你威脅旅人交出錢袋，對方顫抖著照做。金幣很輕，霧很重。" },
                    { bond:-1, text:"旅人寧死不從，你的威脅只換來沉默。" }),
      lie:C("魅",12,{ bond:-1, text:"你編了個假方向騙旅人，對方千恩萬謝地往錯的方向去了。你心裡不太舒服。" },
                    { text:"旅人看穿了你的謊，默默轉過頭去。" }),
      promise:C("魅",11,{ bond:1, text:"你承諾會回來接旅人，對方眼裡重新有了光：「我等你。說到做到。」" },
                    { text:"你的承諾聽起來太輕，旅人只是苦笑。" }),
      pray:C("魅",11,{ bond:1, hp:6, text:"你陪旅人一起祈禱，霧裡透出一點光，兩個人都安心了些。" },
                    { text:"祈禱聲散在霧裡，旅人還是疼得發抖。" }),
      trade:C("魅",12,{ sup:1, gold:-8, text:"你用金幣向旅人買下多餘的乾糧，公平交易，兩邊都鬆了口氣。" },
                    { text:"旅人搖頭：「我的乾糧不賣，那是命。」" }),
      sneak:C("敏",11,{ text:"你悄悄繞過旅人，沒有停留。身後的求助聲跟了你很久。" },
                    { bond:-1, text:"旅人看見你繞開，喊得更急了，你只能低頭快步離開。" }),
      flee:C("敏",10,{ text:"你轉身離開，假裝沒聽見。求助聲跟了你很久，才被霧吞掉。" },
                    { text:"你走得太快，扭傷了腳踝——和旅人一樣的傷。" })
    },
    runes:{
      attack:C("力",13,{ gold:8, text:"你砸碎石壁一角，小門被震開，裡面掉出幾枚金幣。古文字在碎片上閃了閃，熄了。" },
                    { hp:-8, text:"石壁比你的拳頭硬，反震讓你手臂發麻。" }),
      pray:C("魅",12,{ flag:"insight", text:"你對著古文字祈禱，文字緩緩排列成一句提醒，你記在心裡。" },
                    { text:"燭光都沒有的地方，祈禱只換來回音。" }),
      help:C("魅",11,{ bond:1, text:"你擦去石壁上的苔蘚，讓古文字重見天日。字跡亮起來的那一瞬，你像是聽見有人輕聲道謝。" },
                    { text:"苔蘚底下還是苔蘚，你白忙了一場。" }),
      lie:C("魅",13,{ gold:10, text:"你假裝讀懂了全文，照著猜測按下石磚——居然對了。小門後有金幣。" },
                    { hp:-5, text:"你唸錯了音節，石壁噴出一口嗆人的灰塵。" }),
      promise:C("魅",12,{ bond:1, flag:"insight", text:"你承諾會把這段文字傳下去，石壁上的字跡亮了起來，像是回應。" },
                    { text:"石壁沉默著，承諾散在空氣裡。" }),
      flee:C("敏",10,{ text:"你離開石壁，古文字在身後繼續流動，像沒人來過。" },
                    { hp:-3, text:"你退得太急，被門檻絆倒。" }),
      sneak:C("敏",12,{ gold:8, text:"你從小門的縫隙伸手進去，摸出幾枚金幣，沒驚動任何機關。" },
                    { hp:-6, text:"小門猛地夾住你的手，你費了好大勁才抽出來。" }),
      trade:C("魅",12,{ gold:-10, flag:"insight", text:"你把金幣放在石壁前當供品，文字排列成新的順序，你看懂了竅門。" },
                    { gold:-10, text:"金幣消失在石縫裡，什麼也沒發生。" }),
      heal:C("智",11,{ hp:8, text:"你在石壁下休息包紮，古文字的微光讓人安心。" },
                    { text:"你休息了，但石壁的寒氣讓傷口更疼。" })
    },
    disaster:{
      pray:C("魅",12,{ text:"你在亂流中祈禱，風向忽然偏了一點，你從縫隙裡穿了過去。" },
                    { hp:-9, text:"祈禱聲被亂流吞沒，碎石砸中你的肩膀。" }),
      talk:C("魅",13,{ text:"你對著亂流喊出它的名字——書裡寫過的舊名。亂流遲疑了一瞬，你衝了過去。" },
                    { hp:-10, text:"亂流不聽人話，你被掀翻在地。" }),
      help:C("力",12,{ bond:1, hp:-3, text:"你護住路邊受驚的小獸穿過亂流，自己挨了幾下碎石。小獸舔了舔你的手。" },
                    { hp:-10, text:"你自顧不暇，小獸早就跑了，你摔得不輕。" }),
      heal:C("智",12,{ hp:6, text:"你躲在{shelter}包紮，等亂流減弱才探出頭，傷口處理好了。" },
                    { hp:-8, text:"{shelter}不夠隱蔽，亂流捲進來打斷了你的包紮。" }),
      lie:C("魅",13,{ text:"你裝作已經倒下，亂流從你上方掠過，你爬著穿了過去。" },
                    { hp:-9, text:"裝死騙不過風，碎石照樣落下。" }),
      promise:C("魅",12,{ bond:1, text:"你承諾自己一定活著過去，咬牙穿過亂流。承諾，有時候是給自己的。" },
                    { hp:-10, text:"承諾沒能擋住碎石，你被吹得東倒西歪。" }),
      think:C("智",12,{ text:"你觀察亂流的間隙與節奏，抓準最弱的那一拍穿了過去。" },
                    { hp:-8, text:"你算錯了節奏，正好撞上最強的一波。" }),
      attack:C("力",13,{ text:"你揮劍劈開迎面而來的碎石，硬生生在亂流裡開出一條路。" },
                    { hp:-11, text:"碎石太密，你的攻擊落了空，人被掀翻在地。" }),
      sneak:C("敏",12,{ text:"你貼著地面匍匐前進，亂流從頭頂掠過，你毫髮無傷地穿了過去。" },
                    { hp:-8, text:"你爬得太慢，碎石砸在背上。" })
    },
    campfire:{
      attack:C("力",11,{ text:"你一腳踢散營火，火星四濺。今晚沒得休息了，霧從四面八方重新圍上來。", bond:-1 },
                    { hp:-6, text:"你踢翻了營火，火星燙傷了你的手，柴也散了一地。" }),
      threaten:C("力",11,{ bond:-1, text:"你對著黑暗放狠話，營火被你的氣勢嚇得小了一圈。今晚睡不安穩。" },
                    { hp:-4, text:"黑暗裡傳來低吼，你整夜沒敢合眼。" }),
      lie:C("魅",11,{ text:"你編了個故事騙自己今晚很安全，居然真的睡著了。醒來時火還沒熄。" },
                    { text:"謊言騙不過自己，你翻來覆去到天亮。" }),
      talk:C("魅",11,{ bond:1, hp:10, text:"你對著營火說起旅途的事，火光裡像有人在聽。說完，心裡輕了些。" },
                    { hp:4, text:"你自言自語到半夜，只睡了個淺覺。" }),
      pray:C("魅",11,{ hp:16, bond:1, text:"你在營火前祈禱，暖意包覆全身，舊傷和疲憊一起退了。" },
                    { hp:6, text:"祈禱讓你平靜了些，勉強睡了一覺。" }),
      help:C("魅",11,{ bond:1, hp:10, text:"你把營火生得更旺，添足了柴，才在火邊躺下。自己也睡了個好覺。" },
                    { hp:4, text:"你忙著添柴，忘了自己也需要休息。" }),
      promise:C("魅",11,{ bond:1, hp:12, text:"你承諾守好這一夜，火果然沒熄。天亮時，你精神很好。" },
                    { hp:4, text:"你半夜睡著了，火熄了，清晨被凍醒。" }),
      flee:C("敏",10,{ text:"你離開營火繼續趕路，夜色在身後合攏。火光縮成一個小點，你的腳步聲在霧裡格外清楚。" },
                    { hp:-4, text:"你摸黑趕路，摔了一跤，還不如留下來休息。" }),
      sneak:C("敏",11,{ hp:12, text:"你悄悄在營火邊找了個隱蔽角落，睡得安穩又安全。" },
                    { hp:2, text:"你藏得太隱蔽，半夜被自己的背包硌醒。" }),
      think:C("智",11,{ flag:"insight", hp:8, text:"你在火光下整理路線與見聞，想通了幾個關竅，才安心睡下。" },
                    { hp:4, text:"你想了太多，腦子停不下來，只睡了個淺覺。" }),
      trade:C("魅",11,{ sup:1, gold:-10, text:"路過的旅人用補給換了你的金幣和一夜營火，皆大歡喜。" },
                    { text:"今晚沒有旅人路過，營火只有你一個人。" })
    },
    liar:{
      pray:C("魅",12,{ att:1, text:"你為{npcName}祈禱，對方愣住了，難得說了句實話：「近路是真的，我只是想收引路費。」" },
                    { att:-1, text:"{npcName}翻了個白眼，轉身就走。" }),
      help:C("魅",11,{ att:1, bond:1, text:"你看出{npcName}其實有難處，伸手幫了一把。對方沉默半晌，給了你正確的情報。" },
                    { text:"你的好意被當成好騙，{npcName}笑得更假了。" }),
      heal:C("智",11,{ att:1, text:"你注意到{npcName}手上的傷，替對方包紮。謊言在疼痛面前，軟了下來。" },
                    { att:-1, text:"{npcName}抽回手：「少來這套。」" }),
      promise:C("魅",12,{ att:1, bond:1, text:"你承諾不追究，{npcName}鬆了口氣，把知道的全說了。" },
                    { att:-1, text:"你的承諾沒人信，{npcName}溜得比霧還快。" }),
      flee:C("敏",10,{ text:"你不理會{npcName}，徑直離開。謊言追不上你的腳步。" },
                    { hp:-4, text:"你走進{npcName}指的死路，繞了半天才出來。" }),
      sneak:C("敏",12,{ att:1, text:"你悄悄跟在{npcName}身後，看清了真正的近路在哪裡。" },
                    { att:-1, text:"{npcName}發現了你，笑著消失在霧裡。" }),
      trade:C("魅",12,{ gold:-10, att:1, text:"你付了引路費，{npcName}這次說的是實話，近路省了你不少力氣。" },
                    { gold:-10, att:-1, text:"你付了錢，{npcName}指的還是死路。" })
    },
    faction:{
      attack:C("力",13,{ att:-2, bond:-1, text:"你衝上去攻擊凱恩，劍還沒出鞘，兩群人先一起退開了。凱恩盯著你：「你的劍，指向錯的人了。」衝突散了，信任也散了。" },
                    { hp:-10, att:-2, bond:-1, text:"凱恩側身讓過你的攻擊，反手把你逼退。兩群人趁亂散開，你掛了彩，還成了所有人眼裡的麻煩。" }),
      pray:C("魅",12,{ bond:1, att:1, text:"你站在兩群人中間祈禱，聲音不大，卻讓所有人安靜下來聽完。按在腰間的手，一隻隻鬆開了。" },
                    { hp:-6, text:"你的祈禱被叫罵聲淹沒，混亂中挨了幾下。" }),
      lie:C("魅",13,{ bond:1, text:"你編了個「守護者正在看著」的謊，兩邊都心虛地退開了。" },
                    { hp:-7, att:-1, text:"謊言被戳穿，兩邊反而一起瞪著你。" }),
      promise:C("魅",12,{ bond:1, att:1, text:"你承諾替雙方作證，兩邊各退一步，約定改日再談。" },
                    { hp:-5, text:"沒人信你的承諾，推搡中你被擠到一邊。" }),
      threaten:C("力",13,{ bond:1, att:-1, text:"你放了狠話，兩邊被你的氣勢鎮住，悻悻散開。凱恩多看了你一眼。" },
                    { hp:-9, att:-1, text:"威脅激怒了所有人，你捲入混戰，掛了彩。" }),
      flee:C("敏",11,{ text:"你趁亂溜走，身後的對峙聲漸漸遠了。這不是你的戰爭。" },
                    { hp:-6, text:"你溜得太慢，被混亂的人群推倒。" }),
      sneak:C("敏",12,{ att:1, text:"你悄悄穿過人群，聽清了挑撥者的名字，告訴了凱恩。" },
                    { hp:-5, text:"你被人群擠來擠去，什麼也沒聽清。" }),
      heal:C("智",11,{ bond:1, att:1, text:"你替受傷的人包紮，血腥味淡了，火氣也淡了。對峙慢慢散去。" },
                    { hp:-4, text:"你忙著包紮，混亂中被撞倒。" }),
      trade:C("魅",12,{ gold:-12, bond:1, text:"你出錢請雙方喝一杯，酒桌上把話說開了。金幣花得值。" },
                    { gold:-12, text:"錢花了，酒喝了，架還是差點打起來。" })
    },
    rift:{
      attack:C("力",13,{ gold:10, text:"你揮劍劈向裂隙，凝結的星塵碎了一地，你撿起最亮的幾塊。" },
                    { hp:-9, text:"裂隙反彈了你的攻擊，氣浪把你推退數步。" }),
      pray:C("魅",12,{ clue:"rift", text:"你對著裂隙祈禱，光裡浮現歸還之門的形狀，你牢牢記住。" },
                    { text:"祈禱聲被裂隙吞沒，什麼也沒留下。" }),
      talk:C("魅",12,{ clue:"rift", text:"你對著裂隙喊出自己的名字，光那頭，好像有人應了一聲。你記住了門的形狀。" },
                    { hp:-4, text:"你的喊聲在裂隙裡迴盪，震得耳朵生疼。" }),
      help:C("魅",11,{ bond:1, text:"你把手伸進裂隙，想拉住光那頭的什麼——只握住一縷暖意。足夠了。" },
                    { hp:-5, text:"裂隙夾痛了你的手，你縮了回來。" }),
      lie:C("魅",12,{ gold:8, text:"你假裝裂隙那頭有人在叫你，趁光流波動時撈出一把星塵。" },
                    { hp:-6, text:"謊言在裂隙面前站不住腳，氣浪把你推開。" }),
      promise:C("魅",12,{ bond:1, clue:"rift", text:"你對著裂隙承諾一定會回家，光流安靜下來，門的形狀清晰了一瞬。" },
                    { text:"承諾散在光裡，裂隙合攏了。" }),
      flee:C("敏",10,{ text:"你退開裂隙，看著它在空氣中合攏，像什麼都沒發生過。" },
                    { hp:-4, text:"你退得太急，被裂隙的氣浪絆倒。" }),
      sneak:C("敏",12,{ gold:10, text:"你悄悄從裂隙邊緣撈走凝結的星塵，沒驚動光流。" },
                    { hp:-7, text:"裂隙猛地收縮，夾痛了你的手。" }),
      trade:C("魅",12,{ gold:-10, flag:"insight", text:"你把金幣丟進裂隙當供品，光流排列成規律的波形，你看懂了。" },
                    { gold:-10, text:"金幣消失在光裡，裂隙毫無回應。" }),
      heal:C("智",11,{ hp:10, text:"裂隙的光照在傷口上，暖暖的，疼痛退了一些。" },
                    { hp:-4, text:"光太刺眼，你頭暈目眩。" })
    },
    echo:{
      attack:C("力",12,{ att:-2, text:"你揮拳打向諾瓦，拳頭穿過殘影。諾瓦靜靜看著你，消散了。霧裡只剩下你自己的喘息聲。" },
                    { hp:-6, att:-2, text:"殘影的記憶如冷水灌入腦海，你頭痛欲裂。" }),
      threaten:C("力",12,{ att:-2, text:"你威脅諾瓦說出真相，殘影只是搖頭：「上一輪的我，也這樣急過。」" },
                    { att:-1, text:"諾瓦消散在霧裡，威脅落了空。" }),
      lie:C("魅",13,{ clue:"echo", att:-1, text:"你編了個身分騙諾瓦，殘影半信半疑，還是漏出了一段記憶。" },
                    { att:-1, text:"諾瓦看穿了你：「上一輪，我也騙過人。」殘影消散了。" }),
      pray:C("魅",12,{ clue:"echo", att:1, bond:1, text:"你為諾瓦祈禱，殘影的光柔和下來，留下一段完整的記憶。" },
                    { text:"祈禱聲散在霧裡，殘影還是斷斷續續。" }),
      help:C("魅",11,{ clue:"echo", att:1, bond:1, text:"你伸手想扶住諾瓦，雖然扶不住，殘影卻因此穩定下來，說完了那句話。" },
                    { text:"你的手穿過殘影，什麼也沒扶住。" }),
      heal:C("智",12,{ clue:"echo", att:1, text:"你試著用醫術理解殘影的「傷」，諾瓦苦笑：「我的傷，在門前。」記憶因此完整了。" },
                    { hp:-4, text:"殘影的記憶如冷水灌入腦海，你頭痛欲裂。" }),
      flee:C("敏",10,{ text:"你轉身離開殘影，諾瓦的聲音在霧裡追了你很久。" },
                    { hp:-3, text:"你走得太急，被霧裡的石頭絆倒。" }),
      sneak:C("敏",12,{ clue:"echo", text:"你悄悄跟著諾瓦的足跡，推敲出上一輪的路線。" },
                    { text:"足跡被霧吞沒，你跟丟了。" }),
      promise:C("魅",11,{ clue:"echo", att:1, bond:1, text:"你說，到了門前你不會停。諾瓦看了你很久，伸出手指，在你掌心的印記上輕輕劃了一下。「我也這樣說過。」他把那條路指給你，「你說到做到，就替我走完。」" },
                    { text:"你說，到了門前你不會停。諾瓦搖了搖頭：「上一輪，我也是這麼說的。」他沒再開口，衣角又散掉一截。" }),
      trade:C("魅",12,{ gold:-10, clue:"echo", att:1, text:"你把金幣放在殘影腳邊當供品，諾瓦嘆了口氣，留下一段記憶。" },
                    { gold:-10, text:"金幣落在霧裡，殘影毫無回應。" })
    },
    altar:{
      attack:C("力",12,{ gold:8, bond:-1, text:"你砸開祭壇底座，裡面藏著前人的供品金幣。燭火熄了，霧變冷了。" },
                    { hp:-8, bond:-1, text:"祭壇反噬，一道電光打在你的手背上。" }),
      threaten:C("力",12,{ bond:-1, text:"你威脅祭壇交出祝福，燭火猛地竄高又熄滅。什麼都沒得到。" },
                    { hp:-6, bond:-1, text:"燭火爆出一團火星，燙傷了你的手。" }),
      talk:C("魅",12,{ hp:10, text:"你對著祭壇說出心願，燭火輕輕搖曳，暖流包覆了你。" },
                    { text:"祭壇沉默著，你的話散在空氣裡。" }),
      help:C("魅",11,{ bond:1, hp:8, text:"你清理祭壇上的灰燼，重新點亮燭火。暖意回報了你。" },
                    { text:"你越清越亂，燭火差點熄了。" }),
      heal:C("智",11,{ hp:14, text:"你用祭壇的泉水清洗傷口，疼痛退了大半。" },
                    { hp:4, text:"泉水冰涼，傷口只好了一點。" }),
      lie:C("魅",13,{ hp:12, bond:-1, text:"你編了個虔誠的身分，祭壇居然信了，暖流包覆你。只是燭火晃了晃，像在看你。" },
                    { bond:-1, text:"燭火晃了晃，像是搖頭。什麼也沒發生。" }),
      promise:C("魅",12,{ bond:1, hp:12, text:"你承諾會記得這裡，燭火竄高，暖流包覆全身。" },
                    { text:"承諾太輕，燭火沒有回應。" }),
      search:C("感",11,{ flag:"insight", text:"你先觀察燭火與{thing}，確認沒有機關，還看懂了壇邊的提醒。" },
                    { hp:-4, text:"你盯著燭火太久，眼前發黑，差點碰倒祭壇。" }),
      flee:C("敏",10,{ text:"你離開祭壇，燭火在身後繼續燃燒，像在等下一個人。" },
                    { hp:-3, text:"你退得太急，撞翻了壇邊的石塊。" }),
      sneak:C("敏",12,{ gold:10, bond:-1, text:"你悄悄拿走壇上的供品金幣，燭火晃了晃，沒有熄滅。" },
                    { hp:-6, bond:-1, text:"你的手剛碰到供品，電光打在手背上。" })
    },
    crossroad:{
      attack:C("力",11,{ text:"你砍倒路邊的荊棘，清出一條直路，居然走對了。" },
                    { hp:-5, text:"荊棘比想像中硬，你的手被劃傷，路還是沒清出來。" }),
      pray:C("魅",11,{ text:"你在岔道口祈禱，霧裡透出一點光，照亮了正確的那條路。" },
                    { hp:-3, text:"祈禱完還是三條一樣的路，你只能擲銅板。" }),
      help:C("魅",11,{ bond:1, sup:1, text:"你幫路邊的旅人修好推車，對方告訴你正確的方向，還分了乾糧。" },
                    { text:"推車修不好，你們一起在岔道口發愁。" }),
      heal:C("智",11,{ hp:8, text:"你在岔道口休息包紮，精神好了，方向感也回來了。" },
                    { hp:-2, text:"你休息得太久，霧更濃了。" }),
      lie:C("魅",12,{ text:"你假裝自己認得路，大步走進中間那條——居然對了。自信有時候是地圖。" },
                    { hp:-4, text:"你自信地走錯了路，繞了好大一圈。" }),
      promise:C("魅",11,{ bond:1, text:"你承諾自己不再迷路，仔細記下每個標記，走出了岔道。" },
                    { hp:-3, text:"承諾擋不住霧，你還是繞了圈子。" }),
      sneak:C("敏",11,{ text:"你悄悄跟著前方旅人的腳印，走出了岔道。" },
                    { hp:-3, text:"腳印在霧裡斷了，你只能猜。" }),
      flee:C("敏",10,{ text:"你隨便選一條路快步離開，運氣不錯，沒有繞遠。" },
                    { hp:-4, text:"你跑進了死路，只能原路折返。" }),
      move:C("敏",11,{ text:"你爬上路邊的高樹俯瞰，三條路的走向一目了然。" },
                    { hp:-5, text:"你從樹上滑下來，摔得不輕，還是沒看清。" }),
      trade:C("魅",11,{ gold:-8, sup:1, text:"路邊的旅人收下金幣，告訴你方向，還賣給你一份乾糧。" },
                    { gold:-8, text:"旅人收了錢，指的方向卻是錯的。" }),
      threaten:C("力",11,{ bond:-1, text:"你威脅路邊的旅人指路，對方顫抖著指了正確的方向。" },
                    { bond:-1, hp:-3, text:"旅人被你嚇跑了，你只能自己猜。" })
    },
    lostpack:{
      attack:C("力",11,{ sup:1, text:"你一腳踢開背包，捕獸夾彈空了，裡面的補給撒出來，你撿了起來。" },
                    { hp:-6, text:"你踢中了捕獸夾，夾子咬住你的靴子。" }),
      pray:C("魅",11,{ bond:1, text:"你為失主祈禱，霧裡好像有人道謝。你沒有動背包，轉身離開——心裡很踏實。" },
                    { text:"祈禱完，背包還是靜靜躺在草叢裡。" }),
      help:C("魅",11,{ bond:1, sup:1, text:"你把背包整理好放在路邊顯眼處，還留了字條。失主後來託人送來一份乾糧致謝。" },
                    { text:"你整理背包時觸發了捕獸夾，幸好只是擦傷。" }),
      heal:C("智",11,{ hp:10, item:"治療繃帶", text:"你在背包旁休息，順手用裡面的繃帶包紮了傷口。" },
                    { hp:-3, text:"背包裡的藥早就過期了，傷口更疼了。" }),
      lie:C("魅",12,{ sup:1, bond:-1, text:"你假裝背包是你的，大方地拿走補給。草叢深處傳來一聲輕響，像有人踩斷了枯枝。" },
                    { bond:-1, text:"你的演技太差，路過的旅人瞪了你一眼。" }),
      sneak:C("敏",11,{ gold:9, bond:-1, text:"你悄悄翻走背包裡的金幣，把拉鍊拉回原樣。只有帶扣晃了晃，發出一聲輕響。" },
                    { hp:-6, text:"你的手被捕獸夾夾住，痛得直甩手。" }),
      flee:C("敏",10,{ text:"你不碰背包，徑直離開。有些東西，不拿比較好。" },
                    { hp:-3, text:"你走得太急，被草叢裡的繩子絆倒。" }),
      trade:C("魅",11,{ gold:-8, sup:1, text:"你把金幣留在背包裡當交換，拿走一份補給。公平，至少你這樣想。" },
                    { gold:-8, text:"你留了金幣，背包裡卻只有雜物。" }),
      threaten:C("力",11,{ bond:-1, text:"你對著草叢放狠話，驚起一群鳥。背包還是靜靜躺著。" },
                    { hp:-4, text:"你喊得太用力，驚動了捕獸夾，碎石彈中你的小腿。" })
    }
  };
  if (T[id] && T[id][intentId]) return T[id][intentId];
  /* 最後防線：依意圖類別給結果，敘事仍扣住本事件，不套通用獎勵。 */
  var G = {
    attack:C("力",12,{ text:"你正面出手，硬生生把局面扭了過來，{place}重新安靜下來。" },
                    { hp:-8, text:"你出手太急，反而吃了虧，退開時手臂還在發麻。" }),
    search:C("感",11,{ flag:"insight", text:"你仔細看過每一處細節，終於看懂了其中的關竅，心裡有了底。" },
                    { text:"你看了半天，霧把關鍵的地方都遮住了。" }),
    think:C("智",12,{ flag:"insight", text:"你冷靜下來，把線索一條條對上，應對的方法慢慢浮現出來。" },
                    { text:"思緒打了結，你只能深吸一口氣，硬著頭皮往前。" }),
    talk:C("魅",12,{ bond:1, text:"你的話起了作用，緊繃的氣氛一點點緩和下來。" },
                    { text:"話說出口，卻像落在霧裡，沒有回音。" }),
    pray:C("魅",12,{ hp:8, text:"你閉上眼祈禱，呼吸慢慢穩下來，順利度過了眼前這一刻。" },
                    { text:"只有風回答你，吹得衣角輕輕作響。" }),
    flee:C("敏",11,{ text:"你成功脫身，把麻煩留在身後，腳步聲漸漸只剩下自己的。" },
                    { hp:-6, text:"你沒能甩掉麻煩，帶著傷退開，喘得厲害。" }),
    sneak:C("敏",12,{ text:"你貼著陰影悄悄繞了過去，連霧都沒有驚動。" },
                    { hp:-6, text:"你的腳步聲出賣了你，暗處立刻有了動靜。" }),
    help:C("魅",11,{ bond:1, text:"你伸出的手被握住了，眼前的局面因此有了不同的結局。" },
                    { text:"你想幫忙，卻幫不上忙，只能看著對方搖頭。" }),
    promise:C("魅",12,{ bond:1, text:"你的承諾落了地，對方抬起頭，第一次認真看著你。" },
                    { text:"承諾說出口卻輕飄飄的，沒人回應。" }),
    lie:C("魅",12,{ gold:6, text:"謊言編得天衣無縫，你全身而退，心跳還沒慢下來。" },
                    { bond:-1, text:"謊言被一眼看穿，氣氛頓時變得尷尬。" }),
    threaten:C("力",12,{ bond:-1, text:"你的威脅起了作用，對方退了一步，不敢再靠近。" },
                    { hp:-5, bond:-1, text:"威脅沒嚇住對方，反而激怒了對方。" }),
    trade:C("魅",12,{ gold:-8, sup:1, text:"你談成一筆小買賣，換到一份補給，背包沉了一點。" },
                    { gold:-8, text:"這筆買賣，你吃了虧，錢袋輕了，臉色也不好看。" }),
    heal:C("智",11,{ hp:10, text:"你處理好傷口，疼痛退了一些，呼吸也順了。" },
                    { text:"你手忙腳亂，效果有限，傷口還在隱隱作痛。" }),
    move:C("敏",12,{ text:"你的身手派上了用場，穩穩通過了眼前這段路。" },
                    { hp:-7, text:"你差點失手，摔得不輕，半天才爬起來。" })
  };
  return G[intentId] || G.think;
}

function outcomeForIntent(sk, intentId, text){
  /* 攻擊/威脅不能被善意選項改寫：有專屬結果的事件直接走專屬結算 */
  if ((intentId === "attack" || intentId === "threaten") &&
      ["faction","merchant","traveler","echo","altar","campfire","rift","runes","disaster","crossroad","lostpack"].indexOf(sk.id) >= 0){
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
    /* 否定句路由：「我不拆解銅線，我推開巨石」不能被拆解路線攔截 */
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

function guardianOutcome(intentId, R){
  function C(attr, dc, s, f){ return { attr:attr, dc:dc + 1, sEff:s, fEff:f }; }
  var G = R.guardian;
  var T = {
    talk:C("魅",13,{ bond:1, gold:10, text:"你訴說來意，" + G + "緩緩讓開道路，將歸還碎片放入你掌心。" },
                   { hp:-6, text:G + "不為所動，你的話散在霧裡。它沒有催你，只是靜靜等著——像在等你換一種說法。" }),
    promise:C("魅",13,{ bond:2, gold:10, text:"你的承諾落了地，" + G + "將碎片放入你掌心：「記住你說的話。」" },
                   { hp:-6, bond:-1, text:"承諾聽起來太輕，" + G + "緩緩搖頭，碎片的光暗了一瞬。" }),
    attack:C("力",14,{ gold:14, text:"你正面挑戰" + G + "，硬生生逼退了門檻前的威壓。碎片在震動中落入你手中。" },
                   { hp:-12, text:G + "的力量遠超想像，你被震退數步，掌心發麻——但你看清了它出手前的那一瞬。" }),
    threaten:C("力",14,{ gold:10, bond:-1, text:"你的威脅讓" + G + "遲疑了一瞬，你趁隙取得碎片。它的目光追著你，像要把這份狠勁記住。" },
                   { hp:-10, bond:-1, text:"威脅激怒了" + G + "，威壓如牆壓來，你被震退數步，耳邊嗡嗡作響。" }),
    search:C("感",13,{ bond:1, gold:10, text:"你看懂了試煉的規律，照著節奏走完最後一步，" + G + "將碎片放入你掌心。" },
                   { hp:-6, text:"規律在最後一刻變了，你退回原點，但看懂了更多。" }),
    think:C("智",13,{ bond:1, gold:10, text:"你解開了試煉的關竅，" + G + "緩緩讓開道路，碎片落入你掌心。" },
                   { hp:-6, text:"思緒在關鍵處打結，你被震退——但剛才那一瞬的規律，已經留在你眼底。" }),
    pray:C("魅",13,{ bond:1, hp:10, gold:10, text:"你誠心祈禱，" + G + "的氣息柔和下來，碎片伴著暖光落入你掌心。" },
                   { hp:-5, text:"祈禱聲散在霧裡，" + G + "一動不動，像在等你換個方法。" }),
    help:C("魅",13,{ bond:2, gold:10, text:"你看出" + G + "身上的舊傷，伸手相助。守護者沉默半晌，將碎片放入你掌心。" },
                   { hp:-6, text:"你的好意沒能靠近" + G + "，被氣息震退。" }),
    heal:C("智",13,{ bond:1, hp:8, gold:10, text:"你替" + G + "處理舊傷，守護者緩緩低頭，碎片落入你掌心。" },
                   { hp:-6, text:"你靠近不了" + G + "的傷口，被震退數步。" }),
    lie:C("魅",15,{ gold:16, bond:-1, text:"你編了個天衣無縫的謊，騙過了" + G + "，碎片到手。只是碎片握在掌心，冷得不像話。" },
                   { hp:-10, bond:-1, text:G + "一眼看穿你的謊，氣息如牆把你震退。" }),
    sneak:C("敏",14,{ gold:12, text:"你悄悄繞到" + G + "身後，摘下碎片。守護者回頭時，你已經退到安全處。" },
                   { hp:-9, text:G + "早就發現了你，一爪把你逼回原點。" }),
    trade:C("魅",13,{ gold:-15, bond:1, text:"你獻上金幣與誠意，" + G + "收下供品，將碎片放入你掌心。" },
                   { gold:-15, hp:-5, text:G + "收下金幣，卻緩緩搖頭——還不夠。碎片的光，離你還差一步。" }),
    move:C("敏",14,{ gold:10, text:"你抓住試煉的間隙躍過門檻，碎片落入你掌心。" },
                   { hp:-9, text:"你躍得不夠遠，被氣息掃落，摔在門檻前。" })
  };
  return T[intentId] || T.talk;
}

var GUARDIAN_PASS_LINE = {
  forest:"古樹之靈垂下銀鈴，鈴聲輕得像一句「回來了」：「年輪記得那個人的承諾。碎片，拿去吧——別讓這句話也落空。」",
  ruins:"石像衛兵緩緩單膝跪下，胸口的凹槽打開：「帳，認了。碎片拿去，名字帶回去。」",
  market:"黑市掮客把碎片推過天平，笑容難得真了三分：「當票贖回了。這筆帳，從今天起算你的——別讓我失望。」",
  lake:"湖中倒影與你同時伸出手，碎片在兩隻手之間發亮：「沒說出口的那句，我替你收好了。回去的時候，記得說。」",
  mountain:"風暴巨鷹展開翅膀，山風把碎片的光吹到你掌心：「門開的時候，別只顧著回頭。這一次，往前走。」",
  city:"無冕之王站起身，王座廳的水面映出你的臉：「留下的人替離開的人守門。你若離開，就替我們把門外也守好。」"
};

var GUARDIAN_FAIL_LINE = {
  forest:"古樹之靈的銀鈴沒有響：「證據呢，旅人？年輪裡的話，你讀懂了嗎？」",
  ruins:"石像衛兵的脖頸緩緩轉回原位：「帳對不上。碎片是什麼，你還沒說清。」",
  market:"黑市掮客撥了撥天平：「價錢還沒談攏。抵押的是什麼，你想清楚再來。」",
  lake:"湖中倒影比你先一步搖頭：「那句話，你還沒準備好說出口。」",
  mountain:"風暴巨鷹收起翅膀，山風把你的話吹散：「回頭看見了什麼，你還沒說清。」",
  city:"無冕之王重新坐下，水面歸於平靜：「替誰守門，你還沒想清楚。」"
};

function guardianTrialOutcome(text, R){
  var idx = guardianTrialMatch(text, R);
  if (idx < 0 || !R.trial || !R.trial[idx]) return null;
  var tr = R.trial[idx];
  return { attr:tr.attr, dc:tr.dc + 1, trial:tr.t,
    sEff:{ bond:1, gold:10, text:"你照著「" + R.guardian + "」試煉的規矩——" + tr.t + "——一步一步走完最後一步。守護者緩緩讓開，碎片落入你掌心。" },
    fEff:{ hp:-6, text:"試煉的門檻把你震退，你退回原點喘氣——但「" + tr.t + "」的節奏，你已經看懂了一角。" } };
}






/* ---------- 開局編織 / 背景與細節回收 ---------- */
function traitNames(){ return S.traits.map(function(x){ return "〈" + x.name + "〉"; }).join("、").replace(/^〈無名旅人〉$/, "還沒被讀懂"); }


function wovenOpening(){
  var R = regionNow();
  return "你睜開眼時，" + R.sense + "。主神的聲音剛從耳邊退去，只留下你的名字——" + S.charName +
    "，和來歷「" + S.charBg + "」。" + traitNames() + "的本事還在你身上，弱點〈" + S.weakness.name +
    "〉也沒有被留在門外：" + S.weakness.desc + "前方是" + R.name + "，" + R.trail + "在霧裡若隱若現。" +
    "三枚歸還碎片散在三片土地深處，集齊它們，歸還之門才會打開。而你說過的每一句話——承諾、謊言、善意——都會有人記得。";
}

function bgReferenceLine(npc){
  /* 第一次被霧裡的人叫出名字：照那個人的身分說，殘影不會打聽新來的人 */
  var me = S.charName || "旅人";
  var id = null;
  for (var k in NPCS) if (NPCS[k] === npc) id = k;
  if (!npc) return "";
  if (id === "nova") return npcLineFor("nova");
  if (id === "rim") return "「" + me + "，對吧？」莉姆把你從頭看到腳，「新來的旅人，名字總是先傳到我這兒。」";
  if (id === "kain") return "「你就是" + me + "。」" + npc.name + "看了你一眼，「路上有人提過你。」";
  return "「你就是" + me + "？」" + npc.name + "打量你，「霧裡傳話快，新來的人，大家都會先聽說。」";
}

function pendingItemReference(){
  if (!S._usedItems || !S._usedItems.length) return null;
  var idx = S._itemRefIdx || 0;
  if (idx >= S._usedItems.length) return null;
  return S._usedItems[idx];
}

function npcLineFor(id){
  var npc = NPCS[id];
  var arr = npc.lines[attTier(S.attitudes[id])];
  if (!Array.isArray(arr)) return arr;
  var n = (S._npcLineCount && S._npcLineCount[id]) || 0;
  return arr[n % arr.length];
}

var ITEM_TRACES = {
  "藥水":"藥水的苦味還留在舌根，喉嚨裡有一點溫熱。",
  "月光藥劑":"月光藥劑的清涼還沿著傷口微微發亮。",
  "治療繃帶":"新包的繃帶勒著手臂，藥味淡淡的。",
  "星塵粉":"指尖還沾著星塵粉，在霧裡一閃一閃。",
  "星核":"星核的餘溫還留在掌心，像握過一顆小小的太陽。",
  "命運骰子":"掌心還留著命運骰子的熱度，像它隨時會自己翻面。",
  "回響鈴":"回響鈴的餘音還沒散，霧裡偶爾有人影抬頭。",
  "筆記本":"筆記本上的墨跡還沒乾，你剛才記下的字在口袋裡發燙。"
};

function itemTraceLine(name){
  return ITEM_TRACES[name] || ("你先前用過的「" + name + "」，痕跡還留在身上。");
}

/* 結果尾巴：特質/弱點在現場自然回收（間隔出現，不每一幕重複） */
var TRAIT_SCENE = {
  "爆破手":"你對爆炸前那一秒安靜的熟悉，在這一刻救了你。",
  "醫者":"你下手的位置又輕又準，像做過千百次。",
  "交涉者":"你把話說得不急不慢，一個字也沒有卡住。",
  "潛行者":"你的腳步沒有聲音，這是練出來的。",
  "武者":"身體比腦袋先記得戰鬥的節奏。",
  "博學者":"讀過的東西，在這一刻派上了用場。",
  "野外好手":"你的手腳比腦袋先知道該往哪去。",
  "表演者":"有人看著，你反而更穩了。",
  "觀察者":"別人忽略的那一格，你看見了。",
  "工匠":"壞掉的東西到你手裡，都有第二次機會。",
  "鷹眼":"你的目光越過霧，落在最關鍵的地方。",
  "鐵骨":"骨頭比石頭硬——你硬是撐住了。",
  "疾風步":"風追不上你，你先一步到了。",
  "博聞強記":"讀過的都記得，這一刻全用上了。",
  "領袖氣質":"你開口的時候，連自己都覺得這話站得住。",
  "回響共鳴":"你聽得見這片土地說話，剛才它說了什麼，你懂了。"
};

var WEAKNESS_SCENE = {
  "怕水":"水聲在耳邊放大，膝蓋先軟了半分。",
  "怕高":"你下意識往下看了一眼，膝蓋先投降了。",
  "怕黑":"暗處的聲響被放大，動作慢了半拍。",
  "路痴":"方向感在這一刻散了，你遲疑了一下。",
  "怕生":"對方的目光讓你話到嘴邊，又散了。",
  "體弱":"力氣先見了底，手臂沉得抬不起來。",
  "健忘":"關鍵的那一步，你想起得太晚了。",
  "怕火":"熱浪逼近，你先退了半步。",
  "怕痛":"疼痛的想像先一步攥住了你。",
  "嘴笨":"腦中的話很完整，出口就散了。"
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
    return WEAKNESS_SCENE[S.weakness.name] || "你最怕的那一面在這時候拖住了你，動作慢了半拍。";
  }
  return "";
}

function rareNarrative(cfg){
  if (cfg._rareKind === "item") return "就在這時，霧裡閃過一道不屬於這裡的光——〈" + cfg._rareItem + "〉落在你腳邊，像是被誰特意留下的。";
  if (cfg._rareKind === "dialogue") return "霧裡有人低聲提醒了你一句，你回頭時，只看見一個走遠的背影。";
  if (cfg._rareKind === "resonance") return (S.shards > 0 ? "背包裡的碎片輕輕震了一下，暖意沿著指尖爬上來" : "指尖的星塵輕輕震了一下，暖意沿著指紋爬上來") + (S.hp < S.maxHp ? "，傷口都不那麼疼了。" : "。");
  return "";
}

/* ---------- 幕承接：上一幕後果 + 往區域深處移動 ---------- */
var NPC_EXIT = {
  rim:"身後傳來天平收起的叮噹聲，莉姆的貨攤很快被霧吞沒，只剩香料味還沾在衣角。",
  kain:"凱恩的手始終按在劍柄上，朝另一個方向走去，腳步聲很快被霧抹平。",
  nova:"諾瓦的身影在你身後散開，霧重新合攏，像他從未站在那裡。"
};

function prevConsequence(prev, nextNpcId, R){
  if (!prev) return "";
  if (prev.kind === "levelup") return (S.level || 0) % 2 === 0 ? "新得的力量還在身體裡發熱，你活動了一下手指，重新上路。" : "剛翻開的那張命運牌還在眼前晃，你握了握拳，繼續走。";
  if (prev.kind === "skill") return "主神賦予的權柄沉在掌心，你握了握拳，繼續往前走。";
  if (prev.npcId && nextNpcId && prev.npcId === nextNpcId)
    return NPCS[prev.npcId].name + "還沒走遠，你們的路又在這裡碰上了。";
  if (prev.npcId === "rim" && prev.skelId !== "merchant")
    return "莉姆的笑聲在身後漸漸遠了，帳本合上的輕響還留在耳邊。";
  if (prev.npcId && NPC_EXIT[prev.npcId]) return NPC_EXIT[prev.npcId];
  var ok = prev.outcome === "success" || prev.outcome === "crit";
  var map = {
    ambush: ok ? R.creature + "的哀鳴還在身後，你把背包帶子勒緊，繼續往前。"
               : "傷口還在隱隱作痛，你咬著牙把背包背穩，一步一步往前挪。",
    trap:"身後的機關輕輕扣回原位，你踩著碎石，離開了那段通道。",
    traveler:"旅人的道謝聲漸漸遠了，你把背包帶子勒緊，繼續趕路。",
    runes: ok ? "石門在身後緩緩合上，古文字的光熄了，路在前方重新變暗。" : "石壁在身後沉默著，古文字的光還在霧裡流動，你沒有再回頭。",
    disaster:"亂流過去了，碎石還在腳邊滾動。你抖掉肩上的灰，往前走。",
    campfire:(S.log || []).filter(function(e){ return e.type === "event-start" && e.skel === "campfire"; }).length >= 2
      ? "醒來時火已經熄了，石圈裡的灰還帶著一點餘溫。你收好東西上路。"
      : "天亮了。營火只剩一縷青煙，你把灰燼踩熄，迎著霧重新出發。",
    rift:"裂隙合攏後，空氣裡還留著房間燈光的味道。你深吸一口氣，轉身往前。",
    altar:"祭壇的燭火在身後縮成一個小點，暖意還留在胸口。",
    crossroad:"你選的那條路在腳下延伸，霧在兩旁退開又合攏。",
    lostpack:"那個背包被你留在原地，草叢在身後輕輕晃動，很快就看不見了。"
  };
  if (map[prev.skelId]) return map[prev.skelId];
  /* 剛入隊的同伴就在身邊：不再用「身後很遠」那類離場句 */
  var cid = /^comp_/.test(prev.skelId || "") ? String(prev.skelId).slice(5) : null;
  if (cid && typeof COMPANIONS !== "undefined" && COMPANIONS[cid] && (S.party || []).some(function(p){ return p.id === cid; }))
    return COMPANIONS[cid].name + "把行囊往肩上提了提，跟著你離開了那裡。";
  if (typeof EXTRA_EXIT !== "undefined" && EXTRA_EXIT[prev.skelId]) return EXTRA_EXIT[prev.skelId];
  return ok ? "你把剛才的事留在身後，腳步比來時穩了一點。"
            : "剛才的失手還壓在心口，你記下教訓，還是往前走——路沒有因為一次失敗就消失。";
}

function depthLine(R, pos){
  var variants = [
    ["你沿著" + R.trail + "往深處走，霧在兩旁慢慢退開。",
     "你踏上" + R.trail + "，腳步聲被霧吞掉一半，只剩呼吸還在。"],
    ["路在這裡收窄，只容得下一個人側身過去。",
     "兩旁的景物向中間靠攏，你側身通過，衣角擦過冰涼的霧。"],
    [R.approach + "。路邊的刻痕變密了，舊腳印只往一個方向去。",
     R.approach + "。霧裡的聲音停了一拍，像在聽你的腳步。"],
    ["走過一半，霧比來時更濃，碎片的光像在霧後呼吸，你離深處越來越近。",
     "路程過半，霧牆一層層退開又合攏，碎片的光在前方若隱若現。"],
    ["路邊立著一塊被摸亮的石頭，刻痕朝著深處。你的腳步慢下來。",
     "地上的灰有一圈被掃開的痕跡，像不久前有人在這裡停過。"],
    [R.approach + "。岔路到此為止，腳印在霧裡排成一列。",
     R.approach + "。石階一級一級往上，邊緣被踩得發亮。"]
  ];
  var arr = variants[Math.min(pos, 5)];
  var line = arr[(S.turnsUsed + S.regionIdx) % arr.length];
  if (S.hp <= S.maxHp * 0.3 && pos > 0 && (!S._woundLineTurn || S.turnsUsed - S._woundLineTurn >= 3)){
    S._woundLineTurn = S.turnsUsed;
    line += "傷口每走一步都扯一下，你還是沒有停。";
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
      parts.push("他的肚子叫得比求助聲還大聲，眼睛一直往你的背包瞟。");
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
    .replace(/\{npcName\}/g, ev.npcId ? NPCS[ev.npcId].name : "對方")
    .replace(/\{npcLine\}/g, "")
.replace(/\{name\}/g, S.charName || "旅人");
}

function actGuardianLine(){
  var i = S.regionIdx, a = S.acts[i + 1], g = regionNow().guardian;
  if (!a) return null;
  if (i === 0) return "「你懷裡那本手記，」" + g + "說，「寫的人也從這裡走過，問過我同一個問題。」";
  if (i === 1){
    if (a.idx === 0 && a.ok) return "「你在界碑上看見我的稱號了。」" + g + "的聲音低下來，「我也曾站在你現在的位置。」";
    if (a.idx === 2) return "「你刮掉了留給你的那一格。」" + g + "看著你的手，「刮得掉石頭上的字，刮不掉霧記得的事。」";
    return "「你讀過那塊界碑了。」" + g + "說，「上面每一個人，都曾站在你現在的位置。」";
  }
  if (a.idx == null) return "「你讀過那本手記了。」" + g + "說，「讀完之後怎麼對待它，你沒有說，霧也就不替你說。」";
  if (a.idx === 0) return "「你答應了要把那個名字帶回去。」" + g + "的聲音第一次有了起伏，「那我就不攔你太久。」";
  if (a.idx === 1) return a.ok ? "「你知道我的名字了。」" + g + "沉默了很久，「很久沒有人這樣叫我。」"
                               : "「你拿那一頁去對我刮掉的字。」" + g + "說，「對不對得上，名字都簽在紙上了。」";
  return "「你燒掉了那一頁。」" + g + "點點頭，「很好。從這裡開始，只看你自己。」";
}

function keeperEndLine(type){
  var g = gateKeeperIds(); if (!g.length) return "";
  var n = compNames(g);
  if (type.indexOf("return") === 0) return "\n" + n + "留在了霧裡的門前。你寫故事時，把" + (g.length > 1 ? "他們" : "這個") + "名字寫在了最前面。";
  if (type === "stay") return "\n" + n + "也站在別的門前。霧裡的守門人，從此不只一個。";
  return "\n" + n + "還站在霧裡的門前，不知道你沒能走到最後。";
}

function computeIdentity(type){
  var f = storyFeats(type), best = END_IDENTITIES[END_IDENTITIES.length - 1], bestScore = 0;
  END_IDENTITIES.forEach(function(I){ var s = I.test(f); if (s > bestScore){ bestScore = s; best = I; } });
  var route = S.regions.map(regionName).join("、"), last = regionName(S.regions[S.regions.length - 1]);
  function fill(t){
    return t.replace(/\{name\}/g, S.charName || "旅人").replace(/\{route\}/g, route).replace(/\{last\}/g, last)
      .replace(/\{party\}/g, partyNames().join("和") || "同行的人")
      .replace(/\{crew\}/g, f.gang || f.tribute ? "霧狼幫的人" : ((S.party.length || S.partyLeft.length) ? "跟過你的人" : "被你搜刮過的人"))
      .replace(/\{firstFight\}/g, f.firstFight ? "「" + f.firstFight + "」那一仗" : "第一次動刀");
  }
  return { id:best.id, title:best.title, text:fill(best.text), ghost:fill(best.ghost || ""), facts:identityFacts(f) };
}

/* 點建議卡送出的字，是一件完整的事，不算「還想順手做別的」 */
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


/* ============================================================
   擴充（三十）：讀得懂更多說法、失敗也有後續、自動前進、狀態收進背包頁。
   新增的存檔欄位都可有可無：舊存檔讀進來，沒有的欄位就當作 0／空。
   ============================================================ */
function gEaseDc(d){
  if (!(d > 0) || typeof S === "undefined" || !S || S.mode === "tavern") return d;
  var cut = (S.regionIdx || 0) === 0 ? 2 : ((S.regionIdx || 0) === 1 ? 1 : 0);
  return cut ? Math.max(9, d - cut) : d;
}

function guardianFailText(){
  var R = regionNow(), n = (S && S.guardianFails) || 0, left = guardianTriesLeft() - 1; /* 這次失手之後還剩幾次 */
  if (left <= 0)
    return R.guardian + "不再看你了。門檻上的光一寸寸暗下去，你知道，它已經不打算再聽你開口。";
  if (left === 1)
    return R.guardian + "的威壓沉了下來，像在數你剩下的機會：「最後一次。想清楚，再開口。」";
  if (n <= 0) return GUARDIAN_FAIL_LINE[R.id] || "";
  return [
    R.guardian + "沒有再開口，只是等著。你說的方向不對，或者還少了一樣能拿出來的證據。",
    R.guardian + "收回目光。這片土地上你經歷過的事，也許就是它要的答案。"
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
