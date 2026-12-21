/* 找貓支線行動層（QuestActions，保留既有重製）。 */


/* ---------- 條件式任務：固定行動、判定與續玩 ---------- */
var QuestActions = (function(){
  var definitions = { cat:CAT_QUEST_CORE };
  var savedRaw = null;
  var intentRequest = null;
  var readNotice = null;
  var animation = 0;

  var flowBranches = {
    offer:[
      ["打聽煤球的情報", "ask_habits_offer ask_appearance_offer ask_fear_offer"],
      ["向老婆婆借東西", "borrow_bell_offer borrow_blanket_offer borrow_basket_offer"],
      ["商量訂金", "deposit"]
    ],
    investigate:[
      ["魚販攤位", "vendor buy_fish buy_jerky buy_rope"],
      ["酒館後巷", "alley track check_alley_direction infer_warehouse"],
      ["民宅屋頂", "roof"],
      ["回酒館準備", "back_to_tavern ask_habits_investigate ask_appearance_investigate ask_fear_investigate borrow_bell_investigate borrow_blanket_investigate borrow_basket_investigate borrow_repair_seals"]
    ],
    entrance:[
      ["勘查倉庫與附近", "inspect_entrance prepare_return"],
      ["鑰匙路線", "borrow_key ledger open_key"],
      ["鐵鎖路線", "take_picks pick_lock"],
      ["推開門框", "break_frame"],
      ["攀上破窗", "climb_window rope_window shape_window"]
    ],
    rescue:[
      ["移開貨箱", "remove_load float_load"],
      ["支撐架腳", "brace_shelf brace_with_wedge"],
      ["槓桿救援", "lever brace_and_lever"],
      ["直接救援", "lift_shelf pull_cat"]
    ],
    trust:[
      ["安撫煤球", "trust_bell trust_blanket trust_fish soothe soothe_roll"],
      ["照顧與接近煤球", "treat_cat approach_again"],
      ["帶走煤球", "lift_cat use_basket grab_cat"]
    ],
    dog:[
      ["觀察野狗", "observe_dog"],
      ["發現幼犬", "observe_puppies"],
      ["包紮野狗", "treat_dog"],
      ["援助母狗與幼犬", "aid_dogs"],
      ["正面應對", "face_dog calm_dog intimidate_dog"],
      ["避開野狗", "sneak_dog bypass_dog distract_dog"]
    ],
    return:[
      ["交還煤球", "deliver bargain decline_reward"],
      ["安置幼犬", "shelter_dogs"]
    ]
  };
  var flowButton = '<button class="btn ghost cat-flow-open" type="button" aria-haspopup="dialog">劇情路線</button>';

var flowEndings = [
    ["平安交還", "平安交還"], ["朋友", "朋友"], ["遺憾", "遺憾"],
    ["late", "委託逾時"], ["hp", "途中倒下"], ["abandoned", "中止委託"]
  ];

  function currentFlowRecords(state){
    if (!active(state) || state.quest !== "cat" || !Array.isArray(state.log)) return [];
    var records = [];
    state.log.forEach(function(entry){
      if (!entry.skel || !entry.skel.startsWith("cat-core-")) return;
      if (entry.type === "event-start")
        records.push({ type:entry.type, skel:entry.skel, event:entry.event, desc:entry.desc });
      else if (entry.type === "check" && entry.questAction)
        records.push({ type:entry.type, skel:entry.skel, questAction:entry.questAction, action:entry.action,
          outcome:entry.outcome, resultText:entry.resultText, rolled:!!entry.roll, slots:entry.slots, deltas:entry.deltas });
    });
    if (state.questRun.result){
      var result = state.questRun.result;
      records.push({ type:"ending", ending:result.ending, reason:result.reason, text:result.text,
        grade:result.grade, achievement:result.achievement, timeUsed:state.questRun.timeUsed });
    }
    return records;
  }

  // 保留每種已見結果。反覆走同一條路時，旅程數量與擲點不會增加收藏大小。
  function mergeFlowRecords(history, recent){
    var records = new Map();
    history.concat(recent).forEach(function(entry){
      var fields = entry.type === "ending" ? [entry.ending, entry.reason, entry.text] :
        entry.type === "event-start" ? [entry.skel, entry.event, entry.desc] :
        [entry.skel, entry.questAction, entry.outcome, entry.resultText, entry.rolled];
      records.set(JSON.stringify([entry.type].concat(fields)), entry);
    });
    return Array.from(records.values());
  }

  function flowHistory(meta){
    return Array.isArray(meta.catRouteHistory) ? meta.catRouteHistory : [];
  }

  function archiveFlow(meta, state){
    var history = flowHistory(meta);
    var merged = mergeFlowRecords(history, currentFlowRecords(state));
    if (merged.length === history.length) return false;
    meta.catRouteHistory = merged;
    return true;
  }

  function savedCatRun(){
    try {
      var state = JSON.parse(StorageAdapter.get(SAVE_KEY) || "null");
      return active(state) && state.quest === "cat" ? state : null;
    } catch (err){ return null; }
  }

  function flowStages(state, fromHall){
    var q = state && state.questRun, scenes = Object.keys(flowBranches);
    var history = mergeFlowRecords(flowHistory(loadMeta()), currentFlowRecords(state));
    var endings = history.filter(function(entry){ return entry.type === "ending"; });
    var rows = scenes.map(function(id){
      var entries = history.filter(function(entry){ return entry.skel === "cat-core-" + id; });
      var current = !fromHall && q && !q.result && q.sceneId === id;
      var branches = flowBranches[id].map(function(branch, index){
        var actions = branch[1].split(" ");
        var observed = entries.filter(function(entry){ return actions.includes(entry.questAction); });
        return { id:id + ":" + index, title:branch[0], entries:observed,
          unseen:actions.length - new Set(observed.map(function(entry){ return entry.questAction; })).size };
      });
      return { main:{ id:id, title:CAT_QUEST_CORE.scenes[id].title, current:current, entries:entries,
        unlocked:entries.length > 0 }, branches:branches };
    });
    rows.push({ main:{ id:"ending", unlocked:endings.length > 0, entries:endings, title:"委託結局" },
      branches:flowEndings.map(function(ending, index){
        return { id:"ending:" + index, title:ending[1], entries:endings.filter(function(entry){
          return (entry.ending || entry.reason) === ending[0];
        }) };
      }) });
    return rows;
  }

  function mountFlow(){
    var dialog = $("cat-flow-dialog");
    if (dialog) return dialog;
    dialog = document.createElement("dialog");
    dialog.id = "cat-flow-dialog";
    dialog.setAttribute("aria-labelledby", "cat-flow-title");
    dialog.setAttribute("aria-describedby", "cat-flow-hint");
    dialog.innerHTML = '<div class="cat-flow-head"><div><h2 id="cat-flow-title">劇情路線</h2>' +
      '<p id="cat-flow-hint">點選亮起的節點，回看歷次走過的場景與已解鎖的結果。</p></div>' +
      '<button type="button" class="btn ghost cat-flow-close" autofocus>關閉</button></div>' +
      '<div class="cat-flow-body"><div class="cat-flow-map" role="region" aria-label="事件圖"></div>' +
      '<section class="cat-flow-detail" aria-label="節點詳情" aria-live="polite" tabindex="0"></section></div>';
    dialog.querySelector(".cat-flow-close").onclick = function(){ dialog.close(); };
    dialog.addEventListener("keydown", function(event){
      if (event.key === "Escape") event.stopPropagation();
    });
    dialog.querySelector(".cat-flow-map").addEventListener("click", function(event){
      var button = event.target.closest("button[data-node]");
      if (button) selectFlowNode(dialog, button.dataset.node);
    });
    document.body.appendChild(dialog);
    
    
    
    return dialog;
  }

  function selectFlowNode(dialog, id, resetScroll){
    var node = dialog.flowNodes.get(id);
    if (!node) return;
    dialog.dataset.node = id;
    var detail = dialog.querySelector(".cat-flow-detail");
    dialog.querySelectorAll("button[data-node]").forEach(function(button){
      button.setAttribute("aria-pressed", String(button.dataset.node === id));
    });
    var lead = '<h3>' + esc(node.title) + '</h3>';
    var resultsByAction = new Map();
    node.entries.forEach(function(entry){
      if (entry.type !== "check") return;
      var outcomes = resultsByAction.get(entry.questAction);
      if (!outcomes){
        outcomes = new Set();
        resultsByAction.set(entry.questAction, outcomes);
      }
      outcomes.add(entry.outcome === "success" || entry.outcome === "crit" ? "成功" : "失敗");
    });
    var noted = new Set();
    var records = node.entries.map(function(entry){
      if (entry.type === "ending"){
        return "<li><b>" + esc(entry.ending || "委託未完成") + "</b><p>" + esc(entry.text) + "</p>" +
          '<p class="cat-flow-meta">' + (entry.grade ? "評級 " + esc(entry.grade) + " · " : "") +
          "耗時 " + esc(entry.timeUsed) + " 段" +
          (entry.achievement ? " · 成就「霧中的一家人」" : "") + "</p></li>";
      }
      if (entry.type === "event-start")
        return "<li><b>" + esc(entry.event) + "</b><p>" + esc(entry.desc) + "</p></li>";
      var summary = (entry.rolled || entry.outcome !== "success" ? outcomeText(entry.outcome) : "完成") +
        (entry.slots ? " · 耗時 " + entry.slots + " 段" : "");
      var deltas = entry.deltas && entry.deltas.length ? " · " + entry.deltas.join("、") : "";
      var outcomes = resultsByAction.get(entry.questAction);
      var unseen = "";
      if (!noted.has(entry.questAction) && outcomes.size === 1 && CAT_QUEST_CORE.actions[entry.questAction]?.check){
        noted.add(entry.questAction);
        unseen = '<p class="cat-flow-meta">🔒 ' + (outcomes.has("成功") ? "失敗" : "成功") + "結果未解鎖</p>";
      }
      return "<li><b>" + esc(entry.action) + "</b><p>" + esc(entry.resultText) + "</p>" +
        '<p class="cat-flow-meta">' + esc(summary + deltas) + "</p>" + unseen + "</li>";
    });
    detail.innerHTML = lead + '<ol class="cat-flow-records">' + records.join("") + "</ol>" +
      (node.unseen ? '<p class="cat-flow-meta">🔒 還有 ' + node.unseen + " 個選擇尚未觸發。</p>" : "");
    if (resetScroll !== false) detail.scrollTop = 0;
  }

  function refreshFlow(dialog, reopen){
    if (!dialog || (!reopen && !dialog.open)) return;
    var fromHall = dialog.dataset.hall === "true";
    if (fromHall && !reopen) return;
    var state = fromHall ? savedCatRun() : S;
    var q = state && state.questRun;
    var key = q ? q.runId + ":" + state.log.length + ":" + q.sceneId + ":" + !!q.result : "";

    if (!reopen && dialog.dataset.key === key) return;
    dialog.dataset.key = key;
    var map = dialog.querySelector(".cat-flow-map");
    var focused = document.activeElement.dataset.node;
    var rows = flowStages(state, fromHall);
    dialog.flowNodes = new Map();
    function button(node, main){
      var css = ' class="cat-flow-node" type="button"';
      if (!(main ? node.unlocked : node.entries.length))
        return "<button" + css + " disabled>🔒 " + (main ? "未解鎖場景" : "未觸發") + "</button>";
      dialog.flowNodes.set(node.id, node);
      return "<button" + css + ' data-node="' + esc(node.id) + '">' + esc(node.title) +
        (node.current ? '<span class="cat-flow-current">目前</span>' : "") + "</button>";
    }
    map.innerHTML = '<ol class="cat-flow-rows">' + rows.map(function(row){
      return '<li class="cat-flow-row"' + (row.main.unlocked ? " data-reached" : "") + ">" +
        button(row.main, true) + (row.branches.length ? '<div class="cat-flow-branches">' +
        row.branches.map(function(node){ return button(node, false); }).join("") + "</div>" : "") + "</li>";
    }).join("") + "</ol>";
    var previous = dialog.dataset.node;
    var id = !reopen && dialog.flowNodes.has(previous) ? previous :
      !fromHall && q ? (q.result ? "ending" : q.sceneId) : dialog.flowNodes.keys().next().value;
    if (!dialog.flowNodes.has(id)){
      delete dialog.dataset.node;
      dialog.querySelector(".cat-flow-detail").textContent = "還沒有解鎖的節點。接下找貓委託後，走過的場景與實際發生的結果會亮起。";
      map.scrollTop = 0;
      return;
    }
    selectFlowNode(dialog, id, reopen || id !== previous);
    var nodeButton = map.querySelector('button[data-node="' + id + '"]');
    if (reopen) map.scrollTop += nodeButton.getBoundingClientRect().top - map.getBoundingClientRect().top - 14;
    else if (focused && dialog.flowNodes.has(focused))
      map.querySelector('button[data-node="' + focused + '"]').focus({ preventScroll:true });
  }

  function showHallFlow(event){ showFlow(event, true); }

  function showFlow(event, fromHall){
    if (!fromHall && (!active(S) || S.quest !== "cat")) return;
    var dialog = mountFlow();
    if (dialog.open) return;
    dialog.dataset.hall = String(!!fromHall);
    event.currentTarget.focus({ preventScroll:true });
    dialog.showModal();
    refreshFlow(dialog, true);
  }


  function clone(value){ return JSON.parse(JSON.stringify(value)); }
  function definition(state){
    var q = state && state.questRun;
    return q && state.mode === "tavern" && state.quest === q.definitionId &&
      Object.prototype.hasOwnProperty.call(definitions, q.definitionId) && definitions[q.definitionId];
  }
  function active(state){
    var def = definition(state);
    return !!(def && state.questRun.schemaVersion === def.version);
  }
  function blocksMutation(){
    return active(S) && !!(S.questRun.pendingAction || S.questRun.result);
  }
  function withState(state, fn){
    var previous = S;
    S = state;
    try { return fn(); } finally { S = previous; }
  }
  function init(state){
    var def = definitions[state.quest];
    var suffix = typeof crypto !== "undefined" && typeof crypto.randomUUID === "function" ?
      crypto.randomUUID() : Date.now() + "-" + Math.random().toString(36).slice(2);
    state.questRun = Object.assign(def.initial(), {
      definitionId:def.id, schemaVersion:def.version, runId: suffix, revision:0,
      pendingAction:null, lastActionId:null, result:null, pendingSettlement:null
    });
  }
  function project(state, entered){
    var def = definition(state);
    var q = state.questRun;
    q.sceneId = def.next(q);
    var scene = def.describe ? def.describe(q) : def.scenes[q.sceneId];
    var id = def.id + "-core-" + q.sceneId;
    var region = withState(state, regionNow);
    EVENT_ACTOR[id] = scene.actor;
    state.current = { skel:{ id:id, name:scene.title, desc:scene.text, quest:def.id,
      actorLabel:scene.title, options:[] }, region:region, npcId:null, affix:null, guardian:false };
    if (!entered) return;
    state.story.push({ k:"h", t:scene.title }, { k:"n", t:scene.text });
    state.log.push({ type:"event-start", turn:state.turnsUsed, skel:id, event:scene.title,
      region:region.id, regionName:region.name, desc:scene.text, npcId:null, affix:null });
  }
  function sameSlot(){ return StorageAdapter.get(SAVE_KEY) === savedRaw; }
  function persist(state){
    /* devDirty 局只更新記憶體中的 S：不檢查也不覆寫正式存檔槽 */
    if (state && state.devDirty === true){ S = state; return true; }
    try {
      if (!sameSlot()){ toast("這趟旅程的存檔已變更，請重新讀取。"); return false; }
      state.rngState = RNG.state();
      var raw = JSON.stringify(Object.assign({}, state, { busy:false, _checkPreview:null }));
      StorageAdapter.set(SAVE_KEY, raw);
      savedRaw = raw;
      S = state;
      return true;
    } catch (err){
      toast("這次未能存檔，行動尚未結算。");
      return false;
    }
  }
  function saveShared(){
    if (blocksMutation()) return;
    var draft = clone(S);
    draft.questRun.revision++;
    if (persist(draft)){ syncTravelerFromRun(); renderActions(); return; }
    if (savedRaw){
      S = JSON.parse(savedRaw);
      RNG.setState(S.rngState);
      renderAll();
      renderActions();
    }
  }
  function completeOpening(state){
    var q = state.questRun;
    if (!q.openingCarry) return state;
    try {
      if (!sameSlot()) throw new Error("quest-slot-changed");
      var meta = loadMeta(), receipt = meta.questOpeningReceipt;
      if (!receipt || receipt.runId !== q.runId){
        var queue = meta.queue.slice();
        var items = [];
        q.openingCarry.forEach(function(wanted){
          var index = queue.findIndex(function(item){ return item.name === wanted.name && item.from === wanted.from; });
          if (index >= 0) items.push(queue.splice(index, 1)[0]);
        });
        receipt = { runId:q.runId, items:items };
        meta.queue = queue;
        meta.questOpeningReceipt = receipt;
        if (!sameSlot()) throw new Error("quest-slot-changed");
        StorageAdapter.set(META_KEY, JSON.stringify(meta));
      }
      // 能遊玩的快照才包含帶入物。若最後一次寫入失敗，讀檔依收據完成同一次帶入。
      var draft = clone(state);
      addOpeningItems(draft, receipt.items);
      draft.questRun.openingCarry = null;
      var names = receipt.items.map(function(item){ return item.name; });
      draft.log[0].queue = names;
      if (names.length) draft.story.splice(2, 0, { k:"n", t:"出發前，你把封存與恩賜換得的東西清點了一遍：" +
        names.join("、") + "，都帶在身上了。" });
      return persist(draft) ? draft : null;
    } catch (err){
      toast("開局道具尚未帶入。請從大廳接續這趟旅程。");
      return null;
    }
  }

  function begin(){
    animation++;
    project(S, true);
    var previousRaw = savedRaw;
    try { savedRaw = StorageAdapter.get(SAVE_KEY); }
    catch (err){ savedRaw = null; }
    if (persist(S) && completeOpening(S)) return true;
    savedRaw = previousRaw;
    return false;
  }
  function clock(q){
    if (q.timeUsed >= 9) return "第 3 天 · 入夜結束";
    return tavernClock(q.timeUsed);
  }
  function guard(action, state){
    var q = state.questRun;
    if (!action || action.scene !== q.sceneId) return "這裡不能做這個行動。";
    var why = action.guard && action.guard(q, state);
    if (why) return why;
    if (action.item && !q.questInventory[action.item])
      return "你沒有" + definition(state).items[action.item] + "。";
    if (action.supplyItem && !state.inventory.includes(action.supplyItem))
      return "你的背包裡沒有" + action.supplyItem + "。";
    return "";
  }
  function feedback(text){
    var status = $("quest-core-feedback");
    if (status && active(S)){
      status.dataset.revision = S.questRun.runId + ":" + S.questRun.revision;
      status.dataset.message = text;
      inputFeedback();
    } else toast(text);
    if (typeof window.__refreshSeatVerify === "function") window.__refreshSeatVerify();
  }
  function noRoll(){ return { outcome:"success" }; }

  function actionCheck(action, q){
    return typeof action.check === "function" ? action.check(q) : action.check;
  }
  function actionCost(action, q){ return typeof action.cost === "function" ? action.cost(q) : action.cost; }
  function readAction(action, q, state){
    return action.read ? action.read(q, state) : action.again && action.again(q, state);
  }
  function applyAction(action, q, state, ok){
    if (action.spend) q.questInventory[action.item]--;
    if (action.supplyItem) state.inventory.splice(state.inventory.indexOf(action.supplyItem), 1);
    return action.apply(q, state, ok);
  }
  function skillId(index){ return "skill_" + index; }
  function buildQuestIntentContext(state){
    var def = definition(state), q = state.questRun, targets = {}, actions = {};
    var tools = Object.assign({}, def.items, def.intentTools);
    var available = {}, clues = {}, skills = {};
    Object.keys(tools).forEach(function(id){
      if (def.hasIntentTool(id, q, state)) available[id] = tools[id];
    });
    Object.keys(q.cluesById).forEach(function(id){
      if (def.clues[id]) clues[id] = def.clues[id];
    });
    state.skills.forEach(function(skill, i){
      if (skill.uses > 0 && state.turnsUsed >= (skill.cdUntil || 0))
        skills[skillId(i)] = { name:skill.name, attributes:skill.attrs || [skill.attr], armed:state.armedSkill === i };
    });
    Object.keys(def.actions).forEach(function(id){
      var action = def.actions[id];
      var followCat = q.sceneId === "rescue" && action.scene === "trust" && action.intent.targetId === "cat";
      if ((!followCat && action.scene !== q.sceneId) || !def.intentVisible(action, q)) return;
      var meta = action.intent;
      targets[meta.targetId] = def.intentTargets[meta.targetId];
      var publicId = id === "observe_puppies" ? "inspect_drain" : id;
      var offered = actions[publicId] = Object.assign({ label:action.label }, meta);
      var why = guard(action, state);
      if (why) offered.condition = why;
      else if (!readAction(action, q, state)) {
        var check = actionCheck(action, q);
        offered.cost = actionCost(action, q);
        if (check) offered.check = check;
      }
    });
    return { protocol:QuestIntentProtocol.protocol, sceneId:q.sceneId, locationId:q.locationId,
      scene:state.current.skel.desc, goal:"找到煤球、安全帶回酒館交給老婆婆",
      timeLeft:def.limit - q.timeUsed, gold:state.gold, situation:def.intentSituation(q),
      targets:targets, clues:clues, tools:available, skills:skills,
      actions:Object.keys(actions).map(function(id){ return Object.assign({ actionType:id }, actions[id]); }) };
  }
  function matchStep(step, state, knownActions){
    var def = definition(state), q = state.questRun;
    var action = def.actions[step.actionType];
    var meta = action && action.intent;
    if (!meta || (knownActions && !knownActions.has(step.actionType)) || step.targetId !== meta.targetId ||
        !def.intentVisible(action, q))
      return "目前的場景沒有這個行動或對象。";
    var why = guard(action, state);
    if (why) return why;
    if (!meta.toolSets.some(function(set){
      return set.length === step.toolIds.length && set.every(function(id){ return step.toolIds.includes(id); });
    }) || !step.toolIds.every(function(id){ return def.hasIntentTool(id, q, state); }))
      return "這個行動需要相符、實際持有或能在現場使用的工具。";
    if (!step.evidenceIds.every(function(id){ return meta.matchingEvidence.includes(id) && !!q.cluesById[id]; }) ||
        step.evidenceIds.length + (step.toolIds.includes("collar") ? 1 : 0) < meta.minimumEvidence)
      return "這個行動需要已取得且有關的線索。";
    if (step.skillId !== ""){
      var index = state.armedSkill;
      var skill = index == null ? null : state.skills[index];
      var check = actionCheck(action, q);
      if (!skill || step.skillId !== skillId(index) || skill.uses <= 0 ||
          state.turnsUsed < (skill.cdUntil || 0) || !check || !skillFits(skill, check[0]) || readAction(action, q, state))
        return "請先啟用目前可用、符合判定屬性的權柄。";
    }
    return "";
  }
  function preflight(steps, state, knownActions){
    var draft = clone(state), q = draft.questRun, def = definition(draft);
    for (var i = 0; i < steps.length; i++){
      var step = steps[i];
      var why = q.cat.returned ? "委託已經交還。" : matchStep(step, draft, knownActions);
      if (why) return "第 " + (i + 1) + " 步：" + why;
      var action = def.actions[step.actionType];
      if (readAction(action, q, draft)) continue;
      var cost = actionCost(action, q), check = actionCheck(action, q);
      if (q.timeUsed + cost > def.limit) return "第 " + (i + 1) + " 步會超過剩餘時光。";
      q.timeUsed += cost;
      if (cost || check) draft.turnsUsed++;
      if (check){
        var skill = draft.armedSkill == null ? null : draft.skills[draft.armedSkill];
        if (skillFits(skill, check[0])){
          skill.uses--;
          skill.cdUntil = draft.turnsUsed + skill.cooldown;
          draft.armedSkill = null;
        }
      }
      applyAction(action, q, draft, true);
      q.sceneId = def.next(q);
    }
    return "";
  }

  function planLocked(){ return S.busy || S.levelUpOpen || S.skillLearnOpen || S.pendingLevels > 0; }
  function changePlan(state, plan){
    state.questRun.intentPlan = plan;
    state.questRun.revision++;
  }
  function stopPlan(message){
    if (S.questRun.intentPlan){
      var draft = clone(S);
      changePlan(draft, null);
      if (!persist(draft)) return false;
      renderActions();
    }
    feedback(message);
    return false;
  }
  function nextPlan(plan){
    return plan && plan.index + 1 < plan.steps.length ?
      { id:plan.id, index:plan.index + 1, steps:plan.steps } : null;
  }
  function validPlan(plan, def){
    return plan && typeof plan.id === "string" && Number.isInteger(plan.index) && plan.index >= 0 &&
      Array.isArray(plan.steps) && plan.index < plan.steps.length &&
      QuestIntentProtocol.validate({ protocol:QuestIntentProtocol.protocol, kind:"action",
        goal:"續玩", reason:"", steps:plan.steps }) &&
      plan.steps.every(function(step){ return !!def.actions[step.actionType]; });
  }
  function continuePlan(plan){
    if (!plan || planLocked()) return false;
    var q = S.questRun;
    var step = plan.steps[plan.index];
    var why = matchStep(step, S);
    var action = definition(S).actions[step.actionType];
    if (plan.steps.length > 1 && !why && !readAction(action, q, S) && q.timeUsed + actionCost(action, q) > definition(S).limit)
      why = "剩餘時光不足。";
    if (why) return stopPlan("第 " + (plan.index + 1) + " 步停止：" + why);
    return submit({ actionId:step.actionType, runId:q.runId, revision:q.revision,
      id:plan.id + ":" + plan.index }, plan);
  }

  function inputLocked(){
    return planLocked() || !!(S.questRun.result || S.questRun.pendingAction || S.questRun.intentPlan);
  }
  function waiting(){ return !!(intentRequest && intentRequest.state === S); }
  function currentRequest(request){
    if (intentRequest !== request || S !== request.state || !active(S) || $("view-game").hidden ||
        S.questRun.revision !== request.revision || inputLocked()) return false;
    try { return sameSlot(); } catch (err){ return false; }
  }
  function offlineInput(text){
    var q = S.questRun, def = definition(S);
    var exact = Object.keys(def.actions).filter(function(id){
      var a = def.actions[id];
      return a.scene === q.sceneId && (!a.visible || a.visible(q, S)) && def.showAction(id, q) &&
        (a.label === text || def.actionLabel(id, a) === text);
    });
    if (exact.length === 1){
      var id = exact[0];
      return submit({ actionId:id, runId:q.runId, revision:q.revision, id:q.runId + ":" + q.revision });
    }
    feedback("目前由規則之書講述。可以點選或輸入目前的行動卡名稱。");
    return false;
  }
  async function freeInput(textOverride){
    if (inputLocked() || waiting()) return false;
    var input = $("free-input");
    var text = (typeof textOverride === "string" ? textOverride : input.value).trim();
    if (!text) return false;
    if (text.length > 240){ feedback("請將行動縮短到 240 個字元內。"); return false; }
    input.value = "";
    if (QuestIntentProtocol.blocked.test(text)){
      feedback("請描述旅人打算在場景裡做什麼。");
      return false;
    }
    if (!Teller.on){
      var sent = offlineInput(text);
      if (!sent && !input.value) input.value = text;
      return sent;
    }
    var request = { state:S, runId:S.questRun.runId, revision:S.questRun.revision };
    if ($("view-game").hidden) return false;
    try { if (!sameSlot()){ feedback("存檔已變更，請重新讀取。"); return false; } }
    catch (err){ feedback("目前無法讀取存檔。"); return false; }
    var task = buildQuestIntentContext(S);
    intentRequest = request;
    updateInputState();
    var timer, response, expired = false;
    var timeout = (Teller.slow ? 32000 : 22000);
    try {
      response = await Promise.race([
        new Promise(function(resolve){
          timer = setTimeout(function(){ expired = true; resolve(null); }, timeout);
        }),
        Teller._post("intent", { ctx:{ task:task }, text:text }, 12000)
      ]);
    } catch (err) {
      expired = !!(err && (/timeout/i.test(err.message || "") || err.name === "AbortError"));
    } finally {
      clearTimeout(timer);
    }
    var fresh = currentRequest(request);
    if (intentRequest === request){
      intentRequest = null;
      if (active(S)) updateInputState();
    }
    if (!fresh){
      if (!intentRequest && active(S) && S.questRun.runId === request.runId && !$("view-game").hidden && !inputLocked()){
        var saved = false;
        try { saved = sameSlot(); } catch (err){}
        feedback(saved ? "局勢已更新，上一個文字行動已取消。" : "存檔已變更，請重新讀取。");
      }
      return false;
    }
    var result = response && response.ok && QuestIntentProtocol.validate(response.result);
    if (!result){
      if (!input.value) input.value = text;
      feedback(expired ? "說書人判讀逾時，可以重試或使用固定選項。" : "說書人未能判讀，可以重試或使用固定選項。");
      return false;
    }
    if (result.kind !== "action"){
      if (!input.value) input.value = text;
      feedback(result.kind === "reject" ? "目前無法執行這個做法。請使用現場可用的對象和工具。" :
        "請再說清楚你要對什麼做什麼，或選擇固定行動。");
      return false;
    }
    // 對模型使用可見物件名稱，日誌與舊存檔仍沿用原有行動 ID。
    var allowed = new Map(task.actions.map(function(action){
      return [action.actionType, action.actionType === "inspect_drain" ? "observe_puppies" : action.actionType];
    }));
    var steps = result.steps.map(function(step){
      return Object.assign({}, step, { actionType:allowed.get(step.actionType) });
    });
    var knownActions = new Set(allowed.values());
    var why = steps.length === 1 ? matchStep(steps[0], S, knownActions) : preflight(steps, S, knownActions);
    if (why){
      if (!input.value) input.value = text;
      feedback(why);
      return false;
    }
    return continuePlan({ id:S.questRun.runId + ":intent:" + request.revision, index:0, steps:steps });
  }

  function submit(request, plan){
    if (!active(S) || !request) return false;
    var q = S.questRun;
    if (planLocked() || q.result || q.pendingAction || (q.intentPlan && q.intentPlan !== plan) || request.runId !== q.runId ||
        request.revision !== q.revision || request.id === q.lastActionId) return false;
    try { if (!sameSlot()){ feedback("存檔已變更，請重新讀取。"); return false; } }
    catch (err){ feedback("目前無法讀取存檔。"); return false; }

    var action = definition(S).actions[request.actionId];
    var why = guard(action, S);
    if (why){ feedback(why); return false; }
    if (S.hp <= 0) return terminate("hp", request.id);
    var read = readAction(action, q, S);
    if (read){
      if (!plan){ showRead(read); return true; }
      var draftRead = clone(S), following = nextPlan(plan);
      changePlan(draftRead, following);
      draftRead.questRun.lastActionId = request.id;
      if (!persist(draftRead)) return false;
      renderActions();
      showRead(read);
      if (following) continuePlan(S.questRun.intentPlan);
      return true;
    }
    var cost = actionCost(action, q);
    if (q.timeUsed + cost > definition(S).limit) return terminate("late", request.id);

    var pending = { id:request.id, actionId:request.actionId, cost:cost, roll:noRoll(), rerolled:false };
    if (plan) pending.intentPlan = plan;
    var check = actionCheck(action, q);
    if (!check) return commit(pending);
    var rngBefore = RNG.state();
    pending.attr = check[0];
    pending.dc = check[1];
    pending.roll = rollCheck(pending.attr, pending.dc, { ctx:{
      skelId:S.current.skel.id, text:action.label, intent:action.rollIntent || null
    } });
    var draft = clone(S);
    draft.questRun.revision++;
    draft.questRun.pendingAction = pending;
    draft.questRun.intentPlan = null; // 目前步驟與後續佇列都由 pendingAction 保存。
    if (!persist(draft)){ RNG.setState(rngBefore); return false; }
    playRoll(pending);
    return true;
  }

  function playRoll(pending){
    var runId = S.questRun.runId;
    var turn = ++animation;
    S.busy = true;
    S.awaiting = true;
    animateCheck(pending, pending.roll, function(){
      if (turn !== animation || !active(S) || S.questRun.runId !== runId ||
          !S.questRun.pendingAction || S.questRun.pendingAction.id !== pending.id) return;
      S.busy = false;
      resolvePending();
    });
  }
  function mayReroll(pending){
    return !pending.rerolled && (pending.roll.outcome === "fail" || pending.roll.outcome === "fumble") &&
      (S.rerollArmed || S.inventory.indexOf("命運骰子") >= 0);
  }
  function resolvePending(){
    var pending = S.questRun.pendingAction;
    if (!mayReroll(pending)){
      if (!commit(pending)) renderActions();
      return;
    }
    if (S.rerollArmed && reroll(pending.id)) return;
    renderActions();
  }
  function reroll(id){
    if (!active(S) || S.busy) return false;
    var pending = S.questRun.pendingAction;
    if (!pending || pending.id !== id || !mayReroll(pending)) return false;
    var rngBefore = RNG.state();
    var draft = clone(S);
    var next = draft.questRun.pendingAction;
    next.rerolled = true;
    next.spendReroll = S.rerollArmed ? "armed" : "inventory";
    var action = definition(S).actions[next.actionId];
    next.roll = rollCheck(next.attr, next.dc, { ctx:{
      skelId:S.current.skel.id, text:action.label, intent:action.rollIntent || null
    } });
    draft.questRun.revision++;
    if (!persist(draft)){ RNG.setState(rngBefore); return false; }
    playRoll(next);
    return true;
  }

  function consumeRoll(state, pending, ok){
    if (pending.spendReroll === "armed") state.rerollArmed = false;
    if (pending.spendReroll === "inventory"){
      var i = state.inventory.indexOf("命運骰子");
      if (i >= 0) state.inventory.splice(i, 1);
    }
    var skill = state.armedSkill == null ? null : state.skills[state.armedSkill];
    state.bonusNext = { all:state._skillDebuff ? -1 : 0, byAttr:{} };
    state._skillDebuff = false;
    if (skill && skillFits(skill, pending.attr)){
      skill.uses = Math.max(0, skill.uses - 1);
      skill.cdUntil = state.turnsUsed + skill.cooldown;
      state.armedSkill = null;
      var damage = skill.debuff && /HP -(\d+)/.exec(skill.debuff);
      if (damage) state.hp = Math.max(0, state.hp - Number(damage[1]));
      else if (skill.debuff) state.bonusNext.all = -1;
      var effect = skill.effect;
      if (ok && effect && state.hp > 0){
        if (effect.kind === "heal") state.hp = Math.min(state.maxHp, state.hp + effect.val);
        if (effect.kind === "bond") state.bond = Math.min(10, state.bond + 1);
        if (effect.kind === "insight") withState(state, function(){ addBonusNext(1, null); });
      }
    }
    if (pending.roll.outcome === "fumble") state.hp = Math.max(0, state.hp - 5);
  }
  function commit(pending){
    var original = S.questRun;
    if (original.result || original.lastActionId === pending.id ||
        (original.pendingAction && original.pendingAction.id !== pending.id)) return false;
    var def = definition(S), action = def.actions[pending.actionId];
    var reason = guard(action, S);
    if (reason){ feedback(reason); return false; }

    var rngBefore = RNG.state();
    var draft = clone(S), q = draft.questRun;
    var roll = pending.roll;
    var ok = roll.outcome === "success" || roll.outcome === "crit";
    var previousScene = q.sceneId;
    var previousLocation = q.locationId;
    var skel = draft.current.skel;
    var deltas = [];
    if (pending.cost || roll.d20) draft.turnsUsed++;
    if (roll.d20){
      consumeRoll(draft, pending, ok);
      draft.story.push(Object.assign({ k:"roll", t:"" }, roll));
    }
    q.timeUsed += pending.cost;
    var message = "你沒能站穩，這個行動沒有完成。";
    if (draft.hp > 0){
      var hpBefore = draft.hp;
      if (action.supplyItem) deltas.push({ t:action.supplyItem + " −1", up:false });
      message = applyAction(action, q, draft, ok);
      if (!ok && draft.hp < hpBefore){
        var reduction = withState(draft, failReduction);
        draft.hp = Math.min(hpBefore - 1, draft.hp + reduction);
      }
      if (roll.d20 || pending.cost) withState(draft, function(){
        gainXp(roll.d20 ? (roll.outcome === "crit" ? 15 : (ok ? 10 : 4)) : 6, deltas);
        if (roll.outcome === "fail" && roll.dc - roll.total <= 2) addBonusNext(2, null);
      });
      if (draft.hp > 0 && roll.d20) withState(draft, function(){
        applyCheckLoot({ attr:pending.attr, dc:pending.dc }, roll, ok, deltas);
      });
      if (draft.hp > 0 && ok && action.echo) withState(draft, function(){
        var echo = recordEcho(action.echo, action.label, null);
        echo.ok = true;
        draft._pendingEchoes.pop();
      });
    }
    draft.hp = clamp(draft.hp, 0, draft.maxHp);
    draft.story.push({ k:"me", t:action.label }, { k:"res", t:message, deltas:deltas });
    draft.log.push({ type:"check", questAction:pending.actionId, action:action.label, event:skel.name, skel:skel.id,
      region:draft.current.region.id, turn:draft.turnsUsed, outcome:draft.hp <= 0 ? "fail" : roll.outcome,
      roll:roll.d20 ? roll : null, resultText:message, slots:pending.cost, timeUsed:q.timeUsed,
      deltas:deltas.map(function(delta){ return delta.t; }),
      state:{ hp:draft.hp, gold:draft.gold, sup:draft.sup, bond:draft.bond, xp:draft.xp, level:draft.level,
        shards:draft.shards, echoes:draft.echoes.length } });
    q.pendingAction = null;
    q.intentPlan = ok && draft.hp > 0 && !q.cat.returned ? nextPlan(pending.intentPlan) : null;
    var interrupted = pending.intentPlan && (!ok || draft.hp <= 0) && nextPlan(pending.intentPlan);
    if (interrupted) draft.story.push({ k:"n", t:"這一步沒有完成。後續行動已停止，先前完成的準備仍然保留。" });
    q.lastActionId = pending.id;
    q.revision++;
    draft.busy = false;
    draft.awaiting = false;
    draft._rerollPending = false;
    draft._checkPreview = null;
    if (draft.hp === 0) markResult(draft, "hp");
    else if (q.cat.returned) markResult(draft);
    else project(draft, previousScene !== def.next(q) || previousLocation !== q.locationId);
    if (!persist(draft)){ RNG.setState(rngBefore); return false; }
    if (q.result) finish();
    else {
      syncTravelerFromRun();
      renderAll();
      renderActions();
      scrollDialogue();
      if (q.intentPlan) continuePlan(q.intentPlan);
    }
    return true;
  }

  function markResult(state, reason){
    var q = state.questRun;
    var result = definition(state).result(q, state, reason);
    q.result = result;
    q.intentPlan = null;
    q.pendingSettlement = q.runId;
    state.phase = "ended";
    state.busy = false;
    state.awaiting = false;
    state.ending = result.completed ? "tavern-done" : "tavern-fail";
    state.score = { total:result.total || 0, grade:result.grade || "", parts:[] };
    state.story.push({ k:"res", t:result.text });
    state.log.push({ type:"ending", turn:state.turnsUsed, ending:state.ending, quest:state.quest,
      grade:result.grade || null, reason:reason || null, timeUsed:q.timeUsed });
  }
  function terminate(reason, id){
    var draft = clone(S);
    draft.questRun.lastActionId = id;
    draft.questRun.revision++;
    markResult(draft, reason);
    if (!persist(draft)) return false;
    finish();
    return true;
  }
  function creditResult(state){
    var q = state.questRun;
    var result = q.result;
    /* devDirty 局：不讀寫 meta（恩賜、委託紀錄、通關次數、結算收據、劇情路線封存都不動），
     * 只把紀錄交給 onRunEnded 留在開發者記憶體檢視；同一局重算只記一次。 */
    if (state.devDirty === true){
      if (q.devReceipt) return q.devReceipt;
      q.devReceipt = { grace:0, priorClears:0, devDirty:true };
      try { onRunEnded(buildRunRecord(state)); } catch (err){}
      return q.devReceipt;
    }
    var meta = loadMeta();
    meta.questSettlements = meta.questSettlements || {};
    var id = q.pendingSettlement;
    var archived = archiveFlow(meta, state);
    if (Object.prototype.hasOwnProperty.call(meta.questSettlements, id)){
      if (archived) StorageAdapter.set(META_KEY, JSON.stringify(meta));
      return meta.questSettlements[id];
    }

    var traveler = meta.travelers.find(function(t){ return t.id === state.travelerId; });
    var key = "quest-" + state.quest;
    var clears = traveler && traveler.clears;
    var previous = (clears && clears[key]) || 0;
    var grace = result.reason === "abandoned" ? 0 : Math.max(1, Math.round(result.graceBase * (previous ? 0.3 : 1)));
    var receipt = { grace:grace, priorClears:previous };
    withState(state, function(){ writeTravelerToMeta(meta, true); });
    if (result.completed && traveler){
      traveler.clears = traveler.clears || {};
      traveler.clears[key] = previous + 1;
    }
    if (result.completed){
      var record = meta.quests[state.quest] || { done:0, best:"" };
      var order = "CBAS";
      record.done = (record.done || 0) + 1;
      if (!record.best || order.indexOf(result.grade) > order.indexOf(record.best)) record.best = result.grade;
      meta.quests[state.quest] = record;
      if (traveler && result.achievement){
        traveler.questAchievements = traveler.questAchievements || {};
        traveler.questAchievements[result.achievement] = true;
      }
    }
    meta.grace += grace;
    meta.graceEarned += grace;
    meta.questSettlements[id] = receipt;
    StorageAdapter.set(META_KEY, JSON.stringify(meta));
    // 通關紀錄只在第一次寫下結算收據時記一次；finish() 重試、補結算與讀檔重進結算頁都不會重記。
    try { onRunEnded(buildRunRecord(state)); } catch (err){}
    return receipt;
  }
  function clearSettled(raw){
    if (StorageAdapter.get(SAVE_KEY) !== raw) throw new Error("quest-slot-changed");
    StorageAdapter.remove(SAVE_KEY);
  }
  function beforeNewRun(){
    try {
      var raw = StorageAdapter.get(SAVE_KEY);
      if (!raw) return true;
      var saved;
      try { saved = JSON.parse(raw); } catch (err){ return true; }
      if (active(saved) && saved.questRun.openingCarry){
        toast("這趟找貓的開局道具尚未帶入，請先接續旅程。");
        return false;
      }
      if (active(saved) && saved.questRun.pendingSettlement){
        creditResult(saved);
        clearSettled(raw);
      } else if (active(saved)){
        var meta = loadMeta();
        if (archiveFlow(meta, saved)) StorageAdapter.set(META_KEY, JSON.stringify(meta));
      }
      return true;
    } catch (err){
      if (!raw && !(active(S) && S.questRun.pendingSettlement && savedRaw)) return true;
      toast("上一趟找貓的路線或結算尚未存好，請再試一次。");
      return false;
    }
  }
  function finish(){
    var q = S.questRun;
    var result = q.result;
    var receipt;
    var dev = S.devDirty === true;
    try {
      /* devDirty 局不碰正式存檔槽：略過 sameSlot 與 clearSettled */
      if (!dev && !sameSlot()) throw new Error("quest-slot-changed");
      receipt = creditResult(S);
      if (!dev){
        clearSettled(savedRaw);
        savedRaw = null;
      }
    } catch (err){
      showView("game");
      renderChoices([{ label:"重新結算委託", primary:true, fn:finish }]);
      feedback("結算尚未完成，請再試一次或重新載入。");
      return false;
    }
    $("end-stage").innerHTML = artImg(ART.ev.stall, "scene-img") + regionParticles("market") +
      '<div class="actor player"><div class="fig">' + playerArt(S.identity) + "</div></div>";
    $("end-title").textContent = questById(S.quest).title + " · 結算";
    $("end-story").textContent = result.text + (result.achievement ? "\n獲得成就「霧中的一家人」。" : "");
    $("end-score").innerHTML = '<div class="grade-card"><div class="grade">' + esc(result.grade || "—") +
      '</div><div class="g-info">' + esc(result.ending || "委託未完成") +
      (result.completed ? " · " + result.total + " 分" : "") + (receipt.grace ? " · 恩賜 +" + receipt.grace : "") + "</div></div>";
    $("end-summary").innerHTML = endSummaryWrap('<div class="row"><span class="k">旅人</span><span>' +
      esc(S.charName) + '</span></div><div class="row"><span class="k">時光</span><span>' + q.timeUsed +
      " / 9</span></div><div class=\"row\"><span class=\"k\">最終狀態</span><span>HP " + S.hp + " · 金幣 " +
      S.gold + " · 補給 " + S.sup + "</span></div>");
    $("end-summary").insertAdjacentHTML("beforeend", flowButton);
    $("end-summary").querySelector(".cat-flow-open").onclick = showFlow;
    refreshFlow(mountFlow());
    if (result.reason === "abandoned") $("end-safebox").innerHTML = "";
    else renderEndSafebox();
    updateEndButtons();
    recapScenes = buildRecapScenes();
    showView("end");
    window.scrollTo(0, 0);
    refreshHallSystems();
    return true;
  }

  function mountView(){
    var game = $("view-game"), info = $("cat-scene-info");
    game.dataset.catView = "true";
    if (!info){
      info = document.createElement("section");
      info.id = "cat-scene-info";
      info.setAttribute("aria-label", "找貓委託現況");
      $("dialogue").before(info);
      var status = document.createElement("p");
      status.id = "quest-core-feedback";
      status.setAttribute("role", "status");
      status.setAttribute("aria-live", "polite");
      $("free-input").before(status);
    }
      
      
      
      
    if (!$("free-input").dataset.catFocusBound){
      $("free-input").dataset.catFocusBound = "1";
      $("free-input").addEventListener("focus", function(){
        if (active(S)) updateInputState();
      });
    }
    return info;
  }

  function clearView(){
    if (!$("view-game").hasAttribute("data-cat-view")) return;
    delete $("view-game").dataset.catView;
    $("cat-flow-dialog")?.close();
    delete $("choices").dataset.catActions;
    delete $("choices").dataset.catMoreOpen;
    $("cat-scene-info")?.remove();
    $("quest-core-feedback")?.remove();
    var input = $("free-input");
    input.removeAttribute("aria-describedby");
    delete input.parentElement.dataset.catInput;
    $("free-send").removeAttribute("aria-busy");
  }

  function renderSceneInfo(){
    var q = S.questRun, def = definition(S), view = def.sceneInfo(q), info = mountView();
    refreshFlow(mountFlow());
    var bag = Object.keys(q.questInventory).filter(function(id){ return q.questInventory[id] > 0 && def.items[id]; })
      .map(function(id){ return def.items[id] + (q.questInventory[id] > 1 ? " ×" + q.questInventory[id] : ""); });
    ["治療繃帶", "殘缺法杖"].forEach(function(name){
      var count = S.inventory.filter(function(item){ return item === name; }).length;
      if (count) bag.push(name + (count > 1 ? " ×" + count : ""));
    });
    var clues = Object.keys(q.cluesById).map(function(id){ return def.clues[id]; }).filter(Boolean);
    var remain = def.limit - q.timeUsed;
    var html = '<div class="cat-location"><b>' + esc(view.place) + '</b><span class="cat-time">剩餘 ' +
      remain + ' 段時光</span>' + flowButton + '</div><p class="cat-goal">' + esc(view.goal) + "</p>" +
      '<p class="cat-objects"><b>眼前</b> ' + esc(view.objects.join("、")) + "</p>" +
      '<details class="cat-notes"><summary>委託筆記 <span class="cat-time">· ' + clues.length + " 則線索 · " +
      bag.length + ' 種道具</span></summary><div class="cat-notes-body"><b>隨身道具</b> ' +
      esc(bag.join("、") || "目前沒有委託道具。") +
      '<div><b>已知線索</b>' + (clues.length ? "<ul>" + clues.map(function(clue){ return "<li>" + esc(clue) + "</li>"; }).join("") + "</ul>" :
        " 目前沒有取得線索。") + "</div></div></details>";
    var notes = info.querySelector(".cat-notes");
    var open = info.dataset.run === q.runId && notes && notes.open;
    if (info.dataset.run === q.runId && info.catMarkup === html) return;
    info.innerHTML = html;
    info.catMarkup = html;
    info.dataset.run = q.runId;
    info.querySelector(".cat-notes").open = !!open;
    info.querySelector(".cat-flow-open").onclick = showFlow;
  }

  function showRead(text){
    readNotice = { state:S, text:text };
    renderDialogue();
    scrollDialogue();
  }

  function renderCatDialogue(){
    renderSceneInfo();
    var q = S.questRun, pending = q.pendingAction, def = definition(S);
    var header = "", body, arrival = "", delta = "", roll = null;
    if (pending){
      var action = def.actions[pending.actionId];
      header = action ? def.actionLabel(pending.actionId, action) : "當前行動";
      body = S.busy ? "正在判定這次嘗試。" :
        (mayReroll(pending) ? "這次嘗試沒能成功。你可以接受結果，或以命運骰重擲。" : "判定已保存，接受後便會結算。");
      if (!S.busy) roll = pending.roll;
    } else if (readNotice && readNotice.state === S){
      header = "眼前的回應";
      body = readNotice.text;
    } else {
      var entries = S.story;
      var resultIndex = entries.length - 1;
      while (resultIndex >= 0 && entries[resultIndex].k !== "res") resultIndex--;
      if (S.log[S.log.length - 1]?.type === "levelup"){
        // 命運牌另有專用畫面，回到行動區後仍能讀到造成升級的行動結果。
        var actionResult = resultIndex - 1;
        while (actionResult > 0 &&
            (entries[actionResult].k !== "res" || entries[actionResult - 1].k !== "me")) actionResult--;
        if (actionResult > 0) resultIndex = actionResult;
      }
      var result = entries[resultIndex];
      if (result){
        header = "剛才的結果";
        body = result.t;
        var after = entries[resultIndex + 1];
        if (after && after.k === "n" && after.t.startsWith("這一步沒有完成"))
          body += "\n" + after.t;
        // 到了新地點，讓實際結果接著帶出新景，不重複本場的開場。
        if (after && after.k === "h" && entries[resultIndex + 2]?.k === "n"){
          if (q.sceneId === "dog" || q.sceneId === "return") arrival = entries[resultIndex + 2].t;
        }
        if (result.deltas && result.deltas.length){
          delta = '<div class="delta-chips">' + result.deltas.map(function(item){
            return '<span class="' + (item.up ? "up" : "down") + '">' + esc(item.t) + "</span>";
          }).join("") + "</div>";
        }
        // 擲骰或行動名稱屬於緊接在該結果前的一組。
        if (entries[resultIndex - 1]?.k === "me" && entries[resultIndex - 2]?.k === "roll") roll = entries[resultIndex - 2];
      } else {
        body = S.current.skel.desc;
      }
    }
    var detail = roll && roll.d20 ? '<details class="cat-roll"><summary>判定明細</summary><p>' +
      esc(outcomeText(roll.outcome)) + " · 擲出 " + roll.d20 + " · 合計 " + roll.total + "／難度 " + roll.dc +
      (roll.parts.length > 1 ? " · " + esc(roll.parts.slice(1).map(function(part){
        return part[0] + " " + fmtSigned(part[1]);
      }).join("、")) : "") + "</p></details>" : "";
    $("dialogue").innerHTML = (header ? '<div class="d-title">' + esc(header) + "</div>" : "") +
      '<div class="d-text">' + esc(body) + "</div>" + (arrival ? '<p class="d-sub">' + esc(arrival) + "</p>" : "") + delta + detail;
    updateInputState();
  }

  function inputFeedback(){
    var status = $("quest-core-feedback");
    if (!status) return;
    var q = S.questRun, key = q.runId + ":" + q.revision;
    var text = waiting() ? "說書人正在理解你的行動。你仍可使用行動卡。" :
      (status.dataset.revision === key && status.dataset.message) ||
      (inputLocked() ? "" : Teller.on ? "描述對象、工具和做法，可依序寫下最多三步。" : "說書人未啟用，可點選或輸入行動卡名稱。");
    if (status.textContent !== text) status.textContent = text;
  }

  function makeActionCard(id, q, def){
    var action = def.actions[id];
    var why = guard(action, S);
    var cost = action.again && action.again(q, S) ? 0 : actionCost(action, q);
    return { id:id, label:def.actionLabel(id, action), disabled:!!why, note:why || (cost ? "耗 " + cost + " 段時光" : ""),
      fn:function(){ submit({ actionId:id, runId:q.runId, revision:q.revision, id:q.runId + ":" + q.revision }); } };
  }

  function layoutActionCards(area, cards, suggested, scope, wasOpen){
    var remaining = document.createElement("div"), primary = document.createElement("div");
    primary.className = remaining.className = "cat-action-grid";
    Array.from(area.querySelectorAll(":scope > button.choice-btn")).forEach(function(button, i){
      var card = cards[i];
      button.dataset.catAction = card.id;
      (suggested.includes(card.id) ? primary : remaining).appendChild(button);
    });
    if (primary.childElementCount){
      var section = document.createElement("section");
      section.setAttribute("aria-labelledby", "cat-suggestions");
      section.innerHTML = '<h3 class="cat-action-title" id="cat-suggestions">建議行動</h3>';
      section.appendChild(primary);
      area.appendChild(section);
    }
    if (remaining.childElementCount){
      var more = document.createElement("details");
      more.className = "cat-more";
      more.dataset.scope = scope;
      more.open = !!wasOpen || !primary.childElementCount;
      more.innerHTML = "<summary>其他行動</summary>";
      more.firstElementChild.addEventListener("click", function(){
        area.dataset.catMoreOpen = more.open ? "" : scope;
      });
      more.appendChild(remaining);
      area.appendChild(more);
    }
  }

  function renderActions(){
    if (!active(S) || S.questRun.result || S.busy || S.levelUpOpen || S.skillLearnOpen) return;
    var q = S.questRun;
    var def = definition(S);
    var pending = q.pendingAction;
    var buttons, suggested = [];
    var area = $("choices"), scope = q.runId + ":" + q.sceneId + ":" + q.locationId;
    var more = area.querySelector(".cat-more");
    var wasOpen = more ? more.dataset.scope === scope && more.open : area.dataset.catMoreOpen === scope;
    var moveFocus = area.contains(document.activeElement) && document.activeElement.matches(":focus-visible");
    if (pending){
      buttons = [{ label:"接受目前的結果", primary:true, fn:function(){
        if (active(S) && S.questRun.pendingAction === pending) commit(pending);
      } }];
      if (mayReroll(pending)) buttons.unshift({ label:"使用命運骰子重擲", fn:function(){
        if (active(S) && S.questRun.pendingAction === pending) reroll(pending.id);
      } });
    } else if (S.pendingLevels > 0){
      buttons = [{ label:"翻開升級命運牌", primary:true, fn:presentLevelUp }];
    } else if (q.intentPlan){
      buttons = [{ label:"繼續剩餘行動", primary:true, fn:function(){
        if (active(S) && S.questRun === q) continuePlan(q.intentPlan);
      } }, { label:"取消剩餘行動", fn:function(){
        if (active(S) && S.questRun === q) stopPlan("已取消後續行動。");
      } }];
    } else {
      buttons = Object.keys(def.actions).filter(function(id){
        var a = def.actions[id];
        return a.scene === q.sceneId && (!a.visible || a.visible(q, S)) && def.showAction(id, q);
      }).map(function(id){ return makeActionCard(id, q, def); });
      suggested = def.suggestedActions(q).filter(function(id){
        return buttons.some(function(card){ return card.id === id && !card.disabled; });
      }).slice(0, 4);
    }
    renderChoices(buttons);
    area.dataset.catActions = "true";
    if (buttons.length && buttons[0].id) layoutActionCards(area, buttons, suggested, scope, wasOpen);
    if (!pending && !q.intentPlan && !S.pendingLevels){
      area.insertAdjacentHTML("beforeend", skillBarHtml());
      bindSkillBar(area);
    }
    if (moveFocus){
      var next = area.querySelector(".cat-action-grid button:not(:disabled),button.choice-btn:not(:disabled)");
      if (next) next.focus({ preventScroll:true });
    }
    if (pending) renderCatDialogue();
    else updateInputState();
  }

  function present(){
    renderAll();
    renderActions();
  }
  function validPending(pending, q, def){
    var action = pending && def.actions[pending.actionId], roll = pending && pending.roll;
    return action && action.scene === q.sceneId && typeof pending.id === "string" && pending.id.length > 0 &&
      Number.isInteger(pending.cost) && pending.cost >= 0 && q.timeUsed + pending.cost <= def.limit &&
      ATTRS.includes(pending.attr) && roll && Number.isInteger(pending.dc) && pending.dc === roll.dc &&
      Number.isInteger(roll.d20) && roll.d20 >= 1 && roll.d20 <= 20 && Number.isFinite(roll.total) &&
      ["crit","fumble","success","fail"].includes(roll.outcome) &&
      Array.isArray(roll.parts) && roll.parts.every(function(part){
        return Array.isArray(part) && typeof part[0] === "string" && Number.isFinite(part[1]);
      });
  }
  function restore(state, raw){
    if (!active(state) || !definition(state).scenes[state.questRun.sceneId] ||
        !Number.isInteger(state.questRun.timeUsed) || state.questRun.timeUsed < 0 || state.questRun.timeUsed > 9 ||
        !state.questRun.cat || !state.questRun.warehouse || !state.questRun.dog){
      toast("這份委託存檔無法讀取，原檔已保留。");
      return false;
    }
    var q = state.questRun, def = definition(state);
    if (q.pendingAction && !validPending(q.pendingAction, q, def)){
      toast("這份委託存檔含有無法恢復的行動，原檔已保留。");
      return false;
    }
    if ((q.intentPlan && !validPlan(q.intentPlan, def)) ||
        (q.pendingAction && q.pendingAction.intentPlan &&
          (!validPlan(q.pendingAction.intentPlan, def) ||
            q.pendingAction.intentPlan.steps[q.pendingAction.intentPlan.index].actionType !== q.pendingAction.actionId))){
      toast("這份委託存檔含有無法恢復的行動順序，原檔已保留。");
      return false;
    }
    var previousRaw = savedRaw, previousRng = RNG;
    savedRaw = raw;
    RNG = makeRng(state.seed);
    RNG.setState(state.rngState);
    var restored = completeOpening(state);
    if (!restored){
      savedRaw = previousRaw;
      RNG = previousRng;
      return false;
    }
    animation++;
    S = state = restored;
    state.busy = false;
    state.awaiting = !!state.questRun.pendingAction;
    state._checkPreview = null;
    lastStageKey = "";
    lastStageBaseKey = "";
    if (state.questRun.result) return finish();
    project(state, false);
    showView("game");
    if (state.levelUpOpen && !state.questRun.pendingAction) presentLevelUp();
    else if (state.questRun.pendingAction && state.rerollArmed && mayReroll(state.questRun.pendingAction))
      resolvePending();
    else present();
    return true;
  }

  function abandon(){
    if (blocksMutation() || S.busy){ feedback("請先完成眼前的判定或結算。"); return; }
    closeDrawer();
    terminate("abandoned", S.questRun.runId + ":" + S.questRun.revision);
  }

  return { active:active, init:init, begin:begin, saveShared:saveShared, restore:restore, abandon:abandon,
    beforeNewRun:beforeNewRun, blocksMutation:blocksMutation, submit:submit, clock:clock,
    present:present, renderActions:renderActions, feedback:feedback, inputLocked:inputLocked, waiting:waiting, freeInput:function(textOverride){
      if (typeof SettlementStages !== "undefined" && SettlementStages)
        return SettlementStages.questFreeInput(textOverride, freeInput);
      return freeInput(textOverride);
    },
    renderDialogue:renderCatDialogue, clearView:clearView, inputFeedback:inputFeedback, showHallFlow:showHallFlow };
})();


(function(){
  
  registerHookStage("renderDialogue", "quests/catActions:renderDialogue#1", 47.000, function(next){
    return function(){
    if (QuestActions.active(S)) return QuestActions.renderDialogue();
    QuestActions.clearView();
    return next.apply(this, arguments);
  };
  });
  
  registerHookStage("updateInputState", "quests/catActions:updateInputState#2", 47.001, function(next){
    return function(){
    next.apply(this, arguments);
    if (!QuestActions.active(S)){
      if ($("free-input").dataset.questInput){
        delete $("free-input").dataset.questInput;
        if (!$("free-input").hasAttribute("data-wait")) $("free-input").disabled = false;
      }
      return;
    }
    var locked = QuestActions.inputLocked(), waiting = QuestActions.waiting();
    $("free-input").dataset.questInput = "true";
    $("free-input").disabled = locked;
    $("free-send").disabled = locked || waiting;
    $("free-send").textContent = waiting ? "判讀中…" : "行動";
    $("free-send").setAttribute("aria-busy", String(waiting));
    $("free-input").parentElement.dataset.catInput = "true";
    $("free-input").setAttribute("aria-describedby", "quest-core-feedback");
    $("free-input").placeholder = locked ? "先完成眼前的行動" :
      (Teller.on ? "你想怎麼做？" : "輸入行動卡名稱");
    QuestActions.inputFeedback();
  };
  });
  // 先確認找貓存檔可以封存，再讓共用開局包裝修改本局或寫檔。
  
  registerHookStage("newRun", "quests/catActions:newRun#3", 47.002, function(next){
    return function(seedStr, charInput, opts){
    /* 開發者一鍵開局不代為補結算正式找貓存檔（不寫 meta、不清正式存檔） */
    if (!(opts && opts.dev === true) && !QuestActions.beforeNewRun()) return false;
    return next.apply(this, arguments);
  };
  });
  
  registerHookStage("handleFree", "quests/catActions:handleFree#4", 47.003, function(next){
    return function(){
    return QuestActions.active(S) ? QuestActions.freeInput() : next.apply(this, arguments);
  };
  });
  registerHookStage("handleFreeInner", "quests/catActions:handleFreeInner#5", 47.004, function(next){
    return function(textOverride){
    return QuestActions.active(S) ? QuestActions.freeInput(textOverride) : next.apply(this, arguments);
  };
  });
  
  registerHookStage("useItem", "quests/catActions:useItem#6", 47.005, function(next){
    return function(){
    if (QuestActions.blocksMutation()){ QuestActions.feedback("先完成眼前的判定，再使用道具。"); return; }
    return next.apply(this, arguments);
  };
  });
})();
