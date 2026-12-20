/* 純資料：新版世界觀人物（江萊、小滿、林姐）、現代旅人同伴與遭遇分類表。禁止 DOM。 */

var NPCS = {
  jianglai:{ name:"江萊", title:"渡口擺攤的男人", note:"總是笑瞇瞇地替小滿裁紙研磨，紙卻老是裁歪。渡口下雨時他從不催人。",
    lines:{ low:["「紙又裁歪了……沒事，客官先坐，外頭雨大。」","「別急著趕路，渡口這邊安靜，歇口氣再說。」"],
            mid:["「這張紙裁得還行吧？小滿老嫌我手笨。」","「又路過渡口啦？今天雨下得剛剛好，要不要託小滿寫封信？」","「霧裡冷得很，喝杯熱茶再走吧。」"],
            high:["「你這人走路穩當多了。有空常來渡口坐坐，茶一直熱著。」","「只要人還在這裡好好過日子，就沒什麼好急的，對吧？」"] } },
  xiaoman:{ name:"小滿", title:"代筆攤姑娘", note:"坐在雨棚下替人寫信，一封三文。字跡清秀，卻絕不肯替任何人寫「我會回來」。",
    lines:{ low:["「寫信一封三文。寫給誰？想不起來也沒關係，先空著。」","「爸裁的紙又歪了……客人你要寫什麼？」"],
            mid:["「寫信一封三文。家書、報平安都行，就是別讓我寫『我會回來』。」","「前面那幾位排隊的客人怎麼天天都在……唉，先幫你寫吧。」","「字寫清楚了，霧才不會把話吃掉。」"],
            high:["「又是你呀，今天給你挑張我親手裁的齊整紙。」","「你身上帶的霧比上次淡了點。這次想把信寄給誰？」"] } },
  lin:{ name:"林姐", title:"舊物拾遺攤主", note:"在各處霧中擺著折疊桌收舊物，記帳清楚得嚇人。總說沒帶走的東西最值錢。",
    lines:{ low:["「不換就別翻亂了，每件東西都連著別人的記性。」","「現金或舊物都行，就是別跟我開空頭支票。」"],
            mid:["「看看需要什麼？雨傘、止痛藥、手電筒，都是霧裡救命的實用品。」","「又碰上了。這次口袋裡有帶夠零錢嗎？」","「先看貨再開口，我這攤子從不賣沒用的花架子。」"],
            high:["「老熟客了，送你一句提醒：這片霧裡，越不敢看清的東西越會追著你跑。」","「你這人說到做到，這趟走得出去的。」"] } }
};

var NPC_INNER = {
  jianglai:{ up:"真好，渡口今天也熱熱鬧鬧的。小滿看起來挺開心。",
             down:"客人好像不太高興……是我茶泡淡了嗎？",
             flat:"雨還在下，紙再重裁一張好了。" },
  xiaoman:{ up:"這個人說話真誠，不像那些只會寫空話的人。",
            down:"怎麼又是那種隨口答應卻做不到的人……",
            flat:"先磨好墨，等客人想清楚寫給誰吧。" },
  lin:{ up:"這旅人腦子清楚，值得留點好東西給他。",
        down:"嘴上說得漂亮，帳可沒算清。",
        flat:"先看他怎麼選，東西不急著收。" }
};

var KIND_NAME = { fight:"魘遭遇", ally:"同行旅人", trade:"舊物交換", puzzle:"遺憾線索", choice:"霧中抉擇", explore:"地區探索" };

var EVENT_KIND = {
  ambush:"fight",
  traveler:"choice", pilgrims:"choice",
  merchant:"trade", hermit:"trade", smith:"trade", dicestall:"trade",
  runes:"puzzle", trap:"puzzle", echo:"puzzle", rift:"puzzle", belltower:"puzzle", armory:"puzzle",
  liar:"choice", faction:"choice", altar:"choice", crossroad:"choice", courier:"choice", ferry:"choice",
  disaster:"explore", lostpack:"explore", bridge:"explore", hollow:"explore", eyrie:"explore", campfire:"explore"
};

var STORY_KINDS = ["fight","ally","trade","puzzle","choice","explore"];

var KIND_WEIGHT = { fight:2, ally:1.5, trade:0.7, puzzle:2, choice:2, explore:2 };

var ACTS_ON = true;

/* ---------- 同行的其他旅人（各自帶著遺憾，同時最多兩位） ---------- */
var COMPANIONS = {
  bard:{ name:"阿哲", title:"街頭吉他手", attr:"魅", fight:0, like:["help","promise","spare"], hate:["lie","plunder"],
    regret:"答應過生病的朋友寫完那首歌，卻拖到對方再也聽不見。",
    lines:{ ask:"阿哲按住斷了一根的吉他弦：「這問題得等霧散點再聊，現在先顧眼前。」",
            like:"阿哲輕輕撥了一聲和弦：「剛才那句，聽起來像真心話。」",
            hate:"阿哲把吉他背回身後，沉默了半拍：「我不喜歡這種做法。」",
            leave:"阿哲把吉他袋拉鏈拉上，停在路口沒有跟來：「{mem}——看來我們想走出去的方式不一樣。」說完轉身走進霧裡。" } },
  hunter:{ name:"陳叔", title:"退休搜救員", attr:"感", fight:1, like:["force","threat"], hate:["evade"],
    regret:"山難搜救那天撤隊早了半小時，一直放不下沒找回來的年輕隊員。",
    lines:{ ask:"陳叔把手電筒光壓低：「別分心，先看清楚腳下和暗處的動靜。」",
            like:"陳叔點了點頭，把裝備帶勒緊：「對，面對它才走得出去。」",
            hate:"陳叔皺起眉頭：「又繞開？在霧裡躲得過一次，躲不過下一轉角。」",
            leave:"陳叔在岔口停住腳步：「{mem}。我想跟敢正眼看過去的人一起走。」他把手電筒收進口袋，轉往另一側。" } },
  thief:{ name:"小葵", title:"翹家少女", attr:"敏", fight:0, like:["lie","plunder","evade"], hate:["promise","help"],
    regret:"跟家裡大吵一架跑出來，明明想回去卻拉不下臉打那通電話。",
    lines:{ ask:"小葵雙手插進連帽外套口袋：「問我？我只知道哪裡能溜、哪裡會倒楣。」",
            like:"小葵挑眉笑了一下：「不錯嘛，比我想像中聰明多了。」",
            hate:"小葵翻了個白眼：「又當好人？管別人的遺憾管太多會出事的。」",
            leave:"休息醒來時小葵已經不見了，地上壓著一張便利貼：「{mem}——我們不同路，各自保重。」" } },
  mason:{ name:"阿凱", title:"水電師傅", attr:"力", fight:0, like:["help","spare"], hate:["plunder","threat"],
    regret:"工地出事那天忘了提醒師傅斷總電，從此不敢再碰配電箱。",
    lines:{ ask:"阿凱握緊工具袋背帶，低聲說：「安全第一，先把眼前這個關口處理好。」",
            like:"阿凱呼出一口氣，點了點頭：「這樣做才對得起良心。」",
            hate:"阿凱低頭不語，腳步慢了半拍。",
            leave:"阿凱把扳手收進工具袋，朝你點了點頭：「{mem}。我來這裡是想補救的，不是為了多欠一筆。我先走了。」" } },
  gang:{ name:"阿豪", title:"互助會頭頭", attr:"力", fight:2, like:["plunder","force","threat"], hate:["spare","help"],
    regret:"公司倒閉那晚一個人扛不住跑了，現在只想抓緊一堆人當靠山。",
    lines:{ ask:"阿豪哼了一聲：「少囉嗦，先解決眼前再談別的。」",
            like:"阿豪拍了拍你的肩：「夠硬氣，霧裡就該這樣才不會被吃掉。」",
            hate:"阿豪嘖了一聲：「太心軟的人在這裡帶不動隊伍。」",
            leave:"阿豪招呼身邊幾個人散開，臨走丟下一句：「{mem}，你不適合帶頭，咱們各走各的。」" } }
};

var TAG_WORD = { help:"幫了人", promise:"許了承諾", lie:"說了謊", threat:"逼退了對方", force:"硬打過去", evade:"逃避繞開", spare:"放過了對方", plunder:"搜刮了物資" };

var COMP_EVENT = { comp_bard:"bard", comp_hunter:"hunter", comp_thief:"thief", comp_mason:"mason" };

/* ---------- 遭遇對象 ---------- */
var FOE_NAME = { bandits:"失控的旅人", chain_revenge:"回來算帳的旅人", wolves:"成群的低語魘", revenant:"徘徊的執念魘" };

var HUMAN_FOE = { bandits:1, chain_revenge:1 };

var FIGHT_APPROACH = { ambush:["force","force","watch"] };

var SPOIL_TEXT = {
  wolves:{ note:"讓低語魘慢慢退散回霧裡。",
           spare:"你停手沒有追擊。成群的低語魘漸漸靜下來，像收起雜訊一樣退回濃霧裡。",
           plunder:"你在霧氣散開的角落翻了一遍，撿起先前旅人慌亂中掉落的零錢與雜物。" },
  revenant:{ note:"讓執念魘安靜消散。",
           spare:"你沒有再揮下最後一下。那團執念的輪廓停頓了片刻，化作細白霧氣散開。",
           plunder:"你在它散開的位置撿起一枚掉在地上的舊錢夾，把裡頭的零錢收進口袋。" }
};

export { NPCS, COMPANIONS, COMP_EVENT };
