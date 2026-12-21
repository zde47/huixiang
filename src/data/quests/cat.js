/* 找貓委託資料與場景核心（保留既有重製內容）。禁止 DOM。 */
import { clamp } from '../../engine/dice.js';
import { worldObjectSnapshot, validateWorldObjectTransfer, commitWorldObjectTransfer } from '../../engine/objectTransfer.js';


/* ---------- 找貓：任務場景與行動 ---------- */
var CAT_QUEST_CORE = (function(){
  var items = {
    bell:"呼喚鈴", blanket:"舊毛毯", basket:"藤籃", collar:"項圈鈴",
    key:"倉庫鑰匙", fish:"魚乾", jerky:"肉乾", rope:"麻繩", picks:"開鎖工具",
    shapeSeal:"縮形符", liftSeal:"浮托符"
  };
  var clues = {
    habits:"煤球愛魚乾、識得熟悉的鈴聲，也常到後巷和屋頂。",
    appearance:"煤球全身黑，尾巴尖有一撮白毛，脖子上原本掛著一枚小銀鈴。",
    fear:"煤球怕狗，受驚時會找地方躲。放輕動作，讓牠自己靠近。",
    tracks:"後巷牆根有黑毛和魚骨，泥地上留著梅花小印與較大的狗腳印。",
    alleyDirection:"新鮮的刮痕和黑毛一路延伸到東巷的舊倉路標。",
    inferredRoute:"兩串足印都在東巷會合，煤球很可能是被野狗追向舊倉庫。",
    chase:"大足印沿著貓的足跡追進霧裡。",
    trail:"貓與狗的足跡一起通往東邊舊倉庫。",
    vendor:"魚販親眼看見煤球被狗追進東邊舊倉庫。",
    roof:"煙囪旁的抓痕朝向東邊舊倉庫，能看見二樓破窗。",
    dogMotive:"散在牆根的魚骨和魚販的說法對得上：煤球搶了魚，野狗才一路追牠。"
  };
  var scenes = {
    offer:{ title:"酒館門口", actor:"stall", text:"酒館外的霧比往常更濃。老婆婆抱著空藤籃，不時搖晃手裡的鈴鐺。『煤球三天沒回來了。牠全身黑，只有尾巴尖是白的。能幫我找找嗎？』" },
    investigate:{ title:"酒館附近", actor:"crossroad", text:"後巷通往魚攤，民宅的斜瓦沒入一片白霧。你可以任選一處查探。" },
    entrance:{ title:"東邊舊倉庫", actor:"door", text:"生鏽的鐵鎖扣住大門，門框已經腐朽。牆旁堆著木箱，二樓的破窗漏出微弱的貓叫。" },
    rescue:{ title:"倒塌的木架", actor:"trap", text:"倒塌的木架壓住煤球的後腳，上頭還疊著沉重的貨箱。靠牆有鐵棍、空木箱和一堆雜物。" },
    trust:{ title:"安撫煤球", actor:"traveler", text:"煤球縮進角落，後腳微微發顫，警戒地望著你。牠想往暗處退，卻不敢把重量壓在傷腳上。" },
    dog:{ title:"回程的野狗", actor:"monster", text:"野狗橫在巷口。牠每向你吼一聲，就要回頭望一眼倉庫旁的排水溝，像在守著什麼。" },
    return:{ title:"交還煤球", actor:"stall", text:"回到了酒館。煤球探頭叫了一聲。老婆婆顫抖著伸出雙手：『回來就好……』" }
  };
  var warehouseProps = { crateWeight:2, rackWeight:4, liftLimit:2, supportLimit:4, wedgeLimit:4 };
  var investigationLocations = {
    alley:{ title:"酒館後巷", text:"牆根散著黑毛和魚骨，兩串腳印從潮濕的泥地延伸出去。" },
    vendor:{ title:"魚販攤位", actor:"stall", text:"魚販把攤上的魚移到手邊，指了指朦朧的東巷。" },
    roof:{ title:"民宅屋頂", text:"煙囪把霧切出一道缺口；沿著新鮮抓痕往東，就能望見倉庫的破窗。" }
  };
  function describe(q){
    if (q.sceneId === "investigate" && investigationLocations[q.locationId]) return investigationLocations[q.locationId];
    var scene = scenes[q.sceneId];
    var text = scene.text;
    if (q.sceneId === "entrance" && q.warehouse.doorOpen) text += " 大門已經打開，後面就是倉庫內部。";
    if (q.sceneId === "entrance" && q.objects.warehouseWallBreached) text += " 外牆木板已破開，缺口後方可進入現有倉庫。";
    if (q.sceneId === "rescue" && q.warehouse.loadRemoved)
      text = "倒塌木架仍壓著煤球的後腳。上方的貨箱已移開，牆邊留著鐵棍和空木箱。";
    if (q.sceneId === "rescue" && q.warehouse.shelfSupported)
      text += " 架腳已撐穩。";
    if (q.sceneId === "rescue" && q.objects.shelfChecked)
      text += " 你在雜物間認出一塊墊貨木楔。木楔能托住架腳，但撐不住貨箱的額外重量。";
    if (q.sceneId === "trust" && q.cat.location === "far_corner")
      text = "煤球躲到了最遠的木箱後，黑影裡只露出一點白色尾尖。";
    if (q.sceneId === "return" && q.cat.transport === "basket")
      text = "藤籃裡傳出一聲輕喵。老婆婆扶著籃緣，顫抖著伸出雙手：『回來就好……』";
    return { title:scene.title, actor:scene.actor, text:text };
  }
  function situation(q){
    if (q.sceneId === "rescue" && q.warehouse.unstable) return "木架正在晃動。先用厚木箱支撐，可以穩住它。";
    if (q.sceneId === "trust"){
      if (q.cat.location === "far_corner") return "煤球躲在木箱後。先放慢動作重新接近。";
      return q.cat.currentInjury > 0 ? "煤球還站不穩。可以先處理傷腳，或用信任與藤籃安全帶走。" : "傷腳已經包好，牠正在等你靠近。";
    }
    if (q.sceneId === "dog"){
      if (q.dog.resolved) return "回酒館的路已經安全。";
      if (q.dog.alert) return "野狗豎起耳朵。剛才的聲響讓牠更難被嚇退，也更難繞過牠的視線。";
    }
    return "";
  }
  var actions = Object.create(null);
  function add(scene, id, label, rule){
    actions[id] = Object.assign({ scene:scene, label:label, cost:0 }, rule);
  }
  function count(q, id){ return q.questInventory[id] || 0; }
  function give(q, id){ q.questInventory[id] = count(q, id) + 1; }
  function keyEvidence(q){
    return !!(q.cluesById.vendor || q.cluesById.trail || q.cluesById.inferredRoute || count(q,"collar"));
  }
  const catKeyCustody = Object.freeze({
    key:{ label:items.key, inventoryId:"key", initialHolderId:"owner", actorId:"owner", holders:["owner","player"],
      reachable:function(q,holder){
        // Existing entrance cards include going to the tavern and back.
        return holder==="player" || !q.result && (q.sceneId==="entrance" ||
          (["offer","investigate"].includes(q.sceneId) && q.locationId==="tavern"));
      },
      methods:{ borrow:{from:"owner",to:"player",allows:keyEvidence}, ledger:{from:"owner",to:"player"},
        trick:{from:"owner",to:"player"}, theft:{from:"owner",to:"player"} } }
  });
  function transferableObjects(q){
    const key=worldObjectSnapshot(q,catKeyCustody,"key");
    return key?.reachable ? {key:{...key,requiresTravel:key.holderId==="owner" && q.locationId!=="tavern",
      dependency:"可開東邊舊倉庫；轉移不會開門或完成任務"}} : {};
  }
  function checkObjectTransfer(q,step){
    return validateWorldObjectTransfer(q,catKeyCustody,step);
  }
  function transferObject(q,step){
    return commitWorldObjectTransfer(q,catKeyCustody,step);
  }
  function keyTransferStep(method){
    return {objectId:"key",from:"owner",to:"player",actorId:"owner",method};
  }
  function hasWarehouseKey(q){
    return worldObjectSnapshot(q,catKeyCustody,"key")?.holderId==="player";
  }
  function unavailableKey(q,method){
    if(hasWarehouseKey(q)) return "";
    return checkObjectTransfer(q,keyTransferStep(method)).ok ? "" : "現場沒有可向老闆取得的倉庫鑰匙。";
  }
  function discover(q, id, source){ q.cluesById[id] = source; }
  function visit(q, location){ q.locationId = location; q.visitedLocations[location] = true; }
  function enter(q, method, opened){
    q.warehouse.entered = true;
    q.warehouse.entryMethod = method;
    q.warehouse.doorOpen = opened;
    visit(q, "warehouse_inside");
    return "你進入了倉庫。";
  }
  function freeCat(q){
    q.cat.trapped = false;
    q.cat.location = "corner";
    return "木架被撐開，煤球抽出後腳，縮到旁邊的角落。";
  }
  function hurtCat(q){
    q.cat.extraInjury++;
    q.cat.currentInjury++;
  }
  function trust(q, delta){ q.cat.trust = clamp(q.cat.trust + delta, 0, 6); }
  function capture(q, method){
    q.cat.captured = true;
    q.cat.location = "carried";
    q.cat.transport = method;
    visit(q, "alley_exit");
    return method === "basket" ? "煤球鑽進了藤籃，你帶著牠離開倉庫。" : "你抱起煤球，帶著牠離開倉庫。";
  }

  function atClient(q){ return q.locationId === "tavern"; }
  var clientTopics = {
    habits:{ label:"打聽煤球的習性", text:"『牠愛吃魚乾。天氣好的時候，總往酒館後巷跑，再踩著木桶跳上民宅的屋頂。』" },
    appearance:{ label:"詢問煤球的長相", text:"『一身黑，尾巴尖才有一撮白。牠的項圈掛著小銀鈴，和我手上這枚不一樣。』" },
    fear:{ label:"詢問煤球怕什麼", text:"『狗一叫，牠就會躲。真找到牠，也請你先蹲下，讓牠知道來的是誰。』" }
  };
  var clientLoans = {
    bell:{ topic:"問熟悉的聲音，借呼喚鈴", text:"老婆婆搖了兩下鈴。『吃飯時，我就是這樣叫牠的。』她把呼喚鈴交給你。" },
    blanket:{ topic:"問熟悉的氣味，借舊毛毯", text:"『這是牠每天睡的毯子。』老婆婆把灰毛毯摺小，讓你裝進背包。" },
    basket:{ topic:"問怎麼帶牠回來，借藤籃", text:"『別讓牠傷了腳還得自己走。』老婆婆把藤籃遞來，讓你看看籃蓋的搭扣。" }
  };
  ["offer", "investigate"].forEach(function(scene){
    Object.keys(clientTopics).forEach(function(id){
      var topic = clientTopics[id];
      add(scene, "ask_" + id + "_" + scene, topic.label, {
        visible:atClient,
        guard:function(q){ return !atClient(q) && "老婆婆在酒館門口。"; },
        again:function(q){ return q.cluesById[id] && topic.text; },
        apply:function(q){ discover(q, id, "client"); return topic.text; }
      });
    });
    Object.keys(clientLoans).forEach(function(id){
      var loan = clientLoans[id];
      add(scene, "borrow_" + id + "_" + scene, loan.topic, {
        visible:atClient,
        guard:function(q){ return !atClient(q) && "先回酒館找老婆婆。"; },
        again:function(q){ return count(q, id) && "老婆婆看了看你手上的" + items[id] + "：『這件你已經向我借過了。』"; },
        apply:function(q){ give(q, id); return loan.text; }
      });
    });
  });
  add("offer", "deposit", "商量訂金", {
    check:["魅", 13], guard:function(q){ return q.claimedRewards.depositTried && "這筆訂金已經談過了。"; },
    apply:function(q, state, ok){
      q.claimedRewards.depositTried = true;
      if (!ok) return "老婆婆希望你先把煤球帶回來。";
      q.claimedRewards.deposit = true;
      state.gold += 8;
      return "老婆婆付了 8 金幣訂金。";
    }
  });
  add("offer", "accept", "接下委託", {
    echo:"promise", apply:function(q){ q.accepted = true; return "你答應替老婆婆找回煤球。"; }
  });

  add("investigate", "vendor", "詢問魚販", {
    cost:function(q){ return q.cluesById.vendor ? 0 : 1; },
    again:function(q){ return q.locationId === "vendor" && q.cluesById.vendor && clues.vendor; },
    apply:function(q){
      visit(q, "vendor");
      discover(q, "vendor", "fishmonger");
      q.warehouse.discovered = true;
      return "魚販往東一指。『那隻尾尖發白的貓叼了條魚，本來守魚的狗一路追到東邊舊倉庫。我親眼看見牠鑽過破窗。』";
    }
  });
  add("investigate", "alley", "查看後巷足跡", {
    cost:1, check:["感", 12],
    again:function(q){ return q.cluesById.chase && clues.chase; },
    apply:function(q, state, ok){
      visit(q, "alley");
      discover(q, "tracks", "alley");
      if (ok) discover(q, "chase", "tracks");
      return ok ? clues.chase : "泥地上有兩種足印，你還看不出牠們往哪去了。";
    }
  });
  add("investigate", "track", "追蹤足跡", {
    cost:1, check:["感", 13],
    guard:function(q){ return !q.cluesById.tracks && "先去後巷看看足跡。"; },
    again:function(q){ return q.cluesById.trail && clues.trail; },
    apply:function(q, state, ok){
      visit(q, "alley");
      if (!ok) return "足跡在硬地上斷了。也許魚販看見了什麼。";
      discover(q, "trail", "tracks");
      q.warehouse.discovered = true;
      return clues.trail;
    }
  });
  add("investigate", "check_alley_direction", "看看足印旁的路標", {
    visible:function(q){ return q.locationId === "alley" && q.cluesById.tracks; },
    guard:function(q){ return (q.locationId !== "alley" || !q.cluesById.tracks) && "先到後巷看見兩串足印。"; },
    again:function(q){ return q.cluesById.alleyDirection && clues.alleyDirection; },
    apply:function(q){ discover(q, "alleyDirection", "road_marker"); return clues.alleyDirection; }
  });
  add("investigate", "infer_warehouse", "比對兩串足印與路標", {
    cost:1, visible:function(q){ return q.locationId === "alley" && q.cluesById.alleyDirection; },
    guard:function(q){
      return (q.locationId !== "alley" || !q.cluesById.chase || !q.cluesById.alleyDirection) &&
        "要先確認野狗跟著貓的足印，並看過足印旁的路標。";
    },
    again:function(q){ return q.cluesById.inferredRoute && clues.inferredRoute; },
    apply:function(q){
      discover(q, "inferredRoute", "chase_and_road_marker");
      q.warehouse.discovered = true;
      return clues.inferredRoute;
    }
  });
  add("investigate", "roof", "攀上屋頂查看", {
    cost:1, check:["敏", 13],
    again:function(q){ return q.cluesById.roof && clues.roof; },
    apply:function(q, state, ok){
      if (!ok){
        state.hp -= 5;
        visit(q, "street");
        return "靠牆的瓦片滑落，你擦傷了手，退回街上。魚攤還開著，也可以折回後巷查足印。";
      }
      visit(q, "roof");
      discover(q, "roof", "roof");
      give(q, "collar");
      q.warehouse.discovered = true;
      q.warehouse.windowDiscovered = true;
      return "煙囪旁卡著一枚小銀鈴。你把煤球的項圈鈴收好，順著屋瓦上的抓痕望見舊倉庫二樓的破窗。";
    }
  });
  var prices = { fish:3, jerky:4, rope:5 };
  var marketStock = { fish:4, jerky:3, rope:2 };
  function market(q){
    return q.market || { stock:marketStock, attitude:0, quote:null, worked:false };
  }
  function editMarket(q){
    return q.market || (q.market = { stock:Object.assign({}, marketStock), attitude:0, quote:null, worked:false });
  }
  function marketOrder(q, id, quantity){
    var shop = market(q), quote = shop.quote;
    return quote && quote.item === id && quote.quantity === quantity ? quote.price : prices[id] * quantity;
  }
  function marketBuy(q, state, id, quantity){
    var shop = editMarket(q), gold = marketOrder(q, id, quantity);
    shop.stock[id] -= quantity;
    if (shop.quote?.item === id && shop.quote.quantity === quantity) shop.quote = null;
    state.gold -= gold;
    q.questInventory[id] = count(q, id) + quantity;
    return "你用 " + gold + " 金幣買了 " + quantity + " 份" + items[id] + "。";
  }
  Object.keys(prices).forEach(function(id){
    add("investigate", "buy_" + id, "買" + items[id] + " · " + prices[id] + " 金幣", {
      visible:function(q){ return q.locationId === "vendor"; },
      guard:function(q, state){
        if (q.locationId !== "vendor") return "要去魚販那裡才能買。";
        if (market(q).caughtStealing) return "魚販發現偷竊，拒絕與你交易。";
        if (!market(q).stock[id]) return "這樣貨物已售完。";
        if (state.gold < marketOrder(q, id, 1)) return "你的金幣不夠。";
        return "";
      },
      apply:function(q, state){
        return marketBuy(q, state, id, 1);
      }
    });
  });
  add("investigate", "back_to_tavern", "回酒館準備", {
    cost:1, guard:function(q){ return q.locationId === "tavern" && "你已經在酒館。"; },
    apply:function(q){ visit(q, "tavern"); return "你回到酒館，可以再問老婆婆。"; }
  });
  add("investigate", "travel", "前往東邊舊倉庫", {
    cost:1, guard:function(q){ return !q.warehouse.discovered && "還沒有可靠的倉庫線索。"; },
    apply:function(q){ visit(q, "warehouse_yard"); return "你循著線索，走到了舊倉庫外。"; }
  });

  // The repair seals are quest-only abilities, never inferred from a character's written background.
  function hasRepairStaff(state){ return state.inventory.indexOf("殘缺法杖") >= 0; }
  function staffRequired(q, state){ return !hasRepairStaff(state) && "需要確實帶著能引動修繕符的殘缺法杖。"; }
  add("investigate", "borrow_repair_seals", "請老闆教你使用修繕符", {
    visible:function(q, state){ return q.locationId === "tavern" && hasRepairStaff(state); },
    guard:function(q, state){ return (q.locationId !== "tavern" && "老闆在酒館。") || staffRequired(q, state); },
    again:function(q){ return q.claimedRewards.repairSeals && "老闆這次只借你各一張修繕符。"; },
    apply:function(q){
      q.claimedRewards.repairSeals = true;
      give(q, "shapeSeal");
      give(q, "liftSeal");
      return "老闆看見你的法杖，教你引動兩張修繕符。縮形符只能讓一人越過窄口；浮托符托得住一只貨箱，托不起整座貨架。每張只能用一次。";
    }
  });
  add("entrance", "inspect_entrance", "檢查門窗和木箱", {
    again:function(q){ return q.objects.entranceChecked && "破窗只夠輕便裝束的人側身通過，牆上的鐵環足夠牢固。"; },
    apply:function(q){
      q.objects.entranceChecked = true;
      q.warehouse.windowDiscovered = true;
      return "窗框能讓換輕便衣服的人側身通過。你還試了牆上的鐵環，確認它沒有鬆動，旁邊有一箱維修工具。";
    }
  });
  add("entrance", "take_picks", "取用維修箱裡的開鎖工具", {
    visible:function(q){ return q.objects.entranceChecked; },
    guard:function(q){ return !q.objects.entranceChecked && "先檢查倉庫外的維修箱。"; },
    again:function(q){ return count(q, "picks") && "開鎖工具已經在你身上。"; },
    apply:function(q){ give(q, "picks"); return "你從維修箱借了一套開鎖工具。"; }
  });
  add("entrance", "prepare_return", "回到街上準備", {
    cost:1, apply:function(q){ visit(q, "street"); return "你回到街上，可以再找道具或線索。"; }
  });
  add("entrance", "borrow_key", "向老闆出示證據，借鑰匙", {
    cost:1, guard:function(q){ return (!keyEvidence(q) && !hasWarehouseKey(q) && "需要能證明煤球來過的線索。") || unavailableKey(q,"borrow"); },
    again:function(q){ return hasWarehouseKey(q) && "倉庫鑰匙已在你手上。"; },
    apply:function(q){
      if(!transferObject(q,keyTransferStep("borrow")).ok) return "這次沒有取得鑰匙。";
      return "老闆聽完你的線索，從圍裙取下鑰匙。『進去後別碰東邊的貨架，昨天才垮了一半。』你帶著鑰匙回到倉庫。";
    }
  });
  add("entrance", "ask_manager", "問老闆倉庫由誰照看", {
    read:function(){
      return "『鎖是我掛的。你若有目擊的消息或貓身上的東西，我能借你鑰匙。否則，先幫我找找壓在空酒箱下的帳本。』";
    }
  });
  add("entrance", "ledger", "幫老闆找帳本，再借鑰匙", {
    cost:2, echo:"help", guard:function(q){ return unavailableKey(q,"ledger"); },
    again:function(q){ return hasWarehouseKey(q) && "倉庫鑰匙已在你手上。"; },
    apply:function(q){
      if(!transferObject(q,keyTransferStep("ledger")).ok) return "這次沒有取得鑰匙。";
      return "你搬開酒館側門的空箱，在潮濕的木板下找到帳本。老闆擦掉封面上的灰，把倉庫鑰匙交給你。";
    }
  });
  add("entrance", "open_key", "用鑰匙開門", {
    cost:1, item:"key", guard:function(q){ return !hasWarehouseKey(q) && "你還沒有倉庫鑰匙。"; },
    apply:function(q){
      if(!hasWarehouseKey(q)) return "沒有可用的鑰匙，鐵鎖仍關著。";
      // Saved inventory is kept for existing UI, cards and backups; normalize a legacy duplicate on use.
      if(count(q,"key")>1) q.questInventory.key=1;
      return enter(q,"key",true);
    }
  });
  add("entrance", "pick_lock", "用工具打開鐵鎖", {
    cost:1, item:"picks", check:["敏", 12],
    apply:function(q, state, ok){ return ok ? enter(q, "picks", true) : "鎖舌沒有動，門仍鎖著。"; }
  });
  add("entrance", "break_frame", "推開腐朽的門框", {
    cost:1, check:["力", 13],
    apply:function(q, state, ok){
      q.dog.alert = Math.min(2, q.dog.alert + 1);
      if (ok) return enter(q, "force", true) + "裂木的聲音響徹巷子。";
      state.hp -= 4;
      return "門框震得作響，但門沒有打開。";
    }
  });
  function checkedWindow(q){
    return !(q.warehouse.windowDiscovered && q.objects.entranceChecked) && "先檢查破窗的大小和可用的落腳點。";
  }
  function windowGuard(q, state){
    return checkedWindow(q) || (state.equip && state.equip.armor === "舊皮甲" &&
      "肩上的舊皮甲太寬，過不了窗框。換輕便護具，或改從門進去。");
  }
  add("entrance", "climb_window", "沿木箱攀上破窗", {
    cost:1, check:["敏", 12], guard:windowGuard,
    apply:function(q, state, ok){
      if (ok) return enter(q, "window", false);
      state.hp -= 4;
      return "木箱搖晃，你退回地面，還沒進入倉庫。";
    }
  });
  add("entrance", "rope_window", "把麻繩繫在鐵環上，從破窗進入", {
    cost:1, item:"rope", check:["敏", 8], guard:windowGuard,
    apply:function(q, state, ok){
      if (ok) return enter(q, "rope", false);
      state.hp -= 3;
      return "繩索晃得厲害，你安全落地，但還沒進入倉庫。";
    }
  });

  add("entrance", "shape_window", "用縮形符穿過破窗", {
    cost:1, item:"shapeSeal", spend:true,
    visible:function(q){ return count(q, "shapeSeal") && q.objects.entranceChecked; },
    guard:function(q, state){ return checkedWindow(q) || staffRequired(q, state); },
    apply:function(q){
      return "修繕符在杖下化開，你縮過窄窗，落地時才恢復原來的身形。" + enter(q, "shape", false);
    }
  });
  add("rescue", "inspect_shelf", "察看木架旁的物件", {
    again:function(q){ return q.objects.shelfChecked && "鐵棍夠長，厚木箱可以直接撐住木架。墊貨木楔則要等卸下貨箱後才能承重。"; },
    apply:function(q){
      q.objects.shelfChecked = true;
      return "你挪開腳下的雜物，找出一根夠長的鐵棍和能承重的厚木箱。木架的重心還壓在煤球那側。你也找到一塊短木楔，先卸下重物才托得住架腳。";
    }
  });
  add("rescue", "remove_load", "搬走木架上方的重物", {
    cost:1, again:function(q){ return q.warehouse.loadRemoved && "上方的重物已移走。"; },
    apply:function(q){ q.warehouse.loadRemoved = true; return "上方的重物搬開了，煤球仍被木架壓著。"; }
  });
  function shelfGuard(q){ return !q.objects.shelfChecked && "先察看木架旁有哪些可用物件。"; }
  function braceGuard(q){
    return shelfGuard(q) || (warehouseProps.supportLimit < warehouseProps.rackWeight && "這只空箱承受不了木架的重量。");
  }
  function braceShelf(q){
    q.warehouse.shelfSupported = true;
    q.warehouse.unstable = false;
  }
  add("rescue", "float_load", "用浮托符移走上面的貨箱", {
    cost:1, item:"liftSeal", spend:true,
    visible:function(q){ return count(q, "liftSeal") && q.objects.shelfChecked; },
    guard:function(q, state){
      return shelfGuard(q) || staffRequired(q, state) ||
        (warehouseProps.crateWeight > warehouseProps.liftLimit && "上頭的貨箱超過浮托符能托起的重量。");
    },
    again:function(q){ return q.warehouse.loadRemoved && "上頭的重量已經移開，浮托符先留著。"; },
    apply:function(q){
      q.warehouse.loadRemoved = true;
      return "符紙把上方的貨箱托離木架。你把箱子導向空地放穩，煤球還等著你抬架。";
    }
  });
  add("rescue", "brace_shelf", "先用厚木箱支撐架腳", {
    visible:function(q){ return q.objects.shelfChecked; },
    guard:braceGuard,
    again:function(q){ return q.warehouse.shelfSupported && "架腳已經撐穩，可以用鐵棍。"; },
    apply:function(q){
      braceShelf(q);
      return "你把空箱卡在架腳下。木架停止晃動，但還需要把煤球那端撬開。";
    }
  });
  add("rescue", "brace_with_wedge", "卸載後用木楔墊穩架腳", {
    visible:function(q){ return q.objects.shelfChecked && q.warehouse.loadRemoved; },
    guard:function(q){
      return shelfGuard(q) || (warehouseProps.wedgeLimit < warehouseProps.rackWeight +
        (q.warehouse.loadRemoved ? 0 : warehouseProps.crateWeight) && "木楔承受不了貨箱和架腳的重量。先卸下貨箱。");
    },
    again:function(q){ return q.warehouse.shelfSupported && "架腳已經撐穩，可以用鐵棍。"; },
    apply:function(q){
      braceShelf(q);
      return "卸掉貨箱後，你把墊貨木楔推進架腳下方。木架穩住了，可以用鐵棍把煤球那端撬高。";
    }
  });
  function unsetBrace(q){
    q.warehouse.shelfSupported = false;
    q.warehouse.unstable = true;
  }
  function rescueFailure(q, state){
    unsetBrace(q);
    hurtCat(q);
    state.hp -= 5;
    return "木架滑動了一小截，煤球又受了傷，後腳仍卡在架下。";
  }
  add("rescue", "lift_shelf", "試著抬起木架", {
    cost:1, check:function(q){ return ["力", (q.warehouse.loadRemoved ? 13 : 16) + (q.warehouse.unstable ? 2 : 0)]; },
    apply:function(q, state, ok){ return ok ? freeCat(q) : rescueFailure(q, state); }
  });
  add("rescue", "lever", "用鐵棍撬開木架", {
    visible:function(q){ return q.objects.shelfChecked; },
    completes:["pry","free"],
    cost:1, check:function(q){ return q.warehouse.shelfSupported ? null : ["力", q.warehouse.unstable ? 12 : 10]; },
    guard:shelfGuard,
    apply:function(q, state, ok){ return ok ? freeCat(q) : rescueFailure(q, state); }
  });
  add("rescue", "brace_and_lever", "用空箱撐住木架，再用鐵棍救援", {
    visible:function(q){ return q.objects.shelfChecked; },
    completes:["brace","pry","free"],
    cost:1, guard:braceGuard, echo:"help",
    apply:function(q){
      braceShelf(q);
      return freeCat(q);
    }
  });
  add("rescue", "pull_cat", "冒險把煤球拉出來", {
    cost:1, check:["敏", 14],
    apply:function(q, state, ok){
      hurtCat(q);
      if (!ok){ unsetBrace(q); return "煤球痛得叫了一聲。木架一晃，牠還是卡在下面。"; }
      return "煤球在拉扯中受了傷。" + freeCat(q);
    }
  });

  function catInReach(q){
    return q.cat.location === "far_corner" && "煤球躲到木箱後面了。先重新接近牠。";
  }
  add("trust", "approach_again", "繞開木箱，重新靠近煤球", {
    visible:function(q){ return q.cat.location === "far_corner"; },
    guard:function(q){ return q.cat.location !== "far_corner" && "煤球就在你前面。"; },
    apply:function(q){
      q.cat.location = "corner";
      return "你空著手蹲到木箱旁。煤球沒再逃，但還在看你下一步怎麼做。";
    }
  });
  add("trust", "treat_cat", "用治療繃帶包紮煤球後腳", {
    cost:1, supplyItem:"治療繃帶", echo:"help",
    guard:function(q){
      return catInReach(q) || (q.cat.currentInjury <= 0 && "煤球的傷腳已經包好了。") ||
        (q.cat.trust < 2 && "煤球還不讓你碰傷口。先讓牠放鬆一些。");
    },
    apply:function(q){
      q.cat.currentInjury = Math.max(0, q.cat.currentInjury - 1);
      return "你用一卷治療繃帶托住煤球的後腳。牠縮了縮，終於敢把腳輕輕放下。";
    }
  });
  ["bell", "blanket", "fish"].forEach(function(id){
    add("trust", "trust_" + id, "用" + items[id] + "安撫煤球", {
      item:id, spend:id === "fish",
      guard:function(q){ return catInReach(q) || (q.usedTrustActions[id] && "煤球已回應過這種安撫。"); },
      apply:function(q){
        q.usedTrustActions[id] = true;
        trust(q, 2);
        return { bell:"你照老婆婆的節奏搖了兩下。煤球停止低鳴，朝鈴聲抬起頭。",
          blanket:"你把毛毯放在地上。煤球聞見家裡的氣味，往前走了一小步。",
          fish:"煤球嗅了嗅魚乾，終於肯低頭吃。牠吃完後留在原地，沒有再退開。" }[id];
      }
    });
  });
  add("trust", "soothe", "在旁邊耐心安撫", { cost:1, guard:catInReach,
    apply:function(q){ trust(q, 1); return "你等了一會兒，煤球慢慢放鬆。"; }
  });
  add("trust", "soothe_roll", "試著用聲音讓煤球安心", {
    cost:1, check:["魅", 13], guard:catInReach,
    apply:function(q, state, ok){
      trust(q, ok ? 2 : -1);
      return ok ? "煤球循著你的聲音抬起頭。" : "煤球受驚，朝牆邊縮了一步。";
    }
  });
  function captureGuard(q){
    return catInReach(q) || ((q.cat.trapped || q.cat.trust < 4) && "先讓煤球脫困，並取得牠的信任。");
  }
  add("trust", "lift_cat", "輕輕抱起煤球", { guard:captureGuard, apply:function(q){ return capture(q, "arms"); } });
  add("trust", "use_basket", "讓煤球進藤籃", { item:"basket", guard:captureGuard, apply:function(q){ return capture(q, "basket"); } });
  add("trust", "grab_cat", "趁煤球停下時抱住牠", {
    cost:1, check:["敏", 14], guard:function(q){ return catInReach(q) || (q.cat.trapped && "煤球仍被壓住。"); },
    apply:function(q, state, ok){
      trust(q, -1);
      if (ok) return capture(q, "arms");
      q.cat.location = "far_corner";
      return "煤球閃到另一個角落。牠仍在倉庫裡，你沒有捉住牠。";
    }
  });

  add("dog", "observe_dog", "觀察野狗", {
    again:function(q){ return q.dog.observed && "牠拖著受傷的腿，不時回頭望向牆角。"; },
    apply:function(q){
      q.dog.observed = true;
      return "你停下腳步。野狗的後腿有傷，肋骨突出；牠沒有追過來，只回頭望著排水溝。";
    }
  });
  add("dog", "observe_puppies", "看看牆角的動靜", {
    visible:function(q){ return q.dog.observed; },
    guard:function(q){ return !q.dog.observed && "先觀察野狗的動靜。"; },
    again:function(q){ return q.dog.puppiesDiscovered && "幼犬還在牆角。"; },
    apply:function(q){
      q.dog.puppiesDiscovered = true;
      if (q.cluesById.vendor) discover(q, "dogMotive", "fishbones_and_vendor");
      return "溝邊有幾隻幼犬擠在一起，旁邊只剩魚骨和被扯破的包魚油紙。野狗是在替幼犬守食物。" +
        (q.cluesById.dogMotive ? "你想起魚販的話，明白牠為什麼追著煤球不放。" : "油紙上還黏著一撮黑毛。煤球叼走了牠留給幼犬的魚。");
    }
  });
  function aidTime(q){ return q.dog.aidPaid || q.dog.helped ? 0 : 1; }
  add("dog", "treat_dog", "包紮野狗受傷的腿", {
    cost:aidTime, supplyItem:"治療繃帶", echo:"help",
    visible:function(q){ return q.dog.observed; },
    guard:function(q){
      if (!q.dog.observed) return "先停下來查看野狗哪裡受了傷。";
      if (q.dog.treated) return "母狗的傷腿已經包紮了。";
      if (q.dog.alert > 1) return "牠太戒備，先讓野狗安靜下來。";
      return "";
    },
    apply:function(q){
      q.dog.aidPaid = true;
      q.dog.treated = true;
      q.dog.alert = Math.max(0, q.dog.alert - 1);
      return "你等野狗放低耳朵，才靠近替牠固定傷腿。牠能站起來了。" +
        (q.dog.puppiesDiscovered ? "幼犬還在濕冷的溝裡。" : "牠又望向排水溝。");
    }
  });
  add("dog", "aid_dogs", "把肉乾留給野狗和幼犬", {
    cost:aidTime, item:"jerky", spend:true, echo:"help",
    guard:function(q){
      if (!q.dog.puppiesDiscovered) return "你還不知道牆角有什麼。";
      if (q.dog.helped) return "你已經安頓好野狗和幼犬。";
      return "";
    },
    apply:function(q){
      q.dog.aidPaid = true;
      q.dog.helped = true;
      q.dog.aidMethod = "food";
      q.dog.resolved = true;
      return "你把肉乾掰開放到溝邊。母狗先讓幼犬靠近吃，再退到溝旁守著牠們，讓出了巷口。";
    }
  });
  function dogGuard(q){ return dogRouteClear(q) && "你已找到安全回去的路。"; }
  add("dog", "face_dog", "護住煤球，逼退野狗", {
    cost:1, check:["力", 13], guard:dogGuard,
    apply:function(q, state, ok){
      if (ok){ q.dog.resolved = true; return "野狗退開，你可以帶煤球回酒館了。"; }
      state.hp -= 7;
      q.dog.alert = Math.min(2, q.dog.alert + 1);
      if (q.cat.transport !== "basket"){
        hurtCat(q);
        return "野狗撲來，你抱緊煤球退開。牠的後腳撞上牆沿，巷口仍在野狗腳下。";
      }
      return "野狗撲來，你退回牆邊。藤籃護住了煤球，但巷口仍過不去。";
    }
  });
  add("dog", "calm_dog", "退後放低聲音，等野狗冷靜", {
    cost:1,
    visible:function(q){ return !q.dog.resolved && q.dog.alert > 0; },
    guard:function(q){ return dogGuard(q) || (!q.dog.alert && "牠已不再特別戒備。"); },
    apply:function(q){
      q.dog.alert--;
      return "你抱著煤球退到牆邊。等巷子靜下來，野狗收住了吠聲，仍守在原地。";
    }
  });
  add("dog", "intimidate_dog", "喝退野狗", {
    cost:1, check:function(q){ return ["魅", 12 + q.dog.alert]; }, guard:dogGuard,
    apply:function(q, state, ok){
      if (ok){
        q.dog.resolved = true;
        return (q.dog.puppiesDiscovered ? "野狗退到溝邊，守著幼犬。" : "野狗退到排水溝旁。") + "你趁機讓開巷口。";
      }
      q.dog.alert = Math.min(2, q.dog.alert + 1);
      return "牠沒有退開，反而吠得更響。你停止逼近，仍得找路。";
    }
  });
  add("dog", "sneak_dog", "沿陰影悄悄通過", {
    cost:1, check:function(q){ return ["敏", 12 + q.dog.alert - (q.cat.transport === "basket" ? 1 : 0)]; },
    guard:dogGuard,
    apply:function(q, state, ok){
      if (ok){ q.dog.resolved = true; return "你沿牆貼著陰影移動，等野狗回頭看溝邊時悄悄通過。"; }
      q.dog.alert = Math.min(2, q.dog.alert + 1);
      return "野狗的耳朵一轉，擋住你面前的路。你退回原處。";
    }
  });
  add("dog", "bypass_dog", "繞小巷避開野狗", { cost:2, guard:dogGuard,
    apply:function(q){ q.dog.resolved = true; return "你循另一條小巷走過，避開了野狗。"; }
  });
  add("dog", "distract_dog", "用肉乾引開野狗", {
    cost:1, item:"jerky", spend:true, guard:dogGuard,
    apply:function(q){ q.dog.resolved = true; return "野狗循著肉乾離開巷口。"; }
  });
  add("dog", "return_tavern", "帶煤球回酒館", {
    cost:1, guard:function(q){ return !q.cat.captured ? "先將煤球安全帶走。" :
      !dogRouteClear(q) && (q.dog.treated ? "母狗的傷腿已包紮，但牠仍守著巷口。可用食物引開或走小巷。" :
        q.dog.puppiesDiscovered ? "野狗仍守著幼犬。可實際餵食安頓牠們，也可另找安全路線。" :
          "野狗仍擋在巷口。可以先觀察牠在守什麼，或另找安全路線。"); },
    apply:function(q){ visit(q, "tavern"); return "你把煤球帶回了酒館門口。"; }
  });
  add("return", "shelter_dogs", "請酒館收留野狗和幼犬", {
    cost:aidTime, echo:"help",
    visible:function(q){ return q.dog.puppiesDiscovered; },
    guard:function(q){ return !q.dog.puppiesDiscovered && "你還沒在倉庫旁確認幼犬的位置。"; },
    again:function(q){ return q.dog.aidMethod === "shelter" && "老闆已經把母狗和幼犬安頓在柴房。"; },
    apply:function(q){
      q.dog.aidPaid = true;
      q.dog.helped = true;
      q.dog.aidMethod = "shelter";
      return "老闆帶上乾布和提籃，依你指的路把母狗與幼犬接進柴房。牠們有了乾燥的草墊，碗裡也添了食物。";
    }
  });
  function dogRouteClear(q){
    return q.dog.crossed === true && q.locationId === "tavern" || q.dog.resolved || q.dog.helped && q.dog.aidPaid && q.dog.puppiesDiscovered && q.dog.aidMethod === "food";
  }
  function deliverGuard(q){ return (!q.cat.captured || q.cat.trapped || !dogRouteClear(q) || q.locationId !== "tavern" || q.cat.returned) && "你還不能交還煤球。"; }
  function deliver(q, state, gold, bond, heal){
    q.cat.returned = true;
    q.cat.location = "client";
    q.claimedRewards.delivery = true;
    state.gold += gold;
    state.bond = clamp(state.bond + bond, 0, 10);
    if (heal){ state.hp = Math.min(state.maxHp, state.hp + 15); state.sup++; }
    return heal ? "老婆婆抱回煤球，替你端來熱湯，也包了一份乾糧。" : "煤球回到了老婆婆懷裡。她付了 " + gold + " 金幣謝禮。";
  }
  add("return", "deliver", "交還煤球", { guard:deliverGuard, apply:function(q, state){ return deliver(q, state, q.claimedRewards.rewardQuote ?? 25, 2); } });
  add("return", "bargain", "交還煤球並商量謝禮", {
    guard:function(q){ return deliverGuard(q) || (q.claimedRewards.rewardQuote!==undefined ||
      q.claimedRewards.rewardThreat) && "先前已談過交付條件，可用交還煤球完成委託。"; }, check:["魅", 13],
    apply:function(q, state, ok){ return deliver(q, state, ok ? 35 : 15, ok ? 1 : 0); }
  });
  add("return", "decline_reward", "交還煤球，只要一碗熱湯", { guard:deliverGuard, apply:function(q, state){ return deliver(q, state, 0, 2, true); } });

  function initial(){
    return {
      accepted:false, sceneId:"offer", locationId:"tavern", timeUsed:0,
      cluesById:{}, visitedLocations:{ tavern:true }, questInventory:{}, objectCustody:{}, claimedRewards:{}, usedTrustActions:{},
      objects:{ entranceChecked:false, shelfChecked:false },
      warehouse:{ discovered:false, entered:false, doorOpen:false, entryMethod:null, windowDiscovered:false,
                  shelfSupported:false, loadRemoved:false, unstable:false },
      cat:{ location:"under_shelf", trapped:true, initialInjury:1, currentInjury:1, extraInjury:0,
            trust:0, captured:false, returned:false, transport:null },
      dog:{ alert:0, resolved:false, observed:false, puppiesDiscovered:false, helped:false,
            aidPaid:false, treated:false, aidMethod:null }
    };
  }
  function next(q){
    if (!q.accepted) return "offer";
    if (!q.warehouse.entered) return q.locationId === "warehouse_yard" ? "entrance" : "investigate";
    if (q.cat.trapped) return "rescue";
    if (!q.cat.captured) return "trust";
    return q.locationId === "tavern" ? "return" : "dog";
  }
  function result(q, state, reason){
    if (reason) return { completed:false, reason:reason, text:{
      late:"夜色已盡，煤球沒有在約定的時間內回到酒館。",
      hp:"你在路上倒下了，這趟委託沒能完成。",
      abandoned:"你停下了這趟尋找，還沒把煤球交還。"
    }[reason], graceBase:reason === "abandoned" ? 0 : 4 };
    var health = Math.max(0, 20 - Math.max(0, q.cat.currentInjury - q.cat.initialInjury) * 5);
    var total = 40 + health + Math.min(1, q.cat.trust / 4) * 15 +
      (9 - q.timeUsed) / 9 * 10 + (q.dog.helped ? 10 : 0) + state.hp / state.maxHp * 5;
    var grade = total >= 90 ? "S" : total >= 75 ? "A" : total >= 60 ? "B" : "C";
    var ending = q.cat.extraInjury ? "遺憾" : q.cat.trust >= 4 ? "朋友" : "平安交還";
    var text;
    if (q.cat.extraInjury){
      text = q.cat.currentInjury ? "煤球回家了。老婆婆摸了摸牠後腳，拿來布墊讓牠休養。" :
        "煤球平安回家，包好的後腳已能落地。老婆婆還是把毯子鋪在爐邊，讓受過驚的牠好好睡一覺。";
    } else if (q.cat.trust >= 4){
      text = "煤球在老婆婆懷裡安頓下來。你轉身時，牠伸長脖子朝你輕輕叫了一聲，像是認得這個朋友。";
    } else {
      text = "老婆婆抱住煤球，長長地鬆了一口氣。她把空了三天的碗放到爐邊，煤球循著飯香探出頭。";
    }
    if (q.dog.helped){
      text += q.dog.aidMethod === "shelter" ?
        "\n柴房裡傳出幼犬拱草的聲音。母狗在門邊看見你，這一次只低下頭，繼續守著牠的一家。" :
        "\n巷口靜了下來。幼犬挨著吃飽的母狗睡去，霧裡再沒有追逐的腳步聲。";
    }
    return { completed:true, ending:ending, grade:grade, total:Math.round(total * 10) / 10,
      achievement:q.dog.helped ? "mist_family" : null, graceBase:{ S:32, A:27, B:20, C:14 }[grade], text:text };
  }
  // 角色的特質與弱點使用既有意圖標記，和模型提案的物件格式分開。
  var rollIntents = {
    deposit:"trade", alley:"search", track:"search", roof:"move", pick_lock:"move", break_frame:"attack",
    climb_window:"move", rope_window:"move", lift_shelf:"move", lever:"move", pull_cat:"help",
    soothe_roll:"talk", grab_cat:"move", face_dog:"attack", intimidate_dog:"threaten", sneak_dog:"sneak", bargain:"trade"
  };
  Object.keys(rollIntents).forEach(function(id){ actions[id].rollIntent = rollIntents[id]; });

  /* 文字提案使用與行動規則相同的 ID。對象、證據與工具組合均由這裡定義。 */
  function bindIntent(ids, target, toolSets, evidence, minimumEvidence){
    ids.split(" ").forEach(function(id){
      actions[id].intent = { targetId:target, toolSets:toolSets || [[]], matchingEvidence:evidence || [],
        minimumEvidence:minimumEvidence || 0 };
    });
  }
  ["offer", "investigate"].forEach(function(scene){
    var ids = Object.keys(clientTopics).map(function(id){ return "ask_" + id + "_" + scene; })
      .concat(Object.keys(clientLoans).map(function(id){ return "borrow_" + id + "_" + scene; }));
    bindIntent(ids.join(" "), "client");
  });
  bindIntent("deposit accept deliver bargain decline_reward", "client");
  bindIntent("vendor buy_fish buy_jerky buy_rope", "fishmonger");
  bindIntent("alley track", "tracks");
  bindIntent("check_alley_direction infer_warehouse", "road_marker");
  bindIntent("infer_warehouse", "road_marker", null, ["chase","alleyDirection"], 2);
  bindIntent("roof", "roof");
  bindIntent("back_to_tavern return_tavern", "tavern");
  bindIntent("travel", "warehouse", null, ["trail","vendor","roof","inferredRoute"]);
  bindIntent("borrow_repair_seals", "owner", [["staff"]]);
  bindIntent("inspect_entrance open_key pick_lock break_frame", "door");
  bindIntent("open_key", "door", [["key"]]);
  bindIntent("pick_lock", "door", [["picks"]]);
  bindIntent("take_picks", "repair_box");
  bindIntent("prepare_return", "street");
  bindIntent("borrow_key", "owner", [[],["collar"]], ["vendor","trail","inferredRoute"], 1);
  bindIntent("ask_manager ledger shelter_dogs", "owner");
  bindIntent("climb_window", "window", [["climb_boxes"]]);
  bindIntent("rope_window", "window", [["rope","iron_ring"]]);
  bindIntent("shape_window", "window", [["shapeSeal","staff"]]);
  bindIntent("inspect_shelf lift_shelf", "shelf");
  bindIntent("remove_load", "cargo");
  bindIntent("float_load", "cargo", [["liftSeal","staff"]]);
  bindIntent("brace_shelf", "shelf", [["brace_box"]]);
  bindIntent("brace_with_wedge", "shelf", [["packing_wedge"]]);
  bindIntent("lever", "shelf", [["iron_bar"]]);
  bindIntent("brace_and_lever", "shelf", [["brace_box","iron_bar"]]);
  bindIntent("pull_cat approach_again soothe soothe_roll lift_cat grab_cat", "cat");
  bindIntent("treat_cat", "cat", [["bandage"]]);
  bindIntent("trust_bell", "cat", [["bell"]]);
  bindIntent("trust_blanket", "cat", [["blanket"]]);
  bindIntent("trust_fish", "cat", [["fish"]]);
  bindIntent("use_basket", "cat", [["basket"]]);
  bindIntent("observe_dog face_dog calm_dog intimidate_dog distract_dog treat_dog", "dog");
  bindIntent("distract_dog", "dog", [["jerky"]]);
  bindIntent("treat_dog", "dog", [["bandage"]]);
  bindIntent("observe_puppies", "drain");
  bindIntent("aid_dogs", "puppies", [["jerky"]]);
  bindIntent("sneak_dog bypass_dog", "alley_exit");

  var intentTargets = {
    client:"老婆婆", fishmonger:"魚販", tracks:"後巷足印", road_marker:"後巷路標", roof:"民宅屋頂",
    tavern:"酒館", warehouse:"東邊舊倉庫", owner:"酒館老闆", door:"倉庫大門與鐵鎖", street:"街上",
    repair_box:"維修箱", window:"二樓破窗", shelf:"壓住煤球的木架", cargo:"木架上方的貨箱",
    cat:"煤球", dog:"擋路的野狗", drain:"野狗一直回頭看的排水溝", puppies:"排水溝的幼犬", alley_exit:"可回酒館的巷口"
  };
  var intentTools = {
    staff:"殘缺法杖", bandage:"治療繃帶", brace_box:"厚空木箱，可承托木架",
    iron_bar:"長鐵棍，可用作槓桿", packing_wedge:"墊貨木楔，須先卸下貨箱才足以承托",
    climb_boxes:"窗下的疊箱", iron_ring:"牆上可固定繩索的鐵環"
  };
  function hasIntentTool(id, q, state){
    if (id === "key") return hasWarehouseKey(q);
    if (Object.prototype.hasOwnProperty.call(items, id)) return count(q, id) > 0;
    if (id === "staff" || id === "bandage") return state.inventory.includes(intentTools[id]);
    if (q.sceneId === "entrance" && q.objects.entranceChecked) return id === "climb_boxes" || id === "iron_ring";
    return q.sceneId === "rescue" && q.objects.shelfChecked &&
      (id === "brace_box" || id === "iron_bar" || id === "packing_wedge");
  }
  function intentVisible(action, q){
    if (action.intent.targetId === "puppies" || action === actions.shelter_dogs) return q.dog.puppiesDiscovered;
    if (action === actions.travel) return q.warehouse.discovered;
    if (action === actions.take_picks) return q.objects.entranceChecked;
    if (action === actions.check_alley_direction || action === actions.infer_warehouse)
      return q.locationId === "alley" || q.cluesById.tracks;
    if (action === actions.approach_again) return q.cat.location === "far_corner";
    // 其餘前置條件可能在同一提案的前一步達成。
    return true;
  }
  // Physical passage facts, not skill-specific action cards.
  var warehouseWindowDistance = 3;
  function passages(q){
    if (q.sceneId !== "entrance") return {};
    return { window:{ distance:warehouseWindowDistance,
      inspected:!!(q.objects.entranceChecked && q.warehouse.windowDiscovered),
      outside:"二樓破窗", landing:"破窗內側可落腳處", open:true, lightArmorOnly:true } };
  }
  // Existing location topology and reachable boundary data. No action choices are added here.
  function worldRoutes(q){
    if(q.sceneId==="entrance" && !q.warehouse.entered) return {
      door:{kind:"boundary",label:"腐朽的倉庫門框",from:"warehouse_yard",leadsTo:"warehouse_inside",open:q.warehouse.doorOpen,force:1},
      warehouse_wall:{kind:"boundary",label:"窗下的老舊倉庫木板外牆",from:"warehouse_yard",leadsTo:"warehouse_inside",open:!!q.objects.warehouseWallBreached,force:2},
      window:{kind:"boundary",label:"二樓破窗",from:"warehouse_yard",leadsTo:"warehouse_inside",open:true,distance:warehouseWindowDistance,
        inspected:!!(q.objects.entranceChecked&&q.warehouse.windowDiscovered),force:null}
    };
    if(q.sceneId==="dog") return {alley_exit:{kind:"boundary",label:"通回酒館的巷口",from:"alley_exit",leadsTo:"tavern",
      open:true,contested:!dogRouteClear(q),force:null}};
    return {};
  }
  function intentSituation(q){
    var states = { warehouse:"", cat:"", dog:"" };
    if (q.sceneId === "rescue")
      states.warehouse = (q.warehouse.loadRemoved ? "貨箱已移走" : "木架仍承載貨箱") +
        (q.warehouse.shelfSupported ? "，架腳已撐穩" : "，架腳未支撐") +
        (q.warehouse.unstable ? "，木架在晃動" : "");
    if (q.sceneId === "trust")
      states.cat = "信任 " + q.cat.trust + "，傷勢 " + q.cat.currentInjury +
        (q.cat.location === "far_corner" ? "，遠處木箱後" : "，在附近");
    if (q.sceneId === "dog")
      states.dog = dogRouteClear(q) ? "巷口已可安全通過，可直接帶煤球回酒館" : "仍擋路，戒備 " + q.dog.alert;
    return states;
  }

  var sceneGoals = {
    offer:"聽完老婆婆的委託，再決定是否接下。",
    investigate:"找出煤球去了哪裡。",
    entrance:"想辦法進入倉庫。",
    rescue:"讓煤球的後腳脫困。",
    trust:"讓煤球安心，再把牠帶走。",
    dog:"護著煤球安全通過巷口。",
    return:"把煤球交還給老婆婆。"
  };
  function sceneInfo(q){
    var goal = sceneGoals[q.sceneId], objects = [];
    switch (q.sceneId){
      case "offer":
        objects = ["老婆婆", "手鈴", "空藤籃"];
        break;
      case "investigate":
        if (q.warehouse.discovered) goal = "前往確認的位置，或先為救援做準備。";
        if (q.locationId === "alley") objects = ["泥地足印", "牆根的黑毛與魚骨"];
        else if (q.locationId === "vendor") objects = ["魚販", "攤上的貨物"];
        else if (q.locationId === "roof") objects = ["煙囪", "屋瓦上的抓痕"];
        else objects = ["通往魚攤的後巷", "民宅屋頂"];
        if (q.locationId === "alley" && q.cluesById.alleyDirection) objects.push("東巷路標");
        break;
      case "entrance":
        objects = ["上鎖的大門", "腐朽門框", "二樓破窗", "堆疊的木箱"];
        if (transferableObjects(q).key?.holderId === "owner") objects.push("酒館老闆圍裙上的倉庫鑰匙（可往酒館側門接近）");
        if (q.objects.entranceChecked) objects.push("牆上的鐵環", "維修工具箱");
        break;
      case "rescue":
        objects = [q.warehouse.shelfSupported ? "架腳已撐穩" : q.warehouse.unstable ? "晃動的木架" : "倒塌的木架",
          q.warehouse.loadRemoved ? "已移開的貨箱" : "壓在上方的貨箱", "鐵棍", "空木箱"];
        if (q.objects.shelfChecked) objects.push("墊貨木楔");
        break;
      case "trust":
        objects = [q.cat.location === "far_corner" ? "遠處木箱後的煤球" : "角落裡的煤球"];
        objects.push(q.cat.trust >= 4 ? "牠已願意讓你靠近" : "牠還在留意你的動靜");
        break;
      case "dog":
        if (dogRouteClear(q)) goal = "帶煤球回酒館。";
        objects = [dogRouteClear(q) ? "巷口已可通行" : q.dog.observed ? "拖著傷腿的野狗" : "擋路的野狗", "倉庫旁的排水溝"];
        if (q.dog.puppiesDiscovered) objects.push("溝邊的幼犬");
        break;
      case "return":
        objects = ["在門口等候的老婆婆"];
        break;
    }
    var place = (q.sceneId === "trust" || q.sceneId === "rescue") ? "東巷倉庫內" : q.sceneId === "dog" ? "倉庫旁的巷口" :
      q.sceneId === "return" || (q.sceneId === "investigate" && q.locationId === "tavern") ?
        "酒館門口" : describe(q).title;
    return { place:place, goal:goal, objects:objects };
  }

  function suggestedActions(q){
    switch (q.sceneId){
      case "offer": return ["ask_habits_offer", "ask_appearance_offer", "accept"];
      case "investigate":
        if (q.locationId === "alley") return ["travel", "check_alley_direction", "infer_warehouse", "track", "vendor"];
        return ["travel", "alley", "vendor", "roof"];
      case "entrance": return ["open_key", "inspect_entrance", "borrow_key", "ask_manager"];
      case "rescue":
        return q.objects.shelfChecked ? ["brace_shelf", "lever", "remove_load"] :
          ["inspect_shelf", "remove_load", "lift_shelf"];
      case "trust":
        return ["approach_again", "lift_cat", "use_basket", "trust_bell", "trust_blanket", "trust_fish", "soothe"];
      case "dog": return ["return_tavern", "observe_dog", "observe_puppies", "sneak_dog", "bypass_dog"];
      case "return": return ["deliver", "bargain", "decline_reward"];
      default: return [];
    }
  }

  function showAction(id, q){
    if (id === "aid_dogs") return q.dog.puppiesDiscovered;
    if (id === "shape_window" || id === "climb_window" || id === "rope_window")
      return q.objects.entranceChecked;
    if (id === "travel") return q.warehouse.discovered;
    return true;
  }
  function actionLabel(id, action, q){
    if (id.startsWith("buy_") && q){
      var item = id.slice(4);
      return "買" + items[item] + " · " + marketOrder(q, item, 1) + " 金幣";
    }
    if (id === "borrow_bell_offer" || id === "borrow_bell_investigate") return "問熟悉的聲音";
    if (id === "borrow_blanket_offer" || id === "borrow_blanket_investigate") return "問熟悉的氣味";
    if (id === "borrow_basket_offer" || id === "borrow_basket_investigate") return "問怎麼帶牠回來";
    if (id === "ledger") return "幫老闆一個忙，再借鑰匙";
    return action.label;
  }

  return { id:"cat", version:1, limit:9, items:items, clues:clues, scenes:scenes, actions:actions,
    sceneInfo:sceneInfo, suggestedActions:suggestedActions, showAction:showAction, actionLabel:actionLabel,
    intentTargets:intentTargets, intentTools:intentTools, hasIntentTool:hasIntentTool,
    transferableObjects:transferableObjects, checkObjectTransfer:checkObjectTransfer, transferObject:transferObject,
    intentVisible:intentVisible, intentSituation:intentSituation, passages:passages, warehouseWindowDistance:warehouseWindowDistance, worldRoutes,
    initial:initial, next:next, describe:describe, situation:situation, result:result,
    prices:prices, market:market, editMarket:editMarket, marketOrder:marketOrder, marketBuy:marketBuy,
    warehouseProps:warehouseProps, visit:visit, enter:enter, freeCat:freeCat, capture:capture,
    catInReach:catInReach, captureGuard:captureGuard, trust:trust, hurtCat:hurtCat, rescueFailure:rescueFailure, dogRouteClear:dogRouteClear };
})();
export { CAT_QUEST_CORE };
