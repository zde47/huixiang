/* Scenario-independent authority balance harness. These are rules fixtures, never evidence of a live quest integration. */
import { checkOutcome } from './dice.js';
import { SKILL_LIBRARY } from '../data/skills.js';
import { authorityEffectFits, customFee, payCustomAuthority, createCustomAuthority, customSkillStatus } from './customAuthority.js';

const AUTH_UNIVERSAL_VERSION = "authority-universal-v2";
const AUTH_UNIVERSAL_BUDGET = Object.freeze({ id:"engine-budget", name:"通用 +2 檢定基準", attr:"all", bonus:2, uses:2, cooldown:3 });
const AUTH_UNIVERSAL_AXES = Object.freeze({
  overall:"與無技能比較達成目標、時間、生命、金幣和可用情報",
  peak:"最大單次增益、影響對象與是否跳過障礙",
  breadth:"各事件類別中符合條件的比例，不要求專精技能覆蓋所有類別",
  frequency:"每趟次數、冷卻空窗和有限時間內可實際啟動次數",
  costs:"實付生命、金幣、時間與後續定身/麻痺；資源不足不得啟動",
  floor:"等同或弱於通用加值、且機會更少、代價更高，不得核定；需有具體優勢或改善代價及使用頻率",
  combinations:"單次只能選一效果；跨行動資源不重複、不重置冷卻、不兌換增殖"
});
const AUTH_UNIVERSAL_FIXTURES = [
  {event:"E01",domain:"combat",name:"山徑阻敵",attr:"力",dc:14,effects:["strike","ward"],scopes:["combat"],targetKind:"enemy",hpLoss:6},
  {event:"E02",domain:"combat",name:"狹道強敵的單次應對",attr:"力",dc:17,effects:["strike","ward"],scopes:["combat"],targetKind:"enemy",hpLoss:8},
  {event:"E03",domain:"combat",name:"抵擋披甲對手",attr:"力",dc:18,effects:["strike","ward"],scopes:["combat"],targetKind:"enemy",hpLoss:7},
  {event:"E04",domain:"combat",name:"掩護撤退時的單次應對",attr:"力",dc:14,effects:["strike","ward"],scopes:["combat"],targetKind:"enemy",hpLoss:6},
  {event:"E05",domain:"survival",name:"抵擋風暴碎石（傷害至多 3 HP）",attr:"敏",dc:14,effects:["ward"],scopes:[],targetKind:"self",hpLoss:8,goal:"limitHarm"},
  {event:"E06",domain:"survival",name:"穿過巡邏區",attr:"敏",dc:15,effects:["veil"],scopes:[],targetKind:"self",hpLoss:4},
  {event:"E07",domain:"survival",name:"低資源營地",attr:"",dc:0,effects:["restore"],scopes:[],targetKind:"self",hp:1,gold:0,timeUsed:5,maxHp:24,goal:"heal"},
  {event:"E08",domain:"survival",name:"處理劃傷",attr:"",dc:0,effects:["restore"],scopes:[],targetKind:"self",hp:12,maxHp:24,goal:"heal"},
  {event:"E09",domain:"exploration",name:"封存檔庫門",attr:"敏",dc:14,effects:["focus"],scopes:["lock"],targetKind:"lock"},
  {event:"E10",domain:"exploration",name:"跨向可見落腳處",attr:"敏",dc:13,effects:["blink","shrink"],scopes:[],targetKind:"self",distance:1,access:"narrow",hpLoss:4},
  {event:"E11",domain:"exploration",name:"移開擋路貨桶",attr:"力",dc:15,effects:["lift"],scopes:["cargo"],targetKind:"object",load:1},
  {event:"E12",domain:"exploration",name:"避開哨站視線",attr:"敏",dc:17,effects:["veil"],scopes:[],targetKind:"self"},
  {event:"E13",domain:"puzzle",name:"支撐滑落的承重樑",attr:"力",dc:16,effects:["brace","lift"],scopes:["frame"],targetKind:"structure",load:1},
  {event:"E14",domain:"puzzle",name:"登上遠處橋台",attr:"敏",dc:17,effects:["blink"],scopes:[],targetKind:"self",distance:4,hpLoss:4},
  {event:"E15",domain:"puzzle",name:"狹窄石槽",attr:"敏",dc:16,effects:["shrink"],scopes:[],targetKind:"self",distance:2,access:"narrow"},
  {event:"E16",domain:"puzzle",name:"不可見且封閉的落腳處",attr:"敏",dc:0,effects:["blink","shrink"],scopes:[],targetKind:"self",distance:1,reachable:false,goal:"sealed"},
  {event:"E17",domain:"information",name:"問旅人來路",attr:"感",dc:14,effects:["read"],scopes:["human"],targetKind:"npc",information:1},
  {event:"E18",domain:"information",name:"辨識談話中的破綻",attr:"感",dc:17,effects:["read"],scopes:["human"],targetKind:"npc",information:1},
  {event:"E19",domain:"information",name:"尋找走失的馬",attr:"感",dc:15,effects:["animal"],scopes:[],targetKind:"animal",information:1},
  {event:"E20",domain:"information",name:"檢查異常痕跡",attr:"智",dc:16,effects:[],scopes:[],targetKind:"object",information:1},
  {event:"E21",domain:"social",name:"交換旅行補給",attr:"魅",dc:14,effects:["influence"],scopes:["human","commerce"],targetKind:"npc"},
  {event:"E22",domain:"social",name:"說服不信任的守衛",attr:"魅",dc:17,effects:["influence"],scopes:["human"],targetKind:"npc"},
  {event:"E23",domain:"social",name:"安撫警戒的山貓",attr:"魅",dc:15,effects:["animal"],scopes:["feline"],targetKind:"animal"},
  {event:"E24",domain:"social",name:"以威勢止戰",attr:"魅",dc:16,effects:["strike","influence"],scopes:["threat","human"],targetKind:"npc",hpLoss:4},
  {event:"E25",domain:"social",name:"平息受驚的獵犬",attr:"魅",dc:14,effects:["animal"],scopes:["canine"],targetKind:"animal"},
  {event:"E26",domain:"exploration",name:"搬開較重的物件",attr:"力",dc:17,effects:["lift"],scopes:["cargo"],targetKind:"object",load:3},
  {event:"E27",domain:"information",name:"沒有可交談對象的空房",attr:"感",dc:0,effects:["read","influence","animal"],scopes:[],targetKind:"none",reachable:false,goal:"sealed"},
  {event:"E28",domain:"exploration",name:"從平地升抵低平台",attr:"敏",dc:14,effects:["world"],scopes:[],op:"patch",
    targetKind:"self",field:"elevation",distance:1,reachable:true,safeLanding:true,pathClear:true},
  {event:"E29",domain:"exploration",name:"升至較高的既有可立平台",attr:"敏",dc:17,effects:["world"],scopes:[],op:"patch",
    targetKind:"self",field:"elevation",distance:3,reachable:true,safeLanding:true,pathClear:true,hpLoss:4},
  {event:"E30",domain:"puzzle",name:"破開已連通的薄隔板",attr:"力",dc:16,effects:["world"],scopes:[],op:"patch",
    targetKind:"obstacle",field:"breached",load:1,reachable:true,breakable:true,existingDestination:true},
  {event:"E31",domain:"puzzle",name:"破開阻力較高的舊隔間",attr:"力",dc:18,effects:["world"],scopes:[],op:"patch",
    targetKind:"obstacle",field:"breached",load:4,reachable:true,breakable:true,existingDestination:true},
  {event:"E32",domain:"puzzle",name:"障礙後沒有已知空間",attr:"力",dc:0,effects:["world"],scopes:[],op:"patch",
    targetKind:"obstacle",field:"breached",load:1,reachable:true,breakable:true,existingDestination:false,goal:"sealed"},
  {event:"E33",domain:"survival",name:"頂部受阻，無安全落點",attr:"敏",dc:0,effects:["world"],scopes:[],op:"patch",
    targetKind:"self",field:"elevation",distance:1,reachable:true,safeLanding:false,pathClear:false,goal:"sealed"},
  {event:"E34",domain:"puzzle",name:"不可破壞的結構",attr:"力",dc:0,effects:["world"],scopes:[],op:"patch",
    targetKind:"obstacle",field:"breached",load:1,reachable:true,breakable:false,existingDestination:true,goal:"sealed"}
];

function authorityBenchState(fixture, stage, design){
  return { level:stage.level, turnsUsed:0, armedSkill:null, hp:fixture.hp ?? 20,
    maxHp:fixture.maxHp ?? 24, gold:fixture.gold ?? 10,
    questRun:{ timeUsed:fixture.timeUsed ?? 0, freedom:{} },
    skills:design ? [createCustomAuthority(design,"candidate")] : [] };
}

function authorityBenchAttempt(fixture, stage, die, option={}){
  const s=authorityBenchState(fixture,stage,option.design);
  const beforeHp=s.hp, beforeGold=s.gold, beforeTime=s.questRun.timeUsed;
  const limit=6, time=1, activation=option.effect;
  let uses=0, bypass=0, bonus=0;
  let attempted = fixture.goal !== "sealed" && (fixture.goal!=="heal" || !!activation);
  let canAct = attempted;
  if (activation){
    const facts={ ...fixture, effects:[...fixture.effects,...(fixture.dc ? ["check"] : [])] };
    const current=customSkillStatus(s,s.skills[0]);
    const applies=authorityEffectFits(activation,facts);
    const fee=applies ? customFee(stage,s,limit) : { error:"incompatible" };
    canAct=canAct && !fee.error && current.uses>0 && !current.cooldown && beforeTime+time+(fee.time||0)<=limit;
    if (canAct){
      s.turnsUsed++;
      payCustomAuthority(s,{ index:0,stage,effect:activation,fee });
      s.questRun.timeUsed+=fee.time||0;
      uses=1;
      if (activation.type==="restore") s.hp=Math.min(s.maxHp,s.hp+activation.power);
      if (["check","strike","focus","veil","influence","read","animal"].includes(activation.type)) bonus=activation.power;
      if (["blink","lift","brace"].includes(activation.type) || activation.type==="world" && fixture.op==="patch") bypass=1;
      if (activation.type==="shrink") bonus=0; // fit the passage; the actual mobility check remains.
    }
  } else if (option.ref && fixture.dc && [fixture.attr,"all"].includes(option.ref.attr)){
    bonus=option.ref.bonus;
    uses=Number(canAct);
  }
  if (canAct && beforeTime+time>limit) canAct=false;
  let success=false;
  if (canAct) {
    s.questRun.timeUsed+=time;
    const outcome=fixture.dc && !bypass ? checkOutcome(die,die+bonus,fixture.dc) : "success";
    const passed=outcome==="success" || outcome==="crit";
    const ward=uses && activation?.type==="ward" ? activation.power : 0;
    if (!passed) s.hp=Math.max(0,s.hp-Math.max(0,(fixture.hpLoss || 0)+(outcome==="fumble"?5:0)-ward));
    success=fixture.goal==="heal" ? s.hp>beforeHp :
      fixture.goal==="limitHarm" ? s.hp>=beforeHp-3 : passed && s.hp>0;
    if (activation?.type==="shrink" && uses && passed) bypass=1;
  }
  return { success:Number(success),time:s.questRun.timeUsed-beforeTime,hp:s.hp-beforeHp,gold:s.gold-beforeGold,
    information:success ? fixture.information || 0 : 0,bypass:Number(success && bypass),
    later:Number((s.questRun.freedom.rooted||0)>s.turnsUsed)+Number((s.questRun.freedom.numb||0)>s.turnsUsed),
    uses,attempts:Number(canAct) };
}

function authorityBenchAggregate(fixture,stage,option){
  const out={ success:0,time:0,hp:0,gold:0,information:0,bypass:0,later:0,uses:0,attempts:0 };
  for (let die=1;die<=20;die++){
    const trial=authorityBenchAttempt(fixture,stage,die,option);
    for (const key of Object.keys(out)) out[key]+=trial[key];
  }
  return out;
}

function authorityBenchSequence(stage,design){
  const fixture={hp:8,gold:5,timeUsed:0,maxHp:24},s=authorityBenchState(fixture,stage,design);
  const blocks={cooldown:0,exhausted:0,resource:0};const activationTurns=[];
  const feeLimits=6;
  for(let turn=0;turn<10;turn++){
    s.turnsUsed=turn;
    const status=customSkillStatus(s,s.skills[0]);
    if(!status.uses){blocks.exhausted++;continue;}
    if(status.cooldown){blocks.cooldown++;continue;}
    const fee=customFee(stage,s,feeLimits);
    if(fee.error){blocks.resource++;continue;}
    payCustomAuthority(s,{index:0,stage,effect:stage.effects[0],fee});
    s.questRun.timeUsed+=fee.time||0;
    activationTurns.push(turn);
  }
  return { window:10,activationTurns,blocks,remainingUses:customSkillStatus(s,s.skills[0]).uses,resources:{hp:s.hp,gold:s.gold,time:s.questRun.timeUsed},
    oneEffectPerActivation:true };
}

function evaluateUniversalAuthority(design){
  const issues=[],details=[];
  const comparators=[AUTH_UNIVERSAL_BUDGET,...SKILL_LIBRARY];
  const stages=design.stages.map((stage,i)=>{
    const events=AUTH_UNIVERSAL_FIXTURES.map(fixture=>{
      const baseline=authorityBenchAggregate(fixture,stage);
      const library=comparators.map(ref=>({id:ref.id,...authorityBenchAggregate(fixture,stage,{ref})}));
      const special=stage.effects.map((effect,index)=>({effect:effect.type,index,...authorityBenchAggregate(fixture,stage,{design,effect})}));
      // A use-only row is kept, but cannot be configured as evidence for a different effect.
      const candidate=special.find(row=>row.uses)||baseline;
      return {event:fixture.event,name:fixture.name,domain:fixture.domain,status:"measured",baseline,library,candidate,special};
    });
    const unmeasured=stage.effects.map((effect,index)=>({effect,index})).filter(({index})=>
      !events.some(e=>e.special[index].uses>0 && (e.special[index].success>e.baseline.success ||
        e.special[index].hp>e.baseline.hp || e.special[index].bypass>e.baseline.bypass)));
    for(const {effect,index} of unmeasured){
      issues.push("missing-execution-evidence");
      details.push({field:"stages["+i+"].effects["+index+"]",actual:effect,
        allowed:"通用事件中至少一次相符且可支付的實際增益",
        suggestion:"確認對象、限制、強度、冷卻及代價不互斥；不以其他效果冒充核心。"});
    }
    const domains=[...new Set(events.filter(e=>e.special.some(t=>t.uses)).map(e=>e.domain))];
    const schedule=authorityBenchSequence(stage,design);
    const matches=events.filter(row=>row.special.some(trial=>trial.uses));
    const neutralCount=events.filter(row=>row.library[0].uses).length;
    const advantage=matches.some(row=>row.special.some(t=>t.uses &&
      (!row.library[0].uses && (t.success>row.baseline.success || t.hp>row.baseline.hp || t.bypass>row.baseline.bypass) ||
        t.success>row.library[0].success || t.bypass>row.library[0].bypass || t.information>row.library[0].information ||
        t.hp>row.library[0].hp || t.gold>row.library[0].gold || t.time<row.library[0].time || t.later<row.library[0].later)));
    const reference=AUTH_UNIVERSAL_BUDGET;
    const countAdvantage=schedule.activationTurns.length>reference.uses && stage.uses>reference.uses;
    const repeatAdvantage=stage.cooldown<reference.cooldown && schedule.activationTurns.length>=2;
    const disadvantage=matches.length<neutralCount || stage.costs.length>0 ||
      stage.uses<reference.uses || stage.cooldown>reference.cooldown;
    if(matches.length && !advantage && !countAdvantage && !repeatAdvantage && disadvantage){
      issues.push("strictly-dominated");
      details.push({field:"stages["+i+"]",actual:{ level:stage.level, matchingEvents:matches.length, power:stage.effects.map(e=>e.power),
        uses:stage.uses,cooldown:stage.cooldown,costs:stage.costs },
        allowed:{ comparator:reference.id, matchingEvents:neutralCount, power:reference.bonus,
          uses:reference.uses,cooldown:reference.cooldown,costs:[] },
        suggestion:"目前在相符事件沒有超過通用基準，但範圍、使用機會或實付代價更差。保留同一核心；增加專長成效、降低代價並改善使用機會，或提供能驗證的獨特作用。"});
    }
    const valueFloor={ matches:matches.length,neutralCount,advantage,countAdvantage,repeatAdvantage };
    const dominates=events.filter(e=>e.special.some(t=>t.uses && t.success>e.library[0].success &&
      t.time<=e.baseline.time && t.hp>=e.baseline.hp && t.gold>=e.baseline.gold && !t.later)).length;
    if(dominates>events.filter(e=>e.baseline.attempts).length/2 && stage.uses>=3 && stage.cooldown<=2){
      issues.push("broad-dominance");
      details.push({field:"stages["+i+"]",actual:dominates,allowed:"不可低代價且高頻地全面支配通用基準",
        suggestion:"降低頻率、縮小範圍或加上合法的實際代價。"});
    }
    return {level:stage.level,events,sequence:[],schedule,valueFloor,dominates,breadth:domains};
  });
  return { version:AUTH_UNIVERSAL_VERSION,axes:AUTH_UNIVERSAL_AXES,
    comparators:comparators.map(({id,name})=>({id,name})),stages,issues,details };
}

export { AUTH_UNIVERSAL_VERSION, AUTH_UNIVERSAL_AXES, AUTH_UNIVERSAL_FIXTURES, AUTH_UNIVERSAL_BUDGET, evaluateUniversalAuthority };
