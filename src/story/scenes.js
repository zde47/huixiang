/* 故事：開場與每區進場，各由這裡一次寫成完整的一段場景。 */


/* ============================================================
   擴充（七十）：開場、每區進場整段重寫
   成因：開場和每區進場原本由好幾層各補一句拼起來——
   召喚頁的主神退去、角色卡欄位、霧裡的家門、規則旁白各是一句，
   每區進場是「霧散開／路在霧裡拐了幾次彎」＋線索＋動作＋題目四層。
   讀起來空間關係沒交代（人在哪裡、霧在哪裡、門在哪裡）、
   動作和結果之間沒有因果，而且每區都用同一個轉場句。
   修法：
   - 開場由 wovenOpening 一次寫完：從主神大廳落進霧裡、霧縫裡遠遠看見
     自家房門、跑過去還沒碰到縫就合上、掌心出現缺角的記號、主神說明
     碎片規則；封存道具、誇口、被劃掉的來歷、上一位旅人寫進同一段場景，
     不再另外接在後面。
   - 每區進場由這裡的表格整段寫成：怎麼走進這一區（第一區接著開場、
     後面的區接著上一區或繞開守護者）、看見線索和你的動作、守護者在哪裡
     出聲、說出題目。各區的轉場和出聲方式都不一樣。
   - 本層排在其他進場補句之後（順序鍵 47.0，最外層），整段覆蓋那一格文字；
     只改文字，不改判定、線索紀錄、證據與流程。
   ============================================================ */

var Scenes = (function(){
  /* 每區：第一區怎麼走進來、後面的區怎麼走進來、線索與動作、守護者出聲 */
  var ENTRY = {
    forest:{
      first:"霧越走越淡，腳下從濕滑的石頭變成鬆軟的苔蘚，灰綠的樹幹一棵棵從白霧裡露出來。你走進了低語森林。",
      later:function(from){ return "離開" + from + "大半天，腳下的路變得鬆軟，一踩就滲出水來。濕土和樹脂的味道越來越重，等你抬起頭，四周已經全是比房子還高的樹。這裡是低語森林。"; },
      clue:"最粗的那棵古樹上，有一枚舊徽章被年輪包住了一半，只露出背面的刻字：「我答應過她，會回來。」你把徽章從樹皮裡摳出來，放進口袋。",
      voice:"古樹的枝頭掛滿了銀鈴。你收回手的時候，所有的鈴一起響了；鈴聲停下，樹幹深處有個低沉的聲音說：「年輪裡那枚碎片，我替它守了很久。要帶走，先答我一句："
    },
    ruins:{
      first:"霧越走越淡，腳下的濕石頭漸漸排成整齊的石板，倒塌的石柱和斷牆一截截從白霧裡露出來。你走進了遺忘遺跡。",
      later:function(from){ return "從" + from + "一路走過來，腳下的土越來越硬，最後變成龜裂的石板。冷石頭和粉塵的味道鑽進鼻子，斷牆一截接一截擋在路邊。這裡是遺忘遺跡。"; },
      clue:"路邊一根石柱的底座有刻字，大半被磨平了，只剩「不是鑰匙」四個字還看得清。你蹲下來，用指腹把那四個字描了一遍。",
      voice:"指尖剛離開石頭，遺跡深處就傳來石塊摩擦的聲音，像是有什麼很重的東西在轉頭。接著是一個乾硬的聲音：「碎片在我手上。你要，就先回答："
    },
    market:{
      first:"霧越走越淡，先聞到的是炭火和香料，接著是吵吵嚷嚷的叫賣聲，一頂頂灰撲撲的帳篷從白霧裡冒出來。你走進了灰燼集市。",
      later:function(from){ return "離開" + from + "沒多久，風裡開始夾著炭火和香料的味道，地上的灰越積越厚。轉過一個彎，眼前擠滿了帳篷和攤子，有人在吆喝，有人在吵價錢。這裡是灰燼集市。"; },
      clue:"集市入口堆著一座灰燼，你一腳踩下去，踢出半張當票。抵押品那一欄寫著：「一段記憶，贖回期限——下一輪。」你把當票上的灰撣掉，折起來收進口袋。",
      voice:"帳篷後面響起天平秤盤碰撞的叮噹聲，一個慢條斯理的聲音跟著說：「想要碎片？我這裡不收金幣，收答案："
    },
    lake:{
      first:"霧越走越淡，腳邊開始有水聲，蘆葦擦過你的衣角。白霧退開時，前面是一片平得看不出波紋的湖。這裡是鏡湖。",
      later:function(from){ return "從" + from + "走出來，路邊的土漸漸變得潮濕，水氣沾濕了衣角。穿過一片蘆葦，前面是一片平得看不出波紋的湖。這裡是鏡湖。"; },
      clue:"湖水清得見底。湖底躺著一面銀鏡，背面朝上，刻著一行字，隔著水也讀得出來：「倒影留下的，是沒說出口的那句。」你把手探進水裡，指尖離鏡背還差一截，那行字跟著水紋晃了一下。",
      voice:"你把手抽回來，湖面上你的倒影卻還伸著手。倒影慢慢把手放下，開口說話，聲音比你自己的低一點：「你要找的碎片，沉在我這邊。先回答我："
    },
    mountain:{
      first:"霧越走越淡，路開始往上爬，腳下的濕石頭換成了碎石。風一陣比一陣大，把最後一層白霧吹散，眼前是兩座山壁夾著的隘口。這裡是碎星山脈。",
      later:function(from){ return "離開" + from + "之後，路一直往上爬。風裡夾著細小的亮屑，刮得臉頰發麻，你爬上最後一段碎石坡，眼前是兩座山壁夾著的隘口。這裡是碎星山脈。"; },
      clue:"隘口的石堆底下壓著一張折了四折的信紙，最上面寫著「給還在等的人」，底下只有一句：「門開的時候，我回頭了。」你把信折好，塞回石堆底下。",
      voice:"頭頂一暗，一隻巨鷹的影子掠過整片山壁。風停了一下，有個聲音從高處壓下來：「碎片在我的巢裡。上山的人，先答我："
    },
    city:{
      first:"霧越走越淡，腳下的石頭開始積水，水一路漫到腳踝。白霧退開時，前面是一座半泡在水裡的城門，城裡隱約有音樂。這裡是沉沒王城。",
      later:function(from){ return "離開" + from + "之後，地勢一路往下，腳下開始積水，走到後來，水已經淹過腳踝。前面是一座半泡在水裡的城門，城裡隱約有宴會的音樂。這裡是沉沒王城。"; },
      clue:"城門邊的石柱上刻著小字：「留下的人，要替離開的人守門。」你把手放在那行字上，石頭冰得發疼。",
      voice:"城裡的音樂停了。一個聲音貼著水面漂過來，從王座廳的方向：「碎片在王座上。進城的人，要先回答我："
    }
  };

  function regionEntry(R, first, from){
    var e = ENTRY[R.id];
    if (!e) return null;
    var arrive;
    if (first || !from) arrive = e.first;
    else {
      var fromName = typeof regionName === "function" ? regionName(from.regionId) : "";
      arrive = (from.kind === "retreat" ? "你繞開了" + (from.guardian || "守護者") + "，那枚碎片沒有拿。" : "") + e.later(fromName || "上一片土地");
    }
    var q = (typeof GUARDIAN_RIDDLE === "object" && GUARDIAN_RIDDLE[R.id]) || "";
    var useRiddle = typeof Proof !== "object" || !Proof.on || Proof.on();
    return arrive + e.clue + (useRiddle && q ? "\n\n" + e.voice + String(q).replace(/^「/, "") : "");
  }

  /* 開場：o = { queue:[名稱], prev:{identity, ending}, cheat, bgCut } */
  function opening(o){
    o = o || {};
    var p1 = o.bgCut
      ? "主神讀完你的名字和來歷，翻頁時，你寫下的幾行字已經被墨塗成一團黑。祂沒有念那幾行，直接合上了書。"
      : "主神讀完你的名字，合上了那本書。";
    p1 += "大廳的燈一盞接一盞暗下去，腳下的石板跟著消失，你往下一沉，又踩到了東西——是一塊濕滑的石頭。你站穩抬頭，大廳已經不在了，四周只剩一片白霧，又濕又冷，貼在臉上。";
    var p2 = "前面的霧忽然往兩邊退開，裂出一道窄縫。縫很深，最裡面是你家的房門，門縫底下透著燈光，跟你每天晚上回家時看到的一樣。你朝那道光跑過去，手已經伸了出去，可是還差好幾步，縫就從兩邊合了起來，門和燈光一起被霧蓋住。你的手停在半空，只抓到一把濕氣。";
    var p3 = "掌心忽然燙了一下。你攤開手，上面多了一枚發紅的記號，圓圓的，邊上缺了三個角。頭頂傳來主神的聲音：「那扇門要三枚碎片才打得開。這片大陸有三塊土地，每塊土地上有一枚碎片，拿到一枚，記號就補上一個角。還有，你在這裡答應的事、說過的謊，霧都會記著。」";
    if (o.cheat) p3 += "停了一下，祂又說：「你寫的那些誇口，我收下了。在這裡沒有人無敵，路得靠你自己的腳走完。」";
    var p4 = "聲音停了。";
    if (o.queue && o.queue.length)
      p4 += "你摸了摸背包，出發前從封存之匣和恩賜天平帶出來的東西都在：" + o.queue.join("、") + "。";
    if (o.prev && o.prev.identity)
      p4 += "霧裡站著一個穿灰袍的人，一直看著你。等你走近，那人只說了一句：「上一個從這裡走進去的，叫" + o.prev.identity +
        (o.prev.ending ? "，走到『" + o.prev.ending + "』就停下了。」" : "。」") + "說完就退回霧裡，看不見了。";
    p4 += "你握緊那隻手，朝霧比較淡的方向走去。";
    return [p1, p2, p3, p4].join("\n\n");
  }

  /* 拿到第幾枚碎片時，掌心記號補上一角；三次各用不同的感覺 */
  var SHARD_MEMORY = [
    "掌心那枚記號燙了起來。你眼前閃過一段不屬於你的畫面：一個女人把外套搭在椅背上，站在門口往外看了很久。畫面散去，記號的第一個缺角補上了。",
    "掌心又燙了一下。這次你什麼也沒看見，只聽見一枝筆在紙上沙沙地寫，寫到最後停住，接著是一滴墨落在紙上的輕響。四周沒有人在寫字。記號的第二個缺角補上了。",
    "掌心最後一次發燙。你背後忽然灌進一陣冷風，像身後有一扇門開著；手心跟著一沉，多了一串鑰匙的重量，冰涼的齒紋硌著皮膚。你回頭，身後只有霧；攤開手，手裡也是空的。記號的最後一個缺角補上了。"
  ];

  return { ENTRY:ENTRY, regionEntry:regionEntry, opening:opening, SHARD_MEMORY:SHARD_MEMORY };
})();


/* 開場一次寫完 */
(function(){
  if (typeof wovenOpening === "function") wovenOpening = function(o){ return Scenes.opening(o); };
  if (typeof Clarity === "object" && Clarity.shardMemory){
    /* 碎片記憶換成三種不同感覺的寫法 */
    Clarity.SHARD_MEMORY_OVERRIDE = Scenes.SHARD_MEMORY;
  }
})();


/* 每區進場整段覆蓋 */
(function(){
  if (typeof presentInterlude !== "function") return;
  registerHookStage("presentInterlude", "story/scenes:presentInterlude#1", 47.000, function(next){
    return function(first){
      var from = S ? S._travelFrom : null;
      var r = next.apply(this, arguments);
      try {
        if (S && S.mode !== "tavern"){
          var R = regionNow(), n = null;
          for (var i = S.story.length - 1; i >= 0; i--){
            if (S.story[i].k === "h"){
              for (var j = i + 1; j < S.story.length; j++) if (S.story[j].k === "n"){ n = S.story[j]; break; }
              break;
            }
          }
          var text = Scenes.regionEntry(R, first, from);
          if (n && text && !n._scene){ n.t = text; n._scene = R.id; renderAll(); saveGame(); }
        }
      } catch (e){}
      return r;
    };
  });
})();


/* 開場頁的舞台：只有霧，看不見第一區的風景和守護者；走進第一區才換成那一區。
   召喚結果頁上方的畫面也一樣只畫霧和旅人。 */
var OpeningStage = (function(){
  function fog(){
    return '<div class="fogscene" aria-hidden="true">' +
      '<div class="fog-layer l1"></div><div class="fog-layer l2"></div><div class="fog-layer l3"></div></div>';
  }
  function on(){ return !!(S && S._openingStage && S.mode !== "tavern"); }
  function render(){
    var scene = $("stage-scene");
    if (!scene) return;
    var playerCls = "actor player enter";
    scene.innerHTML = fog() +
      '<div class="stage-plate">◆ 霧中</div>' +
      '<div class="' + playerCls + '" id="actor-player"><div class="fig">' + playerArt(S.identity) +
      '</div><div class="nameplate">' + esc(identityObj().name) + "</div></div>";
    /* 下一次畫區域舞台時一定重畫 */
    lastStageBaseKey = ""; lastStageKey = "";
  }
  return { fog:fog, on:on, render:render };
})();

(function(){
  if (typeof renderStage === "function"){
    var baseRenderStage = renderStage;
    renderStage = function(){
      if (OpeningStage.on()) return OpeningStage.render();
      return baseRenderStage.apply(this, arguments);
    };
  }
  if (typeof showSummonReveal === "function"){
    var baseSummon = showSummonReveal;
    showSummonReveal = function(){
      var r = baseSummon.apply(this, arguments);
      try {
        if (S && S.mode !== "tavern"){
          var st = $("summon-stage");
          if (st) st.innerHTML = OpeningStage.fog() +
            '<div class="hero"><div class="fig">' + playerArt(S.identity) + "</div></div>";
        }
      } catch (e){}
      return r;
    };
  }
  /* 走進第一區：先關掉霧中舞台，再讓進場畫出那一區 */
  if (typeof presentInterlude === "function"){
    registerHookStage("presentInterlude", "story/scenes:presentInterlude#0", 47.100, function(next){
      return function(){
        if (S) S._openingStage = false;
        return next.apply(this, arguments);
      };
    });
  }
})();
