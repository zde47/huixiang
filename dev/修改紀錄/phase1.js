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
    bard:{ fight:["洛恩把琴往背後一甩，空出來的手摸向靴筒裡的短刀。","洛恩低聲哼起一段急促的調子，像在替你數步子。"],
           puzzle:["洛恩歪著頭看了很久，手指在琴頸上敲出一串細碎的拍子。","洛恩小聲說：「這種東西在歌裡通常分三段，答案藏在第二段。」"],
           person:["洛恩先一步笑了笑，像在替你打招呼。","洛恩把斷弦纏回指上，退半步站到你身側。"],
           other:["洛恩走在你左手邊，琴箱偶爾撞上腰帶，悶悶響一聲。","洛恩沒說話，只是把呼吸放輕了。"] },
    hunter:{ fight:["薩爾已經蹲低身子，箭搭上了弦，獨眼瞇成一條縫。","薩爾舔濕手指試了試風向，往右挪了兩步。"],
           puzzle:["薩爾用刀尖撥開地上的碎石：「看痕跡。東西會說話。」","薩爾的獨眼在那上面停了很久，一個字也沒說。"],
           person:["薩爾站在你身後半步，手沒有離開弓。","薩爾打量對方的鞋底和手掌，比聽對方說話還仔細。"],
           other:["薩爾走在前頭，每隔幾步就停下來聽一聽。","薩爾折斷一根枯枝，聞了聞斷口，又隨手丟了。"] },
    thief:{ fight:["琪可不知什麼時候已經繞到側邊，手裡轉著一把小刀。","琪可壓低聲音：「打不過就跑，我先說好。」"],
           puzzle:["琪可蹲下去拿髮夾戳了戳縫隙：「這種鎖我見過，脾氣很壞。」","琪可嘖了一聲，手指已經在找值錢的地方。"],
           person:["琪可的視線在對方腰間的錢袋上停了一下，又若無其事地移開。","琪可往你身後一縮，小聲說：「你來談，我看著。」"],
           other:["琪可哼著不成調的歌，一路踢著小石子。","琪可翻了翻自己的口袋，又伸手要翻你的，被你瞪了一眼才收手。"] },
    mason:{ fight:["鐸把鑿子握在手裡，指節都白了，還是沒有往後退。","鐸深吸一口氣，站到你身邊：「我……我站這裡。」"],
           puzzle:["鐸把手掌貼上石面，閉著眼摸那些紋路：「師傅說，石頭記得是誰刻的。」","鐸用指甲刮下一點石粉，搓了搓：「不是這一帶的石頭。」"],
           person:["鐸朝對方點了點頭，客氣得有點笨拙。","鐸站在一旁，手一直按著腰間的鑿子。"],
           other:["鐸走得很慢，看見刻過字的石頭就要停一下。","鐸把背包往上提了提，一聲不吭地跟著。"] },
    gang:{ fight:["灰牙咧開缺牙的嘴，往掌心吐了口唾沫：「總算有點事做。」","霧狼幫的人一聲不響地散開，把退路都封住了。"],
           puzzle:["灰牙不耐煩地踢了那東西一腳：「打不開就砸開。」","灰牙蹲在一旁剔牙，等你想出辦法。"],
           person:["灰牙往前站了一步，光是那身狼皮就讓對方的聲音小了一半。","灰牙抱著手臂，像在估這個人值多少錢。"],
           other:["灰牙的人遠遠跟在後頭，霧裡偶爾傳來一聲口哨。","灰牙把狼皮往肩上一甩，嘴裡嘟囔著天氣。"] }
  },
  /* 剛被你拒絕的人：下一幕開頭承接 */
  refusedComp:{
    bard:"洛恩沒有跟上來。走出很遠以後，霧裡還傳來一聲斷弦，然後就安靜了。",
    hunter:"薩爾沒有再開口。你回頭時，那隻獨眼已經轉向另一條路。",
    thief:"身後傳來一聲口哨，聽不出是道別還是嘲笑。琪可沒有追上來，你也沒有回頭。",
    mason:"鐸還站在原地，抱著那把鑿子目送你。霧合攏的時候，他也沒有追上來。",
    gang:"霧狼幫的人在你身後散了，像一群沒等到頭狼的野狗。"
  },
  refusedPerson:{
    decline:["{name}留在身後。你回絕得很客氣，心裡卻還掛著對方那句話沒說完的尾巴。","你沒有接下{name}的事。走了一段，腳步才慢慢恢復原來的快慢。"],
    dismiss:["{name}被你丟在身後。霧很快把人影吃掉，只剩你自己的腳步聲。","你沒有回頭看{name}。路很長，你告訴自己，不是每個人都要停下來。"],
    mock:["{name}最後那個眼神還跟著你。話說出口就收不回來，你知道。","剛才那句帶刺的話，在霧裡繞了一圈又回到你耳邊。"],
    hostile:["你身後很安靜。{name}沒有追上來，這份安靜比被追還難受。","你的手還有點抖。對{name}說的那些話，霧會記得。"]
  },
  joined:{
    bard:"洛恩跟在你身後半步，琴箱一下一下拍著背，腳步和你錯開半拍，還沒走順。",
    hunter:"薩爾不聲不響地走到了前頭，好像這條路本來就該他來探。",
    thief:"琪可一路蹦著走，嘴沒停過，你才發現隊伍裡多一個人原來這麼吵。",
    mason:"鐸背著包袱跟在後面，每走一段就回頭看一眼，像在確認你還在。",
    gang:"霧狼幫的人散在你前後，腳步聲雜亂，倒讓霧裡不那麼冷清了。"
  },
  /* 霧一幕比一幕濃：讓旅人感覺時間在走（不說數字） */
  fog:{
    "展開":["霧比剛進來時濃了一點，回頭已經看不清來路。","你背包的帶子被霧氣浸得發沉。走了這麼久，天色卻一點也沒變。","霧又厚了一層。遠處的回響聽起來，比剛才遠了一些。"],
    "轉折":["你注意到霧變了——不再只是擋路，而是一層層往身上壓，連自己的腳步聲都聽得模糊。","回響在變淡。你喊了一聲，等了很久，才聽見一點點回音。","霧濃到伸手只看得見半截手臂。你知道，時間不會一直等你。"],
    "收束":{ 3:"霧濃得像要把人吞掉。你心裡有數：這段路走完，前面也剩不了多少了。",
             2:"回響已經淡得快聽不見。再走兩段路，霧就要合上了。",
             1:"霧在你身後一寸寸合攏。再一段路，這趟旅程就要闔上了。",
             0:"霧已經貼著你的後頸。這是最後一段路，這一步之後，再沒有下一段。" }
  },
  /* 同行者幫忙：建議卡的文字（依局面） */
  help:{
    bard:{ fight:"請洛恩唱一段亂人心神的調子，趁機出手", person:"請洛恩先開口，替你把話說軟", puzzle:"請洛恩想想歌裡有沒有這樣的謎", other:"請洛恩幫忙，一起想辦法", campfire:"讓洛恩守前半夜，你守後半夜" },
    hunter:{ fight:"請薩爾從側面放箭牽制，你正面迎上", person:"請薩爾盯著對方的手，你來談", puzzle:"請薩爾看看地上的痕跡", other:"請薩爾走在前頭探路", campfire:"讓薩爾守前半夜，你守後半夜" },
    thief:{ fight:"請琪可繞到背後製造混亂", person:"請琪可看看對方有沒有藏著什麼", puzzle:"請琪可用她的髮夾試試看", other:"請琪可先溜過去看看", campfire:"讓琪可守前半夜，你守後半夜" },
    mason:{ fight:"請鐸幫你頂住，你找空隙", person:"請鐸跟對方說說話，他比你老實", puzzle:"請鐸摸摸石頭上的紋路", other:"請鐸幫忙搬開擋路的東西", campfire:"讓鐸守前半夜，你守後半夜" },
    gang:{ fight:"叫灰牙帶人包抄過去", person:"叫灰牙往前站一步，替你壓場", puzzle:"叫灰牙把那東西砸開", other:"叫灰牙的人分頭找路", campfire:"讓灰牙的人輪流守夜" }
  },
  /* 在那位同行者自己的那一幕，被問「在嗎、是誰」 */
  hereSay:{
    bard:["「在這兒。」洛恩抬起頭，斷弦在指間晃了晃，「你決定好要往哪裡走了嗎？」","洛恩笑了笑：「就是我。路還長，我的歌也還沒寫完。」"],
    hunter:["「在。」薩爾的獨眼轉過來，「說吧，你要怎樣。」","薩爾沒動，只是把弓往身後挪了挪：「是我。別浪費時間。」"],
    thief:["「找我？」琪可從石頭後探出頭，「先說好，問話也要收錢。」","琪可轉著手裡的髮夾：「是我呀。怎麼，捨不得走？」"],
    mason:["「在、在這裡。」鐸連忙站直，鑿子差點掉在地上。","鐸點點頭：「是我。你……需要幫忙嗎？」"],
    gang:["「找老子？」灰牙咧開缺了門牙的嘴，「說。」","灰牙抱著手臂：「就是我。想清楚再開口。」"]
  },
  /* 被問到眼前狀況時的小動作 */
  lookSay:{
    bard:["{n}歪著頭聽了一會兒","{n}的手指在弦上停住"],
    hunter:["{n}的獨眼瞇了起來","{n}蹲下來摸了摸地面"],
    thief:["{n}踮腳看了一圈","{n}把髮夾咬在嘴裡想了想"],
    mason:["{n}湊近看了很久","{n}用鑿子柄敲了敲旁邊的石頭"],
    gang:["{n}嗤了一聲","{n}抱著手臂掃了一眼"]
  },
  /* 同行者幫忙之後，結果裡帶上一句同行者的動作 */
  allyDone:{
    bard:{ fight:["洛恩的調子一轉，對手的動作亂了一拍，正好讓你得手。","洛恩的琴聲被吼聲蓋了過去，他抱緊琴，退到你身後。"],
      other:["洛恩在一旁輕輕哼著，你做起事來穩了不少。","洛恩停下撥弦的手，跟你一起皺起眉頭。"] },
    hunter:{ fight:["薩爾的箭從側面釘下來，替你收了尾。","薩爾的箭偏了半寸，他低罵一聲，又搭上一支。"],
      other:["薩爾朝你點了一下頭，算是說你做得對。","薩爾的獨眼瞇起來，什麼也沒說，只是往前多走兩步替你看著。"] },
    thief:{ fight:["琪可從背後扯了一把，對手一個踉蹌，你順勢壓了上去。","琪可的信號晚了一步，她從霧裡鑽回來，臉上多了一道擦傷。"],
      other:["琪可吹了聲口哨：「還不賴嘛。」","琪可聳聳肩：「下次換我先上。」"] },
    mason:{ fight:["鐸用肩膀頂住了那一下，你從他身側找到空隙。","鐸被撞得退了一步，咬著牙又站回你身邊。"],
      other:["鐸摸著下巴，像要把這一幕刻進心裡。","鐸搔搔頭，小聲說：「我再想想。」"] },
    gang:{ fight:["灰牙的人從兩翼包上來，對手很快就沒了退路。","灰牙的人散得太開，被衝亂了陣腳，灰牙罵了一句。"],
      other:["灰牙咧嘴一笑：「早說嘛。」","灰牙啐了一口：「這種事別再找我。」"] }
  },
  /* 同行者答應幫忙時說的話 */
  helpSay:{
    bard:["洛恩把琴轉到身前：「好，這一段交給我。」","洛恩點點頭，撥了第一個音。"],
    hunter:["薩爾只回了一個字：「好。」箭已經離了弦袋。","薩爾的獨眼掃了一圈：「跟緊。」"],
    thief:["琪可眨眨眼：「這次算你欠我。」","琪可已經不見了，只留下一句：「等我信號。」"],
    mason:["鐸用力點頭：「我試試看。」","鐸捲起袖子，鑿子在手裡轉了半圈。"],
    gang:["灰牙咧嘴一笑：「早該叫我了。」","灰牙一揮手，霧狼幫的人就動了。"]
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
    st.met.forEach(function(k){ names.push(NPCS[k].name); });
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
  var pc = prevConsequence;
  prevConsequence = function(prev, nextNpcId, R){
    try { var c = Tags.carryOver(prev, World.state()); if (c) return c; } catch (e){}
    return pc.apply(this, arguments);
  };
  var dl = depthLine;
  depthLine = function(R, pos){
    var line = dl.apply(this, arguments);
    try {
      var st = World.state();
      /* 收束期不再說「走過一半」：和「只剩幾段路」放在一起會互相打架 */
      if (st.stage === "收束") line = line.replace(/(走過一半|路程過半)[^。]*。/g, "");
      var f = Tags.fogLine(st); if (f) line += f;
    } catch (e){}
    return line;
  };
  var eo = eventOpening;
  eventOpening = function(ev){
    var s = eo.apply(this, arguments);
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
})();

/* ---------- 收束期不開新支線：新的同行者事件換成不會帶出後續的事件，並把還沒了結的連鎖提前 ---------- */
var PACE_CALM = ["crossroad","lostpack","runes","hollow","bridge","eyrie","belltower","disaster","trap"];
(function(){
  var pe = presentEvent;
  presentEvent = function(){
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
    return pe.apply(this, arguments);
  };
})();

/* ---------- 同一幕裡不重複同一句套話 ---------- */
var REPEAT_LEADS = ["你把眼前的局面再看一遍：", "你順著他的目光再看一遍：", "眼前的局面還在等你："];
var REPEAT_SHORT = ["局面還是剛才那樣，等你拿主意。", "眼前沒有變，該怎麼做，還是你說了算。", "霧沒有替你決定，事情還擺在那裡。", "你又看了一眼，什麼都沒變。"];
(function(){
  var ps = pushStory;
  pushStory = function(k, t, extra){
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
    var r = ps.call(this, k, t, extra);
    /* 請同行者幫忙：同行者答應的那句接在玩家那句後面 */
    if (k === "me" && S && S._allySay && S._allySay.me === t){
      var a = S._allySay; S._allySay = null;
      ps.call(this, "npc", a.text, { who:a.who });
    }
    return r;
  };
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
  var rsc = renderSuggestionCards;
  renderSuggestionCards = function(cards, label, hint){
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
    return rsc.call(this, cards, label, hint);
  };
  var hf = handleFree;
  handleFree = function(){
    try {
      var raw = String(($("free-input") || {}).value || "").trim();
      var fx = S && S._fxCards && S._fxCards[raw];
      if (fx && !S.busy && !S.awaiting && !S._listening && FX.run(fx, raw)){ scrollDialogue(); return; }
    } catch (err){ recoverFromError(err); return; }
    return hf.apply(this, arguments);
  };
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
  var hfi = handleFreeInner;
  handleFreeInner = function(textOverride, parseOverride){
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
    return hfi.apply(this, arguments);
  };
})();

/* ---------- 說書人：拿到共用狀態與節奏；接上模型時改寫開場並提議行動 ---------- */
(function(){
  var tc = Teller.ctx;
  Teller.ctx = function(){
    var c = tc.apply(this, arguments);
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
    return c;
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
  var pe = presentEvent;
  presentEvent = function(){
    var r = pe.apply(this, arguments);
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
})();

/* 同行者幫忙的那一幕：結果裡帶一句同行者的動作（成功或失敗各有說法） */
(function(){
  if (typeof consequenceTail !== "function") return;
  var ct = consequenceTail;
  consequenceTail = function(cfg, outcome){
    var tail = ct.apply(this, arguments);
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
  var ar = afterResolution;
  afterResolution = function(){
    var r = ar.apply(this, arguments);
    try {
      for (var i = S.story.length - 1; i >= 0 && i >= S.story.length - 6; i--){
        if (S.story[i].k === "res"){ S.story[i].t = Coherence.fix(S.story[i].t); break; }
      }
    } catch (e){}
    return r;
  };
})();

/* ---------- 權柄之座（組員建議）：自創權柄進技能庫、已選可放回、改寫願望保留原文、技能庫可刪除、自創後清空 ---------- */
(function(){
  if (typeof openAuthority !== "function" || typeof authAction !== "function") return;
  var DRAFT = null, DEL = null, LIB_MAX = 12;
  function lib(t){
    t.customLib = t.customLib || [];
    /* 舊存檔：以前自創後直接帶在身上的權柄，補進技能庫，放回去也不會不見 */
    (t.skills || []).forEach(function(sk){
      if (sk.custom && !t.customLib.some(function(x){ return x.id === sk.id; })) t.customLib.push(JSON.parse(JSON.stringify(sk)));
    });
    return t.customLib;
  }
  function attrTxt(a){ return a === "all" ? "任意" : ATTR_NAME[a]; }
  function card(sk, pts, custom){
    var dis = pts ? "" : " disabled";
    var h = "<div class='auth-libcard'><button type='button' class='lvl-card sys-btn' data-sys='auth-lib' data-arg='" + esc(sk.id) + "'" + dis + ">" +
      "<span class='kind'>" + (custom ? "自 創" : "技 能 庫") + "</span><span class='mark'>" + esc(sk.icon || "✦") + "</span>" +
      "<span class='name'>" + esc(sk.name) + "</span><span class='desc'>" + esc(sk.desc || "") + "<br />" +
      attrTxt(sk.attr) + "判定 +" + sk.bonus + " · " + (sk.maxUses || sk.uses) + " 次 · 冷卻 " + sk.cooldown + " 幕" +
      (sk.debuff ? "<br />代價：" + esc(sk.debuff) : "") + "</span></button>";
    if (custom){
      h += DEL === sk.id
        ? "<div class='auth-del'><button type='button' class='btn ghost sys-btn' data-sys='auth-delok' data-arg='" + esc(sk.id) + "'>確定抹去〈" + esc(sk.name) + "〉</button>" +
          "<button type='button' class='btn ghost sys-btn' data-sys='auth-delno'>留著</button></div>"
        : "<div class='auth-del'><button type='button' class='btn ghost sys-btn' data-sys='auth-del' data-arg='" + esc(sk.id) + "'>從技能庫抹去</button></div>";
    }
    return h + "</div>";
  }
  openAuthority = function(){
    var m = loadMeta(), t = activeTraveler(m);
    var h = "<span class='locked-kicker'>權 柄 之 座 · 主 神 賦 予</span><p class='locked-oracle'>「走得越遠，我給得越多。」</p>";
    if (!t){
      h += sysNote("眾魂之座還沒有旅人。先走一趟試煉，讓霧記下你的名字，再回來領權柄。");
      openHomeModal("權柄之座", h); bindModalButtons(); return;
    }
    var before = JSON.stringify(t.customLib || null), L = lib(t);
    if (JSON.stringify(L) !== before) saveMeta(m);
    if (AUTH_V){ h += authReportHtml(AUTH_V.v, t, AUTH_V.trades); openHomeModal("權柄之座", h); bindModalButtons(); return; }
    var pts = authorityPoints(t), owned = t.skills || [];
    h += sysNote("旅人每升 2 級，主神多給一份權柄。從技能庫挑選帶在身上；放回技能庫就能換一份。帶在身上的權柄跟著這位旅人進每一趟試煉，開局時次數回滿。" +
      "目前旅人 <b>" + esc(t.name) + "</b> Lv." + (t.level || 1) + "，還能挑 <b>" + pts + "</b> 份。");
    h += "<div class='sys-row'><span class='sys-shop-main'><b>帶在身上的權柄</b><br /><small>" +
      (owned.length ? owned.map(function(sk){
        return esc((sk.icon || "✦") + " " + sk.name) + "（" + attrTxt(sk.attr) + " +" + sk.bonus + " · " + (sk.maxUses || sk.uses) + " 次 · 冷卻 " + sk.cooldown + "）" +
          " <button type='button' class='btn ghost sys-btn auth-unpick' data-sys='auth-unpick' data-arg='" + esc(sk.id) + "'>放回技能庫</button>";
      }).join("<br />") : "還沒有。") + "</small></span></div>";
    if (!pts && owned.length >= Math.floor((t.level || 1) / 2)){
      h += sysNote("下一份權柄在 Lv." + ((Math.floor((t.level || 1) / 2) + 1) * 2) + "。想換一份，先把身上的放回技能庫。");
    }
    var ids = owned.map(function(x){ return x.id; });
    var base = SKILL_LIBRARY.filter(function(x){ return ids.indexOf(x.id) < 0; });
    var mine = L.filter(function(x){ return ids.indexOf(x.id) < 0; });
    h += "<p class='sys-note'><b>技能庫</b>：" + (pts ? "挑一份帶在身上。" : "現在沒有空位，先放回一份才能挑。") + "</p><div class='lvl-grid'>" +
      base.map(function(sk){ return card(sk, pts, false); }).join("") + mine.map(function(sk){ return card(sk, pts, true); }).join("") + "</div>";
    var d = DRAFT || { name:"", desc:"" };
    h += "<div class='skill-form'><b>自創權柄</b>" +
      "<label for='auth-name'>技能名稱</label><input id='auth-name' type='text' maxlength='16' autocomplete='off' placeholder='例如：讀心術' value='" + esc(d.name) + "' />" +
      "<label for='auth-desc'>技能描述（寫清楚它能做什麼）</label><textarea id='auth-desc' maxlength='120' placeholder='例如：能讀取所有人的心思，隨時使用'>" + esc(d.desc) + "</textarea>" +
      "<div style='margin-top:10px'><button type='button' class='btn sys-btn' data-sys='auth-eval'>交給主神裁定</button></div>" +
      "<p class='sys-note'>主神秤過之後，這份權柄會放進技能庫，再從技能庫挑選帶上。太重的願望會被削弱或封印，你也可以自己提出代價換更強。</p></div>";
    openHomeModal("權柄之座", h); bindModalButtons();
  };
  var old = authAction;
  authAction = function(act, arg){
    var m = loadMeta(), t = activeTraveler(m);
    if (!t){ openAuthority(); return; }
    var L = lib(t);
    if (act === "auth-lib"){
      if (!authorityPoints(t)){ toast("現在沒有空位，先把身上的權柄放回技能庫。"); return; }
      var c = L.filter(function(x){ return x.id === arg; })[0];
      if (!c) return old(act, arg);
      if ((t.skills || []).some(function(x){ return x.id === c.id; })) return;
      var sk = JSON.parse(JSON.stringify(c)); sk.uses = sk.maxUses || sk.uses; sk.cdUntil = 0;
      t.skills = t.skills || []; t.skills.push(sk);
      t.grown = true; saveMeta(m); openAuthority(); refreshHallSystems();
      toast("你把權柄〈" + sk.name + "〉帶在身上。"); return;
    }
    if (act === "auth-unpick"){
      var s = (t.skills || []).filter(function(x){ return x.id === arg; })[0];
      if (!s) return;
      t.skills = t.skills.filter(function(x){ return x.id !== arg; });
      saveMeta(m); openAuthority(); refreshHallSystems();
      toast("〈" + s.name + "〉放回了技能庫。"); return;
    }
    if (act === "auth-del"){ DEL = arg; openAuthority(); return; }
    if (act === "auth-delno"){ DEL = null; openAuthority(); return; }
    if (act === "auth-delok"){
      var g = L.filter(function(x){ return x.id === arg; })[0];
      DEL = null;
      if (!g || (t.skills || []).some(function(x){ return x.id === arg; })){ openAuthority(); return; }
      t.customLib = L.filter(function(x){ return x.id !== arg; });
      saveMeta(m); openAuthority();
      toast("〈" + g.name + "〉從技能庫抹去了。"); return;
    }
    if (act === "auth-eval"){
      var name = stripTags(($("auth-name") || {}).value || "").trim();
      var desc = stripTags(($("auth-desc") || {}).value || "").trim();
      DRAFT = { name:name, desc:desc };
      if (!name || !desc){ toast("先寫下技能名稱與描述，主神才能裁定。"); return; }
      if (L.length >= LIB_MAX){ toast("技能庫已經放滿了，先抹去一份自創權柄。"); return; }
      AUTH_V = { v:SkillEvaluator.evaluate(name, desc, t.level || 1), trades:[] };
      openAuthority(); return;
    }
    if (act === "auth-back"){
      if (AUTH_V && AUTH_V.v) DRAFT = { name:AUTH_V.v.originalName || (DRAFT && DRAFT.name) || "", desc:AUTH_V.v.desc || (DRAFT && DRAFT.desc) || "" };
      AUTH_V = null; openAuthority(); return;
    }
    if (act === "auth-accept" && AUTH_V){
      var v = AUTH_V.v, k = authApplyTrades(v, AUTH_V.trades);
      L.push({ id:"custom-" + Date.now(), name:v.name, icon:"✦", attr:v.attr, bonus:k.bonus,
        uses:k.uses, maxUses:k.uses, cooldown:k.cooldown, cdUntil:0, desc:v.desc, debuff:k.debuff,
        effect:v.effect || null, custom:true, verdict:{ requested:v.requested, maxBonus:v.maxBonus, seals:v.seals, trades:AUTH_V.trades.slice() } });
      t.customLib = L; AUTH_V = null; DRAFT = null; saveMeta(m); openAuthority(); refreshHallSystems();
      toast("〈" + v.name + "〉放進了技能庫。"); return;
    }
    return old(act, arg);
  };
})();
(function(){
  try {
    var st = document.createElement("style");
    st.textContent = ".auth-libcard{display:flex;flex-direction:column;gap:5px}.auth-libcard .lvl-card{width:100%}" +
      ".auth-libcard .lvl-card[disabled]{opacity:.55;cursor:default}.auth-del{display:flex;gap:4px;flex-wrap:wrap}" +
      ".auth-del .btn{flex:1;font-size:12px;padding:5px 6px;min-height:0}.auth-unpick{font-size:12px;padding:3px 8px;margin:2px 0 4px;min-height:0}";
    document.head.appendChild(st);
  } catch (e){}
})();

/* ============================================================
   舞台人像：圖依角色本身的身分來挑。
   人像圖（落難旅人、魔物、同伴、NPC）只在身分對得上時才用；
   對不上時改用那個角色自己的人像，沒有就用中性的場景圖（所在區域），不放錯的人。
   身分先查事件表，表裡沒有的（之後新增或由模型寫出的事件）依名牌文字推斷，推不出來一律當作場景。
   ============================================================ */
var ActorArt = (function(){
  var COMP_ART = { bard:"bard", hunter:"hunter", thief:"rogue", mason:"smith" };
  /* 事件 → 身分。lone＝路邊落單的旅人（旅人圖畫的就是這種人）；person＝其他單一人物；group＝一群人；
     beast＝四足的野獸；animal＝不具敵意的小動物；comp:X＝同伴；npc:X＝固定登場人物；thing＝東西、異物 */
  var ID = {
    traveler:"lone", courier:"lone", qherb5:"lone", chain_grateful:"lone", chain_amends:"lone",
    ferry:"person", qslime1:"person", qletter1:"person", qletter3:"person", qletter6:"person", qcat6:"person",
    chain_faction3:"person", smith:"person", hermit:"person",
    merchant:"vendor", dicestall:"vendor", qherb1:"vendor", qherb6:"vendor",
    pilgrims:"group", bandits:"group", chain_revenge:"group", chain_gang:"group", chain_faction2:"group", chain_liar3:"group",
    comp_bard:"comp:bard", comp_hunter:"comp:hunter", comp_thief:"comp:thief", comp_mason:"comp:mason",
    echo:"npc:nova", chain_echo2:"npc:nova", chain_liar2:"npc:current", liar:"npc:current",
    wolves:"beast", qcat5:"animal",
    qcat3:"animal", qcat4:"animal", eyrie:"animal", qherb4:"animal",
    qslime3:"thing", qslime4:"thing", qslime6:"thing", revenant:"thing"
  };
  /* 每張人像圖畫的是哪一種身分；場景圖（陷阱、祭壇、岔路、貨攤、區域風景……）對任何身分都不算放錯 */
  var DEPICTS = { "ev.traveler":"lone", "ev.monster":"beast", "ev.stall":"vendor" };
  function nameIdentity(label){
    var t = String(label || "");
    var found = null;
    Object.keys(COMPANIONS).forEach(function(k){ if (!found && t.indexOf(COMPANIONS[k].name) >= 0) found = "comp:" + k; });
    if (found) return found;
    if (typeof NPCS !== "undefined") Object.keys(NPCS).forEach(function(k){ if (!found && NPCS[k].name && t.indexOf(NPCS[k].name) >= 0) found = "npc:" + k; });
    if (found) return found;
    if (/狼|獸/.test(t)) return "beast";
    if (/貓|狗|犬|鷹|鳥|雛|鹿|兔|羊|馬|魚|蛇|鼠|蜂|蟲|煤球/.test(t)) return "animal";
    if (/們|群|隊|一排|兩邊|幫|眾/.test(t)) return "group";
    if (/落難|旅人|旅者/.test(t)) return "lone";
    if (/人|者|婆|翁|師|夫|匠|差|兵|商|販|客|女|男|孩|騎士|王|使/.test(t)) return "person";
    return "thing";
  }
  function identityOf(id, label){
    if (id === "ambush"){ var R = regionNow(); return nameIdentity(R.creature); }
    return ID[id] || nameIdentity(label);
  }
  var REV = null;
  function artKey(html){
    if (!REV){
      REV = {};
      ["ev", "npc", "char"].forEach(function(g){ Object.keys(ART[g] || {}).forEach(function(k){ REV[ART[g][k]] = g + "." + k; }); });
    }
    var m = /src="([^"]+)"/.exec(html || "");
    return m ? (REV[m[1]] || "scene") : "scene";
  }
  function isFigure(key){ return !!DEPICTS[key] || /^(char|npc)\./.test(key); }
  function neutral(regionId){ return artImg(ART.bg(regionId || "forest")); }
  /* 依身分給出應放的圖；回傳 null 表示原本的圖可以留著 */
  function fix(identity, key, regionId, npcId){
    var want = null;
    if (identity.indexOf("comp:") === 0){
      var ck = COMP_ART[identity.slice(5)];
      if (ck && ART.char[ck] && !(S && S.identity === ck)) want = "char." + ck;
      else want = "neutral";
    } else if (identity.indexOf("npc:") === 0){
      var nk = identity.slice(4);
      if (nk === "current") nk = npcId || "";
      want = (nk && ART.npc[nk]) ? "npc." + nk : (isFigure(key) && key.indexOf("npc.") === 0 ? null : "neutral");
      if (want === null) return null;
    } else if (isFigure(key)){
      if (DEPICTS[key] === identity) return null;
      want = (identity === "beast") ? "beast" : "neutral";
    } else return null; /* 場景圖：不會放錯人 */
    if (want === key) return null;
    if (want === "beast") return monsterArt(regionId);
    if (want === "neutral") return neutral(regionId);
    var g = want.split(".");
    return artImg(ART[g[0]][g[1]]);
  }
  return { identityOf:identityOf, nameIdentity:nameIdentity, artKey:artKey, fix:fix, neutral:neutral };
})();
(function(){
  var prevActor = actorForState;
  actorForState = function(){
    var a = prevActor.apply(this, arguments);
    try {
      if (!(S && S.phase === "event" && S.current && S.current.skel)) return a;
      var sk = S.current.skel, R = regionNow();
      /* 霧狼群、披甲的殘兵這類有自己名字的對手，名牌用自己的名字，不用區域魔物名 */
      if (a.kind === "monster" && sk.id !== "ambush" && sk.actorLabel && !sk.quest) a.label = sk.actorLabel;
      /* 已經放上固定登場人物的人像（例如莉姆的貨攤）時，身分就是那個人 */
      var identity = a.npcId ? "npc:" + a.npcId : ActorArt.identityOf(sk.id, a.label);
      var html = ActorArt.fix(identity, ActorArt.artKey(a.html), R.id, S.current.npcId);
      /* 遺跡區的魔物原本一律換成機關圖；只有遺跡自己的機關傀儡該用它，霧狼、殘兵這類照身分挑 */
      if (!html && a.kind === "monster" && sk.id !== "ambush" && ActorArt.artKey(a.html) === "ev.trap")
        html = identity === "beast" ? monsterArt(R.id) : ActorArt.neutral(R.id);
      if (html){ a.html = html; a.key = (a.key || "") + "-id"; }
      a.identity = identity;
    } catch (e){}
    return a;
  };
  /* 圖鑑同一套規則 */
  try {
    codexFoeList = function(){
      return REGIONS.map(function(r){
        var idt = ActorArt.nameIdentity(r.creature);
        return { id:"cr_" + r.id, name:r.creature, desc:r.name + "的魔物",
          art:r.id === "ruins" ? propArt("trap", r.id) : (idt === "beast" ? monsterArt(r.id) : ActorArt.neutral(r.id)) };
      }).concat(CODEX_FOE_SKELS.filter(function(id){ return skelById(id); }).map(function(id){
        var base = propArt(EVENT_ACTOR[id] || "scene"), fixed = ActorArt.fix(ActorArt.identityOf(id, CODEX_FOE_NAME[id]), ActorArt.artKey(base), skelById(id).region, null);
        return { id:id, name:CODEX_FOE_NAME[id] || skelById(id).name, desc:skelById(id).name, art:fixed || base };
      }));
    };
    var prevSide = codexSideList;
    codexSideList = function(){
      return prevSide.apply(this, arguments).map(function(it){
        var sk = skelById(it.id); if (!sk) return it;
        var fixed = ActorArt.fix(ActorArt.identityOf(it.id, sk.actorLabel || sk.name), ActorArt.artKey(it.art), sk.region, null);
        if (fixed) it.art = fixed;
        return it;
      });
    };
  } catch (e){}
})();

/* 「走過一半」指的是這一區的路，不是整趟旅程；第 4 幕就說「路程過半」會讓人以為快結束了，把區域名字說出來 */
(function(){
  var prevDepth = depthLine;
  depthLine = function(R, pos){
    var line = prevDepth.apply(this, arguments);
    try {
      var nm = (R && R.name) || "這一帶";
      line = line.replace(/^走過一半，/, nm + "已經走過一半，").replace(/^路程過半，/, nm + "的路走了一半，");
    } catch (e){}
    return line;
  };
})();

/* ---------- 「沒了結的事」找上門的是同一個人：名牌、人像、稱呼都跟著原本那個人；
   失敗時說「你們還會再碰上」只在真的排了重逢時才說，收束期不再排新的重逢 ---------- */
var REUNION_PROMISE = "這件事沒能了結。那人勉強朝你點了點頭，眼神裡卻有什麼暗了下去——你有種感覺，你們還會再碰上。";
var REUNION_QUIET = "這件事沒能了結。那人勉強朝你點了點頭，轉身走進霧裡，沒有再回頭。";
(function(){
  var qc = queueChain;
  queueChain = function(skel, foe, from, delay, npc){
    var r = qc.apply(this, arguments);
    try {
      if (skel === "chain_amends" && S && S.phase === "event" && S.current && S.current.skel && S.current.skel.id === from){
        var c = null;
        S.chains.forEach(function(x){ if (x.skel === "chain_amends" && x.from === from) c = x; });
        if (c){
          if (World.stageOf(S.turnsUsed + 1) === "收束"){
            S.chains.splice(S.chains.indexOf(c), 1);
            S.log.push({ turn:S.turnsUsed, type:"pace", note:"no-new-reunion", skel:from });
          } else {
            var a = actorForState() || {};
            var label = String(a.label || ""), name = label.split(" · ")[0];
            var named = / · /.test(label) || !!a.npcId || /^comp:|^npc:/.test(a.identity || "");
            S._amendsWho = S._amendsWho || {};
            S._amendsWho[from] = { label:label, identity:a.identity || "lone", npcId:a.npcId || S.current.npcId || null };
            c.foe = named ? name + "。上回那件事，你們沒能了結" : "上回遇見的" + (name || "那個人") + "。那件事，你們沒能了結";
          }
        }
      }
    } catch (e){}
    return r;
  };
  var ar = afterResolution;
  afterResolution = function(){
    var n0 = S && S.story ? S.story.length : 0;
    var r = ar.apply(this, arguments);
    try {
      var e = S && S.log[S.log.length - 1], sid = e && e.skel;
      var queued = !!(sid && S.chains && S.chains.some(function(c){ return c.skel === "chain_amends" && c.from === sid; }));
      for (var i = S.story.length - 1; i >= Math.max(0, n0 - 2); i--){
        var s = S.story[i];
        if (s && s.k === "res" && typeof s.t === "string" && s.t.indexOf(REUNION_PROMISE) >= 0 && !queued)
          s.t = s.t.replace(REUNION_PROMISE, REUNION_QUIET);
      }
    } catch (err){}
    return r;
  };
  /* 重逢那一幕：名牌與人像用原本那個人 */
  var af = actorForState;
  actorForState = function(){
    var a = af.apply(this, arguments);
    try {
      if (S && S.phase === "event" && S.current && S.current.skel && S.current.skel.id === "chain_amends"){
        var from = null;
        for (var i = S.log.length - 1; i >= 0; i--){ if (S.log[i].type === "chain" && S.log[i].skel === "chain_amends"){ from = S.log[i].from; break; } }
        var who = from && S._amendsWho && S._amendsWho[from];
        if (who){
          var R = regionNow(), html = null, id = who.identity || "lone";
          html = ActorArt.fix(id, ActorArt.artKey(a.html), R.id, who.npcId);
          if (html){ a.html = html; a.key = (a.key || "") + "-who"; }
          if (who.label) a.label = who.label;
          a.identity = id;
        }
      }
    } catch (e){}
    return a;
  };
})();
