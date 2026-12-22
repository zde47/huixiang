/* 純資料：NPC、同伴與遭遇分類表。禁止 DOM。 */


var NPCS = {
  nova:{ name:"諾瓦", title:"灰袍旅者", note:"上一輪走到門前的旅人，如今只剩殘影，知道的比說的多。",
    lines:{ low:["「……又是這樣。你們這些新來的，總是不聽勸。」","「別用那種眼神看我。我當年也以為自己是例外。」"],
            mid:["「小心點。你說過的話，我在霧裡都聽得見。」","「往前走吧。路不會自己變短，但你會慢慢看懂它。」"],
            high:["「你和上一輪的我不一樣。也許，你真的能走出去。」","「走到門前的時候，記得回頭看一眼——然後再決定。」","「霧今天比較薄。是你走出來的，還是它讓你的？」"] } },
  rim:{ name:"莉姆", title:"貨攤主人", note:"天平與帳本都記得清清楚楚，笑起來像剛算完一筆帳。",
    lines:{ low:["「哼，不買就別擋著我做生意。」","「帳我都記著呢。這位客人，最好別再賒了。」"],
            mid:["「價格公道，童叟無欺——至少對你是這麼說的。」","「又見面了，旅人。錢袋還在嗎？那就好談。」","「先看貨，再談價。我的天平，從不說謊——大概。」"],
            high:["「老顧客了，送你一句免費情報：別相信太便宜的好運。」","「你這個人，帳算得清，人情也記得。這種客人，我喜歡。」"] } },
  kain:{ name:"凱恩", title:"迷霧騎士", note:"劍很少出鞘，出鞘必有理由。",
    lines:{ low:["「讓開。我不和優柔寡斷的人同行。」","「你的腳步聲太猶豫了。霧會替你做決定。」"],
            mid:["「我的劍，只為值得的理由出鞘。」","「站穩。前面那段路，不會對誰客氣。」","「聽霧的聲音。安靜下來的地方，通常有事。」"],
            high:["「你證明了自己。若有需要，我的劍站在你這邊。」","「你的選擇，我都看在眼裡。繼續這樣走下去。」"] } }
};

var NPC_INNER = {
  nova:{ up:"這個人和上一輪的我不一樣。也許，門真的會為這位旅人開。",
         down:"又是這樣……我當年也是從這一步開始走錯的。",
         flat:"先看著吧。這位旅人的回響還沒定型。" },
  rim:{ up:"這位客人值得留個好價錢——下次再說，先記在帳上。",
        down:"哼，帳我都記著，一筆都不會少。",
        flat:"笑容先掛著，價格看情況再變。" },
  kain:{ up:"這位旅人的選擇，值得我站在旁邊。劍，可以為其出鞘。",
         down:"優柔寡斷。霧會替他做決定。",
         flat:"再觀察一會兒。劍還不用出鞘。" }
};

/* ============================================================
   擴充（六）：試玩回報改版。
   事件六型態完全隨機抽（同刻印同一條路）、同行的夥伴、遭遇戰與名聲、
   事件連鎖（放走的人回來、被搜刮的人找上門、有人想投靠）、
   碎片多種取法、無名者的手記（三幕主線）、依行為長成的結局身分。
   規則層算結果；說書人只改寫文字，關著時用範本。
   ============================================================ */
var KIND_NAME = { fight:"遭遇戰", ally:"同行", trade:"交易", puzzle:"謎題", choice:"抉擇", explore:"探索" };

var EVENT_KIND = {
  ambush:"fight",
  traveler:"choice", pilgrims:"choice",
  merchant:"trade", hermit:"trade", smith:"trade", dicestall:"trade",
  runes:"puzzle", trap:"puzzle", echo:"puzzle", rift:"puzzle", belltower:"puzzle", armory:"puzzle",
  liar:"choice", faction:"choice", altar:"choice", crossroad:"choice", courier:"choice", ferry:"choice",
  disaster:"explore", lostpack:"explore", bridge:"explore", hollow:"explore", eyrie:"explore", campfire:"explore"
};

var STORY_KINDS = ["fight","ally","trade","puzzle","choice","explore"];

/* 抽型態的權重：交易事件較少，免得一路都是攤子 */
var KIND_WEIGHT = { fight:2, ally:1.5, trade:0.7, puzzle:2, choice:2, explore:2 };

var ACTS_ON = true;


/* ---------- 同行的夥伴 ---------- */
var COMPANIONS = {
  bard:{ name:"洛恩", title:"弦斷的吟遊者", attr:"魅", fight:0, like:["help","promise","spare"], hate:["lie","plunder"],
    lines:{ ask:"洛恩撥了一下斷過的弦：「這個問題值一首歌，可惜不是現在唱。」", like:"洛恩撥了一下弦：「這一段，要寫進歌裡。」",
            hate:"洛恩的琴沒有響。過了一會兒才說：「這一段，我不知道該怎麼唱。」",
            leave:"洛恩把琴背好，站在路口沒有跟上來：「{mem}——那時候我就知道，這首歌的結局不是我想寫的。」說完轉身走進霧裡。" } },
  hunter:{ name:"薩爾", title:"老獵人", attr:"感", fight:1, like:["force","threat"], hate:["evade"],
    lines:{ ask:"薩爾的目光沒離開前方：「問題留到火堆邊再說。現在先看路。」", like:"薩爾把弓弦拉緊又放鬆：「不錯。你不怕。」",
            hate:"薩爾吐掉嘴裡的草根：「又躲？霧裡躲得掉一次，躲不掉一輩子。」",
            leave:"薩爾在岔口停下：「{mem}。我要找的是敢回頭的人。」他看了你最後一眼，就往另一條路去了。" } },
  thief:{ name:"琪可", title:"手快的小賊", attr:"敏", fight:0, like:["lie","plunder","evade"], hate:["promise","help"],
    lines:{ ask:"琪可聳聳肩：「問我？我只知道哪裡有錢、哪裡有麻煩——眼前這個是麻煩。」", like:"琪可吹了聲口哨：「你這人，越來越對我胃口了。」",
            hate:"琪可翻了個白眼：「又來？好人在霧裡活不長的。」",
            leave:"一早醒來，琪可不見了，連帶你錢袋裡幾枚金幣。地上用炭寫著一行字：「{mem}——我們不是一路人。」" } },
  mason:{ name:"鐸", title:"石匠學徒", attr:"力", fight:0, like:["help","spare"], hate:["plunder","threat"],
    lines:{ ask:"鐸握緊腰間的鑿子，低聲說：「師傅的事……等這段路走完，我再慢慢跟你說。」", like:"鐸摸了摸腰間的鑿子：「師傅也會這樣做。」",
            hate:"鐸低著頭走在後面，很久都沒說話。",
            leave:"鐸把那把鑿子收進包袱，向你鞠了一躬：「{mem}。師傅說過，刻在石頭上的事擦不掉。我得自己走了。」" } },
  gang:{ name:"灰牙", title:"霧狼幫頭目", attr:"力", fight:2, like:["plunder","force","threat"], hate:["spare","help"],
    lines:{ ask:"灰牙哼了一聲：「少廢話，先把眼前這關過了。」", like:"灰牙咧開缺了門牙的嘴：「這才像樣。」",
            hate:"灰牙把狼皮往肩上一甩：「手軟的人帶不動霧狼幫。」",
            leave:"灰牙帶著霧狼幫的人散進霧裡，只丟下一句：「{mem}，你已經不是我們要跟的人了。」" } }
};

var TAG_WORD = { help:"幫了人", promise:"許了承諾", lie:"說了謊", threat:"威脅了人", force:"動了刀", evade:"躲開了", spare:"饒過了對手", plunder:"搜刮了對手" };

var COMP_EVENT = { comp_bard:"bard", comp_hunter:"hunter", comp_thief:"thief", comp_mason:"mason" };


/* ---------- 新事件 ---------- */
var FOE_NAME = { bandits:"傭兵", chain_revenge:"那群人", wolves:"頭狼", revenant:"空盔甲" };

var HUMAN_FOE = { bandits:1, chain_revenge:1 };

var FIGHT_APPROACH = { ambush:["force","force","watch"] };

/* 不是人的對手，饒過與搜刮的寫法各自不同（狼不會「倒下」後還被逼退，空盔甲不是「牠」） */
var SPOIL_TEXT = {
  wolves:{ note:"讓頭狼帶著狼群退開。",
           spare:"你沒有追。頭狼叼起一隻落後的幼狼，帶著狼群退進霧裡，走前回頭看了你一眼。",
           plunder:"你把狼群丟下的獵物堆又翻了一遍，連骨頭縫裡卡著的錢都摳了出來。" },
  revenant:{ note:"讓它散回霧裡。",
           spare:"你沒有再補一擊。甲片一片片散回霧裡，頭盔落地前，最後一次轉向你。",
           plunder:"你把散落的甲片一片片翻開，夾層裡藏著前一個旅人的錢，你全收進了背包。" }
};
export { NPCS, COMPANIONS, COMP_EVENT };
