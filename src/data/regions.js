/* 純資料：區域、詞綴、守護者試煉關鍵詞。禁止 DOM。 */


var REGIONS = [
  { id:"forest", name:"低語森林", guardian:"古樹之靈", place:"參天古樹的樹冠之下", creature:"藤蔓獸", thing:"一枚發光的苔蘚果",
    mood:"樹葉在無風時也會沙沙作響，像有人貼著你的耳朵低語。",
    trail:"苔蘚小徑", shelter:"樹根凹處", sense:"濕土與樹脂的氣味貼著腳邊升起",
    approach:"樹冠深處傳來銀鈴聲",
    guardianScene:"古樹的根鬚在你腳邊緩緩收攏，樹冠深處垂下一枚銀鈴。古樹之靈睜開眼睛時，整片林子都安靜下來，碎片的光在枝葉間明滅。",
    trial:[
      { t:"獻上旅途中的故事，請求古樹聆聽", attr:"魅", dc:12 },
      { t:"解讀樹皮上盤繞的古文字", attr:"智", dc:13 },
      { t:"攀上樹冠，取下纏繞枝頭的銀鈴", attr:"敏", dc:14 } ] },
  { id:"ruins", name:"遺忘遺跡", guardian:"石像衛兵", place:"倒塌的石柱與斷牆之間", creature:"機關傀儡", thing:"一把銹蝕的銅齒輪",
    mood:"每一步都踩在某個被遺忘的王朝上面，石縫裡長著不會開花的草。",
    trail:"碎石長廊", shelter:"石柱後", sense:"冷石與粉塵的氣味鑽進鼻腔",
    approach:"石像轉動脖頸的摩擦聲從深處傳來",
    guardianScene:"石像衛兵的影子覆蓋了整條長廊。它轉動脖頸，石屑簌簌落下，碎片就嵌在它胸口的凹槽裡，隨著沉重的摩擦聲發亮。",
    trial:[
      { t:"回答石像衛兵的古老謎語", attr:"智", dc:12 },
      { t:"推開封印通道的巨石門", attr:"力", dc:14 },
      { t:"踩著機關的間隙穿過箭陣", attr:"敏", dc:13 } ] },
  { id:"market", name:"灰燼集市", guardian:"黑市掮客", place:"帳篷與灰燼堆之間", creature:"灰毛沙鼠", thing:"一包來路不明的香料",
    mood:"叫賣聲、灰燼味和討價還價的聲音混在一起，什麼都買得到——包括不該買的。",
    trail:"灰燼巷子", shelter:"貨箱後", sense:"香料、炭火與灰燼的氣味混在一起",
    approach:"帳篷後傳來天平的叮噹聲",
    guardianScene:"帳篷後的天平自己晃了起來。黑市掮客從灰燼與香料味裡走出，笑容像剛算完一筆帳，碎片在他指間轉著，亮得不像一件貨品。",
    trial:[
      { t:"在討價還價中讓掮客心服口服", attr:"魅", dc:13 },
      { t:"識破契約裡藏著的陷阱條款", attr:"智", dc:13 },
      { t:"當場露一手，讓他不敢耍花樣", attr:"力", dc:12 } ] },
  { id:"lake", name:"鏡湖", guardian:"湖中倒影", place:"平靜無波的湖畔", creature:"水鏡獸", thing:"一枚沉在湖底的銀幣",
    mood:"湖面平得像一面鏡子。你的倒影比你慢了半拍才抬起頭。",
    trail:"湖畔棧道", shelter:"蘆葦叢後", sense:"水汽沾濕了衣角，蘆葦在霧裡輕輕相碰",
    approach:"湖面上的倒影比你先一步動了起來",
    guardianScene:"湖面先動了。你的倒影抬起頭，慢半拍地站出水面，衣角滴著湖水；碎片沉在它胸口，像一顆不肯熄滅的心。",
    trial:[
      { t:"直視倒影，說出一句真心話", attr:"魅", dc:12 },
      { t:"看穿水面下層層疊疊的幻象", attr:"感", dc:13 },
      { t:"潛入湖底，取回沉著的銀鏡", attr:"敏", dc:13 } ] },
  { id:"mountain", name:"碎星山脈", guardian:"風暴巨鷹", place:"呼嘯的山隘", creature:"落石魔像", thing:"一塊星塵碎片",
    mood:"風裡有星星的碎屑，巨鷹的影子偶爾遮住整片山壁。",
    trail:"山隘碎石路", shelter:"岩縫", sense:"風裡帶著星塵，刮得臉頰發麻",
    approach:"巨鷹的翅膀劃破山風",
    guardianScene:"巨鷹的影子掠過山隘，風把碎石吹得貼地滾動。它落在斷崖上收起翅膀，碎片的光在它爪邊閃爍。",
    trial:[
      { t:"頂住狂風，一步一步走完隘口", attr:"力", dc:13 },
      { t:"抓住上升氣流，躍過斷崖", attr:"敏", dc:14 },
      { t:"模仿鷹鳴，與巨鷹溝通", attr:"魅", dc:12 } ] },
  { id:"city", name:"沉沒王城", guardian:"無冕之王", place:"半淹的王座廳", creature:"溺亡騎士", thing:"一枚泡水的王室印章",
    mood:"水淹到腳踝的王城裡，宴會的音樂還在某處幽幽地響。",
    trail:"半淹的街道", shelter:"拱門下", sense:"潮濕石板與遠處宴會音樂一起漫過腳踝",
    approach:"王座廳深處傳來水聲與樂聲",
    guardianScene:"王座廳的水面泛起漣漪。無冕之王從半淹的王座上抬眼，遠處的宴會音樂停了一拍，碎片在他掌心上方緩緩旋轉。",
    trial:[
      { t:"以完整的王室禮儀覲見無冕之王", attr:"魅", dc:13 },
      { t:"解開王座廳的封印銘文", attr:"智", dc:14 },
      { t:"正面承受王的威壓，不退半步", attr:"力", dc:13 } ] }
];


var AFFIXES = [
  { id:"night", name:"夜行的", dcMod:1, failHp:0, goldBonus:0, note:"夜色壓得很低，輪廓都慢了半拍才浮出來。" },
  { id:"hurt", name:"受傷的", dcMod:-1, failHp:0, goldBonus:0, note:"它的動作帶著傷，呼吸又急又淺。" },
  { id:"fake", name:"偽裝的", dcMod:1, failHp:0, goldBonus:0, note:"有什麼地方對不上，像笑容底下藏著另一張臉。" },
  { id:"hungry", name:"饑餓的", dcMod:0, failHp:-2, goldBonus:0, note:"饑餓讓它的眼睛發亮，喉嚨裡滾著低吼。" },
  { id:"cursed", name:"受詛咒的", dcMod:1, failHp:-3, goldBonus:6, note:"空氣裡有股不祥的甜味，皮膚微微發麻。" },
  { id:"worn", name:"破損的", dcMod:-1, failHp:0, goldBonus:0, note:"邊緣已經破損，輕輕一碰就發出脆響。" },
  { id:"sturdy", name:"精密的", dcMod:1, failHp:0, goldBonus:4, note:"銅線與齒輪咬合得異常精密，連灰塵都落不進去。" },
  { id:"violent", name:"狂暴的", dcMod:1, failHp:-2, goldBonus:0, note:"亂流捲著碎石橫衝直撞，連霧都被撕成條狀。" },
  { id:"foggy", name:"霧掩的", dcMod:1, failHp:0, goldBonus:0, note:"霧貼著地面流動，腳印才踩下就被抹平。" }
];

/* 詞綴依事件類型過濾：災害不會「受傷」、背包不會「饑餓」、陷阱不會「偽裝成旅人」。 */
var AFFIX_POOLS = {
  ambush:["night","hurt","hungry","cursed"],
  trap:["night","sturdy","cursed"],
  traveler:["hurt","hungry","fake","night"],
  runes:["cursed","fake"],
  disaster:["violent","cursed","night"],
  rift:["night","cursed"],
  altar:["night","cursed","fake"],
  crossroad:["foggy","night","fake"],
  lostpack:["fake","cursed","worn"]
};

/* 每區一條殘影線索，串連成主線（諾瓦上一輪的真相） */
var REGION_CLUES = {
  forest:"古樹的年輪裡嵌著一枚舊徽章，背面刻著：「我答應過她，會回來。」",
  ruins:"石柱底座有刻字，磨得只剩「不是鑰匙」四個字。",
  market:"路口的灰燼堆裡半埋著一張當票，抵押品寫著：「一段記憶，贖回期限——下一輪。」",
  lake:"湖水清得見底。湖底躺著一面銀鏡，背面朝上，霧氣在鏡背凝成一行字，隔著水也讀得出來：「倒影留下的，是沒說出口的那句。」",
  mountain:"隘口的石堆下壓著一封沒寄出的信：「門開的時候，我回頭了。」",
  city:"城門邊的石柱上刻著小字：「留下的人，要替離開的人守門。」"
};

/* 守護者專屬試煉：每區三條試煉路線（REGIONS.trial）各自有屬性/DC 與敘事，
   輸入命中試煉關鍵詞時走專屬結算，不再六區同一套通用模板。 */
var GUARDIAN_TRIAL_KEYS = {
  forest:[["故事","聆聽","獻上"],["古文字","樹皮","年輪"],["銀鈴","樹冠","攀"]],
  ruins:[["謎語","回答"],["巨石門","推開","封印通道"],["箭陣","機關的間隙","間隙穿過"]],
  market:[["討價","心服口服","還價"],["契約","陷阱條款","條款"],["露一手","不敢耍"]],
  lake:[["真心話","直視倒影"],["幻象","水面下","看穿"],["銀鏡","湖底","潛入"]],
  mountain:[["狂風","隘口","頂住"],["上升氣流","斷崖","躍過"],["鷹鳴","模仿"]],
  city:[["禮儀","覲見"],["封印銘文","銘文"],["威壓","不退","承受"]]
};

var GUARDIAN_RIDDLE = {
  forest:"「我不走路，卻走過所有季節；我不說話，年輪替我記帳。旅人，你口袋裡那枚徽章的主人，答應過誰，什麼？」",
  ruins:"「我守著的不是門，是帳。碎片不是鑰匙——那它是什麼？」",
  market:"「天平兩端，一端是金幣。另一端是什麼，贖不回來，就永遠留下？」",
  lake:"「我比你慢半拍，卻知道你沒說出口的那句話。那句話，你留給誰？」",
  mountain:"「門開的時候，風往哪邊吹？回頭的人，又看見了什麼？」",
  city:"「王座空著，門卻有人守。留下的人——替誰守門？」"
};

var GUARDIAN_RIDDLE_KEYS = {
  forest:["回來","承諾","答應","徽章","年輪"],
  ruins:["欠條","欠債","是債","帳"],
  market:["記憶","當票","贖回","抵押"],
  lake:["沒說出口","倒影","真心話","那句話"],
  mountain:["回頭","沒寄出的信","門開"],
  city:["離開的人","守門","留下"]
};

/* 第三次失手：守護者不再開門。要碎片，只能以血換——最大 HP 永久減少、判語重扣；不換就空手離開。 */
var BLOOD_PACT_HP = 15;


/* ---------- 守護者：手記串接、試煉之問、以物換門 ---------- */
var ACT_GUARDIAN_KEYS = { 1:["手記","碎片不是鑰匙","欠條","被收走的記憶"], 2:["名單","界碑","守護者也曾是"], 3:["最後一頁","寫手記的人","把名字帶回"] };

var GUARDIAN_TRADE_GOLD = 40;
export { REGIONS, REGION_CLUES, GUARDIAN_TRIAL_KEYS, GUARDIAN_RIDDLE_KEYS };
