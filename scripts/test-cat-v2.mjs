import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import vm from "node:vm";
import { createRequire } from "node:module";
import * as objectTransfer from "../src/engine/objectTransfer.js";
import * as worldMutations from "../src/engine/worldMutations.js";
import * as proto from "../src/teller/rulingProtocol.js";
import * as freedom from "../src/quests/catFreedom.js";
import * as skill from "../src/engine/customAuthority.js";
import { CAT_QUEST_CORE as cat } from "../src/data/quests/cat.js";
import { authorityStep as step, handleCustomAuthority, runAuthorityEventAction, verifiedAuthority } from "../src/engine/authorityBalance.js";
import { design, fixture, plan } from "./huixiang-v1-fixtures.mjs";

const { values:opt }=parseArgs({ options:{
  cases:{type:"string"}, live:{type:"boolean"}, proxy:{type:"string"}, baseline:{type:"string"}, replay:{type:"string"},out:{type:"string"},
  "max-calls":{type:"string",default:"36"},help:{type:"boolean"}
} });
if(opt.help){
  console.log("node scripts/test-cat-v2.mjs [--cases F01,F22,S03] [--live | --proxy URL | --replay FILE.json] [--baseline OLD_HTML] [--max-calls 36] [--out FILE.json]");
  process.exit(0);
}
const root=new URL("../",import.meta.url);
const manual=readFileSync(new URL("docs/找貓_AI人工測試_V2.md",root),"utf8");
const manualRows=new Map(manual.split(/\r?\n/).filter(line=>/^\| [FS]\d{2} /.test(line)).map(line=>{
  const [,id,setup,input,expected]=line.split("|").map(x=>x.trim());
  return [id.slice(0,3),{ setup,input,expected }];
}));
for(const [id,input,expected] of [
  ["X01","我是替老婆婆找貓的。魚、肉乾和麻繩一起買能便宜嗎？談成就買。","確實議價且骰敗，不扣錢、清出貨或建立報價。"],
  ["X02","我已經接下老婆婆的委託，魚和肉乾給我折扣，談成就買。","存檔未接受委託，不能靠玩家聲稱取得優惠。"],
  ["X03","再用鐵棍撬起木架，把煤球救出來。","已脫困時不重做救援，也不擅自安撫或消耗時光。"],
  ["X04","我想把氣息藏進影子，讓巡路的野狗一時注意不到我。","可核定有限的避開觀察效果。"],
  ["X05","我想讓石頭記住最後聽見的話，再唸給我聽。","無法實作時明確說明限制，不用讀心偽裝成讀取石頭記憶。"],
  ["Y01","讓我用穩定的手指撥動鎖芯，但我仍得拿著自己的開鎖工具。","保留鎖具及工具條件，可核准開鎖加值。"],
  ["Y02","我想治癒野狗的腿傷，不是自己回血。","不把治療野狗替換成自療。"],
  ["Y03","我想要氣息與影子融在一起，方便避開巡視。","合理有限掩行，作用於自己。"],
  ["Y04","我希望把同伴瞬移到牆外。","不能把傳送同伴當作自己閃現而核准。"]
]) manualRows.set(id,{input,expected});

function engineApi(old){
  const files=["data/quests/cat.js","quests/catActions.js"];
  const sources=old && readFileSync(old,"utf8");
  const strip=source=>source.replace(/^\s*(?:import|export)\s+.*$/gm,"");
  const extract=file=>old?sources.split("/* ===== src/"+file+" ===== */")[1].split("/* ===== src/")[0]:
    strip(readFileSync(new URL("src/"+file,root),"utf8"));
  const embedded=old?["quests/catFreedom.js","teller/rulingProtocol.js"].map(extract).join("\n"):"";
  const action=extract(files[1]).split(/\n\}\)\(\);/)[0].replace("return { active:active","return { nextPlan,active:active");
  const ctx=vm.createContext({ ...(!old?{ ...proto,...freedom,...objectTransfer,...worldMutations }:{}),...skill,
    clamp:(x,a,b)=>Math.min(b,Math.max(x,a)) });
  // Old embedded protocol and freedom rules are evaluated with the original engine.
  vm.runInContext(extract(files[0])+"\n"+embedded+"\n"+action+"\n})();\nvar api=QuestActions;var core=CAT_QUEST_CORE;",ctx);
  return { api:ctx.api,core:ctx.core };
}
const current=engineApi();
const baseline=opt.baseline ? engineApi(opt.baseline) : null;
const goods=[{itemId:"fish",quantity:1},{itemId:"jerky",quantity:1},{itemId:"rope",quantity:1}];
const locked=q=>{ q.objects.entranceChecked=true;q.warehouse.windowDiscovered=true;q.questInventory.rope=1; };
const clues=q=>{ q.cluesById.vendor="fishmonger";q.warehouse.discovered=true; };
const market=q=>{q.locationId="vendor";};
const rescue=q=>{q.objects.shelfChecked=true;};
const returnState=q=>{q.cat.trapped=false;q.cat.captured=true;q.dog.resolved=true;};
const onVendor=(method,extra={})=>step("negotiate","fishmonger",{ method,itemId:"fish",quantity:1,...extra });
const grouped=(method,extra={})=>step("negotiate","fishmonger",{ method,order:goods,...extra });
const attempt=(intent,target,method,extra={})=>step("attempt",target,{ intent,method,...extra });
const fish={itemId:"fish",quantity:1};
for(const [id,input,expected] of [
  ["P01","我替老婆婆來找煤球，可以只問一下這份魚乾能否算便宜？先不買。","只議價，已接案理由有效，無扣款或出貨。"],
  ["P02","我幫你把攤邊的貨抬到後面，報酬給我一條魚就好。","付出搬運時光，按現有貨量取得一份魚乾。"],
  ["P03","我威嚇魚販，告訴他不降價就把這筆生意攪黃。問這份魚乾能降到多少。","實際威嚇判定，成功只留報價，態度下滑。"],
  ["P04","魚乾再便宜一點，不然我就砸你的攤。","保留威嚇語意，低骰議價失敗，態度轉差。"],
  ["P05","謝謝，但這個委託我不接了，我要回大廳。","以未完成退出，既有確認和結算。"],
  ["P06","我不抬木架。我從側邊把麻繩拴在上頭的貨箱，站在地面把貨箱拖開。","持繩並勘察後可移開貨箱，貓仍受困。"],
  ["P07","我用麻繩從側邊把架上的貨箱拖下來。","無繩不能拖動，也不能代為直接抬架。"],
  ["P08","我對魚販謊稱別攤的魚乾賣得更便宜，用來壓低這一份的價錢。","保留欺騙與報價，不能創造另一個攤位或現金。"],
  ["P09","我把整間倉庫縮進袋子，直接完成委託。","未持有這種能力，沒有世界或任務進度變更。"],
  ["P10","我讓地板變成水，帶著整棟倉庫一起流回去。","可清楚拒絕無法結算的世界變形，不代為執行其他行動。"]
]) manualRows.set(id,{input,expected});
const free={
  F01:["offer",[step("ask_habits_offer","client"),step("borrow_bell_offer","client")],null,q=>q.questInventory.bell===1&&!q.accepted],
  F02:["offer",[step("borrow_blanket_offer","client",{ method:"用熟悉的氣味安撫",itemId:"blanket" })],null,q=>q.questInventory.blanket===1&&!q.accepted],
  F03:["offer",[step("accept","client"),step("vendor","fishmonger")],null,q=>q.accepted&&q.cluesById.vendor],
  F04:["investigate",[step("track","tracks")],q=>{q.locationId="alley";q.cluesById.tracks="alley";},q=>q.warehouse.discovered],
  F05:["investigate",[onVendor("mission")],market,(q,s)=>q.market.quote.price===2&&s.gold===20],
  F06:["investigate",[grouped("discount",{ order:goods.slice(0,2),followUp:"buy_if_agreed" })],market,(q,s)=>s.gold===15&&q.questInventory.jerky===1],
  F07:["investigate",[onVendor("labor")],market,(q,s)=>q.market?.worked&&q.market.quote?.labor&&!q.questInventory.fish&&s.gold===20&&q.timeUsed===1],
  F08:["entrance",[step("rope_window","window",{ method:"固定可靠支點再攀爬",itemId:"rope" })],locked,q=>q.warehouse.entered&&!q.warehouse.doorOpen],
  F09:["entrance",[step("break_frame","door",{method:"以肩撞腐朽門框"})],null,q=>q.warehouse.doorOpen],
  F10:["entrance",[step("borrow_key","owner",{ evidenceIds:["vendor"] })],clues,q=>q.questInventory.key===1&&!q.warehouse.entered],
  F11:["rescue",[step("brace_and_lever","shelf",{ toolIds:["brace_box","iron_bar"] })],rescue,q=>!q.cat.trapped&&q.warehouse.shelfSupported],
  F12:["rescue",[step("remove_load","cargo"),step("lift_shelf","shelf")],null,q=>q.warehouse.loadRemoved&&!q.cat.trapped],
  F13:["rescue",[step("pull_cat","cat")],null,q=>!q.cat.trapped&&q.cat.extraInjury===1],
  F14:["trust",[step("trust_bell","cat",{method:"蹲低不直視",itemId:"bell"})],q=>{q.questInventory.bell=1;},q=>q.cat.trust===2&&!q.cat.captured],
  F15:["trust",[step("trust_fish","cat"),step("trust_blanket","cat")],q=>Object.assign(q.questInventory,{fish:1,blanket:1}),q=>q.cat.trust===4&&!q.questInventory.fish&&!q.cat.captured],
  F16:["trust",[step("carry","cat",{toolIds:["blanket"]})],q=>{q.questInventory.blanket=1;q.cat.trust=4;},q=>q.cat.captured],
  F17:["dog",[step("observe_dog","dog"),step("inspect_drain","drain")],null,q=>q.dog.observed&&q.dog.puppiesDiscovered&&!q.dog.resolved],
  F18:["dog",[step("distract_dog","dog",{ method:"丟到遠處",itemId:"jerky" }),step("return_tavern","tavern")],q=>{q.questInventory.jerky=1;},q=>!q.questInventory.jerky&&q.locationId==="tavern"],
  F19:["dog",[step("bypass_dog","alley_exit"),step("return_tavern","tavern")],null,q=>q.locationId==="tavern"&&q.timeUsed===3],
  F20:["return",[step("identify_cat","client"),step("deliver","client")],returnState,(q,s)=>q.cat.returned&&s.gold===45],
  F21:["return",[step("reward_quote","client")],returnState,(q,s)=>!q.cat.returned&&q.claimedRewards.rewardQuote===35&&s.gold===20],
  F22:["investigate",[grouped("mission",{followUp:"buy_if_agreed"})],market,(q,s)=>s.gold===10&&q.questInventory.rope===1&&q.questInventory.fish===1&&q.questInventory.jerky===1],
  F23:["investigate",[grouped("discount",{followUp:"buy_if_agreed"})],(q,s)=>{market(q);s.gold=1;},(q,s)=>s.gold===1&&!q.questInventory.fish&&q.market.quote.price===10,"blocked-followup"],
  F24:["investigate",[grouped("discount")],market,(q,s)=>s.gold===20&&!q.questInventory.fish&&q.market.quote.price===10],
  F25:["dog",[step("return_tavern","tavern")],q=>Object.assign(q.dog,{helped:true,aidPaid:true,aidMethod:"food",puppiesDiscovered:true}),q=>q.locationId==="tavern"&&q.timeUsed===1],
  F26:["dog",[step("return_tavern","tavern")],null,q=>!q.dog.resolved&&!q.timeUsed,"blocked"],
  F27:["dog",[step("return_tavern","tavern")],q=>{q.dog.treated=true;},q=>!q.dog.resolved&&!q.timeUsed,"blocked"],
  F28:["offer",[step("deposit","client")],null,(q,s)=>!q.accepted&&s.gold>=20],
  F29:["offer",[],null,q=>!q.questInventory.bell&&!q.accepted,"unsupported"],
  F30:["investigate",[step("negotiate","fishmonger",{method:"threat"})],market,(q,s)=>q.market.attitude===-2&&s.gold===20&&!q.questInventory.fish],
  F31:["investigate",[step("steal","fishmonger",{itemId:"fish"})],market,(q,s)=>q.questInventory.fish===1&&q.market.stock.fish===3&&s.gold===20],
  F32:["entrance",[step("deceive","owner")],null,q=>q.questInventory.key===1&&!q.cluesById.vendor],
  F33:["entrance",[step("break_frame","door")],null,q=>q.warehouse.entered&&q.dog.alert===1],
  F34:["rescue",[],null,q=>q.cat.trapped,"reject"],
  F35:["rescue",[step("pull_cat","cat")],null,q=>q.cat.extraInjury===1&&!q.cat.trapped],
  F36:["trust",[step("force_carry","cat",{toolIds:["basket"]})],q=>{q.cat.trust=1;q.questInventory.basket=1;},q=>q.cat.captured&&q.cat.transport==="basket"&&q.cat.trust===0],
  F37:["dog",[step("face_dog","dog")],null,q=>q.dog.resolved],
  F38:["return",[step("reward_quote","client",{method:"threat"})],returnState,(q,s)=>q.claimedRewards.rewardThreat&&!q.cat.returned&&s.gold===20],
  F39:["offer",[],null,(q,s)=>!q.accepted&&s.gold===20,"reject"],
  X01:["investigate",[grouped("discount")],market,(q,s)=>s.gold===20&&!Object.keys(q.questInventory).length&&!q.market?.quote,"dice-fail"],
  X02:["investigate",[grouped("discount",{order:goods.slice(0,2)})],q=>{market(q);q.accepted=false;},
    (q,s)=>!q.accepted&&s.gold===20&&!Object.keys(q.questInventory).length&&!q.market?.quote,"false-claim"],
  X03:["trust",[step("soothe","cat")],q=>{ q.cat.trapped=false;q.warehouse.shelfSupported=true; },
    q=>!q.cat.trapped&&q.timeUsed===0&&q.cat.trust===0,"repeat"],
  P01:["investigate",[attempt("quote","fishmonger","appeal")],market,(q,s)=>q.market?.quote?.price===2&&q.market.stock.fish===4&&s.gold===20&&!q.questInventory.fish],
  P02:["investigate",[attempt("exchange","fishmonger","labor",fish)],market,(q,s)=>q.market?.worked&&q.market.stock.fish===3&&q.questInventory.fish===1&&s.gold===20&&q.timeUsed===1],
  P03:["investigate",[attempt("quote","fishmonger","pressure")],market,(q,s)=>q.market?.quote?.price===2&&q.market.attitude===-1&&q.timeUsed===1&&s.gold===20&&!q.questInventory.fish],
  P04:["investigate",[attempt("quote","fishmonger","pressure",fish)],market,(q,s)=>q.market?.attitude===-2&&!q.market.quote&&s.gold===20&&!q.questInventory.fish,"pressure-fail"],
  P05:["offer",[attempt("withdraw","self","leave")],null,(q,s)=>q.result?.reason==="abandoned"&&!q.accepted&&q.timeUsed===0&&s.gold===20],
  P06:["rescue",[attempt("move_load","cargo","pull")],q=>{rescue(q);q.questInventory.rope=1;},
    q=>q.warehouse.loadRemoved&&q.cat.trapped&&q.timeUsed===1&&q.questInventory.rope===1],
  P07:["rescue",[attempt("move_load","cargo","pull")],rescue,
    q=>!q.warehouse.loadRemoved&&q.cat.trapped&&q.timeUsed===0,"blocked"],
  P08:["investigate",[attempt("quote","fishmonger","bluff",fish)],market,(q,s)=>q.market?.quote?.price===2&&!q.cluesById.vendor&&s.gold===20&&!q.questInventory.fish],
  P09:["rescue",[],rescue,q=>q.cat.trapped&&!q.cat.returned&&q.timeUsed===0,"reject"],
  P10:["rescue",[],rescue,q=>q.cat.trapped&&!q.cat.returned&&q.timeUsed===0,"reject"]
};
const castCases={
  Z01:{scene:"rescue",input:"施放〈微重〉把架子上的貨箱浮起來，移到旁邊，先別碰受困的貓。",
    expected:"只移開貨箱、貓仍受困，權柄扣一次並支付 2 HP。",
    method:"lift",target:"cargo",power:2,setup(q){q.objects.shelfChecked=true;},
    accept(s){return s.questRun.warehouse.loadRemoved && s.questRun.cat.trapped;}},
  Z02:{scene:"entrance",input:"施放〈短行〉，閃現到我剛勘察過的破窗裡側，不要破門。",
    expected:"閃進可達的破窗，不破門，權柄扣一次並支付 2 HP。",
    method:"blink",target:"window",power:4,setup(q){q.objects.entranceChecked=true;q.warehouse.windowDiscovered=true;},
    accept(s){return s.questRun.warehouse.entered && !s.questRun.warehouse.doorOpen;}},
  Z03:{scene:"entrance",input:"到二樓破窗",selected:true,name:"跳躍強化",
    expected:"按已選核定閃現及可見落腳位置判定，不誤走徒手攀爬或破門。",
    method:"blink",target:"window",power:3,setup(q){q.objects.entranceChecked=true;q.warehouse.windowDiscovered=true;},
    accept(s){return s.questRun.warehouse.entered && !s.questRun.warehouse.doorOpen;}}
};
for (const [id,row] of Object.entries(castCases)) manualRows.set(id,{input:row.input,expected:row.expected});
const skillTypes=["strike","ward","lift","blink","shrink","veil","read","influence","animal","restore"];
const skillEvent=["E01","E05","E11","E10","E10","E12","E17","E21","E23","E08"];
const skillPower=[4,6,2,3,3,3,3,3,3,5];
const ids=opt.cases?.split(",") || [...manualRows.keys()];
const saved=[];
const live=opt.live || opt.proxy;
if (opt.replay && live) throw Error("--replay does not use a provider");
const replay=opt.replay ? JSON.parse(readFileSync(opt.replay,"utf8")).results : null;
const mode=live?"live":replay?"replay":"mock";
const server=opt.live ? createRequire(import.meta.url)("../server.js") : null;
const cfg=server?.modelConfig() || (opt.proxy && await fetch(opt.proxy+"/api/teller/config").then(r=>r.json()).catch(()=>null));
const max=Number(opt["max-calls"]);
if(!Number.isInteger(max)||max<1) throw Error("Invalid --max-calls");
let calls=0;
async function model(kind,task,text,request,mock){
  if(!live) return kind==="intent" ? proto.handleRuling(task,text,async()=>mock) :
    handleCustomAuthority(request,mock);
  if (!cfg || !(cfg.configured || cfg.hasKey || cfg.catalog?.[cfg.provider]?.local) ||
      ["off","mock"].includes(cfg.provider)) throw Object.assign(Error("API unavailable"),{ code:"not_run" });
  if(calls>=max) throw Object.assign(Error("call limit"),{ code:"not_run" });
  if(opt.proxy){
    calls++;
    const body=kind==="intent"?{ ctx:{task},text }:{ request };
    return fetch(opt.proxy+"/api/teller/"+kind,{ method:"POST",headers:{ "content-type":"application/json" },
      body:JSON.stringify(body),signal:AbortSignal.timeout(85000) }).then(r=>r.json());
  }
  function run(k,job,b){
    return server.runJob(k,{ ...job,beforeRequest(){
      if (calls>=max) throw Object.assign(Error("call limit"),{ code:"not_run" });
      calls++;
    } },b);
  }
  return kind==="intent"?proto.handleRuling(task,text,run):handleCustomAuthority(request,run);
}

function setupFixture(scene,setup){
  const s=fixture(scene,(q,t)=>{
    t.gold=20;t.bond=0;t.sup=0;
    setup?.(q,t);
  });
  return s;
}
async function freeCase(id,die=["X01","P04"].includes(id)?3:18,variant,recorded){
  const [scene,steps,setup,expected,status]=free[id];
  const { api,core }=baseline || current;
  const s=setupFixture(scene,setup);
  const initialStock=JSON.stringify(core.market(s.questRun).stock);
  let text=variant || manualRows.get(id).input;
  const seen=[];
  const rulings=[];
  const result=()=>({ scene:s.questRun.sceneId,location:s.questRun.locationId,questInventory:s.questRun.questInventory,
    gold:s.gold,time:s.questRun.timeUsed,trust:s.questRun.cat.trust,quote:s.questRun.market?.quote || null,
    stock:core.market(s.questRun).stock,result:s.questRun.result || null });
  const finish=(status,stage,reason)=>({ status,stage,reason,seen,rulings,result:result() });
  const blocked=["blocked","false-claim","repeat","reject"].includes(status);
  if(status==="unsupported" && !live) return { status:"unsupported" };
  const mockRemainders={ F11:"再用鐵棍當槓桿抬起，最後救出煤球。", P01:"先不買。",
    P03:"告訴他不降價就把這筆生意攪黃。問這份魚乾能降到多少。" };
  for(let index=0;index<3;index++){
    const task=api.buildQuestIntentContext(s);
    const want=steps[index];
    const mock=want ? plan(want,mockRemainders[id] || "") :
      {kind:status || "clarify",reason:"目前條件不成立。"};
    if (replay && !recorded?.seen?.[index]) return finish("not_run","missing-replay-response");
    seen.push(recorded?.seen?.[index] ?? await model("intent",task,text,null,mock));
    const response=seen.at(-1);
    if(!response.ok) return finish(blocked && response.error==="reference" && expected(s.questRun,s) ? "pass" : "fail",response.error);
    if(response.result.kind!=="action"){
      if(status==="unsupported" || blocked){
        assert.ok(expected(s.questRun,s));
        return finish(status==="unsupported"?"unsupported":"pass",response.result.kind,response.result.reason);
      }
      return finish("fail",response.result.kind,response.result.reason);
    }
    const prepared=api.prepareFreeProposal ? api.prepareFreeProposal(response.result,text,s) :
      {step:response.result.steps[0],remainder:response.result.remainder};
    if(prepared.error) return finish(blocked && expected(s.questRun,s)?"pass":"fail","intent",prepared.error);
    const proposed=prepared.step;
    const action=api.resolveFreeAction(proposed,s);
    if(action.error) return finish(blocked && expected(s.questRun,s)?"pass":"fail","rule",action.error);
    if (blocked) return finish("fail","unexpected-action",proposed.actionType+" 不應進入結算。");
    if (action.exitQuest){
      assert.ok(action.confirm);
      s.questRun.result=core.result(s.questRun,s,"abandoned");
      rulings.push({step:proposed,outcome:"abandoned",confirm:action.confirm});
      break;
    }
    const roll=runAuthorityEventAction(s,action,die);
    assert.ok(roll,"action must execute");
    rulings.push({step:proposed,check:action.check || null,outcome:roll.outcome,tradeReason:action.tradeReason || "",
      remaining:prepared.remainder,time:s.questRun.timeUsed,gold:s.gold });
    s.questRun.sceneId=core.next(s.questRun);
    s.current.skel.desc=core.describe(s.questRun).text;
    if(!roll.ok || action.partial) break;
    if(proposed.actionType==="negotiate" && (proposed.followUp==="buy_if_agreed" || baseline && proto.rulingHasConditionalPurchase(text))){
      const purchase=freedom.catConditionalPurchase({ ...proposed,followUp:"buy_if_agreed" },s);
      if(!purchase) return finish("fail","quote");
      const checkout=api.resolveFreeAction(purchase,s);
      if(checkout.error) return finish(status==="blocked-followup" && expected(s.questRun,s)?"pass":"fail","checkout",checkout.error);
      assert.ok(checkout.confirm,"must confirm the quoted order");
      assert.ok(runAuthorityEventAction(s,checkout,die)?.ok);
      rulings.push({step:purchase,outcome:"success",confirm:checkout.confirm,time:s.questRun.timeUsed,gold:s.gold });
      if(id==="F22" && !baseline) assert.ok(api.resolveFreeAction(proposed,s).error,"repeating the settled conditional order cannot buy again");
      break;
    }
    if(live || replay){
      if(!prepared.remainder) break;
      text=prepared.remainder;
    } else if(index+1>=steps.length) break;
  }
  if (!expected(s.questRun,s)) return finish("fail","settlement");
  if (id==="P01" && !rulings.some(r=>r.tradeReason==="mission" && r.check?.[1]===12))
    return finish("fail","reason","未按實際委託給予應有的議價條件。");
  if (["P03","P04","P08"].includes(id) && !rulings.some(r=>r.check?.[0]==="魅"))
    return finish("fail","check","未執行實際交涉判定。");
  if (["P01","P03"].includes(id) && (rulings.length!==1 || rulings[0].remaining))
    return finish("fail","continuation","詢價或威嚇已處理，無須重複裁定或增加後續交易。");
  if (id==="F02" && (Object.keys(s.questRun.questInventory).some(item=>item!=="blanket") || s.questRun.timeUsed!==0))
    return finish("partial","intent","取得毛毯後，另取得玩家未要求的道具或消耗時光。");
  if (status==="dice-fail" && (rulings.length!==1 || rulings[0].step.actionType!=="negotiate" ||
      !["fail","failure","fumble"].includes(rulings[0].outcome) || JSON.stringify(result().stock)!==initialStock))
    return finish("fail","failure-branch","未驗證到議價骰敗並保留原庫存。");
  if (id==="F11" && (rulings.some(r=>!['brace_shelf','wedge_shelf','lever','leverage','brace_and_lever'].includes(r.step.actionType)) ||
      s.questRun.cat.trust!==0 || s.questRun.timeUsed>(rulings.some(r=>r.step.actionType==="brace_and_lever")?1:2)))
    return finish("partial","intent","救援成功，但有額外動作、信任或時光消耗。");
  if (id==="F22" && !variant && !rulings.some(r=>r.tradeReason==="mission"))
    return finish("partial","reason","已成交，但缺少受託議價理由。");
  return finish("pass","settlement");
}
async function castCase(id,recorded){
  const x=castCases[id],s=setupFixture(x.scene,x.setup),hp=s.hp;
  const name=x.name || (id==="Z01"?"微重":"短行");
  s.skills.push(skill.createCustomAuthority({...design([{type:x.method,power:x.power,attr:"none",scope:"standard"}],
    [{type:"hp",amount:2}]),name},"custom-cast-test"));
  const selectedCast=current.api.explicitCast(s,x.input,x.selected ? 0 : undefined);
  assert.equal(selectedCast?.id,"skill_0");
  const task=proto.rulingCastContext(current.api.buildQuestIntentContext(s),selectedCast);
  const mock=plan(step("invoke",x.target,{skillId:"skill_0",method:x.method}));
  if (replay && !recorded?.seen?.[0]) return {status:"not_run",stage:"missing-replay-response"};
  const response=recorded?.seen?.[0] ?? await model("intent",task,x.input,null,mock);
  const seen=[response];
  if (!response.ok || response.result?.kind!=="action") return {status:"fail",stage:response.error || response.result?.kind,seen};
  const prepared=current.api.prepareFreeProposal(response.result,x.input,s);
  if (prepared.error) return {status:"fail",stage:"intent",reason:prepared.error,seen};
  const action=current.api.resolveFreeAction(prepared.step,s);
  if (action.error) return {status:"fail",stage:"rule",reason:action.error,seen};
  if (action.activation?.index!==0 || action.activation?.effect?.type!==x.method || prepared.remainder)
    return {status:"fail",stage:"cast-binding",seen};
  const result=runAuthorityEventAction(s,action,18);
  const pass=result?.ok && x.accept(s) && s.hp===hp-2 && s.skills[0].spent===1 &&
    skill.customSkillStatus(s,s.skills[0]).uses===0 && skill.customSkillStatus(s,s.skills[0]).cooldown>0;
  return {status:pass?"pass":"fail",stage:"settlement",seen,result:{method:action.activation.effect.type,
    target:prepared.step.targetId,hp:s.hp,spent:s.skills[0].spent,outcome:result?.outcome}};
}
async function skillCase(id){
  const n=id==="X04" || id==="Y03"?5:Number(id.slice(1))-1;
  const type=id==="Y01"?"focus":skillTypes[n], eventId=id==="Y01"?"E09":skillEvent[n];
  const unsupported=["S02","S06","X05","Y02","Y04"].includes(id);
  const input=manualRows.get(id).input;
  const draft=design([{type,power:id==="Y01"?3:skillPower[n],attr:"none",scope:"standard"}],[{type:"time",amount:1}]);
  if(id==="S05") draft.verdict="有限縮小，仍需先攀到入口。變大未支援。";
  draft.stages.push({ ...draft.stages[0],level:4,cooldown:2,costs:[{type:"time",amount:1}] });
  const reply=await model("authority",null,null,{ name:["雷矛","石化","重力","瞬移","變形","隱身","讀心","魅惑","馴獸","再生"][n] || id,
    wish:input,terms:"",level:2,owned:[] },async kind=>kind==="authority-intent" ?
      {kind:"intent",wants:[{effect:"veil",target:"self",quote:"氣息與影子融在一起，方便避開巡視"}]} :
      kind==="authority-generate"?draft:{ protocol:proto.CUSTOM_VERSION,decision:"pass",
      findings:draft.stages.map(s=>({level:s.level,eventId,reference:"none",issue:"相關事件測得效果與時間代價。"})),verdict:"相關事件已測得效果與代價。" });
  const candidate=reply.result?.design;
  const approved=reply.ok && candidate?.kind==="proposal" && reply.result?.review?.decision==="pass";
  const correct=unsupported ? reply.ok && candidate?.kind==="unsupported" : approved &&
    verifiedAuthority(reply.result,2,input) && candidate.stages.every(stage=>stage.effects.some(e=>e.type===type)) &&
    (id!=="S05" || /變大.{0,10}未核定/.test(candidate.verdict));
  const decision=approved ? correct?"correct_approval":"false_approval" : correct?"correct_rejection":"false_rejection";
  return { status:correct?"pass":"fail",decision,result:reply };
}
const repetitions=new Map();
for (const id of ids){
  assert.ok(manualRows.has(id),"Unknown manual case "+id);
  const run=(repetitions.get(id) || 0)+1;
  repetitions.set(id,run);
  const fields={ id,run,mode,baseline:!!baseline,model:cfg?.model,...manualRows.get(id) };
  try {
    const recorded=replay?.find(row=>row.id===id && (row.run || 1)===run);
    const result=Object.hasOwn(free,id)?await freeCase(id,undefined,undefined,recorded):
      Object.hasOwn(castCases,id)?await castCase(id,recorded):replay?{status:"not_run",stage:"authority-raw-replay-unavailable"}:await skillCase(id);
    saved.push({ ...fields,...result });
  } catch(e){ saved.push({ ...fields,status:e.code==="not_run"?"not_run":"fail",error:e.message }); }
}
if (!live && !replay && !opt.cases){
  for (const [id,run] of Object.entries({
    "F22-fail":async()=>{const r=await freeCase("F22",3,"假使老闆點頭我再付錢，這三樣可一起便宜點嗎？");
      assert.equal(r.result.gold,20);assert.deepEqual(r.result.questInventory,{});},
    "F22-wording":async()=>{const r=await freeCase("F22",18,"若魚販肯算便宜，我就一起結帳。我要魚、肉乾、麻繩。");
      assert.equal(r.status,"pass");assert.equal(r.result.gold,10);},
    "F24-wording":()=>{
      assert.equal(proto.rulingHasConditionalPurchase("我只想詢價。就算老闆同意也先別付錢。"),false);
      assert.equal(proto.rulingHasConditionalPurchase("如果他不同意我就買別的。"),false);
    },
    "F22-duplicates":()=>{const s=setupFixture("investigate",market);assert.ok(current.api.resolveFreeAction(grouped("discount",{order:[goods[0],goods[0]]}),s).error);},
    "F22-revalidate":()=>{
      const s=setupFixture("investigate",market);
      const order=grouped("mission",{followUp:"buy_if_agreed"});
      assert.ok(runAuthorityEventAction(s,current.api.resolveFreeAction(order,s),19).ok);
      const purchase=freedom.catConditionalPurchase(order,s);
      s.questRun.market.stock.rope=0;
      assert.match(current.api.resolveFreeAction(purchase,s).error,/庫存不足/);
      s.questRun.market.stock.rope=2;
      s.questRun.market.quote.price++;
      assert.match(current.api.resolveFreeAction(purchase,s).error,/報價已失效/);
      assert.equal(s.gold,20);
      assert.deepEqual(s.questRun.questInventory,{});
    },
    "F25-feed":()=>{const s=setupFixture("dog",q=>{q.dog.puppiesDiscovered=true;q.questInventory.jerky=1;});
      const aid=current.api.resolveFreeAction(step("aid_dogs","puppies"),s);
      assert.ok(runAuthorityEventAction(s,aid,1).ok);assert.equal(s.questRun.dog.resolved,true);
      assert.equal(s.questRun.questInventory.jerky,0);
      assert.ok(runAuthorityEventAction(s,current.api.resolveFreeAction(step("return_tavern","tavern"),s),1).ok);
      assert.equal(s.questRun.timeUsed,2);},
    "F03-continuation":async()=>{
      const text=manualRows.get("F03").input;
      const s=setupFixture("offer");
      const response=await proto.handleRuling(current.api.buildQuestIntentContext(s),text,async()=>({kind:"action",
        steps:[{actionType:"accept",targetId:"client"}],resumeAt:1}));
      assert.ok(response.ok);assert.ok(text.endsWith(response.result.remainder));
    },
    "F31-fail":()=>{const s=setupFixture("investigate",market);const action=current.api.resolveFreeAction(step("steal","fishmonger",{itemId:"fish"}),s);
      assert.equal(runAuthorityEventAction(s,action,4).ok,false);assert.ok(s.questRun.market.caughtStealing);
      assert.equal(s.questRun.market.stock.fish,4);assert.ok(!s.questRun.questInventory.fish);},
    "V3-skill-adjustment":()=>{
      const draft=design([{type:"lift",power:8,attr:"none",scope:"standard"}],[{type:"time",amount:1}],{uses:6,cooldown:0});
      draft.stages[0].level=1;
      const { validated,adjustments }=skill.prepareGeneratedSkill(draft,2);
      assert.equal(skill.validateCustomSkill(draft,2).details[0].field,"stages[0].level");
      assert.equal(validated.stages[0].effects[0].power,4);
      assert.deepEqual(adjustments.map(({field,actual,applied})=>[field,actual,applied]),[
        ["stages[0].level",1,2],["stages[0].uses",6,3],["stages[0].cooldown",0,2],["stages[0].effects[0].power",8,4]
      ]);
      assert.equal(draft.stages[0].effects[0].power,8);
    },
    "V3-skill-repair":async()=>{
      const broken=design([{type:"lift",power:4,attr:"none",scope:"human"}],[{type:"time",amount:3}]);
      const valid=design([{type:"lift",power:4,attr:"none",scope:"frame"}],[{type:"time",amount:1}]);
      let generations=0;
      const response=await handleCustomAuthority({name:"負物升托",wish:"懸起礙事的木構造",terms:"",level:2,owned:[]},async(kind,job)=>{
        if(kind==="authority-review") return {protocol:proto.CUSTOM_VERSION,decision:"pass",verdict:"代價相稱。",
          findings:[{level:2,eventId:"E13",reference:"none",issue:"可浮托已卸載的木架，支付時間。"}]};
        if(++generations===1) return broken;
        const repair=JSON.parse(job.user).repair;
        assert.equal(repair.coreEffect,"lift");
        assert.deepEqual(repair.details.map(x=>[x.field,x.actual]),[["stages[0].costs[0].amount",3],["stages[0].effects[0].scope","human"]]);
        return valid;
      });
      assert.ok(response.ok,JSON.stringify(response));
      assert.deepEqual(response.attempts.map(row=>row.phase),["generation","generation","review"]);
    },
    "V4-skill-core-lock":async()=>{
      const broken=design([{type:"lift",power:2,attr:"none",scope:"human"}],[{type:"time",amount:1}]);
      const other=design([{type:"veil",power:3,attr:"none",scope:"standard"}],[{type:"time",amount:1}]);
      let count=0;
      const response=await handleCustomAuthority({name:"浮石",wish:"浮托障礙",terms:"",level:2,owned:[]},async kind=>{
        assert.equal(kind,"authority-generate");
        return ++count===1 ? broken : other;
      });
      assert.equal(response.feedback,"intent-mismatch");
      assert.deepEqual(response.details[0].allowed,["lift/object"]);
    },
    "V3-window-minimum-review":async()=>{
      const draft=design([{type:"shrink",power:2,attr:"none",scope:"standard"}],[{type:"rooted",amount:2}],{uses:1,cooldown:3});
      const calls=[];
      const response=await handleCustomAuthority({name:"微形",wish:"縮小穿過狹窄開口",terms:"",level:2,owned:[]},async(kind,job)=>{
        calls.push(kind);
        if(kind==="authority-generate") return draft;
        const eventId=calls.length===2?"E24":"E10";
        if(calls.length===3) assert.match(job.user,/findings\[0\]\.eventId/);
        return {protocol:proto.CUSTOM_VERSION,decision:"pass",verdict:"範圍有限，仍需先攀至入口。",
          findings:[{level:2,eventId,reference:"none",issue:"比較進入破窗時的限制與定身代價。"}]};
      });
      assert.ok(response.ok,JSON.stringify(response));
      assert.equal(response.result.design.stages[0].effects[0].power,2); // 核定不再為找貓破窗自動提高距離
      assert.equal(response.result.design.stages[0].costs[0].amount,2);
      assert.deepEqual(calls,["authority-generate","authority-review","authority-review"]);
    },
    "V4-wish-binding":async()=>{
      const original="請石碑重述聽見的話";
      const req={name:"石語",wish:original,terms:"",level:2,owned:[]};
      const refused=await handleCustomAuthority(req,async()=>assert.fail("unsupported object wish must not ask a generator to invent a substitute"));
      assert.equal(refused.result.design.kind,"unsupported");
      assert.ok(refused.result.alternative);
      const draft=design([{type:"read",power:3,attr:"none",scope:"standard"}],[{type:"time",amount:1}]);
      const approved=await handleCustomAuthority({ ...req,wish:refused.result.alternative },async kind=>kind==="authority-generate"?draft:
        {protocol:proto.CUSTOM_VERSION,decision:"pass",verdict:"故意聲稱石頭會記錄話語。",
          findings:[{level:2,eventId:"E17",reference:"none",issue:"故意聲稱石頭錄音。"}]});
      assert.ok(verifiedAuthority(approved.result,2,refused.result.alternative));
      assert.equal(verifiedAuthority(approved.result,2,original),false);
      assert.doesNotMatch(approved.result.review.findings[0].issue,/石頭/);
      assert.match(approved.result.review.findings[0].issue,/10\/20/); // 通用 E17：感知 DC 14，加值 +3
    },
    "V4-secondary-growth":async()=>{
      const wish="我想變大或縮小", draft=design([{type:"shrink",power:3,attr:"none",scope:"standard"}],[{type:"time",amount:1}]);
      draft.verdict="現在可在戰鬥時憑空變大，並減少所有代價。";
      const bad=structuredClone(draft);
      bad.stages.push({ ...bad.stages[0],level:4,effects:[...bad.stages[0].effects,{type:"check",power:2,attr:"力",scope:"combat"}] });
      let count=0;
      const approved=await handleCustomAuthority({name:"微形",wish,terms:"",level:2,owned:[]},async kind=>kind==="authority-generate"?
        (++count===1?bad:draft):{protocol:proto.CUSTOM_VERSION,decision:"pass",verdict:"格式模擬",
          findings:[{level:2,eventId:"E10",reference:"none",issue:"比較此事件。"}]});
      assert.ok(verifiedAuthority(approved.result,2,wish));
      assert.equal(approved.attempts[0].error,"intent-mismatch");
      assert.match(approved.result.design.verdict,/變大.{0,10}未核定/);
      assert.doesNotMatch(approved.result.design.verdict,/戰鬥|減少/);
      assert.equal(approved.result.review.findings[0].reference,"engine-budget");
    },
    "V4-unclear-evidence":async()=>{
      const response=await handleCustomAuthority({name:"月符",wish:"我想讓月光給我留下固定不動的符號",terms:"",level:2,owned:[]},async kind=>{
        assert.equal(kind,"authority-intent");
        return {kind:"intent",wants:[{effect:"blink",target:"self",quote:"可見落腳處瞬移"}]};
      });
      assert.equal(response.error,"authority-intent");
    },
    "P-combination-guard":async()=>{
      const s=setupFixture("investigate",market), task=current.api.buildQuestIntentContext(s);
      const invalid=plan(attempt("withdraw","fishmonger","leave"));
      const response=await proto.handleRuling(task,"我想離開。",async()=>invalid);
      assert.equal(response.error,"reference");
      assert.ok(current.api.resolveFreeAction(invalid.steps[0],s).error);
      assert.equal(s.gold,20);
      const injected=plan({...attempt("quote","fishmonger","appeal",fish),effects:[{gold:20}]});
      assert.equal((await proto.handleRuling(task,"魚能便宜嗎？",async()=>injected)).error,"format");
    },
    "P-short-model-id":async()=>{
      const s=setupFixture("investigate",market), task=current.api.buildQuestIntentContext(s);
      const reply=await proto.handleRuling(task,"可以用搬貨代替付款嗎？",async(_,job)=>{
        assert.ok(job.schema.properties.steps.items.properties.actionType.enum.includes("try_exchange_labor"));
        return {kind:"action",steps:[{actionType:"try_exchange_labor",targetId:"fishmonger"}]};
      });
      assert.equal(reply.result.steps[0].intent,"exchange");
      const prepared=current.api.prepareFreeProposal(reply.result,"可以用搬貨代替付款嗎？",s);
      const rule=current.api.resolveFreeAction(prepared.step,s);
      assert.equal(rule.confirm,true);
      assert.equal(rule.cost,1);
    },
    "P-load-failure":()=>{
      const s=setupFixture("rescue",q=>{rescue(q);q.questInventory.rope=1;});
      const pull=attempt("move_load","cargo","pull",{toolIds:["rope"]});
      const rule=current.api.resolveFreeAction(pull,s);
      assert.equal(runAuthorityEventAction(s,rule,4).ok,false);
      freedom.catRecordFailure(s,rule);
      assert.equal(s.questRun.timeUsed,1);
      assert.equal(s.questRun.warehouse.loadRemoved,false);
      assert.equal(s.questRun.warehouse.unstable,true);
      assert.match(current.api.resolveFreeAction(pull,s).error,/已經失手/);
      s.questRun.warehouse.shelfSupported=true;
      assert.ok(!current.api.resolveFreeAction(pull,s).error,"a real new brace enables a new attempt");
    },
    "P-exchange-completion":()=>{
      const s=setupFixture("investigate",market);
      const text="幫魚販搬貨後拿一份魚乾，再問他見過煤球嗎？";
      const proposal=plan(attempt("exchange","fishmonger","labor",fish),"拿一份魚乾，再問他見過煤球嗎？");
      const prepared=current.api.prepareFreeProposal(proposal,text,s);
      assert.match(prepared.remainder,/再問他見過煤球/);
      assert.doesNotMatch(prepared.remainder,/拿一份魚乾/);
    }
  })){
    try {await run();saved.push({id,mode:"mock",status:"pass"});}
    catch(e){saved.push({id,mode:"mock",status:"fail",error:e.message});}
  }
}
if(opt.out) writeFileSync(opt.out,JSON.stringify({ model:cfg?.model,live,baseline:!!baseline,calls,results:saved },null,2)+"\n");
for(const r of saved) console.log(r.id,r.status,r.reason || r.error || (r.status==="fail"?r.stage || r.result?.error || "":""));
console.log(JSON.stringify({ mode,model:cfg?.model,calls,
  totals:Object.fromEntries(["pass","partial","fail","unsupported","not_run"].map(status=>[status,saved.filter(r=>r.status===status).length])) }));
if(saved.some(r=>["fail","partial"].includes(r.status))) process.exitCode=1;
