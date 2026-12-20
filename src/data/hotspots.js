/* 純資料：全主線 44 個事件＋6 座地區遺憾遺物的「尋找線索」大家來找碴隱藏物件表。禁止 DOM。
 * 方式二（先搜證、再決定）：點選「🔍 尋找線索」開啟放大畫布，不結束本幕；
 * important:true 需擲 d20 + 感知檢定，失敗給模糊提示且不鎖死線索。
 * 座標皆對應各事件專屬 16:9 搜證畫布中的實際地面／牆面／桌面／物件位置。 */

/* #0 六座現代地區的遺憾遺物（對應各區 16:9 底圖的實體位置） */
var REGION_RELIC_HOTSPOTS = {
  forest:{
    id:"relic_forest", region:"forest", label:"電話亭旁的小球鞋",
    x:56, y:66, w:9, h:12, rot:-6, important:true, dc:11,
    desc:"你蹲下身翻看靠在濕滑電話亭座邊的小球鞋，鞋舌內側還留著稚嫩的筆跡。",
    successText:"你翻開鞋舌內側，清楚讀出了那行歪斜的小字：「天黑了我怕，你別跑太快。」——這正是童年林道主人至今不敢回頭看的遺憾。（看穿「失約的背影魘」的關鍵線索已收入！）",
    failHint:"雨水泡濕了鞋舌，你只勉強辨出「天黑……別跑……」幾個模糊筆畫。先把這半句記在心裡，往前走幾步也許還能再看清楚。",
    eff:{ regionClue:"forest", flag:"insight" }
  },
  ruins:{
    id:"relic_ruins", region:"ruins", label:"候診椅旁的泛黃掛號單",
    x:38, y:74, w:8, h:11, rot:14, important:true, dc:11,
    desc:"長廊候診椅旁的瓷磚地板上壓著一張被消毒水浸皺的泛黃掛號單，背面有原子筆反覆劃過的痕跡。",
    successText:"你對著日光燈辨清了背面的原子筆字：「站在病房門外二十分鐘，還是沒敢推開門。」——你摸清了這條長廊的遺憾核心。（看穿「停跳的病床魘」的關鍵線索已收入！）",
    failHint:"燈管閃得刺眼，你只瞥見背面寫著「門外……沒敢推……」幾個字就被冷霧遮住。先記住這條模糊線索，待會兒仍有機會細看。",
    eff:{ regionClue:"ruins", flag:"insight" }
  },
  market:{
    id:"relic_market", region:"market", label:"麵攤腳邊的舊收據",
    x:63, y:76, w:8, h:11, rot:-10, important:true, dc:11,
    desc:"亮著單顆燈泡的空麵攤腳邊卡著半張沾著乾涸湯漬的摺皺收據，背面寫滿急促的字跡。",
    successText:"你輕輕攤平收據，讀清背面那句話：「湯幫你熱了三次，門沒鎖，回來吃吧。」——你抓住了這條打烊夜市的遺憾。（看穿「空攤的算盤魘」的關鍵線索已收入！）",
    failHint:"油漬暈開了後半段字跡，你只認出「熱了三次……回來……」幾個字。先留個印象，後面仍可再確認或憑這條線索推理。",
    eff:{ regionClue:"market", flag:"insight" }
  },
  lake:{
    id:"relic_lake", region:"lake", label:"候車長椅旁的未打孔車票",
    x:54, y:78, w:9, h:9, rot:11, important:true, dc:11,
    desc:"積水月台的木頭候車長椅腳下卡著一張折了角的舊車票，背面留著淡鉛筆字。",
    successText:"你拂去水珠，看清車票背面那行沒遞出去的話：「別急著轉身，車門關上之前聽我說完。」——你讀懂了雨夜月台的遺憾。（看穿「末班車倒影魘」的關鍵線索已收入！）",
    failHint:"積水倒影晃得人眼花，你只勉強看清「轉身……車門關上……」幾字。先把這段模糊印象記下來，後面仍有線索可補全。",
    eff:{ regionClue:"lake", flag:"insight" }
  },
  mountain:{
    id:"relic_mountain", region:"mountain", label:"階梯上的生鏽信箱鑰匙",
    x:65, y:80, w:9, h:10, rot:-14, important:true, dc:12,
    desc:"磨石子樓梯台階上躺著一把生鏽的信箱鑰匙，鑰匙圈上緊緊繫著一張捲起來的泛黃紙條。",
    successText:"你解開受潮的紙條，看清那句急切的字跡：「你在門後聽見了吧？把門打開，我們不吵了。」——你看穿了停電樓梯間的遺憾。（看穿「反鎖的門縫魘」的關鍵線索已收入！）",
    failHint:"樓梯間太暗，紙條只露出一角寫著「門後……打開……」幾字。你先把這把鑰匙的印象記牢，稍後還能再仔細端詳。",
    eff:{ regionClue:"mountain", flag:"insight" }
  },
  city:{
    id:"relic_city", region:"city", label:"窗邊課桌上的畢業照",
    x:77, y:74, w:9, h:11, rot:7, important:true, dc:11,
    desc:"靠窗那張沐浴在夕陽裡的空木桌桌面露出一張沒送出的畢業照，背面似乎寫著日期與站名。",
    successText:"你翻過畢業照，清楚看見背面那句話：「靠窗的座位我先幫你佔好了，別又臨時不來。」——你掌握了黃昏空教室的遺憾。（看穿「空座的課桌魘」的關鍵線索已收入！）",
    failHint:"夕陽斜照得反光，你只模糊瞄到「座位……佔好……別不來」幾個字。先把它記進心裡，接下來仍能再細查。",
    eff:{ regionClue:"city", flag:"insight" }
  }
};

/* 全主線 44 個事件專屬隱藏線索物件（每個座標均對齊該事件專屬 16:9 畫布的實體表面） */
var EVENT_HOTSPOTS = {
  /* === A. 11 張 AI 實繪 16:9 畫布事件（逐張目測實體校準） === */
  ferry:[
    {
      id:"ferry_crate", label:"攤底沒鎖緊的舊木箱", x:64, y:83, w:14, h:16, rot:0, important:true, dc:13,
      desc:"趁江萊低頭裁紙、小滿磨墨的空檔，你的視線落在木頭書桌底下那只沒鎖緊的舊木箱。",
      successText:"你輕輕掀開箱縫，看見壓在最底下的邊角磨毛的「灰色舊帳本」。最後一頁寫著一行極淡卻清秀的字：「這筆，不用還了。我等過了。」你心口微微一震，把帳本與這句話牢牢收好。",
      failHint:"你剛瞥見木箱角落壓著一本「灰色舊帳本」，最後一行隱約有「不用還……等過了」幾個字，江萊便笑著遞來鎮紙、順腳把木箱推回桌底半寸。你記下了這條模糊線索——若再經過渡口或直接試探，仍有機會看清全貌。",
      eff:{ clue:"ledger", item:"灰色舊帳本", flag:"insight" },
      failEff:{ clueHint:"ledger", bonusNext:1 }
    },
    {
      id:"ferry_queue", label:"棧橋雨中排隊的人影", x:71, y:40, w:16, h:16, rot:0, important:false, dc:0,
      desc:"你順著雨棚窗外望向棧橋——剛才排在前面撐傘寄信的那幾道身影，此刻竟安靜地又站回了隊尾，像在重複同一場午後。",
      successText:"你留意到渡口安靜得反常：外頭的雨只落在棧橋這一小塊範圍裡，撐傘排隊的人也像在循環同一場等待。心裡多了一分清醒（心神 +4）。",
      eff:{ mind:4 }
    }
  ],

  runes:[
    {
      id:"runes_wall", label:"燈下牆面反覆劃線的塗鴉", x:47, y:45, w:18, h:16, rot:-2, important:true, dc:12,
      desc:"你湊近地下道黃燈照亮的水泥牆面，試著從層層粉筆與筆痕中辨出被反覆劃線的那句話。",
      successText:"你在層層疊疊的自責字跡中辨出反覆被劃線的那一句——這片地區主人的遺憾輪廓頓時清晰起來（獲得洞察加值，心神 +4）。",
      failHint:"霧氣把筆跡暈得發糊，你只隱約認出同一個反覆出現的日期與「對不起」的殘筆。雖沒讀全，至少摸到了一點方向（下次判定 +1）。",
      eff:{ flag:"insight", mind:4 },
      failEff:{ bonusNext:1 }
    },
    {
      id:"runes_corner", label:"路緣積灰的掉落硬幣與粉筆", x:24, y:84, w:10, h:11, rot:4, important:false, dc:0,
      desc:"潮濕的路緣台階積著一層薄灰，幾枚硬幣和半截粉筆滾在邊角裡。",
      successText:"你蹲下身撥開灰塵，撿起前人遺落的 6 塊零錢，也確認地下道前後沒有埋伏的魘。",
      eff:{ gold:6 }
    }
  ],

  altar:[
    {
      id:"altar_carving", label:"木椅靠背上的前人刻字", x:39, y:60, w:15, h:10, rot:-3, important:true, dc:11,
      desc:"孤獨路燈的暖光斜照在公園木長椅靠背上，木條間露出一行用鑰匙反覆刻出來的細小字跡。",
      successText:"你逐字讀清了椅背的提醒：「每隻魘都連著地區主人的遺憾，找到線索就能看穿它；別忘記自己是誰。」這段經驗讓你接下來更有把握（獲得洞察加值）。",
      failHint:"水氣把木紋泡脹了，你只勉強摸出「遺憾……看穿……別忘記」幾個零碎字詞，大概猜到是前人留下的生存提醒（下次判定 +1）。",
      eff:{ flag:"insight", mind:3 },
      failEff:{ bonusNext:1 }
    }
  ],

  eyrie:[
    {
      id:"eyrie_collar", label:"小貓項圈裡的折疊紙條", x:45, y:80, w:8, h:9, rot:6, important:true, dc:11,
      desc:"縮在樓梯欄杆邊發抖的小貓脖子底下，舊項圈裡夾著一小截微微反光的折疊紙角。",
      successText:"你趁小貓喘氣時輕輕瞄清了紙角上的樓層號與門牌——正是這座樓梯間主人當年反鎖房門的那一層（獲得洞察加值）。",
      failHint:"小貓抖得太厲害，你只一晃眼看到紙條上寫著某個「四樓……」的數字，沒能看完整（下次判定 +1）。",
      eff:{ flag:"insight" },
      failEff:{ bonusNext:1 }
    }
  ],

  courier:[
    {
      id:"courier_card", label:"石階上翻開的明信片與郵戳", x:34, y:68, w:10, h:10, rot:-9, important:true, dc:12,
      desc:"帆布郵差包旁的濕潤石階上散落著一張沒寫收件人的明信片，背面露出工整字跡與淡藍色郵戳。",
      successText:"你一眼讀清那張未署名明信片背面的提醒：「別在夢魘裡硬改結局，那只會讓你醒不過來。」郵戳還標出了前方的捷徑方向（獲得洞察加值，心神 +3）。",
      failHint:"霧水暈開了郵戳，你只勉強看清背面寫著「別硬改……醒不過來」幾個殘字，心裡多了一分警覺（下次判定 +1）。",
      eff:{ flag:"insight", mind:3 },
      failEff:{ bonusNext:1 }
    }
  ],

  merchant:[
    {
      id:"merchant_corner", label:"帆布袋口露出的紅繩舊物", x:76, y:81, w:10, h:12, rot:-8, important:true, dc:13,
      desc:"林姐折疊桌右腳旁敞開的帆布大袋裡，角落露出半截繫著紅繩的舊布護身符。",
      successText:"你眼力極好，認出袋角那枚別人留下的護身符還完好無損。林姐挑了挑眉嘆口氣：「眼力真毒，算你撿到漏吧。」（獲得護身符！）",
      failHint:"你隱約看見帆布袋底層壓著某個繫紅繩的小物件和藥盒，但林姐順手把拉鍊往旁一拉遮住了——看來她手裡確實藏著好貨（交涉／挑貨時更有底氣，下次判定 +1）。",
      eff:{ item:"護身符" },
      failEff:{ bonusNext:1 }
    }
  ],

  ambush:[
    {
      id:"ambush_shadow", label:"巷口霧中折返的模糊腳印", x:26, y:60, w:13, h:15, rot:0, important:true, dc:12,
      desc:"冷白路燈照向巷尾濃霧轉角，地面的霧氣裡反覆浮現一串停在原地轉圈的腳印輪廓。",
      successText:"你盯著那串折返的腳印看穿了這隻魘的執念規律——它只在原地重複逃不掉的那一步，露出明顯破綻（獲得洞察加值，心神 +3）。",
      failHint:"霧氣一捲遮住了腳印後半段，但你已經大致摸清它撲過來前的節奏（下次判定 +1）。",
      eff:{ flag:"insight", mind:3 },
      failEff:{ bonusNext:1 }
    },
    {
      id:"ambush_crate", label:"腳踏車旁籃筐裡的零錢", x:63, y:75, w:9, h:10, rot:4, important:false, dc:0,
      desc:"老舊腳踏車旁的塑膠籃底卡著幾枚被雨沖乾淨的硬幣。",
      successText:"你趁黑影還沒靠攏前順手摸起籃底的 5 塊零錢，也確認側牆沒有其他埋伏。",
      eff:{ gold:5 }
    }
  ],

  traveler:[
    {
      id:"traveler_pouch", label:"騎樓柱腳旁遺落的急救小袋", x:72, y:77, w:10, h:10, rot:-5, important:false, dc:0,
      desc:"靠著騎樓水泥柱腳的角落躺著一個掉出半截繃帶的白色小夾鏈袋。",
      successText:"你撿起乾淨沒淋濕的急救小袋，裡頭正好有一卷醫療繃帶，待會兒不論替對方包紮或自用都派得上用場。",
      eff:{ item:"醫療繃帶" }
    },
    {
      id:"traveler_receipt", label:"磨石子地上的站名便條", x:42, y:81, w:9, h:10, rot:12, important:true, dc:11,
      desc:"騎樓積水邊壓著一張寫滿回家路線與公車站名的皺紙條。",
      successText:"你辨清了紙條上反覆圈起來的站名與轉彎記號——原來這名旅人一直在找的正是回程路口，替你安撫對方省了不少力（獲得洞察加值，心神 +3）。",
      failHint:"水漬暈開了一半站名，你只認出「往亮燈處左轉」幾個字，多少有了方向（下次判定 +1）。",
      eff:{ flag:"insight", mind:3 },
      failEff:{ bonusNext:1 }
    }
  ],

  faction:[
    {
      id:"faction_tracks", label:"廣場中央的第三雙泥鞋印", x:52, y:82, w:14, h:11, rot:4, important:true, dc:12,
      desc:"高架橋下積水的廣場中央，兩批貨箱之間留著一串走向兩邊又拐往暗處的沾泥鞋印。",
      successText:"你看清這串鞋印既不屬於左邊籃筐也不屬於右邊紙箱——是第三個人兩邊順手牽羊後嫁禍給彼此！真相一清二楚（獲得洞察加值）。",
      failHint:"雨水把鞋印沖淡了不少，你只看出有人從兩邊貨堆中間快速穿過，這場爭執背後恐怕另有文章（下次判定 +1）。",
      eff:{ flag:"insight" },
      failEff:{ bonusNext:1 }
    },
    {
      id:"faction_tag", label:"紙箱縫裡撕半的物資清單", x:78, y:78, w:9, h:10, rot:-7, important:false, dc:0,
      desc:"右側翻開的紙箱縫邊卡著半張寫著乾糧數量的清單。",
      successText:"你快速核對了清單數字，發現兩邊缺少的份數根本對不上——心裡有了調停的底氣（下次判定 +1）。",
      eff:{ bonusNext:1 }
    }
  ],

  echo:[
    {
      id:"echo_silhouette", label:"積水裡空無一物的模糊倒影", x:53, y:67, w:12, h:14, rot:0, important:true, dc:12,
      desc:"你壓低目光看向巷中遠處那道熟悉身影腳下的雨水倒影——水面竟安靜得什麼也沒映出來。",
      successText:"你看穿了破綻：那道身影腳下沒有任何倒影與腳印，終究只是白霧照著你記憶捏出來的迴音。呼吸瞬間平穩許多（獲得洞察加值，心神 +4）。",
      failHint:"霧氣貼著水面飄過，你只覺得那道人影輪廓虛浮得不太真實，心裡多了一分警覺（下次判定 +1）。",
      eff:{ flag:"insight", mind:4 },
      failEff:{ bonusNext:1 }
    },
    {
      id:"echo_note", label:"生鏽電箱縫裡夾著的便條", x:86, y:54, w:8, h:10, rot:5, important:false, dc:0,
      desc:"右側牆面的老舊鐵皮電箱門縫裡露出半角泛白便條。",
      successText:"上面寫著一句你差點忘記的日常瑣事提醒，讓你在濃霧裡短暫找回真實的生活感（心神 +3）。",
      eff:{ mind:3 }
    }
  ],

  hollow:[
    {
      id:"hollow_radio", label:"樹洞裡的舊收音機", x:56, y:49, w:10, h:11, rot:-5, important:true, dc:12,
      desc:"沾滿泥點的老收音機正卡在老榕樹中央的漆黑樹洞裡，喇叭沙沙響著斷續人聲。",
      successText:"你壓低呼吸從電流雜訊裡分辨出那句提醒：「別再把人丟在路燈外頭了。」——你抓住了林道深處的關鍵線索（獲得洞察加值）。",
      failHint:"刺耳電流聲蓋過了後半句，你只隱約聽見「……路燈外頭……」與微弱的抽泣聲。你把這段殘響記在心底（下次判定 +1）。",
      eff:{ flag:"insight", mind:3 },
      failEff:{ bonusNext:1 }
    },
    {
      id:"hollow_tin", label:"樹根縫反光的舊鐵盒", x:47, y:79, w:10, h:10, rot:9, important:false, dc:0,
      desc:"盤結的榕樹氣根底下壓著一只生鏽舊鐵鉛筆盒的邊角。",
      successText:"你小心避開碎玻璃把鐵盒邊角撥開，確認裡頭除了幾張畫滿路線記號的舊紙，還有 5 塊舊硬幣。",
      eff:{ gold:5 }
    }
  ],

  /* === B. 33 個純水彩暗房構圖 16:9 畫布事件（全數逐張目測實體校準） === */
  lostpack:[
    {
      id:"lostpack_pocket", label:"半開帆布包的夾層", x:56, y:76, w:14, h:16, rot:4, important:false, dc:0,
      desc:"你沒有貿然伸手亂翻，先借著霧光撥開半開的拉鍊口往裡細看。",
      successText:"你看清裡頭有破掉的保溫瓶碎玻璃，順手避開鋒口，從外層小袋摸出一卷乾淨的醫療繃帶與路線便條（獲得醫療繃帶，下次判定 +1）。",
      eff:{ item:"醫療繃帶", bonusNext:1 }
    }
  ],

  crossroad:[
    {
      id:"crossroad_puddle", label:"地面積水流向與鞋印", x:46, y:80, w:15, h:11, rot:0, important:false, dc:0,
      desc:"你蹲下身觀察三條岔口前積水的流向，以及前人留下的鞋印磨損方向。",
      successText:"你看清左邊那條路只有進去沒有出來的腳印，中間的積水卻朝出口方向緩緩流動——至少排除了一條會繞圈的死巷（下次判定 +1）。",
      eff:{ bonusNext:1 }
    },
    {
      id:"crossroad_sign", label:"霧掩一半的牆面門牌", x:18, y:44, w:11, h:12, rot:2, important:true, dc:12,
      desc:"轉角磚牆上釘著一塊生鏽門牌，數字被濃霧遮掉了一半。",
      successText:"你瞇眼比對單雙號順序與前一段路記下的號碼，徹底摸清了這片街區不繞圈的規則（獲得洞察加值）。",
      failHint:"霧氣太厚，門牌只隱約閃出一個「雙號往右」的殘影。雖然不夠確定，但仍給你留了點判斷依據（下次判定 +1）。",
      eff:{ flag:"insight" },
      failEff:{ bonusNext:1 }
    }
  ],

  rift:[
    {
      id:"rift_light", label:"發光的現實記憶縫隙", x:52, y:44, w:12, h:28, rot:2, important:true, dc:12,
      desc:"白霧裂開一道細縫，裡頭隱約透出你原本生活的房間燈光與窗景。",
      successText:"你穩住呼吸定睛看清光縫裡的位置與時間感——那一刻清醒得像吸進真實冷空氣（取得現實縫隙線索，心神 +6，獲得洞察加值）。",
      failHint:"光線太刺眼，縫隙一閃即逝，但你仍抓住了熟悉的書桌輪廓與微弱的歸途方向（心神 +2，下次判定 +1）。",
      eff:{ clue:"rift", flag:"insight", mind:6 },
      failEff:{ mind:2, bonusNext:1 }
    }
  ],

  trap:[
    {
      id:"trap_joint", label:"結構受力點與前人記號", x:50, y:76, w:14, h:15, rot:0, important:false, dc:0,
      desc:"你沒有急著硬推，先沿著鏽蝕鐵絲和倒塌木板的交界處細看，發現有人用粉筆畫了小箭頭。",
      successText:"你看清了哪一側才是承重支點、按什麼順序挪開最安全——接下來不論拆解或開路都穩當得多（獲得洞察加值，下次判定 +2）。",
      eff:{ flag:"insight", bonusNext:2 }
    }
  ],

  disaster:[
    {
      id:"disaster_cover", label:"騎樓牆角完好的承重掩體標記", x:86, y:54, w:11, h:12, rot:-4, important:false, dc:0,
      desc:"右側低矮的水泥騎樓梁柱厚實，牆角還留著前人畫下的避難箭頭。",
      successText:"你先看清了結構最穩的掩護角與落石死角，接下來躲避或衝出坍塌範圍都更有把握（下次判定 +2）。",
      eff:{ bonusNext:2 }
    },
    {
      id:"disaster_tape", label:"裂縫斑馬線上靜止的舊腕錶", x:66, y:80, w:10, h:10, rot:10, important:true, dc:12,
      desc:"右側散落的水泥碎塊縫裡躺著一只錶面裂開卻仍滴答規律走動的手錶。",
      successText:"你聽著手錶秒針抓準了這場記憶亂流卡帶重播的間隙——每三秒就會停頓半拍，心神穩了不少（獲得洞察加值，心神 +4）。",
      failHint:"亂流震得地面發晃，你沒抓準確切秒數，但發現牆面抖動前總會先閃一下冷光（下次判定 +1）。",
      eff:{ flag:"insight", mind:4 },
      failEff:{ bonusNext:1 }
    }
  ],

  campfire:[
    {
      id:"campfire_note", label:"長椅木條上壓著的過客紙條", x:62, y:62, w:10, h:11, rot:-6, important:false, dc:0,
      desc:"路燈暖光下的公園木長椅坐墊邊壓著一張摺整齊的便利貼。",
      successText:"前一位旅人寫著：「暖身歇口氣再走，別忘了深呼吸，這裡很安全。」暖意從心底升起來（心神 +5）。",
      eff:{ mind:5 }
    },
    {
      id:"campfire_cup", label:"長椅底下遺落的零錢與暖暖包", x:36, y:82, w:10, h:10, rot:8, important:true, dc:11,
      desc:"長椅底座陰影處卡著一只沒拆封的暖暖包和幾枚亮晶晶的硬幣。",
      successText:"你俯身撿起 6 塊零錢並把暖暖包揣進口袋，手腳暖和了許多（零錢 +6，下次判定 +1）。",
      failHint:"椅縫太窄，你只撥出 3 塊零錢，暖暖包滑進深處勾不到了（零錢 +3）。",
      eff:{ gold:6, bonusNext:1 },
      failEff:{ gold:3 }
    }
  ],

  liar:[
    {
      id:"liar_dryprint", label:"雨棚下完全乾燥的鞋印", x:48, y:76, w:12, h:11, rot:-5, important:true, dc:12,
      desc:"對方剛才站過的雨棚水泥地上，鞋印竟然乾乾爽爽、半點泥水都沒沾。",
      successText:"破綻太明顯了！他口口聲聲說剛從積水雨巷抄近路過來，鞋底卻乾得連一滴水痕都沒有——拆穿他輕而易舉（獲得洞察加值，心神 +3）。",
      failHint:"燈光有些昏暗，你只隱約覺得雨棚下地面出奇地乾，跟對方說的積水巷對不太上（下次判定 +1）。",
      eff:{ flag:"insight", mind:3 },
      failEff:{ bonusNext:1 }
    },
    {
      id:"liar_puddle", label:"雨巷口平靜未破的積水", x:76, y:78, w:13, h:10, rot:0, important:false, dc:0,
      desc:"右側那條積水巷口的水面浮著一層完好的落葉，根本不像剛有人涉水走過。",
      successText:"你記下了積水巷口完好無缺的水面狀態，心裡已經有了底（下次判定 +1）。",
      eff:{ bonusNext:1 }
    }
  ],

  armory:[
    {
      id:"armory_note", label:"門把上的換班便條", x:60, y:58, w:9, h:12, rot:-7, important:false, dc:0,
      desc:"護理站門把邊貼著一張寫到一半的換班便條，角落圈著一組四位數日期。",
      successText:"你記下了便條上的日期數字——看起來正好對應鎖扣的密碼順序（接下來拆解／解鎖更順利，下次判定 +2）。",
      eff:{ bonusNext:2 }
    },
    {
      id:"armory_chart", label:"玻璃後的翻動病歷夾", x:75, y:40, w:11, h:15, rot:3, important:true, dc:12,
      desc:"隔著蒙霧的鐵櫃玻璃，能看見裡頭最上面那本病歷夾有反覆翻閱的折痕。",
      successText:"你隔著玻璃辨清了病歷封面的病房號與紅筆批註——原來走廊主人當年就是在那扇門外猶豫到錯過最後一面（獲得洞察加值）。",
      failHint:"玻璃起霧太重，你只勉強看清病歷夾上畫著一個紅圈與「門外」二字，留下了一條模糊線索（下次判定 +1）。",
      eff:{ flag:"insight" },
      failEff:{ bonusNext:1 }
    }
  ],

  dicestall:[
    {
      id:"dice_scratch", label:"木板磨亮的斜痕與釘子", x:58, y:62, w:14, h:14, rot:-4, important:true, dc:12,
      desc:"你俯身瞄向昏黃燈泡下的彈珠台面，發現右側木框邊有一道不自然的亮痕。",
      successText:"你看穿了右側幾顆釘子被人微微扳斜過，檯面底下還壓著一張舊收據——原來攤主只是怕沒人肯停下來陪他等兒子回家（獲得洞察加值）。",
      failHint:"燈泡晃動得厲害，你只覺得右側木板磨損得比左邊亮，似乎動過手腳，但一時說不清確切機關（下次判定 +1）。",
      eff:{ flag:"insight" },
      failEff:{ bonusNext:1 }
    }
  ],

  belltower:[
    {
      id:"bell_calendar", label:"播音台上的舊行事曆", x:42, y:58, w:12, h:14, rot:-5, important:true, dc:12,
      desc:"老舊播音台桌面角落攤著一本翻開的學校行事曆，其中一格被人用紅筆用力圈了好多圈。",
      successText:"你湊近看清那格寫著「畢業旅行前一天」，旁邊留著一句沒廣播出去的道歉——你摸清了這間教室停擺的原因（獲得洞察加值）。",
      failHint:"紙頁受潮黏住了一半，你只隱約看見紅筆圈著「旅行」與一個模糊名字，先把這點線索收進心裡（下次判定 +1）。",
      eff:{ flag:"insight" },
      failEff:{ bonusNext:1 }
    }
  ],

  smith:[
    {
      id:"smith_blueprints", label:"工作台角攤開的鎖芯草圖", x:60, y:62, w:12, h:12, rot:-4, important:true, dc:12,
      desc:"五金工作台暖燈下攤著一張沾著機油指印的鎖具與傘骨拆解草圖。",
      successText:"你趁師傅低頭敲釘的空檔看懂了草圖上的施力支點與卸鎖訣竅，手藝大有收穫（獲得洞察加值）。",
      failHint:"油漬蓋住了半張圖，你只看懂幾個基本步驟，待會兒照著做仍能省點力（下次判定 +1）。",
      eff:{ flag:"insight" },
      failEff:{ bonusNext:1 }
    },
    {
      id:"smith_coins", label:"工具架下滾落的零錢", x:26, y:78, w:9, h:10, rot:6, important:false, dc:0,
      desc:"左側衣帽鐵架底下滾落著幾枚不知道誰掉的舊硬幣。",
      successText:"你蹲下撿起角落裡沒人認領的 5 塊零錢。",
      eff:{ gold:5 }
    }
  ],

  bridge:[
    {
      id:"bridge_bolts", label:"月台邊緣鬆脫的生鏽鉚釘", x:56, y:78, w:12, h:12, rot:3, important:true, dc:12,
      desc:"天橋與月台踏板接縫處，幾顆生鏽鉚釘明顯翹了起來，底下鐵架在風裡吱呀響。",
      successText:"你看清哪一塊鋼板底下是空的、哪一處支撐架還完好——不管是綁繩固定或借力跨越都安全得多（獲得洞察加值，下次判定 +2）。",
      failHint:"濃霧遮住腳下，你只感覺靠近鐵柱處踏起來比較實心，先記住這點（下次判定 +1）。",
      eff:{ flag:"insight", bonusNext:2 },
      failEff:{ bonusNext:1 }
    },
    {
      id:"bridge_ribbon", label:"鐵柱上隨風停頓的警示布條", x:76, y:48, w:10, h:12, rot:-8, important:false, dc:0,
      desc:"斷裂護欄邊繫著一條褪色警示布條，正隨陣風時緊時鬆地飄動。",
      successText:"你看著布條抓準了每陣強風停歇的空檔節奏（下次判定 +1）。",
      eff:{ bonusNext:1 }
    }
  ],

  pilgrims:[
    {
      id:"pilgrims_torch", label:"台階上鬆了蓋的舊手電筒", x:72, y:74, w:11, h:10, rot:-6, important:false, dc:0,
      desc:"右側低矮水泥台階上放著他們修不好的手電筒，尾蓋彈簧微微歪斜。",
      successText:"你一眼看出電池其實還有電，只是受潮的銅片接觸不良——待會兒修起來事半功倍（下次判定 +2）。",
      eff:{ bonusNext:2 }
    },
    {
      id:"pilgrims_map", label:"浸濕的手繪渡口標記", x:34, y:78, w:11, h:11, rot:9, important:true, dc:11,
      desc:"避雨棚下濕地邊壓著半張旅人們畫到一半的街區路線圖，中央畫了把雨傘記號。",
      successText:"你看清圖上標著「風吹不散的雨棚渡口，四周沒有魘」與來路錯轉的叉號，方向感頓時清晰（獲得洞察加值，心神 +3）。",
      failHint:"紙面泡軟了，你只隱約辨出中央畫著一把傘與幾個朝北的箭頭（下次判定 +1）。",
      eff:{ flag:"insight", mind:3 },
      failEff:{ bonusNext:1 }
    }
  ],

  hermit:[
    {
      id:"hermit_ledger", label:"櫃檯玻璃邊的舊新聞剪報", x:68, y:58, w:11, h:12, rot:-3, important:true, dc:11,
      desc:"雜貨亭發黃的玻璃窗內側貼著一張發皺的剪報與手寫備忘。",
      successText:"剪報旁寫著阿婆記下的霧中規律：「心神越穩，霧越騙不了你；渡口那場雨從來不停。」你心頭安定不少（獲得洞察加值，心神 +4）。",
      failHint:"熱水壺白煙蒙住了半塊玻璃，你只看到「心神……渡口」幾個零碎字樣（下次判定 +1）。",
      eff:{ flag:"insight", mind:4 },
      failEff:{ bonusNext:1 }
    },
    {
      id:"hermit_box", label:"水箱旁滾落的零錢", x:32, y:80, w:9, h:10, rot:7, important:false, dc:0,
      desc:"門外疊著的礦泉水紙箱邊緣閃著幾枚硬幣的微光。",
      successText:"你順手撿起卡在紙箱縫裡的 5 塊零錢。",
      eff:{ gold:5 }
    }
  ],

  bandits:[
    {
      id:"bandits_escape", label:"暗巷側門虛掩的逃生縫", x:20, y:66, w:11, h:15, rot:0, important:false, dc:0,
      desc:"左側鐵皮牆與雜物堆之間露出一道剛好能側身穿過的暗巷縫隙。",
      successText:"你先記住了退路位置與腳下避開空鐵罐的路線（下次判定 +2）。",
      eff:{ bonusNext:2 }
    },
    {
      id:"bandits_bag", label:"腳邊空癟的水壺與撕破餅乾袋", x:74, y:78, w:11, h:11, rot:6, important:true, dc:12,
      desc:"牆角散落著壓扁的空塑膠水壺和舔得乾乾淨淨的餅乾包裝袋。",
      successText:"你看穿他們其實不是慣匪，只是斷糧太久被逼急了——只要冷靜給出物資線索就能勸退，不必硬拚（獲得洞察加值）。",
      failHint:"地上太暗看不真切，但你能感覺這幾個人餓得握鐵管的手都在發抖（下次判定 +1）。",
      eff:{ flag:"insight" },
      failEff:{ bonusNext:1 }
    }
  ],

  wolves:[
    {
      id:"wolves_gap", label:"濃霧最薄的迎風缺口", x:34, y:56, w:13, h:15, rot:0, important:true, dc:12,
      desc:"重疊的低語黑影之間，左側路燈風口那一段的霧氣明顯比別處稀薄。",
      successText:"你看清這群低語魘怕清風與清醒意志，缺口一覽無遺——不論硬打、點破或突圍都更有把握（獲得洞察加值，心神 +3）。",
      failHint:"霧影晃動得太快，你只勉強記住風是從左側吹來的（下次判定 +1）。",
      eff:{ flag:"insight", mind:3 },
      failEff:{ bonusNext:1 }
    },
    {
      id:"wolves_speaker", label:"地上迴盪雜音的舊錄音帶", x:72, y:78, w:10, h:10, rot:-10, important:false, dc:0,
      desc:"濕瀝青地上躺著一捲拉出磁帶的破舊卡帶，像是那句「都是你的錯」的雜音來源。",
      successText:"意識到那些責備只是反覆卡帶的噪音後，壓迫感瞬間輕了一些（心神 +3）。",
      eff:{ mind:3 }
    }
  ],

  revenant:[
    {
      id:"revenant_slip", label:"飄落在台階上的未寄便條", x:66, y:76, w:10, h:11, rot:8, important:true, dc:12,
      desc:"高大執念黑影腳邊的潮濕台階上，一張從它身上飄落的舊便條正微微發亮。",
      successText:"你讀清了便條上急促的一行字：「門沒鎖，只是我不敢回頭。」——這隻執念魘的破綻就在眼前（獲得洞察加值，心神 +4）。",
      failHint:"紙條被黑影帶起的冷風掀翻了一角，你只瞥見「門沒鎖……」幾個字（下次判定 +1）。",
      eff:{ flag:"insight", mind:4 },
      failEff:{ bonusNext:1 }
    },
    {
      id:"revenant_lock", label:"鐵門框邊鏽死的空掛鎖", x:76, y:44, w:9, h:11, rot:-6, important:false, dc:0,
      desc:"右側虛掩鐵門的扣環上掛著一只根本沒扣上的生鏽舊鎖。",
      successText:"你看清鎖其實是開著的——這份細節讓你待會兒面對它時更有底氣（下次判定 +1）。",
      eff:{ bonusNext:1 }
    }
  ],

  comp_bard:[
    {
      id:"bard_sheet", label:"琴盒裡折角的未完成樂譜", x:64, y:74, w:12, h:12, rot:-7, important:true, dc:11,
      desc:"敞開的舊吉他盒裡露出一疊寫滿和弦與塗改痕跡的五線譜，最後兩小節還空著。",
      successText:"你看懂了阿哲卡住的轉調位置，也讀出譜紙角落寫給老友的署名人名——待會兒幫他調音或聊天都更合拍（獲得洞察加值，心神 +4）。",
      failHint:"紙頁被露水捲起了邊，你只看見滿滿的修改記號，知道他對這首歌放不下（下次判定 +1）。",
      eff:{ flag:"insight", mind:4 },
      failEff:{ bonusNext:1 }
    },
    {
      id:"bard_pick", label:"台階上磨圓的吉他撥片", x:32, y:78, w:8, h:9, rot:12, important:false, dc:0,
      desc:"台階石縫裡卡著一枚邊緣磨得很圓的舊塑膠撥片。",
      successText:"你撿起撥片遞還意念間，聽見空氣裡似乎飄過一聲溫柔的和弦（心神 +2）。",
      eff:{ mind:2 }
    }
  ],

  comp_hunter:[
    {
      id:"hunter_print", label:"泥地上半枚登山鞋印", x:42, y:80, w:13, h:10, rot:-9, important:true, dc:11,
      desc:"強光手電筒餘光掃過的泥地邊，印著半枚刻紋很深、明顯不是附近居民留下的登山鞋印。",
      successText:"你一眼認出這枚登山鞋印往霧薄處延伸，還比陳叔早一步看清暗處黑影的移動軌跡（獲得洞察加值）。",
      failHint:"泥地積水把紋路糊了一半，但你仍辨出了往右側延伸的方向（下次判定 +1）。",
      eff:{ flag:"insight" },
      failEff:{ bonusNext:1 }
    },
    {
      id:"hunter_battery", label:"燈柱下滾落的備用電池", x:74, y:76, w:9, h:9, rot:14, important:false, dc:0,
      desc:"街燈底座旁躺著兩顆包裝完好的大號乾電池。",
      successText:"你順手收起備用電池——霧裡多一分光源，行動自然穩一分（下次判定 +1）。",
      eff:{ bonusNext:1 }
    }
  ],

  comp_thief:[
    {
      id:"thief_lace", label:"地上鬆散的鞋帶拖痕", x:36, y:80, w:12, h:10, rot:5, important:false, dc:0,
      desc:"濕滑的水泥地上留著兩道細細的鞋帶拖痕，一路歪向右側巷口。",
      successText:"你馬上注意到小葵左腳鞋帶早鬆了——抓準時機踩住鞋帶或截住她輕而易舉（下次判定 +2）。",
      eff:{ bonusNext:2 }
    },
    {
      id:"thief_tag", label:"轉角掉落的褪色學生月票夾", x:70, y:74, w:10, h:10, rot:-11, important:true, dc:12,
      desc:"牆角水窪旁掉著一只磨邊的透明車票夾，裡頭夾著半張回家的車票與便條。",
      successText:"你看穿小葵嘴上逞強，其實只是孤身一人在霧裡待怕了才故意引你追上來（獲得洞察加值，心神 +3）。",
      failHint:"水珠模糊了票夾表面，但隱約能看出那是張沒用完的返家車票（下次判定 +1）。",
      eff:{ flag:"insight", mind:3 },
      failEff:{ bonusNext:1 }
    }
  ],

  comp_mason:[
    {
      id:"mason_fulcrum", label:"門旁的磚塊與粗鐵管", x:30, y:77, w:13, h:12, rot:-4, important:false, dc:0,
      desc:"卡死的鐵捲門左側堆著幾塊實心紅磚與一根結實的鍍鋅短鐵管。",
      successText:"你一眼就看準了能搭出省力槓桿的支點高度，待會兒不管是合力推門或用槓桿都穩得多（下次判定 +2）。",
      eff:{ bonusNext:2 }
    },
    {
      id:"mason_toolbox", label:"門縫裡露出的紅漆工具盒", x:66, y:72, w:11, h:11, rot:3, important:true, dc:11,
      desc:"半開鐵捲門的黑暗門縫下，一只貼著舊標籤的紅漆金屬工具盒就卡在軌道邊。",
      successText:"你看清工具盒其實卡住了右側滑槽——只要先微微抬高那一側五公分就能順利抽出，還能讀出阿凱對師傅的牽掛（獲得洞察加值）。",
      failHint:"門縫裡太黑，你只勉強看見紅漆工具盒卡在靠右的位置（下次判定 +1）。",
      eff:{ flag:"insight" },
      failEff:{ bonusNext:1 }
    }
  ],

  chain_grateful:[
    {
      id:"grateful_note", label:"紙袋外寫著安全路標的折角便條", x:64, y:74, w:11, h:11, rot:-7, important:false, dc:0,
      desc:"對方遞來的牛皮紙袋提把上綁著一張細心折好的手寫路標條。",
      successText:"上頭標著前方避開濃霧與魘的小巷口——善意在霧裡真的會回到自己手上（心神 +3，下次判定 +1）。",
      eff:{ mind:3, bonusNext:1 }
    }
  ],

  chain_revenge:[
    {
      id:"revenge_alley", label:"右側濃霧掩住的窄巷退路", x:24, y:66, w:12, h:16, rot:0, important:true, dc:12,
      desc:"對方堵住大路口時，左側電線桿後方其實藏著一條只能單人側身鑽過的窄防火巷。",
      successText:"你看清了他們只顧著盯正面，側巷無人把守且地面乾燥好跑——進退主動權回到你手裡（獲得洞察加值，下次判定 +1）。",
      failHint:"霧把防火巷深處遮住了，至少確定入口沒有被堵死（下次判定 +1）。",
      eff:{ flag:"insight", bonusNext:1 },
      failEff:{ bonusNext:1 }
    }
  ],

  chain_gang:[
    {
      id:"gang_vest", label:"紙箱上露出的物資分配表", x:78, y:78, w:11, h:12, rot:6, important:true, dc:11,
      desc:"互助會帶頭人靠著的舊貨箱角落壓著一張畫滿人名與物資份數的摺紙。",
      successText:"你看清他們其實人手緊繃、只是想找個清醒的人幫忙撐場面，說話分量立刻佔了上風（獲得洞察加值）。",
      failHint:"摺紙露出一角，隱約看見好幾個劃掉的名字，看來這支隊伍也撐得很勉強（下次判定 +1）。",
      eff:{ flag:"insight" },
      failEff:{ bonusNext:1 }
    }
  ],

  chain_liar2:[
    {
      id:"liar2_map", label:"手繪地圖上畫錯的東側積水巷", x:68, y:52, w:13, h:12, rot:-5, important:true, dc:11,
      desc:"折疊桌上攤著那張號稱高價買來的手繪地圖，東側標著一大片藍色積水記號。",
      successText:"你剛從東邊過來，一路地面都是乾的——地圖方位整個畫反了！證據確鑿（獲得洞察加值）。",
      failHint:"光線偏暗，你只覺得地圖東側的藍線標記跟剛才走過的路不太對勁（下次判定 +1）。",
      eff:{ flag:"insight" },
      failEff:{ bonusNext:1 }
    }
  ],

  chain_liar3:[
    {
      id:"liar3_iou", label:"借條角落未乾的到期日期", x:44, y:48, w:12, h:12, rot:7, important:true, dc:11,
      desc:"桌面上壓著那張催討的借條，右下角寫著還款日期的墨水竟還泛著微微濕光。",
      successText:"你看清借條上的還款日期根本寫的是「明天」，墨水甚至還沒乾透——當場就能戳破這場假債（獲得洞察加值）。",
      failHint:"紙張微微反光，你只隱約覺得右下角的日期數字寫得特別新（下次判定 +1）。",
      eff:{ flag:"insight" },
      failEff:{ bonusNext:1 }
    }
  ],

  chain_faction2:[
    {
      id:"faction2_notes", label:"兩張匿名紙條相同的錯別字", x:54, y:68, w:14, h:12, rot:-3, important:true, dc:11,
      desc:"石階上並排放著兩張互相挑釁的匿名紙條，邊角都來自同一疊方格便條紙。",
      successText:"你一眼揪出兩張紙條不但是同一個人的筆跡，連寫錯的那個字都錯在同一處——幕後黑手呼之欲出（獲得洞察加值）。",
      failHint:"燈影晃動，但兩張紙條的撕痕與字體傾斜角度看起來實在太像了（下次判定 +1）。",
      eff:{ flag:"insight" },
      failEff:{ bonusNext:1 }
    }
  ],

  chain_faction3:[
    {
      id:"faction3_pad", label:"桌上撕口吻合的便條紙本", x:64, y:64, w:12, h:12, rot:-6, important:true, dc:12,
      desc:"廢棄涼亭的折疊桌上攤著一本缺了兩頁的方格便條紙本，墨痕還透印在第三頁上。",
      successText:"撕口與透印字跡跟先前那兩張匿名挑釁紙條分毫不差——鐵證如山（獲得洞察加值）。",
      failHint:"桌上東西雜亂，你只確定他手邊確實擺著同款的方格便條紙（下次判定 +1）。",
      eff:{ flag:"insight" },
      failEff:{ bonusNext:1 }
    },
    {
      id:"faction3_stash", label:"椅底暗藏的零錢鐵罐", x:42, y:80, w:10, h:11, rot:4, important:false, dc:0,
      desc:"木椅底座垂下的陰影裡塞著一個裝著零錢的舊餅乾鐵罐。",
      successText:"你順手收起裡頭散落的 6 塊無主零錢。",
      eff:{ gold:6 }
    }
  ],

  chain_echo2:[
    {
      id:"echo2_gap", label:"身影背後懸空空白的邊緣", x:52, y:69, w:13, h:14, rot:0, important:true, dc:12,
      desc:"逼近的熟悉輪廓腳下與身後一片慘白，連本該存在的牆角踢腳線都消失無蹤。",
      successText:"你看穿這場重演已經撐到極限——你沒說過的細節它一點都補不出來。心神瞬間澄明（獲得洞察加值，心神 +4）。",
      failHint:"白霧晃得眼花，但你隱約察覺對方鞋底似乎沒有真的踩在地上（下次判定 +1）。",
      eff:{ flag:"insight", mind:4 },
      failEff:{ bonusNext:1 }
    }
  ],

  chain_amends:[
    {
      id:"amends_shoe", label:"磨穿鞋底的泥印與舊包袱帶", x:42, y:80, w:12, h:11, rot:-8, important:false, dc:0,
      desc:"對方站定處的濕地上留著深淺不一的疲憊腳印，斷掉的帆布包背帶還打著歪斜的結。",
      successText:"你看清對方這兩幕吃盡了苦頭，卻還是停下來等你開口——這份觀察讓你更懂如何面對這場未了結的事（心神 +3，下次判定 +1）。",
      eff:{ mind:3, bonusNext:1 }
    }
  ],

  act1:[
    {
      id:"act1_phone", label:"書桌上停在那一秒的手機", x:63, y:84, w:12, h:14, rot:0, important:true, dc:11,
      desc:"熟悉的木書桌上亮著一支手機螢幕，時間凝結在你被拉進白霧的那一分鐘。",
      successText:"你看清了停駐的時間與螢幕微光，腦海裡那個差點淡掉的細節突然清晰起來（獲得洞察加值，心神 +4）。",
      failHint:"螢幕光暈有些刺眼，時間數字糊成一片，但握著熟悉的現實感讓心神穩了些（心神 +2）。",
      eff:{ flag:"insight", mind:4 },
      failEff:{ mind:2 }
    },
    {
      id:"act1_mug", label:"檯燈旁還留著餘溫的舊馬克杯", x:31, y:44, w:10, h:13, rot:0, important:false, dc:0,
      desc:"檯燈旁放著一只日常馬克杯，杯口浮著幾乎看不見的淡煙。",
      successText:"熟悉的杯緣觸感提醒你：你仍記得自己是誰（心神 +3）。",
      eff:{ mind:3 }
    }
  ],

  act2:[
    {
      id:"act2_mirror", label:"窗上只映出白霧的半溶玻璃", x:72, y:36, w:13, h:18, rot:0, important:true, dc:12,
      desc:"半溶解在霧裡的窗面沒有你的倒影，也沒有窗外的街道，只剩翻湧的純白空白。",
      successText:"你盯著空無一物的霧白窗面徹底認清：你沒告訴過這片霧的事，它連一筆都畫不出來（獲得洞察加值，心神 +5）。",
      failHint:"窗面霧氣翻湧得讓人頭暈，但你知道眼前的房間已經開始露出縫隙（心神 +2）。",
      eff:{ flag:"insight", mind:5 },
      failEff:{ mind:2 }
    },
    {
      id:"act2_frame", label:"桌墊上淡成白紙的舊相框", x:30, y:64, w:10, h:12, rot:-6, important:false, dc:0,
      desc:"書桌墊上的舊相框只剩一半畫面，另一半已經退回純白霧色。",
      successText:"看清重演褪色的邊界後，心口雖然發酸，頭腦卻格外清醒（心神 +3）。",
      eff:{ mind:3 }
    }
  ],

  act3:[
    {
      id:"act3_clock", label:"牆上微微震動的停擺掛鐘", x:42, y:38, w:11, h:14, rot:0, important:true, dc:12,
      desc:"記憶牆面上的圓形掛鐘秒針卡在同一格微微抖動，像在等你的答案才能重新走動。",
      successText:"你聽見秒針掙扎的微響，明白這一切都繫於你此刻的選擇——不論面對、放手或改寫，都由你親手落筆（獲得洞察加值，心神 +5）。",
      failHint:"掛鐘在霧影裡忽明忽暗，至少你確定時間還停在能做決定的這一秒（心神 +2）。",
      eff:{ flag:"insight", mind:5 },
      failEff:{ mind:2 }
    },
    {
      id:"act3_doorlight", label:"門縫外透進的真實晨光", x:69, y:60, w:13, h:24, rot:0, important:false, dc:0,
      desc:"微微敞開的門縫外透出一道清冽而真實的早晨微光，空氣裡隱約有雨停後的味道。",
      successText:"你深吸一口門縫外的空氣，把這一路走來的記憶與溫度收進心裡（心神 +4）。",
      eff:{ mind:4 }
    }
  ]
};

/* 純規則查詢：回傳目前畫面可顯示的隱藏線索物件陣列（酒館模式一律回傳空陣列） */
function hotspotsForScene(phase, skelId, regionId, state){
  if (!state || state.mode === "tavern") return [];
  if (phase !== "event" && phase !== "interlude") return [];
  if (phase === "interlude" && state._branchPair && state._branchPair.length >= 2) return [];
  var out = [];
  /* #0 該區遺憾遺物：若尚未完整取得（或剛於本幕取得），於該區過場與非個人夢魘／非渡口事件中皆可檢視 */
  var relic = regionId ? REGION_RELIC_HOTSPOTS[regionId] : null;
  var hasFullRelic = !!(state.regionClues && state.regionClues.indexOf(regionId) >= 0);
  var curKey = (state.turnsUsed || 0) + ":" + phase + ":" + (skelId || "") + ":" + (relic ? relic.id : "");
  var doneThisScene = !!(state.hotspotsDone && state.hotspotsDone[curKey]);
  var skipRelicHere = skelId === "act1" || skelId === "act2" || skelId === "act3" || skelId === "ferry";
  if (relic && (!hasFullRelic || doneThisScene) && !skipRelicHere){
    out.push(relic);
  }
  /* 全主線 44 個事件專屬隱藏物件 */
  if (phase === "event" && skelId && EVENT_HOTSPOTS[skelId]){
    EVENT_HOTSPOTS[skelId].forEach(function(h){ out.push(h); });
  }
  return out;
}

export { REGION_RELIC_HOTSPOTS, EVENT_HOTSPOTS, hotspotsForScene };
