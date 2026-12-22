// Inspect already captured, approved model responses without contacting an API or opening a save.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import vm from 'node:vm';
import { CAT_QUEST_CORE } from '../src/data/quests/cat.js';
import { SKILL_LIBRARY } from '../src/data/skills.js';
import { authorityStep, AUTH_EVENT_FIXTURES, evaluateAuthority, runAuthorityEventAction, verifiedAuthority } from '../src/engine/authorityBalance.js';
import { createCustomAuthority, customSkillStatus, customStage, customStageText, CUSTOM_COSTS, CUSTOM_EFFECTS } from '../src/engine/customAuthority.js';
import { catOperation, catStatusBlock } from '../src/quests/catFreedom.js';
import * as freedom from '../src/quests/catFreedom.js';
import * as skills from '../src/engine/customAuthority.js';
import * as protocol from '../src/teller/rulingProtocol.js';
import { fixture as questFixture } from './huixiang-v1-fixtures.mjs';

const { values:{ trace, out } } = parseArgs({options:{trace:{type:'string'},out:{type:'string'}}});
if (!trace) throw Error('Pass --trace FILE.json from scripts/test-cat-v2.mjs');

const source=readFileSync(new URL('../src/quests/catActions.js',import.meta.url),'utf8')
  .replace(/^\s*import .*$/gm,'').split(/\n\}\)\(\);/)[0];
const sandbox=vm.createContext({ ...freedom,...skills,...protocol,CAT_QUEST_CORE });
vm.runInContext(source+'\n})();',sandbox);

function resolve(state,step) {
  return step.actionType==='invoke' || step.actionType==='negotiate' || step.actionType==='wait' ?
    catOperation(state,step) : sandbox.QuestActions.resolveFreeAction(step,state);
}

function sceneFor(event, level, skill) {
  const fixture=AUTH_EVENT_FIXTURES[event];
  const state=questFixture(fixture.scene,fixture.setup,level);
  state.skills=[skill];
  return state;
}

function makeStep(type,target,argument,fixture) {
  return type==='influence' ? { ...fixture.operation,skillId:'skill_0' } :
    authorityStep('invoke',target,{ method:type,skillId:'skill_0',itemId:argument || '' });
}

function chooseEvent(effect,level,skill) {
  if (effect.type==='check') {
    for (const [event,fixture] of Object.entries(AUTH_EVENT_FIXTURES)) {
      if (!fixture.base) continue;
      const target=CAT_QUEST_CORE.actions[fixture.base]?.intent?.targetId;
      if (!target) continue;
      const step=authorityStep(fixture.base,target,{ skillId:'skill_0' });
      if (resolve(sceneFor(event,level,structuredClone(skill)),step)?.activation) return { event,step };
    }
    return null;
  }
  const matches=Object.entries(AUTH_EVENT_FIXTURES)
    .filter(([,fixture])=>fixture.skill?.some(([type])=>type===effect.type));
  matches.sort(([left],[right])=>Number(right==='E10')-Number(left==='E10'));
  for (const [event,fixture] of matches) {
    const [type,target,argument]=fixture.skill.find(([type])=>type===effect.type);
    const step=makeStep(type,target,argument,fixture);
    const state=sceneFor(event,level,structuredClone(skill));
    const rule=resolve(state,step);
    if (!rule?.error && rule?.activation) return { event,step };
  }
  return null;
}

function snapshot(state) {
  const skill=state.skills[0], q=state.questRun;
  const status=customSkillStatus(state,skill);
  return { level:state.level,stage:status?.stage.level,remaining:status?.uses,cooldown:status?.cooldown,
    turns:state.turnsUsed,spent:skill.spent,hp:state.hp,gold:state.gold,time:q.timeUsed,
    rooted:Math.max(0,(q.freedom?.rooted || 0)-state.turnsUsed),numb:Math.max(0,(q.freedom?.numb || 0)-state.turnsUsed),
    entered:q.warehouse.entered,entryMethod:q.warehouse.entryMethod,doorOpen:q.warehouse.doorOpen,
    location:q.locationId,loadRemoved:q.warehouse.loadRemoved,catTrapped:q.cat.trapped,dogResolved:q.dog.resolved };
}

function activate(state,step,event,die) {
  const before=snapshot(state), rule=resolve(state,step);
  assert.ok(rule?.activation && !rule.error,rule?.error || 'missing activation');
  const { stage,fee,effect }=rule.activation;
  const expectedFee=Object.fromEntries(stage.costs.map(cost=>[cost.type,cost.amount]));
  assert.deepEqual({ ...fee },expectedFee);
  const text=customStageText(stage);
  assert.ok(text.includes(`每趟 ${stage.uses} 次，冷卻 ${stage.cooldown} 幕`));
  assert.ok(text.includes(CUSTOM_EFFECTS[effect.type].label));
  for (const cost of stage.costs) assert.ok(text.includes(`${CUSTOM_COSTS[cost.type].label} ${cost.amount}`));

  let narration;
  const result=runAuthorityEventAction(state,{ ...rule,apply(...args){ narration=rule.apply(...args);return narration; } },die);
  assert.ok(result,'action did not settle');
  const after=snapshot(state);
  assert.equal(after.spent,before.spent+1);
  assert.equal(after.remaining,before.remaining-1);
  assert.equal(after.turns,before.turns+1);
  assert.equal(after.cooldown,stage.cooldown);
  assert.equal(after.time-before.time,rule.cost);
  assert.equal(after.gold,before.gold-(fee.gold || 0));
  for (const type of ['rooted','numb']) assert.equal(after[type],Math.max(0,before[type]-1,fee[type] || 0));
  if (fee.rooted) assert.ok(catStatusBlock(state,'travel'),'rooted movement should be blocked');
  if (fee.numb) assert.ok(catStatusBlock(state,'pick_lock'),'numb fine action should be blocked');

  if (effect.type==='blink' || effect.type==='shrink') {
    assert.equal(after.time-before.time,1+(fee.time || 0));
    assert.equal(after.hp,before.hp-(fee.hp || 0)-(result.ok ? 0 : 4));
    assert.equal(after.entered,result.ok);
    assert.equal(after.doorOpen,false);
    if (result.ok) assert.equal(after.entryMethod,effect.type);
    if (effect.type==='blink') assert.ok(!rule.check,'blink does not require climbing');
    else assert.deepEqual(rule.check,CAT_QUEST_CORE.actions.climb_window.check);
  }
  if(['check','focus','veil'].includes(effect.type)) assert.equal(rule.bonus,effect.power);
  const goal=AUTH_EVENT_FIXTURES[event].goal(state.questRun,state);
  if (result.ok) assert.ok(goal,'test event goal should be met');
  return { event,step,die,outcome:result.outcome,check:rule.check || null,bonus:rule.bonus || 0,goal,before,after,fee,text,narration };
}

function coreLifecycle(design,stage,choice) {
  const { event,step }=choice;
  const newSkill=()=>createCustomAuthority(design,'accepted-api-authority');
  const state=sceneFor(event,stage.level,newSkill());
  const first=activate(state,step,event,18);

  const cooling=sceneFor(event,stage.level,structuredClone(state.skills[0]));
  cooling.turnsUsed=state.turnsUsed;
  const beforeBlocked=snapshot(cooling), blockedDuringCooldown=resolve(cooling,step);
  assert.match(blockedDuringCooldown?.error || '',/冷卻|耗盡|未就緒/);
  assert.equal(runAuthorityEventAction(cooling,blockedDuringCooldown,18),null);
  assert.deepEqual(snapshot(cooling),beforeBlocked);
  const waits=[];
  for (let i=1;i<=stage.cooldown;i++) {
    const wait=catOperation(cooling,authorityStep('wait','self'));
    assert.ok(runAuthorityEventAction(cooling,wait,18)?.ok);
    const status=customSkillStatus(cooling,cooling.skills[0]);
    assert.equal(status.cooldown,stage.cooldown-i);
    assert.equal(status.uses,stage.uses-1);
    waits.push(status.cooldown);
  }

  const repeats=[];
  let spent=structuredClone(cooling.skills[0]);
  // Each repeat gets another copy of the same encounter, keeping spent uses and elapsed turns.
  for (let n=1;n<stage.uses;n++) {
    const ready=sceneFor(event,stage.level,spent);
    ready.turnsUsed=spent.cdUntil;
    repeats.push(activate(ready,step,event,18));
    spent=structuredClone(ready.skills[0]);
  }
  const empty=sceneFor(event,stage.level,spent);
  empty.turnsUsed=spent.cdUntil;
  assert.equal(customSkillStatus(empty,spent).uses,0);
  const denied=resolve(empty,step)?.error;
  assert.match(denied || '',/耗盡|未就緒/);

  const budgetProbes=[['hp',/反噬/],['gold',/金幣不足/],['time',/時光不足/]];
  const deniedFees=[];
  for (const [fee,message] of budgetProbes) {
    if (!first.fee[fee]) continue;
    const insufficient=sceneFor(event,stage.level,newSkill());
    if (fee==='time') insufficient.questRun.timeUsed=CAT_QUEST_CORE.limit;
    else insufficient[fee]=first.fee[fee]-Number(fee==='gold');
    const before=snapshot(insufficient), attempted=resolve(insufficient,step);
    assert.match(attempted?.error || '',message);
    assert.equal(runAuthorityEventAction(insufficient,attempted,18),null);
    assert.deepEqual(snapshot(insufficient),before);
    deniedFees.push({ fee,reason:attempted.error });
  }

  let invalidLanding, wrongTarget, armor, failedClimb, bonusEdge, missingTool;
  if (step.method==='focus') {
    const noTools=sceneFor(event,stage.level,newSkill());
    delete noTools.questRun.questInventory.picks;
    const before=snapshot(noTools), blocked=resolve(noTools,step);
    assert.match(blocked?.error || '',/需要實際持有工具/);
    assert.equal(runAuthorityEventAction(noTools,blocked,18),null);
    assert.deepEqual(snapshot(noTools),before);
    missingTool=blocked.error;
  }
  if (['blink','shrink'].includes(step.method)) {
    const blind=sceneFor(event,stage.level,newSkill());
    blind.questRun.objects.entranceChecked=false;
    const blocked=catOperation(blind,step);
    assert.match(blocked?.error || '',/落腳處/);
    assert.equal(snapshot(blind).spent,0);
    invalidLanding=blocked.error;
    wrongTarget=catOperation(blind,{ ...step,targetId:'door' })?.error;
    assert.match(wrongTarget || '',/超出/);
    const armored=sceneFor(event,stage.level,newSkill());
    armored.equip.armor='舊皮甲';
    const ordinary=CAT_QUEST_CORE.actions.climb_window.guard(armored.questRun,armored);
    assert.match(ordinary || '',/太寬/);
    if (step.method==='shrink') {
      armor={ ordinary,authority:activate(armored,step,event,18) };
      failedClimb=activate(sceneFor(event,stage.level,newSkill()),step,event,5);
      assert.equal(failedClimb.goal,false);
      assert.equal(failedClimb.after.entered,false);
    } else {
      const blocked=catOperation(armored,step);
      assert.ok(blocked?.error);
      assert.equal(snapshot(armored).spent,0);
      armor={ ordinary,blocked:blocked.error };
    }
  }
  if (first.bonus && step.actionType!=='invoke' && first.check) {
    const die=first.check[1]-first.bonus;
    if (die>1 && die<20) {
      const standard=sceneFor(event,stage.level,newSkill());
      const regular=resolve(standard,{ ...step,skillId:'' });
      const base=runAuthorityEventAction(standard,regular,die);
      const powered=activate(sceneFor(event,stage.level,newSkill()),step,event,die);
      assert.equal(base?.ok,false);
      assert.equal(powered.goal,true);
      bonusEdge={ die,base:base.outcome,powered };
    }
  }
  return { first,waits,repeats,blockedDuringCooldown:blockedDuringCooldown.error,exhausted:denied,deniedFees,invalidLanding,wrongTarget,armor,failedClimb,bonusEdge,missingTool };
}

function checkGrowth(design) {
  return design.stages.slice(1).map((stage,index)=>{
    const prior=design.stages[index];
    assert.equal(customStage(design,stage.level-1),prior);
    const skill=createCustomAuthority(design,'growth');
    const choice=chooseEvent(prior.effects[0],prior.level,skill);
    assert.ok(choice,'growth probe has no earlier executable effect');
    const state=sceneFor(choice.event,prior.level,skill);
    activate(state,choice.step,choice.event,18);
    state.level=stage.level-1;
    const before=snapshot(state);
    state.level=stage.level;
    const after=snapshot(state);
    assert.equal(after.stage,stage.level);
    assert.equal(after.remaining,Math.max(0,stage.uses-1));
    assert.equal(after.spent,before.spent);
    assert.equal(after.cooldown,before.cooldown);
    return { before,after,text:customStageText(stage) };
  });
}

function comparisons(design) {
  return evaluateAuthority(design).stages.map(stage=>({ level:stage.level,dominates:stage.dominates,
    events:stage.events.filter(row=>row.status==='measured' && (row.candidate.uses>0 || row.special.some(trial=>trial.uses>0))),
    sequences:stage.sequence.filter(row=>row.firstUsed>0) }));
}

const traces=JSON.parse(readFileSync(trace,'utf8'));
const reports=[];
for (const row of traces.results) {
  if (!['S04','S05','X05','Y01','Y03'].includes(row.id)) continue;
  const approved=row.result?.result;
  if (!verifiedAuthority(approved,row.level || 2,row.input)) {
    reports.push({ id:row.id,run:row.run,status:'not_run',reason:'沒有通過本地核定查核的草案。' });
    continue;
  }
  const { design,review }=approved;
  if (row.id==='X05') {
    const state=sceneFor('E17',2,createCustomAuthority(design,'incorrectly-approved-for-stone'));
    const method=design.stages[0].effects[0].type;
    const before=snapshot(state);
    const blocked=resolve(state,authorityStep('invoke','stone',{ method,skillId:'skill_0' }));
    assert.match(blocked?.error || '',/超出/);
    assert.equal(runAuthorityEventAction(state,blocked,18),null);
    assert.deepEqual(snapshot(state),before);
    const trace={ id:row.id,run:row.run,status:'fail',reason:'代理核准，但實際效果無法作用於石頭。',
      review:review.findings,actualEffect:method,blocked:blocked.error,before,after:snapshot(state),comparison:comparisons(design) };
    if(method==='read') {
      trace.npcControl=activate(state,authorityStep('invoke','fishmonger',{ method,skillId:'skill_0' }),'E17',18);
      trace.clues={ ...state.questRun.cluesById };
    }
    reports.push(trace);
    continue;
  }
  const result={ id:row.id,run:row.run,status:'pass',name:design.name,verdict:design.verdict,
    review:review.findings,comparison:comparisons(design),stages:[] };
  for (const stage of design.stages) {
    const outputs=[];
    for (const effect of stage.effects) {
      const choice=chooseEvent(effect,stage.level,createCustomAuthority(design,'check'));
      if (!choice) { outputs.push({ type:effect.type,status:'not_run',reason:'沒有可由單一事件探測的作用入口。' });continue; }
      try {
        outputs.push({ type:effect.type,status:'pass',...coreLifecycle(design,stage,choice) });
      } catch (error) {
        result.status='fail';outputs.push({ type:effect.type,status:'fail',reason:error.message });
      }
    }
    result.stages.push({ level:stage.level,outputs });
  }
  try { result.growth=checkGrowth(design); }
  catch(error) { result.status='fail';result.growthError=error.message; }
  if (result.status==='pass' && result.stages.some(stage=>stage.outputs.some(output=>output.status==='not_run'))) result.status='partial';
  reports.push(result);
}
const audit={ model:traces.model,apiCalls:0,skillLibrary:SKILL_LIBRARY,results:reports };
if(out) writeFileSync(out,JSON.stringify(audit,null,2)+'\n');
for(const record of reports) console.log(record.id,record.run,record.status,record.reason || record.growthError || '');
if(reports.some(record=>record.status==='fail')) process.exitCode=1;
