/* 故事：開場瘦身、結果咬合與空答案守衛。 */



/* ============================================================
   擴充（四十九）：文本流暢修正（文案／拼接層）
   成因：開場公式五六句同序、資訊重複三層、旁白代講、結果補句
   多池疊加、泡泡填充且慢一幕。修法不是逐幕改字，而是改組裝規則：
   一、幕開場只留一至兩句過場＋事件本身，目標／霧／趕路不再每幕重申；
   二、首次出場名號併入描述，泡泡台詞併入正文，不再三重登場
       （四十五「實際呈現才算見過」不變：名號仍在開場文字裡呈現）；
   三、結果補句最多一句，通用句退出守護者高潮，弱點句只在相關場景；
   四、刪旁白代講（你知道／你想／你決定…），改環境證據或直接刪；
   五、長句在破折號處斷成短句收束，NPC 台詞進正文，幕末留輕線頭；
   六、無資訊泡泡刪除，上一幕的反應不再掛到新幕開場；
   七、順手：空答案不能過守護者、回家結算不寫新的守門人、
       結局後狀態列 HP 同步。
   不做：路線隨機化、自由輸入判讀大改、守護者重試成本。
   ============================================================ */

var Flow49 = (function(){
  /* 依句號切句，但引號內的句號不切（對話是一句） */
  function sentences(t){
    var s = String(t || ""), out = [], cur = "", depth = 0;
    for (var i = 0; i < s.length; i++){
      var c = s.charAt(i); cur += c;
      if (c === "「" || c === "『") depth++;
      else if (c === "」" || c === "』"){
        depth = Math.max(0, depth - 1);
        /* 引號內以句號收尾：閉引號就是句界，後面是新的一句 */
        if (depth === 0 && /[。！？!?]/.test(s.charAt(i - 1))){ out.push(cur); cur = ""; }
      }
      else if (depth === 0 && /[。！？!?]/.test(c)){
        if (s.charAt(i + 1) === "」" || s.charAt(i + 1) === "』"){ cur += s.charAt(i + 1); i++; }
        out.push(cur); cur = "";
      }
    }
    if (cur.trim()) out.push(cur);
    return out.filter(function(x){ return x.trim(); });
  }
  function hasQuote(t){ return /「[^」]{2,}」/.test(String(t || "")); }

  /* ---- 旁白代講：替玩家感受／決定／知道的句子 ---- */
  var TELL_DROP = [
    /你知道(時間不會|深處有人|再不停|自己到了|它要帶你|深處)/,
    /你想(知道|去問問路|過去看看|看看是誰|找出|抄近路|趁霧淡|找個地方歇腳)/,
    /你決定找個地方過夜/,
    /你不自覺(放慢|往下看)/,
    /心裡卻還掛著/,
    /你確定沒有聽錯/,
    /你開始找背風的地方/,
    /你忍不住循著過去/,
    /好奇心讓你/,
    /你才發現自己有多累/,
    /你摸了摸背包裡的碎片——〈.+〉的本事還在/,
    /你想起自己最怕的那一面/,
    /你把這句話記在心裡，繼續往深處走/,
    /你深吸一口氣，還是往前走/,
    /你告訴自己/,
    /你心裡有數/
  ];
  function isTell(t){ return TELL_DROP.some(function(re){ return re.test(t); }); }
  /* 代講句裡有用的半句留下來，改成看得見的事 */
  function deTell(t){
    var s = String(t || "");
    s = s.replace(/你在路口猶豫該往哪走，有人先看見了你。/, "有人先看見了你。");
    s = s.replace(/你以為那件事已經過去了，可路又把你帶回它面前。/, "路又把你帶回它面前。");
    s = s.replace(/路在這裡收窄了，你不自覺放慢腳步，聽著自己的呼吸。/, "路收窄了。腳步慢下來。");
    s = s.replace(/天色暗下來了。在霧裡摸黑趕路太危險，你決定找個地方過夜。/, "天色暗了。");
    s = s.replace(/腿開始發沉，你知道再不停下來，下一段路會走不動。你開始找背風的地方。/, "腿開始發沉。");
    s = s.replace(/霧濃到伸手只看得見半截手臂。你知道，時間不會一直等你。/, "霧濃到只看得見半截手臂。");
    s = s.replace(/霧裡有人叫了你的名字。聲音很輕，可你確定沒有聽錯。/, "霧裡有人叫了你的名字。聲音很輕。");
    return s;
  }

  /* ---- 開場公式句：趕路／深度／霧倒數／目標重申／引子 ---- */
  var FORMULA = [
    /守護者就在深處等著/, /就在那裡等著/, /深處有人在等/, /門檻就在前方/,
    /離深處越來越近/, /碎片的光在前方若隱若現/, /碎片的光像在霧後呼吸/,
    /你已經深入/, /的氣息越來越濃/, /領地邊緣，(空氣都變得不一樣了|連風都先停下來看你)/,
    /路在這裡收窄了/, /兩旁的景物向中間靠攏/, /腳步聲被霧吞掉一半/,
    /霧比剛進來時濃/, /霧又厚了一層/, /霧濃到伸手/, /霧已經貼著你的後頸/,
    /回響已經淡得快聽不見/, /再走兩段路，霧就要合上了/, /再一段路，這趟旅程就要闔上了/,
    /這是最後一段路/, /霧在你身後一寸寸合攏/, /霧濃得像要把人吞掉/,
    /你注意到霧變了/, /回響在變淡/, /背包的帶子被霧氣浸得發沉/,
    /那件還沒了結的事，果然在路上等著你/,
    /路只有這一條，你繞不開/, /只能硬著頭皮走過去/,
    /你順著聲音，往樹最密的地方走/, /你順著腳印走/, /你走了過去/,
    /你朝它走了過去/, /你抬頭找它在哪裡/, /你走過去看看/,
    /你放慢腳步，往前多看了幾眼/, /你停下來，想找出它是從哪裡來的/,
    /已經走過一半/, /的路走了一半/, /走過一半，霧比來時更濃/,
    /岔路到此為止/, /最後一段路沒有岔口/, /路在這裡收束了/
  ];
  function isFormula(t){ return FORMULA.some(function(re){ return re.test(t); }); }

  /* 過場句縮短：只留看得見的那一半 */
  function shortenTransition(t){
    var s = String(t || "");
    var map = [
      [/^(.+的身影)在身後縮成一個小點，很快被霧蓋住了。$/, "$1被霧蓋住了。"],
      [/^(.+的手始終按在劍柄上)，朝另一個方向走去，腳步聲很快被霧抹平。$/, "$1，朝另一個方向走去。"],
      [/^(.+的身影在你身後散開)，霧重新合攏，像他從未站在那裡。$/, "$1，霧重新合攏。"],
      [/^天亮了。營火只剩一縷青煙，你把灰燼踩熄，迎著霧重新出發。$/, "天亮了，營火只剩一縷青煙。"],
      [/^新得的力量還在身體裡發熱，你活動了一下手指，重新上路。$/, "新得的力量還在身體裡發熱。"],
      [/^主神賦予的權柄沉在掌心，你握了握拳，繼續往前走。$/, "權柄沉在掌心。"],
      [/^界碑的影子在霧裡拉得很長，像還有名字沒刻完。$/, "界碑的影子拉得很長。"],
      [/^兩封信疊在一起，連墨水的顏色都一樣。$/, "兩封信疊在一起，連墨色都一樣。"],
      [/^手記貼著你的胸口，比看起來還要沉。$/, ""],
      [/^琴聲在身後很遠的地方又響了一下。$/, "身後很遠的地方，琴聲又響了一下。"]
    ];
    for (var i = 0; i < map.length; i++) if (map[i][0].test(s)) return s.replace(map[i][0], map[i][1]);
    return s;
  }

  /* 開場瘦身：prefix（過場＋公式＋引子）最多留兩句，desc 留事件本身，
     suffix（詞綴／同行者動作）只留有資訊的。 */
  function slimOpening(full, ev){
    var s = deTell(String(full || ""));
    var desc = "";
    try { desc = fillText((ev && (ev.descText || (ev.skel && ev.skel.desc))) || "", ev || {}); } catch (e){}
    var idx = desc ? s.indexOf(desc.slice(0, 18)) : -1;
    var prefix = idx >= 0 ? s.slice(0, idx) : "";
    var body = idx >= 0 ? s.slice(idx, idx + desc.length) : s;
    var suffix = idx >= 0 ? s.slice(idx + desc.length) : "";

    /* 回顧句（收束期想起的人）縮成一句，不佔開場前半段 */
    var payoff = "";
    var pm = prefix.match(/走到這裡，一路上的人一個個浮上心頭：([^。]+)。他們都還在霧裡的某個地方。/);
    if (pm){ payoff = pm[1] + "的臉，一個個浮上來。"; prefix = prefix.replace(pm[0], ""); }
    var pm1 = prefix.match(/走到這裡，你忽然想起([^。]+)。那人現在應該還在霧裡的某個地方。/);
    if (pm1){ payoff = "你忽然想起" + pm1[1] + "。"; prefix = prefix.replace(pm1[0], ""); }

    /* prefix：刪公式與代講，剩下的過場最多兩句；引子的感官句
       （琴聲／爭吵聲／藥味）只在沒有過場句時留一句 */
    var pre = sentences(prefix).filter(function(x){ return !isFormula(x) && !isTell(x); });
    var sensory = /^(霧裡傳來|前面傳來|你聞到|林子裡|空氣裡|路邊|地上|頭頂|腳下|灰燼堆|斷牆|湖岸|前面有|要往深處去)/;
    var trans = [], lure = [];
    pre.forEach(function(x){ (sensory.test(x) ? lure : trans).push(shortenTransition(x)); });
    var keepPre = trans.slice(0, 2);
    if (!keepPre.length && lure.length) keepPre = [lure[0]];
    else if (keepPre.length === 1 && lure.length && keepPre.join("").length < 22 && hasQuote(body) === false)
      keepPre.push(lure[0]);
    if (payoff) keepPre = [payoff].concat(keepPre.slice(0, 1));

    /* body（事件描述）：只刪代講。事件描述是寫好的一整段，交代人物、
       物件和破綻，不再依分數挑句（挑句會把「攤開地圖」「亮出借據」
       這類鋪陳刪掉，後面的破綻就沒頭沒尾） */
    var bs = sentences(body).filter(function(x){ return !isTell(x); });
    if (false){
      var scored = bs.map(function(x, i){
        var sc = 0;
        if (i === 0) sc += 3;
        if (hasQuote(x)) sc += 3;
        if (/(可|卻|但|——|墨跡|筆跡|乾的|一模一樣|記號|名字|證據|破綻|車轍|足跡)/.test(x)) sc += 2;
        if (x.length <= 16) sc += 1;
        return { x:x, i:i, sc:sc };
      });
      var chosen = scored.slice().sort(function(a, b){ return b.sc - a.sc || a.i - b.i; })
        .slice(0, 3).sort(function(a, b){ return a.i - b.i; });
      /* 首句一定在（場景錨點），其餘照分數 */
      if (!chosen.some(function(c){ return c.i === 0; })) chosen[chosen.length - 1] = scored[0];
      bs = chosen.sort(function(a, b){ return a.i - b.i; }).map(function(c){ return c.x; });
    }
    body = bs.join("");

    /* suffix：詞綴證據留；同行者小動作只留有台詞的；道具痕跡刪 */
    var suf = sentences(suffix).filter(function(x){
      if (isTell(x) || isFormula(x)) return false;
      if (/痕跡還留在身上|還留在舌根|還沿著傷口|勒著手臂|一閃一閃|餘溫還留在|熱度，像它隨時|餘音還沒散|墨跡還沒乾，你剛才記下/.test(x)) return false;
      return true;
    });
    /* 同行者動作句（無台詞、純小動作）不佔開場 */
    suf = suf.filter(function(x){
      if (hasQuote(x)) return true;
      if (/^(洛恩|薩爾|琪可|鐸|灰牙|身邊的人|同行者)/.test(x)) return false;
      return true;
    });
    suffix = suf.slice(0, 1).join("");

    var out = keepPre.join("") + body + suffix;
    return out || s;
  }

  /* 區域進場（interlude）瘦身：到達＋線索，其餘刪 */
  function slimInterlude(full){
    var s = deTell(String(full || ""));
    var parts = sentences(s).filter(function(x){
      if (isTell(x)) return false;
      if (S && S.weakness && x.indexOf(S.weakness.desc) >= 0) return false;
      if (/就在那裡等著|碎片的光在.+深處若有若無/.test(x)) return false;
      if (/每一步都踩在|宴會的音樂還在某處|不會開花的草/.test(x)) return false;
      return true;
    });
    /* 線索句縮短 */
    parts = parts.map(function(x){
      return x.replace(/^走沒多遠，你停下腳步——/, "").replace(/你把這句話記在心裡，繼續往深處走。$/, "");
    });
    if (parts.length > 3){
      var clue = parts.filter(function(x){ return hasQuote(x) || /刻著|刻字|徽章|年輪|扶手|石柱/.test(x); });
      parts = parts.slice(0, 2).concat(clue.slice(0, 1));
    }
    return parts.join("") || s;
  }

  /* 守護者開場瘦身：過場一句＋場景，刪指路長句與催促說明 */
  function slimGuardian(full){
    var s = deTell(String(full || ""));
    var parts = sentences(s).filter(function(x){
      if (/碎片從剛才就一直在發燙|該走的路，你都走過了|路在這裡收束了|沒有催你，只等你用自己的方式證明|掌心那枚記號越燙|碎片的光在前面一明一暗/.test(x)) return false;
      if (isTell(x)) return false;
      return true;
    }).map(shortenTransition);
    if (parts.length > 3) parts = parts.slice(0, 1).concat(parts.slice(-2));
    return parts.join("") || s;
  }

  /* ---- 結果補句咬合 ---- */
  var GENERIC_TAIL = [
    /你做到了，而且做得乾淨俐落/, /這一手漂亮得連霧都停了一瞬/, /事情順得不像話/,
    /霧裡有人輕輕「喔」了一聲/, /代價來得又快又重/, /這一下摔得不輕/,
    /最糟的情況發生了/, /耳邊嗡嗡作響，你扶著膝蓋/,
    /事情沒有照你想的走/, /你把這裡的樣子記在心裡/, /霧沒有給你第二次機會/,
    /你在原地多站了一會兒/, /這件事算是過去了，你把它記在心裡/,
    /你鬆了一口氣，手心還留著一點汗/, /四周安靜下來，只剩霧貼著地面/,
    /你咬了咬牙，把剛才的狼狽吞了回去/, /風從背後吹過來，帶著一點涼意/,
    /你站在原地緩了一口氣，心裡記下這次的教訓/, /你把呼吸放慢，等心跳跟上腳步/,
    /你甩了甩發麻的手/, /身後安靜下來，你也沒再多想/
  ];
  function isGenericTail(t){ return GENERIC_TAIL.some(function(re){ return re.test(t); }); }
  function weaknessRelevant(cfg){
    try {
      var w = S && S.weakness && S.weakness.name;
      var ctx = String((cfg && (cfg.skelId || "")) + " " + (cfg && (cfg.intent || "")) + " " +
        (cfg && (cfg.input || cfg.label || "")) + " " + (S && S.current && S.current.skel ? S.current.skel.name : ""));
      var map = {
        "怕黑":/(hollow|campfire|altar|echo|夜|暗|黑|洞|火)/,
        "怕水":/(lake|ferry|bridge|水|溪|湖|河|涉)/,
        "怕高":/(mountain|eyrie|bridge|高|崖|攀|爬|樹冠)/,
        "怕生":/(talk|merchant|liar|faction|traveler|hermit|人|商|談)/,
        "體弱":/(attack|move|ambush|disaster|fight|戰|衝|跑)/,
        "健忘":/(think|search|runes|謎|讀|記)/,
        "怕火":/(campfire|altar|disaster|火|燒|熱)/,
        "怕痛":/(attack|trap|ambush|戰|傷|痛)/,
        "路痴":/(move|crossroad|路|方向|迷)/,
        "嘴笨":/(talk|promise|lie|說|談|問)/
      };
      return map[w] ? map[w].test(ctx) : false;
    } catch (e){ return false; }
  }
  function isWeakLine(t){
    try {
      var vals = Object.keys(WEAKNESS_SCENE).map(function(k){ return WEAKNESS_SCENE[k]; });
      return vals.indexOf(t) >= 0 || /你最怕的那一面在這時候拖住了你/.test(t);
    } catch (e){ return false; }
  }
  function isTraitLine(t){
    try {
      var vals = Object.keys(TRAIT_SCENE).map(function(k){ return TRAIT_SCENE[k]; });
      return vals.indexOf(t) >= 0 || /的本事，在這一刻派上了用場/.test(t);
    } catch (e){ return false; }
  }
  /* 同一動作寫兩次：兩句共享獨特片段時留有台詞／較長的那句 */
  /* 人名、守護者名不算「同一個動作」的證據：兩句都提到無冕之王，不代表寫了兩次同一件事 */
  function stripNames(t){
    var s = t;
    try {
      var list = [];
      Object.keys(NPCS).forEach(function(k){ list.push(NPCS[k].name); });
      Object.keys(COMPANIONS).forEach(function(k){ list.push(COMPANIONS[k].name); });
      REGIONS.forEach(function(r){ list.push(r.guardian); });
      if (S && S.charName) list.push(S.charName);
      list.filter(Boolean).sort(function(x, y){ return y.length - x.length; })
        .forEach(function(n){ s = s.split(n).join("·"); });
    } catch (e){}
    return s;
  }
  function dedupeAction(parts){
    var drop = {};
    for (var i = 0; i < parts.length; i++){
      for (var j = i + 1; j < parts.length; j++){
        if (drop[i] || drop[j]) continue;
        var a = stripNames(parts[i]).replace(/[，。！？「」『』：；、\s·]/g, "");
        var b = stripNames(parts[j]).replace(/[，。！？「」『』：；、\s·]/g, "");
        var shared = 0, seen = {};
        for (var k = 0; k + 3 <= a.length; k++){
          var g = a.substr(k, 3);
          if (!seen[g] && b.indexOf(g) >= 0){ seen[g] = 1; shared++; }
        }
        if (shared >= 2){
          /* 首句是行動本身、後句是台詞時不刪首句，刪中間重複的那句 */
          if (i === 0 && hasQuote(parts[j])) continue;
          var keepJ = hasQuote(parts[j]) || parts[j].length > parts[i].length;
          drop[keepJ ? i : j] = true;
        }
      }
    }
    return parts.filter(function(_, i){ return !drop[i]; });
  }
  /* 沒有資訊的結尾句（「這一步，霧記住了」之類）不再補：結果停在最後一個動作上 */
  var HOOK49 = [];
  var NPC_REACT49 = {
    rim:["莉姆把帳本合上：「這一筆，我記下了。」", "莉姆笑意沒到眼底：「旅人，你比看起來難騙。」"],
    kain:["凱恩的手離開劍柄：「走吧。前面我探路。」", "凱恩看了你一眼：「剛才那一下，不算差。」"],
    nova:["諾瓦的聲音很輕：「你走的路，我走過。」", "諾瓦看著你：「記住這一幕。以後用得上。」"]
  };
  function slimResult(text, cfg, outcome, noHook){
    var s = deTell(String(text || ""));
    var parts = sentences(s);
    if (parts.length < 2) return s;
    var guardian = cfg && cfg.special === "guardian";
    var supplements = [];
    parts = parts.filter(function(x){
      if (isWeakLine(x)){
        if (guardian || !weaknessRelevant(cfg)) return false;
        supplements.push(x); return false;
      }
      if (isTraitLine(x)){
        if (guardian) return false;
        supplements.push(x); return false;
      }
      if (isGenericTail(x)){
        if (guardian) return false;
        supplements.push(x); return false;
      }
      return true;
    });
    /* 補句最多一句：弱點／特質優先於通用 */
    if (supplements.length){
      var best = supplements.filter(function(x){ return isWeakLine(x) || isTraitLine(x); })[0] || supplements[0];
      /* 通用補句只救太短的結果；特質／弱點句最多一句 */
      if (isWeakLine(best) || isTraitLine(best)){ if (parts.length < 3) parts.push(best); }
      else if (parts.length < 2) parts.push(best);
    }
    parts = dedupeAction(parts);
    /* 長句斷短句：破折號後半獨立成句，拉開句長落差 */
    parts = parts.map(function(x){
      if (x.length >= 34 && x.indexOf("——") > 8 && !hasQuote(x)){
        var i = x.indexOf("——");
        var head = x.slice(0, i), tail = x.slice(i + 2);
        if (tail.length >= 4 && tail.length <= 18) return head + "。" + tail;
      }
      return x;
    });
    var out = parts.join("");
    /* NPC 台詞進正文＋幕末線頭：結果沒有對話時，隔幕補一句有資訊的反應；
       沒有 NPC 時留輕線頭。守護者高潮不加。 */
    try {
      if (!noHook && !guardian && S && S.mode !== "tavern" && !hasQuote(out)){
        var turn = S.turnsUsed || 0;
        if (cfg && cfg.npcId && NPC_REACT49[cfg.npcId] && turn % 2 === 0 &&
            !/(跑了|溜走|消失|消散|走遠|不見人影)/.test(out)){
          var pool = NPC_REACT49[cfg.npcId];
          var line = pool[turn % pool.length];
          if (!S._hook49) S._hook49 = {};
          if (!S._hook49[line]){ S._hook49[line] = 1; out += line; }
        } else if (out.length < 72 && turn % 2 === 1){
          if (!S._hook49) S._hook49 = {};
          for (var h = 0; h < HOOK49.length; h++){
            var hk = HOOK49[(turn + h) % HOOK49.length];
            if (!S._hook49[hk] && out.indexOf(hk) < 0){ S._hook49[hk] = 1; out += hk; break; }
          }
        }
      }
    } catch (e){}
    return out || s;
  }

  /* 無資訊泡泡 */
  var EMPTY_BUBBLE = [
    /看著剛才的結果，點了點頭，沒再多說/,
    /把話嚥了回去，只說：「走吧。」/,
    /看了你一眼，沒多說什麼/,
    /搖搖頭，轉身看向霧裡/,
    /點了點頭，沒再多說/,
    /沒再多說。$/,
    /「沒成也沒關係。路還在。」/,
    /「剛才那一下，霧記住了。你也記住。」/,
    /點了點頭：「剛才那一下，不錯。」/,
    /把話收了回去，只留下一句：「走吧，趁霧還沒合上。」/
  ];
  function isEmptyBubble(t){ return EMPTY_BUBBLE.some(function(re){ return re.test(String(t || "")); }); }

  return { sentences:sentences, hasQuote:hasQuote, deTell:deTell, isTell:isTell,
    slimOpening:slimOpening, slimInterlude:slimInterlude, slimGuardian:slimGuardian,
    slimResult:slimResult, isEmptyBubble:isEmptyBubble };
})();


/* ---------- 一、開場瘦身＋名號併入＋泡泡併入正文 ---------- */
(function(){
  if (typeof eventOpening === "function"){
    
    registerHookStage("eventOpening", "story/flow:eventOpening#1", 44.000, function(next){
      return function(ev){
      var s = next.apply(this, arguments);
      try {
        if (S && S.mode !== "tavern" && ev && ev.skel && ev.skel.id !== "act1")
          s = Flow49.slimOpening(s, ev);
      } catch (e){}
      return s;
    };
    });
  }
  if (typeof presentInterlude === "function"){
    
    registerHookStage("presentInterlude", "story/flow:presentInterlude#2", 44.001, function(next){
      return function(first){
      var r = next.apply(this, arguments);
      try {
        if (S && S.mode !== "tavern" && !first){
          for (var i = S.story.length - 1; i >= 0; i--){
            if (S.story[i].k === "h") break;
            if (S.story[i].k === "n"){ S.story[i].t = Flow49.slimInterlude(S.story[i].t); break; }
          }
          renderAll();
        }
      } catch (e){}
      return r;
    };
    });
  }
  if (typeof presentGuardian === "function"){
    
    registerHookStage("presentGuardian", "story/flow:presentGuardian#3", 44.002, function(next){
      return function(){
      var r = next.apply(this, arguments);
      try {
        if (S && S.mode !== "tavern"){
          for (var i = S.story.length - 1; i >= 0; i--){
            if (S.story[i].k === "h") break;
            if (S.story[i].k === "n"){ S.story[i].t = Flow49.slimGuardian(S.story[i].t); break; }
          }
          renderAll();
        }
      } catch (e){}
      return r;
    };
    });
  }
  /* presentEvent 之後：拿掉段末報名號（名號併入描述）、
     泡泡台詞併入正文、無資訊泡泡刪除 */
  if (typeof presentEvent === "function"){
    
    registerHookStage("presentEvent", "story/flow:presentEvent#4", 44.003, function(next){
      return function(){
      var r = next.apply(this, arguments);
      try {
        if (!S || S.mode === "tavern" || !S.current) return r;
        var nEntry = null, npcEntry = null;
        for (var i = S.story.length - 1; i >= 0; i--){
          if (S.story[i].k === "h") break;
          if (!npcEntry && S.story[i].k === "npc") npcEntry = S.story[i];
          if (!nEntry && S.story[i].k === "n") nEntry = S.story[i];
        }
        if (!nEntry) return r;
        var id = S.current.npcId, npc = id && NPCS[id];
        if (npc){
          var intro = "來人先報了名號：「" + npc.name + "。」——" + npc.title + "。";
          if (nEntry.t.indexOf(intro) >= 0){
            nEntry.t = nEntry.t.replace(intro, "");
            /* 名號併入：描述裡還沒出現名字，就在第一句前補名號稱謂 */
            if (nEntry.t.indexOf(npc.name) < 0)
              nEntry.t = npc.name + "，" + npc.title + "。" + nEntry.t;
          }
        }
        if (npcEntry){
          var bt = String(npcEntry.t || "");
          if (Flow49.isEmptyBubble(bt)){
            S.story.splice(S.story.indexOf(npcEntry), 1);
            S._bubbleLine = null; S._bubbleSuppress = true;
          } else if (Flow49.hasQuote(bt) && nEntry.t.indexOf(bt.slice(0, 12)) < 0 &&
                     nEntry.t.length < 150){
            /* 台詞進正文：同一人只登場一次，對話佔比提高 */
            nEntry.t += bt;
            S.story.splice(S.story.indexOf(npcEntry), 1);
            S._bubbleLine = null; S._bubbleSuppress = true;
          }
        }
        renderAll();
      } catch (e){}
      return r;
    };
    });
  }
})();


/* ---------- 二、結果補句咬合（規則層與說書人退路都走同一套） ---------- */
(function(){
  if (typeof Narration !== "object") return;
  if (Narration.ensure){
    
    registerHookStage("Narration.ensure", "story/flow:Narration.ensure#5", 44.004, function(next){
      return function(resText, cfg, outcome){
      var r = next.apply(this, arguments);
      try {
        if (typeof r === "string" && S && !(typeof QuestActions !== "undefined" && QuestActions.active(S)))
          r = Flow49.slimResult(r, cfg, outcome);
      } catch (e){}
      return r;
    };
    });
  }
  if (Narration.apply){
    
    registerHookStage("Narration.apply", "story/flow:Narration.apply#6", 44.005, function(next){
      return function(text, p){
      var r = next.apply(this, arguments);
      try {
        if (typeof r === "string" && p && S && !(typeof QuestActions !== "undefined" && QuestActions.active(S)))
          r = Flow49.slimResult(r, p.cfg, p.outcome);
      } catch (e){}
      return r;
    };
    });
  }
})();


/* ---------- 二之二、結算後追加的餘波句也走同一套咬合 ---------- */
(function(){
  if (typeof afterResolution !== "function") return;
  
  registerHookStage("afterResolution", "story/flow:afterResolution#7", 44.006, function(next){
    return function(special, outcome){
    var r = next.apply(this, arguments);
    try {
      if (S && S.mode !== "tavern"){
        for (var i = S.story.length - 1; i >= 0 && i >= S.story.length - 8; i--){
          if (S.story[i].k === "res"){
            var e = S.log && S.log[S.log.length - 1];
            S.story[i].t = Flow49.slimResult(S.story[i].t,
              { special:special, npcId:e && e.npcId, skelId:e && e.skel }, outcome, true);
            break;
          }
        }
      }
    } catch (err){}
    return r;
  };
  });
})();


/* ---------- 三、無資訊泡泡不進故事（其他來源） ---------- */
(function(){
  
  registerHookStage("pushStory", "story/flow:pushStory#8", 44.007, function(next){
    return function(k, t, extra){
    try {
      if (S && S.mode !== "tavern" && k === "npc" && typeof t === "string" &&
          Flow49.isEmptyBubble(t) && S.phase === "event"){
        S._bubbleLine = null; S._bubbleSuppress = true;
        return { k:k, t:"" };
      }
    } catch (e){}
    return next.call(this, k, t, extra);
  };
  });
})();


/* ---------- 四、空答案不能過守護者 ---------- */
(function(){
  if (typeof handleFreeInner !== "function") return;
  /* HandleFreePipeline 插槽，順序鍵 44（guard/cat 之內、conditions 之外） */
  HandleFreePipeline.handleFlowGuardianEmpty = function(textOverride, parseOverride, next){
    try {
      if (S && S.phase === "guardian" && !S.busy){
        var input = $("free-input");
        var raw = String(textOverride != null ? textOverride : (input ? input.value || "" : ""));
        var body = raw.replace(/^\s*(我的回答是|我的答案是|答案是|我回答|謎底是?)\s*[：:，,]?\s*/, "")
                      .replace(/[。．.!！…\s]+$/, "").trim();
        if (!body || body.length < 2){
          toast("先把答案寫完，再開口。");
          if (input) input.focus({ preventScroll:true });
          return;
        }
      }
    } catch (e){}
    return next(textOverride, parseOverride);
  };
})();


/* ---------- 五、回家結算不寫新的守門人＋狀態列 HP 同步 ---------- */
(function(){
  if (typeof computeIdentity === "function"){
    
    registerHookStage("computeIdentity", "story/flow:computeIdentity#9", 44.008, function(next){
      return function(type){
      var idn = next.apply(this, arguments);
      try {
        /* 回家的人不是守門人：承諾過名字／以血換門不該把回家寫成留下 */
        if (type && type.indexOf("return") === 0 && idn && idn.id === "keeper"){
          idn = Object.assign({}, idn, { id:"shade", title:"帶著記憶回家的人",
            text:"", ghost:"" });
        }
      } catch (e){}
      return idn;
    };
    });
  }
  if (typeof endRun === "function"){
    
    registerHookStage("endRun", "story/flow:endRun#10", 44.009, function(next){
      return function(type){
      var r = next.apply(this, arguments);
      try {
        /* 結局後狀態列跟著最終 HP／金幣走，不留結算前的數字 */
        if (S && typeof renderStatus === "function") renderStatus();
        var sum = $("end-summary");
        if (sum && type && type.indexOf("return") === 0)
          sum.innerHTML = sum.innerHTML.replace(/新的守門人/g, "帶著記憶回家的人");
        var st = $("end-story");
        if (st && type && type.indexOf("return") === 0)
          st.textContent = st.textContent.replace(/新的守門人/g, "帶著記憶回家的人");
      } catch (e){}
      return r;
    };
    });
  }
})();


/* ---------- 一、偽隨機排程：骨架固定、血肉依種子、功能配比 ---------- */
(function(){
  if (typeof buildSchedule !== "function") return;
  
  registerHookStage("buildSchedule", "story/flow:buildSchedule#11", 44.010, function(next){
    return function(rng, regions){
    try {
      if (/[?&]plot=random/.test(location.search)) return next.apply(this, arguments);
      if (!regions || regions.length < 3) return next.apply(this, arguments);
      next.apply(this, arguments); /* 照常消耗亂數，天賦／異象不受影響 */
      var used = {};
      function fill(fn, rid){
        var pool = (Story50.FILL[fn] || []).filter(function(id){
          var sk = skelById(id);
          return sk && !used[id] && (!sk.region || sk.region === rid);
        });
        if (!pool.length) pool = (Story50.FILL[fn] || []).filter(function(id){ return skelById(id); });
        var id = pool.length ? rng.pick(pool) : "ambush";
        used[id] = 1;
        return id;
      }
      function entry(id, slot, npc){
        var sk = skelById(id);
        var affix = null, ap = (typeof AFFIX_POOLS === "object") ? AFFIX_POOLS[id] : null;
        if (ap && rng.next() < 0.6) affix = rng.pick(ap);
        var n = npc || null;
        if (!n && sk && sk.npc && sk.npc !== "any") n = sk.npc;
        return { skel:id, affix:affix, npc:n, slot:slot, kind:kindOf(id), fn50:Story50.fnOf(id) };
      }
      var r0 = regions[0], r1 = regions[1], r2 = regions[2];
      /* 第一階段 欠債：手記（拍點）→洛恩（關係）→莉姆（關係／埋借據）
         →遭遇填充→營火（補給／歌）→樹洞（推進／埋指路） */
      var s1 = [entry("act1","act"), entry("comp_bard","f"), entry("liar","f","rim"),
                entry(fill("encounter", r0),"r"), entry("campfire","sup"), entry("hollow","f")];
      /* 第二階段 查帳：界碑（拍點／點破句）→回收格（連鎖優先）
         →凱恩陣營（關係／埋劫糧）→藥婆（補給）→諾瓦（拍點） */
      var s2 = [entry("act2","act"), entry(fill("debt", r1),"r"), entry("faction","f","kain"),
                entry("hermit","sup"), entry("echo","echo","nova")];
      /* 第三階段 還債：回收格×2（莉姆討債／信件連鎖）→營火（歌回收）
         →關係填充→最後一頁（拍點） */
      var s3 = [entry(fill("payoff", r2) === "ambush" ? fill("encounter", r2) : fill("relation", r2),"r"),
                entry(fill("encounter", r2),"r"), entry("campfire","sup"),
                entry(fill("relation", r2),"r"), entry("act3","act")];
      return s1.concat(s2, s3);
    } catch (e){ return next.apply(this, arguments); }
  };
  });
})();
