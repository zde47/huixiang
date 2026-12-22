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
    rows.push(["與這片土地的牽絆", before.bond + " → " + S.bond + "（" + fmtSigned(S.bond - before.bond) + "）"]);
  if (cfg.skillUsed) rows.push(["權柄技能", "〈" + cfg.skillUsed + "〉已消耗一次並進入冷卻"]);
  if (cfg.skillKept) rows.push(["權柄技能", "〈" + cfg.skillKept + "〉屬性與本次判定不符，未消耗、仍保持啟用，下一次符合屬性時生效"]);
  if (cfg.noCheck && (cfg._bonusKept || cfg.skillKept)) rows.push(["加成保留", "日常免判定不消耗道具加成與權柄技能"]);
  if (cfg._paid && (cfg._paid.costGold > 0 || cfg._paid.costSup > 0))
    rows.push(["實付", "金幣 " + cfg._paid.gold + (cfg._paid.costGold > cfg._paid.gold ? "（應付 " + cfg._paid.costGold + "，不足部分效果縮水）" : "") +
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
    var bAtt = before.attitudes[cfg.npcId], aAtt = S.attitudes[cfg.npcId];
    var inner = NPC_INNER[cfg.npcId][aAtt > bAtt ? "up" : (aAtt < bAtt ? "down" : "flat")];
    rows.push([npc.name + "態度", fmtSigned(bAtt) + " → " + fmtSigned(aAtt) +
      (aAtt !== bAtt ? "（" + fmtSigned(aAtt - bAtt) + "）" : "（不變）") +
      " · 內心：「" + inner + "」"]);
  } else if (cfg.special === "guardian"){
    rows.push(["守護者", ok ? "內心：「證明夠了。碎片，拿去吧。」"
      : "內心：「還不夠。但你看懂的每一角，都算數。」"]);
  } else {
    rows.push(["霧中之人的態度", "這一幕沒有態度變化"]);
  }
  rows.push(["回響新增", echoesAdded.length
    ? echoesAdded.map(function(e){ return "〈" + ECHO_LABEL[e.type] + "〉「" + e.text + "」"; }).join(" · ")
    : "無"]);
  if (cfg.special === "guardian" && ok){
    rows.push(["碎片", "歸還碎片 +1（" + S.shards + "/3）"]);
  } else if (cfg.special === "guardian"){
    rows.push(["推進", S.guardianFails >= GUARDIAN_TRIES
      ? "第三次失敗，守護者不再開門：以血換碎片，或空手離開"
      : "不花時間；洞察 +" + insightBonus() + "、威壓 -" + guardianPressure() + "、判語 -40；還能試 " + guardianTriesLeft() + " 次"]);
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

/* NPC 在場提問由 NPC 回答（不花時間），答案扣住問題關鍵字與 NPC 個性。 */
function npcAnswerBase(text, npcId){
  var npc = NPCS[npcId];
  var att = S.attitudes[npcId];
  var warm = att >= 2, cold = att <= -2;
  function line(s){ return "「" + s + "」"; }
  var turnN = (S._npcAskCount && S._npcAskCount[npcId]) || 0;
  function pick(list){ return list[turnN % list.length]; }
  if (/(你|妳)(自己|是怎麼|為什麼|為何|的過去|從哪|怎麼會|以前是|在這裡多久|在這多久)/.test(text)){
    if (cold) return line("我的事輪不到你問。先管好你自己的路。");
    if (npcId === "nova") return line(pick([
      "我？上一輪被喚來的人，跟你一樣。集齊了碎片，卻在門前回了頭——之後就留在霧裡，變成你現在看到的樣子。",
      "我走得比你早一輪。路上答應過一個人會回來，結果我沒回去。這件灰袍，是那趟路剩下的。",
      "我記得的東西比我想記得的多。所以我說話慢——每一句，都怕說錯第二次。"]));
    if (npcId === "rim") return line(pick([
      "我啊，在霧裡擺攤擺得比守護者站崗還久。來來去去的旅人，帳都記在這本裡。",
      "為什麼做生意？霧裡什麼都會散，只有帳不會。記下來的，就算過一輪也還在。",
      "我以前也是旅人，後來發現賣東西給旅人比自己走路划算。別問我拿到幾枚碎片——商業機密。"]));
    if (npcId === "kain") return line(pick([
      "我守著這片霧，守了很久。上一個我想保護的人，在我拔劍之前就走進了霧裡。",
      "騎士的誓言只剩一半還算數。另一半，留在我沒來得及出鞘的那一天。",
      "我不多話。劍出鞘一次，就要有一次的理由——這是我給自己的規矩。"]));
    return line("我是" + npc.name + "，" + npc.title + "。" + npc.note);
  }
  if (/(這裡|眼前|現在|這是|這個|發生了什麼|怎麼回事)/.test(text) && S.phase === "event" && S.current && S.current.skel &&
      !/碎片|歸還之門|守護者|試煉|上一輪|殘影|價格|多少錢|路|方向|出口/.test(text)){
    var h = EVENT_HINTS[S.current.skel.id];
    if (h){
      if (npcId === "nova") return line("你看得到的，我也看得到。要怎麼做，是你的事。") + "你順著他的目光再看一遍：" + h;
      if (npcId === "rim") return line("這句免費，下一句就要收錢了：自己看。") + "你把眼前的局面再看一遍：" + h;
      if (npcId === "kain") return line("動手之前，先想清楚你要的是什麼。") + "你把眼前的局面再看一遍：" + h;
      return "你把眼前的局面再看一遍：" + h;
    }
  }
  if (/碎片|歸還之門|門/.test(text)){
    if (npcId === "kain") return line("碎片在守護者身後。我不會替你去拿，但如果你拿得堂堂正正，我會讓路。");
    if (npcId === "nova") return line("碎片在守護者身後。集齊三枚，門就會開——開了之後回不回頭，是你的事。上一輪，我在門前猶豫了。");
    if (npcId === "rim") return line("碎片？守護者那兒。想買情報可以，價格另談。門開了記得回來光顧。");
    return line("碎片由守護者守著。證明自己，它自然會讓路。門後的事，我不替你決定。");
  }
  if (/守護者|試煉/.test(text)){
    var R = regionNow();
    if (npcId === "nova") return line(R.guardian + "不會追你。被它震退，就退回門檻外看清楚再站回去。別像我一樣，急著證明。");
    if (npcId === "rim") return line(R.guardian + "啊……那傢伙不收賄賂，收誠意。被震退了就喘口氣，再站回去，它等得起。");
    if (npcId === "kain") return line("我跟" + R.guardian + "交過手。它看的不是你的劍，是你出劍的理由。");
    return line("訴說、挑戰、承諾都可以。被震退不丟人，看懂它的規律再上。");
  }
  if (/上一輪|殘影|諾瓦|以前|過去/.test(text)){
    if (npcId === "nova") return line("上一輪的我，集齊了碎片，卻在門前回了頭。理由……你走到門前就懂了。");
    if (npcId === "rim") return line("諾瓦？那個灰袍的。欠我一筆帳還沒還——上一輪的帳，這一輪還在。");
    if (npcId === "kain") return line("上一輪的旅人，我見過。那人走得很快，快到忘了回頭說再見。");
    return line("殘影是上一輪旅人的痕跡。聽他的話，但別走他的路。");
  }
  if (/危險|小心|注意/.test(text)){
    if (cold) return line("危險到處都是。至於哪裡最危險，自己看。");
    if (npcId === "nova") return line("小心霧裡的回聲，還有你自己說過的話。這裡，話比劍利。");
    if (npcId === "rim") return line("小心太便宜的好運，還有說謊的人——包括我，偶爾。");
    if (npcId === "kain") return line("霧安靜下來的地方最危險。聽見自己心跳的時候，就是該停下的時候。");
    return line("小心那些帶著詛咒氣味的東西，還有狂暴的亂流。失手，會比平常更痛。");
  }
  if (/價格|多少錢|買|賣|補給|藥水/.test(text)){
    if (npcId === "rim") return line("補給 18、繃帶 15、藥水 25、星塵粉 30。明碼標價，童叟無欺——至少聽起來是。");
    if (npcId === "nova") return line("金幣在這裡能買補給和道具，買不到碎片。商人莉姆的攤子，價格還算公道。");
    return line("要買東西找莉姆。她的價格……看她心情，也看你態度。");
  }
  if (/路|方向|哪裡|怎麼走|出口/.test(text)){
    var R2 = regionNow();
    if (npcId === "nova") return line("往" + R2.name + "深處走，守護者在那裡等著。路會自己出現，只要你一直往前。");
    if (npcId === "rim") return line("方向？往前走就是了。這裡的路，繞來繞去都通向守護者。");
    if (npcId === "kain") return line("跟著我劍尖指的方向。那邊的霧最厚，守護者就在後面。");
    return line("沿著霧最薄的地方走。" + R2.guardian + "的氣息，就是路標。");
  }
  if (/你是誰|你的名字|介紹/.test(text))
    return line("我是" + npc.name + "，" + npc.title + "。" + npc.note);
  if (/我該|怎麼辦|建議|怎麼做/.test(text)){
    if (warm) return line("照你的方式來。你說過的話，這裡都記得——那就是你的力量。");
    if (npcId === "nova") return line("先觀察，再決定。用你自己的說法——這裡聽得懂真心話，也聽得懂謊。");
    if (npcId === "rim") return line("先看價格，再看人心。喔，還有——金幣留著買補給，別亂花。");
    return line("看清局面再出手。失敗了路還在，但傷會留著，別硬撐。");
  }
  if (/羈絆|留下|留下來/.test(text)){
    if (npcId === "nova") return line("留下來的人，要替離開的人守門。那需要很深的羈絆，和聽懂殘影的話。");
    return line("留不留，是門前的事。先把路走完，再想這個問題。");
  }
  if (cold) return line(pick(["……你問得太多了。先證明自己，再來問我。", "我沒義務回答你。", "問完了？那就讓開。"]));
  if (npcId === "nova") return line(pick([
    "這個問題，上一輪的我也問過。答案是我自己走出來的，不是別人給的。",
    "我知道一些，但說出口就不準了。你親眼看見的，比我說的可靠。",
    warm ? "你問得很好。答案不在我這裡，在你接下來怎麼走——我會看著。" : "霧會回答你，只是不一定用你聽得懂的方式。"]));
  if (npcId === "rim") return line(pick([
    "這種問題不在我的貨單上。要不要看看別的？今天藥水有貨。",
    "答案嘛，我有。價格嘛，你付不起。開玩笑的——我真的不知道。",
    warm ? "老顧客問，我就老實說：我不知道。但我知道誰都別全信，包括我。" : "嗯……這個嘛，下次再告訴你。"]));
  if (npcId === "kain") return line(pick([
    "我不擅長回答問題。我只知道，猶豫比選錯更傷人。",
    "這種事，問劍比問我有用。",
    warm ? "你想知道的，我也想知道。我們一起往前看吧。" : "……自己去找答案。"]));
  if (warm) return line("好問題。答案不在我這裡，在你接下來怎麼走——我會看著。");
  return line("好問題。這裡的規矩是：你說、你做，世界記得。想知道更多，就往前走。");
}

function npcMemoryLine(npcId){
  var cands = [];
  if (S.echoes && S.echoes.length){
    var e = S.echoes[S.echoes.length - 1];
    cands.push("你在" + e.region + "留下的那道" + (ECHO_LABEL[e.type] || "回響") + "，我還記得——這裡的人，都記得。");
  }
  if (S.lastAct && S.lastAct.ev)
    cands.push("剛才在" + S.lastAct.ev + "，" + (S.lastAct.free ? "你那句" + S.lastAct.words : "你" + S.lastAct.words) + "，霧都看見了。");
  if (S.shards > 0) cands.push("你已經拿到 " + S.shards + " 枚碎片了，腳步比剛來時穩得多。");
  if (S.hp <= S.maxHp * 0.35) cands.push("你的傷不輕。先顧好自己，路還長。");
  if (S.clues && S.clues.echo && npcId !== "nova")
    cands.push("諾瓦那句沒說完的話，你聽懂了——那不容易。");
  if (!S._npcAskCount) S._npcAskCount = {};
  /* 同一句記憶已經有人說過，就不讓第二個人原封不動再說一次 */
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
  if (mem && (S._npcAskCount[npcId] % 2 === 1 || /好問題/.test(base))){
    (S._memSaid = S._memSaid || []).push(mem);
    return base + NPCS[npcId].name + "又看了你一眼：「" + mem + "」";
  }
  return base;
}

function guardianAnswer(text){
  var R = regionNow();
  if (/碎片|門/.test(text))
    return "「碎片在我身後。證明自己，它就是你的。門的事，集齊之後再說。」";
  if (/試煉|怎麼|如何|方法/.test(text))
    return "「訴說、挑戰、承諾、祈禱……用你自己的方式。被震退，就看懂了再站回來。」";
  if (/上一輪|諾瓦|殘影/.test(text))
    return "「上一輪的旅人，也站在你現在的位置。他的選擇，你不必重蹈。」";
  S._gAsk = (S._gAsk || 0) + 1;
  return ["「" + R.guardian + "緩緩睜眼，像是聽見了你的問題，卻只回以沉默——」",
    "「你問我，不如問你在" + R.name + "一路上看見了什麼。我守著的，就藏在那裡。」",
    "「答案你已經碰過了。說出你看見的，再說出你相信的——我就讓路。」"][(S._gAsk - 1) % 3];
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
    cards = (R.trial || []).map(function(tr){ return { tag:"專屬試煉", text:tr.t }; });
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
  else if (S.phase === "guardian" && (!S.awaiting || S.pendingNext === "guardian")) sub = "守護者還在等你 · 還能試 " + guardianTriesLeft() + " 次（洞察 +" + insightBonus() + "，威壓 -" + guardianPressure() + "）";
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
