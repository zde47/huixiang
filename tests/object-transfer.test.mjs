import test from 'node:test';
import assert from 'node:assert/strict';
import { CAT_QUEST_CORE as cat } from '../src/data/quests/cat.js';
import { worldObjectSnapshot, commitWorldObjectTransfer } from '../src/engine/objectTransfer.js';

const transfer=(method="theft",overrides={})=>({objectId:"key",from:"owner",to:"player",actorId:"owner",method,...overrides});
const entrance=()=>Object.assign(cat.initial(),{accepted:true,sceneId:"entrance",locationId:"warehouse_yard"});
const saved=q=>JSON.parse(JSON.stringify(q));

test("倉庫鑰匙是已存在且有持有人的世界物件，只在可接近時公開",()=>{
  const q=cat.initial();
  const {key}=cat.transferableObjects(q);
  assert.equal(key.label,"倉庫鑰匙");
  assert.equal(key.holderId,"owner");
  assert.equal(key.requiresTravel,false);
  assert.match(key.dependency,/轉移不會開門或完成任務/);
  assert.deepEqual(key.methods,["ledger","trick","theft"]);
  q.sceneId="investigate"; q.locationId="vendor";
  assert.deepEqual(cat.transferableObjects(q),{});
  assert.equal(cat.checkObjectTransfer(q,transfer()).ok,false);
  assert.equal(cat.transferableObjects(entrance()).key.requiresTravel,true);
});

test("偷取一把鑰匙只轉移持有權；再次提案、存檔重載和固有行動不能複製",()=>{
  const q=entrance(); q.cluesById.trail="tracks";
  const copy=saved(q);
  assert.equal(cat.checkObjectTransfer(q,transfer()).ok,true);
  assert.deepEqual(q,copy);
  const result=cat.transferObject(q,transfer());
  assert.equal(result.ok,true);
  assert.equal(result.object.holderId,"player");
  assert.equal(result.object.custody,"theft");
  assert.equal(q.questInventory.key,1);
  assert.equal(q.warehouse.doorOpen,false);
  assert.equal(q.warehouse.entered,false);
  assert.equal(q.cat.trapped,true);
  const loaded=saved(q), before=saved(q);
  assert.equal(cat.transferObject(loaded,transfer()).ok,false);
  assert.equal(cat.transferObject(loaded,transfer("trick")).ok,false);
  assert.ok(cat.actions.borrow_key.again(loaded));
  assert.ok(cat.actions.ledger.again(loaded));
  cat.actions.borrow_key.apply(loaded);
  cat.actions.ledger.apply(loaded);
  assert.deepEqual(loaded,before);
  assert.equal(cat.actions.open_key.guard(loaded),false);
  cat.actions.open_key.apply(loaded);
  assert.equal(loaded.warehouse.entered,true);
  assert.equal(loaded.warehouse.entryMethod,"key");
  assert.equal(loaded.questInventory.key,1);
  assert.equal(loaded.objectCustody.key.custody,"theft");
});

test("借用、帳本與欺騙都以同一把鑰匙結算；先前被注意不鎖死原路",()=>{
  const borrow=entrance();
  assert.equal(cat.transferObject(borrow,transfer("borrow")).ok,false);
  assert.match(cat.actions.borrow_key.guard(borrow),/線索/);
  borrow.cluesById.trail="tracks";
  assert.ok(cat.transferableObjects(borrow).key.methods.includes("borrow"));
  assert.equal(cat.actions.borrow_key.guard(borrow),"");
  cat.actions.borrow_key.apply(borrow);
  assert.equal(borrow.questInventory.key,1);
  assert.equal(borrow.objectCustody.key.custody,"borrow");
  const ledger=entrance();
  ledger.objects.keyTheftNoticed=true;
  assert.equal(cat.actions.ledger.guard(ledger),"");
  cat.actions.ledger.apply(ledger);
  assert.equal(ledger.questInventory.key,1);
  assert.equal(ledger.objectCustody.key.custody,"ledger");
  const trick=entrance();
  assert.equal(cat.transferObject(trick,transfer("trick")).ok,true);
  assert.equal(trick.objectCustody.key.custody,"trick");
  assert.deepEqual(trick.cluesById,{});
});

test("拒絕不存在的物件、假持有人、錯誤 NPC、額外改存檔欄位與矛盾持有紀錄",()=>{
  const q=entrance(), before=saved(q);
  for(const p of [
    transfer("theft",{objectId:"unicorn_key"}),transfer("theft",{actorId:"fishmonger"}),
    transfer("theft",{from:"fishmonger"}),transfer("theft",{to:"owner"}),
    transfer("theft",{questComplete:true}),transfer("theft",{objectId:"constructor"}),
    transfer("forge"),transfer("theft",{copies:20})
  ]) {
    assert.equal(cat.transferObject(q,p).ok,false);
    assert.deepEqual(q,before);
  }
  q.objectCustody.key={holderId:"owner",custody:"theft"};
  q.questInventory.key=1;
  assert.deepEqual(cat.transferableObjects(q),{});
  assert.equal(cat.transferObject(q,transfer()).ok,false);
  assert.equal(cat.actions.open_key.guard(q),"你還沒有倉庫鑰匙。");
});

test("舊存檔沒有持有紀錄，仍能依既有包包使用唯一鑰匙",()=>{
  const q=entrance();
  delete q.objectCustody;
  q.questInventory.key=1;
  const q2=saved(q);
  assert.equal(cat.transferableObjects(q2).key.custody,"legacy");
  assert.equal(cat.transferableObjects(q2).key.holderId,"player");
  assert.equal(cat.transferObject(q2,transfer()).ok,false);
  assert.equal(cat.hasIntentTool("key",q2,{}),true);
  cat.actions.open_key.apply(q2);
  assert.equal(q2.warehouse.doorOpen,true);
  assert.equal(q2.questInventory.key,1);
});

test("同一引擎可用於另一份已作者註冊的唯一物件與返還，不依賴鑰匙或找貓",()=>{
  const registry={seal:{label:"水渠印信",inventoryId:"seal",initialHolderId:"steward",actorId:"steward",
    holders:["steward","player"],reachable:q=>q.atAqueduct,
    methods:{hire:{from:"steward",to:"player"},give_back:{from:"player",to:"steward"}}}};
  const state={questInventory:{},atAqueduct:true};
  const base={objectId:"seal",actorId:"steward"};
  assert.equal(commitWorldObjectTransfer(state,registry,{...base,from:"steward",to:"player",method:"hire"}).ok,true);
  assert.equal(state.questInventory.seal,1);
  assert.equal(commitWorldObjectTransfer(state,registry,{...base,from:"player",to:"steward",method:"give_back"}).ok,true);
  assert.equal(state.questInventory.seal,0);
  assert.equal(worldObjectSnapshot(state,registry,"seal")?.holderId,"steward");
});
