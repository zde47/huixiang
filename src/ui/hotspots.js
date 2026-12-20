/* 介面：大家來找碴式「尋找線索」放大搜證畫布（方式二：先搜證、再決定；
 * 物件自然融入場景並僅帶極微弱閃光、無文字標籤；點中後才高亮並揭曉名稱與 d20 + 感知檢定）。 */

var INV_OPEN = false;
var INV_LAST_RESULT = null;
var INV_ACTIVE_ID = null;
var INV_MISS_COUNT = 0;

var INV_MISS_LINES = [
  "你仔細掃過這一角，只看見被雨打濕的霧氣與空景——試著留意畫面裡透出極微弱反光的細節。",
  "這裡沒有異狀。放慢視線，看看角落、地面或物體邊緣有沒有不協調的小物件。",
  "指尖掠過冰冷的空氣，什麼也沒摸到。再往畫面別處找找看。"
];

function hotspotSceneKey(hs){
  var skId = (S && S.current && S.current.skel) ? S.current.skel.id : "";
  return ((S && S.turnsUsed) || 0) + ":" + ((S && S.phase) || "") + ":" + skId + ":" + hs.id;
}

function hotspotEffectiveDc(hs){
  if (!hs || !hs.important || !hs.dc) return 0;
  if (hs.region){
    var fails = (S && S.regionRelicFails && S.regionRelicFails[hs.region]) || 0;
    return Math.max(8, hs.dc - fails * 2);
  }
  if (hs.id === "ferry_crate" && S && S.clues && S.clues.ledgerHint){
    return Math.max(10, hs.dc - 2);
  }
  return hs.dc;
}

function hotspotStatus(hs){
  if (!S || !hs) return "ready";
  var key = hotspotSceneKey(hs);
  if (S.hotspotsDone && S.hotspotsDone[key] === "ok") return "done";
  if (hs.region && S.regionClues && S.regionClues.indexOf(hs.region) >= 0) return "done";
  if (hs.eff && hs.eff.clue === "ledger" &&
      ((S.clues && S.clues.ledger) || (S.inventory && S.inventory.indexOf("灰色舊帳本") >= 0))) return "done";
  if (S.hotspotsDone && S.hotspotsDone[key] === "hazy") return "hazy";
  return "ready";
}

function currentSceneHotspots(){
  if (!S || S.mode === "tavern" ||
      (typeof QuestActions !== "undefined" && QuestActions.active(S)) ||
      S.awaiting || S._rerollPending || S.levelUpOpen || S.skillLearnOpen ||
      (S.phase !== "event" && S.phase !== "interlude")){
    return [];
  }
  var skId = (S.current && S.current.skel) ? S.current.skel.id : null;
  return hotspotsForScene(S.phase, skId, regionNow().id, S);
}

/* 避免地區遺物與事件隱藏物件在 16:9 搜證畫布中重疊 */
function layoutHotspots(list){
  var placed = [];
  var fallbacks = [[18, 70], [82, 74], [26, 36], [76, 36], [50, 28]];
  return list.map(function(hs){
    var x = hs.x, y = hs.y;
    var collides = function(cx, cy){
      return placed.some(function(p){ return Math.abs(p.x - cx) < 15 && Math.abs(p.y - cy) < 14; });
    };
    if (collides(x, y)){
      for (var i = 0; i < fallbacks.length; i++){
        if (!collides(fallbacks[i][0], fallbacks[i][1])){
          x = fallbacks[i][0]; y = fallbacks[i][1]; break;
        }
      }
    }
    placed.push({ x:x, y:y });
    return { hs:hs, x:x, y:y };
  });
}

/* 行動區按鈕：尋找線索（酒館模式或無可搜物件時不出現） */
function investigateButtonHtml(){
  var list = currentSceneHotspots();
  if (!list.length) return "";
  var doneN = list.filter(function(h){ return hotspotStatus(h) !== "ready"; }).length;
  var leftN = list.length - doneN;
  var label = leftN > 0
    ? "🔍 尋找線索 · 細看現場畫面（尚有 " + leftN + " 處細節 · 不消耗本幕行動）"
    : "🔍 重新查看現場畫面（本幕 " + list.length + " / " + list.length + " 處已檢視 · 不消耗本幕行動）";
  return '<button type="button" class="inv-trigger-btn' + (leftN === 0 ? " done" : "") + '" id="btn-investigate">' +
    esc(label) + "</button>";
}

function bindInvestigateButton(area){
  var b = area && area.querySelector("#btn-investigate");
  if (!b) return;
  b.addEventListener("click", function(){
    if (!S || S.busy || S.awaiting) return;
    openInvestigateModal();
  });
}

/* 供舞台更新時同步（若搜證視窗開著則即時刷新；平時主舞台保持乾淨） */
function renderHotspots(){
  if (INV_OPEN){
    var list = currentSceneHotspots();
    if (!list.length) closeInvestigateModal(true);
    else renderInvestigateCanvas();
  }
}

function openInvestigateModal(){
  if (!S || S.busy || S.awaiting || S.mode === "tavern") return;
  var list = currentSceneHotspots();
  if (!list.length){ toast("這個場景沒有需要細看的隱藏物件。"); return; }
  INV_OPEN = true;
  INV_ACTIVE_ID = null;
  INV_LAST_RESULT = null;
  INV_MISS_COUNT = 0;
  var modal = $("investigate-modal");
  if (modal) modal.hidden = false;
  renderInvestigateCanvas();
}

function closeInvestigateModal(silent){
  if (S && S.busy && !silent) return;
  INV_OPEN = false;
  INV_ACTIVE_ID = null;
  var modal = $("investigate-modal");
  if (modal) modal.hidden = true;
  if (!silent && S && !S.awaiting){
    if (S.phase === "event") renderEventChoices();
    else if (S.phase === "interlude") presentInterludeChoicesOnly();
  }
}

function renderInvestigatePanel(){
  var panel = $("inv-panel");
  if (!panel) return;
  if (INV_LAST_RESULT){
    var r = INV_LAST_RESULT;
    var rollHtml = "";
    if (r.roll && r.roll.d20){
      var partsStr = r.roll.parts.slice(1).map(function(p){ return esc(p[0]) + " " + fmtSigned(p[1]); }).join(" · ");
      var vCls = r.roll.outcome === "crit" ? "crit" : (r.roll.outcome === "fumble" ? "fumble" : (r.roll.outcome === "success" ? "ok" : "ng"));
      rollHtml = '<div class="roll-chip"><span>感知判定 · d20 <b>' + r.roll.d20 + "</b>" +
        (partsStr ? "（" + partsStr + "）" : "") + " ＝ <b>" + r.roll.total + "</b>，難度 <b>" + r.roll.dc +
        '</b></span><span class="verdict ' + vCls + '">' + outcomeText(r.roll.outcome) + "</span></div>";
    }
    var deltaHtml = (r.deltas && r.deltas.length)
      ? '<div class="delta-chips">' + r.deltas.map(function(d){ return '<span class="' + (d.up ? "up" : "down") + '">' + esc(d.t) + "</span>"; }).join("") + "</div>"
      : "";
    panel.innerHTML =
      '<div class="inv-res-head"><span class="inv-res-badge ' + (r.ok ? "ok" : "hazy") + '">' +
      (r.ok ? "✦ 發現線索" : "？模糊線索") + '</span><b class="inv-res-name">' + esc(r.label) + "</b></div>" +
      rollHtml +
      '<p class="inv-res-text">' + esc(r.text) + "</p>" +
      deltaHtml;
    return;
  }
  var list = currentSceneHotspots();
  var leftN = list.filter(function(h){ return hotspotStatus(h) === "ready"; }).length;
  var tip = leftN > 0
    ? "仔細觀察畫面中的角落與極微弱的反光，直接點擊可疑物件進行檢視（重要線索將擲 d20 + 感知，不消耗本幕行動）。"
    : "本幕所有可疑物件皆已檢視完畢，點右上角「← 返回決定」即可繼續選擇行動。";
  panel.innerHTML = '<p class="inv-tip">' + esc(tip) + "</p>";
}

function showInvestigateMiss(canvas, clientX, clientY){
  INV_MISS_COUNT++;
  if (canvas && canvas.getBoundingClientRect){
    var rect = canvas.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0 && typeof document !== "undefined" && document.createElement){
      var rx = clamp(((clientX - rect.left) / rect.width) * 100, 4, 96);
      var ry = clamp(((clientY - rect.top) / rect.height) * 100, 6, 94);
      var rip = document.createElement("span");
      rip.className = "inv-ripple";
      rip.style.left = rx + "%";
      rip.style.top = ry + "%";
      canvas.appendChild(rip);
      setTimeout(function(){ if (rip.remove) rip.remove(); }, 650);
    }
  }
  var panel = $("inv-panel");
  if (panel){
    var line = INV_MISS_LINES[(INV_MISS_COUNT - 1) % INV_MISS_LINES.length];
    panel.innerHTML = '<p class="inv-miss">' + esc(line) + "</p>";
  }
}

function renderInvestigateCanvas(){
  var canvas = $("inv-canvas");
  if (!canvas || !S) return;
  var R = regionNow();
  var skId = (S.current && S.current.skel) ? S.current.skel.id : null;
  var sceneName = (S.phase === "event" && S.current && S.current.skel) ? S.current.skel.name : R.name;
  var list = currentSceneHotspots();
  var laid = layoutHotspots(list);
  var doneN = list.filter(function(h){ return hotspotStatus(h) !== "ready"; }).length;

  var titleEl = $("inv-title");
  if (titleEl) titleEl.textContent = "現場搜證 · " + sceneName;
  var progEl = $("inv-progress");
  if (progEl) progEl.textContent = "已檢視 " + doneN + " / " + list.length;

  var bgSrc = (typeof hotspotSceneBackdrop === "function") ? hotspotSceneBackdrop(R.id, skId) : (ART.bg ? ART.bg(R.id) : "");
  var objsHtml = laid.map(function(item, i){
    var hs = item.hs;
    var st = hotspotStatus(hs);
    var active = INV_ACTIVE_ID === hs.id;
    var w = hs.w || 11, h = hs.h || 12, rot = hs.rot || 0;
    var cls = "inv-obj " + st + (hs.important ? " important" : " normal") + (active ? " active" : "");
    var aria = st === "ready" ? "可疑的場景物件" : hs.label;
    var propHtml = (typeof hotspotPropVisual === "function") ? hotspotPropVisual(hs) : "";
    var mark = st === "done"
      ? '<span class="inv-mark done" aria-hidden="true">✓</span>'
      : (st === "hazy" ? '<span class="inv-mark hazy" aria-hidden="true">？</span>'
      : '<span class="inv-glint" aria-hidden="true"></span>');
    return '<button type="button" class="' + cls + '" data-inv-idx="' + i + '"' +
      ' style="left:' + item.x + '%;top:' + item.y + '%;width:' + w + '%;height:' + h + '%;--rot:' + rot + 'deg"' +
      ' aria-label="' + esc(aria) + '"' + (st !== "ready" ? ' title="' + esc(hs.label) + '"' : "") + '>' +
      '<span class="inv-prop-wrap">' + propHtml + "</span>" + mark + "</button>";
  }).join("");

  canvas.innerHTML =
    (bgSrc ? '<img class="inv-bg" src="' + bgSrc + '" alt="" draggable="false" />' : "") +
    '<div class="inv-atmosphere" aria-hidden="true"></div>' +
    objsHtml +
    '<div class="inv-roll-layer" id="inv-roll-layer" hidden>' +
      '<div class="inv-roll-card" id="inv-roll-card"></div>' +
      '<div class="d20" id="inv-d20">?</div>' +
      '<div class="dice-cap" id="inv-dice-cap">感知檢定中……</div>' +
    "</div>";

  canvas.onclick = function(ev){
    if (!S || S.busy) return;
    if (ev && ev.target && ev.target.closest && ev.target.closest("[data-inv-idx]")) return;
    showInvestigateMiss(canvas, ev ? ev.clientX : 0, ev ? ev.clientY : 0);
  };

  Array.prototype.forEach.call(canvas.querySelectorAll("[data-inv-idx]"), function(btn){
    btn.addEventListener("click", function(ev){
      if (ev && ev.stopPropagation) ev.stopPropagation();
      var idx = Number(btn.getAttribute("data-inv-idx"));
      if (laid[idx]) inspectHotspot(laid[idx].hs);
    });
  });

  renderInvestigatePanel();
}

function animateInvestigateRoll(hs, roll, dc, cb){
  var layer = $("inv-roll-layer"), card = $("inv-roll-card"), face = $("inv-d20"), cap = $("inv-dice-cap");
  /* 若不在搜證視窗內（例如測試直接呼叫 inspectHotspot），退回主舞台 animateCheck */
  if (!INV_OPEN || !layer || !face || !cap){
    animateCheck({ attr:"感", dc:dc }, roll, cb);
    return;
  }
  var bonus = roll.total - roll.d20;
  var partsStr = roll.parts.slice(1).map(function(p){ return esc(p[0]) + " " + fmtSigned(p[1]); }).join(" · ");
  var need = Math.max(2, dc - bonus);
  if (card){
    card.innerHTML = '<span class="ck-label">發現可疑物件 · 感知判定</span>' +
      '<b>' + esc(hs.label) + '</b> · 難度 <b>DC ' + dc + '</b>（' + dcLabel(dc) + '）' +
      (partsStr ? "<br />" + partsStr : "") +
      ' ＝ 合計 <b>' + fmtSigned(bonus) + '</b> · 擲出 <b>' + need + "</b> 以上看清全貌";
  }
  layer.hidden = false;
  face.className = "d20 rolling";
  cap.textContent = "感知骰滾動中……（DC " + dc + "）";
  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finish = function(){
    face.textContent = roll.d20;
    face.className = "d20 landed" + (roll.d20 === 20 ? " crit" : (roll.d20 === 1 ? " fumble" : ""));
    cap.textContent = roll.d20 === 20 ? "自然 20！" : (roll.d20 === 1 ? "自然 1……" : "擲出 " + roll.d20);
    setTimeout(function(){
      layer.hidden = true;
      cb();
    }, reduced ? 40 : 480);
  };
  if (reduced){ setTimeout(finish, 40); return; }
  var n = 0;
  var iv = setInterval(function(){
    face.textContent = 1 + Math.floor(Math.random() * 20);
    if (++n > 8){ clearInterval(iv); finish(); }
  }, 75);
}

function applyHotspotOutcome(hs, ok, roll){
  if (!S || !hs) return;
  if (!S.hotspotsDone) S.hotspotsDone = {};
  var key = hotspotSceneKey(hs);
  S.hotspotsDone[key] = ok ? "ok" : "hazy";
  var eff = ok ? (hs.eff || {}) : (hs.failEff || {});
  var deltas = [];

  if (eff.regionClue){
    if (!S.regionClues) S.regionClues = [];
    if (S.regionClues.indexOf(eff.regionClue) < 0){
      S.regionClues.push(eff.regionClue);
      S.log.push({ turn:S.turnsUsed, type:"region-clue", region:eff.regionClue,
        regionName:regionName(eff.regionClue), clue:REGION_CLUES[eff.regionClue], via:"hotspot" });
    }
    if (S.regionHazyClues) delete S.regionHazyClues[eff.regionClue];
    deltas.push({ t:"取得地區遺憾線索", up:true });
  }
  if (!ok && hs.region){
    if (!S.regionHazyClues) S.regionHazyClues = {};
    if (!S.regionRelicFails) S.regionRelicFails = {};
    S.regionHazyClues[hs.region] = hs.failHint;
    S.regionRelicFails[hs.region] = (S.regionRelicFails[hs.region] || 0) + 1;
    deltas.push({ t:"記下模糊線索（後續仍可再查 · 難度降低）", up:true });
  }
  if (eff.clue){
    if (!S.clues) S.clues = {};
    if (!S.clues[eff.clue]){
      S.clues[eff.clue] = true;
      var cl = eff.clue === "ledger" ? "取得灰色舊帳本線索"
        : (eff.clue === "rift" ? "取得現實縫隙線索" : "取得重要線索");
      deltas.push({ t:cl, up:true });
    }
  }
  if (eff.clueHint){
    if (!S.clues) S.clues = {};
    S.clues[eff.clueHint + "Hint"] = true;
    deltas.push({ t:eff.clueHint === "ledger" ? "記下帳本模糊線索（後續仍可再查）" : "記下模糊線索", up:true });
  }
  if (eff.item){
    var uniqueKey = eff.item === "灰色舊帳本" || eff.item === "護身符";
    if (!uniqueKey || S.inventory.indexOf(eff.item) < 0){
      S.inventory.push(eff.item);
      if (typeof codexUnlock === "function") codexUnlock("items", eff.item);
      deltas.push({ t:"獲得道具「" + eff.item + "」", up:true });
    }
  }
  if (eff.flag === "insight"){
    var addI = addBonusNext(2, null);
    if (addI > 0) deltas.push({ t:"搜證洞察 · 下次判定 +" + addI, up:true });
  }
  if (eff.bonusNext){
    var addB = addBonusNext(eff.bonusNext, null);
    if (addB > 0) deltas.push({ t:"搜證線索 · 下次判定 +" + addB, up:true });
  }
  if (eff.gold){
    var gb = S.gold;
    S.gold = Math.max(0, S.gold + eff.gold);
    if (S.gold !== gb) deltas.push({ t:"零錢 " + fmtSigned(S.gold - gb), up:S.gold > gb });
  }
  if (eff.mind && S.mind != null){
    var mb = S.mind;
    if (typeof adjustMind === "function") adjustMind(eff.mind);
    else S.mind = clamp(S.mind + eff.mind, 0, S.maxMind || 100);
    if (S.mind !== mb) deltas.push({ t:"心神 " + fmtSigned(S.mind - mb), up:S.mind > mb });
  }
  if (ok && S.identity === "painter" && hs.important && S.paintedClues){
    var crid = regionNow().id;
    if (S.paintedClues.indexOf(crid) < 0){
      S.paintedClues.push(crid);
      deltas.push({ t:"描摹 · 畫下本區線索", up:true });
    }
  }

  var body = ok ? hs.successText : (hs.failHint || hs.desc);
  INV_LAST_RESULT = { id:hs.id, label:hs.label, ok:ok, text:body, roll:roll, deltas:deltas };
  INV_ACTIVE_ID = hs.id;

  pushStory("me", "現場搜證：" + hs.label);
  if (roll && roll.d20) pushStory("roll", "", roll);
  pushStory("res", body, { deltas:deltas });
  S.log.push({
    turn:S.turnsUsed + 1, type:"hotspot", id:hs.id, label:hs.label,
    important:!!hs.important, ok:ok, dc:roll ? roll.dc : 0, d20:roll ? roll.d20 : 0,
    total:roll ? roll.total : 0, region:regionNow().id,
    deltas:deltas.map(function(d){ return d.t; })
  });

  /* 方式二核心：不增加 turnsUsed、不設 awaiting，搜證完仍由下方主行動決定本幕 */
  S._stageOutcome = ok ? "success" : "fail";
  renderAll();
  spawnFloaters(deltas, ok ? "success" : "fail");
  if (S.phase === "event") renderEventChoices();
  else if (S.phase === "interlude") presentInterludeChoicesOnly();
  if (INV_OPEN) renderInvestigateCanvas();
  saveGame();
  if (!INV_OPEN) scrollDialogue();
}

function inspectHotspot(hs){
  if (!S || !hs || S.busy || S.awaiting || S.mode === "tavern") return;
  var st = hotspotStatus(hs);
  if (st === "done"){
    INV_LAST_RESULT = { id:hs.id, label:hs.label, ok:true, text:hs.successText, roll:null, deltas:[] };
    INV_ACTIVE_ID = hs.id;
    if (INV_OPEN) renderInvestigateCanvas();
    else toast("已經檢視過「" + hs.label + "」，線索已經收好了。");
    return;
  }
  if (st === "hazy"){
    INV_LAST_RESULT = { id:hs.id, label:hs.label, ok:false, text:hs.failHint || hs.desc, roll:null, deltas:[] };
    INV_ACTIVE_ID = hs.id;
    if (INV_OPEN) renderInvestigateCanvas();
    else toast("剛才已檢視過「" + hs.label + "」並記下模糊提示，先決定本幕行動吧。");
    return;
  }
  INV_ACTIVE_ID = hs.id;
  var dc = hotspotEffectiveDc(hs);
  if (!hs.important || dc <= 0){
    applyHotspotOutcome(hs, true, null);
    return;
  }
  S.busy = true;
  if (INV_OPEN) renderInvestigateCanvas();
  var skId = (S.current && S.current.skel) ? S.current.skel.id : "interlude";
  var savedMem = S.useMemoryAdvantage;
  var savedSkill = S.armedSkill;
  var savedBonus = S.bonusNext;
  var roll;
  try {
    S.useMemoryAdvantage = false;
    S.armedSkill = null;
    S.bonusNext = { all:0, byAttr:{} };
    roll = rollCheck("感", dc, { ctx:{ intent:"search", skelId:skId, text:hs.label } });
  } finally {
    S.useMemoryAdvantage = savedMem;
    S.armedSkill = savedSkill;
    S.bonusNext = savedBonus;
  }
  animateInvestigateRoll(hs, roll, dc, function(){
    S.busy = false;
    var ok = roll.outcome === "success" || roll.outcome === "crit";
    applyHotspotOutcome(hs, ok, roll);
  });
}

(function(){
  function bindModalClose(){
    var closeBtn = $("inv-close"), bg = $("inv-backdrop");
    if (closeBtn) closeBtn.addEventListener("click", function(){ closeInvestigateModal(false); });
    if (bg) bg.addEventListener("click", function(){ closeInvestigateModal(false); });
    document.addEventListener("keydown", function(ev){
      if (INV_OPEN && ev && ev.key === "Escape") closeInvestigateModal(false);
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bindModalClose);
  else bindModalClose();
})();
