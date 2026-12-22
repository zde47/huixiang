import test from 'node:test';
import assert from 'node:assert/strict';
import { CUSTOM_VERSION } from '../src/teller/rulingProtocol.js';
import { authorityEffectFits, validateCustomSkill } from '../src/engine/customAuthority.js';
import { authorityWishStatus, authorityDesignIssue, screenedAuthorityIntent } from '../src/engine/authorityIntent.js';
import { handleCustomAuthority, verifiedAuthority } from '../src/engine/authorityBalance.js';
import { evaluateUniversalAuthority, AUTH_UNIVERSAL_VERSION } from '../src/engine/authorityUniversal.js';

const effect=(type,power,scope="standard",attr="none")=>({type,power,scope,attr});
const draft=(primary,costs=[],changes={})=>({protocol:CUSTOM_VERSION,kind:"proposal",name:"試驗權柄",
  core:"有限權能",verdict:"既有規則可核定。",stages:[{level:2,uses:1,cooldown:3,effects:[primary],costs,...changes}]});
const row=(result,id)=>result.stages[0].events.find(e=>e.event===id);

test("跨情境：浮托器物有實際重量門檻，卻不被個別副本的箱子決定核定",()=>{
  const short=draft(effect("lift",1),[{type:"hp",amount:2}]);
  assert.equal(validateCustomSkill(short,2).error,undefined);
  const measured=evaluateUniversalAuthority(short);
  assert.deepEqual(measured.issues,[]);
  assert.equal(row(measured,"E11").candidate.uses,20);
  assert.equal(row(measured,"E11").candidate.success,20);
  assert.equal(row(measured,"E11").candidate.hp,-40);
  assert.equal(row(measured,"E26").candidate.uses,0);
  assert.equal(row(measured,"E13").candidate.uses,20);
  assert.equal(row(measured,"E11").library[0].id,"engine-budget");
});

test("跨情境：任何動物的核定範圍能在馬、貓科和犬科測試；犬科權柄不能作用於馬或貓科",()=>{
  const any=evaluateUniversalAuthority(draft(effect("animal",2)));
  const dog=evaluateUniversalAuthority(draft(effect("animal",2,"canine")));
  for(const id of ["E19","E23","E25"]) assert.equal(row(any,id).candidate.uses,20);
  for(const id of ["E19","E23"]) assert.equal(row(dog,id).candidate.uses,0);
  assert.equal(row(dog,"E25").candidate.uses,20);
  assert.equal(row(any,"E27").candidate.uses,0);
});

test("跨情境：人際能力不限於商販，人不可憑空出現，短距閃現不得穿封閉不可見區",()=>{
  const influence=evaluateUniversalAuthority(draft(effect("influence",2,"human")));
  assert.equal(row(influence,"E21").candidate.uses,20);
  assert.equal(row(influence,"E22").candidate.uses,20);
  assert.equal(row(influence,"E27").candidate.uses,0);
  const blink=evaluateUniversalAuthority(draft(effect("blink",2)));
  assert.equal(row(blink,"E10").candidate.uses,20);
  assert.equal(row(blink,"E14").candidate.uses,0);
  assert.equal(row(blink,"E16").candidate.uses,0);
  assert.equal(authorityEffectFits(effect("blink",2),{effects:["blink"],distance:Infinity}),false);
});

test("確認可支付、有上限、有冷卻；不以權柄加值貫穿不相符的檢定",()=>{
  const heal=evaluateUniversalAuthority(draft(effect("restore",5),[{type:"gold",amount:2}],{uses:3}));
  assert.equal(row(heal,"E07").candidate.uses,0);
  assert.equal(row(heal,"E08").candidate.uses,20);
  assert.equal(row(heal,"E08").candidate.gold,-40);
  assert.deepEqual(heal.stages[0].schedule.activationTurns,[0,3]);
  assert.equal(heal.stages[0].schedule.remainingUses,1);
  assert.ok(heal.stages[0].schedule.blocks.resource>0);
  assert.equal(validateCustomSkill(draft(effect("restore",2),[{type:"hp",amount:1}]),2).error,"resource-loop");
  assert.equal(validateCustomSkill(draft(effect("check",3,"standard","all")),2).error,"bounds");
});

test("保留指定的對象、能力及成長，不能用相似效果偽裝核准",()=>{
  const dog=screenedAuthorityIntent("安撫野狗",null);
  assert.equal(dog.wants[0].target,"dog");
  assert.equal(authorityWishStatus(dog).blocked,false);
  assert.ok(authorityDesignIssue(draft(effect("animal",2,"standard")),dog));
  assert.equal(authorityDesignIssue(draft(effect("animal",2,"canine")),dog),null);
  const social=screenedAuthorityIntent("說服守衛讓我通過",null);
  assert.equal(social.wants[0].target,"npc");
  assert.equal(authorityWishStatus(social).blocked,false);
  assert.equal(authorityWishStatus(screenedAuthorityIntent("請石碑重述聽見的話",null)).blocked,true);
  const growth=draft(effect("blink",2));
  growth.stages.push({...growth.stages[0],level:4,effects:[effect("check",2,"standard","敏")]});
  assert.ok(authorityDesignIssue(growth,screenedAuthorityIntent("瞬間移動",null)));
});

test("短願望通過通用數據核定；伺服與客戶端同一核定契約；不調成找貓距離",async()=>{
  const wish="瞬間移動", proposal=draft(effect("blink",2));
  const calls=[];
  const approved=await handleCustomAuthority({name:"短距閃現",wish,terms:"",level:2,owned:[]},async(kind,job)=>{
    calls.push(kind);
    const data=JSON.parse(job.user);
    assert.doesNotMatch(job.user,/煤球|魚販|找貓|破窗/);
    if(kind==="authority-generate"){
      assert.ok(data.balanceAxes.costs);
      assert.equal(Object.hasOwn(data,"executionThresholds"),false);
      return proposal;
    }
    assert.deepEqual(data.evidence.comparators.slice(0,1),["engine-budget"]);
    assert.ok(data.evidence.stages[0].eligiblePassEvents.includes("E10"));
    return {protocol:CUSTOM_VERSION,decision:"pass",verdict:"有可重現的落腳限制。",
      findings:[{level:2,eventId:"E10",reference:"engine-budget",issue:"核對落腳、距離和使用次數。"}]};
  });
  assert.deepEqual(calls,["authority-generate","authority-review"]);
  assert.ok(approved.ok,JSON.stringify(approved));
  assert.equal(approved.result.balanceVersion,AUTH_UNIVERSAL_VERSION);
  assert.equal(approved.result.design.stages[0].effects[0].power,2);
  assert.ok(verifiedAuthority(approved.result,2,wish));
  assert.equal(verifiedAuthority({...approved.result,balanceVersion:"cat-events-v2"},2,wish),false);
  assert.equal(verifiedAuthority(approved.result,2,"穿過實牆"),false);
});
