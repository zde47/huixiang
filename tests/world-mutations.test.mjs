import test from "node:test";
import assert from "node:assert/strict";
import {rulingContextError,handleRuling,validateRuling} from "../src/teller/rulingProtocol.js";
import {prepareWorldMutation,worldEntityView,validWorldProps,WORLD_TOOLS} from "../src/engine/worldMutations.js";

function sandbox(){
  const state={hp:10,questRun:{sceneId:"quay",stock:3}};
  const adapter={
    objects:{self:{kind:"self",label:"居民"}, player:{kind:"holder",label:"背包"},
      board:{kind:"material",label:"浮木",craftable:true,reachable:true},apples:{kind:"stock",label:"蘋果",amount:3}},
    validate(s,changes,{outcome,check}){
      if (changes.some(row=>row.op!=="transfer" || row.id!=="apples" || row.to!=="player" || row.amount<1)) return "禁止操作";
      if (changes.length && (!check || outcome!=="success" || changes.reduce((n,r)=>n+r.amount,0)>s.questRun.stock)) return "庫存或判定不符";
      return "";
    },
    apply(run,actor,changes){ for(const row of changes)run.stock-=row.amount; return "移轉了現有庫存。"; }
  };
  return {state,adapter};
}
const row=(op,id,fields={})=>({op,id,...fields});
function plan(success,failure=[],check={attribute:"none",dc:0},targetId="board"){
  return {kind:"action",steps:[{actionType:"world_apply",targetId,suggestedCheck:check,worldPlan:{cost:1,success,failure}}]};
}
const step=(...args)=>validateRuling(plan(...args),"做事").steps[0];

test("world plan can compose program operations without a card and is read-only until settlement",async()=>{
  const {state,adapter}=sandbox(), before=structuredClone(state);
  const raw=plan([row("transfer","apples",{to:"player",amount:3})],[],{attribute:"敏",dc:14},"apples");
  const task={protocol:"free-action-v2",actions:[],operations:[{actionType:"world_apply"}],worldEntities:worldEntityView(state,adapter),worldTools:WORLD_TOOLS};
  const result=await handleRuling(task,"試著拿走所有蘋果",async()=>raw);
  assert.equal(result.ok,true);
  const action=prepareWorldMutation(state,adapter,result.result.steps[0]);
  assert.deepEqual(action.check,["敏",14]);
  assert.deepEqual(state,before);
  assert.equal(action.apply(state.questRun,state,false),"局勢沒有因此改變。");
  assert.equal(state.questRun.stock,3);
  assert.match(action.apply(state.questRun,state,true),/移轉/);
  assert.equal(state.questRun.stock,0);
});
test("local props support read-create-update-delete, but cannot create people or destinations",()=>{
  const {state,adapter}=sandbox();
  const row0=row("create","local_marker",{to:"board",kind:"prop",label:"潮位記號"});
  const made=prepareWorldMutation(state,adapter,step([row0]));
  assert.ok(!made.error);
  made.apply(state.questRun,state,true);
  assert.equal(worldEntityView(state,adapter).local_marker.label,"潮位記號");
  assert.ok(validWorldProps(state.questRun.dynamicWorld,{quay:{}}));
  const changed=prepareWorldMutation(state,adapter,step([row("patch","local_marker",{field:"condition",value:"damaged"})],[],undefined,"local_marker"));
  changed.apply(state.questRun,state,true);
  assert.equal(state.questRun.dynamicWorld.local_marker.condition,"damaged");
  const forbidden=prepareWorldMutation(state,adapter,step([row("create","local_hidden_room",{to:"board",kind:"place",label:"地下室"})]));
  assert.ok(forbidden.error);
  assert.ok(prepareWorldMutation(state,adapter,step([row("delete","board")])).error);
  const removed=prepareWorldMutation(state,adapter,step([row("delete","local_marker")],[],undefined,"local_marker"));
  removed.apply(state.questRun,state,true);
  assert.equal(worldEntityView(state,adapter).local_marker,undefined);
});
test("unknown objects, code strings and effects on the wrong branch cannot be settled",()=>{
  const {state,adapter}=sandbox(),before=structuredClone(state);
  const task={actions:[],operations:[{actionType:"world_apply"}],worldEntities:worldEntityView(state,adapter)};
  let raw=validateRuling(plan([row("move","self",{to:"secret_room"})]),"做事");
  assert.equal(rulingContextError(raw,task),"world-reference");
  assert.equal(validateRuling(plan([row("patch","self",{script:"return true"})]),"做事"),null);
  assert.ok(prepareWorldMutation(state,adapter,step([row("transfer","apples",{to:"player",amount:2}),
    row("transfer","apples",{to:"player",amount:2})],[],{attribute:"敏",dc:12})).error);
  assert.ok(prepareWorldMutation(state,adapter,step([row("transfer","apples",{to:"player",amount:2})],
    [row("transfer","apples",{to:"player",amount:1})],{attribute:"敏",dc:12})).error);
  assert.deepEqual(state,before);
});
