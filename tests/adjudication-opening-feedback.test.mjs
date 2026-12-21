import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
import * as protocol from "../src/teller/rulingProtocol.js";
import * as rules from "../src/quests/catFreedom.js";
import * as skill from "../src/engine/customAuthority.js";
import {CAT_QUEST_CORE} from "../src/data/quests/cat.js";
import {fixture} from "../scripts/huixiang-v1-fixtures.mjs";

const source=readFileSync(new URL("../src/quests/catActions.js",import.meta.url),"utf8")
  .replace(/^\s*import\s+.*$/gm,"").split(/\n\}\)\(\);/)[0];
const api=vm.runInNewContext(source+"\n})();\nQuestActions",{
  CAT_QUEST_CORE,...protocol,...rules,...skill,clamp:(n,a,b)=>Math.min(b,Math.max(a,n))
});
function setup(power=2,inspected=true,fee=[]){
  const s=fixture("entrance",q=>{
    q.warehouse.windowDiscovered=inspected;
    q.objects.entranceChecked=inspected;
  });
  const design={protocol:protocol.CUSTOM_VERSION,name:"縮骨功",stages:[{level:2,uses:2,cooldown:1,costs:fee,
    effects:[{type:"shrink",power,attr:"none",scope:"standard"}]}]};
  s.skills.push(skill.createCustomAuthority(design,"custom-shrink"));
  return s;
}
const castStep=(method="shrink")=>({actionType:"invoke",targetId:"window",method,skillId:"skill_0"});
const proposalFor=step=>({protocol:protocol.RULING_VERSION,kind:"action",goal:"到指定的落腳處",reason:"使用已選技能",
  steps:[step],remainder:""});
const validStep=step=>protocol.validateRuling(proposalFor(step),"到指定的落腳處").steps[0];

test("typed and selected casts are bound to the same approval; 2m against 3m does not spend resources",()=>{
  const s=setup(), named="用縮骨功鑽進二樓破窗", selected="把自己縮小，從破窗進去";
  const before=structuredClone(s);
  for(const cast of [api.explicitCast(s,named),api.explicitCast(s,selected,0)]){
    const task={...api.buildQuestIntentContext(s),selectedCast:cast};
    assert.equal(protocol.rulingContextError({kind:"action",steps:[validStep(castStep())]},task),"");
    assert.match(api.resolveFreeAction(validStep(castStep()),s).error,/2 公尺.*3 公尺.*沒有施放/);
  }
  assert.deepEqual(s,before);
});
test("engine checks investigation, real target and actual stage rather than following the model blindly",()=>{
  const text="用縮骨功鑽過破窗";
  const uninspected=setup(2,false);
  assert.equal(api.buildQuestIntentContext(uninspected).openings.window.distance,undefined);
  assert.match(api.resolveFreeAction(validStep(castStep()),uninspected).error,/先勘察/);
  const legal=setup(3);
  assert.equal(api.buildQuestIntentContext(legal).openings.window.distance,3);
  assert.equal(api.resolveFreeAction(validStep(castStep()),legal).activation.effect.type,"shrink");
  assert.ok(api.resolveFreeAction(validStep({...castStep(),targetId:"door"}),legal).error);
  legal.skills[0].spent=2;
  assert.ok(api.resolveFreeAction(validStep(castStep()),legal).error);
});
test("selected blink retries an incorrect ordinary check, then resolves exactly like the shortcut",async()=>{
  const s=setup(3);
  s.skills[0]=skill.createCustomAuthority({protocol:protocol.CUSTOM_VERSION,name:"跳躍強化",stages:[{level:2,uses:1,
    cooldown:4,costs:[{type:"hp",amount:2}],effects:[{type:"blink",power:3,attr:"none",scope:"standard"}]}]},"custom-short-blink");
  const before=structuredClone(s);
  const text="到二樓破窗", selectedCast=api.explicitCast(s,text,0);
  const task={...api.buildQuestIntentContext(s),selectedCast};
  assert.equal(task.openings.window.landing,"破窗內側可落腳處");
  const scoped=protocol.rulingCastContext(task,selectedCast);
  assert.deepEqual(Array.from(scoped.actions),[]);
  assert.deepEqual(Array.from(scoped.operations,op=>op.actionType),["invoke"]);
  assert.equal(scoped.openings.window.distance,3);
  const ordinary={actionType:"climb_window",targetId:"window",skillId:"skill_0"};
  assert.equal(protocol.rulingContextError({kind:"action",steps:[validStep(ordinary)]},task),"cast-effect");
  const issued=[];
  const response=await protocol.handleRuling(task,text,async(_,job)=>{
    issued.push(job);
    return proposalFor(issued.length===1?ordinary:castStep("blink"));
  });
  assert.equal(response.ok,true);
  assert.equal(issued.length,2);
  assert.match(issued[1].user,/cast-effect/);
  const step=api.prepareFreeProposal(response.result,text,s).step;
  const textAction=api.resolveFreeAction(step,s);
  const offlineAction=api.resolveFreeAction(validStep(castStep("blink")),s);
  assert.equal(textAction.error,undefined);
  assert.equal(textAction.check,offlineAction.check);
  assert.equal(textAction.cost,offlineAction.cost);
  assert.equal(textAction.activation.effect.type,"blink");
  assert.equal(textAction.activation.fee.hp,2);
  assert.deepEqual(s,before);
});
test("cast effect retry rejects an invented destination and wrong approved ability",()=>{
  const s=setup(3), selectedCast=api.explicitCast(s,"鑽過窗",0);
  const task={...api.buildQuestIntentContext(s),selectedCast};
  for(const step of [castStep("blink"),{...castStep(),targetId:"door"}])
    assert.equal(protocol.rulingContextError({kind:"action",steps:[validStep(step)]},task),"cast-effect");
});

test("theft wording cannot silently settle as a loan, persuasion or purchase",()=>{
  const s=fixture("entrance");
  const base={targetId:"owner",toolIds:[],evidenceIds:[],itemId:"",quantity:0,price:0,method:"",skillId:""};
  const proposal=(actionType,options={})=>({steps:[{...base,actionType,...options}],remainder:""});
  for(const action of [proposal("borrow_key"),proposal("deceive"),proposal("take_object",{itemId:"key",method:"bluff"})])
    assert.match(api.prepareFreeProposal(action,"我趁他轉身去偷老闆的鑰匙",s).error,/未結算/);
  assert.equal(api.prepareFreeProposal(proposal("take_object",{itemId:"key",method:"stealth"}),"想偷鑰匙",s).step.method,"stealth");
  assert.equal(api.prepareFreeProposal(proposal("borrow_key"),"我不偷鑰匙，先向老闆借",s).step.actionType,"borrow_key");
  assert.equal(api.prepareFreeProposal(proposal("borrow_key"),"我偷看一下鑰匙後開口借",s).step.actionType,"borrow_key");
});
