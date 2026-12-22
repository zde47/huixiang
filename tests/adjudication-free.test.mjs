
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
import * as proto from "../src/teller/rulingProtocol.js";
import * as freedom from "../src/quests/catFreedom.js";
import * as skill from "../src/engine/customAuthority.js";
import {CAT_QUEST_CORE} from "../src/data/quests/cat.js";
import {authorityStep,runAuthorityEventAction} from "../src/engine/authorityBalance.js";

import {fixture} from "../scripts/huixiang-v1-fixtures.mjs";

const source=readFileSync(new URL("../src/quests/catActions.js",import.meta.url),"utf8")
  .replace(/^\s*import\s+.*$/gm,"").split(/\n\}\)\(\);/)[0];
const api=vm.runInNewContext(source+"\n})();\nQuestActions",{
  CAT_QUEST_CORE,...proto,...freedom,...skill,clamp:(n,a,b)=>Math.min(b,Math.max(a,n))
});

test("freedom: valid assessment is structured and cannot authorize blocked actions",()=>{
  const raw={kind:"action",assessment:{purpose:"移開路障",world:"possible",basis:"物件在場",risk:"uncertain"},
    steps:[{actionType:"try_move_load_push",targetId:"cargo"}]};
  assert.equal(proto.validateRuling(raw,"挪開那個箱子").steps[0].method,"push");
  assert.equal(proto.validateRuling({...raw,assessment:{...raw.assessment,world:"blocked"}},"挪開那個箱子"),null);
  assert.equal(proto.validateRuling({...raw,assessment:{...raw.assessment,effects:[{gold:100}]}}, "挪開那個箱子"),null);
});

test("freedom: alternate push applies its own check, requires inspection, and does not free the trapped target",()=>{
  const s=fixture("rescue");
  const raw=authorityStep("attempt","cargo",{intent:"move_load",method:"push"});
  assert.match(api.resolveFreeAction(raw,s).error,/勘察/);
  s.questRun.objects.shelfChecked=true;
  const rule=api.resolveFreeAction(raw,s);
  assert.equal(rule.check[0],"力");
  assert.equal(runAuthorityEventAction(s,rule,20).ok,true);
  assert.equal(s.questRun.warehouse.loadRemoved,true);
  assert.equal(s.questRun.cat.trapped,true);
  assert.equal(s.questRun.timeUsed,1);
});

test("freedom: predicted payment is not authorization; unrequested price-only proposal cannot move gold",()=>{
  const s=fixture("investigate");
  s.gold=20;
  const receipt=authorityStep("purchase","fishmonger",{itemId:"fish"});
  const prepared=api.prepareFreeProposal({steps:[receipt],remainder:""},"這魚能算便宜一點嗎？",s);
  assert.equal(prepared.step.actionType,"negotiate");
  const rule=api.resolveFreeAction(prepared.step,s);
  assert.equal(runAuthorityEventAction(s,rule,20).ok,true);
  assert.equal(s.gold,20);
  assert.equal(s.questRun.market.stock.fish,4);
  assert.equal(s.questRun.market.quote.price,2);
  assert.match(api.prepareFreeProposal({steps:[receipt],remainder:""},"我不想購買",s).error,/不|沒/);
});

test("freedom: refusal triggers existing confirmation, not quest completion or a model call",async()=>{
  const s=fixture("offer");
  const tasks=api.buildQuestIntentContext(s);
  const result=await proto.handleRuling(tasks,"我不接受這項委託。",async()=>{throw Error("model must not run");});
  assert.equal(result.source,"world");
  assert.equal(api.resolveFreeAction(result.result.steps[0],s).exitQuest,true);
  assert.equal(api.resolveFreeAction(result.result.steps[0],s).confirm,true);
  assert.equal(s.questRun.accepted,false);
  assert.ok(!s.questRun.result);
  assert.equal(proto.standaloneWithdrawal("我想問怎麼拒絕這項委託"),false);
});

test("casting: selection and direct text bind the player-authorized skill; another skill cannot be substituted",()=>{
  const s=fixture("rescue");
  const design={protocol:proto.CUSTOM_VERSION,name:"浮力",stages:[{level:2,uses:2,cooldown:1,costs:[],effects:[{type:"lift",power:2,attr:"none",scope:"cargo"}]}]};
  s.skills.push(skill.createCustomAuthority(design,"custom-fixture"));
  assert.equal(api.explicitCast(s,"施放〈浮力〉托起貨物").id,"skill_0");
  assert.equal(api.explicitCast(s,"托起貨物",0).id,"skill_0");
  assert.equal(api.explicitCast(s,"我問這本書提到的浮力"),null);
  const task={...api.buildQuestIntentContext(s),selectedCast:{id:"skill_0"}};
  const parsed=step=>proto.validateRuling({kind:"action",steps:[step]},"托起貨物");
  assert.equal(proto.rulingContextError(parsed({actionType:"invoke",targetId:"cargo",method:"lift",skillId:"skill_0"}),task),"");
  assert.equal(proto.rulingContextError(parsed({actionType:"invoke",targetId:"cargo",method:"lift",skillId:"skill_1"}),task),"skill-authorization");
  assert.equal(proto.rulingContextError(parsed({actionType:"invoke",targetId:"cargo",method:"lift",skillId:"skill_0"}),{...task,selectedCast:null}),"skill-authorization");
  const step=authorityStep("invoke","cargo",{method:"lift",skillId:"skill_0"});
  const cast=api.resolveFreeAction(step,s);
  assert.equal(cast.activation.effect.type,"lift");
  runAuthorityEventAction(s,cast,20);
  assert.equal(s.skills[0].spent,1);
  assert.equal(s.questRun.warehouse.loadRemoved,true);
  assert.match(api.resolveFreeAction(step,s).error,/冷卻|移開/);
});
