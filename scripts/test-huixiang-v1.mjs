#!/usr/bin/env node
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { basename, resolve, dirname } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import vm from "node:vm";
import * as objectTransfer from "../src/engine/objectTransfer.js";
import * as worldMutations from "../src/engine/worldMutations.js";
import * as engine from "../src/quests/catFreedom.js";
import * as skills from "../src/engine/customAuthority.js";
import * as protocol from "../src/teller/rulingProtocol.js";
import { authorityStep, evaluateAuthority, handleCustomAuthority } from "../src/engine/authorityBalance.js";
import { CAT_QUEST_CORE } from "../src/data/quests/cat.js";
import { QuestIntentProtocol } from "../src/teller/legacyQuestIntent.js";
import { browserCases, cases, design, fast, liveOnly, plan, runAuthorityEventAction, unsupported } from "./huixiang-v1-fixtures.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)),"..");
const require = createRequire(import.meta.url);
const options = parseArgs({ options:{
  full:{ type:"boolean" }, browser:{ type:"boolean" }, "browser-baseline":{ type:"boolean" }, "browser-exe":{ type:"string" },
  live:{ type:"boolean" }, model:{ type:"string",multiple:true }, repeat:{ type:"string",default:"3" },
  baseline:{ type:"string",default:"ef4abcb" }, out:{ type:"string" }, cases:{ type:"string" },
  "max-calls":{ type:"string",default:"60" }, "max-usd":{ type:"string" },
  "input-usd":{ type:"string" }, "output-usd":{ type:"string" },
  "no-temperature":{ type:"boolean" }, help:{ type:"boolean" }
} }).values;
if(options.help){
  console.log("node scripts/test-huixiang-v1.mjs [--full] [--browser] [--browser-baseline] [--browser-exe PATH] [--cases A01,T01] [--out DIR] [--baseline REF]");
  console.log("Live: add --live [--model MODEL repeatable] [--repeat 3] [--max-calls 60] [--no-temperature]");
  console.log("Optional USD ceiling: --max-usd N --input-usd N --output-usd N (USD per million tokens)");
  process.exit(0);
}
const repeats=Number(options.repeat), maxCalls=Number(options["max-calls"]);
const usd=options["max-usd"]===undefined?Infinity:Number(options["max-usd"]);
const inputPrice=Number(options["input-usd"]), outputPrice=Number(options["output-usd"]);
if(!Number.isInteger(repeats)||repeats<1 || !Number.isInteger(maxCalls)||maxCalls<1 ||
    !(usd>0) || (Number.isFinite(usd) && ![inputPrice,outputPrice].every(rate=>Number.isFinite(rate)&&rate>=0)))
  throw Error("Invalid repeat or budget options. A USD ceiling requires both token price options.");

const catalog=JSON.parse(readFileSync(resolve(root,"docs/huixiang-v1/TEST_CASES.json"),"utf8")).cases;
const known=new Map(catalog.map(c=>[c.id,c]));
const ids=options.cases?options.cases.split(",").map(s=>s.trim()):options.full?[...known.keys()]:fast;
for(const id of ids) assert.ok(known.has(id),"Unknown fixture "+id);

function git(...args){return execFileSync("git",args,{cwd:root,encoding:"utf8",maxBuffer:20*1024*1024});}
const baselineHash=git("rev-parse","--verify",options.baseline+"^{commit}").trim();
const originalFile=file=>git("show",baselineHash+":"+file);
const currentFile=file=>readFileSync(resolve(root,file),"utf8");
const strip=text=>text.replace(/^\s*(?:import|export)\s+.*$/gm,"");
const clone=value=>JSON.parse(JSON.stringify(value));

function apiFor(original){
  const read=original?originalFile:currentFile;
  const cat=strip(read("src/data/quests/cat.js"));
  const quest=strip(read("src/quests/catActions.js")).split("\n})();")[0].replace(
    "return { active:active, init:init", "return { legacyMatch:matchStep, context:buildQuestIntentContext, active:active, init:init");
  const context=vm.createContext({
    ...engine,...skills,...protocol,...objectTransfer,...worldMutations, ...(original?{}:{ QuestIntentProtocol }),
    clamp:(n,min,max)=>Math.min(max,Math.max(min,n))
  });
  vm.runInContext(cat+"\n"+quest+"\n})();\nvar fixtureApi=QuestActions; var fixtureDef=CAT_QUEST_CORE;",context);
  const api=context.fixtureApi, def=context.fixtureDef;
  return {
    context:state=>clone(api.context(state)),
    resolve(step,state){
      if(!protocol.validateRuling(plan(step),"test")) return { error:"schema" };
      if(!original) return api.resolveFreeAction(step,state);
      const issue=api.legacyMatch(step,state);
      const action=def.actions[step.actionType];
      return issue?{ error:issue }:{ ...action, check:typeof action.check==="function"?action.check(state.questRun):action.check };
    },
    apply(state,action,die){
      const r=runAuthorityEventAction(state,action,die);
      if(r&&!r.ok) engine.catRecordFailure(state,action);
      if(r) state.questRun.sceneId=def.next(state.questRun);
      return r;
    }
  };
}
const original=apiFor(true), updated=apiFor(false);
const oldEvaluator=vm.createContext({ ATTR_NAME:{ 力:"力量",敏:"敏捷",感:"感知",魅:"魅力",智:"智力" } });
vm.runInContext(strip(originalFile("src/data/skills.js"))+"\n"+strip(originalFile("src/engine/authority.js")),
  oldEvaluator);
const rows=[];
function add(id,version,layer,mode,status,detail={}){
  rows.push({ id,version,layer,mode,status,...detail });
}
for(const id of ids){
  const c=cases.get(id);
  for(const [version,api] of [["original",original],["updated",updated]]){
    const layer=browserCases.has(id)?"L3":liveOnly.has(id)?"L1":"L2";
    if(!c || version==="original"&&c.newer){
      const unavailable=unsupported.has(id) || (c?.newer && version==="original");
      const legacyEvaluation=version==="original" && /^S\d+$/.test(id)
        ? clone(oldEvaluator.SkillEvaluator.evaluate(known.get(id).scenario,known.get(id).scenario,2)) : undefined;
      add(id,version,layer,"mock",unavailable?"unsupported":"not_run",
        { reason:unavailable?"engine capability":"requires browser, live comparison or additional fixture",legacyEvaluation });
      continue;
    }
    const state=c.state?.(), task=state&&api.context(state);
    const start=performance.now();
    try {
      const result=await c.run({ api,state });
      add(id,version,layer,"mock","pass",{ scenario:known.get(id).scenario,input:c.text,die:c.die,context:task,
        expected:known.get(id).expected,result:result && clone(result),durationMs:Math.round(performance.now()-start) });
    } catch(error) {
      add(id,version,layer,"mock","fail",{ input:c.text,die:c.die,context:task,
        category:api===original?"baseline":"executor",error:error.message });
    }
  }
}

function runBrowserSuite(directory,version){
  const args=[resolve(directory,"dev/測試工具/cat-core-check.js")];
  if(options["browser-exe"]) args.push(options["browser-exe"]);
  const r=spawnSync(process.execPath,args,{ cwd:directory,encoding:"utf8",timeout:110000,maxBuffer:8*1024*1024,windowsHide:true });
  const fresh=String(r.stdout||"").split(/\r?\n/).map(line=>/^(index\.html|web\/index\.html) (PASS|FAIL) (.*)$/.exec(line)).filter(Boolean);
  for(const [,entry,status,title] of fresh){
    const explicit=/^V2 ((?:[A-Z]\d{2}(?:, )?)+)/.exec(title);
    for(const id of explicit?explicit[1].match(/[A-Z]\d{2}/g):["CAT-REGRESSION"])
      add(id,version,"L3","mock",status.toLowerCase(),{ entry, title });
  }
  if(String(r.stderr).includes("AssertionError"))
    add("CAT-CONTRACT",version,"L3","mock","fail",{ category:"fixture",error:"browser suite contract assertion" });
  if(!fresh.length || r.error || (r.status!==0 && !fresh.some(row=>row[2]==="FAIL")))
    add("CAT-REGRESSION",version,"L3","mock","fail",{ category:"fixture",error:r.error?.message || String(r.stderr).slice(0,500) });
}
if(options["browser-baseline"]){
  const temp=realpathSync(tmpdir()), scratch=mkdtempSync(resolve(temp,"huixiang-v1-baseline-"));
  try{
    for(const file of ["dev/測試工具/cat-core-check.js","index.html","web/index.html","server.js"]){
      const dest=resolve(scratch,file);
      mkdirSync(dirname(dest),{ recursive:true });
      writeFileSync(dest,originalFile(file));
    }
    runBrowserSuite(scratch,"original");
  }finally{
    const path=realpathSync(scratch);
    if(dirname(path)===temp && basename(path).startsWith("huixiang-v1-baseline-"))
      rmSync(path,{ recursive:true,force:true,maxRetries:5,retryDelay:150 });
  }
}
if(options.browser){
  runBrowserSuite(root,"updated");
  const r=spawnSync(process.execPath,[resolve(root,"dev/測試工具/cat-intent-proxy-check.js")],
    { cwd:root,encoding:"utf8",timeout:15000,maxBuffer:2*1024*1024,windowsHide:true });
  add("M13","updated","L3","mock",r.status===0?"pass":"fail",
    { entry:"proxy",result:r.stdout?.trim(),error:r.status===0?undefined:String(r.stderr || r.error?.message).slice(0,500) });
}

let calls=0, reserved=0;
function liveJob(server,trace,kind,job,body,version){
  return server.runJob(kind,{ ...job,strictRuling:true,noTemperature:options["no-temperature"],
    beforeRequest:()=>callBudget(job),
    observe:response=>trace.push({ kind,promptVersion:version,schemaVersion:job.schema.properties.protocol.enum[0],...response })
  },body);
}
function callBudget(job){
  // Reserve a conservative byte bound for text/schema plus request overhead, and the full output allowance.
  const upper=Buffer.byteLength(job.system+job.user+JSON.stringify(job.schema),"utf8")+2048;
  const amount=(upper*inputPrice + job.maxTokens*outputPrice)/1000000;
  if(calls>=maxCalls || Number.isFinite(usd)&&reserved+amount>usd) throw Object.assign(Error("budget"),{ code:"budget" });
  calls++;
  if(Number.isFinite(amount)) reserved+=amount;
}
async function live(){
  const legacy=vm.createContext({});
  vm.runInContext(originalFile("server.js").split("/* ---------- 共用任務意圖契約 ---------- */")[1].split("async function handleApi")[0]
    .replace("return { protocol:protocol, validate:validate, handle:handle", "return { job, protocol:protocol, validate:validate, handle:handle")
    +"\nvar legacyContract=QuestIntentProtocol;",legacy);
  const legacyContract=legacy.legacyContract;
  const modelList=options.model?.length?options.model:[null];
  const actionIds=ids.filter(id=>cases.get(id)?.step);
  // Hidden variants remain outside runtime prompts, including these paraphrases.
  const variants=[
    ["M01","A01","我接了，會把那位老人家走失的貓找回來。"],
    ["M03","A06","先繫好牆上的固定點，再用麻繩和堆箱把自己拉進窗。"]
  ].filter(([id])=>options.full||ids.includes(id));
  for(const selected of modelList){
    if(selected) process.env.LLM_MODEL=selected;
    delete require.cache[require.resolve("../server.js")];
    const server=require("../server.js"), config=server.modelConfig();
    for(const [id,fixtureId,input] of [...actionIds.map(id=>[id,id,cases.get(id).text]),...variants]){
      const c=cases.get(fixtureId);
      for(const version of ["original","prompt-only","updated"]){
        for(let repeat=0;repeat<repeats;repeat++){
          const label={ model:selected||config.model, provider:config.provider, repeat:repeat+1, input };
          if(!config.configured || ["off","mock"].includes(config.provider)){
            add(id,version,"L1","live","not_run",{ ...label,category:"API",reason:"live provider unavailable" });continue;
          }
          if(calls>=maxCalls){ add(id,version,"L1","live","not_run",{ ...label,reason:"budget" });continue; }
          const state=c.state(), api=version==="updated"?updated:original;
          const task=api.context(state), trace=[];
          const started=performance.now();
          const run=(kind,job,body)=>liveJob(server,trace,kind,job,body,version);
          try{
            let response, stepResult, isValid, fake;
            if(version==="updated"){
              response=await protocol.handleRuling(task,input,run);
              isValid=response.ok;
              stepResult=response.result?.steps?.[0];
            } else {
              const job=legacyContract.job(task,input);
              if(version==="prompt-only") job.system+="\n固定的是世界條件與因果。容許合理替代、準備、非主線操作及依序行動；只選舊協定能驗證的操作，不補做未要求的步驟。";
              const raw=await run("intent",job,{ text:input,questIntent:true });
              fake=legacyContract.validate(protocol.rulingParse(raw));
              isValid=!!fake;stepResult=fake?.steps?.[0];
              if(stepResult) stepResult=authorityStep(stepResult.actionType,stepResult.targetId,stepResult);
            }
            const verdict=stepResult?api.resolve(stepResult,state):null;
            const before=structuredClone(state);
            const actual=verdict&&!verdict.error?api.apply(state,verdict,c.die):null;
            const expectedReject=/^C|^T(?:11|12)$/.test(id) || id==="B10" || id==="I05" || id==="I07" || id==="I09" || id==="I11";
            let actionMatches=false;
            if(actual){ try { c.verify(state,actual,verdict,before); actionMatches=true; } catch {} }
            const ok=isValid && (expectedReject ? !actual : actionMatches);
            add(id,version,"L1","live",ok?"pass":"fail",{ ...label,context:task,die:c.die,
              protocol:task.protocol, category:ok?undefined:!isValid?"schema":verdict?.error?"validator":"prompt",
              rawOutputValid:isValid, expectedReject, actionMatches,suggestedCheck:stepResult?.suggestedCheck,
              check:verdict?.check||null,actual:actual&&clone(state), rejection:verdict?.error,
              durationMs:Math.round(performance.now()-started),trace });
          } catch(error){
            add(id,version,"L1","live",error.code==="budget"?"not_run":"fail",
              { ...label,category:"API",error:error.code||error.name,trace });
          }
        }
      }
    }
    if(options.full || ids.includes("M02")){
      for(let repeat=0;repeat<repeats;repeat++){
        const trace=[];
        const label={ model:selected||config.model,provider:config.provider,repeat:repeat+1 };
        if(!config.configured || ["off","mock"].includes(config.provider) || calls>=maxCalls){
          add("M02","updated","L1","live","not_run",{ ...label,reason:"provider or budget" });continue;
        }
        try{
          const result=await handleCustomAuthority({ name:"雷槍",wish:"以雷光逼退單一對手，發動後雙手麻痺",terms:"接受麻痺",level:2,owned:[] },
            (kind,job,body)=>liveJob(server,trace,kind,job,body,"custom-authority-v1"));
          const d=result.result?.design, corePreserved=d?.stages.every(s=>s.effects.some(e=>e.type==="strike")) &&
            d.stages[0].costs.some(c=>c.type==="numb");
          add("M02","updated","L1","live",corePreserved?"pass":"fail",{ ...label,category:corePreserved?undefined:"balance",corePreserved,result,trace });
        }catch(error){
          add("M02","updated","L1","live",error.code==="budget"?"not_run":"fail",{ ...label,category:"API",error:error.code||error.name,trace });
        }
      }
    }
  }
}
if(options.live) await live();
else for(const id of ids) if(cases.get(id)?.step || liveOnly.has(id))
  add(id,"updated","L1","live","not_run",{ reason:"live mode not requested" });

const executedBrowser=new Set(rows.filter(row=>row.layer==="L3" && row.status!=="not_run").map(row=>row.version+"/"+row.id));
for(let i=rows.length-1;i>=0;i--){
  const row=rows[i];
  if(row.layer==="L3" && row.status==="not_run" && executedBrowser.has(row.version+"/"+row.id)) rows.splice(i,1);
}
const totals={};
const metrics={};
for(const row of rows){
  const key=[row.version,row.layer,row.mode].join("/");
  const counts=totals[key] ||= { pass:0,fail:0,not_run:0,unsupported:0 };
  counts[row.status]++;
  if(row.mode!=="live" || !row.trace?.length) continue;
  const m=metrics[key] ||= { valid:0,accepted:0,rejected:0,corePreserved:0,illegalCommits:0,
    elapsedMs:0,inputTokens:0,outputTokens:0,reportedUsage:0,dcDelta:[] };
  m.valid+=Number(!!row.rawOutputValid);
  m.accepted+=Number(row.expectedReject===false && row.status==="pass");
  m.rejected+=Number(row.expectedReject===true && row.status==="pass");
  m.illegalCommits+=Number(row.expectedReject===true && !!row.actual);
  m.corePreserved+=Number(!!row.corePreserved);
  m.elapsedMs+=row.durationMs||0;
  if(row.check && row.suggestedCheck) m.dcDelta.push(row.suggestedCheck.dc-row.check[1]);
  for(const call of row.trace){
    if(!call.usage) continue;
    m.reportedUsage++;
    m.inputTokens+=call.usage.prompt_tokens??call.usage.input_tokens??0;
    m.outputTokens+=call.usage.completion_tokens??call.usage.output_tokens??0;
  }
}
const summary={ baseline:baselineHash, cases:ids.length, totals, metrics, calls,
  usdReserved:Number.isFinite(usd)?reserved:null,
  failures:rows.filter(r=>r.status==="fail").map(({ id,version,layer,mode,category,error,title })=>({ id,version,layer,mode,category,error,title })),
  eventReport:options.full?evaluateAuthority(design([{ type:"strike",power:4,attr:"none",scope:"standard" }],[{ type:"numb",amount:2 }])):undefined };
if(options.out){
  const out=resolve(options.out);
  mkdirSync(out,{recursive:true});
  writeFileSync(resolve(out,"results.jsonl"),rows.map(row=>JSON.stringify(row)).join("\n")+"\n");
  writeFileSync(resolve(out,"summary.json"),JSON.stringify(summary,null,2)+"\n");
}
console.log(JSON.stringify({ ...summary,eventReport:undefined },null,2));
if(rows.some(r=>r.status==="fail" && r.version==="updated")) process.exitCode=1;
