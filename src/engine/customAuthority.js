
import { CUSTOM_VERSION, RULING_ATTRS, rulingObject, rulingEnum, rulingArray, rulingString, rulingInt, rulingShape, rulingParse } from '../teller/rulingProtocol.js';

const CUSTOM_WORLD_BINDINGS = Object.freeze({
  self_elevation:Object.freeze({ op:"patch",targetKind:"self",field:"elevation",max:4,unit:"公尺",
    label:"短暫調整自身離地高度，須有可達路徑和安全落點；高度上限" }),
  obstacle_breach:Object.freeze({ op:"patch",targetKind:"obstacle",field:"breached",max:5,unit:"阻力",
    label:"破開可接近、可破壞且通往已存在空間的障礙；阻力上限" })
});

const CUSTOM_EFFECTS = Object.freeze({
  check:{ label:"指定屬性檢定加值", unit:"點", max:4 },
  strike:{ label:"正面應對或威嚇的檢定加值", unit:"點", max:5 },
  ward:{ label:"抵銷適用遭遇失敗造成的生命損失", unit:"HP", max:8 },
  brace:{ label:"以身體暫時支撐結構（下一動作仍受定身）", unit:"重量", max:6 },
  lift:{ label:"短暫浮托可移動物件或結構，總重量上限", unit:"重量", max:4 },
  blink:{ label:"自身閃現到可見且可用的落點，不能穿牆，距離上限", unit:"公尺", max:6 },
  veil:{ label:"避開觀察的敏捷檢定加值", unit:"點", max:5 },
  influence:{ label:"交易等交涉的檢定加值", unit:"點", max:5 },
  read:{ label:"探查在場人物知道的未知線索，檢定加值", unit:"點", max:5 },
  animal:{ label:"安撫或理解可接近的動物，檢定加值", unit:"點", max:5 },
  restore:{ label:"回復自身生命（受最大值限制）", unit:"HP", max:8 },
  shrink:{ label:"縮小自身以通過勘察過的窄口，仍須完成適用檢定；距離上限", unit:"公尺", max:4 },
  focus:{ label:"持開鎖工具時的檢定加值", unit:"點", max:4 },
  world:{ label:"依核定的通用世界操作結算", unit:"上限", max:5 }
});
const CUSTOM_COSTS = Object.freeze({
  hp:{ label:"反噬 HP", max:10 }, gold:{ label:"金幣", max:10 }, time:{ label:"委託時間", max:2 },
  rooted:{ label:"定身（只能原地行動或等待）", max:3 },
  numb:{ label:"麻痺（封鎖精細操作）", max:3 }
});
const CUSTOM_SCOPES = Object.freeze({
  standard:"此效果的標準對象與條件", feline:"只影響貓科", canine:"只影響犬科",
  human:"只限接觸得到的人", commerce:"只限交易協商", combat:"只限正面戰鬥",
  threat:"只限威嚇", cargo:"只作用於貨物", frame:"只作用於架體", lock:"只限開鎖",
  ...Object.fromEntries(Object.entries(CUSTOM_WORLD_BINDINGS).map(([id,binding])=>[id,binding.label]))
});
const CUSTOM_SCOPE_OPTIONS = {
  check:["commerce","combat","threat","lock"], strike:["combat","threat"],
  ward:["combat"], lift:["cargo","frame"], influence:["human","commerce"], read:["human"],
  animal:["feline","canine"], focus:["lock"], world:Object.keys(CUSTOM_WORLD_BINDINGS)
};
const CUSTOM_LIMITS = Object.freeze({ stages:[1,3], firstLevel:"current", levelStep:2,
  uses:[1,3], cooldown:[2,5], effects:[1,2], costs:[0,3], multiEffectMaxUses:2,
  checkAllMax:2, braceRootMinimum:2 });
const CUSTOM_STAGE_SCHEMA = rulingObject({
  level:rulingInt, uses:rulingInt, cooldown:rulingInt,
  effects:rulingArray(rulingObject({
    type:rulingEnum(...Object.keys(CUSTOM_EFFECTS)), power:rulingInt, attr:rulingEnum("none","all", ...RULING_ATTRS),
    scope:rulingEnum(...Object.keys(CUSTOM_SCOPES))
  })),
  costs:rulingArray(rulingObject({ type:rulingEnum(...Object.keys(CUSTOM_COSTS)), amount:rulingInt }))
});
const CUSTOM_SKILL_SCHEMA = rulingObject({
  protocol:rulingEnum(CUSTOM_VERSION), kind:rulingEnum("proposal","unsupported","reject"),
  name:rulingString, core:rulingString, verdict:rulingString, stages:rulingArray(CUSTOM_STAGE_SCHEMA)
});
const CUSTOM_GENERATION_SCHEMA = { ...CUSTOM_SKILL_SCHEMA, properties:{ ...CUSTOM_SKILL_SCHEMA.properties,
  stages:rulingArray({ ...CUSTOM_STAGE_SCHEMA,required:CUSTOM_STAGE_SCHEMA.required.filter(key=>key!=="level") }) } };
const CUSTOM_REVIEW_SCHEMA = rulingObject({
  protocol:rulingEnum(CUSTOM_VERSION), decision:rulingEnum("pass","revise","insufficient"),
  findings:rulingArray(rulingObject({ level:rulingInt, eventId:rulingString, reference:rulingString, issue:rulingString })),
  verdict:rulingString
});

function normalizeCustomSkill(input) {
  return Array.isArray(input?.stages) ? { ...input,stages:input.stages.map(s=>
    Array.isArray(s?.effects) ? {
      costs:[],...s,effects:s.effects.map(effect=>effect && typeof effect==="object" && !Array.isArray(effect) ?
        { scope:"standard",...(effect.type==="check" ? {} : { attr:"none" }),...effect } : effect)
    } : s) } : input;
}

function customPowerMax(effect,level) {
  const cap=CUSTOM_EFFECTS[effect.type].max;
  if (effect.type==="world"){
    const binding=Object.hasOwn(CUSTOM_WORLD_BINDINGS,effect.scope) ? CUSTOM_WORLD_BINDINGS[effect.scope] : null;
    return binding ? Math.min(binding.max,2+Math.floor(level/2)) : cap;
  }
  if (effect.type!=="check") return cap;
  return effect.attr==="all" ? CUSTOM_LIMITS.checkAllMax : Math.min(cap,2 + Math.floor(level/2));
}

function customIssue(field,actual,allowed,suggestion) {
  return { field,actual,allowed,suggestion };
}

function customInvalid(error,...details) { return { error,details }; }

function customSchemaIssues(value,schema,field="draft") {
  if (rulingShape(value,schema)) return [];
  if (value===undefined) return [customIssue(field,"未填",schema.enum || schema.type,"提供這個必要欄位。")];
  if (schema.type==="array" && Array.isArray(value))
    return value.slice(0,10).flatMap((entry,i)=>customSchemaIssues(entry,schema.items,`${field}[${i}]`)).slice(0,10);
  if (schema.type==="object" && value && typeof value==="object" && !Array.isArray(value)){
    const issues=schema.required.flatMap(key=>customSchemaIssues(value[key],schema.properties[key],
      field==="draft" ? key : `${field}.${key}`));
    const extras=Object.keys(value).filter(key=>!Object.hasOwn(schema.properties,key)).length;
    if (extras) issues.push(customIssue(field+".additionalProperties",extras,0,"刪除 schema 沒有的欄位。"));
    return issues.slice(0,10);
  }
  const actual=typeof value==="string" && schema.enum && /^[\p{L}_-]{1,24}$/u.test(value) ? value :
    typeof value==="number" || typeof value==="boolean" || value===null ? value : typeof value;
  return [customIssue(field,actual,schema.enum || schema.type,"依欄位型別和列舉值修正。")];
}

function validateCustomSkill(raw, level) {
  const skill=normalizeCustomSkill(rulingParse(raw));
  const shape=customSchemaIssues(skill,CUSTOM_SKILL_SCHEMA);
  if (shape.length || !rulingShape(skill,CUSTOM_SKILL_SCHEMA)) return customInvalid("schema",...shape);
  const lengths=[["verdict",skill.verdict.trim().length,1,240],["name",skill.name.length,0,24],["core",skill.core.length,0,160]];
  const invalidLengths=lengths.filter(([,len,min,max])=>len<min || len>max);
  if (invalidLengths.length) return customInvalid("schema",...invalidLengths.map(([field,len,min,max])=>
    customIssue(field+".length",len,[min,max],"將文字縮短至允許長度，並保留具體裁定理由。")));
  if (skill.kind !== "proposal") return skill.stages.length ? customInvalid("schema",
    customIssue("stages.length",skill.stages.length,0,"無法核定的願望應使用空階段，並解釋原因。")) : skill;
  if (!skill.name.trim() || !skill.core.trim()) return customInvalid("growth",
    ...["name","core"].filter(key=>!skill[key].trim()).map(key=>customIssue(key,"","非空文字","填入技能名稱或保留的願望核心。")));
  if (!skill.stages.length || skill.stages.length > CUSTOM_LIMITS.stages[1]) return customInvalid("growth",
    customIssue("stages.length",skill.stages.length,CUSTOM_LIMITS.stages,"從初階開始，最多三階。"));
  for (const [i,s] of skill.stages.entries()) {
    const path=`stages[${i}]`, expected=level+i*CUSTOM_LIMITS.levelStep;
    if (s.level!==expected) return customInvalid("growth",
      customIssue(path+".level",s.level,expected,"依旅人目前等級起算，每階加兩級。"));
    const issues=[];
    function limit(field,actual,allowed,suggestion){
      if (actual<allowed[0] || actual>allowed[1]) issues.push(customIssue(path+"."+field,actual,allowed,suggestion));
    }
    limit("uses",s.uses,CUSTOM_LIMITS.uses,"調整每趟使用次數。");
    limit("cooldown",s.cooldown,CUSTOM_LIMITS.cooldown,"保留至少兩幕冷卻。");
    limit("effects.length",s.effects.length,CUSTOM_LIMITS.effects,"保留核心效果，移除多出的用法。");
    limit("costs.length",s.costs.length,CUSTOM_LIMITS.costs,"最多三種實際代價。");
    const types = s.effects.map(effect => effect.type), fees = s.costs.map(cost => cost.type);
    s.costs.forEach((cost,j)=>limit(`costs[${j}].amount`,cost.amount,[1,CUSTOM_COSTS[cost.type].max],"改為可實際支付的代價。"));
    s.effects.forEach((effect,j)=>{
      const field=`effects[${j}]`;
      limit(field+".power",effect.power,[1,customPowerMax(effect,s.level)],"以較小強度保留同一效果。");
      const attrs=effect.type==="check" ? ["all",...RULING_ATTRS] : ["none"];
      const scopes=[...(effect.type==="world"?[]:["standard"]),...(CUSTOM_SCOPE_OPTIONS[effect.type] || [])];
      if (!attrs.includes(effect.attr)) issues.push(customIssue(path+"."+field+".attr",effect.attr,attrs,"屬性檢定加值才指定屬性。"));
      if (!scopes.includes(effect.scope)) issues.push(customIssue(path+"."+field+".scope",effect.scope,scopes,"使用該效果有實際支援的對象範圍。"));
    });
    if (issues.length) return customInvalid("bounds",...issues.slice(0,10));
    if (new Set(types).size !== types.length || new Set(fees).size !== fees.length) return customInvalid("duplicate",
      customIssue(path,new Set(types).size!==types.length ? types : fees,"同類只列一次","保留一份同類效果或代價。"));
    if (types.includes("restore") && fees.includes("hp")) return customInvalid("resource-loop",
      customIssue(path+".costs",fees,"回復生命不可支付 HP","改用時間或其他可結算代價。"));
    if (types.includes("brace") && !s.costs.some(c => c.type === "rooted" && c.amount >= CUSTOM_LIMITS.braceRootMinimum))
      return customInvalid("brace-requires-root",customIssue(path+".costs",s.costs,"定身至少兩幕","加上實際承重的定身代價。"));
    // Raw bonuses above the library and reliable obstacle bypasses must have a real trade-off.
    const peak = s.effects.some(e => (e.type === "check" || e.type === "strike") && e.power > 3 ||
      ["ward","lift","blink","shrink","restore","world"].includes(e.type));
    if ((peak || types.length > 1) && !fees.length && (s.uses > 1 || s.cooldown < 3))
      return customInvalid("unpriced-peak",customIssue(path,{ uses:s.uses,cooldown:s.cooldown,costs:[] },
        "強效果有代價，或最多一次且冷卻至少三幕","增加真實代價，或限制次數並拉長冷卻。"));
    if (types.length > 1 && (!fees.length || s.uses > CUSTOM_LIMITS.multiEffectMaxUses)) return customInvalid("unpriced-breadth",
      customIssue(path,{ uses:s.uses,costs:s.costs },"雙效果須有代價且最多兩次","降低次數並支付代價，或只保留核心效果。"));
    if (i && !types.some(type => skill.stages[i-1].effects.some(e => e.type === type)))
      return customInvalid("growth-core",customIssue(path+".effects",types,skill.stages[i-1].effects.map(effect=>effect.type),"至少保留前一階的一種核心效果。"));
  }
  return skill;
}

function prepareGeneratedSkill(raw, level) {
  const draft=normalizeCustomSkill(rulingParse(raw));
  const adjustments=[];
  if (draft?.kind!=="proposal" || !Array.isArray(draft.stages) || draft.stages.length>CUSTOM_LIMITS.stages[1])
    return { validated:validateCustomSkill(draft,level),adjustments };
  function replace(object,key,value,field,suggestion){
    if (object[key]===value) return;
    const actual=Number.isSafeInteger(object[key]) ? object[key] : object[key]===undefined ? "未填" : "型別不符";
    adjustments.push({ ...customIssue(field,actual,value,suggestion), applied:value });
    object[key]=value;
  }
  draft.stages=draft.stages.map((value,i)=>{
    if (!value || typeof value!=="object" || Array.isArray(value)) return value;
    const stage={ ...value }, path=`stages[${i}]`;
    replace(stage,"level",level+i*CUSTOM_LIMITS.levelStep,path+".level","套用旅人等級與成長間隔。");
    const cap=stage.effects?.length===2 ? CUSTOM_LIMITS.multiEffectMaxUses : CUSTOM_LIMITS.uses[1];
    if (Number.isSafeInteger(stage.uses) && stage.uses>cap) replace(stage,"uses",cap,path+".uses","降低使用次數。");
    if (Number.isSafeInteger(stage.cooldown) && stage.cooldown<CUSTOM_LIMITS.cooldown[0])
      replace(stage,"cooldown",CUSTOM_LIMITS.cooldown[0],path+".cooldown","延長至最低冷卻。");
    if (Array.isArray(stage.effects)) stage.effects=stage.effects.map((value,j)=>{
      if (!Object.hasOwn(CUSTOM_EFFECTS,value?.type)) return value;
      const effect={ ...value }, cap=customPowerMax(effect,stage.level);
      if (Number.isSafeInteger(effect.power) && effect.power>cap)
        replace(effect,"power",cap,`${path}.effects[${j}].power`,"降低強度並保留效果類型。");
      return effect;
    });
    return stage;
  });
  return { validated:validateCustomSkill(draft,level), adjustments,
    mechanics:rulingShape(draft,CUSTOM_SKILL_SCHEMA) ? draft.stages : null };
}

function customStage(design, level) {
  if (design?.protocol !== CUSTOM_VERSION || !Array.isArray(design.stages)) return null;
  return design.stages.reduce((stage, next) => next.level <= level ? next : stage, null);
}

function customStageText(stage) {
  return stage.effects.map(e => {
    if(e.type==="world"){
      const binding=CUSTOM_WORLD_BINDINGS[e.scope];
      return binding ? binding.label+" "+e.power+" "+binding.unit : "未識別的世界操作";
    }
    return CUSTOM_EFFECTS[e.type].label + " " + (e.attr === "none" ? "" : (e.attr === "all" ? "任意" : e.attr) + " +") +
    e.power + " " + CUSTOM_EFFECTS[e.type].unit + (e.scope === "standard" ? "" : "（" + CUSTOM_SCOPES[e.scope] + "）")
    }).join("、") + "。每趟 " + stage.uses + " 次，冷卻 " + stage.cooldown +
    " 幕。" + (stage.costs.length ? "每次嘗試皆支付 " + stage.costs.map(c =>
      CUSTOM_COSTS[c.type].label + " " + c.amount + (["numb","rooted"].includes(c.type) ? " 幕" : "")).join("、") + "。" : "");
}

function createCustomAuthority(design, id) {
  const s = design.stages[0];
  return { id, name:design.name, icon:"✦", custom:true, authority:design, attr:"all", bonus:0,
    maxUses:s.uses, uses:s.uses, cooldown:s.cooldown, cdUntil:0, spent:0, desc:customStageText(s) };
}

function customSkillStatus(state, skill) {
  const stage = customStage(skill?.authority, state.level);
  if (!stage) return null;
  const spent = skill.spent || 0;
  return { stage, uses:Math.max(0, stage.uses - spent), cooldown:Math.max(0, (skill.cdUntil || 0) - state.turnsUsed) };
}

function customFee(stage, state, limit) {
  const fee = Object.fromEntries(stage.costs.map(c => [c.type,c.amount]));
  if (state.hp <= (fee.hp || 0)) return { error:"生命不足以承受這次反噬。" };
  if (state.gold < (fee.gold || 0)) return { error:"金幣不足以支付權柄代價。" };
  if (state.questRun.timeUsed + (fee.time || 0) > limit) return { error:"剩餘時光不足以支付權柄代價。" };
  return fee;
}

// Shared by runtime scene adapters and the universal skill review. Facts come from code,
 // never from the model's proposed DC, assumed state, description or promised outcome.
function authorityEffectFits(effect, facts) {
  if (!effect || !Object.hasOwn(CUSTOM_EFFECTS,effect.type) || !Number.isSafeInteger(effect.power) ||
      effect.power<1 || effect.power>CUSTOM_EFFECTS[effect.type].max ||
      !facts || facts.reachable===false || !facts.effects?.includes(effect.type)) return false;
  if(effect.type==="world"){
    const b=Object.hasOwn(CUSTOM_WORLD_BINDINGS,effect.scope) ? CUSTOM_WORLD_BINDINGS[effect.scope] : null;
    if(!b || effect.attr!=="none" || effect.power>b.max || facts.reachable!==true ||
        facts.op!==b.op || facts.targetKind!==b.targetKind || facts.field!==b.field) return false;
    const threshold=b.field==="elevation" ? facts.distance : facts.load;
    return Number.isFinite(threshold) && threshold>0 && threshold<=effect.power &&
      (b.field==="elevation" ? facts.safeLanding===true && facts.pathClear===true :
        facts.breakable===true && facts.existingDestination===true);
  }
  if (effect.scope!=="standard" && !facts.scopes?.includes(effect.scope)) return false;
  if (effect.type==="check" && (!RULING_ATTRS.includes(facts.attr) ||
      effect.attr!=="all" && effect.attr!==facts.attr || effect.attr==="all" && effect.power>CUSTOM_LIMITS.checkAllMax)) return false;
  const activeLimits=effect.type==="blink" || effect.type==="shrink" ? ["distance"] :
    effect.type==="lift" || effect.type==="brace" ? ["load"] : [];
  return activeLimits.every(key=>facts[key]===undefined || Number.isFinite(facts[key]) && facts[key]>=0 && effect.power>=facts[key]);
}

function customCastActivation(state, id, type, limit) {
  const match=typeof id==="string" && /^skill_(0|[1-9]\d*)$/.exec(id);
  const index=match ? Number(match[1]) : -1;
  const skill=Number.isSafeInteger(index) && index>=0 ? state.skills?.[index] : null;
  const status=customSkillStatus(state,skill);
  const effect=status?.stage.effects.find(e=>e.type===type);
  if (!effect || !status.uses || status.cooldown)
    return { error:"權柄未持有、未解鎖、耗盡、仍在冷卻，或不包含這項用法。" };
  const fee=customFee(status.stage,state,limit);
  return fee.error ? fee : { index,stage:status.stage,effect,fee };
}

function payCustomAuthority(state, activation) {
  const skill = state.skills[activation.index], stage = activation.stage, fee = activation.fee;
  skill.spent = (skill.spent || 0) + 1;
  skill.uses = Math.max(0, stage.uses - skill.spent);
  skill.cdUntil = state.turnsUsed + stage.cooldown;
  if (state.armedSkill === activation.index) state.armedSkill = null;
  state.hp -= fee.hp || 0;
  state.gold -= fee.gold || 0;
  const effects = state.questRun.freedom;
  for (const status of ["rooted","numb"]) {
    if (fee[status]) effects[status] = Math.max(effects[status] || 0, state.turnsUsed + fee[status]);
  }
}

export { CUSTOM_WORLD_BINDINGS, CUSTOM_EFFECTS, CUSTOM_COSTS, CUSTOM_SCOPES, CUSTOM_SCOPE_OPTIONS, CUSTOM_LIMITS, CUSTOM_SKILL_SCHEMA, CUSTOM_GENERATION_SCHEMA, CUSTOM_REVIEW_SCHEMA, validateCustomSkill, prepareGeneratedSkill, customStage, customStageText, createCustomAuthority, customSkillStatus, customFee, authorityEffectFits, customCastActivation, payCustomAuthority };
