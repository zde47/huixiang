/* 介面：建議卡、自由輸入鎖定與繼續按鈕。 */

/* ---------- 可編輯建議卡 ---------- */
function fillSuggestion(text){
  var R = regionNow();
  var npcId = S.current ? S.current.npcId : null;
  return String(text)
    .replace(/\{npc\}/g, npcId ? NPCS[npcId].name : "對方")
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


function presentInterludeChoicesOnly(){
  var choices = [ { label:"繼續前進", primary:true, fn:function(){ presentEvent(); } } ];
  if (S.echoFailed && !S.clues.echo)
    choices.push({ label:"追尋霧裡的殘響（第二次取得殘影線索的機會 · 不花時間）",
      fn:function(){ attemptClueRetry(false); } });
  if (S.sup > 0 && S.hp < S.maxHp) choices.push({
    label:"營火休整（補給 -1 · HP +" + Math.min(20 + (S.anomaly === "harvest" ? 10 : 0), S.maxHp - S.hp) + " · 不花時間）",
    fn:function(){ doRest("interlude"); } });
  if (S.gold >= 18) choices.push({ label:"向路邊小販買補給（金幣 -18 · 補給 +1 · 不花時間）",
    fn:function(){ buySupply(18); } });
  renderChoices(choices);
}

function renderEventChoices(){
  if (QuestActions.active(S)) return QuestActions.renderActions();
  var sk = S.current.skel;
  var cards = SUGGESTION_SETS[sk.id] || SUGGESTION_SETS.guardian;
  var area = renderSuggestionCards(cards, "建議行動 · 點一下填入下方，可先改字再按『行動』",
    EVENT_HINTS[sk.id] || "眼前的局面還在等你決定。");
  if (sk.id === "merchant"){
    Array.prototype.forEach.call(area.querySelectorAll("button"), function(btn){
      var t = btn.textContent || "";
      var need = /討價還價/.test(t) ? 15 : (/鑑定|真貨/.test(t) ? 18 : 0);
      if (need && S.gold < need){
        btn.disabled = true;
        var n = document.createElement("span");
        n.className = "note";
        n.textContent = "錢袋不夠：莉姆要 " + need + " 枚金幣（現有 " + S.gold + "）。可以先看看別的貨、幫她做點事，或離開。";
        btn.appendChild(n);
      }
    });
    var row = document.createElement("div");
    row.className = "shop-row";
    row.innerHTML = SHOP_ITEMS.map(function(it, i){
      var owned = it.unique && S.inventory.indexOf(it.name) >= 0;
      var dis = S.gold < it.price || owned;
      return '<button type="button" class="shop-btn" data-shop="' + i + '"' +
        (dis ? " disabled" : "") + ">買" + esc(it.name) +
        " · <b>" + it.price + " 金幣</b><br />" + esc(it.desc) +
        (owned ? "（已擁有）" : (S.gold < it.price ? "（金幣不足，現有 " + S.gold + "）" : "（不花時間）")) + "</button>";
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
  var hint = "試煉之問：" + (GUARDIAN_RIDDLE[R.id] || "") +
    " 回答時說出證據＋結論（引用這片土地的殘響線索），可直接通過；猜錯會被震退並扣判語。下面三條是專屬試煉，也可以訴說、挑戰、承諾。";
  if (S.guardianFails > 0) hint += " 你看懂了一角（洞察 +" + insightBonus() + "），但威壓更重了（-" + guardianPressure() + "），判語也被扣了。" +
      (guardianTriesLeft() <= 1 ? "這是最後一次，再失手門就不開了。" : "還能再試 " + guardianTriesLeft() + " 次。");
  else hint += " 戰前可先從背包用道具。";
  var trialCards = (R.trial || []).map(function(tr){
    return { tag:"專屬試煉", text:tr.t,
      meta:"<b>需要判定</b> · " + ATTR_NAME[tr.attr] + "難度 <b>" + gEaseDc(tr.dc + 1) + "</b>（" + dcLabel(gEaseDc(tr.dc + 1)) +
        "）· 你的加值 <b>" + fmtSigned(bonusBreakdown(tr.attr, true,
          { intent:(IntentParser.parse(tr.t, { inventory:S.inventory, phase:"guardian" }).intent || "think"),
            skelId:"guardian", text:tr.t }).total) + "</b>" };
  });
  var area = renderSuggestionCards(trialCards.length ? trialCards : SUGGESTION_SETS.guardian,
    "守護者試煉 · " + R.guardian + " · 點一下填入下方，可先改字再按『行動』", hint);
  if (S.echoFailed && !S.clues.echo){
    var cb = document.createElement("button");
    cb.className = "choice-btn"; cb.type = "button"; cb.style.gridColumn = "1/-1";
    cb.innerHTML = "<span>先追尋霧裡的殘響，補齊殘影線索（不花時間）</span>";
    cb.addEventListener("click", function(){ if (!S.busy) attemptClueRetry("guardian"); });
    area.appendChild(cb);
  }
  if (S.sup > 0 && S.hp < S.maxHp){
    var b = document.createElement("button");
    b.className = "choice-btn"; b.type = "button"; b.style.gridColumn = "1/-1";
    b.innerHTML = "<span>先休整再戰（補給 -1 · HP +" +
      Math.min(20 + (S.anomaly === "harvest" ? 10 : 0), S.maxHp - S.hp) + " · 不花時間）</span>";
    b.addEventListener("click", function(){ if (!S.busy) doRest("guardian"); });
    area.appendChild(b);
  }
  var rb = document.createElement("button");
  rb.className = "choice-btn"; rb.type = "button"; rb.style.gridColumn = "1/-1";
  rb.innerHTML = "<span>繞道撤退，主動放棄這枚碎片</span><span class=\"note\">碎片不夠，歸還之門不會開啟——鐘聲響起時，霧會合攏。</span>";
  rb.addEventListener("click", function(){ if (!S.busy) retreatGuardian(); });
  area.appendChild(rb);
}


function gateChoices(){
  var canStay = S.bond >= 6 && !!S.clues.echo;
  var echoNote = S.echoes.length ? "你留下了 " + S.echoes.length + " 道回響。" : "你幾乎沒留下回響。";
  var stayProgress = "留下需要：羈絆 " + Math.min(S.bond, 6) + "/6 · 殘影線索 " +
    (S.clues.echo ? "已取得" : "未取得（可在門邊聆聽殘響補齊）") + "。";
  var choices = [
    { label: S.bond >= 4 ? "踏入歸還之門（帶著記憶回家）" : "踏入歸還之門（平靜地回家）", primary:true,
      note: echoNote + "門後是你房間的燈光。",
      fn:function(){ endRun(S.bond >= 4 ? "return-memory" : "return-calm"); } },
    { label:"留在回響大陸",
      note: canStay ? "霧裡的人影還在等你。有些羈絆，夠深了才留得住人。" + stayProgress
                    : "你回頭看了一眼霧裡——還有什麼沒做完，腳步邁不過去。" + stayProgress,
      disabled:!canStay, fn:function(){ endRun("stay"); } }
  ];
  if (!S.clues.echo)
    choices.push({ label:"聆聽門邊的殘響（補齊殘影線索 · 不花時間）",
      fn:function(){ attemptClueRetry("gate"); } });
  return choices;
}


function showContinue(){
  if (QuestActions.active(S)) return QuestActions.renderActions();
  S.awaiting = true;
  if (S.pendingLevels > 0){
    renderChoices([{ label:"✦ 升級！翻開命運牌三選一", primary:true, fn:function(){ presentLevelUp(); } }]);
    return;
  }
  if (S.pendingSkill > 0){
    renderChoices([{ label:"✦ 主神權柄：領取技能（技能庫或自創）", primary:true, fn:function(){ presentSkillLearn(); } }]);
    return;
  }
  if (S.pendingNext === "guardian-bargain"){
    var pactOk = canBloodPact();
    renderChoices([
      { label:"以血換門：拿下碎片", primary:pactOk, disabled:!pactOk,
        note: pactOk ? "最大 HP 永久 -" + BLOOD_PACT_HP + "（" + S.maxHp + " → " + (S.maxHp - BLOOD_PACT_HP) + "），判語重扣。"
                     : "你身上已經沒有可以再交出去的了。",
        fn:function(){ if (!S.busy && canBloodPact()) bloodPactGuardian(); } },
      { label:"空手離開，放棄這枚碎片",
        note:"碎片不夠，歸還之門不會開啟——鐘聲響起時，霧會合攏。",
        fn:function(){ if (!S.busy) leaveGuardianEmpty(); } }
    ]);
    return;
  }
  var label;
  if (S.pendingNext === "guardian" && S.phase === "guardian")
    label = guardianTriesLeft() <= 1
      ? "最後一次挑戰守護者（洞察 +" + insightBonus() + " · 威壓 -" + guardianPressure() + " · 再失手門就不開了）"
      : "再次挑戰守護者（洞察 +" + insightBonus() + " · 威壓 -" + guardianPressure() + " · 還能試 " + guardianTriesLeft() + " 次）";
  else if (S.pendingNext === "guardian" && S.regionIdx >= 2)
    label = "前往最後的守護者試煉";
  else if (S.pendingNext === "guardian") label = "前往守護者試煉";
  else if (S.pendingNext === "gate") label = "走向歸還之門";
  else if (S.pendingNext === "time-end") label = "鐘聲響起……";
  else if (S.pendingNext === "interlude") label = "前往下一區";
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
  else if (S._rerollPending || S.levelUpOpen || S.skillLearnOpen) input.placeholder = "先做眼前的決定，選上面的牌";
  else if (S.awaiting) input.placeholder = "先繼續眼前的路，再行動";
  else if (S.phase === "interlude") input.placeholder = "打字「前進」或按繼續前進";
  else if (S.phase === "guardian") input.placeholder = "訴說、承諾或威脅守護者…";
  else if (S.phase === "gate") input.placeholder = "門在等你做決定——按上面的按鈕";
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
          (b.closest && b.closest("#choices") && !b.classList.contains("skill-chip") && !b.classList.contains("suggest-card")))){
        if (b.dataset.done54){ ev.stopPropagation(); ev.preventDefault(); return; }
        if (!(typeof S === "object" && S && S.busy)) b.dataset.done54 = "1";
      }
    }, true);
})();
