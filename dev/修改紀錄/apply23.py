# apply23：說謊者、陣營、殘影改成多段連鎖事件（帶前果、NPC 記憶），並讓說出破綻的推理免擲骰
import sys
def rep(s, a, b, n=1):
    c = s.count(a)
    assert c == n, (a[:60], c)
    return s.replace(a, b)
NEW_SKELS = r'''{ id:"chain_liar2", kind:"choice", chain:1, name:"又是那張熟面孔", a:"traveler", al:"又是那張熟面孔", key:1,
  d:"霧裡又冒出那張熟面孔——{foe}{npcName}。這次對方先舉起雙手：「上回的事，算我的。」說著攤開一張手繪地圖，說是向一位老嚮導買來的，畫得很仔細。可地圖把溪畫在山的東邊，而你剛從東邊過來，一路上連一滴水都沒踩到。",
  o:[["指出地圖畫錯的地方","感",12,{ att:1, gold:8, text:"你朝東邊一指：「那邊沒有溪。」對方臉一紅，承認地圖是自己照著記憶畫的，乾脆把賣地圖剩下的幾枚金幣塞給你，換你別說出去。" },
                    { hp:-5, text:"你看了半天沒看出問題，照著地圖往東走，一腳踩空滑下坡，才發現上面根本沒有溪。" }],
     ["照著地圖走一段看看","敏",12,{ sup:1, text:"你只照地圖走了一小段就察覺不對，折回來時順手撿了別人掉在路邊的一包乾糧。" },
                    { hp:-6, text:"地圖把你帶進一片碎石坡，你摔了兩次才爬回原路。" }],
     ["請對方帶你去見那位老嚮導","魅",12,{ bond:1, text:"對方支支吾吾，最後只好說實話：「沒有什麼老嚮導……我欠了人錢，只想多賣幾張圖。」你記下了這句話。" },
                    { att:-1, text:"對方說老嚮導出遠門了，說完就溜進霧裡。" }]],
  gs:{ text:"那張地圖被你折起來收好，也許還有用。" }, gf:{ text:"對方把地圖收回懷裡，訕訕地走了。" },
  h:"說謊的人回來了，帶著一張畫得很仔細的地圖。看出哪裡說不通，就直接說出來——推理說得通，不必擲骰。",
  g:[["識 破","指出地圖畫錯的地方"],["試 走","照著地圖走一段看看"],["追 問","請對方帶你去見那位老嚮導"]],
  m:{ search:0, think:0, move:1, sneak:1, talk:2, promise:2, help:2, trade:2, lie:2, threaten:0, attack:0, pray:2, heal:2, flee:1 },
  r:[[/畫錯|東邊|沒有溪|破綻|識破/,0],[/照著|走一段|試試/,1],[/老嚮導|帶我去|見見/,2]],
  lk:{ strong:["東邊沒有溪","沒有溪","沒踩到水","從東邊過來","地圖畫錯","溪畫錯"], weak:["地圖","東邊","溪"] },
  x:"那張地圖在對方懷裡露出一角，畫得再仔細，也還是錯的。" },
{ id:"chain_liar3", kind:"choice", chain:1, name:"討債的人", a:"traveler", al:"討債的人", key:1,
  d:"{npcName}被兩個討債的人堵在{place}的路邊，看見你就喊：「這位能替我作證！」{foe}討債的人轉過頭，亮出一張借據：三十枚金幣，畫押清清楚楚。可借據上寫的還錢日子，是明天。",
  o:[["替對方作證","魅",13,{ att:1, bond:1, text:"你站到{npcName}身邊說了幾句。討債的人看看你，又看看借據，罵罵咧咧地走了。{npcName}這回沒有說謊：「守護者最怕的不是刀，是有人記得它以前的名字。」" },
                    { hp:-6, text:"討債的人不買帳，推搡間你也挨了一下。{npcName}趁亂跑了，連聲謝都沒留。" }],
     ["要他們先把借據給你看清楚","智",12,{ gold:10, text:"你把借據翻過來看，背面的墨跡還沒乾。討債的人臉色一變，丟下幾枚金幣當封口費就走了。{npcName}朝你深深鞠了一躬。" },
                    { text:"借據被一把抽了回去：「看什麼看？」你什麼也沒看清。" }],
     ["不關你的事，繞過去",null,0,{ text:"你從旁邊繞了過去。身後傳來{npcName}的叫聲，很快被霧蓋住了。" },
                    { text:"你從旁邊繞了過去。" }]],
  gs:{ text:"討債的人走遠了。" }, gf:{ text:"這筆債的事，霧會記得。" },
  h:"說謊的人被討債的人堵住了。借據上的日子不太對——說出哪裡不對，推理說得通就不必擲骰。",
  g:[["作 證","替對方作證，讓討債的人先走"],["查 看","要他們先把借據給我看清楚"],["繞 開","不關我的事，從旁邊繞過去"]],
  m:{ talk:0, promise:0, help:0, think:1, search:1, trade:1, threaten:0, attack:0, lie:0, pray:0, heal:0, flee:2, move:2, sneak:2 },
  r:[[/作證|擔保|幫他說/,0],[/借據|看清楚|查看|日子/,1],[/繞|不管|離開/,2]],
  lk:{ strong:["還沒到期","日子是明天","明天才到期","借據是假的","日期不對","墨跡還沒乾"], weak:["借據","明天","日子"] },
  x:"討債的人留下的腳印，往霧的另一頭去了。" },
{ id:"chain_faction2", kind:"puzzle", chain:1, name:"一模一樣的信", a:"traveler", al:"兩邊的使者", key:1,
  d:"{foe}兩邊營地各派了一個人在{place}等你，手裡各拿著一封信。東營那封署名西營首領，西營那封署名東營首領，罵的話都很難聽——可兩封信的筆跡一模一樣，連寫錯的那個字都錯在同一個地方。",
  o:[["把兩封信並排攤開給他們看","智",12,{ bond:1, att:1, text:"你把兩封信並排攤開。兩個使者看了很久，同時抬起頭：寫信的是同一個人。他們決定一起去找那個送信的。" },
                    { hp:-5, text:"你還沒說完，兩個使者就吵了起來，你被夾在中間挨了一肘。" }],
     ["悄悄跟著送信的路線往回找","敏",12,{ flag:"insight", text:"送信的人每次都繞過同一棵枯樹。你在樹洞裡找到一疊沒寄出的信，筆跡和那兩封一樣。" },
                    { text:"路線在霧裡斷了，你只找到半個鞋印。" }],
     ["要兩個使者當面對質","魅",13,{ bond:1, text:"兩個使者當面對質，越說越不對勁，最後一起罵起了那個送信的人。" },
                    { hp:-6, att:-1, text:"對質變成了對罵，又差點動手。" }]],
  gs:{ text:"兩封信你都收好了。" }, gf:{ text:"兩個使者各自回營，信還留在你手裡。" },
  h:"兩封互罵的信，筆跡卻一樣。看出是誰在搞鬼，就直接說——推理說得通，不必擲骰。",
  g:[["比 對","把兩封信並排攤開給他們看"],["追 查","悄悄跟著送信的路線往回找"],["對 質","要兩個使者當面對質"]],
  m:{ think:0, search:0, sneak:1, move:1, talk:2, promise:2, help:2, threaten:2, attack:2, lie:2, pray:2, heal:2, trade:2, flee:1 },
  r:[[/並排|比對|筆跡|攤開/,0],[/跟著|追查|路線|往回找/,1],[/對質|當面/,2]],
  lk:{ strong:["筆跡一模一樣","同一個人寫的","同一個人","錯在同一個地方","寫錯的字一樣"], weak:["筆跡","信","署名"] },
  x:"兩封信疊在一起，連墨水的顏色都一樣。" },
{ id:"chain_faction3", kind:"fight", chain:1, name:"送信的人", a:"traveler", al:"送信的人", danger:1,
  d:"{foe}送信的人就在{place}的廢棚裡，桌上攤著兩疊信紙和一袋還沒分完的金幣。看見你，他把手伸向腰後：「兩邊打起來，這條路的買路錢就是我的。你來得不是時候。」",
  o:[["把他制住，交給兩邊營地","力",13,{ gold:12, bond:1, text:"你把他按在桌上，信紙撒了一地。兩邊營地的人趕到時，第一次站在同一邊。凱恩看了你一眼：「這一次，你的劍指對了人。」" },
                    { hp:-10, text:"他比看起來能打。你們撞翻了桌子，他趁亂從後窗跑了。" }],
     ["把那袋金幣分給兩邊營地","魅",12,{ bond:2, text:"你把金幣倒在桌上，一分為二。送信的人看著錢被分走，臉色比挨揍還難看。兩邊營地都記住了你的名字。" },
                    { gold:-5, text:"你還沒分完，他就搶回錢袋跑了，還順走你幾枚金幣。" }],
     ["逼他寫一封認罪的信","智",12,{ flag:"insight", text:"他抖著手寫完，你拿去和那兩封比——同一個筆跡。他還說出一件事：守護者的試煉之問，從來不只一個答案。" },
                    { hp:-6, text:"他寫到一半把筆一摔，撲了上來。" }]],
  gs:{ text:"廢棚安靜下來。" }, gf:{ hp:-6, text:"送信的人消失在霧裡。" },
  h:"挑撥兩邊的人找到了。制住他、把錢分給兩邊，或逼他寫下認罪的信。",
  g:[["制 伏","把他制住，交給兩邊營地"],["分 錢","把那袋金幣分給兩邊營地"],["逼 供","逼他寫一封認罪的信"]],
  m:{ attack:0, threaten:0, help:1, trade:1, promise:1, talk:2, think:2, lie:2, pray:1, heal:1, search:2, sneak:0, flee:0, move:0 },
  r:[[/制住|按住|抓|打/,0],[/金幣|分給|分錢/,1],[/認罪|寫信|逼他寫/,2]],
  lk:{ strong:["同一個筆跡"], weak:["信紙"] },
  x:"散在地上的信紙，被霧一張張吸乾了墨。" },
{ id:"chain_echo2", kind:"puzzle", chain:1, name:"殘影的第二句話", a:"traveler", al:"諾瓦的殘影",
  d:"{foe}諾瓦的殘影又出現了，比上次更淡，站在一塊刻著記號的石頭旁。他看著你：「上次那句話，我說了一半。」石頭上的記號，和你掌心的一模一樣。",
  o:[["請他把那句話說完","魅",12,{ clue:"echo", bond:1, text:"諾瓦說：「門開的時候，我回頭了。不是怕，是想起還有人在等我的答案。」他把手按在石頭上：「答案就是你一路上說過的話。」" },
                    { text:"諾瓦張了張嘴，聲音被霧吞掉。你只讀到他的唇形：「回頭。」" }],
     ["把手按在那個記號上","感",12,{ flag:"insight", text:"記號在你掌下發燙。你看見一段不屬於你的記憶：一扇門，一個轉身，和門後沒寄出的信。" },
                    { hp:-4, text:"記號燙得你縮回手，掌心的印記跟著疼了很久。" }],
     ["告訴他你會怎麼選",null,0,{ bond:1, text:"你把自己的打算說給他聽。諾瓦沒有評論，只是點點頭，身影散成細塵前說：「記得你說過的話。」" },
                    { text:"你說完，殘影已經散了。" }]],
  gs:{ clue:"echo", text:"殘影留下的話，你都記住了。" }, gf:{ text:"殘影散了。" },
  h:"諾瓦的殘影回來說完上次沒說完的話。請他說完、觸碰記號，或告訴他你的選擇。",
  g:[["傾 聽","請他把那句話說完"],["觸 碰","把手按在那個記號上"],["回 答","告訴他我會怎麼選"]],
  m:{ talk:0, pray:0, help:0, search:1, think:1, move:1, sneak:1, promise:2, lie:2, threaten:2, attack:1, heal:0, trade:0, flee:2 },
  r:[[/說完|那句話|傾聽/,0],[/按|觸碰|記號|石頭/,1],[/我會|打算|選擇|告訴他/,2]],
  lk:{ strong:["門開的時候","回頭了","沒寄出的信"], weak:["記號","回頭"] },
  x:"石頭上的記號暗了下去，像把話交給了你。" },
'''
CHAIN_JS = r'''/* ---------- 連鎖：說謊者、陣營、殘影的後續（前果帶進下一段，NPC 記得你） ---------- */
var CHAIN_NEXT = {
  liar:function(ok, idx, e){
    queueChain("chain_liar2", ok ? "上次被你當場拆穿的" : "上次把你騙進死路的", "liar", 3, e.npcId);
  },
  chain_liar2:function(ok, idx, e){
    queueChain("chain_liar3", ok ? "上回那張畫錯的地圖，你還收在懷裡。" : "上回那張地圖還在你腦子裡打轉。", "chain_liar2", 3, e.npcId);
  },
  faction:function(ok, idx, e){
    queueChain("chain_faction2", ok ? "上回被你勸住的" : "上回沒能勸住的那場對峙，後來還是動了手。", "faction", 3, null);
  },
  chain_faction2:function(ok, idx, e){
    queueChain("chain_faction3", ok ? "兩邊營地的人一起陪你找到了這裡。" : "你一個人循著線索找到了這裡。", "chain_faction2", 3, null);
  },
  echo:function(ok, idx, e){
    queueChain("chain_echo2", ok ? "上次聽你說完話的" : "上次沒能把話說完的", "echo", 2, "nova");
  }
};
(function(){
  var qc = queueChain;
  queueChain = function(skel, foe, from, delay, npc){
    var n = S.chains.length;
    qc.apply(this, arguments);
    if (S.chains.length > n && npc) S.chains[S.chains.length - 1].npc = npc;
  };
  var sac = storyAfterCheck;
  storyAfterCheck = function(special, outcome){
    var e = S && S.log[S.log.length - 1];
    var fresh = e && e.type === "check" && !e._story && S.mode !== "tavern";
    sac.apply(this, arguments);
    if (!fresh || !e.skel || !CHAIN_NEXT[e.skel] || special) return;
    var ok = outcome === "success" || outcome === "crit";
    try { CHAIN_NEXT[e.skel](ok, optionIndexOf(skelById(e.skel), e), e); } catch (err){ if (window.console) console.error(err); }
  };
})();
/* 說謊者、陣營開場多給一個看得見的破綻：說得出來就能用推理免擲骰 */
(function(){
  var L = skelById("liar"), F = skelById("faction");
  if (L) L.desc += "對方說自己剛從那條近路走過來，可靴子是乾的——這一帶的近路，都得涉過一條溪。";
  if (F) F.desc += "東邊的人說糧車昨夜被劫，西邊的人卻說昨夜根本沒出營；地上的車轍是新的，往第三個方向去了。";
  if (EVENT_DESC2.liar) EVENT_DESC2.liar += "這次對方說近路上有座橋，可剛才的霧裡，你只聽見水聲從另一頭傳來。";
  LOGIC_KEYS.liar.strong = LOGIC_KEYS.liar.strong.concat(["靴子是乾的","靴子乾的","沒涉水","沒走過","沒有走過","水聲從另一頭","沒有橋"]);
  LOGIC_KEYS.faction.strong = LOGIC_KEYS.faction.strong.concat(["第三個方向","車轍","第三方","另有其人"]);
  EVENT_HINTS.liar = "對方的眼神比話先飄開。看出話裡哪裡說不通，就直接說出來——推理說得通，不必擲骰。";
  EVENT_HINTS.faction = "兩邊的手都按在腰間。雙方說詞哪裡對不上，說出來就能找到挑撥的人——推理說得通，不必擲骰。";
})();
'''
for p in sys.argv[1:]:
    s = open(p, encoding="utf-8").read()
    s = rep(s, '{ id:"act1", kind:"act", act:1, name:"無名者的手記"', NEW_SKELS + '{ id:"act1", kind:"act", act:1, name:"無名者的手記"')
    s = rep(s, '''          S.schedule[S.schedIdx] = { skel:c.skel, affix:null, npc:null, slot:"chain", kind:kindOf(c.skel) };''',
               '''          S.schedule[S.schedIdx] = { skel:c.skel, affix:null, npc:c.npc || null, slot:"chain", kind:kindOf(c.skel) };''')
    # 插在 afterResolution 包裝之前（storyAfterCheck、queueChain 已定義）
    s = rep(s, '''(function(){
  var ar = afterResolution;
  afterResolution = function(special, outcome){
    try { storyAfterCheck(special, outcome); }''', CHAIN_JS + '''(function(){
  var ar = afterResolution;
  afterResolution = function(special, outcome){
    try { storyAfterCheck(special, outcome); }''')
    open(p, "w", encoding="utf-8").write(s)
    print("ok", p)
