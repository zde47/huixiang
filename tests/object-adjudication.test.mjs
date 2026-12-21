import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import {readFileSync} from "node:fs";
import * as protocol from "../src/teller/rulingProtocol.js";
import * as freedom from "../src/quests/catFreedom.js";
import * as skill from "../src/engine/customAuthority.js";
import {CAT_QUEST_CORE as cat, CAT_QUEST_CORE} from "../src/data/quests/cat.js";
import {authorityStep, runAuthorityEventAction} from "../src/engine/authorityBalance.js";
import {fixture} from "../scripts/huixiang-v1-fixtures.mjs";

const source=readFileSync(new URL("../src/quests/catActions.js",import.meta.url),"utf8")
  .replace(/^\s*import\s+.*$/gm,"").split(/\n\}\)\(\);/)[0];
const api=vm.runInNewContext(source+"\n})();\nQuestActions",{
  CAT_QUEST_CORE,...protocol,...freedom,...skill,clamp:(n,a,b)=>Math.min(b,Math.max(a,n))
});
const theft={actionType:"take_object",targetId:"owner",method:"stealth",itemId:"key"};
async function propose(state,step=theft){
  const text="趁老闆轉身時，悄悄拿走他圍裙上的倉庫鑰匙";
  const context={...api.buildQuestIntentContext(state),selectedCast:null};
  return protocol.handleRuling(context,text,async(kind,job)=>{
    assert.equal(kind,"ruling");
    const visible=JSON.parse(job.user.split(String.fromCharCode(10))[0]).scene;
    assert.ok(visible.worldObjects.key || !context.worldObjects.key);
    return {kind:"action",goal:"把已存在的鑰匙轉給旅人",reason:"可嘗試，但冒著被注意的風險。",
      assessment:{purpose:"悄悄取既有鑰匙",world:"possible",basis:"目前由老闆持有",risk:"uncertain"},steps:[step]};
  });
}
test("model can choose a new theft route; checked settlement transfers one key and keeps original door and quest rules",async()=>{
  const s=fixture("entrance");
  const out=await propose(s);
  assert.equal(out.ok,true);
  const action=api.resolveFreeAction(out.result.steps[0],s);
  assert.equal(action.error,undefined);
  assert.deepEqual(Array.from(action.check),["敏",16]);
  assert.equal(s.questRun.questInventory.key,undefined);
  assert.equal(runAuthorityEventAction(s,action,20).ok,true);
  assert.equal(s.questRun.questInventory.key,1);
  assert.equal(cat.transferableObjects(s.questRun).key.holderId,"player");
  assert.equal(cat.transferableObjects(s.questRun).key.custody,"theft");
  assert.equal(s.questRun.warehouse.entered,false);
  const restored=JSON.parse(JSON.stringify(s));
  assert.ok(api.resolveFreeAction(out.result.steps[0],restored).error);
  assert.equal(restored.questRun.questInventory.key,1);
  const open=api.resolveFreeAction(authorityStep("open_key","door",{toolIds:["key"]}),restored);
  assert.equal(runAuthorityEventAction(restored,open,10).ok,true);
  assert.equal(restored.questRun.warehouse.entered,true);
});
test("bad proposals and failed theft cannot mint a key or lock the ordinary borrow route",async()=>{
  const s=fixture("entrance",q=>{q.cluesById.vendor="fishmonger";});
  for(const step of [{...theft,itemId:"fake_key"},{...theft,targetId:"fishmonger"},{...theft,quantity:2}]){
    assert.equal((await propose(s,step)).ok,false);
    assert.ok(api.resolveFreeAction({...authorityStep(step.actionType,step.targetId),...step},s).error);
  }
  assert.equal(s.questRun.questInventory.key,undefined);
  const out=await propose(s);
  const action=api.resolveFreeAction(out.result.steps[0],s);
  assert.equal(runAuthorityEventAction(s,action,3).ok,false);
  assert.equal(s.questRun.questInventory.key,undefined);
  assert.equal(cat.transferableObjects(s.questRun).key.holderId,"owner");
  assert.ok(api.resolveFreeAction(out.result.steps[0],s).error);
  const borrow=api.resolveFreeAction(authorityStep("borrow_key","owner",{evidenceIds:["vendor"]}),s);
  assert.equal(runAuthorityEventAction(s,borrow,10).ok,true);
  assert.equal(s.questRun.questInventory.key,1);
  assert.equal(cat.transferableObjects(s.questRun).key.custody,"borrow");
});
