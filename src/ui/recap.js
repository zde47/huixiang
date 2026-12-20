/* 介面：故事回顧翻書。 */

/* ---------- 故事回顧：依本輪結構化事件日誌逐幕呈現 ---------- */
var recapScenes = [];

var recapIdx = 0;

var recapTimer = null;


function recapActorArt(scene){
  if (scene.npcId && NPCS[scene.npcId])
    return { html:npcArt(scene.npcId), label:NPCS[scene.npcId].name + " · " + NPCS[scene.npcId].title };
  if (scene.skel === "guardian" || scene.special === "guardian"){
    var R = null;
    REGIONS.forEach(function(r){ if (r.id === scene.region) R = r; });
    return { html:guardianArt(scene.region), label:(R ? R.guardian : "地區之魘") + " · 地區之魘" };
  }
  if (scene.skel === "ambush"){
    var R2 = null;
    REGIONS.forEach(function(r){ if (r.id === scene.region) R2 = r; });
    if (scene.region === "ruins") return { html:propArt("trap", scene.region), label:R2 ? R2.creature : "地區之魘" };
    return { html:monsterArt(scene.region), label:R2 ? R2.creature : "魘" };
  }
  var kind = EVENT_ACTOR[scene.skel];
  if (kind && kind !== "npc"){
    var labels = { trap:"異常路障", stall:"林姐的舊物攤", traveler:"迷途的旅人", runes:"貼滿紙條的牆",
      disaster:"記憶坍塌亂流", campfire:"避風歇腳處", rift:"記憶縫隙", altar:"靜謐的角落",
      crossroad:"鬼打牆岔路", lostpack:"遺失的帆布包" };
    return { html:propArt(kind, scene.region), label:((skelById(scene.skel) || {}).actorLabel) || labels[kind] || scene.title };
  }
  return null;
}

function buildRecapScenes(){
  var scenes = [];
  var summon = null;
  S.log.forEach(function(e){ if (e.type === "summon") summon = e; });
  var idDef = typeof identityById === "function" ? identityById(S.identity) : {};
  var card = typeof echoCardById === "function" ? echoCardById(S.echoCard) : null;
  scenes.push({
    kind:"opening", region:S.regions[0],
    title:S.mode === "tavern" ? questById(S.quest).title + " · " + S.charName : "入霧 · " + S.charName,
    action:idDef.name ? idDef.name + (card ? " · 回響卡〈" + card.name + "〉" : "") : S.charBg,
    text:S.mode === "tavern"
      ? questById(S.quest).desc
      : "白霧合攏的一瞬間，「" + S.charName + "」被拉進了這片由遺憾長出的世界。" +
        (idDef.skill ? "身分技能〈" + idDef.skill.name + "〉" : "") +
        (card ? "與回響卡〈" + card.name + "〉陪著你走過" + S.regions.map(regionName).join("、") + "。" : ""),
    deltas:["命運刻印 " + S.seed]
  });
  var resTexts = S.story.filter(function(e){ return e.k === "res"; }).map(function(e){ return e.t; });
  var checkCount = 0;
  S.log.forEach(function(e){
    if (e.type === "region-clue"){
      scenes.push({ kind:"clue", region:e.region, title:"區域殘響 · " + (e.regionName || regionName(e.region)),
        text:e.clue, deltas:["區域殘響已記錄"] });
    } else if (e.type === "check"){
      checkCount++;
      var region = e.region || S.regions[Math.min(2, Math.floor(((e.turn || 1) - 1) / 6))];
      var skel = e.skel || EVENT_NAME_SKEL[e.event] ||
        (e.special === "guardian" || /守護者/.test(e.event || "") ? "guardian" : null);
      var action = e.input || String(e.action || "").replace(/^自由行動：/, "");
      var deltas = (e.deltas || []).slice();
      if (e.shardGained) deltas.push("執念核心 +1（" + ((e.state && e.state.shards) || "") + "/3）");
      (e.echoesAdded || []).forEach(function(echo){
        deltas.push("回響〈" + (ECHO_LABEL[echo.type] || echo.type) + "〉「" + echo.text + "」");
      });
      scenes.push({
        kind:"check", region:region, regionName:e.regionName || regionName(region),
        skel:skel, special:e.special, npcId:e.npcId,
        title:(e.special === "guardian" ? "地區之魘遭遇" : "第 " + e.turn + " 幕") + " · " + e.event,
        action:action ? "你：" + action : "",
        outcome:e.outcome || (e.roll && e.roll.outcome),
        roll:e.roll,
        text:e.resultText || resTexts[checkCount - 1] || "",
        deltas:deltas, shard:!!e.shardGained
      });
    } else if (e.type === "levelup"){
      scenes.push({ kind:"levelup", region:e.region || S.regions[S.regionIdx],
        title:"升級 · Lv." + e.level, text:"你翻開命運牌——〈" + e.choice + "〉。牌面化作細光沉進掌心，身體裡有什麼悄悄變了。",
        deltas:[e.choice] });
    } else if (e.type === "rest"){
      scenes.push({ kind:"rest", region:e.region || S.regions[S.regionIdx], skel:"campfire",
        title:"營火休整", text:"營火、熱食、好好睡一覺。路還長，但今晚可以喘口氣。",
        deltas:e.deltas || [] });
    } else if (e.type === "guardian-retreat"){
      scenes.push({ kind:"retreat", region:e.region, skel:"guardian", special:"guardian",
        title:"繞開地區之魘 · " + e.guardian,
        text:"你轉身繞開" + e.guardian + "走進白霧深處，把這場正面交鋒留在了身後。",
        deltas:["累積逃避反應"] });
    } else if (e.type === "clue-retry"){
      scenes.push({ kind:"clue", region:e.region, title:e.ok ? "迴音拼齊" : "追尋迴音",
        text:e.ok ? "白霧裡的低語終於拼成清楚的一句——你聽懂了那道屬於自己的記憶迴音。"
                  : "聲音在霧裡散開，只剩半個模糊的尾音。",
        deltas:[e.ok ? "取得記憶迴音線索" : "線索未取得"] });
    } else if (e.type === "shop"){
      scenes.push({ kind:"shop", region:e.region, skel:"merchant", npcId:"lin",
        title:"舊物攤 · 買下" + e.item,
        text:"你付了 " + e.price + " 塊零錢，向林姐買下" + e.item + "。",
        deltas:["零錢 -" + e.price, "獲得" + e.item] });
    } else if (e.type === "item"){
      scenes.push({ kind:"item", region:e.region, title:"使用道具 · " + e.item,
        text:itemTraceLine(e.item), deltas:["使用「" + e.item + "」"] });
    } else if (e.type === "npc-question" || e.type === "guardian-question"){
      scenes.push({ kind:"question", region:e.region, npcId:e.npcId || null,
        skel:e.type === "guardian-question" ? "guardian" : null,
        special:e.type === "guardian-question" ? "guardian" : null,
        title:"提問", action:e.input ? "你：" + e.input : "",
        text:e.answer || "霧裡只有回音。", deltas:[] });
    } else if (e.type === "skill-learn"){
      var sk2 = e.skill || {};
      scenes.push({ kind:"skill", region:e.region, title:"記憶烙印 · 〈" + (sk2.name || "技能") + "〉",
        text:"記憶烙印〈" + (sk2.name || "技能") + "〉沉進了心口。" +
          (sk2.custom && sk2.verdict && sk2.verdict.seals && sk2.verdict.seals.length
            ? "規則天平的平衡條款：" + sk2.verdict.seals.join(" ") : "這份本事將陪著你走過後續的路。"),
        deltas:["學會記憶烙印〈" + (sk2.name || "技能") + "〉"] });
    } else if (e.type === "trade-refused"){
      scenes.push({ kind:"shop", region:e.region, skel:"merchant", npcId:"lin",
        title:"成交失敗", action:e.input ? "你：" + e.input : "",
        text:"口袋裡的零錢不夠，這筆交易沒有談成。",
        deltas:["未成交"] });
    }
  });
  var E = ENDINGS[S.ending] || { title:"結局", text:"" };
  var echoDeltas = (S.echoes || []).map(function(e){
    return "回響〈" + (ECHO_LABEL[e.type] || e.type) + "〉「" + e.text + "」";
  });
  scenes.push({
    kind:"ending", region:S.regions[S.regionIdx], title:E.title,
    text:E.text.replace("{route}", S.regions.map(regionName).join("、")) +
      (S.echoes && S.echoes.length
        ? "\n你說過的話都還留在霧裡：" + S.echoes.map(function(e){
            return "〈" + (ECHO_LABEL[e.type] || e.type) + "〉「" + e.text + "」"; }).join("；") + "。"
        : ""),
    deltas:(S.mode === "tavern"
      ? ["委託完成 " + (S.questWins || 0) + "/6 幕", "使用幕 " + S.turnsUsed + "/6"]
      : ["使用幕 " + S.turnsUsed + "/" + turnCap(), "碎片 " + S.shards + "/3"]).concat(
      ["羈絆 " + S.bond, "回響 " + S.echoes.length + " 道", "Lv." + S.level], echoDeltas)
  });
  return scenes;
}

function renderRecap(){
  if (!recapScenes.length) recapScenes = buildRecapScenes();
  recapIdx = clamp(recapIdx, 0, recapScenes.length - 1);
  var sc = recapScenes[recapIdx];
  var bg;
  if (sc.kind === "opening") bg = artImg(ART.cover, "scene-img");
  else if (sc.kind === "ending" && S.ending === "stay") bg = artImg(ART.cover, "scene-img");
  else if (sc.kind === "ending" && S.ending && S.ending.indexOf("lost") === 0) bg = artImg(ART.endLost, "scene-img");
  else if (sc.kind === "ending" && S.mode === "tavern") bg = artImg(ART.ev.stall, "scene-img");
  else if (sc.kind === "ending") bg = artImg(ART.ev.door, "scene-img");
  else bg = sceneImg(sc.region || S.regions[0], sc.special === "guardian");
  var actor = recapActorArt(sc);
  var ok = sc.outcome === "success" || sc.outcome === "crit";
  var playerCls = "recap-card player" + (sc.outcome && !ok ? " hurt" : "");
  var html = bg + regionParticles(sc.region || S.regions[0]) +
    '<div class="' + playerCls + '"><div class="fig">' + playerArt(S.identity) +
    '</div><div class="nameplate">' + esc(S.charName) + "</div></div>";
  if (actor)
    html += '<div class="recap-card actor-card"><div class="fig">' + actor.html +
      '</div><div class="nameplate">' + esc(actor.label) + "</div></div>";
  if (sc.shard) html += '<div class="recap-shard" aria-hidden="true">◆</div>';
  $("recap-stage").innerHTML = html;
  var badge = sc.outcome
    ? '<span class="recap-badge">' + outcomeText(sc.outcome) +
      (sc.roll ? " · d20 " + sc.roll.d20 + " ＝ " + sc.roll.total + " vs " + sc.roll.dc : "") + "</span>"
    : "";
  var chips = (sc.deltas && sc.deltas.length)
    ? '<div class="delta-chips">' + sc.deltas.map(function(d){
        return "<span>" + esc(d) + "</span>"; }).join("") + "</div>" : "";
  $("recap-caption").innerHTML =
    '<div class="rc-title">' + esc(sc.title) + badge + "</div>" +
    (sc.action ? '<p class="rc-action">' + esc(sc.action) + "</p>" : "") +
    '<p class="rc-text">' + esc(sc.text) + "</p>" + chips;
  $("recap-bar").style.width = Math.round((recapIdx + 1) / recapScenes.length * 100) + "%";
  var chapter = sc.kind === "opening" ? (S.mode === "tavern" ? "序章 · 接下委託" : "序章 · 召喚")
    : sc.kind === "ending" ? "終章 · 結局"
    : "第" + "一二三".charAt(Math.max(0, S.regions.indexOf(sc.region))) + "章 · " +
      (sc.regionName || regionName(sc.region || S.regions[0]));
  $("recap-chapter-l").textContent = chapter;
  $("recap-chapter-r").textContent = "回響大陸 · 故事回顧";
  $("recap-folio-l").textContent = "— " + (recapIdx * 2 + 1) + " —";
  $("recap-folio-r").textContent = "— " + (recapIdx * 2 + 2) + " —";
  $("recap-count").textContent = "第 " + (recapIdx + 1) + " / " + recapScenes.length + " 幕 · 第 " +
    (recapIdx * 2 + 1) + "–" + (recapIdx * 2 + 2) + " 頁";
  $("recap-prev").disabled = recapIdx <= 0;
  $("recap-next").disabled = recapIdx >= recapScenes.length - 1;
  $("recap-sub").textContent = S.mode === "tavern"
    ? S.charName + "的委託 · " + questById(S.quest).title
    : S.charName + "的這一趟路 · 命運刻印 " + S.seed + " · " + S.regions.map(regionName).join(" → ");
}

function stopRecapPlay(){
  if (recapTimer){ clearInterval(recapTimer); recapTimer = null; }
  var b = $("recap-play");
  if (b) b.textContent = "自動閱讀";
}

function openRecap(){
  recapScenes = buildRecapScenes();
  recapIdx = 0;
  stopRecapPlay();
  renderRecap();
  pageTransitionTo("recap");
}

var recapFlipping = false;

function recapStepTo(n){
  n = clamp(n, 0, recapScenes.length - 1);
  if (n === recapIdx){ renderRecap(); return; }
  var book = $("recap-book");
  if (!book || reducedMotion() || recapFlipping){ recapIdx = n; renderRecap(); return; }
  recapFlipping = true;
  var dir = n > recapIdx ? "flip-next" : "flip-prev";
  book.classList.remove("flip-next", "flip-prev");
  void book.offsetWidth;
  book.classList.add(dir);
  setTimeout(function(){ recapIdx = n; renderRecap(); }, 255);
  setTimeout(function(){ book.classList.remove(dir); recapFlipping = false; }, 600);
}

function recapGo(delta){
  stopRecapPlay();
  recapStepTo(recapIdx + delta);
}
