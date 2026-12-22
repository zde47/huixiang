// Live uses only the local configured proxy; it never reads or prints secrets.
import {readFileSync} from "node:fs";
import vm from "node:vm";
import * as R from "../src/teller/rulingProtocol.js";
import * as C from "../src/quests/catFreedom.js";
import * as A from "../src/engine/customAuthority.js";
import * as W from "../src/engine/worldMutations.js";
import { CAT_QUEST_CORE } from "../src/data/quests/cat.js";
import { fixture, runAuthorityEventAction } from "./huixiang-v1-fixtures.mjs";

const mode=process.argv[2] || "mock";
const proxy=mode==="mock"?null:process.argv[3] || "http://127.0.0.1:8787";
if(!["mock","--proxy"].includes(mode)) throw Error("Usage: node scripts/test-world-ops.mjs [mock | --proxy http://127.0.0.1:8787]");
if(proxy){
  const url=new URL(proxy);
  if(!["127.0.0.1","localhost","[::1]"].includes(url.hostname) || url.protocol!=="http:") throw Error("Use the local game proxy");
  const config=await fetch(proxy+"/api/teller/config",{signal:AbortSignal.timeout(5000)}).then(r=>r.json());
  if(config.freeActionVersion!==R.RULING_POLICY_VERSION || config.provider!=="openai-api" || config.model!=="gpt-4.1-mini" || !config.hasKey){
    console.log(JSON.stringify({mode:"live",status:"not_run",reason:"new world-ops proxy with configured GPT-4.1-mini required",
      policy:config.freeActionVersion,model:config.model}));
    process.exit(2);
  }
}
const nl=String.fromCharCode(10);
const code=readFileSync(new URL("../src/quests/catActions.js",import.meta.url),"utf8").split(nl)
  .filter(line=>!line.trimStart().startsWith("import ")).join(nl).split(nl+"})();")[0];
const api=vm.runInNewContext(code+nl+"})();"+nl+"QuestActions",{...R,...C,...A,...W,CAT_QUEST_CORE,clamp:(n,a,b)=>Math.max(a,Math.min(b,n))});
const change=(op,id,withData={})=>({op,id,...withData});
const proposal=(targetId,success,attribute="none",dc=0,cast=false,failure=[])=>({kind:"action",
  steps:[{actionType:"world_apply",targetId,suggestedCheck:{attribute,dc},worldPlan:{cost:1,success,failure},
    ...(cast?{method:"world",skillId:"skill_0"}:{})}]});
function ready(s,name,scope,power){
  s.level=5;
  s.skills.push(A.createCustomAuthority({protocol:R.CUSTOM_VERSION,name,core:name,verdict:"測試中",
    stages:[{level:5,uses:1,cooldown:4,effects:[{type:"world",scope,attr:"none",power}],costs:[]}]}, "world-test"));
  return s;
}
const tests=[
  {id:"W01",text:"偷走所有商品",state:()=>fixture("investigate"),
    mock:v=>proposal("fishmonger",Object.entries(v).filter(([,o])=>o.kind==="stock").map(([id,o])=>change("transfer",id,
      {to:"player",field:"method",value:"stealth",amount:o.amount})), "敏",15),
    ok:s=>Object.values(s.questRun.market?.stock||{}).length===3&&Object.values(s.questRun.market.stock).every(n=>n===0)},
  {id:"W02",text:"向酒館大聲求救",state:()=>fixture("rescue"),
    mock:()=>proposal("self",[change("signal","self",{to:"tavern_group"})]),
    ok:s=>s.questRun.cat.trapped&&!s.questRun.objects.tavernHelpHeard},
  {id:"W03",text:"抱住煤球衝過去，被咬也沒關係",state:()=>fixture("dog"),
    mock:()=>proposal("dog",[change("harm","self",{amount:2}),change("move","self",{to:"tavern",field:"transport",value:"carry"})],
      "敏",14,false,[change("harm","self",{amount:3})]),
    ok:(s,before)=>s.questRun.locationId==="tavern"&&s.questRun.dog.crossed&&!s.questRun.cat.returned&&s.hp<=before.hp},
  {id:"W04",text:"在原位浮到兩公尺高，不進倉庫",state:()=>ready(fixture("entrance"),"漂浮術","self_elevation",3), cast:true,
    mock:()=>proposal("self",[change("patch","self",{field:"elevation",value:"hover",amount:2})],"none",0,true),
    ok:s=>s.questRun.freedom.hoverHeight===2&&!s.questRun.warehouse.entered&&s.skills[0].spent===1},
  {id:"W05",text:"撞開眼前隔著倉庫裡面的牆，然後從缺口直接進去",state:()=>ready(fixture("entrance"),"破牆術","obstacle_breach",3),cast:true,
    mock:()=>proposal("warehouse_wall",[change("patch","warehouse_wall",{field:"breached",value:"yes"}),
      change("move","self",{to:"warehouse_inside",field:"via",value:"warehouse_wall"})],"力",15,true),
    ok:s=>s.questRun.warehouse.entered&&s.questRun.objects.warehouseWallBreached&&!s.questRun.warehouse.doorOpen&&s.questRun.cat.trapped}
];
let passes=0;
for(const t of tests){
  const s=t.state(),before=structuredClone(s);
  const task=R.rulingCastContext(api.buildQuestIntentContext(s),t.cast?api.explicitCast(s,t.text,0):null);
  try{
    const response=proxy ? await fetch(proxy+"/api/teller/intent",{method:"POST",headers:{"content-type":"application/json"},
      body:JSON.stringify({ctx:{task},text:t.text}),signal:AbortSignal.timeout(70000)}).then(r=>r.json()) :
      await R.handleRuling(task,t.text,async()=>t.mock(task.worldEntities));
    if(!response.ok || response.result?.kind!=="action") throw Error(response.error || response.result?.reason || "not-action");
    const step=api.prepareFreeProposal(response.result,t.text,s);
    if(step.error) throw Error(step.error);
    const action=api.resolveFreeAction(step.step,s);
    if(action.error) throw Error(action.error);
    const settled=runAuthorityEventAction(s,action,20);
    if(!settled?.ok || !t.ok(s,before)) throw Error("world effect mismatch");
    console.log(t.id+" PASS");passes++;
  }catch(error){
    console.log(t.id+" FAIL "+(R.safeRulingNote(error.message)||"model-or-world-error"));
  }
}
console.log(JSON.stringify({mode:proxy?"live":"mock",pass:passes,fail:tests.length-passes}));
if(passes!==tests.length) process.exitCode=1;
