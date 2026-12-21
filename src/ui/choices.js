/* 介面：建議卡、自由輸入鎖定與繼續按鈕。 */

/* ---------- 可編輯建議卡 ---------- */
function fillSuggestion(text){
  var R = regionNow();
  var npcId = S.current ? S.current.npcId : null;
  return String(text)
    .replace(/\{npc\}/g, (npcId && NPCS[npcId]) ? NPCS[npcId].name : "對方")
    .replace(/\{creature\}/g, R.creature)
    .replace(/\{thing\}/g, R.thing)
    .replace(/\{place\}/g, R.place)
    .replace(/\{guardian\}/g, R.guardian)
    .replace(/\{trait\}/g, S.traits[0] ? S.traits[0].name : "旅人")
    .replace(/\{weakness\}/g, S.weakness.name)
    .replace(/\{name\}/g, S.charName);
}


function suggestionMeta(text, card){
  if (card && card.meta) return card.meta;
  var parse = IntentParser.parse(text, { inventory:S.inventory, phase:S.phase });
  if (parse.rest) return "營火休整 · 花掉這一幕";
  if (!parse.intent) return "自由行動";
  var intent = null;
  INTENTS.forEach(function(it){ if (it.id === parse.intent) intent = it; });
  var skelId = S.phase === "guardian" ? "guardian" : S.current.skel.id;
  if (S.phase !== "guardian"){
    var oc0 = outcomeForIntent(S.current.skel, intent.id, text);
    if (!oc0.attr || oc0.dc <= 0) return "<b>免判定</b>";
  }
  if (!needsCheck(skelId, intent.id, text)) return "<b>免判定</b> · 收穫少一點";
  var oc = S.phase === "guardian"
    ? guardianOutcome(intent.id, regionNow())
    : outcomeForIntent(S.current.skel, intent.id, text);
  if (!oc.attr || oc.dc <= 0) return "<b>免判定</b> · 收穫少一點";
  var bonus = bonusBreakdown(oc.attr, S.phase === "guardian",
    { intent:intent.id, skelId:skelId, text:text }).total;
  return "<b>需判定</b> · " + ATTR_NAME[oc.attr] + " · " + dcLabel(oc.dc) + " · 加值 " + fmtSigned(bonus);
}

function renderSuggestionCards(cards, label, hint){
  var area = $("choices");
  var modeSkel = S.phase === "guardian" ? "guardian" : (S.current ? S.current.skel.id : "");
  area.innerHTML = '<div class="hint-card"><span class="h-label">' + esc(label) + "</span>" + esc(hint) +
    '<br /><b>' + esc(checkModeText(modeSkel)) + "</b></div>" + skillBarHtml() +
    '<div class="suggest-grid">' + cards.map(function(c, i){
      var text = fillSuggestion(c.text);
      return '<button type="button" class="suggest-card" data-suggest="' + i + '">' +
        '<span class="stag">' + esc(c.tag) + '</span>' +
        '<span class="stext">' + esc(text) + '</span>' +
        '<span class="smeta">' + suggestionMeta(text, c) + '</span></button>';
    }).join("") + "</div>";
  Array.prototype.forEach.call(area.querySelectorAll("[data-suggest]"), function(btn){
    btn.addEventListener("click", function(){
      if (!S || S.busy || S.awaiting) return;
      var card = cards[Number(btn.getAttribute("data-suggest"))];
      var input = $("free-input");
      /* 只填入、不送出：玩家可以改字，也可以整句刪掉自己打。 */
      input.value = fillSuggestion(card.text);
      Array.prototype.forEach.call(area.querySelectorAll(".suggest-card"), function(b){
        b.classList.toggle("filled", b === btn); });
      input.classList.add("filled-flash");
      var send = $("free-send");
      if (send){ send.classList.remove("suggest-flash"); void send.offsetWidth; send.classList.add("suggest-flash"); }
      setTimeout(function(){ input.classList.remove("filled-flash"); if (send) send.classList.remove("suggest-flash"); }, 900);
      input.focus({ preventScroll:true });
      try { input.setSelectionRange(input.value.length, input.value.length); } catch(e){}
      S.log.push({ turn:S.turnsUsed + 1, type:"suggestion-filled", tag:card.tag, text:input.value });
    });
  });
  bindSkillBar(area);
  return area;
}


function memoryAdvantageHtml(){
  if (!S || S.mode === "tavern") return "";
  var skId = S.phase === "guardian" ? "guardian" : (S.current && S.current.skel ? S.current.skel.id : "");
  var eligible = S.phase === "guardian" || skId === "ambush" || skId === "wolves" || skId === "revenant" || skId === "act3";
  if (!eligible) return "";
  var isPainter = S.identity === "painter";
  var canPay = isPainter || (S.mind || 0) > 10;
  var on = !!S.useMemoryAdvantage;
  return '<button type="button" class="mem-adv-btn' + (on ? " on" : "") + '" id="btn-mem-adv"' + (!canPay && !on ? " disabled" : "") + '>' +
    (on ? "☑ 已開啟：" : "☐ ") + '引用記憶細節獲得優勢（本次判定 +3，' +
    (isPainter ? "畫家「描摹」免心神消耗" : (canPay ? "消耗 10 點心神" : "心神不足，需 > 10")) + "）</button>";
}

function bindMemoryAdvantage(area){
  var b = area && area.querySelector("#btn-mem-adv");
  if (!b) return;
  b.addEventListener("click", function(){
    if (!S || S.busy || S.awaiting) return;
    S.useMemoryAdvantage = !S.useMemoryAdvantage;
    toast(S.useMemoryAdvantage ? "已啟用記憶細節優勢（下次判定 +3）。" : "已關閉記憶細節優勢。");
    if (S.phase === "guardian") renderGuardianChoices();
    else if (S.phase === "event") renderEventChoices();
  });
}

function presentInterludeChoicesOnly(){
  if (S._branchPair && S._branchPair.length >= 2 && S.mode !== "tavern"){
    var bChoices = S._branchPair.map(function(rid, i){
      var R = REGIONS.filter(function(r){ return r.id === rid; })[0];
      return {
        label:"走進〈" + (R ? R.name : rid) + "〉",
        note:R ? (R.sense + " · 地區之魘：" + R.guardian) : "",
        primary:i === 0,
        fn:function(){ chooseBranchRegion(rid); }
      };
    });
    if (S.regionIdx === 1){
      bChoices.push({
        label:"不再往前，留在此處安頓下來（提早結束這趟旅程）",
        note:"提早結局 · 留在此處安頓（會收錄進圖鑑）。",
        fn:function(){ endRun("early-settle"); }
      });
    }
    renderChoices(bChoices);
    return;
  }
  var choices = [ { label:"繼續前進", primary:true, fn:function(){ presentEvent(); } } ];
  if (S.mode !== "tavern" && S.regionIdx === 1){
    choices.push({
      label:"留在此處安頓下來（提早結束）",
      note:"提早結局 · 不再追尋出口，留在這座安靜的地區裡。",
      fn:function(){ endRun("early-settle"); }
    });
  }
  if (S.echoFailed && !S.clues.echo)
    choices.push({ label:"追尋霧裡的記憶迴音（不花時間）",
      fn:function(){ attemptClueRetry(false); } });
  if (S.sup > 0 && (S.hp < S.maxHp || (S.maxMind && S.mind < S.maxMind))) choices.push({
    label:"停下休整（補給 -1 · 回復體力" + (S.mode !== "tavern" ? "與心神" : "") + " · 不花時間）",
    fn:function(){ doRest("interlude"); } });
  if (S.gold >= 18) choices.push({ label:"向路邊攤販買補給（" + (S.mode === "tavern" ? "金幣" : "零錢") + " -18 · 補給 +1 · 不花時間）",
    fn:function(){ buySupply(18); } });
  renderChoices(choices);
  if (typeof investigateButtonHtml === "function"){
    var invH = investigateButtonHtml();
    if (invH){
      var areaI = $("choices");
      areaI.insertAdjacentHTML("afterbegin", invH);
      bindInvestigateButton(areaI);
    }
  }
}

function renderEventChoices(){
  if (QuestActions.active(S)) return QuestActions.renderActions();
  var sk = S.current.skel;
  var cards = SUGGESTION_SETS[sk.id] || SUGGESTION_SETS.guardian;
  var area = renderSuggestionCards(cards, "建議行動 · 點一下填入下方，可先改字再按『行動』",
    EVENT_HINTS[sk.id] || "眼前的局面還在等你決定。");
  var memHtml = memoryAdvantageHtml();
  if (memHtml){
    area.insertAdjacentHTML("afterbegin", memHtml);
    bindMemoryAdvantage(area);
  }
  if (typeof investigateButtonHtml === "function"){
    var invHtml = investigateButtonHtml();
    if (invHtml){
      area.insertAdjacentHTML("afterbegin", invHtml);
      bindInvestigateButton(area);
    }
  }
  if (typeof battleDefendButtonHtml === "function"){
    var defHtml = battleDefendButtonHtml();
    if (defHtml){
      area.insertAdjacentHTML("beforeend", defHtml);
      bindBattleDefendButton(area);
    }
  }
  if (sk.id === "merchant"){
    var currency = S.mode === "tavern" ? "金幣" : "零錢";
    Array.prototype.forEach.call(area.querySelectorAll("button"), function(btn){
      var t = btn.textContent || "";
      var need = /討價還價|買一組補給/.test(t) ? 15 : (/鑑定|真貨|挑出/.test(t) ? 18 : 0);
      if (need && S.gold < need){
        btn.disabled = true;
        var n = document.createElement("span");
        n.className = "note";
        n.textContent = currency + "不夠：林姐要 " + need + " 塊（現有 " + S.gold + "）。可以先看看別的、幫忙搬貨，或離開。";
        btn.appendChild(n);
      }
    });
    var row = document.createElement("div");
    row.className = "shop-row";
    row.innerHTML = SHOP_ITEMS.filter(function(it){ return S.mode === "tavern" || !it.legacy; }).map(function(it){
      var idx = SHOP_ITEMS.indexOf(it);
      var owned = it.unique && S.inventory.indexOf(it.name) >= 0;
      var dis = S.gold < it.price || owned;
      return '<button type="button" class="shop-btn" data-shop="' + idx + '"' +
        (dis ? " disabled" : "") + ">買" + esc(it.name) +
        " · <b>" + it.price + " " + currency + "</b><br />" + esc(it.desc) +
        (owned ? "（已擁有）" : (S.gold < it.price ? "（不足，現有 " + S.gold + "）" : "（不花時間）")) + "</button>";
    }).join("");
    area.appendChild(row);
    Array.prototype.forEach.call(row.querySelectorAll("[data-shop]"), function(btn){
      btn.addEventListener("click", function(){
        buyShopItem(SHOP_ITEMS[Number(btn.getAttribute("data-shop"))]);
      });
    });
  }
}



function renderGuardianChoices(){
  var R = regionNow();
  var hint = "執念核心：" + (GUARDIAN_RIDDLE[R.id] || "") +
    " 面對魘有五種選擇：打（力）、看穿（感，引用地區線索可直接點破）、說（魅）、防守（力，舉盾格擋換取洞察）、逃（敏，累積逃避）。";
  if (S.guardianFails > 0) hint += " 你看懂了一角（洞察 +" + insightBonus() + "），但壓迫感更重（-" + guardianPressure() + "）。" +
      (guardianTriesLeft() <= 1 ? "這是最後一次機會。" : "還能再試 " + guardianTriesLeft() + " 次。");
  else hint += " 行動前可先用背包道具，或開啟「引用記憶細節」換取判定 +3。";
  var trialCards = (R.trial || []).map(function(tr, ti){
    var tags = ["打 · 硬闖", "看穿 · 線索", "說 · 安撫"];
    return { tag:tags[ti] || "應對方式", text:tr.t,
      meta:"<b>需要判定</b> · " + ATTR_NAME[tr.attr] + "難度 <b>" + gEaseDc(tr.dc + 1) + "</b>（" + dcLabel(gEaseDc(tr.dc + 1)) +
        "）· 你的加值 <b>" + fmtSigned(bonusBreakdown(tr.attr, true,
          { intent:(IntentParser.parse(tr.t, { inventory:S.inventory, phase:"guardian" }).intent || "think"),
            skelId:"guardian", text:tr.t }).total) + "</b>" };
  });
  var area = renderSuggestionCards(trialCards.length ? trialCards : SUGGESTION_SETS.guardian,
    "地區之魘 · " + R.guardian + " · 點一下填入下方，可先改字再按『行動』", hint);
  var memHtml = memoryAdvantageHtml();
  if (memHtml){
    area.insertAdjacentHTML("afterbegin", memHtml);
    bindMemoryAdvantage(area);
  }
  if (S.echoFailed && !S.clues.echo){
    var cb = document.createElement("button");
    cb.className = "choice-btn"; cb.type = "button"; cb.style.gridColumn = "1/-1";
    cb.innerHTML = "<span>先追尋霧裡的記憶迴音（不花時間）</span>";
    cb.addEventListener("click", function(){ if (!S.busy) attemptClueRetry("guardian"); });
    area.appendChild(cb);
  }
  if (S.sup > 0 && (S.hp < S.maxHp || (S.maxMind && S.mind < S.maxMind))){
    var b = document.createElement("button");
    b.className = "choice-btn"; b.type = "button"; b.style.gridColumn = "1/-1";
    b.innerHTML = "<span>先休整再面對（補給 -1 · 回復體力與心神 · 不花時間）</span>";
    b.addEventListener("click", function(){ if (!S.busy) doRest("guardian"); });
    area.appendChild(b);
  }
  if (typeof battleDefendButtonHtml === "function"){
    var gDefHtml = battleDefendButtonHtml();
    if (gDefHtml){
      area.insertAdjacentHTML("beforeend", gDefHtml);
      bindBattleDefendButton(area);
    }
  }
  var rb = document.createElement("button");
  rb.className = "choice-btn"; rb.type = "button"; rb.style.gridColumn = "1/-1";
  rb.innerHTML = "<span>逃 · 轉身繞開這隻魘（累積「逃避」）</span><span class=\"note\">不正面交手直接穿去下一段，會累積「逃避」反應並略損判語。</span>";
  rb.addEventListener("click", function(){ if (!S.busy) retreatGuardian(); });
  area.appendChild(rb);
}


function gateChoices(){
  var choices = [];
  var hasLedger = !!((S.clues && S.clues.ledger) || (S.inventory && S.inventory.indexOf("灰色舊帳本") >= 0));
  if (hasLedger){
    choices.push({
      label:"★ 走回渡口，對江萊念出灰色舊帳本最後一行：「這筆，不用還了。我等過了。」",
      primary:true,
      note:"真結局 · 喚醒江萊——把這場一直重演的夏天還給他，也讓自己回到現實那一秒。",
      fn:function(){ endRun("true-wake"); }
    });
    choices.push({
      label:"★ 合上灰色舊帳本，不拆穿這場夏天，讓江萊繼續待在渡口",
      note:"真結局 · 讓他繼續作夢——你獨自走出白霧，雨聲留在身後。",
      fn:function(){ endRun("true-dream"); }
    });
  }
  var dom = typeof dominantReaction === "function" ? dominantReaction() : "face";
  var act3Map = { act3_face:"face", act3_letgo:"letgo", act3_rewrite:"rewrite", act3_immerse:"immerse", act3_evade:"evade" };
  var act3Pick = null;
  if (S.clues) Object.keys(act3Map).forEach(function(k){ if (S.clues[k]) act3Pick = act3Map[k]; });
  var mainEnd = act3Pick || dom || "face";
  var reactDefs = [
    { id:"face", label:"面對：帶著這段記憶走回原本的那一秒", note:"正視遺憾，帶著它醒回現實。" },
    { id:"letgo", label:"放手：向這場重演道別，平靜走出白霧", note:"明知無法重來，仍選擇往前走。" },
    { id:"mend", label:"彌補：記住這一路幫過的人，把未竟的善意帶回現實", note:"需要累積彌補或羈絆（目前彌補 " + ((S.reactions && S.reactions.mend) || 0) + " · 羈絆 " + S.bond + "）。", locked:!((S.reactions && S.reactions.mend >= 2) || S.bond >= 4) },
    { id:"rewrite", label:"改寫：親手留住改寫後的完美版本", note:"留在照你心意改好的重演裡。" },
    { id:"immerse", label:"沉溺：不再離開，留在這段安穩的重演裡", note:"留在白霧圍出的日常中，不再醒來。" },
    { id:"evade", label:"逃避：繼續往霧裡走，把那一刻甩在身後", note:"逃避走到盡頭，霧只會把你帶回下一個轉角。" }
  ];
  reactDefs.forEach(function(rd){
    choices.push({
      label:rd.label + (rd.id === mainEnd ? "（你的主要走向）" : ""),
      primary:!hasLedger && rd.id === mainEnd,
      disabled:!!rd.locked,
      note:rd.note,
      fn:function(){ endRun(rd.id); }
    });
  });
  return choices;
}


function showContinue(){
  if (QuestActions.active(S)) return QuestActions.renderActions();
  S.awaiting = true;
  if (S.pendingLevels > 0){
    renderChoices([{ label:"✦ 成長！翻開命運牌三選一", primary:true, fn:function(){ presentLevelUp(); } }]);
    return;
  }
  if (S.pendingSkill > 0){
    renderChoices([{ label:"✦ 記憶烙印：領取技能（技能庫或自創）", primary:true, fn:function(){ presentSkillLearn(); } }]);
    return;
  }
  if (S.pendingNext === "guardian-bargain"){
    var pactOk = canBloodPact();
    renderChoices([
      { label:"硬扛傷勢強行穿過", primary:pactOk, disabled:!pactOk,
        note: pactOk ? "體力上限永久 -" + BLOOD_PACT_HP + "（" + S.maxHp + " → " + (S.maxHp - BLOOD_PACT_HP) + "），判語重扣。"
                     : "你已經撐不住再承受永久損傷了。",
        fn:function(){ if (!S.busy && canBloodPact()) bloodPactGuardian(); } },
      { label:"轉身退開，繞出這座地區",
        note:"繞過這隻魘直接往前，累積逃避反應。",
        fn:function(){ if (!S.busy) leaveGuardianEmpty(); } }
    ]);
    return;
  }
  var label;
  if (S.pendingNext === "guardian" && S.phase === "guardian")
    label = guardianTriesLeft() <= 1
      ? "最後一次面對地區之魘（洞察 +" + insightBonus() + " · 壓迫 -" + guardianPressure() + "）"
      : "再次面對地區之魘（洞察 +" + insightBonus() + " · 壓迫 -" + guardianPressure() + " · 還能試 " + guardianTriesLeft() + " 次）";
  else if (S.pendingNext === "guardian" && S.regionIdx >= 2)
    label = "面對最後一座地區之魘";
  else if (S.pendingNext === "guardian") label = "面對這座地區的魘";
  else if (S.pendingNext === "gate") label = "走向霧的盡頭";
  else if (S.pendingNext === "time-end") label = "白霧合攏了……";
  else if (S.pendingNext === "interlude") label = "前往下一段分岔";
  else if (S.pendingNext === "tavern-end") label = "回酒館結算委託";
  else if (S.mode === "tavern") label = "繼續委託（第 " + Math.min(6, S.turnsUsed + 1) + " / 6 幕）";
  else label = "繼續（第 " + Math.min(turnCap(), S.turnsUsed + 1) + " / " + turnCap() + " 幕）";
  renderChoices([{ label:label, primary:true, fn:function(){ proceedNext(); } }]);
}

function updateInputState(){
  var input = $("free-input"), btn = $("free-send");
  if (!input || !btn || !S) return;
  btn.disabled = !!S.busy;
  btn.textContent = (S.busy ? (S._listening ? "霧在聽…" : "擲骰中…") : "行動");
  if (S.busy) input.placeholder = "骰子滾動中……";
  else if (S._rerollPending || S.levelUpOpen || S.skillLearnOpen) input.placeholder = "先做眼前的決定，選上面的選項";
  else if (S.awaiting) input.placeholder = "先繼續眼前的路，再行動";
  else if (S.phase === "interlude") input.placeholder = "請選擇下一段路線，或打字「前進」";
  else if (S.phase === "guardian") input.placeholder = "打、用線索看穿、開口安撫，或轉身逃走…";
  else if (S.phase === "gate") input.placeholder = "在霧的盡頭做出最後選擇——點上面的按鈕";
  else input.placeholder = "你想怎麼做？直接寫下來…";
}

/* 公開管線（唯一定義）：renderChoicesCore → GuardStages 世代
 * 標記後處理（stale 按鈕辨識）。 */
function renderChoices(choices){
  var r = renderChoicesCore(choices);
  if (typeof GuardStages !== "undefined" && GuardStages) r = GuardStages.renderChoicesPost(r);
  return r;
}
function renderChoicesCore(choices){
  var area = $("choices");
  area.innerHTML = "";
  choices.forEach(function(c){
    var b = document.createElement("button");
    b.className = "choice-btn" + (c.primary ? " primary" : "");
    b.type = "button";
    if (c.disabled) b.disabled = true;
    var inner = "<span>" + esc(c.label) + "</span>";
    if (c.tag) inner += '<span class="tag">' + esc(c.tag) + "</span>";
    if (c.note) inner += '<span class="note">' + esc(c.note) + "</span>";
    b.innerHTML = inner;
    if (!c.disabled) b.addEventListener("click", function(){ if (!S.busy) c.fn(); });
    area.appendChild(b);
  });
  
}

/* 擲骰動畫與提示卡（介面層） */
function animateCheck(cfg, roll, cb){
  S._checkPreview = { attr:cfg.attr, dc:cfg.dc,
    parts:roll.parts.slice(1), bonus:roll.total - roll.d20 };
  $("choices").innerHTML = "";
  renderAll();
  if (typeof playBattlePrelude === "function") playBattlePrelude(cfg);
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  setTimeout(function(){
    animateRoll(roll.d20, function(){ S._checkPreview = null; cb(); }, cfg.dc);
  }, reduced ? 60 : 900);
}

function animateRoll(finalVal, cb, dc){
$("choices").innerHTML = "";
var layer = $("dice-layer"), face = $("d20-face"), cap = $("dice-cap");
layer.hidden = false;
face.className = "d20 rolling";
cap.textContent = "骰子在霧裡滾動……" + (dc ? "（難度 " + dc + "）" : "");
var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
var land = function(){
face.textContent = finalVal;
face.className = "d20 landed" + (finalVal === 20? " crit": (finalVal === 1? " fumble": ""));
cap.textContent = finalVal === 20? "自然 20！": (finalVal === 1? "自然 1……": "擲出 " + finalVal);
setTimeout(function(){ layer.hidden = true; cb();}, reduced? 60: 420);
};
if (reduced){ land(); return;}
var n = 0;
var iv = setInterval(function(){
face.textContent = 1 + Math.floor(Math.random() * 20);
if (++n > 8){ clearInterval(iv); land();}
}, 75);
}

function renderHint(label, text){
$("choices").innerHTML = '<div class="hint-card"><span class="h-label">' + esc(label) + "</span>" + esc(text) + "</div>";
}

/* stale 按鈕冪等：同一顆按鈕只結算一次（介面層註冊） */
(function(){
  /* stale 按鈕：同一顆按鈕只結算一次；choices 同一輪只點一次 */
    document.addEventListener("click", function(ev){
      var b = ev.target && ev.target.closest ? ev.target.closest("button") : null;
      if (!b) return;
      if (b.classList && (b.classList.contains("lvl-card") || b.classList.contains("shop-btn") ||
          b.id === "skill-accept" ||
          (b.closest && b.closest("#choices") && !b.classList.contains("skill-chip") && !b.classList.contains("suggest-card") && !b.classList.contains("inv-trigger-btn")))){
        if (b.dataset.done54){ ev.stopPropagation(); ev.preventDefault(); return; }
        if (!(typeof S === "object" && S && S.busy)) b.dataset.done54 = "1";
      }
    }, true);
})();
