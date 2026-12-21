import test from 'node:test';
import assert from 'node:assert/strict';
import { CUSTOM_VERSION } from '../src/teller/rulingProtocol.js';
import { CUSTOM_WORLD_BINDINGS, authorityEffectFits, customStageText, validateCustomSkill } from '../src/engine/customAuthority.js';
import { authorityDesignIssue, screenedAuthorityIntent } from '../src/engine/authorityIntent.js';
import { evaluateUniversalAuthority } from '../src/engine/authorityUniversal.js';
import { handleCustomAuthority, verifiedAuthority } from '../src/engine/authorityBalance.js';

const effect=(type,power,scope="standard",attr="none")=>({type,power,scope,attr});
const skill=(e,{level=5,uses=1,cooldown=3,costs=[]}={})=>({protocol:CUSTOM_VERSION,kind:"proposal",
  name:"試驗式",core:"保持願望核心",verdict:"受核定規則限制。",stages:[{level,uses,cooldown,effects:[e],costs}]});
const approve=(level,eventId)=>({protocol:CUSTOM_VERSION,decision:"pass",verdict:"已查核合理的對象和代價。",
  findings:[{level,eventId,reference:"engine-budget",issue:"有可驗證的實際效果。"}]});
const row=(e,id)=>e.stages[0].events.find(x=>x.event===id);

test("新世界能力由操作、對象、欄位與量值界定，不能突破可信事實",()=>{
  const float=effect("world",2,"self_elevation");
  const facts={effects:["world"],reachable:true,op:"patch",targetKind:"self",field:"elevation",
    distance:2,safeLanding:true,pathClear:true};
  assert.equal(authorityEffectFits(float,facts),true);
  for(const patch of [{distance:3},{distance:undefined},{field:"gold"},{op:"create"},{reachable:false},
    {targetKind:"obstacle"},{safeLanding:false},{pathClear:false}])
    assert.equal(authorityEffectFits(float,{...facts,...patch}),false,JSON.stringify(patch));
  const breach=effect("world",4,"obstacle_breach");
  const wall={effects:["world"],reachable:true,op:"patch",targetKind:"obstacle",field:"breached",
    load:4,breakable:true,existingDestination:true};
  assert.equal(authorityEffectFits(breach,wall),true);
  for(const patch of [{load:5},{load:undefined},{breakable:false},{existingDestination:false}])
    assert.equal(authorityEffectFits(breach,{...wall,...patch}),false,JSON.stringify(patch));
  assert.equal(validateCustomSkill(skill(effect("world",1,"standard")),5).error,"bounds");
  assert.equal(validateCustomSkill(skill(effect("world",4,"self_elevation"),{level:2}),2).error,"bounds");
  assert.match(customStageText(skill(float).stages[0]),/自身.*2 公尺/);
});

test("既存權柄仍能依舊資料解碼；漂浮本人不能偷換成浮托物件",()=>{
  const saved=skill(effect("lift",2,"cargo"));
  assert.deepEqual(validateCustomSkill(JSON.parse(JSON.stringify(saved)),5),saved);
  const wish=screenedAuthorityIntent("我想讓自己離地懸浮",null);
  assert.equal(wish.wants[0].effect,"world");
  assert.equal(wish.wants[0].target,"self_elevation");
  assert.ok(authorityDesignIssue(saved,wish));
  assert.equal(authorityDesignIssue(skill(effect("world",2,"self_elevation")),wish),null);
});

test("開放文本由模型辨識語意，場景無關的綁定可核定而不變成舊技能",async()=>{
  const wish="借一縷微風，讓腳底與石地隔開";
  const calls=[];
  const out=await handleCustomAuthority({name:"風乘",wish,terms:"",level:5,owned:[]},async(kind,job)=>{
    calls.push(kind);
    const input=JSON.parse(job.user);
    if(kind==="authority-intent"){
      assert.equal(input.worldBindings.self_elevation.field,"elevation");
      return {kind:"intent",wants:[{effect:"world",target:"self_elevation",quote:"讓腳底與石地隔開"}]};
    }
    if(kind==="authority-generate"){
      assert.equal(input.intent.wants[0].target,"self_elevation");
      assert.equal(input.worldBindings.obstacle_breach.targetKind,"obstacle");
      return skill(effect("world",2,"self_elevation"));
    }
    assert.ok(input.evidence.stages[0].eligiblePassEvents.includes("E28"));
    return approve(5,"E28");
  });
  assert.deepEqual(calls,["authority-intent","authority-generate","authority-review"]);
  assert.ok(out.ok,JSON.stringify(out));
  assert.equal(out.result.design.stages[0].effects[0].scope,"self_elevation");
  assert.ok(verifiedAuthority(out.result,5,wish));
  assert.equal(verifiedAuthority({...out.result,design:skill(effect("world",2,"obstacle_breach"))},5,wish),false);
});

test("世界改變比較的是實際通路；高差不足與未有場景參考不會啟動",()=>{
  assert.equal(CUSTOM_WORLD_BINDINGS.obstacle_breach.field,"breached");
  const float=evaluateUniversalAuthority(skill(effect("world",2,"self_elevation")));
  assert.deepEqual(float.issues,[]);
  assert.equal(row(float,"E28").candidate.bypass,20);
  assert.equal(row(float,"E29").candidate.uses,0);
  assert.equal(row(float,"E33").candidate.uses,0);
  const breach=evaluateUniversalAuthority(skill(effect("world",4,"obstacle_breach")));
  assert.deepEqual(breach.issues,[]);
  assert.equal(row(breach,"E30").candidate.bypass,20);
  assert.equal(row(breach,"E31").candidate.bypass,20);
  assert.equal(row(breach,"E32").candidate.uses,0);
  assert.equal(row(breach,"E34").candidate.uses,0);
});

test("Lv5 低效昂貴草案不得交獨立評審核准；改善效益與代價後才可核定",async()=>{
  const cheapButWeak=skill(effect("influence",2,"commerce"),{uses:1,cooldown:4,
    costs:[{type:"hp",amount:8},{type:"gold",amount:6}]});
  const stronger=skill(effect("influence",4,"commerce"),{uses:2,cooldown:3,
    costs:[{type:"gold",amount:1}]});
  const rejected=evaluateUniversalAuthority(cheapButWeak);
  assert.ok(rejected.issues.includes("strictly-dominated"));
  assert.equal(rejected.stages[0].valueFloor.advantage,false);
  assert.deepEqual(rejected.stages[0].schedule.activationTurns,[]);
  assert.deepEqual(evaluateUniversalAuthority(stronger).issues,[]);
  const calls=[];
  const wish="幫我更擅長議價和交涉";
  const out=await handleCustomAuthority({name:"霧語交易",wish,terms:"",level:5,owned:[]},async(kind,job)=>{
    calls.push(kind);
    assert.notEqual(kind,"authority-intent");
    if(kind==="authority-review") return approve(5,"E21");
    const req=JSON.parse(job.user);
    if(calls.length===1) return cheapButWeak;
    assert.equal(req.feedback,"strictly-dominated");
    assert.equal(req.repair.coreEffect,"influence");
    return stronger;
  });
  assert.deepEqual(calls,["authority-generate","authority-generate","authority-review"]);
  assert.ok(out.ok,JSON.stringify(out));
  assert.equal(out.result.design.stages[0].effects[0].power,4);
});
