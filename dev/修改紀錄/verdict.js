/* ============================================================
   擴充（三十八）：同一個判定結果決定所有效果。
   先判定「意圖＋態度」，再決定這一幕走哪個結果；同行、入夥、手記抉擇、
   羈絆與好感都只從這個判定結果推出來，不再事後用關鍵字或事件的預設選項另外觸發。
   最後一道一致性檢查：態度是不理、嘲諷或敵意時，拉近關係的效果（羈絆、好感、回禮）不套用，
   並記在紀錄裡；拒絕或冷淡時不會成立任何同行、入夥。
   ============================================================ */
var Stance = (function(){
  var SEV = { accept:0, neutral:0, choice:0, decline:1, dismiss:2, mock:3, hostile:4 };
  var S2T = { "无":"無","别":"別","滚":"滾","谢":"謝","兴":"興","关":"關","烦":"煩","闪":"閃","开":"開","应":"應","绝":"絕",
    "说":"說","么":"麼","这":"這","们":"們","会":"會","帮":"幫","带":"帶","买":"買","听":"聽","让":"讓","鸟":"鳥","懒":"懶",
    "闲":"閒","没":"沒","骗":"騙","废":"廢","来":"來","愿":"願","离":"離","远":"遠","点":"點","边":"邊","见":"見","过":"過",
    "还":"還","对":"對","厉":"厲","乐":"樂","题":"題","欢":"歡","当":"當","决":"決","确":"確","晓":"曉","个":"個","吗":"嗎",
    "话":"話","结":"結","处":"處","干":"干","滚":"滾","识":"識","认":"認","吧":"吧","赶":"趕","陪":"陪","跟":"跟","随":"隨","视":"視","讨":"討","厌":"厭","罢":"罷","闭":"閉","杀":"殺","给":"給","啰":"囉","赶":"趕","边":"邊" };
  function norm(t){
    t = String(t || "").toLowerCase();
    var out = "";
    for (var i = 0; i < t.length; i++){ var c = t.charAt(i); out += S2T[c] || c; }
    /* 雙重否定先化成肯定：「不得不帶上他」「不是不想跟你走」 */
    out = out.replace(/ㄌ|惹(?=[\s!！。.~～]*$)|了啦/g, "了").replace(/ㄅ/g, "不").replace(/齁|捏|欸(?=[\s!！。.~～]*$)/g, "");
    /* 常見的同音錯字（只拿來判態度，不改玩家看到的字）：布要→不要、根你→跟你、無事他→無視他、不里→不理 */
    out = out.replace(/[布部步佈](?=要|想|用|必|需要)/g, "不").replace(/根(?=你|他|她|我|著|上|來)/g, "跟")
             .replace(/無事(?=他|她|你|牠|對方)/g, "無視").replace(/不[里裡李哩](?=他|她|你|牠|會|睬)/g, "不理")
             .replace(/(^|[^0-9])88(?![0-9])/g, "$1掰掰");
    return out.replace(/不得不|不能不|不可不|不會不|怎麼可能不|哪能不|何嘗不|不是不|並非不|沒有不/g, "必")
              .replace(/\s+/g, " ");
  }
  var HOSTILE = /滾(?=開|蛋|遠|一邊|出去|吧|啦|喔|哦|[!！。，,]|$)|去死|找死|閉嘴|廢物|白痴|白癡|智障|蠢貨|你算老幾|干你屁事|幹你屁事|揍死你|宰了你|殺了你|砍死你|fuck|shut up|piss off|go to hell|screw you/g;
  var MOCK = /呵呵|笑死|最好是|好棒棒|棒棒噠|才怪|騙誰|鬼才信|信你才怪|你行你上|你行你來|好啦好啦|對對對|你說的都對|你最厲害|你好厲害喔|你很會.{0,4}(?:喔|耶|欸|哦)|\blol\b|\blmao\b|yeah right|sure buddy|whatever you say/g;
  var DISMISS = /受夠了|煩死了|好煩|很煩|(?:別|不要)再?(?:來)?(?:找|煩|跟|纏)(?:著)?我|無視|不理(?!解|想|性|由|論|智)|沒(?:有)?(?:理|搭理|理會|回應|回答|接話)(?!解|由|想|性)|別理|懶得(?:跟|和|同)?(?:你|他|她)?(?:理|管|鳥|聽|回|搭|廢話|囉嗦|多說)?|不甩|不鳥|不想理|視而不見|置之不理|不搭理|不回應|不回答|不接話|裝(?:作|做)?沒(?:聽|看)(?:到|見)|當作沒(?:聽|看)(?:到|見)|假裝沒(?:看|聽)(?:到|見)|關我屁事|關我什麼事|不關我的事|干我屁事|少管閒事|少來|走開|閃開|閃一邊|別煩|別吵|別跟著我|離我遠(?:一)?點|請你離開|你(?:可以)?走吧|當(?:作|做)?.{0,3}不存在|(?:不|沒)(?:看|瞧)(?:都不看|他|她|你|.{0,3}一眼)|沒空(?:理|管|陪|聽)?|ignore|go away|leave me alone|not my problem|get lost|whatever/g;
  var DECLINE = /另請高明|(?:你|您)(?:還是|就|先)?(?:留在|待在|回)(?:這|原地|那|家)|頭也不回|轉身(?:就)?(?:走|離開)|繞(?:過|開)(?:他|她|牠|你|對方|去)|(?:一個人|自己|獨自)(?:往前|繼續|先)?(?:走|上路|離開|就好|來就好|就行)|不太想|不怎麼想|掰掰|拜拜|再見|\bbye\b|下次再說|婉拒|拒絕|回絕|謝絕|免了|免啦|算了(?![一算])|不用了|不用啦|不用麻煩|不必了|不必麻煩|一個人就好|(?:習慣|寧願|想要?)(?:一個人|自己)(?:走|上路|就好)?|你走你的|還是不要|不要好了|not today|不收(?:留|下)?(?![到穫])|不需要(?!謝|擔心|害怕|怕|緊張|客氣)|再說吧|下次吧|改天吧|沒興趣|不感興趣|謝謝不用|謝了不用|不要了|才不要|不要啦|不要咧|不要喔|不行(?!動)|不可以|恕難從命|各走各|no thanks|no thank you|not interested|i'?ll pass|\bnope\b|\bnah\b|\bno\b(?! problem| worries)|(?:^|[^受忍免大少過得])不了(?!解)/g;
  var ACCEPT = /好啊|好呀|好的|好吧|好哇|當然|沒問題|走吧|一起走|跟我來|跟上來|跟著我|歡迎|成交|同意|答應你|願意|樂意|求之不得|就這麼辦|\byes\b|\bsure\b|\bok(?:ay)?\b|\bdeal\b|let'?s go|come with me|join me|no problem/g;
  var ENGAGE = /跟|同行|一起|加入|入夥|帶|收留|照顧|同伴|夥伴|搭檔|作伴|收下|答應|接受|幫|買|相信|合作|交易|結盟|陪|\bfollow\b|\bjoin\b|\bhelp\b|\bbuy\b|go with|take (?:you|him|her)/g;
  var ENGAGE_SOFT = /理(?:他|她|你|會)|聽(?:你|他|她)的|管(?:他|她|你|任何人|別人|誰)|信(?:你|他|她)/g;   /* 只有被否定時才算數：「不聽他的」是拒絕，「我聽他唱歌」不是答應 */
  var NEG = /不需要|不要|不讓|沒有?要|沒打算|不想要?|不太想|不怎麼想|不願意?|不打算|不肯|不會|不準備|不再|不必|不用|甭|沒打算|才不|絕不|決不|不可能|不能|沒辦法|沒法|無法|誰要|別|don'?t|do not|won'?t|will not|never|not going to/g;
  var BARE_NEG = /不(?=跟|同行|一起|加入|入夥|帶|收|答應|接受|幫|買|相信|信|合作|交易|結盟|陪|理|管|聽|好吧|好啊|歡迎|同意|願)/g;
  var HEDGE = /^(?:知道|確定|曉得|清楚|太確定)/;
  var THIRD = /(?:他|她|牠|它|對方|他們|她們)$/;
  var BOSSY = /(?:讓|叫|請|要)(?:他|她|牠|它|對方|他們|她們)$/;
  function each(re, s, fn){ re.lastIndex = 0; var m; while ((m = re.exec(s)) !== null){ fn(m); if (m[0] === "") re.lastIndex++; } }
  function thirdPerson(s, i){
    if (s.charAt(i) === "別") return false;   /* 「叫他別跟來」：命令對方，算旅人的意思 */ var pre = s.slice(Math.max(0, i - 3), i); return THIRD.test(pre) && !BOSSY.test(s.slice(Math.max(0, i - 4), i)); }
  function clauseSignals(c, isQ, base, sig){
    function add(kind, pos, cue){ sig.push({ kind:kind, pos:base + pos, cue:cue }); }
    each(HOSTILE, c, function(m){ add("hostile", m.index, m[0]); });
    /* 反問式的拒絕：「誰要跟你走？」問號也改變不了意思 */
    /* 用問句邀請：「你要不要跟我走？」「一起走好嗎？」是答應同行的意思 */
    if (isQ) each(/(?:要不要|想不想|願不願意|願意|要|想)(?:跟|和|同)(?:我|我們)(?:走|一起|同行|上路|去)|(?:一起|跟我)(?:走|上路)(?:嗎|好嗎|吧)?$|come with me|join me/g, c, function(m){
      if (!/(?:不|別|才不)$/.test(c.slice(0, m.index))) add("accept", m.index, m[0]);
    });
    var RHET = /誰(?:要|想|會|稀罕|理)|你以為我會|你覺得我會|憑什麼要我|想得美|做夢吧?|想太多/g;
    var rhetAt = -1;
    each(RHET, c, function(m){ if (rhetAt < 0) rhetAt = m.index; add("decline", m.index, m[0]); });
    each(MOCK, c, function(m){ add("mock", m.index, m[0]); });
    if (!isQ){
      each(DISMISS, c, function(m){ if (!thirdPerson(c, m.index)) add("dismiss", m.index, m[0]); });
      each(DECLINE, c, function(m){ if (!thirdPerson(c, m.index)) add("decline", m.index, m[0].replace(/^[^不]*(?=不了)/, "")); });
    }
    var scopes = [];
    if (!isQ){
      each(NEG, c, function(m){
        var i = m.index, after = c.slice(i + m[0].length);
        if (HEDGE.test(after)) return;
        if (i > 0 && c.charAt(i - 1) === m[0].charAt(1) && c.charAt(i - 2) !== "不") return;          /* 要不要、想不想、會不會 */
        if (thirdPerson(c, i)) return;
        var s = i + m[0].length, e = s;
        while (e < c.length && e - s < 6 && c.charAt(e) !== "我") e++;
        scopes.push({ at:i, s:s, e:e, cue:m[0], strong:/不需要|不要|不想|不太想|不怎麼想|不願|不肯|才不|絕不|決不|不可能|不能|沒辦法|沒法|無法|誰要|don|do not|won|will not|never|not going/.test(m[0]) });
      });
      each(BARE_NEG, c, function(m){
        var i = m.index;
        if (i > 0 && c.charAt(i - 1) === c.charAt(i + 1)) return;          /* 跟不跟、買不買 */
        if (thirdPerson(c, i)) return;
        scopes.push({ at:i, s:i + 1, e:Math.min(c.length, i + 4), cue:"不", strong:false });
      });
    }
    function scopeOf(pos){ for (var k = 0; k < scopes.length; k++) if (pos >= scopes[k].s && pos < scopes[k].e) return scopes[k]; return null; }
    /* 拒絕詞本身已經涵蓋的字（「懶得理他」裡的「理他」）不再另算 */
    var taken = sig.filter(function(x){ return x.pos >= base; }).map(function(x){ return [x.pos - base, x.pos - base + x.cue.length]; });
    function inTaken(i){ for (var k = 0; k < taken.length; k++) if (i >= taken[k][0] && i < taken[k][1]) return true; return false; }
    function engage(m){
      if (inTaken(m.index)) return;
      /* 「跟他說抱歉」「跟你道別」的「跟」是「對」的意思，不是同行 */
      if (rhetAt >= 0 && rhetAt < m.index) return;   /* 反問句裡的「跟、帶」不算答應 */
      if (m[0] === "跟" && /^(?:你|他|她|牠|對方|他們|她們|大家)?(?:說|講|道|揮|點|搖|聊|打招呼|解釋|告別|抱歉)/.test(c.slice(m.index + 1))) return;
      var sc = scopeOf(m.index);
      if (sc) add("decline", m.index, sc.cue + m[0]); else if (!isQ) add("accept", m.index, m[0]);
    }
    function soft(m){
      if (inTaken(m.index)) return;
      var sc = scopeOf(m.index);
      if (sc) add("decline", m.index, sc.cue + m[0]);
    }
    each(ACCEPT, c, engage);
    each(ENGAGE, c, engage);
    each(ENGAGE_SOFT, c, soft);
    /* 「我不要」「我才不」這種沒有受詞的強否定，本身就是拒絕 */
    scopes.forEach(function(sc){
      if (!sc.strong) return;
      var rest = c.slice(sc.s).replace(/[啦了喔哦咧耶吧呀啊嘛的\s]/g, "");
      if (!rest) add("decline", sc.at, sc.cue);
    });
  }
  function judgeText(text){
    var t = norm(text), sig = [];
    var re = /[，,。.!！?？;；、\n~～…]|但是|不過|可是|然後|只是|反正/g, last = 0, m;
    function flush(end, term){
      var c = t.slice(last, end);
      /* 「好嗎」「好不好」只是語氣，不是在發問：「leave me alone 好嗎」仍然是要對方走開 */
      var tagQ = /(?:好嗎|好不好|行嗎|行不行|可以嗎|ok\??)\s*$/.test(c.trim()) && c.trim().replace(/(?:好嗎|好不好|行嗎|行不行|可以嗎|ok\??)\s*$/, "").trim().length >= 2;
      if (tagQ) c = c.replace(/(?:好嗎|好不好|行嗎|行不行|可以嗎|ok\??)\s*$/, "");
      var isQ = !tagQ && (/[?？]/.test(term || "") || /(?:嗎|呢|麼)$/.test(c));
      if (/^(?:不|不行|不要|不用|不必|不了|免了|no|nope)$/.test(c.trim())) sig.push({ kind:"decline", pos:last, cue:c.trim() });
      else if (c) clauseSignals(c, isQ, last, sig);
    }
    while ((m = re.exec(t)) !== null){ flush(m.index, m[0]); last = m.index + m[0].length; }
    flush(t.length, "");
    sig.sort(function(a, b){ return a.pos - b.pos; });
    var hostile = sig.filter(function(x){ return x.kind === "hostile"; });
    var mock = sig.filter(function(x){ return x.kind === "mock"; });
    var stance = "neutral", cues = [];
    if (hostile.length){ stance = "hostile"; cues = hostile; }
    else if (mock.length){ stance = "mock"; cues = mock; }
    else {
      var lastAccept = -1;
      sig.forEach(function(x, i){ if (x.kind === "accept") lastAccept = i; });
      var tail = sig.slice(lastAccept + 1).filter(function(x){ return x.kind === "decline" || x.kind === "dismiss"; });
      if (tail.length){
        stance = tail.some(function(x){ return x.kind === "dismiss"; }) ? "dismiss" : "decline";
        cues = tail;
      } else if (lastAccept >= 0){ stance = "accept"; cues = [sig[lastAccept]]; }
    }
    return { stance:stance, cues:cues.map(function(x){ return x.cue; }).slice(0, 4) };
  }
  function judge(text, parse){
    var r = judgeText(text), src = "rule";
    var l = parse && parse.llm && parse.llm.stance;
    if (l && SEV[l] != null && SEV[l] > SEV[r.stance]){ r = { stance:l, cues:r.cues }; src = "teller"; }
    else if (l === "accept" && r.stance === "neutral"){ r = { stance:"accept", cues:r.cues }; src = "teller"; }
    var ids = ((parse && parse.intents) || []).map(function(x){ return x.id; });
    if (parse && parse.intent) ids.push(parse.intent);
    if ((ids.indexOf("attack") >= 0 || ids.indexOf("threaten") >= 0) && SEV[r.stance] < SEV.hostile){
      r = { stance:"hostile", cues:r.cues.concat(["（動手或威脅）"]) }; src = src === "teller" ? "teller" : "rule";
    }
    return { stance:r.stance, cues:r.cues, src:src };
  }
  return {
    SEV:SEV, judge:judge, judgeText:judgeText,
    sev:function(s){ return SEV[s] || 0; },
    cold:function(s){ return (SEV[s] || 0) >= 2; },        /* 不理、嘲諷、敵意 */
    negative:function(s){ return (SEV[s] || 0) >= 1; }     /* 含客氣的拒絕 */
  };
})();

var Verdict = (function(){
  /* 這一幕的哪個選項會帶出後續（同行、入夥、上繳），以及它要求的態度：warm＝不能是拒絕或冷淡 */
  var BOUND = { chain_gang:{ 0:[{ fx:"gang", need:"warm" }], 1:[{ fx:"tribute", need:"any" }] } };
  Object.keys(COMP_EVENT).forEach(function(id){ BOUND[id] = { 0:[{ fx:"join", need:"warm" }], 1:[{ fx:"join", need:"warm" }] }; });
  var DECLINE_LABEL = /婉拒|拒絕|謝絕|回絕|算了|各走各|趕走|就走|道別|告別|不跟|不用|離開|放手|讓.{0,4}走/;
  var SOFT_LABEL = /請|陪|唱|送|帶|問/;
  function commits(sk, i){
    var o = sk && sk.options && sk.options[i]; if (!o) return false;
    var s = o.s || {};
    return !!((BOUND[sk.id] && BOUND[sk.id][i]) || (s.bond || 0) > 0 || (s.att || 0) > 0 || s.item);
  }
  function declineIndex(sk, stance){
    var opts = (sk && sk.options) || [];
    for (var i = 0; i < opts.length; i++){
      var t = opts[i].t || "";
      if (!DECLINE_LABEL.test(t) || (BOUND[sk.id] && BOUND[sk.id][i])) continue;
      if (SOFT_LABEL.test(t)) continue;   /* 只說了拒絕，不會變成「請對方唱一段」；要那個選項得自己說出來 */
      return i;
    }
    return null;
  }
  function explicitRoute(sk, text){
    var routes = TEXT_ROUTES[sk.id] || [];
    for (var i = 0; i < routes.length; i++){
      var re = new RegExp(routes[i][0].source, "g"), m;
      while ((m = re.exec(text || "")) !== null){
        if (!IntentParser._negated(text || "", m.index)) return routes[i][1];
        if (m.index === re.lastIndex) re.lastIndex++;
      }
    }
    return null;
  }
  function offerScene(sk, ev){
    if (!sk || !sk.options) return false;
    var k = kindOf(sk.id);
    if (k === "fight") return false;
    if (k === "ally" || k === "act" || (ev && ev.npcId) || BOUND[sk.id]) return true;
    for (var i = 0; i < sk.options.length; i++) if (commits(sk, i)) return true;
    return false;
  }
  /* 對象是人、成群的人、動物，還是寫著字的東西：決定「沒有接下」時怎麼說（和角色圖用同一套身分） */
  function whoOf(sk, ev){
    if (ev && ev.npcId && NPCS[ev.npcId]) return { name:NPCS[ev.npcId].name, person:true };
    var al = sk.actorLabel || "";
    if (/ · /.test(al)) return { name:al.split(" · ")[0], person:true };
    var n = al || sk.name, idt = "";
    if (kindOf(sk.id) === "act") return { name:n, person:false, written:true };   /* 主線的手記、界碑：是東西，不是人 */
    try { if (typeof ActorArt !== "undefined") idt = ActorArt.identityOf(sk.id, n) || ""; } catch (e){}
    return { name:n, person:/^(lone|person|vendor|group|comp:|npc:)/.test(idt),
             creature:idt === "beast" || idt === "animal",
             written:kindOf(sk.id) === "act" || /手記|信|界碑|紙|書|碑|字|告示|地圖|名單/.test(n) };
  }
  function disengageText(sk, ev, stance){
    var w = whoOf(sk, ev), n = w.name;
    if (w.person) return {
        decline:"你搖搖頭，客氣地回絕了" + n + "。" + n + "沒有勉強，這件事就到這裡。",
        dismiss:"你沒有理會" + n + "，從旁邊走了過去。" + n + "看著你的背影，沒再開口。",
        mock:"你的語氣帶著刺。" + n + "聽出來了，臉色一沉，沒再提剛才的事。",
        hostile:"你的話很衝。" + n + "退了一步，眼神冷下來，沒再提剛才的事。"
      }[stance];
    if (w.written) return {
        decline:"你把" + n + "擱在一旁，沒有照上面說的做。這件事先放著。",
        dismiss:"你沒有多看" + n + "一眼，繼續往前走。",
        mock:"你嗤笑一聲，把" + n + "丟在一邊。",
        hostile:"你把" + n + "丟在一邊，沒有照上面說的做。"
      }[stance];
    if (w.creature) return {
        decline:"你沒有靠近" + n + "，繞開牠繼續往前走。",
        dismiss:"你沒有多看" + n + "一眼，繼續往前走。",
        mock:"你朝" + n + "嗤笑一聲，沒跟牠糾纏。",
        hostile:"你朝" + n + "吼了一聲，退開幾步，沒跟牠糾纏。"
      }[stance];
    return {
        decline:"你看了" + n + "一眼，決定不去管它，繼續往前走。",
        dismiss:"你沒有多看" + n + "一眼，繼續往前走。",
        mock:"你嗤笑一聲，沒有理會" + n + "。",
        hostile:"你沒好氣地撇下" + n + "，掉頭就走。"
      }[stance];
  }
  /* 嘲諷、敵意卻落在「道別」那個選項時：保留這個選項（不入隊、不開支線），但溫和的道別句與好感不成立 */
  function coldFarewell(sk, ev, st, res){
    if (!res || res.optionIdx == null || (st !== "mock" && st !== "hostile")) return res;
    if (!offerScene(sk, ev) || declineIndex(sk, st) !== res.optionIdx) return res;
    var t = disengageText(sk, ev, st), out = {};
    Object.keys(res).forEach(function(k){ out[k] = res[k]; });
    ["sEff","fEff"].forEach(function(k){
      var e = {}; Object.keys(res[k] || {}).forEach(function(x){ e[x] = res[k][x]; });
      delete e.bond; delete e.item; e.text = t; if (ev && ev.npcId) e.att = -1; out[k] = e;
    });
    out.verdictRoute = "cold-farewell-" + st;
    return out;
  }
  function disengage(sk, ev, stance){
    var n = whoOf(sk, ev).name, s = disengageText(sk, ev, stance);
    var eff = { text:s || ("你沒有接下這件事，" + n + "就留在身後。") };
    if ((stance === "mock" || stance === "hostile") && ev && ev.npcId) eff.att = -1;
    return { attr:null, dc:0, sEff:eff, fEff:eff, label:sk.name + " · 沒有接下", optionIdx:null, verdictRoute:"disengage-" + stance };
  }
  function fromOption(sk, i, why){
    var o = sk.options[i];
    return { attr:o.attr, dc:eventDc(o), sEff:o.s, fEff:o.f, label:o.t, optionIdx:i, verdictRoute:why };
  }
  function needsConsent(sk, i){ return !!(BOUND[sk.id] && (BOUND[sk.id][i] || []).some(function(b){ return b.need === "warm"; })); }
  /* 依態度決定這一幕走哪個結果。
     會帶出後續的選項（讓人同行、收人入夥）必須有明確的根據才走：玩家按了那個選項、說出那條路的關鍵字，
     或態度判成「答應」。只是意圖對到（例如「交談」預設對到「聊旅途」）不算，沒聽懂的說法一律不成立同行。 */
  function route(sk, intentId, text, parse){
    var base = intentId ? outcomeForIntent(sk, intentId, text) : null;
    var st = (parse && parse.stance) || "neutral";
    if (!sk || !sk.options) return base;
    if (st === "neutral" && base && base.optionIdx != null && needsConsent(sk, base.optionIdx) && explicitRoute(sk, text) !== base.optionIdx){
      var nc = customOutcome(sk, intentId || "think"); nc.label = sk.name + " · 自由行動"; nc.optionIdx = null; nc.verdictRoute = "no-consent";
      return nc;
    }
    /* 答應同行卻對到「道別」之類的選項時，改走會成立同行的那個選項（挑最不需要擲骰的一個） */
    if (st === "accept" && BOUND[sk.id] && !(base && base.optionIdx != null && needsConsent(sk, base.optionIdx))){
      var er = explicitRoute(sk, text);
      if (er == null || needsConsent(sk, er)){
        var ji = null, jd = 99;
        sk.options.forEach(function(o, i){ if (needsConsent(sk, i)){ var d = o.attr ? eventDc(o) : 0; if (d < jd){ jd = d; ji = i; } } });
        if (ji != null) return fromOption(sk, er != null ? er : ji, "stance-accept-option");
      }
    }
    if (!Stance.negative(st)) return base;
    var ev = S.current;
    if (st === "hostile" && (intentId === "attack" || intentId === "threaten")){
      if (base && base.optionIdx != null && commits(sk, base.optionIdx) && !(BOUND[sk.id] && (BOUND[sk.id][base.optionIdx] || []).some(function(b){ return b.need === "any"; }))){
        var c = customOutcome(sk, intentId); c.label = sk.name + " · 自由行動"; c.verdictRoute = "hostile-no-commit"; return c;
      }
      return coldFarewell(sk, ev, st, base);
    }
    if (!offerScene(sk, ev)) return base;
    var bi = base ? base.optionIdx : null;
    if (bi != null && !commits(sk, bi) && explicitRoute(sk, text) === bi) return base;  /* 「不想同行，但請你唱一段」 */
    var di = declineIndex(sk, st);
    if (di != null) return coldFarewell(sk, ev, st, bi === di ? base : fromOption(sk, di, "stance-decline-option"));
    return disengage(sk, ev, st);
  }
  function labelIndex(sk, label){
    if (!sk || !sk.options) return null;
    for (var i = 0; i < sk.options.length; i++) if (sk.options[i].t === label) return i;
    return null;
  }
  function build(cfg){
    var sk = cfg.skelId ? ((S.current && S.current.skel && S.current.skel.id === cfg.skelId) ? S.current.skel : skelById(cfg.skelId)) : null;
    var opt = cfg.optionIdx != null ? cfg.optionIdx : labelIndex(sk, cfg.label);
    var st = cfg.stance, cues = cfg.stanceCues || [], src = cfg.stanceSrc || "rule";
    if (!st){
      if (cfg.input){ var j = Stance.judge(cfg.input, cfg.parse); st = j.stance; cues = j.cues; src = j.src; }
      else st = "choice";
    }
    if (/^disengage/.test(cfg.verdictRoute || "")) cfg.extraIntents = [];   /* 沒有接下這件事，就不再補「順手想做」的其他動作 */
    return { intent:cfg.intent || null, option:opt == null ? null : opt, stance:st, cues:cues, src:src,
             route:cfg.verdictRoute || null, dropped:[] };
  }
  /* 一致性檢查：冷淡、嘲諷、敵意時，拉近關係的效果不套用 */
  function gate(eff, cfg){
    var v = cfg && cfg.verdict; if (!v || !Stance.cold(v.stance)) return;
    if ((eff.bond || 0) > 0){ v.dropped.push("羈絆 +" + eff.bond); delete eff.bond; }
    if ((eff.att || 0) > 0){ v.dropped.push("好感 +" + eff.att); delete eff.att; }
    if (eff.item){ v.dropped.push("回禮「" + eff.item + "」"); delete eff.item; }
  }
  function cold(cfg){ return !!(cfg && cfg.verdict && Stance.cold(cfg.verdict.stance)); }
  function optionOf(sk, e){
    if (e && e.verdict) return e.verdict.option == null ? null : e.verdict.option;
    var li = optionIndexOf(sk, e); /* 舊存檔的紀錄沒有判定結果，照舊方式找 */
    return li == null ? null : li;
  }
  /* 這次結算帶出的後續，只從判定結果（選項＋態度）推出來 */
  function boundEffects(sk, e){
    if (!sk || !BOUND[sk.id]) return [];
    var i = optionOf(sk, e); if (i == null) return [];
    var st = e && e.verdict ? e.verdict.stance : "choice", out = [];
    (BOUND[sk.id][i] || []).forEach(function(b){
      if (b.need === "warm" && Stance.negative(st)){ if (e.verdict) e.verdict.dropped.push("後續：" + b.fx); return; }
      if (b.need === "any" && (st === "decline" || st === "dismiss")){ if (e.verdict) e.verdict.dropped.push("後續：" + b.fx); return; }
      out.push(b.fx);
    });
    return out;
  }
  function echoBlocked(type, stance){ return Stance.negative(stance) && (type === "promise" || type === "help" || type === "lie"); }
  return { BOUND:BOUND, route:route, build:build, gate:gate, cold:cold, optionOf:optionOf, boundEffects:boundEffects,
           echoBlocked:echoBlocked, offerScene:offerScene, commits:commits, declineIndex:declineIndex };
})();
