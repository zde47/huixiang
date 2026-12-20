/* 介面：敘事對話區、骰池明細與旅途筆記。 */

function buildChangeLog(cfg, roll, deltas, before, echoesAdded){
  var outcome = roll.outcome;
  var ok = outcome === "success" || outcome === "crit";
  var rows = [];
  if (roll.d20){
    var partsStr = roll.parts.slice(1).map(function(p){ return p[0] + " " + fmtSigned(p[1]); }).join(" · ");
    rows.push(["判定", ATTR_NAME[cfg.attr] + "判定 · d20 擲出 " + roll.d20 +
      (partsStr ? "（" + partsStr + "）" : "") + " ＝ " + roll.total +
      "，難度 " + roll.dc + " → " + outcomeText(outcome) +
      (cfg.nearMiss ? "（就差一點，洞察補償 +2）" : "")]);
  } else if (cfg.logicSkip) {
    rows.push(["判定", "邏輯跳過判定 → 成功（推理命中：" + (cfg.logicHits || []).join("、") + "）"]);
  } else if (cfg.noCheck) {
    rows.push(["判定", "日常行動 · 無需判定，直接推進（收穫打折）→ " + outcomeText(outcome)]);
  } else {
    rows.push(["判定", "無需判定 → " + outcomeText(outcome)]);
  }
  if (before.bond !== S.bond)
    rows.push(["與這片霧的牽絆", before.bond + " → " + S.bond + "（" + fmtSigned(S.bond - before.bond) + "）"]);
  if (before.mind != null && S.mind != null && before.mind !== S.mind)
    rows.push(["心神變化", before.mind + " → " + S.mind + "（" + fmtSigned(S.mind - before.mind) + "）"]);
  if (cfg.skillUsed) rows.push(["記憶烙印", "〈" + cfg.skillUsed + "〉已消耗一次並進入冷卻"]);
  if (cfg.skillKept) rows.push(["記憶烙印", "〈" + cfg.skillKept + "〉屬性與本次判定不符，未消耗、仍保持啟用"]);
  if (cfg.noCheck && (cfg._bonusKept || cfg.skillKept)) rows.push(["加成保留", "日常免判定不消耗道具加成與記憶烙印"]);
  if (cfg._paid && (cfg._paid.costGold > 0 || cfg._paid.costSup > 0))
    rows.push(["實付", (S.mode === "tavern" ? "金幣 " : "零錢 ") + cfg._paid.gold + (cfg._paid.costGold > cfg._paid.gold ? "（應付 " + cfg._paid.costGold + "，不足部分效果縮水）" : "") +
      (cfg._paid.costSup > 0 ? " · 補給 " + cfg._paid.sup + (cfg._paid.costSup > cfg._paid.sup ? "（應付 " + cfg._paid.costSup + "）" : "") : "")]);
  if (cfg._hpNotes && cfg._hpNotes.length) rows.push(["傷害來源", cfg._hpNotes.join(" · ")]);
  if (cfg._critNote) rows.push(["大成功", cfg._critNote]);
  if (cfg._dailyDiscounted) rows.push(["日常結算", "免判定行動收穫以日常份量打折結算"]);
  if (cfg.extraIntents && cfg.extraIntents.length) rows.push(["多段行動", "本幕先完成主要行動；其餘（" + cfg.extraIntents.join("、") + "）留待下一幕"]);
  if (cfg.rare) rows.push(["稀有獎勵", cfg.rare]);
  rows.push(["狀態變化", deltas.length ? deltas.map(function(x){ return x.t; }).join(" · ") : "無變化"]);
  var inv = inventoryDiff(before.inventory, S.inventory);
  if (inv.gained.length || inv.lost.length){
    rows.push(["道具", (inv.gained.length ? "獲得 " + inv.gained.join("、") : "") +
      (inv.gained.length && inv.lost.length ? " · " : "") +
      (inv.lost.length ? "失去 " + inv.lost.join("、") : "")]);
  }
  if (cfg.npcId && NPCS[cfg.npcId]){
    var npc = NPCS[cfg.npcId];
    var bAtt = (before.attitudes && before.attitudes[cfg.npcId]) || 0, aAtt = (S.attitudes && S.attitudes[cfg.npcId]) || 0;
    var inner = (NPC_INNER[cfg.npcId] && NPC_INNER[cfg.npcId][aAtt > bAtt ? "up" : (aAtt < bAtt ? "down" : "flat")]) || "……";
    rows.push([npc.name + "態度", fmtSigned(bAtt) + " → " + fmtSigned(aAtt) +
      (aAtt !== bAtt ? "（" + fmtSigned(aAtt - bAtt) + "）" : "（不變）") +
      " · 內心：「" + inner + "」"]);
  } else if (cfg.special === "guardian"){
    rows.push(["地區之魘", ok ? "執念鬆動，通往下一段的出口敞開了。"
      : "壓迫仍未消散，但你看清了一角破綻。"]);
  } else {
    rows.push(["霧中之人的態度", "這一幕沒有態度變化"]);
  }
  rows.push(["回響新增", echoesAdded.length
    ? echoesAdded.map(function(e){ return "〈" + ECHO_LABEL[e.type] + "〉「" + e.text + "」"; }).join(" · ")
    : "無"]);
  if (cfg.special === "guardian" && ok){
    rows.push(["進度", "已穿過本座地區之魘（" + S.shards + "/3）"]);
  } else if (cfg.special === "guardian"){
    rows.push(["推進", S.guardianFails >= GUARDIAN_TRIES
      ? "第三次失手：可硬扛傷勢強行穿過，或轉身繞開"
      : "不花時間；洞察 +" + insightBonus() + "、壓迫 -" + guardianPressure() + "；還能試 " + guardianTriesLeft() + " 次"]);
  } else if (!ok){
    rows.push(["推進", "失手也不會停在原地：這一幕落幕，路繼續往前"]);
  }
  return { turn:S.turnsUsed, outcome:outcome, rows:rows };
}

function changeLogHtml(cl){
  if (!cl) return "";
  return '<details class="change-log"><summary>旅途筆記 · 這一幕的判定與變化</summary><div class="cl-body">' +
    cl.rows.map(function(r){
      return '<div class="cl-row"><span class="cl-k">' + esc(r[0]) + '</span><span class="cl-v">' + esc(r[1]) + "</span></div>";
    }).join("") + "</div></details>";
}

function consequenceTail(cfg, outcome){
  var n = (S.turnsUsed + (cfg.intent ? cfg.intent.length : 0)) % 4;
  if (outcome === "crit")
    return ["這一手漂亮得連霧都停了一瞬，你自己也愣了一下，才慢慢吐出一口氣。",
            "事情順得不像話，你站在原地，心跳還沒慢下來。",
            "你做到了，而且做得乾淨俐落——連你自己都忍不住多看了一眼。",
            "霧裡有人輕輕「喔」了一聲，像在替你記下這一幕。"][n];
  if (outcome === "fumble")
    return ["代價來得又快又重，你扶著膝蓋喘氣，好一會兒才站直。",
            "這一下摔得不輕，霧趁機圍上來，你咬著牙重新站穩。",
            "最糟的情況發生了。你擦掉臉上的灰，還是決定往前走。",
            "耳邊嗡嗡作響，你扶著膝蓋，等世界重新對焦。"][n];
  if (cfg.special === "guardian" && outcome !== "success")
    return "你退回門檻外，喘著氣重新站穩。";
  return "";
}

/* NPC 在場提問由 NPC 回答（不花時間），遵守渡口不劇透規則。 */
function npcAnswerBase(text, npcId){
  var npc = NPCS[npcId] || { name:"對方", title:"路人", note:"" };
  var att = S.attitudes[npcId] || 0;
  var warm = att >= 2, cold = att <= -2;
  function line(s){ return "「" + s + "」"; }
  var turnN = (S._npcAskCount && S._npcAskCount[npcId]) || 0;
  function pick(list){ return list[turnN % list.length]; }
  if (/我會回來/.test(text) && (npcId === "xiaoman" || npcId === "jianglai")){
    return line("『我會回來』這句不寫。寫了也送不到——換別句吧。");
  }
  if (/(帳本|木箱|這筆|不用還了|等過了)/.test(text) && (npcId === "jianglai" || npcId === "xiaoman")){
    return npcId === "jianglai"
      ? line("木箱裡都是些早年的舊帳和廢紙，沒什麼好看的。先喝杯熱茶吧。")
      : line("那是阿兄收著的舊本子，我沒怎麼翻過。外頭雨還沒停，再坐會兒吧。");
  }
  if (/(你|妳)(自己|是怎麼|為什麼|為何|的過去|從哪|怎麼會|以前是|在這裡多久|在這多久)/.test(text)){
    if (cold) return line("我的事輪不到你問。先顧好你自己吧。");
    if (npcId === "jianglai") return line(pick([
      "我？只是在這渡口陪妹妹擺個代筆攤，替來往的人寫幾封信，賺點茶錢。",
      "這個夏天雨下得久了點，不過能跟小滿安安穩穩擺攤，也沒什麼不好。",
      "我沒什麼遺憾啊，就是等這場雨停了，再帶小滿去吃碗熱湯麵。"]));
    if (npcId === "xiaoman") return line(pick([
      "我跟著阿兄一起在渡口寫信，三文一封，字跡工整。",
      "阿兄平常話不多，但泡的茶很暖。你要是不急著趕路，可以坐下歇會兒。",
      "這渡口每天都有人排隊寄信，我也不知道信最後寄去哪了，但大家寫完好像都輕鬆了些。"]));
    if (npcId === "lin") return line(pick([
      "我啊，進霧裡早了點，發現跟路過的旅人以物易物比自己硬闖划算多了。",
      "每個人帶進來的日常物件都派得上用場——行動電源、止痛藥、折疊傘，這些在霧裡比什麼都實在。",
      "我以前也是普通上班族，後來在霧裡待久了，學會先算清楚手邊能用的籌碼。"]));
    return line("我是" + npc.name + "，" + npc.title + "。" + npc.note);
  }
  if (/(這裡|眼前|現在|這是|這個|發生了什麼|怎麼回事)/.test(text) && S.phase === "event" && S.current && S.current.skel &&
      !/渡口|出口|魘|價格|多少錢|路|方向/.test(text)){
    var h = EVENT_HINTS[S.current.skel.id];
    if (h){
      if (npcId === "lin") return line("這句免費，下一句可要收零錢了：自己看仔細點。") + "你把眼前的局面再看一遍：" + h;
      if (npcId === "jianglai") return line("別急，先喝口熱茶慢慢看。") + "你把眼前的局面再看一遍：" + h;
      return "你把眼前的局面再看一遍：" + h;
    }
  }
  if (/出口|回家|離開|醒/.test(text)){
    if (npcId === "jianglai") return line("想走的人沿著霧淡的地方一直往前走，自然會找到出口。別急，雨裡路滑。");
    if (npcId === "xiaoman") return line("聽說走到霧的盡頭就能回去原本的那一秒。阿兄說，還不急。");
    if (npcId === "lin") return line("出口在三座地區之後。別硬跟每一隻魘拚命，先找線索看穿它們卡在哪件事裡。");
    return line("順著霧薄的方向往前走，走到盡頭就會看到屬於你自己的出口。");
  }
  if (/魘|怪|危險|小心|注意/.test(text)){
    if (cold) return line("霧裡哪裡都危險，自己睜大眼睛。");
    if (npcId === "jianglai") return line("渡口這邊很安靜，那些吵鬧的東西從來不往屋簷下靠。");
    if (npcId === "xiaoman") return line("我沒見過外頭的魘，阿兄也不讓我走太遠。你自己要小心。");
    if (npcId === "lin") return line("碰到魘別光顧著硬砸，留意每座地區的線索——看穿執念省力得多。");
    return line("小心體力也小心心神，別讓白霧把你原本的記憶磨淡了。");
  }
  if (/價格|多少錢|買|賣|補給|藥/.test(text)){
    if (npcId === "lin") return line("補給 18、醫療繃帶 15、熱薑茶 22、止痛藥 25、備用行動電源 28、幸運硬幣 32。童叟無欺。");
    if (npcId === "jianglai" || npcId === "xiaoman") return line("我們這裡只收三文代寫書信，茶水免費，不賣別的東西。");
    return line("要補物資找林姐的舊物攤，日常用品挺齊全。");
  }
  if (/你是誰|你的名字|介紹/.test(text))
    return line("我是" + npc.name + "，" + npc.title + "。" + npc.note);
  if (/雨|天氣|夏天/.test(text) && (npcId === "jianglai" || npcId === "xiaoman")){
    return npcId === "jianglai"
      ? line("夏天的午後雷陣雨嘛，下久一點也正常。屋簷下淋不到，坐著就好。")
      : line("我也覺得這場雨下了好久，不過聽著雨聲寫字挺靜心的。");
  }
  if (cold) return line(pick(["……你問得太多了。先顧好眼前的路吧。", "我沒義務回答這個。", "問完了？那就請便。"]));
  if (npcId === "jianglai") return line(pick([
    "這個我倒沒多想過。外頭霧重，先喝口熱茶暖暖身子吧。",
    "有什麼沒說完的話，花三文請小滿幫你寫下來，心裡會輕一點。",
    warm ? "你看起來走了不少路。不急的話，雨停之前都可以在屋簷下坐著。" : "路上小心，別讓白霧把方向繞昏了。"]));
  if (npcId === "xiaoman") return line(pick([
    "我只管替人寫信，別的事問阿兄比較清楚——雖然他多半也不太說。",
    "這封信的墨快乾了，你想寫的話我可以幫你留一張紙。",
    warm ? "你跟別的過路客不一樣，問的話特別仔細。" : "外頭雨大，別站太靠近屋簷邊喔。"]));
  if (npcId === "lin") return line(pick([
    "這問題不在我的價目表上。要不要順便帶罐熱薑茶？",
    "霧裡什麼消息都有真有假，別全信，也別全不信。",
    warm ? "熟客問我就老實說：留點心神到最後一段，別把精神全耗在半路上。" : "嗯……先買點補給再聊吧。"]));
  return line("答案不在我這裡，在你接下來怎麼面對這片霧。");
}

function npcMemoryLine(npcId){
  var cands = [];
  if (S.echoes && S.echoes.length){
    var e = S.echoes[S.echoes.length - 1];
    cands.push("你在" + e.region + "說過的話，霧裡還留著一點迴音。");
  }
  if (S.lastAct && S.lastAct.ev)
    cands.push("剛才在" + S.lastAct.ev + "的動靜，我隱約聽見了。");
  if (S.hp <= S.maxHp * 0.35) cands.push("你氣色不太好，先包紮或喝點熱的吧。");
  if (S.maxMind && S.mind <= S.maxMind * 0.35) cands.push("你眼神有點恍神，別一直盯著濃霧看太久。");
  if (!S._npcAskCount) S._npcAskCount = {};
  cands = cands.filter(function(c){ return (S._memSaid || []).indexOf(c) < 0; });
  if (!cands.length) return null;
  var n = S._npcAskCount[npcId] || 0;
  return cands[n % cands.length];
}

function npcAnswer(text, npcId){
  var base = npcAnswerBase(text, npcId);
  if (!S._npcAskCount) S._npcAskCount = {};
  var mem = npcMemoryLine(npcId);
  S._npcAskCount[npcId] = (S._npcAskCount[npcId] || 0) + 1;
  if (mem && (S._npcAskCount[npcId] % 2 === 1)){
    (S._memSaid = S._memSaid || []).push(mem);
    return base + (NPCS[npcId] ? NPCS[npcId].name : "對方") + "又看了你一眼：「" + mem + "」";
  }
  return base;
}

function guardianAnswer(text){
  var R = regionNow();
  if (/出口|離開|怎麼過/.test(text))
    return "「" + R.guardian + "只是白霧凝出的執念。硬打、用線索看穿、開口安撫，或轉身逃開，由你自己選。」";
  S._gAsk = (S._gAsk || 0) + 1;
  return [R.guardian + "沒有真正回答你，只反覆重播著同一段模糊的低語。",
    "你聽見這座地區的線索在白霧裡迴盪——點破它卡在哪件事裡，就能讓它鬆開出口。",
    "「" + (GUARDIAN_RIDDLE[R.id] || "說出你看見的線索。") + "」"][(S._gAsk - 1) % 3];
}

function recoverFromError(err){
  if (window.console) console.error(err);
  if (!S) return;
  S.busy = false;
  pushStory("sys", "霧吞掉了半句話——再說一次試試。");
  renderAll(); saveGame();
}

function scrollDialogue(){
  var d = $("dialogue");
  if (!d || !S || S.phase === "ended") return;
  var r = d.getBoundingClientRect();
  if (r.bottom < 0 || r.top > window.innerHeight) d.scrollIntoView({ block:"nearest" });
}

function sceneObjectCfg(text){
  if (!/(撿|拿|碰|摸|摘|取|撬|看|檢查|聞|聽|沿著|跟著|握|捧|讀|擦)/.test(text)) return null;
  for (var i = 0; i < SCENE_OBJECTS.length; i++){
    var o = SCENE_OBJECTS[i];
    for (var j = 0; j < o.kw.length; j++){
      var at = text.indexOf(o.kw[j]);
      if (at >= 0 && !IntentParser._negated(text, at)) return o;
    }
  }
  return null;
}

function clarifyRank(cards, said){
  if (!said) return cards;
  function grams(t){ var g = {}; t = String(t).replace(/[^\u4e00-\u9fff]/g, ""); for (var i = 0; i + 1 < t.length; i++) g[t.substr(i, 2)] = 1; return g; }
  var mine = grams(said);
  return cards.map(function(c, i){
    var gs = grams(fillSuggestion(c.text)), n = 0;
    for (var k in gs) if (mine[k]) n++;
    return { c:c, n:n, i:i };
  }).sort(function(x, y){ return (y.n - x.n) || (x.i - y.i); }).map(function(x, r){
    return r === 0 && x.n > 0 ? { tag:"也許你想", text:x.c.text } : x.c;
  });
}

function presentClarify(llmCards, said){
  var cards;
  if (llmCards && llmCards.length){
    cards = llmCards.map(function(t){ return { tag:"也許你想", text:t }; });
  } else if (S.phase === "guardian"){
    var R = regionNow();
    cards = (R.trial || []).map(function(tr){ return { tag:"看穿方式", text:tr.t }; });
    if (!cards.length) cards = SUGGESTION_SETS.guardian;
  } else {
    cards = SUGGESTION_SETS[S.current.skel.id] || SUGGESTION_SETS.guardian;
  }
  if (!(llmCards && llmCards.length)) cards = clarifyRank(cards, said);
  var choices = cards.map(function(c){
    var t = fillSuggestion(c.text);
    return { label:t, note:c.tag, fn:function(){
      var input = $("free-input"); input.value = t; handleFree();
    } };
  });
  choices.push({ label:"換個說法，自己打字", fn:function(){ $("free-input").focus({ preventScroll:true }); } });
  renderChoices(choices);
}

function renderDialogue(){
var entries = S.story;
var hi = -1;
for (var i = entries.length - 1; i >= 0; i--){ if (entries[i].k === "h"){ hi = i; break; } }
var title = hi >= 0 ? entries[hi].t : regionNow().name;
var tail = entries.slice(hi + 1);
var lastRes = null, lastN = null, lastSys = null, lastRoll = null, lastMe = null, lastNpc = null;
tail.forEach(function(e){
if (e.k === "res") lastRes = e;
else if (e.k === "n") lastN = e;
else if (e.k === "sys") lastSys = e;
else if (e.k === "roll") lastRoll = e;
else if (e.k === "me") lastMe = e;
else if (e.k === "npc") lastNpc = e;
});
function idx(e){ return e ? tail.indexOf(e) : -1; }
/* 一回合＝上一段結果之後到這一段結果；更早的輸入與骰子屬於上一回合（擴充四十四） */
if (lastRes){ var prevRes = -1; for (var pr = idx(lastRes) - 1; pr >= 0; pr--){ if (tail[pr].k === "res"){ prevRes = pr; break; } }
  if (lastMe && idx(lastMe) < prevRes) lastMe = null;
  if (lastRoll && idx(lastRoll) < prevRes) lastRoll = null; }
/* 直接回應玩家輸入的 sys/npc（結算後打字、NPC 聽不懂、升級/重擲時打字）
   必須顯示，不能被上一段結果或事件描述蓋掉，否則送出後看起來像沒反應。 */
var direct = null;
[lastSys, lastNpc].forEach(function(e){
  if (e && lastMe && idx(e) > idx(lastMe) && idx(lastMe) > Math.max(idx(lastRes), idx(lastN))){
    if (!direct || idx(e) > idx(direct)) direct = e;
  }
});
var body = "", sub = "", bodyEntry = null;
if (direct){
  bodyEntry = direct;
  body = direct.k === "npc" && direct.who ? direct.who + "：" + direct.t : direct.t;
  sub = "你：" + lastMe.t;
} else if (lastRes && (!lastN || idx(lastRes) > idx(lastN))){
  bodyEntry = lastRes; body = Teller.isPending(lastRes) ? "霧裡的回聲正在成形……" : lastRes.t;
  if (!S.awaiting && S.phase === "event" && S.current) sub = fillText(S.current.descText || S.current.skel.desc, S.current);
  else if (S.phase === "guardian" && (!S.awaiting || S.pendingNext === "guardian")) sub = "地區之魘仍在前方 · 還能試 " + guardianTriesLeft() + " 次（洞察 +" + insightBonus() + "，壓迫 -" + guardianPressure() + "）";
  if (lastMe && idx(lastMe) < idx(lastRes)) sub = "你：" + lastMe.t + (sub ? " · " + sub : "");
} else if (lastN){
  bodyEntry = lastN; body = lastN.t;
  if (lastSys && idx(lastSys) > idx(lastN) && (!lastMe || idx(lastSys) < idx(lastMe))) sub = lastSys.t;
  if (lastMe) sub = (sub ? sub + " · " : "") + "你：" + lastMe.t + (S.busy && idx(lastMe) > idx(lastN) ? (S._listening ? " · 霧在聽你說……" : " · 骰子滾動中……") : "");
} else if (lastNpc){
  bodyEntry = lastNpc; body = lastNpc.t;
} else if (lastSys){
  bodyEntry = lastSys; body = lastSys.t;
}
/* NPC 台詞只出現一處：舞台有對話泡泡時，對話框不再重複同一句；
   直接回答玩家提問時泡泡已抑制，台詞只在對話框。 */
if (lastNpc && bodyEntry && idx(lastNpc) > idx(bodyEntry) && S.phase === "interlude"){
  sub = (lastNpc.who ? lastNpc.who + "：" : "") + lastNpc.t;
}
var html = '<div class="d-title">' + esc(title) + '</div><div class="d-text">' + esc(body) + "</div>";
if (sub) html += '<div class="d-sub">' + esc(sub) + "</div>";
if (lastRoll && bodyEntry === lastRes && idx(lastRoll) < idx(lastRes)){
var partsStr = lastRoll.parts.slice(1).map(function(p){ return esc(p[0]) + " " + fmtSigned(p[1]); }).join(" · ");
var cls = lastRoll.outcome === "crit" ? "crit" : (lastRoll.outcome === "fumble" ? "fumble" : (lastRoll.outcome === "success" ? "ok" : "ng"));
html += '<div class="roll-chip"><span>d20 <b>' + lastRoll.d20 + "</b>" + (partsStr ? "（" + partsStr + "）" : "") +
" ＝ <b>" + lastRoll.total + "</b>，難度 <b>" + lastRoll.dc + '</b></span><span class="verdict ' + cls + '">' + outcomeText(lastRoll.outcome) + "</span></div>";
}
if (lastRes && bodyEntry === lastRes && lastRes.deltas && lastRes.deltas.length){
html += '<div class="delta-chips">' + lastRes.deltas.map(function(x){
return '<span class="' + (x.up ? "up" : "down") + '">' + esc(x.t) + "</span>";
}).join("") + "</div>";
}
if (S._checkPreview && S.busy){
var cp = S._checkPreview;
var cpParts = cp.parts.map(function(x){ return esc(x[0]) + " " + fmtSigned(x[1]); }).join(" · ");
var need = Math.max(2, cp.dc - cp.bonus);
html += '<div class="check-card"><span class="ck-label">判定卡</span>' +
esc(ATTR_NAME[cp.attr]) + "判定 · 難度 <b>DC " + cp.dc + "</b>（" + dcLabel(cp.dc) + "）" +
(cpParts ? " · 加值來源：" + cpParts : "") +
" ＝ 合計 <b>" + fmtSigned(cp.bonus) + "</b> · 擲出 <b>" + need + "</b> 以上成功" +
"（自然 20 大成功 · 自然 1 大失敗）</div>";
}
if (lastRes && bodyEntry === lastRes && lastRes.changeLog) html += changeLogHtml(lastRes.changeLog);
$("dialogue").innerHTML = html;
updateInputState();
}

function renderStory(){
  $("story").innerHTML = S.story.map(function(e){
    if (e.k === "h") return '<h2 class="h">' + esc(e.t) + "</h2>";
    if (e.k === "sys") return '<p class="sys">' + esc(e.t) + "</p>";
    if (e.k === "npc") return '<div class="npc"><span class="who">' + esc(e.who) + '</span><br />' + esc(e.t) + "</div>";
    if (e.k === "me") return '<p class="me">' + esc(e.t) + "</p>";
    if (e.k === "roll"){
      var partsStr = e.parts.slice(1).map(function(p){ return esc(p[0]) + " " + fmtSigned(p[1]); }).join(" · ");
      var verdict = outcomeText(e.outcome);
      var cls = e.outcome === "crit" ? "crit" : (e.outcome === "fumble" ? "fumble" : (e.outcome === "success" ? "ok" : "ng"));
      return '<div class="rollbox"><div class="die">' + e.d20 + '</div><div class="calc">' +
        "擲骰 " + e.d20 + (partsStr ? "（" + partsStr + "）" : "") + " ＝ <b>" + e.total + "</b>，難度 <b>" + e.dc + "</b><br />" +
        '<span class="verdict ' + cls + '">' + verdict + "</span></div></div>";
    }
    if (e.k === "res"){
      var d = "";
      if (e.deltas && e.deltas.length){
        d = '<div class="deltas">' + e.deltas.map(function(x){ return '<span class="' + (x.up ? "up" : "down") + '">' + esc(x.t) + "</span>"; }).join(" · ") + "</div>";
      }
      return '<div class="res"><p class="n" style="margin:0">' + esc(Teller.isPending(e) ? "霧裡的回聲正在成形……" : e.t) + "</p>" + d + changeLogHtml(e.changeLog) + "</div>";
    }
    return '<p class="n">' + esc(e.t) + "</p>";
  }).join("");
}
