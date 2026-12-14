/* ============================================================
   擴充（三）：他界之門新委託「送一封信」，六幕，與既有委託同一套規則。
   ============================================================ */
TAVERN_QUESTS.push(
{ id:"letter", name:"送信", title:"酒館委託 · 送信", client:"酒館裡的退役信差",
  desc:"退役的老信差坐在酒館最暗的角落，面前擺著一封蠟封發黑的信：「三十年前沒送出去的最後一封。收信人住在灰巷盡頭——如果她還在的話。我的腿走不動了，你替我走這一趟吧。」",
  reward:"報酬：金幣與老信差的人情（約 6 回合）",
  verdict:{ S:"信交到了，回信也帶回來了。老信差讀完，把它折好收進胸前的口袋，對著空酒杯笑了很久。酒館裡的人說，三十年的路，你一個下午就走完了。",
            A:"老信差捧著那封回信，手一直在抖：「她還記得……她還記得我。」他請整間酒館喝了一輪。",
            B:"信是送到了，路上吃了不少苦。老信差拍拍你的肩：「送到就好。信差這一行，送到就是本分。」",
            C:"信送到時封蠟已經碎了，你也一身是傷。老信差沒有怪你，只是默默替你倒了一杯酒：「辛苦了，這條路一直不好走。」" },
  stages:[
  { n:"沒送出去的信", a:"stall", al:"退役信差", h:"先問清收信人是誰、住在哪裡，信封上的字已經褪色了。",
    d:"老信差把信推到你面前。信封上的字褪得只剩一半：「灰巷……織布……」。他的手指在蠟封上摸了又摸：「她叫阿綾，以前在灰巷盡頭織布。那年霧來得太急，我沒來得及送。」",
    o:[["問清收信人和灰巷的路","智",11,{ flag:"insight", text:"老信差說得很慢：阿綾左手腕上有一道舊燙傷，灰巷第三個轉角掛著一盞鐵燈，燈下往左。你把這些都記住了。" },
                                         { text:"老信差說著說著就停了，望著酒杯出神。你只聽清了「灰巷」兩個字。" }],
       ["承諾一定把信送到","魅",11,{ bond:1, text:"你把信收進貼身的口袋。老信差盯著你看了很久，點點頭：「好。信差的承諾，比命還重。」" },
                                         { text:"老信差搖搖頭：「這話我年輕時也說過。」他還是把信交給了你。" }],
       ["先談好送信的報酬","魅",12,{ gold:8, text:"老信差從懷裡摸出一枚舊銀幣和幾枚銅幣：「先拿著當腳程錢。送到了，還有。」" },
                                         { text:"老信差苦笑：「我這把年紀，只剩這封信值錢。送到了再說吧。」" }]],
    g:[["打聽","詢問收信人阿綾是誰，灰巷該怎麼走"],
       ["承諾","承諾老信差，一定把這封信送到"],
       ["談價","和老信差談好送信的報酬"]],
    m:{ talk:0, think:0, search:0, promise:1, help:1, trade:2 },
    r:[[/問清|打聽|收信人|怎麼走|路/,0],[/承諾|一定|送到/,1],[/報酬|談好|價|錢/,2]],
    lk:{ strong:["左手腕","舊燙傷","鐵燈","第三個轉角"], weak:["阿綾","灰巷","織布"] } },
  { n:"灰巷的岔口", a:"crossroad", al:"灰巷岔口", h:"灰巷有好幾條，鐵燈、地上的痕跡、路人的話都可能指路。",
    d:"集市後方的灰巷像打翻的線團，一條纏著一條。灰燼落在每一塊石板上，所有的巷口看起來都一樣。遠處有人在敲打織機，聲音斷斷續續。",
    o:[["找那盞掛在轉角的鐵燈","感",11,{ flag:"insight", text:"第三個轉角，一盞生鏽的鐵燈在風裡吱呀作響。燈下往左，織機的聲音清楚了一些。" },
                                         { hp:-3, text:"你在灰巷裡繞了一圈，踢翻了一個灰桶，嗆得直咳嗽。" }],
       ["跟著織機的聲音走","感",12,{ gold:5, text:"你閉眼聽了一會兒，循著織機聲穿過兩條窄巷，在牆根撿到幾枚滾落的銅幣。" },
                                         { text:"織機聲忽遠忽近，你走到盡頭才發現是死巷。" }],
       ["向巷口的老人打聽","魅",11,{ bond:1, text:"抽菸斗的老人瞇眼看了看信封：「阿綾啊……往左，一直走到看不見灰的地方。」" },
                                         { text:"老人擺擺手：「灰巷的事，問灰去。」" }]],
    g:[["觀察","找出掛在第三個轉角的那盞鐵燈"],
       ["追蹤","閉上眼，跟著織機的聲音穿過窄巷"],
       ["打聽","向巷口抽菸斗的老人打聽阿綾住在哪裡"]],
    m:{ search:0, think:0, move:1, sneak:1, talk:2, promise:2, help:2 },
    r:[[/鐵燈|轉角|燈/,0],[/織機|聲音|閉上眼|跟著/,1],[/老人|打聽|問/,2]],
    lk:{ strong:["鐵燈","燈下往左","織機的聲音"], weak:["灰巷","轉角","織機"] } },
  { n:"冒名的收信人", a:"traveler", al:"冒名者", h:"有人自稱是收信人。看看手腕，問問只有本人知道的事。",
    d:"巷子中段，一名婦人攔住你，伸手就要拿信：「我就是阿綾。信給我吧，我等了好多年了。」她的笑容很熱絡，左手卻一直藏在袖子裡。",
    o:[["請她露出左手腕","感",12,{ flag:"insight", text:"你看著她的袖口：「請讓我看看你的左手。」婦人的笑僵住了，轉身就走——她的手腕上什麼都沒有。" },
                                    { hp:-4, text:"婦人一把搶過去又被你拽回來，信封角被撕破了一小塊，你手背也被她指甲劃了一道。" }],
       ["問一件只有本人知道的事","智",12,{ bond:1, text:"「寄信的人姓什麼？」婦人答不上來，訕訕地退回巷子裡。你把信收得更緊了。" },
                                    { text:"她答得含糊，你也拿不準，只好推說要親眼見到本人，繞開了她。" }],
       ["假裝把信交給她，看她反應","魅",13,{ gold:6, text:"你遞出信又收回來，她急得露了餡：「快給我，有人出錢買的！」她扔下幾枚銅幣當封口費，跑了。" },
                                    { hp:-5, text:"她比你快，一把搶過信就跑，你追了兩條巷子才搶回來，摔得一身灰。" }]],
    g:[["觀察","請她露出左手腕，看看有沒有那道舊燙傷"],
       ["盤問","問她一件只有真正的收信人才知道的事"],
       ["試探","假裝把信交給她，看她露出什麼反應"]],
    m:{ search:0, threaten:0, think:1, talk:1, lie:2, trade:2, attack:0, flee:1 },
    r:[[/手腕|燙傷|袖子|左手/,0],[/只有.{0,6}知道|姓什麼|問她|盤問/,1],[/假裝|試探|遞出/,2]],
    lk:{ strong:["左手腕","舊燙傷","寄信的人","只有本人知道"], weak:["手腕","袖子","冒名"] } },
  { n:"灰雨", a:"disaster", al:"灰雨", h:"灰雨會把信浸透。找地方躲、用身體護著，或趕在雨大之前跑過去。",
    d:"天色忽然暗下來，灰燼混著雨點落下，打在石板上嘶嘶作響。信封上的墨跡經不起這場雨——你得馬上決定怎麼護住它。",
    o:[["找屋簷躲雨","感",11,{ text:"你閃進一處屋簷，把信貼在胸口。灰雨下了一陣就停了，信封乾乾的。" },
                         { hp:-6, text:"屋簷是破的，灰雨從頭頂漏下來，你用背擋住了信，自己淋得一身黑。" }],
       ["把信塞進衣服裡硬闖","力",12,{ text:"你把信塞進最裡層的衣服，頂著灰雨大步穿過巷子，信一點都沒濕。" },
                         { hp:-8, text:"灰雨打得人睜不開眼，你撞上一堆木箱，信卻始終護在懷裡。" }],
       ["算準雨勢趕在最大前跑過","敏",12,{ flag:"insight", text:"你看準灰雨稀疏的那一陣衝過去，轉角後雨就大了——你剛好在一盞鐵燈下站定。" },
                         { hp:-7, text:"你算錯了雨勢，在最大的那一陣裡摔了一跤，膝蓋擦破了皮。" }]],
    g:[["躲避","找一處屋簷，把信護在胸口躲雨"],
       ["硬闖","把信塞進衣服最裡層，頂著灰雨走過去"],
       ["趕路","看準灰雨稀疏的空檔，一口氣跑過去"]],
    m:{ search:0, help:0, pray:0, move:1, attack:1, flee:2, sneak:2, think:2 },
    r:[[/屋簷|躲雨|躲/,0],[/塞進|硬闖|頂著/,1],[/空檔|稀疏|雨勢|跑過/,2]],
    lk:{ strong:["雨勢的空檔","稀疏的那一陣","護在胸口"], weak:["屋簷","雨勢","灰雨"] } },
  { n:"關著的門", a:"door", al:"灰巷盡頭的門", h:"門關著，裡面有織機的聲音。敲門、看看窗戶，或先在門口等。",
    d:"灰巷盡頭，灰燼忽然少了。一扇褪色的藍門關著，門縫裡透出燈光，織機的聲音一下一下，比心跳還慢。門邊掛著一個生鏽的信箱，信箱口被人用布塞住了。",
    o:[["輕輕敲門","魅",11,{ bond:1, text:"你敲了三下。織機的聲音停了，門後傳來一個老婦人的聲音：「……誰？」" },
                       { text:"你敲了很久，織機的聲音沒有停。也許她聽不見。" }],
       ["看看信箱口為什麼被塞住","感",12,{ flag:"insight", text:"你抽出那塊布——上面繡著一行小字：「信箱壞了，信請親手交給我。」她一直在等親手送來的信。" },
                                    { text:"布塞得太緊，你拉不出來，只扯下一根線頭。" }],
       ["在門口坐下等她出來","智",11,{ hp:6, text:"你在門口的石階上坐下。織機聲停的時候，門自己開了一條縫。" },
                                    { text:"你等了很久，天色暗了，門還是關著。" }]],
    g:[["敲門","輕輕敲三下門，等裡面的人回應"],
       ["觀察","看看信箱口塞著的布，上面是不是寫了什麼"],
       ["等待","在門口石階坐下，等織機聲停下來"]],
    m:{ talk:0, promise:0, help:0, search:1, think:1, pray:2, sneak:2, move:2 },
    r:[[/敲門|敲/,0],[/信箱|布/,1],[/等|坐下|石階/,2]],
    lk:{ strong:["親手交給我","親手送來","信箱壞了"], weak:["信箱","布","藍門"] } },
  { n:"交到她手裡", a:"stall", al:"阿綾", h:"門開了。把信交給她，或替她把信唸出來。",
    d:"門後站著一位白髮的老婦人，左手腕上一道淡淡的燙傷。她看見信封上的字，扶著門框站了很久：「……他終於寫完了。」屋裡的織機上，掛著一塊織了一半的布，布角繡著一個名字。",
    o:[["把信親手交給她","魅",10,{ gold:22, bond:2, text:"她接過信，手指在蠟封上停了很久。回到屋裡，她拿出一封早就寫好的回信：「替我交給他。」又硬塞給你一袋謝禮。" },
                              { gold:10, bond:1, text:"她接過信，點點頭就關上了門。過了一會兒，門縫裡塞出一封回信和幾枚金幣。" }],
       ["替她把信唸出來","魅",12,{ bond:3, hp:10, text:"她的眼睛看不清字了。你一句一句唸完，她笑著哭了，端出一碗熱湯，又把回信交到你手上。" },
                              { bond:1, text:"你唸到一半，她就伸手把信拿了回去：「剩下的，我想自己慢慢看。」" }],
       ["問她要不要回一封信","智",11,{ gold:15, sup:1, flag:"insight", text:"她愣了一下，從織機的抽屜裡拿出一疊信——三十年來，每年一封，都沒寄出去。她挑了最新的那封交給你。" },
                              { gold:8, text:"她搖搖頭：「讓我想想。」只給了你一點謝禮，送你出了門。" }]],
    g:[["交還","把信親手交到阿綾手裡"],
       ["唸信","替看不清字的阿綾，把信一句一句唸出來"],
       ["回信","問阿綾要不要寫一封回信，讓你帶回去"]],
    m:{ help:0, promise:0, trade:0, talk:1, heal:1, pray:1, think:2, search:2 },
    r:[[/交給|交到|親手/,0],[/唸|讀給/,1],[/回信|回一封/,2]],
    lk:{ strong:["他終於寫完了","回信","左手腕"], weak:["燙傷","織機","蠟封"] } }
  ] });
(function(){
  var q = TAVERN_QUESTS[TAVERN_QUESTS.length - 1];
  q.stages.forEach(function(st, i){
    var id = "q" + q.id + (i + 1);
    var sk = { id:id, name:st.n, desc:st.d, quest:q.id, stage:i,
      actorKind:st.a, actorLabel:st.al,
      options:st.o.map(function(o){ return { t:o[0], attr:o[1], dc:o[2], s:o[3], f:o[4] }; }) };
    TAVERN_SKELS[id] = sk;
    SUGGESTION_SETS[id] = st.g.map(function(g){ return { tag:g[0], text:g[1] }; });
    EVENT_HINTS[id] = st.h;
    INTENT_OPTION_MAP[id] = st.m;
    EVENT_ACTOR[id] = st.a;
    if (st.lk) LOGIC_KEYS[id] = st.lk;
    if (st.r) TEXT_ROUTES[id] = st.r;
  });
})();

/* ============================================================
   擴充（四）：行程表。殘影、裂隙、說謊者、陣營、營火、商人每趟必到；
   第二處補給在商人與藥婆之間抽；其餘六件從通用事件抽，至少兩件危險；
   三個區域各插入一件專屬事件。刻印相同，行程就相同。
   ============================================================ */
var SCHEDULE_REQUIRED = ["echo","rift","liar","faction","campfire","merchant"];
var SCHEDULE_OPTIONAL = ["ambush","trap","traveler","runes","disaster","altar","crossroad","lostpack",
                         "smith","courier","bridge","pilgrims"];
var SCHEDULE_DANGER = { ambush:1, trap:1, disaster:1, bridge:1 };
function regionExclusive(rng, regionId){
  var ids = SKELETONS.filter(function(sk){ return sk.region === regionId; }).map(function(sk){ return sk.id; });
  return ids.length ? rng.pick(ids) : null;
}
buildSchedule = function(rng, regions){
  var picked = null;
  for (var t = 0; t < 50 && !picked; t++){
    var opt = rng.shuffle(SCHEDULE_OPTIONAL).slice(0, 6);
    if (opt.filter(function(id){ return SCHEDULE_DANGER[id]; }).length >= 2) picked = opt;
  }
  if (!picked) picked = ["ambush","trap","traveler","runes","crossroad","smith"];
  var pool = SCHEDULE_REQUIRED.concat([rng.pick(["merchant","hermit"])], picked);
  var excl = (regions || []).slice(0, 3).map(function(rid){ return regionExclusive(rng, rid); });
  var sizes = [5,4,4], order = null;
  for (var attempt = 0; attempt < 400 && !order; attempt++){
    var cand = rng.shuffle(pool), out = [], at = 0;
    for (var r = 0; r < 3; r++){
      var part = cand.slice(at, at + sizes[r]); at += sizes[r];
      if (excl[r]) part.splice(Math.floor(rng.next() * (part.length + 1)), 0, excl[r]);
      out = out.concat(part);
    }
    var ok = true;
    for (var i = 1; i < out.length; i++) if (out[i] === out[i-1]) ok = false;
    if (out.indexOf("echo") > 10) ok = false;
    var bounds = [[0,6],[6,11],[11,16]];
    for (var b = 0; b < 3 && ok; b++){
      var slice = out.slice(bounds[b][0], bounds[b][1]);
      if (!slice.some(function(id){ var sk = skelById(id); return sk && sk.supply; })) ok = false;
    }
    if (ok) order = out;
  }
  if (!order) order = pool.concat(excl.filter(Boolean));
  var liarNpc = rng.pick(["rim","kain"]);
  return order.map(function(id){
    var sk = skelById(id);
    var affix = null;
    var affixPool = AFFIX_POOLS[id];
    if (affixPool && rng.next() < 0.6) affix = rng.pick(affixPool);
    var npc = null;
    if (sk.npc === "any") npc = liarNpc;
    else if (sk.npc) npc = sk.npc;
    return { skel:id, affix:affix, npc:npc };
  });
};

/* ============================================================
   擴充（五）：場景動作推斷。規則層找不到動詞時，用眼前這一幕的路線
   （例如「扳開鎖鏈」「划過去」）推回最接近的意圖，不再要玩家換說法。
   ============================================================ */
var ATTR_INTENT = { "力":"move", "敏":"move", "智":"think", "感":"search", "魅":"talk" };
function sceneRouteIntent(text){
  if (!S || S.phase !== "event" || !S.current || !S.current.skel) return null;
  var sk = S.current.skel, routes = TEXT_ROUTES[sk.id] || [];
  for (var i = 0; i < routes.length; i++){
    var re = new RegExp(routes[i][0].source, "g"), m;
    while ((m = re.exec(text)) !== null){
      if (!IntentParser._negated(text, m.index)){
        var idx = routes[i][1], map = INTENT_OPTION_MAP[sk.id] || {};
        var opt = sk.options[idx] || {};
        /* 離開、放棄類意圖在委託裡免判定，別讓它冒充一個要判定的選項 */
        var cands = Object.keys(map).filter(function(k){ return map[k] === idx && k !== "flee" && k !== "advance"; });
        var same = cands.filter(function(k){ return INTENTS.some(function(it){ return it.id === k && it.attr === opt.attr; }); });
        return same[0] || cands[0] || ATTR_INTENT[opt.attr] || "search";
      }
      if (m.index === re.lastIndex) re.lastIndex++;
    }
  }
  return null;
}
(function(){
  var baseParse = IntentParser.parse;
  IntentParser.parse = function(text, ctx){
    var out = baseParse.apply(this, arguments);
    if (out && !out.intent && !out.cheat && !out.modern && !out.item && !out.rest &&
        !(out.question && /[？?]\s*$/.test(String(text || "")))){
      var id = sceneRouteIntent(String(text || ""));
      if (id){
        out.intent = id; out.question = false; out.unknown = false;
        INTENTS.forEach(function(it){ if (it.id === id){ out.attr = it.attr; out.echo = out.echo || it.echo || null; } });
        out.intents = [{ id:id }];
        out.sceneRoute = true;
      }
    }
    return out;
  };
})();
