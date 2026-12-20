/* 故事：條件標籤、節奏與同行者反應。 */

/* ---------- 擴充（三十九）：第一階段——共用目前狀態、條件標籤、節奏、敘事風格、說書人改寫場景 ----------
   1. World.state()：同行者、剛拒絕的人、羈絆、傷勢、先前選擇、節奏階段，全部從 S 與日誌推出來，
      事件開場、建議卡、旁白、同行者回答、說書人（LLM）都讀這一份，不再各自零散判斷。
   2. 條件標籤：開場插句、建議卡、回答都是「帶出現條件的卡片」，新情況只要加一張卡。
   3. 節奏：依幕數分開場／展開／轉折／收束；霧一幕比一幕濃（世界內的時間理由）；收束不開新支線，先回收舊的人與事。
   4. 說書人：接上模型時改寫開場、提議行動，每個行動的效果只能從固定清單挑，由程式結算；失敗就用條件標籤。 */
var World = (function(){
  var PERSON_ACTOR = { traveler:1, stall:1, npc:1 };
  var NEG = { decline:1, dismiss:1, mock:1, hostile:1 };
  function cap(){ try { return turnCap(); } catch (e){ return 16; } }
  function stageOf(act, c){
    if (!S || S.mode === "tavern") return null;
    c = c || cap();
    if (act <= Math.max(2, Math.round(c * 0.2))) return "開場";
    if (act / c <= 0.56) return "展開";
    if (c - act >= 3) return "轉折";
    return "收束";
  }
  function compName(id){ return COMPANIONS[id] ? COMPANIONS[id].name : id; }
  /* 這一幕對手的名字（人或物）：給「剛拒絕的人」用 */
  function whoOfEntry(e){
    var sid = e.skel || "";
    if (COMP_EVENT[sid]) return { id:COMP_EVENT[sid], name:compName(COMP_EVENT[sid]), comp:true, person:true };
    if (sid === "chain_gang") return { id:"gang", name:compName("gang"), comp:true, person:true };
    if (e.npcId && NPCS[e.npcId]) return { id:e.npcId, name:NPCS[e.npcId].name, npc:true, person:true };
    var sk = skelById(sid) || {}, al = sk.actorLabel || "";
    if (/ · /.test(al)) return { id:sid, name:al.split(" · ")[0], person:true };
    return { id:sid, name:al || sk.name || e.event || "那件事", person:!!PERSON_ACTOR[EVENT_ACTOR[sid]] };
  }
  /* 被你拒絕、打發、嘲諷過的人：從結算日誌的判定紀錄推出來，舊存檔也算得出來 */
  function refusals(){
    var out = [];
    ((S && S.log) || []).forEach(function(e){
      if (e.type === "guardian-declined"){ out.push({ who:"guardian", name:regionNow().guardian, turn:e.turn, stance:e.stance || "decline", skel:"guardian" }); return; }
      if (e.type !== "check" || !e.verdict || !e.skel) return;
      var v = e.verdict, route = v.route || "";
      if (!NEG[v.stance] && !/^disengage|stance-decline/.test(route)) return;
      var sk = skelById(e.skel);
      if (!sk || !(Verdict.offerScene(sk, { npcId:e.npcId }) || /^disengage/.test(route))) return;
      var w = whoOfEntry(e);
      if (!w.person) return;
      out.push({ who:w.id, name:w.name, comp:!!w.comp, npc:!!w.npc, turn:e.turn, stance:v.stance || "decline", skel:e.skel, ev:e.event });
    });
    return out;
  }
  function choices(n){
    var out = [];
    ((S && S.log) || []).forEach(function(e){
      if (e.type !== "check" || !e.event) return;
      out.push({ turn:e.turn, ev:e.event, act:String(e.label || "").replace(/^自由行動：/, "").slice(0, 24),
        ok:e.outcome === "success" || e.outcome === "crit", stance:e.verdict ? e.verdict.stance : null });
    });
    return out.slice(-(n || 5));
  }
  function kindGroup(ev){
    ev = ev || (S && S.current);
    if (!ev || !ev.skel) return "other";
    var sid = ev.skel.id, k = kindOf(sid);
    if (k === "fight" || ev.skel.kind === "fight") return "fight";
    if (k === "puzzle") return "puzzle";
    if (ev.npcId || PERSON_ACTOR[EVENT_ACTOR[sid]] || k === "ally" || k === "trade") return "person";
    return "other";
  }
  function state(){
    if (!S) return {};
    var c = cap(), act = Math.min(c, S.turnsUsed + 1), cur = S.current;
    var refs = refusals();
    var last = refs.length ? refs[refs.length - 1] : null;
    var party = (S.party || []).map(function(p){
      var C = COMPANIONS[p.id] || {};
      return { id:p.id, name:C.name, title:C.title, attr:C.attr, mood:p.mood, joined:p.joined };
    });
    return {
      act:act, cap:c, left:Math.max(0, c - act), stage:stageOf(act, c),
      fog:{ "開場":0, "展開":1, "轉折":2, "收束":3 }[stageOf(act, c)] || 0,
      party:party, partyIds:party.map(function(p){ return p.id; }),
      gone:(S.partyLeft || []).map(function(id){ return { id:id, name:compName(id) }; }),
      refused:refs.slice(-4),
      justRefused:(last && last.turn >= S.turnsUsed - (S.awaiting ? 0 : 1) && last.turn <= S.turnsUsed + 1) ? last : null,
      hp:S.hp, maxHp:S.maxHp, injured:S.hp <= S.maxHp * 0.4, critical:S.hp <= S.maxHp * 0.25,
      bond:S.bond, gold:S.gold, sup:S.sup, shards:S.shards,
      choices:choices(5), acts:S.acts || {},
      phase:S.phase, skel:cur && cur.skel ? cur.skel.id : null, kind:cur && cur.skel ? kindOf(cur.skel.id) : null,
      group:kindGroup(cur), npc:cur && cur.npcId ? cur.npcId : null,
      met:(function(){ var m = []; (S.log || []).forEach(function(e){ if (e.type === "event-start" && e.npcId && NPCS[e.npcId] && m.indexOf(e.npcId) < 0) m.push(e.npcId); }); return m; })()
    };
  }
  /* 條件標籤的比對：每一個寫出來的條件都要成立 */
  function match(when, st){
    if (!when) return true;
    for (var k in when){
      var v = when[k];
      if (k === "party"){ if (v === "any" ? !st.party.length : (v === "none" ? st.party.length : st.partyIds.indexOf(v) < 0)) return false; }
      else if (k === "stage"){ if ([].concat(v).indexOf(st.stage) < 0) return false; }
      else if (k === "group"){ if ([].concat(v).indexOf(st.group) < 0) return false; }
      else if (k === "kind"){ if ([].concat(v).indexOf(st.kind) < 0) return false; }
      else if (k === "skel"){ if ([].concat(v).indexOf(st.skel) < 0) return false; }
      else if (k === "notSkel"){ if ([].concat(v).indexOf(st.skel) >= 0) return false; }
      else if (k === "injured"){ if (!!st.injured !== v) return false; }
      else if (k === "justRefused"){ if (!!st.justRefused !== v) return false; }
      else if (k === "left"){ if (st.left > v) return false; }
      else if (k === "phase"){ if ([].concat(v).indexOf(st.phase) < 0) return false; }
    }
    return true;
  }
  /* 同一句話一趟只出現一次（或隔夠久才再出現） */
  function fresh(key, gap){
    if (!S._tagSeen) S._tagSeen = {};
    var t = S._tagSeen[key];
    if (t != null && (gap == null || S.turnsUsed - t < gap)) return false;
    return true;
  }
  function mark(key){ if (!S._tagSeen) S._tagSeen = {}; S._tagSeen[key] = S.turnsUsed; }
  function pickFresh(list, keyBase, gap){
    for (var i = 0; i < list.length; i++){
      var j = (S.turnsUsed + i) % list.length;
      if (fresh(keyBase + ":" + j, gap)){ mark(keyBase + ":" + j); return list[j]; }
    }
    return null;
  }
  return { state:state, stageOf:stageOf, refusals:refusals, match:match, fresh:fresh, mark:mark, pickFresh:pickFresh,
           kindGroup:kindGroup, compName:compName, NEG:NEG };
})();


/* ---------- 條件標籤：開場插句、同行者的動作、建議卡、回答 ---------- */
var TAG_TEXT = {
  /* 同行者在場時，依眼前局面做的小動作（一幕最多一句） */
  present:{
    bard:{ fight:["阿哲把吉他盒往背後一甩，順手抄起腳邊的折疊傘。","阿哲低聲哼起一段急促的節拍，像在替你穩住呼吸。"],
           puzzle:["阿哲歪著頭看了很久，手指在吉他背板上敲出一串拍子。","阿哲小聲說：「這種重複的記憶通常有段副歌，破綻就在第二段。」"],
           person:["阿哲先一步笑了笑，像在替你緩和氣氛。","阿哲把耳機線捲回口袋，退半步站到你身側。"],
           other:["阿哲走在你左手邊，帆布吉他袋偶爾晃一下。","阿哲沒說話，只是把呼吸放輕了。"] },
    hunter:{ fight:["陳叔壓低重心，手裡握緊了強光手電筒，目光盯死前方。","陳叔聽了聽風聲，往右挪了兩步替你卡住死角。"],
           puzzle:["陳叔蹲下來用電筒照著地面：「看痕跡。這地方留下的線索比話老實。」","陳叔的目光在那處停了很久，一個字也沒說。"],
           person:["陳叔站在你身後半步，目光一直留心對方的雙手。","陳叔打量對方的鞋底與口袋，比聽對方說話還仔細。"],
           other:["陳叔走在前頭，每隔幾步就停下來確認路況。","陳叔回頭看了一眼身後的霧，示意你跟緊。"] },
    thief:{ fight:["小葵不知什麼時候已經繞到側邊，手裡捏著一把小美工刀。","小葵壓低聲音：「硬拚不划算就跑，我先說好。」"],
           puzzle:["小葵蹲下去拿鐵絲撥了撥縫隙：「這種舊鎖我開過，脾氣很壞。」","小葵嘖了一聲，目光已經在找藏著東西的角落。"],
           person:["小葵的視線在對方口袋和提袋上停了一下，又若無其事地移開。","小葵往你身後縮了半步，小聲說：「你來談，我幫你看破綻。」"],
           other:["小葵嘴裡哼著歌，一路踢著地上的小石子。","小葵翻了翻自己的外套口袋，衝你眨了眨眼。"] },
    mason:{ fight:["阿凱把活動扳手握緊在手裡，指節都泛白了，還是沒往後退。","阿凱深吸一口氣，站到你身邊：「我……我幫你頂一下。」"],
           puzzle:["阿凱把手貼在牆面與門框上仔細看：「這種結構我修過，裡頭有暗扣。」","阿凱敲了敲牆角，聽著回音皺起眉：「後面是空的。」"],
           person:["阿凱朝對方點了點頭，客氣得有點拘謹。","阿凱站在一旁，手一直按著腰間的工具袋。"],
           other:["阿凱走得很慢，看見壞掉的門鎖或招牌總會多看一眼。","阿凱把工具包往上提了提，一聲不吭地跟著。"] },
    gang:{ fight:["阿豪活動了一下手腕，冷笑一聲：「總算有點事做。」","阿豪往前跨出一步，順手把退路卡得死死的。"],
           puzzle:["阿豪不耐煩地踢了那東西一腳：「打不開就直接撬開。」","阿豪靠在牆邊看著，等你想出辦法。"],
           person:["阿豪往前站了一步，光是那股氣勢就讓對方的聲音小了一半。","阿豪抱著手臂打量對方，像在盤算靠不靠得住。"],
           other:["阿豪雙手插在皮衣口袋裡，不遠不近地跟著。","阿豪抬頭看了看霧氣，嘴裡嘟囔著這地方真陰冷。"] }
  },
  /* 剛被你拒絕的人：下一幕開頭承接 */
  refusedComp:{
    bard:"阿哲沒有跟上來。走出很遠以後，霧裡還傳來一下輕輕的撥弦聲，然後就安靜了。",
    hunter:"陳叔沒有再開口。你回頭時，他已經把手電筒轉向另一條巷口。",
    thief:"身後傳來一聲輕哨，聽不出是道別還是調侃。小葵沒有追上來，你也沒有回頭。",
    mason:"阿凱還站在原地，抱著工具包目送你。霧合攏的時候，他也沒有追上來。",
    gang:"阿豪嗤笑一聲轉身走了，腳步聲很快散進白霧裡。"
  },
  refusedPerson:{
    decline:["{name}留在身後。你回絕得很客氣，心裡卻還掛著對方那句話沒說完的尾巴。","你沒有接下{name}的事。走了一段，腳步才慢慢恢復原來的快慢。"],
    dismiss:["{name}被你丟在身後。霧很快把人影吃掉，只剩你自己的腳步聲。","你沒有回頭看{name}。路很長，不是每個人都要停下來。"],
    mock:["{name}最後那個眼神還跟著你。話說出口就收不回來。","剛才那句帶刺的話，在霧裡繞了一圈又回到你耳邊。"],
    hostile:["你身後很安靜。{name}沒有追上來，這份安靜比被追還讓人發緊。","你的手還有點抖。對{name}說的那些話，霧會記得。"]
  },
  joined:{
    bard:"阿哲跟在你身後半步，帆布吉他袋輕輕拍著背，腳步慢慢跟你對上了拍子。",
    hunter:"陳叔不聲不響地走到了前頭，手電筒替你照亮腳下那半步路。",
    thief:"小葵一路腳步輕快，嘴也沒停過，你才發現霧裡多一個人原來這麼熱鬧。",
    mason:"阿凱背著工具包跟在後面，每走一段就回頭看一眼，像在確認退路。",
    gang:"阿豪雙手插袋走在一旁，有他在，這片白霧倒沒那麼陰森了。"
  },
  /* 霧一幕比一幕濃：讓旅人感覺時間在走（不說數字） */
  fog:{
    "展開":["霧比剛進來時濃了一點，回頭已經看不清來路。","衣領被霧氣浸得發潮。走了這麼久，天色卻一點也沒變。","霧又厚了一層。遠處的聲響聽起來，比剛才更悶了一些。"],
    "轉折":["霧變了——不再只是擋路，而是一層層往身上壓，連自己的腳步聲都聽得模糊。","記憶的邊緣在發沉。你喊了一聲，等了很久，才聽見一點回音。","霧濃到伸手只看得見半截手臂。時間不會一直等你。"],
    "收束":{ 3:"霧濃得像要把人包進去。這段路走完，前面也剩不了多少了。",
             2:"遠處的聲音淡得快聽不見。再走兩段路，這片霧就要合上了。",
             1:"霧在你身後一寸寸合攏。再一段路，這趟旅程就要迎來結局。",
             0:"霧已經貼著你的後頸。這是最後一段路，這一步之後，再沒有下一段。" }
  },
  /* 同行者幫忙：建議卡的文字（依局面） */
  help:{
    bard:{ fight:"請阿哲用節奏與歌聲擾亂對方的注意力，你趁機出手", person:"請阿哲先開口聊兩句，替你把話說軟", puzzle:"請阿哲聽聽裡頭重複的節奏與破綻", other:"請阿哲幫忙，一起想辦法", campfire:"讓阿哲守前半夜，你守後半夜" },
    hunter:{ fight:"請陳叔用強光手電筒照對方眼睛牽制，你正面迎上", person:"請陳叔盯緊對方的舉動，你來談", puzzle:"請陳叔照一照地上的痕跡與線索", other:"請陳叔走在前頭探路", campfire:"讓陳叔守前半夜，你守後半夜" },
    thief:{ fight:"請小葵繞到側邊製造干擾", person:"請小葵留意對方有沒有藏著什麼東西", puzzle:"請小葵拿工具試著撬開或檢查暗扣", other:"請小葵先溜過去探查", campfire:"讓小葵守前半夜，你守後半夜" },
    mason:{ fight:"請阿凱拿扳手幫你頂住，你找空隙", person:"請阿凱跟對方說兩句，他比你老實", puzzle:"請阿凱檢查牆面與鎖具的結構", other:"請阿凱幫忙搬開擋路的東西", campfire:"讓阿凱守前半夜，你守後半夜" },
    gang:{ fight:"叫阿豪一起壓上去逼退對手", person:"叫阿豪往前站一步，替你鎮住場面", puzzle:"叫阿豪直接把卡住的地方撬開", other:"叫阿豪分頭找路", campfire:"讓阿豪先幫忙守著路口" }
  },
  /* 在那位同行者自己的那一幕，被問「在嗎、是誰」 */
  hereSay:{
    bard:["「在這兒。」阿哲抬起頭，撥了一下吉他弦，「你決定好要往哪走了嗎？」","阿哲笑了笑：「我叫阿哲。路還長，這首歌還沒寫完呢。」"],
    hunter:["「在。」陳叔把手電筒光往下壓了壓，「說吧，你打算怎麼走。」","陳叔沒動，只是確認了一下四周：「叫我陳叔就行。別浪費時間。」"],
    thief:["「找我？」小葵從柱子後面探出頭，「先說好，問情報也要分點好處。」","小葵轉著手裡的鑰匙圈：「我是小葵呀。怎麼，想找我搭夥？」"],
    mason:["「在、在這裡。」阿凱連忙站直，差點碰倒手邊的工具袋。","阿凱點點頭：「我是阿凱。你……需要幫忙修什麼嗎？」"],
    gang:["「找我？」阿豪抱起手臂看你一眼，「有話直說。」","阿豪抬了抬下巴：「阿豪。想清楚再開口。」"]
  },
  /* 被問到眼前狀況時的小動作 */
  lookSay:{
    bard:["{n}歪著頭聽了一會兒","{n}的手指在琴弦上停住"],
    hunter:["{n}瞇起眼睛掃了一圈","{n}蹲下來用手電筒照了照地面"],
    thief:["{n}踮腳看了一圈","{n}歪著頭打量了幾秒"],
    mason:["{n}湊近看了很久","{n}用扳手柄輕敲了一下旁邊的牆面"],
    gang:["{n}嗤了一聲","{n}抱著手臂掃了一眼"]
  },
  /* 同行者幫忙之後，結果裡帶上一句同行者的動作 */
  allyDone:{
    bard:{ fight:["阿哲忽然撥出一串急促和弦，對手的動作亂了一拍，正好讓你得手。","阿哲的琴聲被刺耳噪音蓋過去，他護著吉他退回你身後。"],
      other:["阿哲在一旁輕輕哼著，你做起事來穩了不少。","阿哲停下手，跟你一起皺起眉頭。"] },
    hunter:{ fight:["陳叔的強光筆直打在對方臉上，替你收了尾。","手電筒光晃偏了半寸，陳叔低罵一聲重新站穩。"],
      other:["陳叔朝你點了一下頭，算是說你做得對。","陳叔瞇起眼睛，沒多說話，只是往前多走兩步替你警戒。"] },
    thief:{ fight:["小葵從側邊扯了一把，對手一個踉蹌，你順勢壓了上去。","小葵的暗號慢了一步，她閃身退回你身邊，袖子劃了一道口。"],
      other:["小葵吹了聲口哨：「還不賴嘛。」","小葵聳聳肩：「下次換我先上。」"] },
    mason:{ fight:["阿凱用肩膀和扳手頂住了那一下，你從側邊找到了空隙。","阿凱被撞得退了一步，咬著牙又站回你身邊。"],
      other:["阿凱鬆了口氣，點點頭把工具收好。","阿凱搔搔頭，小聲說：「我再想想別的辦法。」"] },
    gang:{ fight:["阿豪從側面狠狠撞了上去，對手瞬間亂了陣腳。","阿豪衝得太急差點吃虧，他罵了一句重新架起防勢。"],
      other:["阿豪咧嘴一笑：「早說嘛。」","阿豪嘖了一聲：「下次別搞這麼麻煩。」"] }
  },
  /* 同行者答應幫忙時說的話 */
  helpSay:{
    bard:["阿哲把吉他抱到身前：「好，這一段交給我。」","阿哲點點頭，輕輕撥了第一個音。"],
    hunter:["陳叔只回了一個字：「好。」手電筒已經亮了起來。","陳叔掃視一圈：「跟緊我。」"],
    thief:["小葵眨眨眼：「這次算你欠我一次喔。」","小葵身形一閃溜到側邊：「等我暗號。」"],
    mason:["阿凱用力點頭：「我試試看。」","阿凱捲起袖子，把扳手握穩在手裡。"],
    gang:["阿豪咧嘴一笑：「早該叫我了。」","阿豪活動了一下肩膀，大步走了上去。"]
  }
};

/* 同行者幫忙時用哪一種行動來結算（效果固定，由規則層算） */
/* 卡片上寫的是什麼動作，就用那個行動結算：卡片文字和結果一定對得上 */
var HELP_ACT = {
  bard:{ fight:"attack", person:"talk", puzzle:"think", other:"think" },
  hunter:{ fight:"attack", person:"talk", puzzle:"search", other:"search" },
  thief:{ fight:"sneak", person:"search", puzzle:"think", other:"sneak" },
  mason:{ fight:"attack", person:"talk", puzzle:"search", other:"move" },
  gang:{ fight:"attack", person:"threaten", puzzle:"move", other:"search" }
};

var ALLY_INTENT = { bard:"talk", hunter:"search", thief:"sneak", mason:"move", gang:"threaten" };

var ALLY_FIGHT = { bard:"attack", hunter:"attack", thief:"sneak", mason:"attack", gang:"attack" };


var Tags = (function(){
  function pick(list, key){ return World.pickFresh(list, key, 99); }
  /* 開場：上一幕的結果怎麼承接到這一幕 */
  function carryOver(prev, st){
    if (!prev || !S) return null;
    var e = null;
    for (var i = S.log.length - 1; i >= 0; i--){ if (S.log[i].type === "check" && S.log[i].skel === prev.skelId){ e = S.log[i]; break; } }
    var refs = World.refusals(), last = refs.length ? refs[refs.length - 1] : null;
    if (last && e && last.skel === prev.skelId && last.turn === e.turn && World.fresh("refc-" + last.turn + last.who)){
      World.mark("refc-" + last.turn + last.who);
      if (last.comp && TAG_TEXT.refusedComp[last.who]) return TAG_TEXT.refusedComp[last.who];
      var pool = TAG_TEXT.refusedPerson[last.stance] || TAG_TEXT.refusedPerson.decline;
      var s = pick(pool, "refp-" + last.stance);
      return s ? s.replace(/\{name\}/g, last.name) : null;
    }
    var joined = null;
    (S.party || []).forEach(function(p){ if (e && p.joined === e.turn) joined = p.id; });
    if (joined && TAG_TEXT.joined[joined] && World.fresh("joined-" + joined)){ World.mark("joined-" + joined); return TAG_TEXT.joined[joined]; }
    return null;
  }
  /* 霧的濃淡：轉換階段時一定說一次；展開期偶爾說；收束期每一幕都說還剩多少路（用字不用數字） */
  function fogLine(st){
    if (!st.stage || S.mode === "tavern") return "";
    var prevStage = World.stageOf(st.act - 1, st.cap);
    if (st.stage === "收束"){
      var k = Math.min(3, st.left);
      if (!World.fresh("fog-end-" + k)) return "";
      World.mark("fog-end-" + k);
      return TAG_TEXT.fog["收束"][k] || "";
    }
    if (st.stage === "開場") return "";
    var changed = prevStage !== st.stage;
    if (!changed && (st.act % 3 !== 0)) return "";
    return pick(TAG_TEXT.fog[st.stage], "fog-" + st.stage) || "";
  }
  /* 同行者在場：依局面挑一個小動作（一幕一句，同一句一趟不重複） */
  function presentLine(st, ev){
    if (!st.party.length) return "";
    var sid = ev && ev.skel ? ev.skel.id : "";
    var ids = st.partyIds.filter(function(id){ return COMP_EVENT[sid] !== id; });
    if (!ids.length) return "";
    var id = ids[st.act % ids.length], g = World.kindGroup(ev);
    var pool = (TAG_TEXT.present[id] || {})[g] || (TAG_TEXT.present[id] || {}).other;
    return pool ? (pick(pool, "pres-" + id + "-" + g) || "") : "";
  }
  /* 收束：一路上的人回到心上（只說一次，只說真的遇過的人） */
  function payoffLine(st){
    if (st.stage !== "收束" || !World.fresh("payoff")) return "";
    var names = [];
    st.met.forEach(function(k){ if (NPCS[k]) names.push(NPCS[k].name); });
    st.gone.forEach(function(g){ names.push(g.name); });
    st.refused.forEach(function(r){ if (r.who !== "guardian" && names.indexOf(r.name) < 0) names.push(r.name); });
    names = names.filter(function(n, i){ return n && names.indexOf(n) === i; }).slice(0, 3);
    if (!names.length) return "";
    World.mark("payoff");
    if (names.length === 1) return "走到這裡，你忽然想起" + names[0] + "。那人現在應該還在霧裡的某個地方。";
    return "走到這裡，一路上的人一個個浮上心頭：" + names.join("、") + "。他們都還在霧裡的某個地方。";
  }
  /* 建議卡：同行者幫忙（只有真的有人同行時才出現） */
  function cards(st, ev){
    var out = [];
    if (!ev || !ev.skel || S.phase !== "event" || !st.party.length) return out;
    var sid = ev.skel.id, g = World.kindGroup(ev);
    if (kindOf(sid) === "trade" || SUPPLY_TRADE[sid]) return out;
    var best = null;
    st.party.forEach(function(p){
      if (COMP_EVENT[sid] === p.id) return;
      var score = (ev.skel.options || []).some(function(o){ return o.attr === p.attr; }) ? 2 : 1;
      if (g === "fight" && (COMPANIONS[p.id] || {}).fight) score += 1;
      if (!best || score > best.score) best = { id:p.id, score:score };
    });
    if (!best) return out;
    var T = TAG_TEXT.help[best.id] || {};
    var text = sid === "campfire" ? T.campfire : (T[g] || T.other);
    if (text) out.push({ tag:"同 行", text:text, fx:"ally:" + best.id });
    return out;
  }
  return { carryOver:carryOver, fogLine:fogLine, presentLine:presentLine, payoffLine:payoffLine, cards:cards };
})();

var SUPPLY_TRADE = { merchant:1, smith:1, hermit:1, dicestall:1 };


/* ---------- 掛上：開場承接、霧、同行者動作 ---------- */
(function(){
  
  registerHookStage("prevConsequence", "story/conditions:prevConsequence#1", 38.000, function(next){
    return function(prev, nextNpcId, R){
    try { var c = Tags.carryOver(prev, World.state()); if (c) return c; } catch (e){}
    return next.apply(this, arguments);
  };
  });
  
  registerHookStage("depthLine", "story/conditions:depthLine#2", 38.001, function(next){
    return function(R, pos){
    var line = next.apply(this, arguments);
    try {
      var st = World.state();
      /* 收束期不再說「走過一半」：和「只剩幾段路」放在一起會互相打架 */
      if (st.stage === "收束") line = line.replace(/(走過一半|路程過半)[^。]*。/g, "");
      var f = Tags.fogLine(st); if (f) line += f;
    } catch (e){}
    return line;
  };
  });
  
  registerHookStage("eventOpening", "story/conditions:eventOpening#3", 38.002, function(next){
    return function(ev){
    var s = next.apply(this, arguments);
    try {
      if (S.mode !== "tavern"){
        var st = World.state();
        /* 回收一路上的人：放在事件描述之前，接在霧的句子後面；正在打的那一幕先不想人 */
        var q = World.kindGroup(ev) !== "fight" ? Tags.payoffLine(st) : "";
        var p = Tags.presentLine(st, ev);
        if (q) s = q + s;
        else if (p) s += p;
      }
    } catch (e){}
    return s;
  };
  });
})();


/* ---------- 收束期不開新支線：新的同行者事件換成不會帶出後續的事件，並把還沒了結的連鎖提前 ---------- */
var PACE_CALM = ["crossroad","lostpack","runes","hollow","bridge","eyrie","belltower","disaster","trap"];

(function(){
  
  registerHookStage("presentEvent", "story/conditions:presentEvent#4", 38.003, function(next){
    return function(){
    try {
      if (S && S.mode !== "tavern"){
        var entry = S.schedule[S.schedIdx], act = S.turnsUsed + 1;
        if (entry && World.stageOf(act) === "收束" && entry.slot === "r"){
          if (S.chains && S.chains.length && S.chains[0].at > S.turnsUsed){
            S.chains[0].at = S.turnsUsed;
            S.log.push({ turn:act, type:"pace", note:"chain-early", skel:S.chains[0].skel });
          } else if (!(S.chains && S.chains.length) && (COMP_EVENT[entry.skel] || entry.skel === "chain_gang")){
            var used = {};
            S.log.forEach(function(e){ if (e.type === "event-start") used[e.skel] = 1; });
            var pool = PACE_CALM.filter(function(id){ return skelById(id) && !used[id]; });
            if (!pool.length) pool = PACE_CALM.filter(function(id){ return skelById(id); });
            var swap = pool[(S.seed ? String(S.seed).length : 0) % pool.length] || pool[0];
            if (swap){
              S.log.push({ turn:act, type:"pace", note:"no-new-branch", from:entry.skel, to:swap });
              S.schedule[S.schedIdx] = { skel:swap, affix:null, npc:null, slot:"r", kind:kindOf(swap) };
            }
          }
        }
      }
    } catch (e){}
    return next.apply(this, arguments);
  };
  });
})();


/* ---------- 同一幕裡不重複同一句套話 ---------- */
var REPEAT_LEADS = ["你把眼前的局面再看一遍：", "你順著他的目光再看一遍：", "眼前的局面還在等你："];

var REPEAT_SHORT = ["局面還是剛才那樣，等你拿主意。", "眼前沒有變，該怎麼做，還是你說了算。", "霧沒有替你決定，事情還擺在那裡。", "你又看了一眼，什麼都沒變。"];

(function(){
  
  registerHookStage("pushStory", "story/conditions:pushStory#5", 38.004, function(next){
    return function(k, t, extra){
    try {
      if (S && (k === "n" || k === "npc") && typeof t === "string" && S.phase === "event" && S.current && S.current.skel){
        var hint = EVENT_HINTS[S.current.skel.id] || "";
        var since = [];
        for (var i = S.story.length - 1; i >= 0; i--){ if (S.story[i].k === "h") break; since.push(String(S.story[i].t || "")); }
        var lead = null;
        REPEAT_LEADS.forEach(function(L){ if (t.indexOf(L) >= 0) lead = L; });
        var seenHint = hint && since.some(function(x){ return x.indexOf(hint) >= 0; });
        var seenLead = lead && since.some(function(x){ return x.indexOf(lead) >= 0; });
        if (lead && hint && t.indexOf(hint) >= 0 && (seenHint || seenLead)){
          var n = since.filter(function(x){ return REPEAT_SHORT.some(function(r){ return x.indexOf(r) >= 0; }); }).length;
          t = t.slice(0, t.indexOf(lead)) + REPEAT_SHORT[(n + S.turnsUsed) % REPEAT_SHORT.length];
        } else if (lead && seenLead){
          t = t.replace(lead, ["你又看了一眼：", "你重新打量眼前：", "你定下心來想："][(since.length) % 3]);
        }
      }
    } catch (e){}
    var r = next.call(this, k, t, extra);
    /* 請同行者幫忙：同行者答應的那句接在玩家那句後面 */
    if (k === "me" && S && S._allySay && S._allySay.me === t){
      var a = S._allySay; S._allySay = null;
      next.call(this, "npc", a.text, { who:a.who });
    }
    return r;
  };
  });
})();


/* ---------- 同行者：叫得出名字的人才會回應；問「身邊有誰」照實回答 ---------- */
var CompanionTalk = (function(){
  var ASK_RE = /(請|讓|叫|拜託|麻煩|要|找|喊)\s*$/;
  var WHO_RE = /(同伴|夥伴|伙伴|同行的|隊友|身邊|旁邊|後面|身後).{0,6}(有誰|是誰|有人|人呢|在嗎|在哪|去哪|還在)|^(有人嗎|誰在那)/;
  function mentioned(text){
    var hits = [];
    Object.keys(COMPANIONS).forEach(function(id){
      var n = COMPANIONS[id].name, i = text.indexOf(n);
      if (i >= 0) hits.push({ id:id, name:n, at:i, asked:ASK_RE.test(text.slice(Math.max(0, i - 3), i)) });
    });
    return hits;
  }
  function absentLine(id, st){
    var n = World.compName(id);
    var r = null; st.refused.forEach(function(x){ if (x.who === id) r = x; });
    if (st.gone.some(function(g){ return g.id === id; }))
      return "你下意識叫了一聲" + n + "——才想起" + n + "早就走了。霧裡沒有人應。";
    if (r) return "你回頭想找" + n + "，才想起" + (r.turn >= S.turnsUsed ? "剛才" : "之前") + "在「" + (r.ev || "路上") + "」，你沒有讓" + n + "跟來。身後只有霧。";
    return "你喊了" + n + "的名字，可你身邊從來沒有這個人。霧把那個名字原封不動還給你。";
  }
  function whoLine(st){
    if (!st.party.length){
      var r = st.justRefused;
      return "你身邊沒有別人，只有自己的影子被霧拉得很長。" + (r && r.comp ? "剛才" + r.name + "本來可以跟來的。" : "");
    }
    var p = st.party.map(function(x){ return x.name + "（" + x.title + "）"; }).join("和");
    return "跟在你身邊的是" + p + "。" + (st.party.length === 1 ? "就這麼一個，可霧裡多一個人，路就沒那麼長。" : "兩個人的腳步聲一前一後，霧裡不算太安靜。");
  }
  /* 回傳 true 表示已經處理完（不花時間） */
  function handle(text, parse){
    if (!S || S.phase === "ended" || S.mode === "tavern" || S.busy) return false;
    if (["event","guardian","interlude"].indexOf(S.phase) < 0) return false;
    var st = World.state(), hits = mentioned(text), isQ = (parse && parse.question) || /[？?]\s*$|嗎\s*$/.test(text);
    if (isQ && WHO_RE.test(text) && !hits.length){
      pushStory("me", text); pushStory("n", whoLine(st));
      S.log.push({ turn:S.turnsUsed + 1, type:"companion-ask", who:"all", party:st.partyIds });
      renderAll(); saveGame(); return true;
    }
    /* 這一幕的主角就是那位同行者（例如弦斷的吟遊者那一幕的洛恩）：人就在眼前，照常交給判讀 */
    var here = S.current && S.current.skel ? COMP_EVENT[S.current.skel.id] : null;
    if (S.current && S.current.skel && S.current.skel.id === "chain_gang") here = "gang";
    /* 在那位同行者自己的那一幕，對著他問話（點名，或用「你」）：由他本人回答，不花時間 */
    if (here && isQ && TAG_TEXT.hereSay[here] && (hits.some(function(h){ return h.id === here; }) || /你/.test(text)) &&
        Stance.judgeText(text).stance === "neutral" && !/(跟|一起|同行|帶|加入|陪|收留|幫)/.test(text)){
      var HC = COMPANIONS[here];
      var presence = /(在嗎|在不在|在哪)/.test(text), ident = /(是誰|是你|叫什麼|你是)/.test(text);
      pushStory("me", text);
      pushStory("npc", presence ? TAG_TEXT.hereSay[here][0] : ident ? TAG_TEXT.hereSay[here][1]
        : HC.lines.ask + "說完，" + HC.name + "看著你，等你決定。", { who:HC.name + " · " + HC.title });
      S.log.push({ turn:S.turnsUsed + 1, type:"companion-here", who:here });
      renderAll(); saveGame(); return true;
    }
    if (!hits.length) return false;
    hits = hits.filter(function(h){ return h.id !== here; });
    if (!hits.length) return false;
    var absent = hits.filter(function(h){ return st.partyIds.indexOf(h.id) < 0; });
    var present = hits.filter(function(h){ return st.partyIds.indexOf(h.id) >= 0; });
    /* 只在叫人、問人的時候處理；「我想起洛恩」這種句子照常交給判讀 */
    if (absent.length && !present.length && (isQ || absent.some(function(h){ return h.asked; }))){
      pushStory("me", text); pushStory("n", absentLine(absent[0].id, st));
      S.log.push({ turn:S.turnsUsed + 1, type:"companion-absent", who:absent[0].id });
      renderAll(); saveGame(); return true;
    }
    if (present.length && isQ && !(parse && parse.intent && !parse.question)){
      var C = COMPANIONS[present[0].id];
      pushStory("me", text);
      /* 問的是同行者自己的事，就說自己的事；問眼前的狀況，就從同行者的角度說這一幕的線索 */
      var personal = /你(是誰|從哪|以前|過去|的事|家|師傅|為什麼|怎麼會)|你自己/.test(text);
      var hint = S.phase === "event" && S.current && S.current.skel ? (EVENT_HINTS[S.current.skel.id] || "") : "";
      hint = hint.split("。")[0]; if (hint) hint += "。";
      var look = World.pickFresh(TAG_TEXT.lookSay[present[0].id] || ["{n}看了一眼"], "look-" + present[0].id, 2) || "{n}看了一眼";
      var said = !personal && hint ? look.replace(/\{n\}/g, C.name) + "：「" + hint + "」" : C.lines.ask;
      pushStory("npc", said, { who:C.name + " · " + C.title });
      S.log.push({ turn:S.turnsUsed + 1, type:"companion-ask", who:present[0].id });
      renderAll(); saveGame(); return true;
    }
    return false;
  }
  /* 「請薩爾…」：有同行者在場的請求 → 交給固定的「同行者幫忙」效果 */
  function allyRequest(text, parse){
    if (!S || S.phase !== "event" || !S.current || !S.current.skel || S.awaiting) return null;
    if (parse && parse.question) return null;
    var st = World.state();
    var h = mentioned(text).filter(function(x){ return x.asked && st.partyIds.indexOf(x.id) >= 0; })[0];
    return h ? h.id : null;
  }
  return { handle:handle, allyRequest:allyRequest, whoLine:whoLine, absentLine:absentLine };
})();


/* ---------- 固定效果清單：建議卡（規則或說書人提議的）只能指到這些效果，結算交給程式 ---------- */
var FX = (function(){
  var LIST = {
    fight:{ intent:"attack", label:"正面動手" }, persuade:{ intent:"talk", label:"交涉說服" },
    sneak:{ intent:"sneak", label:"潛行繞過" }, search:{ intent:"search", label:"觀察搜尋" },
    think:{ intent:"think", label:"想辦法解開" }, help:{ intent:"help", label:"出手幫忙" },
    heal:{ intent:"heal", label:"治療包紮" }, leave:{ intent:"flee", label:"離開" },
    move:{ intent:"move", label:"攀爬搬動" }, trade:{ intent:"trade", label:"交易" }, pray:{ intent:"pray", label:"祈禱" }
  };
  /* 這一幕可以挑的效果（給說書人看，也拿來驗收說書人的回答） */
  function allowed(ev){
    var out = [], sk = ev.skel, g = World.kindGroup(ev), st = World.state();
    (sk.options || []).forEach(function(o, i){
      out.push({ id:"opt" + i, desc:"照事件原本的選項「" + fillSuggestion(o.t) + "」結算" });
    });
    /* 沒有人在場的一幕不給「交涉」：效果要和眼前的東西對得上 */
    var gen = ev.npc || ev.npcId || COMP_EVENT[sk.id] ? ["persuade","search","think","leave"] : ["search","think","move","leave"];
    if (g === "fight") gen = ["fight","sneak","persuade","leave"];
    else if (g === "person") gen = ["persuade","help","search","leave"];
    else if (g === "puzzle") gen = ["think","search","move","leave"];
    if (kindOf(sk.id) === "trade") gen.push("trade");
    if (st.injured && g !== "fight") gen.push("heal");
    gen.forEach(function(k){ out.push({ id:k, desc:LIST[k].label }); });
    st.party.forEach(function(p){ if (COMP_EVENT[sk.id] !== p.id) out.push({ id:"ally:" + p.id, desc:"請同行的" + p.name + "幫忙" }); });
    return out;
  }
  function forcedParse(text, intentId){
    var p = IntentParser.parse(text, { inventory:S.inventory, phase:S.phase });
    p = Object.assign({}, p, { intent:intentId, intents:[{ id:intentId }], question:false, unknown:false, askedAlso:false, rest:false, item:null, _fx:true });
    INTENTS.forEach(function(it){ if (it.id === intentId) p.attr = it.attr; });
    return p;
  }
  /* 執行一個效果。回傳 true 表示已處理 */
  function run(fx, text){
    var ev = S.current;
    if (!ev || !ev.skel || S.phase !== "event" || S.awaiting || S.busy) return false;
    S.log.push({ turn:S.turnsUsed + 1, type:"fx-card", fx:fx, text:String(text).slice(0, 40) });
    var m = /^opt(\d)$/.exec(fx);
    if (m && ev.skel.options[+m[1]]){ $("free-input").value = ""; pushStory("me", text); chooseOption(+m[1]); return true; }
    var a = /^ally:(\w+)$/.exec(fx);
    if (a && COMPANIONS[a[1]] && (S.party || []).some(function(p){ return p.id === a[1]; })) return ally(a[1], text, arguments[2]);
    if (LIST[fx]){ handleFreeInner(text, forcedParse(text, LIST[fx].intent)); return true; }
    return false;
  }
  /* 同行者幫忙：同屬性的選項優先；營火固定是守夜；其他照同行者擅長的行動 */
  function ally(id, text, parse){
    var ev = S.current, sk = ev.skel, C = COMPANIONS[id], g = World.kindGroup(ev);
    var say = World.pickFresh(TAG_TEXT.helpSay[id] || ["「好。」"], "say-" + id, 2) || TAG_TEXT.helpSay[id][0];
    S._allyHelp = { id:id, turn:S.turnsUsed };
    S._allyPend = { id:id, turn:S.turnsUsed, group:World.kindGroup(ev) === "fight" ? "fight" : "other" };
    if (sk.id === "campfire"){
      $("free-input").value = "";
      pushStory("me", text);
      pushStory("npc", say, { who:C.name + " · " + C.title });
      chooseOption(1);
      return true;
    }
    /* 玩家自己寫了具體要同行者做什麼，就照那個動作；只說「幫我」就照同行者擅長、也是卡片上寫的動作 */
    var vague = { talk:1, think:0 }, own = parse && parse.intent && !parse.unknown && !vague[parse.intent] && parse.intent !== "help" ? parse.intent : null;
    var act = own || (HELP_ACT[id] && HELP_ACT[id][g]) || (g === "fight" ? ALLY_FIGHT[id] : ALLY_INTENT[id]);
    S._allySay = { me:stripTags(text).trim(), text:say, who:C.name + " · " + C.title };
    handleFreeInner(text, forcedParse(text, act));
    S._allySay = null;
    return true;
  }
  return { LIST:LIST, allowed:allowed, run:run, forcedParse:forcedParse };
})();


/* ---------- 掛上：建議卡加入條件卡／說書人的提議；點卡片時照效果結算 ---------- */
(function(){
  
  registerHookStage("renderSuggestionCards", "story/conditions:renderSuggestionCards#6", 38.005, function(next){
    return function(cards, label, hint){
    try {
      if (S && S.phase === "event" && S.current && S.current.skel && !S.awaiting && Array.isArray(cards)){
        var sid = S.current.skel.id, sc = S._sceneCards;
        if (sc && sc.turn === S.turnsUsed && sc.skel === sid && sc.cards && sc.cards.length){
          cards = sc.cards.slice();
        } else if (cards === SUGGESTION_SETS[sid]){
          cards = cards.concat(Tags.cards(World.state(), S.current));
        }
        S._fxCards = {};
        cards.forEach(function(c){ if (c.fx) S._fxCards[fillSuggestion(c.text)] = c.fx; });
      }
    } catch (e){}
    return next.call(this, cards, label, hint);
  };
  });
  
  registerHookStage("handleFree", "story/conditions:handleFree#7", 38.006, function(next){
    return function(){
    try {
      var raw = String(($("free-input") || {}).value || "").trim();
      var fx = S && S._fxCards && S._fxCards[raw];
      if (fx && !S.busy && !S.awaiting && !S._listening && FX.run(fx, raw)){ scrollDialogue(); return; }
    } catch (err){ recoverFromError(err); return; }
    return next.apply(this, arguments);
  };
  });
  /* 只是在心裡想、停一下，沒有對任何人或東西出手：不算選了哪個選項，不花回合 */
  var Pause = {
    RE:/^(?:我|我先|我想先|讓我)?(?:在|正在|先)?(?:想事情|想一想|想一下|想想|思考一下|思考|沉思|發呆|琢磨一下|琢磨|盤算一下|盤算|理一理思緒|理一理|理清思緒|靜一靜|冷靜一下|冷靜|深呼吸|喘口氣|讓我想想)(?:一下|一會兒|片刻)?(?:了|吧|看)?$/,
    LINES:["你停下來，讓腦子靜一靜。霧沒有等你，眼前的事還在原地。",
           "你在原地站了一會兒，把剛才的事在心裡過了一遍。",
           "你閉上眼，深吸一口氣。再睜開時，一切還是剛才的樣子。"],
    handle:function(text, parse){
      if (!S || S.phase !== "event" || !S.current || !S.current.skel || S.awaiting) return false;
      var bare = String(text).replace(/[\s，。！？!?…、~～.]/g, "");
      if (!this.RE.test(bare)) return false;
      if (parse && parse.intent && parse.intent !== "think") return false;
      var hint = EVENT_HINTS[S.current.skel.id] || "";
      var parts = hint.split("。").filter(Boolean);
      var opts = parts.length > 1 ? parts[parts.length - 1] + "。" : "";
      var line = World.pickFresh(this.LINES, "pause", 3) || this.LINES[0];
      pushStory("me", text);
      pushStory("n", line + (opts ? "能做的事還是那幾樣：" + opts : ""));
      S.log.push({ turn:S.turnsUsed + 1, type:"pause", input:text });
      renderAll(); saveGame(); return true;
    }
  };
  /* HandleFreePipeline 插槽，順序鍵 38（guard/cat/flow 之內）；
   * next 為管線下一段 handleFreeInnerCore */
  HandleFreePipeline.handleConditions = function(textOverride, parseOverride, next){
    try {
      if (S && !S.busy && !(parseOverride && parseOverride._fx)){
        var text = stripTags(textOverride != null ? textOverride : (($("free-input") || {}).value || "")).trim();
        if (text && !S._rerollPending && !S.levelUpOpen && !S.skillLearnOpen){
          var parse = parseOverride || IntentParser.parse(text, { inventory:S.inventory, phase:S.phase });
          if (!parse.cheat && !parse.modern){
            if (Pause.handle(text, parse)){ $("free-input").value = ""; return; }
            if (CompanionTalk.handle(text, parse)){ $("free-input").value = ""; return; }
            var aid = CompanionTalk.allyRequest(text, parse);
            if (aid && !(parse.intent && ["attack","threaten","flee","advance","yield","trade"].indexOf(parse.intent) >= 0)){
              $("free-input").value = "";
              FX.run("ally:" + aid, text, parse);
              return;
            }
          }
        }
      }
    } catch (err){ recoverFromError(err); return; }
    return next(textOverride, parseOverride);
  };
})();


/* ---------- 說書人：拿到共用狀態與節奏；接上模型時改寫開場並提議行動 ---------- */
(function(){
  /* TellerPipeline 插槽：ctx 補節奏/同行/拒絕紀錄（companions 之後、story 之前） */
  if (typeof TellerPipeline !== "undefined") TellerPipeline.ctxWorld = function(teller, c){
    try {
      if (S && S.mode !== "tavern"){
        var st = World.state();
        c.pace = { act:st.act, of:st.cap, left:st.left, stage:st.stage };
        c.party = st.party.map(function(p){ return p.name + "（" + p.title + "）"; });
        c.absent_companions = Object.keys(COMPANIONS).map(function(k){ return COMPANIONS[k].name; })
          .filter(function(n){ return !st.party.some(function(p){ return p.name === n; }); });
        c.recently_refused = st.refused.slice(-3).map(function(r){ return r.name + "（在「" + (r.ev || "試煉") + "」）"; });
        c.past_choices = st.choices.map(function(x){ return x.ev + "：" + scrubQuoted(x.act).slice(0, 20) + (x.ok ? "（成了）" : "（沒成）"); });
        c.injured = st.injured;
      }
    } catch (e){}
  };
  /* 改寫為主：事件仍由事件庫出；模型寫開場、提議三到四個行動，每個行動指到固定效果清單 */
  Teller.scene = function(ev, entry){
    if (!this.on || !S || S.mode === "tavern" || !ev || !ev.skel || !entry) return;
    if (/[?&]scene=off/.test(location.search)) return;
    var self = this, full = entry.t, turn = S.turnsUsed, sid = ev.skel.id;
    var allowed = FX.allowed(ev);
    var payload = { ctx:this.ctx(), event:{ name:ev.skel.name, opening:String(full).slice(0, 600),
      options:(ev.skel.options || []).map(function(o){ return fillSuggestion(o.t); }), hint:EVENT_HINTS[sid] || "" },
      effects:allowed };
    this._pending.push(entry);
    this._post("scene", payload, 15000).then(function(j){
      self._unpend(entry);
      if (!S || S.turnsUsed !== turn || !S.current || S.current.skel.id !== sid || S.awaiting || S.busy) return;
      var ids = allowed.map(function(a){ return a.id; });
      var cards = (j.options || []).filter(function(o){ return o && ids.indexOf(o.effect) >= 0 && o.text; }).slice(0, 4)
        .map(function(o){ return { tag:FX_TAG(o.effect), text:String(o.text), fx:o.effect }; });
      if (cards.length < 2) return;
      if (entry.t === full && j.opening){ entry.t = j.opening; entry.told = true; }
      S._sceneCards = { turn:turn, skel:sid, cards:cards };
      S.log.push({ turn:turn + 1, type:"teller-scene", opening:!!j.opening, cards:cards.map(function(c){ return c.fx; }) });
      renderAll(); renderEventChoices(); saveGame();
    }).catch(function(){ self._unpend(entry); if (S && S.phase !== "ended") renderAll(); });
  };
  function FX_TAG(fx){
    if (/^ally:/.test(fx)) return "同 行";
    return { fight:"動 手", persuade:"交 涉", sneak:"潛 行", search:"觀 察", think:"思 考", help:"幫 忙", heal:"治 療",
             leave:"離 開", move:"行 動", trade:"交 易", pray:"祈 禱" }[fx] || "行 動";
  }
  
  registerHookStage("presentEvent", "story/conditions:presentEvent#8", 38.007, function(next){
    return function(){
    var r = next.apply(this, arguments);
    try {
      S._sceneCards = null; S._allyPend = null;
      if (Teller.on && S.phase === "event" && S.current){
        var open = null;
        for (var i = S.story.length - 1; i >= 0; i--){
          if (S.story[i].k === "h") break;
          if (S.story[i].k === "n"){ open = S.story[i]; }
        }
        if (open) Teller.scene(S.current, open);
      }
    } catch (e){}
    return r;
  };
  });
})();


/* 同行者幫忙的那一幕：結果裡帶一句同行者的動作（成功或失敗各有說法） */
(function(){
  if (typeof consequenceTail !== "function") return;
  
  registerHookStage("consequenceTail", "story/conditions:consequenceTail#9", 38.008, function(next){
    return function(cfg, outcome){
    var tail = next.apply(this, arguments);
    try {
      var p = S && S._allyPend; S._allyPend = null;
      if (p && TAG_TEXT.allyDone[p.id] && S.turnsUsed - p.turn <= 1){
        var ok = outcome !== "fail" && outcome !== "fumble";
        var line = TAG_TEXT.allyDone[p.id][p.group][ok ? 0 : 1];
        return line + (tail || "");
      }
    } catch (e){}
    return tail;
  };
  });
})();


/* ---------- 結果文字前後一致：前面寫那人走了，後面就不能再寫那人還站在原地 ---------- */
var Coherence = (function(){
  var GONE = /(走了|離開了?|走遠了?|消失在霧裡|沒入霧中|不見了|頭也不回)/;
  var STAY = /(還站在原地|朝你點了?點頭|默默收拾殘局|拉住你|在等你|像在等|陪著你|跟在你身後)/;
  var LEFT_LINE = "那人的背影很快被霧吞沒。你有種感覺，你們還會再碰上。";
  function fix(text){
    var parts = String(text || "").match(/[^。！？]+[。！？」]*/g);
    if (!parts) return text;
    var gone = false, cut = false, out = [];
    parts.forEach(function(p){
      var t = p.trim();
      if (gone && STAY.test(t)){ cut = true; return; }
      out.push(p);
      if (!/^你/.test(t) && GONE.test(t) && !/你(走|離開)/.test(t)) gone = true;
    });
    if (!cut) return text;
    if (out.join("").indexOf(LEFT_LINE) < 0) out.push(LEFT_LINE);
    return out.join("");
  }
  return { fix:fix };
})();

(function(){
  
  registerHookStage("afterResolution", "story/conditions:afterResolution#10", 38.009, function(next){
    return function(){
    var r = next.apply(this, arguments);
    try {
      for (var i = S.story.length - 1; i >= 0 && i >= S.story.length - 6; i--){
        if (S.story[i].k === "res"){ S.story[i].t = Coherence.fix(S.story[i].t); break; }
      }
    } catch (e){}
    return r;
  };
  });
})();
