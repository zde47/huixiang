/* 純資料：結局與身分判語模板。禁止 DOM。 */

var RETURN_CODA = "\n\n腳下的霧忽然收攏，一聲比一聲近的鐘響把你往上拉。再睜眼時，你躺在主神大廳冰冷的石階上，" +
  "衣角還沾著方才那條路的塵土。主神之聲淡淡落下：「再來。」";


/* ---------- 結局 ---------- */
var ENDINGS = {
  "return-calm":{ title:"結局 · 平靜回家", text:"你踏入歸還之門，醒來趴在書桌上，臉頰壓著課本。\n只有筆記本最後一頁，多了一行不是你寫的字：『謝謝你來過。』" },
  "return-memory":{ title:"結局 · 帶著記憶回家", text:"這一次，門沒有收走你的記憶。\n你記得{route}的風與霧，和每一個伸過手的人——並把這一切寫成了故事。回響大陸還在那裡，你隨時能再回去。" },
  "stay":{ title:"隱藏結局 · 留下", text:"你在門前停下，轉身走回霧裡。\n諾瓦把灰袍的另一半披到你肩上：「上一輪我沒敢做的事，你做了。」從今天起，大陸多了一位守護者。" },
  "lost-hp":{ title:"結局 · 迷失（成為殘影）", text:"你的視野被霧吞沒，腳步聲越來越輕。\n下一位旅人會在路邊看見一個疲憊的人影，知道很多事，卻說不太清楚——那是你。" },
  "lost-time":{ title:"結局 · 迷失（鐘聲響起）", text:"遠處的鐘聲響起，你還差最後一段路。\n霧合攏，路在腳下消失。下一位旅人經過時，路邊會多一個等人問路的殘影。" }
};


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
