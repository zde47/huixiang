
import { CAT_QUEST_CORE } from '../data/quests/cat.js';
import { CUSTOM_EFFECTS, customSkillStatus, customFee } from '../engine/customAuthority.js';
import { RULING_VERSION } from '../teller/rulingProtocol.js';

const CAT_FREE = {
  inspect:{ scenes:["investigate","entrance","rescue","trust","dog","return","offer"], note:"觀察已能看見的一個對象。不移動、不購買、不問出秘密。" },
  visit_market:{ scenes:["investigate"], note:"前往魚攤，不查問煤球或購買。" },
  negotiate:{ scenes:["investigate"], note:"魚攤議價。order 以 itemId、quantity 列商品（亦可單品欄）。method 用 discount、labor（搬貨換一份魚乾）、threat（威脅）。玩家引用找貓委託時填 tradeReason=mission，信任與實際受託由世界狀態裁定。明確說談成才買才加 followUp=buy_if_agreed。" },
  purchase:{ scenes:["investigate"], note:"明確成交。多品項填 order，單品可用 itemId、quantity。price 是願付最高總額，可省略。" },
  reason:{ scenes:["investigate"], note:"從已知證據推定倉庫線索，targetId=warehouse，evidenceIds 提供相符證據。" },
  cross:{ scenes:["entrance"], note:"通過實際開口。targetId=window。method=climb 需疊箱，可並用麻繩及鐵環減難；method=blink 或 shrink 需相應權柄。" },
  leverage:{ scenes:["rescue"], note:"槓桿撬起木架。targetId=shelf，至少引用長鐵棍或有足夠剛性的自備工具；可加承重支點。" },
  carry:{ scenes:["trust"], note:"用有熟悉氣味的舊毛毯抱走煤球。需先脫困、靠近並建立信任。" },
  force_carry:{ scenes:["trust"], note:"有藤籃時強行捕捉煤球，敏捷檢定，有驚嚇後果。targetId=cat，toolIds=[basket]。" },
  steal:{ scenes:["investigate"], note:"趁魚販不注意偷一件商品，targetId=fishmonger，itemId=商品，quantity=1，失敗會被拒絕交易。" },
  deceive:{ scenes:["entrance"], note:"以謊話向老闆取鑰匙，targetId=owner；實際判定，不創造新身分或證據。" },
  reward_quote:{ scenes:["return"], note:"交付前談謝禮，targetId=client，method 可省略或填 threat；本步不交付、不領錢。" },
  identify_cat:{ scenes:["return"], note:"請老婆婆核對已安全帶回的貓，targetId=client，不結算。" },
  invoke:{ scenes:["investigate","entrance","rescue","trust","dog","return"], note:"發動一種當前階段的特殊效果。method=能力 type、skillId=持有權柄。按當前 abilities 公開對象與範圍選用。" },
  wait:{ scenes:["investigate","entrance","rescue","trust","dog","return","offer"], note:"原地等一幕。targetId=self。消耗委託時間並推進冷卻或副作用。" }
};
const CAT_CAPABILITY_TARGETS = {
  strike:{ dog:["dog"] }, ward:{ dog:["dog"] }, brace:{ rescue:["shelf"] },
  lift:{ rescue:["cargo","shelf"] }, blink:{ entrance:["window"] }, veil:{ dog:["alley_exit"] },
  influence:{ investigate:["fishmonger"] },
  read:{ investigate:["fishmonger"] }, animal:{ trust:["cat"], dog:["dog"] },
  restore:{ investigate:["self"], entrance:["self"], rescue:["self"], trust:["self"], dog:["self"], return:["self"] },
  shrink:{ entrance:["window"] }, focus:{ entrance:["door"] }
};
const CAT_MOVEMENT = new Set(["travel","back_to_tavern","prepare_return","return_tavern","roof","track",
  "open_key","pick_lock","break_frame","climb_window","rope_window","shape_window","approach_again","lift_cat","use_basket","grab_cat",
  "sneak_dog","bypass_dog","aid_dogs","ledger","borrow_key","cross","carry"]);
const CAT_FINE = new Set(["pick_lock","rope_window","treat_cat","treat_dog","grab_cat"]);
const CAT_QUOTES = ["vendor","appearance","tracks","alleyDirection","trail","inferredRoute","roof","habits"];
const CAT_MARKET_OPERATIONS = ["negotiate","purchase","steal"];
const CAT_WINDOW_REACH = 3;

function catFreeState(q) {
  return q.freedom || { failed:[], rooted:0, numb:0, supportUntil:0 };
}
function editCatFreeState(q) {
  return q.freedom || (q.freedom = catFreeState(q));
}
function catScopeAllows(effect, step){
  const id=step.actionType, target=step.targetId;
  switch (effect.scope){
    case "standard": return true;
    case "feline": return target==="cat";
    case "canine": return target==="dog";
    case "human": return ["fishmonger","owner","client"].includes(target);
    case "commerce": return ["negotiate","deposit","bargain"].includes(id);
    case "combat": return id==="face_dog" || id==="invoke" && !step.itemId;
    case "threat": return id==="intimidate_dog" || id==="invoke" && step.itemId==="warning";
    case "cargo": return target==="cargo";
    case "frame": return target==="shelf";
    case "lock": return target==="door" && ["pick_lock","invoke"].includes(id);
    default: return false;
  }
}
function catStatusBlock(state, actionId, customAction) {
  const fx = catFreeState(state.questRun);
  const elsewhere = (["vendor","visit_market"].includes(actionId) && state.questRun.locationId!=="vendor") ||
    (actionId==="alley" && state.questRun.locationId!=="alley");
  if (fx.rooted > state.turnsUsed && (CAT_MOVEMENT.has(actionId) || customAction?.moves || elsewhere))
    return "權柄讓你定在原處。可以原地行動或等它退去。";
  if (fx.numb > state.turnsUsed && (CAT_FINE.has(actionId) || customAction?.fine))
    return "雙手還在麻痺，無法完成精細操作。";
  return "";
}

function catFreeFacts(state) {
  const q = state.questRun, def = CAT_QUEST_CORE, b = catFreeState(q);
  const tools = {};
  if (q.sceneId === "entrance") {
    tools.climb_boxes = "窗下的疊箱，窗台距地約 3 公尺，窗內有可見落腳處；窗只夠輕裝通行";
    if (q.objects.entranceChecked) tools.iron_ring = def.intentTools.iron_ring;
  }
  if (q.sceneId === "rescue") {
    tools.brace_box = def.intentTools.brace_box;
    tools.iron_bar = def.intentTools.iron_bar;
    if (q.objects.shelfChecked) tools.packing_wedge = def.intentTools.packing_wedge;
    if (state.inventory.includes("缺口長劍")) tools.stout_blade = "缺口長劍：劍身寬，可撬動已卸載的架腳";
    if (state.inventory.includes("細長劍")) tools.slim_blade = "細長劍：受力會彎，不能作承重槓桿";
  }
  const market = q.locationId === "vendor" ? def.market(q) : null;
  const abilities = Object.fromEntries(Object.entries(CAT_CAPABILITY_TARGETS).filter(([,scene]) => scene[q.sceneId])
    .map(([type,scene]) => [type,{ label:CUSTOM_EFFECTS[type].label, targets:scene[q.sceneId] }]));
  return {
    protocol:RULING_VERSION, tools, abilities, statuses:{ rooted:Math.max(0,b.rooted-state.turnsUsed),
      numb:Math.max(0,b.numb-state.turnsUsed), temporarySupport:b.supportUntil > state.turnsUsed },
    operations:Object.entries(CAT_FREE).filter(([id,rule]) => rule.scenes.includes(q.sceneId) &&
      !catStatusBlock(state,id) &&
      (!CAT_MARKET_OPERATIONS.includes(id) || (market && !market.caughtStealing)) &&
      (id!=="visit_market" || !market) &&
      (id!=="invoke" || state.skills.some(skill=>{
        const status=customSkillStatus(state,skill);
        return status?.uses>0 && !status.cooldown && status.stage.effects.some(effect=>Object.hasOwn(abilities,effect.type));
      })))
      .map(([actionType,rule]) => ({ actionType, description:rule.note,
        ...(CAT_MARKET_OPERATIONS.includes(actionType) ? {targetIds:["fishmonger"]} : {}) })),
    stock:market ? { items:def.items, prices:def.prices, stock:market.stock, attitude:market.attitude,
      quote:market.quote, laborAvailable:!market.worked } : null,
    world:{ commissionAccepted:q.accepted, catFreed:!q.cat.trapped && q.warehouse.entered,
      ...(q.sceneId==="dog" ? { dogRouteClear:def.dogRouteClear(q) } : {}) },
    weights:q.sceneId === "rescue" ? { cargo:def.warehouseProps.crateWeight, shelf:def.warehouseProps.rackWeight,
      cargoRemoved:q.warehouse.loadRemoved } : null,
    health:state.hp, maxHealth:state.maxHp
  };
}

function catRule(state, label, cost, apply, extra = {}) {
  return { scene:state.questRun.sceneId, label, cost, apply, ...extra };
}
function catFailureKey(step, facts) {
  return [step.actionType,step.targetId,step.method,step.itemId,step.skillId,...facts].join("|");
}
function catFixedAttemptKey(state,id,skillId=""){
  const q=state.questRun;
  return catFailureKey({ actionType:id,targetId:"",method:"",itemId:"",skillId },[
    q.warehouse.loadRemoved,q.warehouse.shelfSupported,q.cat.transport,q.cat.location
  ]);
}
function catRepeatedFailure(state,action){
  return !!action.failureKey && catFreeState(state.questRun).failed.some(f=>
    typeof f==="string" ? f===action.failureKey : f.key===action.failureKey && action.check?.[1]>=f.dc);
}
function catRecordFailure(state,action){
  if (action.failureKey) editCatFreeState(state.questRun).failed.push({ key:action.failureKey,dc:action.check[1] });
}
function catOrder(step,def){
  if (step.order?.length && (step.itemId || step.quantity)) return null;
  const lines=step.order?.length ? step.order : step.itemId ? [{ itemId:step.itemId,quantity:step.quantity || 1 }] : [];
  const items=new Set();
  for (const line of lines){
    if (!Object.hasOwn(def.prices,line.itemId) || items.has(line.itemId) ||
        !Number.isInteger(line.quantity) || line.quantity<1 || line.quantity>3) return null;
    items.add(line.itemId);
  }
  return lines.slice().sort((a,b)=>a.itemId.localeCompare(b.itemId));
}
function catOrderKey(lines){
  return lines.map(line=>line.itemId+":"+line.quantity).join(",");
}
function catQuotedOrder(shop,lines){
  const quote=shop.quote;
  return quote && (quote.order ? catOrderKey(quote.order)===catOrderKey(lines) :
    lines.length===1 && quote.item===lines[0].itemId && quote.quantity===lines[0].quantity) ? quote : null;
}
function catDiscount(state, step, activation) {
  const q = state.questRun, def = CAT_QUEST_CORE, shop = def.market(q);
  if (step.targetId !== "fishmonger" || q.locationId !== "vendor" || step.toolIds.length)
    return { error:"先到魚販攤位，才能和魚販商量貨價。" };
  if (shop.caughtStealing) return { error:"魚販發現偷竊，拒絕與你交易。" };
  const lines=catOrder(step,def);
  if (!lines || !lines.length && step.method!=="threat") return { error:"請指定有效品項及數量。同一商品只能列一次。" };
  const short=lines.find(line=>line.quantity>shop.stock[line.itemId]);
  if(short) return { error:def.items[short.itemId]+"庫存不足（剩 "+shop.stock[short.itemId]+" 份）。" };
  const id=lines[0]?.itemId;
  const qty=lines.reduce((n,line)=>n+line.quantity,0);
  const title=lines.map(line=>def.items[line.itemId]+" ×"+line.quantity).join("、");
  if (!step.evidenceIds.every(e => CAT_QUOTES.includes(e) && q.cluesById[e])) return { error:"議價只能引用已取得且相關的線索。" };
  const price = lines.reduce((total,line)=>total+def.prices[line.itemId]*line.quantity,0);
  const quote=catQuotedOrder(shop,lines);
  const orderKey=catOrderKey(lines);
  if (step.followUp==="buy_if_agreed" && shop.lastConditionalOrder===orderKey)
    return { error:"這筆條件訂單已成交過。若要再買，可另行指定購買品項與數量。" };
  if (step.actionType === "purchase") {
    if (step.method || step.tradeReason || activation || step.evidenceIds.length) return { error:"結帳只能按既有條件交易。" };
    if (step.followUp==="buy_if_agreed" && (!quote || quote.labor || quote.price!==step.price))
      return { error:"原報價已失效，沒有按條件成交。" };
    const due = quote?.price ?? price;
    if (state.gold < due) return { error:"這筆訂單需 "+due+" 金幣，還差 "+(due-state.gold)+" 金幣。沒有成交。" };
    if (step.price && due > step.price) return { error:"目前總價 "+due+" 金幣，超過你願付的價格。沒有成交。" };
    return catRule(state,(quote?.labor ? "領取勞務換得的 " : "購買 ") + title + "（" + due + " 金幣）",0,
      (run,traveler)=>{
        const market=def.editMarket(run);
        for (const line of lines){
          market.stock[line.itemId]-=line.quantity;
          run.questInventory[line.itemId]=(run.questInventory[line.itemId]||0)+line.quantity;
        }
        traveler.gold-=due;
        if(step.followUp==="buy_if_agreed") market.lastConditionalOrder=orderKey;
        if(quote) market.quote=null;
        return quote?.labor ? "魚販交給你搬貨換得的"+title+"。" : "你付了 "+due+" 金幣，取得"+title+"。";
      }, { confirm:true });
  }
  if (!["discount","mission","labor","threat"].includes(step.method) ||
      (activation && !["discount","mission"].includes(step.method)))
    return { error:"請使用魚販可接受的協商條件。" };
  if (step.method === "threat") {
    if (shop.attitude <= -2) return { error:"魚販已拒絕再和你討論價格。" };
    return catRule(state,"威脅魚販",1,run => {
      const m = def.editMarket(run);
      m.attitude = -2;
      if (!m.quote?.labor) m.quote = null;
      return "魚販收起貨物，拒絕再給折扣。";
    }, { partial:true });
  }
  if (shop.attitude <= -2) return { error:"魚販只願按牌價出售。" };
  const mission=step.tradeReason==="mission" || step.method==="mission";
  if (mission && !q.accepted) return { error:"你還沒有接下老婆婆的委託，魚販不採用受託理由。可以按普通買賣議價。" };
  if (step.method === "labor") {
    if (shop.worked || id !== "fish" || qty !== 1 || step.price) return { error:"魚販只願換一次，搬貨換一份魚乾。" };
    if (activation) return { error:"用搬貨條件交換不需權柄。" };
    return catRule(state,"替魚販搬貨，換一份魚乾的兌換資格",1,run => {
      const m = def.editMarket(run);
      m.worked = true;
      m.quote = { item:id, quantity:qty, price:0, labor:true };
      return "你把貨抬到攤後。魚販留了一份魚乾抵工錢，可以向他領取。";
    }, { moves:true });
  }
  if (shop.quote?.labor) return { error:"你的工錢已換成魚乾，先領取再談其他交易。" };
  const reliable = q.accepted && step.evidenceIds.includes("vendor") &&
    step.evidenceIds.some(e => ["appearance","trail","roof","inferredRoute"].includes(e));
  const minimum = Math.max(qty, price - (qty > 1 ? 2 : 1));
  if (step.price && (step.price < minimum || step.price >= price))
    return { error:"魚販只會考慮有限折扣。" };
  const dc = 13 - (mission ? 1 : 0) - (qty > 1 ? 1 : 0) + (shop.attitude < 0 ? 2 : 0);
  const grounds = mission ? "你說明已接下找貓委託。" : "";
  if (quote && quote.price <= (step.price || minimum)) return catRule(state,"詢問現有報價",0,
    () => grounds + "魚販維持原報價，共 " + quote.price + " 金幣。", { tradeReason:mission ? "mission" : "" });
  return catRule(state,"和魚販商量" + title + "的總價",0, (run, traveler, ok) => {
    if (!ok) return grounds + "魚販搖頭，維持原價。";
    const offered = step.price || minimum;
    def.editMarket(run).quote = lines.length===1 ? { item:id, quantity:qty, price:offered } : { order:lines,price:offered };
    return grounds + "魚販願意以 " + offered + " 金幣賣出" + title + "。";
  }, { check:reliable ? null : ["魅",dc], rollIntent:"trade",
    tradeReason:mission ? "mission" : "",
    failureKey:catFailureKey({ ...step,method:mission ? "mission" : "discount" },
      [catOrderKey(lines),reliable,shop.attitude,activation?.stage.level || 0]) });
}

function catConditionalPurchase(step,state){
  const lines=catOrder(step,CAT_QUEST_CORE);
  const quote=lines?.length && catQuotedOrder(CAT_QUEST_CORE.market(state.questRun),lines);
  if (!quote || quote.labor) return null;
  return { ...step,actionType:"purchase",method:"",tradeReason:"",itemId:"",quantity:0,order:lines,price:quote.price,
    toolIds:[],evidenceIds:[],skillId:"",suggestedCheck:{ attribute:"none",dc:0 } };
}

function catCross(state, step, activation) {
  const q = state.questRun, def = CAT_QUEST_CORE;
  if (step.targetId !== "window") return { error:"這裡只有可確認落腳點的破窗可通過。" };
  const armored = state.equip?.armor === "舊皮甲";
  if (step.method === "blink" || step.method === "shrink") {
    const effect = activation?.effect;
    if (!effect || effect.type !== step.method || !q.objects.entranceChecked || effect.power < CAT_WINDOW_REACH ||
        (armored && effect.type === "blink") || step.toolIds.length)
      return { error:"需要相符的權柄、足夠距離、看得見的落腳處與可通過的窗框。" };
    if (effect.type==="shrink"){
      const climb=def.actions.climb_window;
      return catRule(state,"攀到破窗後縮形通過",1,(run,actor,ok)=>
        ok ? def.enter(run,"shrink",false) : climb.apply(run,actor,false),
        { check:climb.check,moves:true,rollIntent:"move" });
    }
    return catRule(state,"閃現穿過破窗",1,run=>def.enter(run,"blink",false),{ moves:true });
  }
  if (armored) return { error:"舊皮甲太寬，過不了窗框。" };
  if (step.method !== "climb" || activation || !step.toolIds.includes("climb_boxes"))
    return { error:"攀窗需要踩上穩固疊箱，並確認可用的手段。" };
  const rope = step.toolIds.includes("rope") && step.toolIds.includes("iron_ring");
  if (step.toolIds.length !== (rope ? 3 : 1)) return { error:"麻繩需要固定在能承重的鐵環上。" };
  const base = def.actions[rope ? "rope_window" : "climb_window"];
  return catRule(state, base.label, base.cost, base.apply, { check:base.check, rollIntent:"move", moves:true, fine:rope,
    failureKey:catFixedAttemptKey(state,rope ? "rope_window" : "climb_window") });
}

function catLeverage(state, step) {
  const q = state.questRun, def = CAT_QUEST_CORE, w = q.warehouse, t = step.toolIds;
  const tool = t.includes("iron_bar") ? "iron_bar" : t.includes("stout_blade") ? "stout_blade" : "";
  const prop = t.includes("brace_box") ? "brace_box" : t.includes("packing_wedge") ? "packing_wedge" : "";
  if (step.targetId !== "shelf" || !tool || t.length !== (prop ? 2 : 1) ||
      (tool === "stout_blade" && !w.loadRemoved) || (prop === "packing_wedge" && !w.loadRemoved))
    return { error:"槓桿和支點必須撐得住目前的重量。" };
  const temporary = catFreeState(q).supportUntil > state.turnsUsed;
  const dc = 10 + (w.unstable ? 2 : 0) + (tool === "stout_blade" ? 2 : 0) - (prop || w.shelfSupported || temporary ? 4 : 0);
  return catRule(state,"用" + (tool === "iron_bar" ? "鐵棍" : "劍身") + "作槓桿撬起木架",1,
    (run, traveler, ok) => {
      if (!ok) return def.rescueFailure(run, traveler);
      if (prop) run.warehouse.shelfSupported = true;
      return def.freeCat(run);
    }, { check:(prop || w.shelfSupported || temporary) && tool === "iron_bar" ? null : ["力",dc], rollIntent:"help",
      failureKey:catFailureKey(step,[tool,prop,w.shelfSupported,w.loadRemoved,temporary]) });
}

function catInvoke(state, step, activation) {
  const q = state.questRun, def = CAT_QUEST_CORE, e = activation?.effect;
  if (!e || !CAT_CAPABILITY_TARGETS[e.type]?.[q.sceneId]?.includes(step.targetId) || step.toolIds.length || step.evidenceIds.length)
    return { error:"這個對象、位置或手段超出權柄的核定範圍。" };
  const baseRun = id => {
    const base = def.actions[id], error = base.guard?.(q,state);
    if (error) return { error };
    const check = typeof base.check === "function" ? base.check(q) : base.check;
    return catRule(state,base.label,base.cost,base.apply,{ check:[check[0],check[1]],
      rollIntent:base.rollIntent, fine:CAT_FINE.has(id), moves:CAT_MOVEMENT.has(id) });
  };
  switch (e.type) {
    case "blink": case "shrink": return catCross(state,step,activation);
    case "strike": case "ward": return baseRun(step.targetId === "dog" && step.itemId === "warning" ? "intimidate_dog" : "face_dog");
    case "veil": return baseRun("sneak_dog");
    case "focus": return q.questInventory.picks ? baseRun("pick_lock") : { error:"開鎖仍需要實際持有工具。" };
    case "influence": return { error:"請指定要改變的交涉條件，例如以權柄協商貨價。" };
    case "read":
      if (q.locationId !== "vendor" || q.cluesById.vendor) return { error:"魚販必須在場，而且仍有你未知的相關證詞。" };
      return catRule(state,"以權柄探查魚販的目擊線索",1, (run, actor, ok) => {
        const market = def.editMarket(run);
        market.attitude = Math.max(-2, market.attitude - 1);
        market.quote = market.quote?.labor ? market.quote : null;
        return ok ? def.actions.vendor.apply(run) : "魚販察覺異樣，退後一步。你沒取得證詞。";
      }, { check:["感",14], rollIntent:"talk" });
    case "animal":
      if (step.targetId === "cat") return baseRun("soothe_roll");
      if (q.dog.resolved) return { error:"野狗已經離開這條路。" };
      return catRule(state,"理解野狗的意圖，試著讓牠退開",1,(run,actor,ok) => {
        if (!ok) return "野狗還在戒備，沒有讓出通路。";
        run.dog.resolved = true;
        return "你從牠的動作明白牠只想守住牆邊。你慢慢讓出距離，野狗也讓開通路。";
      }, { check:["魅",12+q.dog.alert], rollIntent:"talk" });
    case "restore":
      if (state.hp >= state.maxHp) return { error:"生命已滿。" };
      return catRule(state,"用權柄處理自身傷勢",1,(run,actor) => {
        const healing = Math.min(e.power,actor.maxHp - actor.hp);
        actor.hp += healing;
        return "傷口緩了下來，恢復 " + healing + " HP。";
      });
    case "lift": {
      const load = def.warehouseProps.crateWeight, rack = def.warehouseProps.rackWeight;
      if ((step.targetId === "cargo" && (q.warehouse.loadRemoved || e.power < load)) ||
          (step.targetId === "shelf" && e.power < rack + (q.warehouse.loadRemoved ? 0 : load)))
        return { error:"重量超過這一階的浮托上限，或物件已經移開。" };
      return catRule(state,"浮托" + (step.targetId === "cargo" ? "貨箱" : "木架"),1,(run,actor) =>
        step.targetId === "cargo" ? def.actions.remove_load.apply(run,actor) : def.freeCat(run));
    }
    case "brace": {
      const load = def.warehouseProps.rackWeight + (q.warehouse.loadRemoved ? 0 : def.warehouseProps.crateWeight);
      if (load > e.power || q.warehouse.shelfSupported || catFreeState(q).supportUntil > state.turnsUsed)
        return { error:"目前的木架不需支撐或超過核定承重。" };
      return catRule(state,"以身體支住木架",1,(run,actor) => {
        editCatFreeState(run).supportUntil = catFreeState(run).rooted;
        return "你抵住了架腳。定身期間可在原地設法撬開煤球那端。";
      });
    }
    default: return { error:"這種權柄要用在相符的屬性判定上。" };
  }
}

function catOperation(state, step) {
  const q = state.questRun, def = CAT_QUEST_CORE, rule = Object.hasOwn(CAT_FREE,step.actionType) && CAT_FREE[step.actionType];
  if (!rule) return null;
  if (!rule.scenes.includes(q.sceneId)) return { error:"目前無法在這個場景執行。" };
  const facts = catFreeFacts(state);
  if (!step.toolIds.every(id => Object.hasOwn(facts.tools,id) || def.hasIntentTool(id,q,state)) ||
      !step.evidenceIds.every(id => Object.hasOwn(def.clues,id) && q.cluesById[id]))
    return { error:"缺少實際可用的工具或已知線索。" };
  const usesSkill = ["invoke","cross","negotiate"].includes(step.actionType);
  const trade=["purchase","negotiate"].includes(step.actionType);
  if (step.tradeReason && step.actionType!=="negotiate") return { error:"只有議價可以引用議價理由。" };
  if (step.skillId && !usesSkill) return { error:"這項操作不能同時使用權柄。" };
  if (!trade && (step.order?.length || step.followUp || step.price || step.quantity && step.actionType!=="steal") ||
      !trade && step.actionType!=="steal" && step.itemId &&
        !(step.actionType === "invoke" && step.method === "strike" && step.itemId === "warning"))
    return { error:"這項操作不接受交易或額外參數。" };
  if (step.evidenceIds.length && !["reason","negotiate"].includes(step.actionType))
    return { error:"這項操作不接受線索參數。" };
  if (step.toolIds.length && !["cross","leverage","carry","force_carry"].includes(step.actionType))
    return { error:"這項操作不接受工具參數。" };
  if (step.method && !["cross","invoke","negotiate","reward_quote"].includes(step.actionType))
    return { error:"這項操作沒有這種手段。" };
  let activation = null;
  if (step.skillId) {
    const index = /^skill_(\d+)$/.exec(step.skillId)?.[1];
    const status = index == null ? null : customSkillStatus(state,state.skills[index]);
    const type = step.actionType === "negotiate" ? "influence" : step.method;
    const effect = status?.stage.effects.find(effect => effect.type === type);
    if (!effect || !status.uses || status.cooldown) return { error:"權柄未持有、未解鎖、耗盡或仍在冷卻。" };
    if (!catScopeAllows(effect,step)) return { error:"手段或目標超出權柄的核定範圍。" };
    const fee = customFee(status.stage,state,def.limit);
    if (fee.error) return fee;
    activation = { index:Number(index),stage:status.stage,effect,fee };
  }
  let action;
  switch (step.actionType) {
    case "negotiate": case "purchase": action = catDiscount(state,step,activation); break;
    case "steal": {
      const shop=def.market(q), id=step.itemId;
      if (q.locationId!=="vendor" || step.targetId!=="fishmonger" || shop.caughtStealing ||
          !Object.hasOwn(def.prices,id) || !(shop.stock[id]>0) || step.quantity>1)
        return { error:"要在可接近的魚攤，且實際仍有你指定的單件商品，才能嘗試偷竊。" };
      action=catRule(state,"趁魚販不注意偷走"+def.items[id],1,(run,actor,ok)=>{
        const market=def.editMarket(run);
        if (ok){
          market.stock[id]--;
          run.questInventory[id]=(run.questInventory[id]||0)+1;
          if (market.quote?.item===id && market.quote.labor && !market.stock[id]) market.quote=null;
          return "你偷走一份"+def.items[id]+"，攤上的庫存少了一份。";
        }
        market.attitude=-2;market.caughtStealing=true;
        return "魚販按住貨物，發現你在偷竊。你沒拿到東西，他也拒絕再交易。";
      },{ check:["敏",16],rollIntent:"sneak",fine:true }); break;
    }
    case "deceive":
      if (step.targetId!=="owner" || q.questInventory.key || q.claimedRewards.lieExposed)
        return { error:"老闆認得這套說辭，或你已經持有鑰匙。可查找其他入口。" };
      action=catRule(state,"試著用謊話向老闆借鑰匙",1,(run,actor,ok)=>{
        if (ok){ run.questInventory.key=1;return "老闆信了你的說辭，交出鑰匙。"; }
        run.claimedRewards.lieExposed=true;
        return "老闆追問證明，聽出說辭不實，收回了鑰匙。";
      },{ check:["魅",16],rollIntent:"lie",moves:true }); break;
    case "reward_quote":
      if (step.targetId!=="client" || def.actions.deliver.guard(q) || !["","threat"].includes(step.method))
        return { error:"先帶煤球安全回到酒館，才能談交付條件。" };
      if (step.method==="threat"){
        action=catRule(state,"以拒絕交貓施壓",0,run=>{
          run.claimedRewards.rewardThreat=true;
          delete run.claimedRewards.rewardQuote;
          return "老婆婆拒絕接受威脅。煤球還在你身邊，沒有交付，也沒有付款。";
        },{ partial:true }); break;
      }
      if (q.claimedRewards.rewardQuote!==undefined || q.claimedRewards.rewardThreat)
        return { error:"謝禮條件已談過。你可以選擇交還煤球。" };
      action=catRule(state,"先談交還煤球的謝禮",0,(run,actor,ok)=>{
        run.claimedRewards.rewardQuote=ok?35:25;
        return (ok?"老婆婆願意把謝禮加到 35 金幣":"老婆婆只願按原價付 25 金幣")+"。交還煤球後才付款。";
      },{ check:["魅",13],rollIntent:"trade" }); break;
    case "identify_cat":
      if (step.targetId!=="client" || def.actions.deliver.guard(q)) return { error:"煤球還沒安全到老婆婆面前。" };
      action=catRule(state,"請老婆婆確認煤球",0,()=>"老婆婆認出煤球尾尖的白毛。牠仍在你的照料下，還未交付。"); break;
    case "cross": action = catCross(state,step,activation); break;
    case "leverage": action = catLeverage(state,step); break;
    case "invoke": action = catInvoke(state,step,activation); break;
    case "carry": {
      const error = def.captureGuard(q);
      if (step.targetId !== "cat" || step.toolIds.length !== 1 || step.toolIds[0] !== "blanket" || error)
        return { error:error || "需要持有並使用有熟悉氣味的毛毯。" };
      action = catRule(state,"用毛毯裹住煤球，抱牠離開",0,run => def.capture(run,"arms"), { moves:true }); break;
    }
    case "force_carry": {
      const grab=def.actions.grab_cat, error=grab.guard(q);
      if (step.targetId!=="cat" || !q.questInventory.basket || !step.toolIds.includes("basket") ||
          step.toolIds.length!==1 || error)
        return { error:error || "強行用藤籃帶走煤球，要先持有藤籃並能接近牠。" };
      action=catRule(state,"強行抓住煤球放進藤籃",1,(run,actor,ok)=>{
        const result=grab.apply(run,actor,ok);
        if (!ok) return result;
        run.cat.transport="basket";
        return "煤球受驚掙扎，你把牠放進藤籃帶離倉庫。";
      },{ check:grab.check,rollIntent:"move",fine:true,moves:true }); break;
    }
    case "inspect": {
      const visible = Object.values(def.actions).some(a => a.scene === q.sceneId &&
        a.intent.targetId === step.targetId && def.intentVisible(a,q) && (!a.visible || a.visible(q,state)));
      if (!visible) return { error:"目前無法觀察這個對象。" };
      if (step.targetId === "fishmonger" && q.locationId !== "vendor") return { error:"先到魚攤，才能觀察商品。" };
      const read = step.targetId === "fishmonger" ? Object.entries(def.market(q).stock).map(([id,n]) =>
        def.items[id] + " " + n + " 份（每份 " + def.prices[id] + " 金幣）").join("、") : def.describe(q).text;
      action = catRule(state,"觀察" + def.intentTargets[step.targetId],0,() => read); break;
    }
    case "visit_market":
      if (step.targetId !== "fishmonger") return { error:"此處只通往魚販攤位。" };
      action = catRule(state,"走到魚攤",q.locationId === "vendor" ? 0 : 1,run => {
        def.visit(run,"vendor"); return "你站在魚攤前，貨物和價牌都在眼前。";
      }, { moves:q.locationId!=="vendor" }); break;
    case "reason": {
      const ids = step.evidenceIds;
      if (step.targetId !== "warehouse" || !(ids.includes("tracks") &&
          (ids.includes("vendor") || ids.includes("chase") && ids.includes("alleyDirection"))))
        return { error:"線索還不足以確認目的地。" };
      action = catRule(state,"比對足印與線索",0,run => {
        run.warehouse.discovered = true;
        if (!run.cluesById.inferredRoute) run.cluesById.inferredRoute = "comparison";
        return def.clues.inferredRoute;
      }); break;
    }
    case "wait":
      if (step.targetId !== "self") return { error:"只能在原地等待。" };
      action = catRule(state,"在原地等一段時間",1,() => "時光過去了一段，你仍留在原處。"); break;
  }
  if (action.error) return action;
  if (activation) {
    action.activation = activation;
    action.cost += activation.fee.time || 0;
    if (action.check && ["strike","veil","influence","read","animal","focus"].includes(activation.effect.type))
      action.bonus = activation.effect.power;
    if (activation.effect.type === "ward") action.ward = activation.effect.power;
  }
  if (action.check && !action.failureKey) action.failureKey = catFailureKey(step,
    [activation?.stage.level || 0,q.cat.location]);
  return action;
}

export { CAT_WINDOW_REACH, catFreeFacts, catFreeState, editCatFreeState, catStatusBlock, catOperation, catConditionalPurchase, catFixedAttemptKey, catRepeatedFailure, catRecordFailure, catScopeAllows };
