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
var SUPPLY_SKELS = { campfire:1, merchant:1, hermit:1 };
function pickKind(rng){
  var tot = 0; STORY_KINDS.forEach(function(k){ tot += KIND_WEIGHT[k]; });
  var x = rng.next() * tot;
  for (var i = 0; i < STORY_KINDS.length; i++){ x -= KIND_WEIGHT[STORY_KINDS[i]]; if (x < 0) return STORY_KINDS[i]; }
  return STORY_KINDS[STORY_KINDS.length - 1];
}
var ACTS_ON = true;
var CN_NUM = ["零","一","兩","三","四","五","六","七","八","九","十"];
function cnNum(n){ return n <= 10 ? CN_NUM[n] : String(n); }

/* ---------- 同行的夥伴 ---------- */
var COMPANIONS = {
  bard:{ name:"洛恩", title:"弦斷的吟遊者", attr:"魅", fight:0, like:["help","promise","spare"], hate:["lie","plunder"],
    lines:{ like:"洛恩撥了一下接好的弦：「這一段，要寫進歌裡。」",
            hate:"洛恩的琴沒有響。過了一會兒才說：「這一段，我不知道該怎麼唱。」",
            leave:"洛恩把琴背好，站在路口沒有跟上來：「{mem}——那時候我就知道，這首歌的結局不是我想寫的。」說完轉身走進霧裡。" } },
  hunter:{ name:"薩爾", title:"獨眼獵人", attr:"感", fight:1, like:["force","threat"], hate:["evade"],
    lines:{ like:"薩爾把弓弦拉緊又放鬆：「不錯。你不怕。」",
            hate:"薩爾吐掉嘴裡的草根：「又躲？霧裡躲得掉一次，躲不掉一輩子。」",
            leave:"薩爾在岔口停下：「{mem}。我要找的是敢回頭的人。」獨眼看了你最後一眼，就往另一條路去了。" } },
  thief:{ name:"琪可", title:"手快的小賊", attr:"敏", fight:0, like:["lie","plunder","evade"], hate:["promise","help"],
    lines:{ like:"琪可吹了聲口哨：「你這人，越來越對我胃口了。」",
            hate:"琪可翻了個白眼：「又來？好人在霧裡活不長的。」",
            leave:"一早醒來，琪可不見了，連帶你錢袋裡幾枚金幣。地上用炭寫著一行字：「{mem}——我們不是一路人。」" } },
  mason:{ name:"鐸", title:"石匠學徒", attr:"力", fight:0, like:["help","spare"], hate:["plunder","threat"],
    lines:{ like:"鐸摸了摸腰間的鑿子：「師傅也會這樣做。」",
            hate:"鐸低著頭走在後面，很久都沒說話。",
            leave:"鐸把那把鑿子收進包袱，向你鞠了一躬：「{mem}。師傅說過，刻在石頭上的事擦不掉。我得自己走了。」" } },
  gang:{ name:"灰牙", title:"霧狼幫頭目", attr:"力", fight:2, like:["plunder","force","threat"], hate:["spare","help"],
    lines:{ like:"灰牙咧開缺了門牙的嘴：「這才像樣。」",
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
var STORY_SKELS = [
{ id:"bandits", kind:"fight", name:"劫道的傭兵", a:"traveler", al:"劫道的傭兵", danger:1,
  d:"三個披著破斗篷的傭兵從{place}的霧裡走出來，堵住了路。領頭的那個把刀背往掌心一拍：「留下錢袋，人可以走。」",
  d2:"又有人堵在{place}。這次的傭兵多了一個，刀也磨得更亮：「聽說你很能打？」",
  o:[["拔出武器，正面迎戰","力",12,{ gold:12, text:"你搶先出手，領頭的傭兵被你撞翻在泥裡，其他人一鬨而散。地上留下一個沉甸甸的錢袋。" },
                              { hp:-10, text:"三把刀一起壓過來，你肩上挨了一記，只能邊退邊擋，好不容易才脫身。" }],
     ["跟他們談條件，讓他們退","魅",12,{ gold:4, text:"你說這條路上還有更肥的羊，領頭的笑了，丟給你幾枚金幣當問路錢，帶人往別處去了。" },
                              { hp:-6, gold:-6, text:"他們不吃這一套。你被推倒在地，錢袋被割走了一角。" }],
     ["趁霧濃，從側邊溜過去","敏",12,{ text:"你壓低身子貼著石牆走，傭兵們的影子在霧裡晃，沒有一個回頭。" },
                              { hp:-6, text:"你踩斷一根枯枝，被追了一路，手臂被刀風劃出一道口子。" }]],
  gs:{ gold:6, text:"你逼退了傭兵，撿起他們掉落的幾枚金幣。" }, gf:{ hp:-6, text:"傭兵把你圍住，你挨了幾下才脫身。" },
  h:"傭兵堵住了路要錢。正面打、談條件，或趁霧溜過去；背包裡的東西也能用上。",
  g:[["戰 鬥","拔出武器，正面迎戰傭兵"],["交 涉","跟傭兵談條件，讓他們退開"],["潛 行","趁霧濃，從側邊溜過去"]],
  m:{ attack:0, threaten:1, talk:1, lie:1, promise:1, trade:1, help:1, heal:1, pray:1, think:1, sneak:2, flee:2, move:2, search:2 },
  r:[[/迎戰|拔出|砍|打他|衝上|正面/,0],[/談|條件|說服|勸|更肥/,1],[/溜|繞|側邊|躲|潛/,2]],
  lk:{ strong:["更肥的羊","領頭的"], weak:["斗篷","錢袋"] },
  x:"傭兵的腳步聲散進霧裡，路又空了。" },
{ id:"wolves", kind:"fight", name:"霧狼群", a:"monster", al:"霧狼群", danger:1,
  d:"{place}的霧裡亮起一雙又一雙綠眼睛。狼群沒有叫，只是慢慢圍成一個圈，頭狼的耳朵缺了一角。",
  d2:"綠眼睛又在霧裡亮起來了。缺耳的頭狼還記得你的氣味。",
  o:[["朝頭狼正面衝過去","力",12,{ gold:6, text:"你朝頭狼正面衝過去，牠被逼退幾步，狼群跟著散開。你在牠們丟下的獵物堆裡翻出幾枚別的旅人掉的金幣。" },
                              { hp:-10, text:"狼群從兩側撲上來，你的小腿被咬了一口，血順著鞋子往下流。" }],
     ["放低身子，用氣勢逼頭狼讓路","魅",12,{ text:"你不退也不逃，只是盯著頭狼的眼睛。過了很久，牠先移開視線，帶著狼群讓出一條路。" },
                              { hp:-6, text:"頭狼把你的鎮定當成挑釁，猛地撲上來，你狼狽地滾到一邊。" }],
     ["順著風向繞開狼群","感",12,{ text:"你摸清了風往哪裡吹，繞到下風處。狼群聞不到你，綠眼睛一雙雙熄了。" },
                              { hp:-4, sup:-1, text:"風突然轉了，狼群聞到你背包裡的乾糧，你丟下一份才得以脫身。" }]],
  gs:{ text:"狼群退回霧裡，只留下一圈爪印。" }, gf:{ hp:-6, text:"狼群纏了你好一段路才散去。" },
  h:"狼群圍了上來。正面打、用氣勢逼退頭狼，或順著風繞開。",
  g:[["戰 鬥","朝頭狼正面衝過去"],["威 嚇","放低身子，用氣勢逼頭狼讓路"],["繞 行","順著風向繞開狼群"]],
  m:{ attack:0, threaten:1, talk:1, promise:1, lie:1, help:1, heal:1, pray:1, trade:1, sneak:2, flee:2, move:2, search:2, think:2 },
  r:[[/衝|砍|打|殺|正面/,0],[/氣勢|盯|威嚇|嚇|讓路/,1],[/風向|下風|繞|躲|溜/,2]],
  lk:{ strong:["下風","風向"], weak:["風","缺耳"] },
  x:"狼嚎在身後很遠的地方響了一聲，就再也沒有了。" },
{ id:"revenant", kind:"fight", name:"披甲的殘兵", a:"monster", al:"披甲的殘兵", danger:1,
  d:"一具鏽蝕的盔甲從{place}的地上站起來，裡面空無一物，只有霧在甲片之間流動。它舉起斷劍對準你：「口令。」",
  d2:"那具空盔甲又站起來了，斷劍上多了一道新的缺口：「口令。」",
  o:[["一擊打散它的頭盔","力",13,{ gold:10, text:"你一擊打散了它的頭盔，盔甲嘩啦一聲垮成一堆。甲片底下壓著一小袋舊時代的銀幣。" },
                              { hp:-10, text:"斷劍比你想得快，你的手臂被劃開一道口子，只能邊擋邊退。" }],
     ["回想霧裡聽過的話，答出口令","智",12,{ flag:"insight", text:"你說出在霧裡聽來的一句話。盔甲停了一下，慢慢讓開，像在向你行禮。" },
                              { hp:-6, text:"你答錯了。盔甲沒有再問第二次，斷劍直接劈了下來。" }],
     ["趁它轉身時從旁邊鑽過去","敏",12,{ text:"盔甲轉身很慢，你從斷劍底下鑽過去，頭也不回地跑遠了。" },
                              { hp:-6, text:"甲片一響，斷劍橫掃過來，你的背上挨了一記。" }]],
  gs:{ text:"空盔甲垮了下去，霧從甲片之間散開。" }, gf:{ hp:-6, text:"空盔甲追了你一段，才慢慢停下。" },
  h:"空盔甲要口令。打散它、答出口令，或趁它轉身鑽過去。",
  g:[["戰 鬥","一擊打散空盔甲的頭盔"],["思 考","回想霧裡聽過的話，答出口令"],["閃 避","趁空盔甲轉身時從旁邊鑽過去"]],
  m:{ attack:0, think:1, talk:1, lie:1, promise:1, pray:1, threaten:0, help:1, heal:1, trade:1, sneak:2, flee:2, move:2, search:1 },
  r:[[/頭盔|打散|砍|擊|打/,0],[/口令|答|回想/,1],[/鑽|轉身|閃|溜|繞/,2]],
  lk:{ strong:["口令"], weak:["斷劍","甲片"] },
  x:"身後傳來甲片落地的聲音，一片，又一片。" },
{ id:"comp_bard", kind:"ally", name:"弦斷的吟遊者", a:"traveler", al:"洛恩 · 吟遊者", key:1,
  d:"{place}的一角坐著一個抱著琴的人，琴弦斷了兩根。那人自稱洛恩，在替霧裡走散的旅人寫歌：「我缺一個結局。你要往哪裡去？讓我跟一段，我替你把路唱下來。」",
  o:[["幫洛恩把斷弦接好","智",11,{ text:"你用細繩把斷弦接上，洛恩撥了一聲，眼睛亮起來：「好，這一段我跟定你了。」" },
                              { text:"細繩太粗，接上的弦一撥就斷。洛恩嘆了口氣，說下次再說吧。" }],
     ["說說你的旅途，換洛恩同行","魅",11,{ bond:1, text:"你講了一路上的霧和人，洛恩聽得入神，把琴背上肩：「這首歌得從你這裡寫起。」" },
                              { text:"你說得太亂，洛恩禮貌地點點頭，又低頭撥起斷弦。" }],
     ["婉拒同行，請洛恩唱一段就好","感",10,{ hp:8, text:"洛恩用剩下的弦唱了一段，霧好像退了一點，你的腳步也輕了。" },
                              { text:"琴聲斷斷續續，你聽不出唱的是什麼。" }]],
  gs:{ text:"洛恩向你點點頭，又撥起了琴。" }, gf:{ text:"洛恩低頭撥著斷弦，沒再看你。" },
  h:"洛恩想跟你同行。幫忙接弦、說說你的旅途，或只請洛恩唱一段。",
  g:[["幫 助","幫洛恩把斷弦接好"],["交 談","說說你的旅途，換洛恩同行"],["婉 拒","婉拒同行，請洛恩唱一段就好"]],
  m:{ help:0, think:0, move:0, talk:1, promise:1, lie:1, trade:1, threaten:1, search:2, pray:2, heal:2, flee:2, sneak:2, attack:1 },
  r:[[/婉拒|唱一段|不用/,2],[/接|斷弦|修|琴弦/,0],[/旅途|同行|一起|跟我|講/,1],[/聽/,2]],
  lk:{ strong:["結局","走散的旅人"], weak:["琴","弦"] },
  x:"琴聲在身後很遠的地方又響了一下。" },
{ id:"comp_hunter", kind:"ally", name:"獨眼獵人", a:"traveler", al:"薩爾 · 獵人", key:1,
  d:"一支箭釘在你腳前的土裡。{place}的石頭後站起一個獨眼的獵人，弓還半拉著：「別動。你身後那東西跟了你三里路了。」霧裡有什麼沉沉地退開了。獵人收起弓，自稱薩爾：「我在找一頭咬死我同伴的東西。你看起來會走得很遠。」",
  o:[["跟薩爾一起把那東西引出來","力",12,{ gold:6, text:"你們一個當餌一個放箭，霧裡那東西挨了兩箭逃了。薩爾拍拍你的肩：「你不怕死。我跟你走。」" },
                              { hp:-8, text:"那東西比想像中快，你被撞翻在地。薩爾把你拖了回來，搖搖頭走了。" }],
     ["指出那東西留下的足跡給薩爾看","感",12,{ flag:"insight", text:"你在泥地裡找到一串不像獸也不像人的腳印。薩爾看了很久：「你眼睛比我好。走吧，一起。」" },
                              { text:"你指的那串腳印是你自己的。薩爾嗤笑一聲，轉身走了。" }],
     ["謝過薩爾，各走各的路","魅",10,{ bond:1, text:"薩爾點點頭，把一支多餘的箭塞給你：「霧裡見。」" },
                              { text:"薩爾沒回你的話，已經走遠了。" }]],
  gs:{ text:"薩爾收起弓，朝你點了點頭。" }, gf:{ text:"薩爾看了你一眼，轉身沒入霧裡。" },
  h:"薩爾在找一頭怪物。一起把它引出來、指出它的足跡，或謝過薩爾各走各的。",
  g:[["戰 鬥","跟薩爾一起把那東西引出來"],["觀 察","指出那東西留下的足跡給薩爾看"],["道 別","謝過薩爾，各走各的路"]],
  m:{ attack:0, move:0, threaten:0, help:0, search:1, think:1, talk:2, promise:2, pray:2, flee:2, sneak:1, trade:2, lie:2, heal:2 },
  r:[[/引出|當餌|一起打|獵/,0],[/足跡|腳印|痕跡|指出/,1],[/謝|道別|各走各|告別/,2]],
  lk:{ strong:["不像獸也不像人","腳印"], weak:["箭","獨眼"] },
  x:"一支箭的影子在霧裡閃了一下，很快就看不見了。" },
{ id:"comp_thief", kind:"ally", name:"手快的小賊", a:"traveler", al:"琪可 · 小賊", key:1,
  d:"你的錢袋忽然輕了一下。回頭時，一個瘦小的身影正鑽進{place}的霧裡。追上去，那人自稱琪可，舉起雙手笑：「好身手！我缺一個靠得住的同伴，你缺一個會開鎖的。成交嗎？」",
  o:[["抓住琪可，拿回錢袋","敏",12,{ gold:5, text:"你一把扣住琪可的手腕，錢袋原封不動拿回來，還多了幾枚。琪可揉著手腕笑：「就是你了。」" },
                              { gold:-5, text:"琪可像泥鰍一樣滑走，連帶你的幾枚金幣一起。" }],
     ["看穿琪可的把戲，跟琪可談條件","智",12,{ text:"你指出琪可剛才的三個破綻，琪可愣了一下，大笑：「行，聽你的。我跟著你，你管飯。」" },
                              { gold:-5, text:"琪可嘴上答應，轉眼就不見了，你的錢袋又輕了一點。" }],
     ["算了，讓琪可走","魅",10,{ bond:1, text:"你擺擺手。琪可愣住，把錢袋丟回給你：「怪人。下次見。」" },
                              { text:"琪可已經溜得不見影子了。" }]],
  gs:{ text:"琪可朝你眨了眨眼。" }, gf:{ text:"琪可一溜煙就不見了。" },
  h:"琪可想跟你搭夥。抓住琪可拿回錢袋、看穿把戲談條件，或乾脆讓琪可走。",
  g:[["敏 捷","抓住琪可，拿回錢袋"],["思 考","看穿琪可的把戲，跟琪可談條件"],["放 手","算了，讓琪可走"]],
  m:{ attack:0, move:0, sneak:0, threaten:0, think:1, search:1, talk:1, trade:1, lie:1, promise:1, help:2, pray:2, heal:2, flee:2 },
  r:[[/抓|扣住|拿回|追/,0],[/看穿|把戲|破綻|條件|談/,1],[/算了|讓.*走|放.*走|不追/,2]],
  lk:{ strong:["破綻","把戲"], weak:["錢袋","開鎖"] },
  x:"霧裡傳來一聲口哨，很快就聽不見了。" },
{ id:"comp_mason", kind:"ally", name:"石匠學徒", a:"traveler", al:"鐸 · 石匠學徒", key:1,
  d:"{place}的路被一塊倒下的石碑擋住，一個滿手石粉的年輕石匠正一個人推它，推不動。石匠叫鐸，師傅死在霧裡，只剩一把鑿子：「幫我把碑立起來好嗎？上面刻著師傅的名字。」",
  o:[["跟鐸一起把石碑推起來","力",12,{ bond:1, text:"你們喊著號子把石碑推正了。鐸摸著上面的名字很久，然後把鑿子插回腰間：「我想看看霧的另一邊。帶我走吧。」" },
                              { hp:-6, text:"石碑滑了一下，壓到你的腳。鐸慌忙道歉，說自己再想辦法。" }],
     ["用槓桿和石塊把碑撐起來","智",11,{ text:"你找來一根粗木當槓桿，石碑一點一點立了起來。鐸看你的眼神像看見了師傅：「你比我會想。我跟你一起走。」" },
                              { text:"木頭斷了，石碑又倒回原處。鐸搖搖頭，說謝謝你試過。" }],
     ["陪鐸念完師傅的名字就走","感",10,{ hp:6, text:"你們念完石碑上的名字。鐸鞠了一躬，送你一塊磨亮的小石頭，說能帶來好運。" },
                              { text:"風太大，念到一半就聽不見了。" }]],
  gs:{ text:"鐸向你鞠了一躬。" }, gf:{ text:"鐸低頭繼續推那塊碑。" },
  h:"鐸想把師傅的石碑立起來。一起推、用槓桿撐，或陪鐸念完名字就走。",
  g:[["力 量","跟鐸一起把石碑推起來"],["思 考","用槓桿和石塊把碑撐起來"],["陪 伴","陪鐸念完師傅的名字就走"]],
  m:{ move:0, help:0, attack:0, think:1, search:1, trade:1, talk:2, pray:2, promise:2, heal:2, flee:2, sneak:2, lie:2, threaten:0 },
  r:[[/推|扶|抬/,0],[/槓桿|木頭|撐|石塊/,1],[/念|名字|陪|鞠躬/,2]],
  lk:{ strong:["槓桿"], weak:["石碑","鑿子"] },
  x:"身後傳來鑿子敲在石頭上的聲音，一下，又一下。" },
{ id:"chain_grateful", kind:"choice", chain:1, name:"被你放走的人", a:"traveler", al:"被你放走的人", key:1,
  d:"霧裡有人叫住你。是之前被你饒過的{foe}，手裡捧著東西，不敢靠太近：「那天你放了我一條路。我欠你的。」",
  o:[["收下回禮",null,0,{ gold:12, sup:1, text:"那人把一袋乾糧和幾枚金幣塞給你，鞠了個躬就跑了。" },
                    { text:"那人愣了一下，把東西收了回去。" }],
     ["請對方帶一段路","感",11,{ flag:"insight", text:"那人熟門熟路，帶你抄了一條沒有霧的小徑，路上還指給你看守護者常站的地方。" },
                    { text:"那人也迷了路，兩個人在霧裡繞了半天才分開。" }],
     ["問對方霧裡最近的動靜","魅",11,{ bond:1, text:"「有人在打聽你，」那人壓低聲音，「說你下手太輕。小心點。」你記下了。" },
                    { text:"那人支支吾吾，什麼也沒說清楚。" }]],
  gs:{ text:"那人向你點點頭，消失在霧裡。" }, gf:{ text:"那人猶豫了很久，還是走了。" },
  h:"被你饒過的人回來報恩。收下回禮、請對方帶路，或問問霧裡的動靜。",
  g:[["收 下","收下對方的回禮"],["帶 路","請對方帶一段路"],["打 聽","問對方霧裡最近的動靜"]],
  m:{ trade:0, help:0, talk:2, search:1, move:1, think:2, promise:2, pray:0, heal:0, flee:1, sneak:1, lie:2, threaten:2, attack:2 },
  r:[[/收下|回禮|謝/,0],[/帶路|帶一段|小徑/,1],[/動靜|打聽|最近/,2]],
  lk:{ strong:["下手太輕"], weak:["回禮"] },
  x:"那人的背影很快被霧吞沒了。" },
{ id:"chain_revenge", kind:"fight", chain:1, name:"找上門的人", a:"traveler", al:"找上門的人", danger:1,
  d:"{place}的路口站著一排人，帶頭的那個你見過——是被你搜刮過的{foe}的同伴：「就是這個人。」他們沒再多說，刀已經出鞘。",
  o:[["再贏他們一次","力",13,{ gold:10, text:"你又贏了一次。倒在地上的人看著你，眼裡沒有恨，只有怕。" },
                    { hp:-12, text:"他們是有備而來的，你被逼到牆角，挨了好幾下才衝出去。" }],
     ["把搜刮來的東西還一部分","魅",13,{ gold:-10, bond:1, text:"你把錢袋丟過去。帶頭的掂了掂，啐了一口，帶人走了。" },
                    { hp:-8, gold:-6, text:"錢收了，刀也沒收回去。你邊退邊擋，總算脫身。" }],
     ["轉身就跑，讓霧替你擋住","敏",13,{ text:"你轉身就跑，熟悉的霧替你擋住了追兵。" },
                    { hp:-8, text:"他們早就堵住了退路，你硬闖出去，渾身是傷。" }]],
  gs:{ text:"找上門的人退走了。" }, gf:{ hp:-6, text:"你帶著傷甩開了他們。" },
  h:"被你搜刮過的人找上門。再贏一次、把東西還一部分，或轉身就跑。",
  g:[["戰 鬥","再贏他們一次"],["交 涉","把搜刮來的東西還一部分"],["逃 跑","轉身就跑，讓霧替你擋住"]],
  m:{ attack:0, threaten:0, talk:1, trade:1, promise:1, lie:1, help:1, heal:1, pray:1, think:1, sneak:2, flee:2, move:2, search:2 },
  r:[[/再贏|打|砍|迎戰/,0],[/還|錢袋|交出|賠/,1],[/跑|逃|躲|溜/,2]],
  lk:{ strong:["還一部分"], weak:["錢袋"] },
  x:"身後的叫罵聲被霧一層層蓋住了。" },
{ id:"chain_gang", kind:"ally", chain:1, name:"霧狼幫來投靠", a:"traveler", al:"灰牙 · 霧狼幫", key:1,
  d:"一群披著灰狼皮的人在{place}攔住你，卻不是來搶劫的。帶頭的缺了一顆門牙，自稱灰牙：「霧裡都在傳你的名字。霧狼幫想跟著你幹。」",
  o:[["收下他們，讓灰牙跟在身邊","魅",11,{ text:"你點了頭。灰牙咧嘴一笑，朝身後揮手，霧狼幫的人散進霧裡替你探路，灰牙自己跟在你身邊。" },
                    { text:"你的話說得太軟，灰牙看了你很久，帶人走了：「等你夠狠再說。」" }],
     ["要他們把這一帶的買路錢交上來","力",12,{ gold:20, text:"你一句話，霧狼幫就把這陣子收的買路錢全交了上來。這條路，從今天起認你的名字。" },
                    { hp:-6, text:"灰牙不服，跟你較量了一場。你贏得很難看，錢一枚也沒拿到。" }],
     ["把他們趕走，你不是他們要找的人","智",11,{ bond:1, text:"你說得很清楚。灰牙聳聳肩，帶人退進霧裡：「名字已經傳開了，你攔不住。」" },
                    { text:"他們以為你在講價，跟了你一段才散去。" }]],
  gs:{ text:"霧狼幫的人散進霧裡。" }, gf:{ text:"灰牙帶著人走了。" },
  h:"霧狼幫想跟著你。收下他們、要他們交出買路錢，或把他們趕走。",
  g:[["收 下","收下霧狼幫，讓灰牙跟在身邊"],["勒 索","要霧狼幫把買路錢交上來"],["拒 絕","把霧狼幫趕走"]],
  m:{ talk:0, promise:0, help:0, threaten:1, attack:1, trade:1, lie:0, think:2, flee:2, sneak:2, search:2, pray:2, heal:2, move:2 },
  r:[[/收下|跟著|入夥|同行/,0],[/買路錢|交上來|勒索|上繳/,1],[/趕走|拒絕|不要/,2]],
  lk:{ strong:["名字已經傳開"], weak:["灰狼皮"] },
  x:"狼皮的影子在霧裡一閃一閃，像在替你探路。" },
{ id:"act1", kind:"act", act:1, name:"無名者的手記", a:"lostpack", al:"無名者的手記", key:1,
  d:"{place}的石縫裡卡著一本被霧泡軟的手記。封面沒有名字，只有一枚用指甲刻的記號——和你掌心的印記一模一樣。第一頁寫著：「如果你也是被喚來的，別急著收集碎片。先弄清楚碎片是什麼。」",
  o:[["逐頁讀完手記，弄清楚寫的人是誰","智",12,{ flag:"insight", text:"字跡越往後越亂。你讀出了三件事：寫的人比上一輪的旅人來得更早，也收齊過碎片；碎片「不是鑰匙，是欠條——欠的是三段被收走的記憶」；最後一頁被撕掉了。" },
                    { text:"霧把墨跡泡得太開，你只讀出一句：「碎片不是鑰匙。」其餘的字像在躲你。最後一頁被撕掉了。" }],
     ["循著手記裡畫的路標往霧裡找","感",12,{ gold:6, text:"路標帶你到一處舊營地，灰燼裡埋著幾枚金幣。石頭上刻著同一個記號，旁邊一行小字：「我在這裡猶豫過要不要回家。碎片不是鑰匙。」" },
                    { hp:-4, text:"路標在半路斷了。你在霧裡繞回原處，只在石頭上看見一行刻字：「碎片不是鑰匙。」" }],
     ["對著霧喊出手記上的記號","魅",12,{ bond:1, text:"霧裡有個聲音應了一聲，又像只是回音：「你終於來了。先弄清楚碎片是什麼——它們不是鑰匙。」" },
                    { text:"霧什麼也沒回答，只有你的聲音被吞掉。你把手記收進懷裡，第一頁那句話一直在腦子裡響。" }]],
  gs:{ text:"你把手記收進懷裡。" }, gf:{ text:"手記的字被霧泡得模糊，你還是把它收好了。" },
  h:"一本沒有名字的手記，封面上的記號和你掌心的一樣。讀它、循著路標找，或對著霧喊出那個記號。",
  g:[["閱 讀","逐頁讀完手記，弄清楚寫的人是誰"],["追 尋","循著手記裡畫的路標往霧裡找"],["呼 喚","對著霧喊出手記上的記號"]],
  m:{ think:0, search:1, move:1, talk:2, pray:2, promise:2, help:0, trade:0, lie:2, threaten:2, attack:1, sneak:1, heal:0 },
  r:[[/讀|翻|看手記|逐頁/,0],[/路標|循著|找|追/,1],[/喊|記號|呼喚/,2]],
  lk:{ strong:["碎片不是鑰匙","被收走的記憶"], weak:["記號","手記"] },
  x:"手記貼著你的胸口，比看起來還要沉。" },
{ id:"act2", kind:"act", act:2, name:"霧裡的名單", a:"runes", al:"刻滿名字的界碑", key:1,
  d:"一根倒下的界碑橫在{place}，背面密密麻麻刻滿了名字，每個名字後面都畫著那枚記號。最新的一行墨跡還沒乾，是手記上的筆跡：「他們都沒回家。不是回不去，是把回家的記憶換成了守門的位置。」",
  o:[["一個一個讀界碑上的名字","感",12,{ flag:"insight", text:"名單中段有一個名字被人改寫成了稱號：{g2}——正是這片土地的守護者。原來守護者也曾是名單上的人。最後一行之後空著一格，邊上刻著你的記號。" },
                    { text:"名字太多，你只讀出一件事：守護者也曾是名單上的人。最後一行之後，空著一格。" }],
     ["用手記上的記號比對筆跡","智",12,{ flag:"insight", text:"筆跡吻合。寫手記的人在這裡停過，把自己的名字刻上去又刮掉。刮痕底下還看得出一半：那是{g3}的稱號。" },
                    { text:"筆跡像，又不像。你只確定寫手記的人在這裡停過很久，還刮掉過一個名字。" }],
     ["把名單最後那一格空位刮平","力",12,{ text:"你用石頭把那一格刮平。界碑震了一下，像有什麼約定被撕掉了。名單上的名字，一個也沒有回頭看你。" },
                    { hp:-4, text:"石頭太硬，刮痕淺淺一道。霧在你背後輕輕笑了一聲。" }]],
  gs:{ text:"你把界碑上的記號記在心裡。" }, gf:{ text:"界碑上的名字在霧裡一個個暗下去。" },
  h:"界碑上刻滿了沒回家的人。讀名字、比對筆跡，或刮平留給你的那一格。",
  g:[["閱 讀","一個一個讀界碑上的名字"],["比 對","用手記上的記號比對筆跡"],["刮 平","把名單最後那一格空位刮平"]],
  m:{ search:0, think:1, attack:2, move:2, talk:0, pray:0, promise:0, help:0, trade:1, lie:1, threaten:2, sneak:1, heal:0 },
  r:[[/刮|抹|空位|那一格/,2],[/比對|筆跡|記號/,1],[/讀|名字|名單/,0]],
  lk:{ strong:["守護者也曾是","筆跡"], weak:["名單","界碑"] },
  x:"界碑的影子在霧裡拉得很長，像還有名字沒刻完。" },
{ id:"act3", kind:"act", act:3, name:"手記的最後一頁", a:"altar", al:"手記的最後一頁", key:1,
  d:"被撕掉的那一頁夾在{place}的石縫裡，像在等你。「如果你讀到這裡，我已經是守在門前的那一個——{g3}。三枚碎片是我們被收走的記憶，門只認得交出記憶的人。帶著它們回家，或者，把我的名字帶回去。」",
  o:[["答應寫手記的人，把那個名字帶回家","魅",12,{ bond:2, text:"你把那一頁貼著心口收好。霧安靜下來，遠處的門檻上，有什麼輕輕鬆了一口氣。" },
                    { text:"話說出口，霧卻沒有回應。你不確定那個人聽見了沒有，但你說出口了。" }],
     ["從字裡讀出寫手記的人真正的名字","智",13,{ flag:"insight", text:"你把每一頁的開頭連起來，讀出一個名字。現在你知道站在門前的是誰了。" },
                    { text:"名字只拼出一半，另一半被霧收走了。可你已經知道站在門前的是誰。" }],
     ["把最後一頁燒掉，只信自己的判斷","感",11,{ text:"紙頁化成灰，灰裡浮起一點光，落在你的手背上就熄了。從這裡開始，你只剩自己。" },
                    { hp:-3, text:"火舌捲起紙頁，燙了你的指尖。字燒掉了，那句話卻燒不掉。" }]],
  gs:{ text:"你把最後一頁收好。" }, gf:{ text:"最後一頁在風裡抖了一下。" },
  h:"手記的最後一頁說，守在門前的就是寫手記的人。答應帶那個名字回家、讀出真名，或燒掉這一頁。",
  g:[["承 諾","答應寫手記的人，把那個名字帶回家"],["解 讀","從字裡讀出寫手記的人真正的名字"],["燒 毀","把最後一頁燒掉，只信自己的判斷"]],
  m:{ promise:0, talk:0, help:0, think:1, search:1, attack:2, move:2, pray:0, trade:0, lie:2, threaten:2, sneak:1, heal:0 },
  r:[[/答應|帶回家|帶回去|承諾/,0],[/真正的名字|真名|讀出|拼出/,1],[/燒|點火|撕/,2]],
  lk:{ strong:["最後一頁","寫手記的人"], weak:["名字","記憶"] },
  x:"門的方向，霧比剛才淡了一點。" }
];
var STORY_IDS = {};
STORY_SKELS.forEach(function(e){
  var sk = { id:e.id, name:e.name, desc:e.d, actorLabel:e.al, extra:true, story:true,
    options:e.o.map(function(o, i){ return { t:o[0], attr:o[1], dc:o[2], s:o[3], f:o[4], fear:(e.kind === "fight" && i === 1) }; }),
    gSuc:e.gs, gFail:e.gf };
  if (e.chain) sk.chain = true;
  if (e.act) sk.act = e.act;
  SKELETONS.push(sk);
  STORY_IDS[e.id] = 1;
  EVENT_KIND[e.id] = e.kind;
  if (e.d2) EVENT_DESC2[e.id] = e.d2;
  EVENT_HINTS[e.id] = e.h;
  SUGGESTION_SETS[e.id] = e.g.map(function(g){ return { tag:g[0], text:g[1] }; });
  INTENT_OPTION_MAP[e.id] = e.m;
  TEXT_ROUTES[e.id] = e.r;
  EVENT_ACTOR[e.id] = e.a;
  if (e.lk) LOGIC_KEYS[e.id] = e.lk;
  if (e.danger) DANGER_EVENTS[e.id] = 1;
  if (e.key) KEY_EVENTS[e.id] = 1;
  if (e.x) EXTRA_EXIT[e.id] = e.x;
  EVENT_NAME_SKEL[e.name] = e.id;
});
function kindOf(id){ return EVENT_KIND[id] || null; }

function storyState(){
  if (!S) return;
  if (!S.party) S.party = [];
  if (!S.partyLeft) S.partyLeft = [];
  if (!S.chains) S.chains = [];
  if (!S.feats) S.feats = {};
  ["force","plunder","spare","trades","joined","tribute","gang","evade"].forEach(function(k){ S.feats[k] = S.feats[k] || 0; });
  S.notoriety = S.notoriety || 0;
  if (!S.acts) S.acts = {};
}
function regionGuardianAt(i){
  var id = S && S.regions ? S.regions[i] : null, g = "守門人";
  REGIONS.forEach(function(r){ if (r.id === id) g = r.guardian; });
  return g;
}
function storyFill(t){
  t = String(t == null ? "" : t);
  if (t.indexOf("{") < 0 || !S) return t;
  return t.replace(/\{g1\}/g, regionGuardianAt(0)).replace(/\{g2\}/g, regionGuardianAt(1)).replace(/\{g3\}/g, regionGuardianAt(2))
          .replace(/\{foe\}/g, S._chainFoe || "那個人");
}
(function(){
  var ft = fillText;
  fillText = function(tpl, ev){ return ft(storyFill(tpl), ev); };
  var fs = fillSuggestion;
  fillSuggestion = function(text){ return fs(storyFill(text)); };
})();

/* ---------- 行程：每區一處補給、一頁手記，其餘從六種型態完全隨機抽 ---------- */
buildSchedule = function(rng, regions){
  regions = regions || [];
  var sizes = [6,5,5], used = {}, out = [], liarNpc = rng.pick(["rim","kain"]);
  /* 諾瓦（上一輪的殘影）每輪一定會在第二或第三區出現一次：留下、門前那句話都靠它接上 */
  var echoRegion = 1 + rng.int(2);
  function eligible(kind, rid, prev){
    return SKELETONS.filter(function(sk){
      if (kindOf(sk.id) !== kind || sk.chain || sk.act || sk.quest || SUPPLY_SKELS[sk.id] || sk.id === "echo") return false;
      if (sk.region && sk.region !== rid) return false;
      if (COMP_EVENT[sk.id] && used[sk.id]) return false; /* 同一位夥伴只出現一次 */
      return sk.id !== prev;
    });
  }
  for (var r = 0; r < 3; r++){
    var rid = regions[r], slots = [], prev = out.length ? out[out.length - 1].skel : null;
    var nRandom = sizes[r] - 1 - (ACTS_ON ? 1 : 0) - (r === echoRegion ? 1 : 0);
    for (var k = 0; k < nRandom; k++){
      var kind, cands, fresh;
      for (var tries = 0; tries < 6; tries++){
        kind = pickKind(rng);
        cands = eligible(kind, rid, prev);
        fresh = cands.filter(function(sk){ return !used[sk.id]; });
        if (fresh.length) break;
      }
      if (!cands.length){ kind = "explore"; cands = eligible("explore", rid, prev); fresh = cands.filter(function(sk){ return !used[sk.id]; }); }
      var sk = rng.pick(fresh.length ? fresh : cands);
      used[sk.id] = (used[sk.id] || 0) + 1;
      slots.push({ skel:sk.id, slot:"r", kind:kind });
      prev = sk.id;
    }
    var supCands = ["campfire","merchant","hermit"].filter(function(id){ return !used[id]; });
    var sup = rng.pick(supCands.length ? supCands : ["campfire","merchant","hermit"]);
    used[sup] = (used[sup] || 0) + 1;
    slots.splice(Math.floor(rng.next() * (slots.length + 1)), 0, { skel:sup, slot:"sup", kind:kindOf(sup) });
    if (r === echoRegion) slots.splice(Math.floor(rng.next() * (slots.length + 1)), 0, { skel:"echo", slot:"echo", kind:"puzzle" });
    if (ACTS_ON){
      var actEntry = { skel:"act" + (r + 1), slot:"act", kind:"act" };
      if (r === 2) slots.push(actEntry);
      else if (r === 0) slots.splice(Math.floor(rng.next() * Math.min(4, slots.length + 1)), 0, actEntry);
      else slots.splice(Math.floor(rng.next() * (slots.length + 1)), 0, actEntry);
    }
    /* 同一件事不要緊貼著出現兩次 */
    for (var i = 1; i < slots.length; i++){
      if (slots[i].skel === slots[i - 1].skel && i + 1 < slots.length){
        var t = slots[i]; slots[i] = slots[i + 1]; slots[i + 1] = t;
      }
    }
    out = out.concat(slots);
  }
  return out.map(function(e){
    var sk = skelById(e.skel), affix = null, affixPool = AFFIX_POOLS[e.skel];
    if (affixPool && rng.next() < 0.6) affix = rng.pick(affixPool);
    var npc = null;
    if (sk.npc === "any") npc = liarNpc; else if (sk.npc) npc = sk.npc;
    return { skel:e.skel, affix:affix, npc:npc, slot:e.slot, kind:e.kind };
  });
};

/* ---------- 事件開場：連鎖事件替換隨機格；標出型態 ---------- */
(function(){
  var pe = presentEvent;
  presentEvent = function(){
    storyState();
    var entry = S.schedule[S.schedIdx];
    if (S.mode !== "tavern" && entry && entry.slot === "r" && S.chains.length){
      for (var i = 0; i < S.chains.length; i++){
        if (S.turnsUsed >= S.chains[i].at){
          var c = S.chains.splice(i, 1)[0];
          S._chainFoe = c.foe || null;
          S.schedule[S.schedIdx] = { skel:c.skel, affix:null, npc:null, slot:"chain", kind:kindOf(c.skel) };
          S.log.push({ turn:S.turnsUsed + 1, type:"chain", skel:c.skel, from:c.from || null });
          break;
        }
      }
    }
    var cur = S.schedule[S.schedIdx];
    pe.apply(this, arguments);
    if (S.mode === "tavern" || !cur) return;
    /* 受傷時遊戲會把補給事件提前；以實際端上來的事件為準 */
    var sid = S.current && S.current.skel ? S.current.skel.id : cur.skel;
    var kind = sid === cur.skel ? (cur.kind || kindOf(sid)) : kindOf(sid);
    if (!(sid === cur.skel && cur.slot === "sup") && !SUPPLY_SKELS[sid] && kind && KIND_NAME[kind]){
      for (var j = S.story.length - 1; j >= 0; j--){
        if (S.story[j].k === "h"){
          S.story[j].t = String(S.story[j].t).replace(/^(第 \d+ 回合 · )/, "$1" + KIND_NAME[kind] + " · ");
          break;
        }
      }
    }
    /* 名聲只有人聽得懂；每片土地最多提一次 */
    if (kind === "fight" && S.notoriety >= 3 && HUMAN_FOE[sid] && S._notorietyRegion !== S.regionIdx){
      S._notorietyRegion = S.regionIdx;
      pushStory("n", sid === "chain_revenge" ? "他們盯著你腰間的錢袋，你的名字在他們嘴裡已經不是第一次出現。"
                                             : "領頭的那個先打量了你一眼。你的名字在霧裡傳得比你走得快——有人怕你，也有人想試試你。");
    }
    renderAll(); saveGame();
  };
  var ed = eventDc;
  eventDc = function(opt){
    var dc = ed(opt);
    storyState();
    if (opt && opt.fear && S.notoriety >= 3 && dc > 0) dc = Math.max(8, dc - 2);
    return dc;
  };
  var af = actorForState;
  actorForState = function(){
    var a = af.apply(this, arguments);
    if (S && S.phase === "event" && S.current && S.current.skel && STORY_IDS[S.current.skel.id] && S.current.skel.actorLabel)
      a.label = S.current.skel.actorLabel;
    return a;
  };
})();

/* ---------- 每次結算後：夥伴反應、遭遇戰、連鎖、手記 ---------- */
function optionIndexOf(sk, entry){
  if (!sk || !sk.options) return null;
  for (var i = 0; i < sk.options.length; i++) if (sk.options[i].t === entry.action) return i;
  var text = entry.input || "", routes = TEXT_ROUTES[sk.id] || [];
  for (var k = 0; k < routes.length; k++){
    var m = routes[k][0].exec(text);
    if (m && !IntentParser._negated(text, m.index)) return routes[k][1];
  }
  var map = INTENT_OPTION_MAP[sk.id] || {};
  if (entry.intent && map[entry.intent] != null) return map[entry.intent];
  return null;
}
function partyNames(){ return (S.party || []).map(function(p){ return COMPANIONS[p.id].name; }); }
function partyReact(tags, evName){
  if (!tags.length || !S.party.length) return;
  var said = false, leaving = [];
  S.party.forEach(function(p){
    var C = COMPANIONS[p.id], delta = 0, liked = null, hated = null;
    tags.forEach(function(t){
      if (C.like.indexOf(t) >= 0){ delta += 1; liked = t; }
      if (C.hate.indexOf(t) >= 0){ delta -= (t === "plunder" ? 2 : 1); hated = t; }
    });
    if (!delta) return;
    var tag = hated || liked;
    p.mood += delta;
    p.mem.push("在" + evName + "，你" + TAG_WORD[tag]);
    if (p.mem.length > 6) p.mem.shift();
    if (p.mood <= -2){ leaving.push(p); return; }
    if (!said){ said = true; pushStory("npc", delta > 0 ? C.lines.like : C.lines.hate, { who:C.name + " · " + C.title }); }
  });
  leaving.forEach(function(p){
    var C = COMPANIONS[p.id];
    var memLine = p.mem[p.mem.length - 1] || "你做的事";
    pushStory("npc", C.lines.leave.replace("{mem}", memLine), { who:C.name + " · " + C.title });
    if (p.id === "thief") S.gold = Math.max(0, S.gold - 6);
    S.party.splice(S.party.indexOf(p), 1);
    S.partyLeft.push(p.id);
    S.log.push({ turn:S.turnsUsed, type:"companion-leave", companion:p.id, name:C.name, why:memLine });
  });
}
function joinParty(id, evName){
  var C = COMPANIONS[id];
  if (S.party.some(function(p){ return p.id === id; })) return;
  if (S.party.length >= 2){
    pushStory("n", C.name + "看了看你身邊的人，搖搖頭：「你的隊伍已經夠擠了。霧裡見。」");
    return;
  }
  S.party.push({ id:id, mood:1, mem:["在" + evName + "遇見你"], joined:S.turnsUsed });
  S.feats.joined++;
  pushStory("res", C.name + "成了你的同行者。（" + C.title + " · " + ATTR_NAME[C.attr] + "判定 +2" + (C.fight ? "，遭遇戰另 +" + C.fight : "") + "）",
    { deltas:[{ t:"同行：" + C.name, up:true }] });
  S.log.push({ turn:S.turnsUsed, type:"companion-join", companion:id, name:C.name, event:evName });
}
function queueChain(skel, foe, from, delay){
  if (S.chains.some(function(c){ return c.skel === skel; })) return;
  S.chains.push({ skel:skel, foe:foe, from:from, at:S.turnsUsed + delay });
}
function storyAfterCheck(special, outcome){
  storyState();
  if (S.mode === "tavern") return;
  var e = S.log[S.log.length - 1];
  if (!e || e.type !== "check" || e._story) return;
  e._story = true;
  var ok = outcome === "success" || outcome === "crit";
  var tags = [];
  (e.echoesAdded || []).forEach(function(x){ if (TAG_WORD[x.type === "threat" ? "threat" : x.type]) tags.push(x.type); });
  var sk = e.skel ? skelById(e.skel) : null;
  var kind = e.skel ? kindOf(e.skel) : null;
  var evName = e.event || "路上";
  if (sk && kind === "fight"){
    var idx = optionIndexOf(sk, e);
    if (idx === null) idx = (e.intent === "attack") ? 0 : ((e.intent === "sneak" || e.intent === "flee" || e.intent === "move") ? 2 : 1);
    /* 各遭遇戰的選項順序不同：魔物襲擊是「迎擊／閃避反擊／觀察弱點」，觀察不算躲開 */
    var appr = (FIGHT_APPROACH[sk.id] || ["force","talk","evade"])[idx] || "talk";
    if (appr === "force"){
      if (ok){
        S.feats.force++; S.notoriety++; tags.push("force");
        if (S.hp > 0 && FOE_NAME[sk.id]) S._spoils = { skel:sk.id, ev:evName, foe:FOE_NAME[sk.id] };
        if (S.notoriety >= 4 && !S.feats.gangQueued){ S.feats.gangQueued = 1; queueChain("chain_gang", null, sk.id, 1); }
      }
    } else if (appr === "evade"){ S.feats.evade++; tags.push("evade"); }
    e.approach = appr;
  }
  if (sk && COMP_EVENT[sk.id] && ok){
    var ci = optionIndexOf(sk, e);
    if (ci !== 2) joinParty(COMP_EVENT[sk.id], sk.name);
  }
  if (sk && sk.id === "chain_gang" && ok){
    var gi = optionIndexOf(sk, e);
    if (gi === 0){ S.feats.gang = 1; S.notoriety++; joinParty("gang", sk.name); }
    else if (gi === 1){ S.feats.tribute++; S.notoriety++; tags.push("threat"); }
  }
  if (sk && sk.act){
    var ai = optionIndexOf(sk, e);
    S.acts[sk.act] = { ok:ok, idx:ai == null ? 0 : ai };
    S.log.push({ turn:S.turnsUsed, type:"act", act:sk.act, ok:ok, choice:ai });
  }
  partyReact(tags, evName);
}
function takeSpoils(spare){
  var sp = S._spoils; if (!sp) return;
  S._spoils = null;
  var human = !!HUMAN_FOE[sp.skel];
  if (spare){
    S.feats.spare++; S.bond += 1;
    pushStory("res", human ? "你收起武器，讓" + sp.foe + "自己爬起來走。對方回頭看了你一眼，那眼神你記住了。"
                           : (SPOIL_TEXT[sp.skel] || {}).spare || ("你沒有追。" + sp.foe + "拖著傷退進霧裡，回頭看了你一眼。"),
      { deltas:[{ t:"羈絆 +1", up:true }] });
    if (human) queueChain("chain_grateful", sp.foe, sp.skel, 3);
    partyReact(["spare"], sp.ev);
  } else {
    S.feats.plunder++; S.notoriety++; S.gold += 12;
    pushStory("res", human ? "你把" + sp.foe + "身上能拿的都拿了，連靴子裡藏的幾枚也沒放過。對方咬著牙，一句話也沒說。"
                           : (SPOIL_TEXT[sp.skel] || {}).plunder || ("你把" + sp.foe + "藏東西的窩翻了出來，能用的全收進背包。"),
      { deltas:[{ t:"金幣 +12", up:true }] });
    /* 尋仇只來一次：再贏一次，就沒有人敢再跟上來 */
    if (human && sp.skel !== "chain_revenge") queueChain("chain_revenge", sp.foe, sp.skel, 4);
    else if (sp.skel === "chain_revenge") pushStory("res", "這一次，霧裡再也沒有人敢跟上來。");
    if (S.notoriety >= 4 && !S.feats.gangQueued){ S.feats.gangQueued = 1; queueChain("chain_gang", null, sp.skel, 1); }
    partyReact(["plunder"], sp.ev);
  }
  S.log.push({ turn:S.turnsUsed, type:"spoils", choice:spare ? "spare" : "plunder", foe:sp.foe, skel:sp.skel, notoriety:S.notoriety });
  renderAll(); showContinue(); saveGame(); scrollDialogue();
}
(function(){
  var ar = afterResolution;
  afterResolution = function(special, outcome){
    try { storyAfterCheck(special, outcome); } catch (err){ if (window.console) console.error(err); }
    return ar.apply(this, arguments);
  };
  var sc = showContinue;
  showContinue = function(){
    storyState();
    if (S._spoils && S.phase === "event"){
      S.awaiting = true;
      var sp = S._spoils;
      renderChoices([
        { label:"饒過" + sp.foe, note:HUMAN_FOE[sp.skel] ? "放走的人，也許哪天會回來。" : ((SPOIL_TEXT[sp.skel] || {}).note || "讓牠帶著傷離開。"), fn:function(){ if (!S.busy) takeSpoils(true); } },
        { label:"搜刮戰利品", note:"金幣 +12。名聲會更響——怕你的人會更多，記恨你的人也是。", fn:function(){ if (!S.busy) takeSpoils(false); } }
      ]);
      return;
    }
    return sc.apply(this, arguments);
  };
})();

/* ---------- 判定加值：夥伴、手記線索 ---------- */
(function(){
  var bb = bonusBreakdown;
  bonusBreakdown = function(attr, guardian, ctx){
    var r = bb.apply(this, arguments);
    if (!S || S.mode === "tavern") return r;
    storyState();
    var fight = S.phase === "event" && S.current && S.current.skel && kindOf(S.current.skel.id) === "fight";
    S.party.forEach(function(p){
      var C = COMPANIONS[p.id], v = 0;
      if (C.attr === attr) v += 2;
      if (fight && C.fight) v += C.fight;
      if (v){ r.parts.push(["同行〈" + C.name + "〉", v]); r.total += v; }
    });
    if (guardian && S.acts[S.regionIdx + 1] && S.acts[S.regionIdx + 1].ok){
      r.parts.push(["手記的線索", 2]); r.total += 2;
    }
    return r;
  };
})();

/* ---------- 守護者：手記串接、試煉之問、以物換門 ---------- */
var ACT_GUARDIAN_KEYS = { 1:["手記","碎片不是鑰匙","欠條","被收走的記憶"], 2:["名單","界碑","守護者也曾是"], 3:["最後一頁","寫手記的人","把名字帶回"] };
var GUARDIAN_TRADE_GOLD = 40;
function actGuardianLine(){
  var i = S.regionIdx, a = S.acts[i + 1], g = regionNow().guardian;
  if (!a) return null;
  if (i === 0) return "「你懷裡那本手記，」" + g + "說，「寫的人也從這裡走過，問過我同一個問題。」";
  if (i === 1){
    if (a.idx === 0 && a.ok) return "「你在界碑上看見我的稱號了。」" + g + "的聲音低下來，「我也曾站在你現在的位置。」";
    if (a.idx === 2) return "「你刮掉了留給你的那一格。」" + g + "看著你的手，「刮得掉石頭上的字，刮不掉霧記得的事。」";
    return "「你讀過那塊界碑了。」" + g + "說，「上面每一個人，都曾站在你現在的位置。」";
  }
  if (a.idx === 0) return "「你答應了要把那個名字帶回去。」" + g + "的聲音第一次有了起伏，「那我就不攔你太久。」";
  if (a.idx === 1) return a.ok ? "「你知道我的名字了。」" + g + "沉默了很久，「很久沒有人這樣叫我。」"
                               : "「你差一點就讀出我的名字。」" + g + "說，「差的那一半，霧替我收著。」";
  return "「你燒掉了那一頁。」" + g + "點點頭，「很好。從這裡開始，只看你自己。」";
}
(function(){
  var pg = presentGuardian;
  presentGuardian = function(){
    storyState();
    var first = !S.guardianIntro;
    pg.apply(this, arguments);
    if (first && S.mode !== "tavern"){
      var line = actGuardianLine();
      if (line){
        /* 第三幕答應過的事，守護者只說一次：拿掉同一刻冒出的「你答應過的事」 */
        var a3 = S.acts[S.regionIdx + 1];
        if (S.regionIdx === 2 && a3 && a3.idx === 0){
          for (var k = S.story.length - 1; k >= 0 && k >= S.story.length - 4; k--){
            var it = S.story[k];
            if (it && it.k === "npc" && /^「你答應過的事/.test(it.t)){ S.story.splice(k, 1); break; }
          }
        }
        pushStory("npc", line, { who:regionNow().guardian }); renderAll(); saveGame();
      }
    }
  };
  var lj = LogicJudge.judge;
  LogicJudge.judge = function(text, skelId, regionId){
    var r = lj.apply(this, arguments);
    if (skelId !== "guardian" || r.pass || !S || !S.acts) return r;
    var a = S.acts[S.regionIdx + 1];
    if (!a) return r;
    var t = String(text || "");
    var hit = (ACT_GUARDIAN_KEYS[S.regionIdx + 1] || []).filter(function(k){ var at = t.indexOf(k); return at >= 0 && !IntentParser._negated(t, at); });
    var reason = /(因為|所以|因此|代表|說明|證明|也就是說|既然|可見|這表示|意味著|我會|我承諾|我決定|我選擇|我答應|我回答|應該)/.test(t);
    if (hit.length && reason && t.length >= 10) return { pass:true, reason:"act-evidence", hits:hit };
    return r;
  };
  var rg = renderGuardianChoices;
  renderGuardianChoices = function(){
    rg.apply(this, arguments);
    if (!S || S.mode === "tavern") return;
    storyState();
    var area = $("choices"); if (!area) return;
    var R = regionNow();
    function addBtn(html, dis, fn){
      var b = document.createElement("button");
      b.className = "choice-btn"; b.type = "button"; b.style.gridColumn = "1/-1";
      b.innerHTML = html; if (dis) b.disabled = true;
      b.addEventListener("click", function(){ if (!S.busy && !dis) fn(); });
      /* 放在「繞道撤退」之前：專屬試煉卡在上，換碎片的路在下 */
      var anchor = null;
      Array.prototype.forEach.call(area.querySelectorAll(".choice-btn"), function(x){ if (!anchor && /繞道撤退/.test(x.textContent)) anchor = x; });
      area.insertBefore(b, anchor);
      return b;
    }
    var ans = addBtn("<span>回答試煉之問（不擲骰）</span><span class=\"note\">用這片土地的殘響" + (S.acts[S.regionIdx + 1] ? "或手記裡讀到的事" : "") + "當證據，說出你的結論。</span>", false, function(){
      var inp = $("free-input"); if (inp){ inp.value = "我的回答是："; inp.focus(); }
    });
    var goldOk = S.gold >= GUARDIAN_TRADE_GOLD;
    addBtn("<span>以物換門：交出 " + GUARDIAN_TRADE_GOLD + " 枚金幣換這枚碎片（不擲骰）</span><span class=\"note\">" +
      (goldOk ? "守護者收下的東西，判語會記上一筆。" : "錢袋不夠（現有 " + S.gold + " 枚）。") + "</span>", !goldOk, function(){ tradeGuardian("gold"); });
    S.party.forEach(function(p){
      var C = COMPANIONS[p.id];
      addBtn("<span>讓" + C.name + "留下來替你守門，換這枚碎片</span><span class=\"note\">" + C.name + "會離開你的隊伍，留在" + R.name + "。</span>", false, function(){ tradeGuardian("companion", p.id); });
    });
  };
})();
function tradeGuardian(kind, compId){
  if (!S || S.busy || S.phase !== "guardian") return;
  storyState();
  var R = regionNow(), text, deltas = [];
  if (kind === "gold"){
    if (S.gold < GUARDIAN_TRADE_GOLD) return;
    S.gold -= GUARDIAN_TRADE_GOLD;
    text = "你把錢袋放在門檻上。" + R.guardian + "沒有數，只是把手覆上去：「你用你換得到的東西換。這也是一種答案。」碎片落進你掌心。";
    deltas.push({ t:"金幣 -" + GUARDIAN_TRADE_GOLD, up:false });
  } else {
    var p = null; S.party.forEach(function(x){ if (x.id === compId) p = x; });
    if (!p) return;
    var C = COMPANIONS[p.id];
    S.party.splice(S.party.indexOf(p), 1);
    S.partyLeft.push(p.id);
    text = C.name + "往前走了一步，站到" + R.guardian + "身邊：「我替你守在這裡。你走吧，別回頭。」霧從腳邊漫上來，像一件灰袍。碎片落進你掌心，" + C.name + "沒有再看你。";
    deltas.push({ t:C.name + "留下守門", up:false });
    S.log.push({ turn:S.turnsUsed, type:"companion-leave", companion:p.id, name:C.name, why:"留下替你守門" });
  }
  S.feats.trades++;
  S.shards++;
  S.guardianFails = 0;
  codexUnlock("guardians", R.id);
  deltas.push({ t:"歸還碎片 +1（" + S.shards + "/3）", up:true });
  pushStory("res", text, { deltas:deltas });
  S.log.push({ turn:S.turnsUsed, type:"guardian-trade", how:kind, companion:compId || null, region:R.id, regionName:R.name, guardian:R.guardian, shards:S.shards });
  S._travelFrom = { regionId:R.id, guardian:R.guardian, kind:"shard" };
  S._lastScene = { kind:"guardian", skelId:"guardian", npcId:null, regionId:R.id, outcome:"success", turn:S.turnsUsed };
  S.awaiting = true;
  if (S.regionIdx >= 2) S.pendingNext = S.shards >= 3 ? "gate" : "time-end";
  else S.pendingNext = "interlude";
  renderAll(); showContinue(); saveGame(); scrollDialogue();
}

/* ---------- 判語 ---------- */
(function(){
  var cs = computeScore;
  computeScore = function(type){
    var r = cs.apply(this, arguments);
    if (!S || S.mode === "tavern") return r;
    storyState();
    if (S.feats.trades) r.parts.push(["以物換門", -(S.feats.trades * 60)]);
    if (S.party.length) r.parts.push(["同行的夥伴", S.party.length * 30]);
    r.total = r.parts.reduce(function(a, x){ return a + x[1]; }, 0);
    r.grade = r.total >= 1600 ? "S" : (r.total >= 1350 ? "A" : (r.total >= 1000 ? "B" : "C"));
    return r;
  };
})();

/* ---------- 結局身分：規則層算原型與事實，說書人只改寫 ---------- */
var END_IDENTITIES = [
  { id:"bandit", title:"霧中盜賊王",
    test:function(f){ return (f.plunder >= 2 || f.gang || f.tribute) ? f.plunder * 3 + f.force + (f.gang ? 4 : 0) + f.tribute * 3 : 0; },
    text:"{name}沒有再找回家的路。{last}的商道上多了一面灰色的旗，過路的人得先交買路錢，再報上{name}的名字。{crew}說，這一切是從{firstFight}開始的。",
    ghost:"那個殘影肩上還披著搶來的斗篷。{crew}經過時會停下來朝它點個頭——他們說，那是霧中盜賊王。" },
  { id:"blade", title:"無鞘的劍客",
    test:function(f){ return (f.force >= 3 && f.plunder === 0) ? f.force * 2 + f.spare * 2 : 0; },
    text:"{name}留在了大陸，劍卻一直沒有入鞘。{route}的人都聽過一個說法：霧裡有個旅人，打贏了就收手，從不搜刮倒下的人。",
    ghost:"那個殘影手裡還握著一把沒有鞘的劍，卻從不對倒下的人揮出去。" },
  { id:"liar", title:"千面說客",
    test:function(f){ return f.lies >= 2 ? f.lies * 3 : 0; },
    text:"{name}在大陸上換過很多名字。每一個認識{name}的人，記得的都是不同的故事——連霧也分不清哪一句是真的。",
    ghost:"那個殘影每次開口說的身世都不一樣，沒有人知道哪一個是真的。" },
  { id:"healer", title:"霧中醫者",
    test:function(f){ return f.helps >= 2 ? f.helps * 3 : 0; },
    text:"{name}背著藥草和繃帶走在{route}之間。誰在霧裡受了傷，就會有人說：去找那個不肯回家的旅人。",
    ghost:"那個殘影會蹲在受傷的旅人身邊，什麼也碰不到，卻總想替人把傷口按住。" },
  { id:"band", title:"霧裡的旅團長",
    test:function(f){ return f.party >= 2 ? f.party * 3 + f.joined : 0; },
    text:"{name}沒有回家，也不是一個人留下來。{party}還跟在身邊，霧裡從此多了一支走不完路的旅團，在每個岔口等下一個迷路的人。",
    ghost:"{party}後來常回到那個岔口，對著霧說話。霧裡有個殘影，每次都會停下來聽。" },
  { id:"keeper", title:"新的守門人",
    test:function(f){ return (f.stay || f.pacts) ? f.pacts * 4 + (f.stay ? 6 : 0) + (f.promisedName ? 2 : 0) : 0; },
    text:"{name}沒有走進歸還之門，卻記得每一道門檻的重量。後來，{last}多了一位守門人，下一個被喚來的旅人會在那裡遇見{name}。",
    ghost:"那個殘影最後走回了門檻前，坐下來，替後來的人守著。" },
  { id:"shade", title:"無名的殘影",
    test:function(){ return 1; },
    text:"{name}的腳步越來越輕，最後只剩一個在路邊等人問路的影子。下一位旅人經過時，會聽見{name}說過的話。",
    ghost:"" }
];
/* 沒回家的三種收尾：鐘聲（還活著，留在大陸）、倒下（成了殘影，留下傳說）、留下（自己選的） */
var IDENTITY_OPEN = {
  "lost-time":"遠處的鐘聲響起，你還差最後一段路。霧合攏，回家的路在腳下消失——你卻沒有跟著消失。",
  "stay":"你在門前停下，轉身走回霧裡。"
};
function storyFeats(type){
  storyState();
  var f = {
    force:S.feats.force, plunder:S.feats.plunder, spare:S.feats.spare, tribute:S.feats.tribute, gang:S.feats.gang,
    joined:S.feats.joined, left:S.partyLeft.length, party:S.party.length, pacts:S.bloodPacts || 0, trades:S.feats.trades,
    lies:S.echoes.filter(function(e){ return e.type === "lie"; }).length,
    helps:S.echoes.filter(function(e){ return e.type === "help"; }).length,
    promises:S.echoes.filter(function(e){ return e.type === "promise"; }).length,
    stay:type === "stay", promisedName:!!(S.acts[3] && S.acts[3].idx === 0)
  };
  var firstFight = null;
  S.log.forEach(function(e){ if (!firstFight && e.type === "check" && e.approach === "force" && (e.outcome === "success" || e.outcome === "crit")) firstFight = e.event; });
  f.firstFight = firstFight;
  return f;
}
/* 留下守門的同行者和吵翻離開的，分開算 */
function gateKeeperIds(){
  return (S.log || []).filter(function(e){ return e.type === "companion-leave" && e.why === "留下替你守門"; }).map(function(e){ return e.companion; });
}
function leftIds(){ var g = gateKeeperIds(); return (S.partyLeft || []).filter(function(id){ return g.indexOf(id) < 0; }); }
function compNames(ids){ return ids.map(function(id){ return COMPANIONS[id].name; }).join("、"); }
function keeperEndLine(type){
  var g = gateKeeperIds(); if (!g.length) return "";
  var n = compNames(g);
  if (type.indexOf("return") === 0) return "\n" + n + "留在了霧裡的門前。你寫故事時，把" + (g.length > 1 ? "他們" : "這個") + "名字寫在了最前面。";
  if (type === "stay") return "\n" + n + "也站在別的門前。霧裡的守門人，從此不只一個。";
  return "\n" + n + "還站在霧裡的門前，不知道你沒能走到最後。";
}
function identityFacts(f){
  var facts = [];
  if (f.force) facts.push("正面打贏過" + cnNum(f.force) + "場仗");
  if (f.plunder) facts.push("搜刮過" + cnNum(f.plunder) + "次倒下的對手");
  if (f.spare) facts.push("饒過" + cnNum(f.spare) + "次對手");
  if (f.gang) facts.push("霧狼幫跟了你");
  if (f.tribute) facts.push("收過霧狼幫的買路錢");
  if (f.lies) facts.push("說過" + cnNum(f.lies) + "次謊");
  if (f.helps) facts.push("幫過" + cnNum(f.helps) + "次別人");
  if (f.promises) facts.push("許過" + cnNum(f.promises) + "個承諾");
  if (S.party.length) facts.push("身邊還跟著" + partyNames().join("和"));
  if (leftIds().length) facts.push(compNames(leftIds()) + "中途離開了你");
  if (gateKeeperIds().length) facts.push(compNames(gateKeeperIds()) + "留在守護者身邊，替你守門");
  if (f.pacts) facts.push("以血換過門");
  if (f.trades) facts.push("用身上的東西換過碎片");
  if (S.acts[3]) facts.push(["答應過把寫手記的人的名字帶回家","讀出了寫手記的人的真名","燒掉了手記的最後一頁"][S.acts[3].idx] || "讀完了手記");
  return facts;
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
(function(){
  var er = endRun;
  endRun = function(type){
    if (!S || S.mode === "tavern") return er.apply(this, arguments);
    storyState();
    var idn = computeIdentity(type);
    var homeward = type.indexOf("return") === 0;
    S.identityEnd = idn;
    er.apply(this, arguments);
    S.log.push({ turn:S.turnsUsed, type:"identity", identity:idn.id, title:idn.title, facts:idn.facts });
    var storyEl = $("end-story"), tail = "";
    if (!homeward){
      var E = ENDINGS[type] || { title:"", text:"" };
      var base = E.text.replace("{route}", S.regions.map(regionName).join("、"));
      tail = storyEl.textContent.indexOf(base) === 0 ? storyEl.textContent.slice(base.length) : "";
      var body;
      if (type === "lost-hp"){
        /* 倒下的人成了殘影；這一趟的作為變成殘影身上的樣子 */
        $("end-title").textContent = idn.id === "shade" ? E.title : "結局 · 迷失 · " + idn.title + "的殘影";
        body = base + (idn.ghost ? "\n" + idn.ghost : "");
      } else if (type === "stay" && idn.id === "keeper"){
        $("end-title").textContent = "隱藏結局 · " + idn.title;
        body = base;
      } else {
        $("end-title").textContent = (type === "stay" ? "隱藏結局 · " : "結局 · ") + idn.title;
        body = (IDENTITY_OPEN[type] || "") + "\n" + idn.text;
      }
      body += keeperEndLine(type);
      storyEl.textContent = body + tail;
      var codex = loadCodex();
      codex.identities = codex.identities || {};
      codex.identities[idn.id] = true;
      saveCodex(codex);
      try {
        var prev = JSON.parse(localStorage.getItem(PREV_KEY) || "null");
        if (prev){ prev.ending = $("end-title").textContent.replace(/^(隱藏)?結局 · /, ""); localStorage.setItem(PREV_KEY, JSON.stringify(prev)); }
      } catch (e){}
      if (Teller.on && typeof Teller._post === "function"){
        var ctx = Teller.ctx();
        ctx.phase = "ended";
        ctx.other_guardians = REGIONS.filter(function(r){ return S.regions.indexOf(r.id) < 0; }).map(function(r){ return r.guardian; });
        ctx.mentioned_npcs = Object.keys(NPCS).filter(function(id){ return S.metNpc[id]; }).map(function(id){ return NPCS[id].name; });
        var payload = { ctx:ctx, input:"", mode:"ending", identity:idn.title, ending:type, facts:idn.facts,
          template:body, outcome:"結局", gained:[], lost:[], changes:[] };
        Teller._post("narrate", payload, 20000).then(function(j){
          if (!j || !j.text || S.phase !== "ended" || S.identityEnd !== idn) return;
          storyEl.textContent = j.text + tail;
          S.log.push({ turn:S.turnsUsed, type:"teller-ending", text:j.text });
        }).catch(function(){});
      }
    } else if (S.acts[3]){
      var homeLine = ["\n你回家後寫下的第一個名字，是寫手記的那個人的名字。",
                      "\n你一直記得那個名字，連同它被霧收走之前的寫法。",
                      "\n那一頁的灰，有時會在你的夢裡飄一下。"][S.acts[3].idx];
      if (homeLine) storyEl.textContent += homeLine;
    }
    if (homeward) storyEl.textContent += keeperEndLine(type);
    var sum = $("end-summary");
    if (sum){
      var rows = (homeward && idn.id === "shade") ? [] : [[homeward ? "霧裡的人記得你是" : "這一輪的你", idn.title]];
      if (S.party.length || S.partyLeft.length){
        var gk = gateKeeperIds(), lf = leftIds(), parts = [];
        if (S.party.length) parts.push(partyNames().join("、") + "走到了最後");
        if (gk.length) parts.push("留下守門：" + compNames(gk));
        if (lf.length) parts.push("中途離開：" + compNames(lf));
        rows.push(["同行", parts.join(" · ")]);
      }
      if (S.feats.force || S.feats.plunder || S.feats.spare)
        rows.push(["遭遇戰", "打贏 " + S.feats.force + " · 饒過 " + S.feats.spare + " · 搜刮 " + S.feats.plunder + " · 名聲 " + S.notoriety]);
      sum.insertAdjacentHTML("afterbegin", rows.map(function(r){ return '<div class="row"><span class="k">' + esc(r[0]) + '</span><span>' + esc(r[1]) + "</span></div>"; }).join(""));
    }
  };
})();

/* ---------- 圖鑑：成為過的人（未解鎖不露名） ---------- */
(function(){
  var ch = codexHtml;
  codexHtml = function(){
    var h = ch.apply(this, arguments);
    var c = loadCodex(), got = c.identities || {};
    var n = END_IDENTITIES.filter(function(I){ return got[I.id]; }).length;
    h += '<div class="codex-cat">成為過的人<span class="prog">' + n + " / " + END_IDENTITIES.length + '</span></div><div class="codex-grid">' +
      END_IDENTITIES.map(function(I){ return codexCard(!!got[I.id], artImg(ART.endLost), I.title, "沒有回家的那一趟"); }).join("") + "</div>";
    return h;
  };
})();

/* ---------- 狀態列：同行與名聲 ---------- */
(function(){
  var rs = renderStatus;
  renderStatus = function(){
    rs.apply(this, arguments);
    if (!S || S.mode === "tavern") return;
    storyState();
    var tag = document.querySelector("#statusbar .regiontag");
    if (!tag) return;
    var bits = [];
    if (S.party.length) bits.push('<span class="partytag">同行 <b>' + esc(partyNames().join("、")) + "</b></span>");
    if (S.notoriety >= 2) bits.push('<span class="partytag">名聲 <b>' + S.notoriety + "</b></span>");
    if (bits.length) tag.insertAdjacentHTML("afterend", bits.join(""));
  };
  var tc = Teller.ctx;
  Teller.ctx = function(){
    var c = tc.apply(this, arguments);
    if (S && S.party && S.party.length)
      c.companions = S.party.map(function(p){ return COMPANIONS[p.id].name + "（" + COMPANIONS[p.id].title + "）"; });
    return c;
  };
})();

/* ---------- 書中規矩：補上這次改版的白話說明 ---------- */
HELP_HTML = HELP_HTML.replace("<h3>成長</h3>",
  "<h3>路上會遇到什麼</h3><p>每個區域有一處補給（營火、商人或隱士）和一頁無名者的手記，其餘回合從六種事件裡完全隨機抽：遭遇戰、同行、交易、謎題、抉擇、探索。運氣不好可能接連遇到好幾場戰鬥。同一個命運刻印會走出同一條路。手記一共三頁，分散在三個區域，讀到的內容會讓守護者對你說不同的話，也能當成回答試煉之問的證據。</p>" +
  "<h3>遭遇戰與名聲</h3><p>遭遇戰可以正面打、交涉或閃開。正面打贏後可以選擇饒過對手或搜刮戰利品：放走的人可能回來報答，被搜刮的人可能找上門。打贏和搜刮會讓名聲變響；名聲夠響時，交涉類的判定會容易一點，也可能有人想來投靠你。</p>" +
  "<h3>同行的夥伴</h3><p>有些事件能讓人加入隊伍，最多同時兩位。夥伴會讓對應屬性的判定 +2，有些人在遭遇戰另有加值。每位夥伴有自己喜歡和看不慣的做法，他們會記得你在哪裡做了什麼；看不慣的事做多了，他們會離開，離開前會說出是哪件事。</p>" +
  "<h3>取得碎片的方法</h3><p>除了擲骰挑戰和回答試煉之問，也可以交出 40 枚金幣換碎片，或讓一位夥伴留下替你守門。用東西換的碎片，判語會扣分；第三次失手後還可以以血換門。</p>" +
  "<h3>沒有回家的結局</h3><p>沒有走進歸還之門時，你這一趟的作為會決定你在這片大陸成為什麼樣的人：常動刀、常搜刮、常說謊、常幫人、帶著夥伴，或留下守門，結局都不一樣。成為過的人會記進圖鑑。</p>" +
  "<h3>成長</h3>");

/* ---------- 連貫性修正 ---------- */
/* 人的事件不用「它的動作帶著傷」「喉嚨裡滾著低吼」這種寫獸的詞綴 */
AFFIXES.push({ id:"hurtP", name:"受傷的", dcMod:-1, failHp:0, goldBonus:0, note:"傷口還沒包紮好，說話時一直在忍痛。" });
AFFIXES.push({ id:"hungryP", name:"饑餓的", dcMod:0, failHp:-2, goldBonus:0, note:"嘴唇餓得乾裂，眼睛一直往你的背包飄。" });
AFFIX_POOLS.traveler = ["hurtP","hungryP","fake","night"];
AFFIX_POOLS.pilgrims = ["hungryP","hurtP","night"];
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

/* 同一片土地上剛發生的事，不說「我在這裡就聽說了」 */
(function(){
  var er = echoReference;
  echoReference = function(){
    var r = er.apply(this, arguments);
    if (!r || !S || !S.echoes || !S.echoes.length) return r;
    var reg = S.echoes[S.echoes.length - 1].region, here = regionNow();
    if (!reg || !here || reg !== here.name) return r;
    return r.replace("我在" + reg + "就聽說了", "剛才我就聽見了")
            .replace("你在" + reg + "說的那句謊", "你剛才說的那句謊")
            .replace(reg + "那邊的人，都聽說了", "這附近的人，都聽見了")
            .replace("聽說你在" + reg + "幫過人", "我看見你剛才幫了人")
            .replace("你在" + reg + "說過的話，我聽說了", "你剛才說的話，我聽見了");
  };
})();
