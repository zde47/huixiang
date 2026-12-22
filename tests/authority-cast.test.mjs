import test from 'node:test';
import assert from 'node:assert/strict';
import { CUSTOM_VERSION } from '../src/teller/rulingProtocol.js';
import { authorityEffectFits, createCustomAuthority, customCastActivation, payCustomAuthority } from '../src/engine/customAuthority.js';

const stage={level:2,uses:2,cooldown:3,effects:[{type:'lift',power:3,attr:'none',scope:'standard'}],
  costs:[{type:'hp',amount:2},{type:'numb',amount:1}]};
const make=()=>({level:2,hp:10,gold:5,turnsUsed:2,armedSkill:0,questRun:{timeUsed:1,freedom:{}},
  skills:[createCustomAuthority({protocol:CUSTOM_VERSION,kind:'proposal',name:'微重',core:'浮托',verdict:'有限浮托',stages:[stage]},'custom-roll-test')]});

test('one approved skill, two supported settings: actual target and weight determine applicability',()=>{
  const effect=stage.effects[0];
  assert.equal(authorityEffectFits(effect,{effects:['lift'],load:2}),true); // port supply crate
  assert.equal(authorityEffectFits(effect,{effects:['lift'],load:3}),true); // fallen stage prop
  assert.equal(authorityEffectFits(effect,{effects:['lift'],load:4}),false);
  assert.equal(authorityEffectFits(effect,{effects:['lift'],load:1,reachable:false}),false);
  assert.equal(authorityEffectFits(effect,{effects:['restore']}),false);
});
test('a known capability cannot apply to unapproved scope, distance, or check attribute',()=>{
  assert.equal(authorityEffectFits({type:'blink',power:3,scope:'standard'},{effects:['blink'],distance:4}),false);
  assert.equal(authorityEffectFits({type:'influence',power:2,scope:'commerce'},{effects:['influence'],scopes:['human']}),false);
  assert.equal(authorityEffectFits({type:'influence',power:2,scope:'commerce'},{effects:['influence'],scopes:['human','commerce']}),true);
  assert.equal(authorityEffectFits({type:'check',power:2,scope:'standard',attr:'力'},{effects:['check'],attr:'敏'}),false);
});
test('cast setup is read-only; settlement spends resources once and subsequent attempts respect cooldown',()=>{
  const s=make(), before=structuredClone(s);
  assert.ok(customCastActivation(s,'skill_0','restore',10).error);
  assert.ok(customCastActivation(s,'skill_00','lift',10).error);
  assert.ok(customCastActivation(s,'skill_1','lift',10).error);
  const a=customCastActivation(s,'skill_0','lift',10);
  assert.deepEqual(s,before);
  assert.equal(a.effect.type,'lift');
  payCustomAuthority(s,a);
  assert.equal(s.hp,8); assert.equal(s.skills[0].uses,1); assert.equal(s.skills[0].cdUntil,5);
  assert.equal(s.questRun.freedom.numb,3); assert.equal(s.armedSkill,null);
  assert.ok(customCastActivation(s,'skill_0','lift',10).error);
  s.turnsUsed=5;s.hp=2;
  assert.ok(customCastActivation(s,'skill_0','lift',10).error);
});
