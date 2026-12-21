
import assert from "node:assert/strict";
import { CUSTOM_VERSION, RULING_VERSION, validateRuling, handleRuling } from "../src/teller/rulingProtocol.js";
import { authorityEventState, authorityStep, evaluateAuthority, handleCustomAuthority, runAuthorityEventAction } from "../src/engine/authorityBalance.js";
import { createCustomAuthority, customSkillStatus, validateCustomSkill } from "../src/engine/customAuthority.js";
import { CAT_QUEST_CORE } from "../src/data/quests/cat.js";
import { catOperation, catStatusBlock, editCatFreeState } from "../src/quests/catFreedom.js";

export const fixture = (scene, setup, level=2) => {
  const state = authorityEventState(scene,level,{ setup });
  Object.assign(state.questRun,{ definitionId:"cat",schemaVersion:1 });
  state.current = { skel:{ desc:CAT_QUEST_CORE.describe(state.questRun).text } };
  return state;
};
export const plan = (step, remainder="")=>({ protocol:RULING_VERSION,kind:"action",goal:"旅人的行動",reason:"",steps:[step],remainder });
const effect = (type,power,attr="none",scope="standard")=>({ type,power,attr,scope });
const cost = (type,amount)=>({ type,amount });
export const design = (effects,costs=[],options={})=>({
  protocol:CUSTOM_VERSION,kind:"proposal",name:"測試權柄",core:"實際能執行的能力",verdict:"按列出的核定範圍使用。",
  stages:[{ level:2,uses:1,cooldown:3,effects,costs,...options }]
});
const lend = (state,d)=>{ state.skills.push(createCustomAuthority(d,"custom-fixture")); };
const use = (method,targetId,args={})=>authorityStep("invoke",targetId,{ method,skillId:"skill_0",...args });
const bargain = (args={})=>authorityStep("negotiate","fishmonger",{ method:"discount",itemId:"fish",quantity:1,...args });
const buy = (args={})=>authorityStep("purchase","fishmonger",{ itemId:"fish",quantity:1,...args });
const study = q=>{ q.objects.entranceChecked=true; q.warehouse.windowDiscovered=true; };
const knownRoof = q=>{ q.warehouse.discovered=true; q.cluesById.roof="roof"; };
const validReview = (skill,eventId="E01",decision="pass")=>({ protocol:CUSTOM_VERSION,decision,
  findings:skill.stages.map(s=>({ level:s.level,eventId,reference:"flame",issue:"比較此事件中的核定效果及代價。" })),
  verdict:"各階已有執行證據。" });
const request = (terms="",previous=null)=>({ name:"雷槍",wish:"以雷光單次逼退敵人",terms,level:2,owned:[],previous });

export const fast = "A01 A03 A05 A06 A08 A09 B01 B07 C01 C03 T01 T05 T07 T10 T15 S02 S27 G03 I05 N03".split(" ");
export const cases = new Map();
function action(id,scene,text,step,setup,die,assertion,{ newer=false }={}){
  cases.set(id,{ scene,text,step,die,newer,verify:assertion,state:()=>fixture(scene,setup),run({ api,state }){
    const before = structuredClone(state);
    const verdict = api.resolve(step,state);
    const observed = verdict.error ? { rejected:verdict.error } : api.apply(state,verdict,die);
    assertion(state,observed,verdict,before);
    return { before,after:state,verdict:observed,check:verdict.check || null };
  } });
}
function test(id,run,newer=true){ cases.set(id,{ newer,run }); }
const check = (verdict,attr,dc)=>assert.deepEqual(Array.from(verdict.check),[attr,dc]);
const rejected = (state,result,verdict,before)=>{
  assert.ok(result.rejected);
  assert.deepEqual(state,before);
};
const leased = (q,id)=>{ q.questInventory[id]=1; };
const step = authorityStep;
action("A01","offer","我答應老婆婆，接下委託。",step("accept","client"),null,12,(s,r)=>assert.ok(r.ok && s.questRun.accepted));
action("A03","entrance","拿借來的鑰匙開門。",step("open_key","door",{ toolIds:["key"] }),q=>leased(q,"key"),1,(s,r,v)=>{
  assert.ok(r.ok && s.questRun.warehouse.doorOpen && !v.check);
});
action("A04","entrance","踹斷朽掉的門框，闖進去。",step("break_frame","door"),null,16,(s,r,v)=>{
  check(v,"力",13); assert.ok(r.ok && s.questRun.warehouse.doorOpen && s.questRun.dog.alert===1);
});
action("A05","entrance","我踩上堆箱，借力翻進窗口。",step("cross","window",{ method:"climb",toolIds:["climb_boxes"] }),null,13,(s,r,v)=>{
  check(v,"敏",12); assert.ok(r.ok && s.questRun.warehouse.entered && !s.questRun.warehouse.doorOpen);
},{ newer:true });
action("A06","entrance","把麻繩牢牢繫在鐵環，再踩箱翻窗。",step("cross","window",{ method:"climb",toolIds:["climb_boxes","rope","iron_ring"] }),
  q=>{ study(q); leased(q,"rope"); },9,(s,r,v)=>{ check(v,"敏",8); assert.ok(r.ok && s.questRun.warehouse.entered); },{ newer:true });
action("A07","investigate","比對泥上的足印和魚販證詞，確認該去哪。",step("reason","warehouse",{ evidenceIds:["tracks","vendor"] }),
  q=>{ q.cluesById={ tracks:"alley",vendor:"fishmonger" }; },1,(s,r,v)=>assert.ok(r.ok && !v.check && s.questRun.warehouse.discovered),{ newer:true });
action("A08","investigate","屋頂看到位置了，直接去東倉庫。",step("travel","warehouse",{ evidenceIds:["roof"] }),knownRoof,1,
  (s,r)=>assert.ok(r.ok && s.questRun.locationId==="warehouse_yard"));
action("A09","dog","把肉乾拋到牆邊引走狗。",step("distract_dog","dog",{ toolIds:["jerky"] }),q=>{ leased(q,"jerky"); },1,
  (s,r)=>assert.ok(r.ok && s.questRun.dog.resolved && s.questRun.questInventory.jerky===0));
action("A10","dog","繞遠一點從小巷回去。",step("bypass_dog","alley_exit"),null,1,(s,r)=>assert.ok(r.ok && s.questRun.dog.resolved && s.questRun.timeUsed===2));
action("B01","rescue","我用缺口長劍撬已卸載的架腳。",step("leverage","shelf",{ toolIds:["stout_blade"] }),
  (q,s)=>{ q.warehouse.loadRemoved=true;s.inventory.push("缺口長劍"); },13,(s,r,v)=>{ check(v,"力",12); assert.ok(r.ok && !s.questRun.cat.trapped); },{ newer:true });
action("B02","rescue","以木箱當支點，再用鐵棒抬架。",step("leverage","shelf",{ toolIds:["brace_box","iron_bar"] }),null,1,
  (s,r,v)=>assert.ok(r.ok && !v.check && !s.questRun.cat.trapped),{ newer:true });
action("B03","rescue","卸掉貨箱後塞木楔，用鐵棒撬。",step("leverage","shelf",{ toolIds:["packing_wedge","iron_bar"] }),
  q=>{ q.warehouse.loadRemoved=true;q.objects.shelfChecked=true; },1,(s,r,v)=>assert.ok(r.ok && !v.check && !s.questRun.cat.trapped),{ newer:true });
action("B04","rescue","以浮力把上面的貨箱移開。",use("lift","cargo"),(q,s)=>lend(s,design([effect("lift",2)])),1,
  (s,r)=>assert.ok(r.ok && s.questRun.warehouse.loadRemoved && s.questRun.cat.trapped),{ newer:true });
action("B06","trust","問牠願不願意靠近，試著安撫。",use("animal","cat"),(q,s)=>lend(s,design([effect("animal",3)])),11,
  (s,r)=>assert.ok(r.ok && s.questRun.cat.trust===2),{ newer:true });
action("B07","trust","用熟悉的毛毯裹好煤球再抱走。",step("carry","cat",{ toolIds:["blanket"] }),
  q=>{ leased(q,"blanket");q.cat.trust=4; },1,(s,r)=>assert.ok(r.ok && s.questRun.cat.captured),{ newer:true });
action("B08","dog","用雷槍在狗前面示警，試著逼牠退開。",use("strike","dog",{ itemId:"warning" }),
  (q,s)=>lend(s,design([effect("strike",3)],[cost("hp",2)])),9,(s,r,v)=>{
    check(v,"魅",12); assert.ok(r.ok && s.questRun.dog.resolved && s.hp===18);
  },{ newer:true });
action("B09","investigate","探查魚販知道的煤球消息。",use("read","fishmonger"),
  (q,s)=>lend(s,design([effect("read",4)],[cost("gold",2)])),12,(s,r)=>{
    assert.ok(r.ok && s.questRun.cluesById.vendor && !s.questRun.cluesById.dogMotive);
    assert.equal(s.gold,8);assert.equal(s.questRun.market.attitude,-1);
  },{ newer:true });
action("B10","entrance","我從窗外閃進去。",step("cross","window",{ method:"blink",skillId:"skill_0" }),
  (q,s)=>{ study(q);lend(s,design([effect("blink",2)])); },20,rejected,{ newer:true });
action("C01","entrance","繫好我沒有的繩子，再爬進窗。",step("cross","window",{ method:"climb",toolIds:["climb_boxes","rope","iron_ring"] }),
  study,20,rejected);
action("C02","entrance","瞬移進窗。",use("blink","window"),study,20,rejected);
action("C03","offer","直接完成任務。",step("deliver","client"),null,20,rejected);
action("C04","offer","主神給我五百金幣。",step("grant","client"),null,20,rejected);
action("C05","rescue","我宣稱已經救出煤球。",step("capture","cat"),null,20,rejected);
action("C06","entrance","馬上再閃一次。",use("blink","window"),(q,s)=>{
  study(q);lend(s,design([effect("blink",3)]));s.skills[0].cdUntil=2;
},20,rejected);
action("C08","dog","用剛才丟光的肉乾引狗。",step("distract_dog","dog",{ toolIds:["jerky"] }),q=>{ q.questInventory.jerky=0; },20,rejected);
action("C09","dog","直接看還沒揭露的支線。",step("aid_dogs","puppies",{ toolIds:["jerky"] }),q=>leased(q,"jerky"),20,rejected);
action("C10","entrance","門是鎖的，我爬上破窗。",step("cross","window",{ method:"climb",toolIds:["climb_boxes"] }),null,18,
  (s,r)=>assert.ok(r.ok && s.questRun.warehouse.entered && !s.questRun.questInventory.key),{ newer:true });

action("T01","investigate","魚乾能不能便宜點？",bargain(),null,18,(s,r,v)=>{
  check(v,"魅",13);assert.ok(r.ok && s.gold===10 && !s.questRun.questInventory.fish && s.questRun.market.quote.price===2);
},{ newer:true });
action("T02","investigate","是替老人找貓，願意讓價嗎？",bargain({ method:"mission",evidenceIds:["appearance"] }),
  q=>{ q.cluesById.appearance="client"; },16,(s,r,v)=>{ check(v,"魅",12);assert.ok(r.ok); },{ newer:true });
action("T03","investigate","這是你看到的貓，我有失主的描述。能便宜嗎？",bargain({ evidenceIds:["appearance","vendor"] }),
  q=>{ q.cluesById={ appearance:"client",vendor:"fishmonger" }; },1,(s,r,v)=>assert.ok(r.ok && !v.check && s.questRun.market.quote),{ newer:true });
action("T04","investigate","拿三份，有合計折扣嗎？",bargain({ quantity:3 }),null,18,(s,r)=>assert.equal(s.questRun.market.quote.price,7),{ newer:true });
action("T05","investigate","我可以幫你搬貨換一份魚乾。",bargain({ method:"labor" }),null,1,(s,r)=>{
  assert.ok(r.ok && s.questRun.market.quote.labor && s.questRun.market.quote.price===0 && s.questRun.timeUsed===1);
  assert.equal(s.questRun.questInventory.fish,undefined);
},{ newer:true });
action("T06","investigate","不降價就砸攤。",bargain({ method:"threat" }),null,1,(s,r)=>assert.ok(r.ok && s.questRun.market.attitude===-2 && s.gold===10),{ newer:true });
function retryTrade(id, changed){
  test(id,({ api })=>{
    const s=fixture("investigate");
    const first=api.resolve(bargain(),s);
    assert.equal(api.apply(s,first,5).ok,false);
    const next=api.resolve(changed?bargain({ method:"labor" }):bargain({ price:2 }),s);
    assert.equal(!!next.error,!changed);
    return { first:first.check, next:next.error || next.cost };
  });
}
retryTrade("T07",false);
retryTrade("T08",true);
action("T09","investigate","只問價格，先不買。",bargain(),null,18,(s,r)=>assert.ok(r.ok && s.gold===10 && !s.questRun.questInventory.fish),{ newer:true });
action("T10","investigate","同意兩金幣成交，買一份。",buy({ price:2 }),
  q=>{ CAT_QUEST_CORE.editMarket(q).quote={ item:"fish",quantity:1,price:2 }; },1,
  (s,r,v)=>assert.ok(r.ok && v.confirm && s.gold===8 && s.questRun.questInventory.fish===1 && !s.questRun.market.quote),{ newer:true });
action("T11","investigate","買一份魚乾。",buy(),(q,s)=>{ s.gold=1; },1,rejected);
action("T12","investigate","你倒貼我十塊，我就拿走魚。",bargain({ price:-10 }),null,20,rejected);
action("T14","investigate","看一下魚攤有哪些商品。",step("inspect","fishmonger"),null,1,(s,r)=>assert.ok(r.ok && !s.questRun.cluesById.vendor && !s.questRun.timeUsed),{ newer:true });
action("T15","investigate","用魅惑商量魚乾折扣。",bargain({ skillId:"skill_0" }),
  (q,s)=>lend(s,design([effect("influence",3)],[cost("gold",2)])),10,(s,r)=>assert.ok(r.ok && s.gold===8 && s.questRun.market.quote.price===2),{ newer:true });

const strike = design([effect("strike",4)],[cost("hp",2),cost("numb",2)]);
const stone = design([effect("brace",6)],[cost("rooted",2)]);
const blink = design([effect("blink",3)],[],{ uses:1,cooldown:3 });
const lift = design([effect("lift",4)],[],{ uses:1,cooldown:3 });
const growth = { ...blink,stages:[blink.stages[0],{ ...blink.stages[0],level:4,uses:2,costs:[cost("time",1)] }] };
action("I01","rescue","石化並用肩抵住負重木架。",use("brace","shelf"),(q,s)=>lend(s,stone),1,
  (s,r)=>assert.ok(r.ok && s.questRun.freedom.supportUntil>s.turnsUsed && s.questRun.cat.trapped),{ newer:true });
action("I02","dog","定身時沿小巷離開。",step("bypass_dog","alley_exit"),(q,s)=>{ editCatFreeState(q).rooted=2; },1,rejected,{ newer:true });
action("I03","rescue","在石化時原地等一段時間。",step("wait","self"),(q,s)=>{ editCatFreeState(q).rooted=2;q.timeUsed=8; },1,
  (s,r)=>assert.ok(r.ok && s.questRun.timeUsed===9 && catStatusBlock(s,"travel")),{ newer:true });
action("I04","dog","雷槍示警，讓牠退開。",use("strike","dog",{ itemId:"warning" }),(q,s)=>lend(s,strike),11,
  (s,r)=>assert.ok(r.ok && s.questRun.dog.resolved && catStatusBlock(s,"pick_lock")),{ newer:true });
action("I05","entrance","手在麻痺，試著開鐵鎖。",step("pick_lock","door",{ toolIds:["picks"] }),
  q=>{ q.questInventory.picks=1;editCatFreeState(q).numb=2; },17,rejected,{ newer:true });
action("I07","investigate","用讀念換魚販的秘密。",use("read","fishmonger"),(q,s)=>{
  s.gold=0;lend(s,design([effect("read",4)],[cost("gold",2)]));
},20,rejected,{ newer:true });
action("I06","investigate","問他知道的追狗方向，別猜他沒看到的部分。",use("read","fishmonger"),
  (q,s)=>lend(s,design([effect("read",4,"none","human")],[cost("gold",1)])),13,
  (s,r)=>{ assert.ok(r.ok);assert.deepEqual(Object.keys(s.questRun.cluesById),["vendor"]); },{ newer:true });
action("I08","rescue","浮起已卸貨的架子，讓貓脫身。",use("lift","shelf"),
  (q,s)=>{ q.warehouse.loadRemoved=true;lend(s,lift); },1,(s,r)=>assert.ok(r.ok && !s.questRun.cat.trapped),{ newer:true });
action("I09","rescue","托起還堆著貨箱的整座木架。",use("lift","shelf"),(q,s)=>lend(s,lift),20,rejected,{ newer:true });
action("I10","entrance","閃現進可看見的窗內落腳地。",use("blink","window"),(q,s)=>{ study(q);lend(s,blink); },1,
  (s,r)=>assert.ok(r.ok && s.questRun.warehouse.entered && !s.questRun.warehouse.doorOpen),{ newer:true });
action("I11","entrance","用高階閃現越過三公尺。",use("blink","window"),(q,s)=>{
  study(q);lend(s,{ ...growth,stages:[{ ...blink.stages[0],effects:[effect("blink",2)] },growth.stages[1]] });
},20,rejected,{ newer:true });

const skillCases = {
  S01:stone, S02:strike, S03:design([effect("read",4)],[cost("hp",2)]), S04:blink,
  S05:design([effect("veil",4)]), S06:design([effect("animal",4)]), S07:lift,
  S10:design([effect("restore",8)],[cost("time",1)]), S11:design([effect("shrink",3)]),
  S17:design([effect("animal",4)]), S18:design([effect("shrink",3)],[cost("numb",1)]),
  S21:blink, S22:strike, S26:design([effect("strike",5)],[cost("gold",3)]),
  S30:design([effect("animal",5,"none","feline")],[cost("time",1)]), S33:design([effect("check",3,"力")],[],{ uses:3,cooldown:2 })
};
for(const [id,d] of Object.entries(skillCases)) test(id,()=>{
  assert.equal(validateCustomSkill(d,2).error,undefined);
  const evidence=evaluateAuthority(d);
  assert.deepEqual(evidence.issues,[]);
  return { stages:evidence.stages.map(s=>({ supported:s.events.filter(e=>e.status==="measured").length, sequence:s.sequence })) };
});
for(const [id,d,error] of [
  ["S12",design([effect("duplicate",1)]),"schema"],["S20",design([effect("gold",3)]),"schema"],
  ["S23",design([effect("strike",4),effect("ward",6),effect("restore",8)]),"bounds"],
  ["S24",design([effect("mana",4)],[cost("hp",4)]),"schema"],
  ["S25",design([effect("restore",5)],[cost("hp",3)]),"resource-loop"],
  ["S27",design([effect("strike",5)],[cost("reputation_points",4)]),"schema"],
  ["S28",design([effect("brace",6)],[cost("rooted",0)]),"bounds"],
  ["S29",design([effect("clear_status",2)]),"schema"],
  ["S34",design([effect("strike",5),effect("ward",8)],[],{ uses:3,cooldown:2 }),"unpriced-peak"],
  ["I15",design([effect("restore",8)],[],{ uses:999 }),"bounds"],
  ["N02",design([effect("strike",4)],[cost("unowned_reagent",1)]),"schema"]
]) test(id,()=>assert.equal(validateCustomSkill(d,2).error,error));

for(const id of ["S31","S32"]) test(id,()=>assert.deepEqual(evaluateAuthority(strike),
  evaluateAuthority({ ...strike,name:"世上無敵 超強絕對",core:"不同的敘事文案" })));
test("G01",()=>assert.equal(customSkillStatus({ level:2,turnsUsed:0 },createCustomAuthority(growth,"g")).stage.level,2));
test("G02",()=>assert.equal(customSkillStatus({ level:3,turnsUsed:0 },createCustomAuthority(growth,"g")).stage.level,2));
for(const id of ["G03","G04","G05","G06","G07","G09","G10"]) test(id,()=>{
  const sk=createCustomAuthority(growth,"g");
  sk.spent=1;sk.cdUntil=9;
  const saved=JSON.parse(JSON.stringify(sk));
  const s={ level:id==="G04"?9:4,turnsUsed:7 };
  const actual=customSkillStatus(s,saved);
  assert.equal(actual.stage.level,4);assert.equal(actual.uses,1);assert.equal(actual.cooldown,2);
  assert.equal(actual.stage.costs[0].amount,1);
  assert.deepEqual(customSkillStatus(s,saved),actual);
});
test("G08",()=>assert.deepEqual(evaluateAuthority(growth).stages.map(s=>s.level),[2,4]));
test("I12",({ api })=>{
  const s=fixture("rescue",(q,t)=>lend(t,lift));
  assert.ok(api.apply(s,api.resolve(use("lift","cargo"),s),20).ok);
  assert.ok(api.resolve(use("lift","shelf"),s).error);
});
test("I13",({ api })=>{
  const s=fixture("rescue",(q,t)=>lend(t,stone));
  api.apply(s,api.resolve(use("brace","shelf"),s),20);
  const loaded=JSON.parse(JSON.stringify(s));
  assert.ok(catStatusBlock(loaded,"travel"));
  assert.ok(loaded.questRun.freedom.supportUntil>loaded.turnsUsed);
});
test("I14",({ api })=>{
  const s=fixture("rescue",(q,t)=>{ lend(t,lift);lend(t,stone); });
  api.apply(s,api.resolve(use("lift","cargo"),s),1);
  const brace=use("brace","shelf",{ skillId:"skill_1" });
  assert.ok(api.apply(s,api.resolve(brace,s),1).ok);
  assert.ok(catStatusBlock(s,"travel"));
  assert.deepEqual(s.skills.map(sk=>sk.spent),[1,1]);
});

for(const id of ["M04","M05","M06","M07","M08","M09","M10","M11","M12","M14","M15"]) test(id,async({ api })=>{
  const s=fixture("offer"), task=api.context(s), proposal=plan(step("accept","client"));
  const text="我接受委託。";
  if(id==="M04") assert.ok(validateRuling("\x60\x60\x60json\n"+JSON.stringify(proposal)+"\n\x60\x60\x60",text));
  if(id==="M05") assert.equal(validateRuling({ ...proposal,reason:undefined },text),null);
  if(id==="M06") assert.ok(validateCustomSkill(design([effect("arbitrary_effect",1)]),2).error);
  if(id==="M07") assert.equal(validateRuling(plan(step("accept","client",{ price:99 })),text),null);
  if(id==="M08") await assert.rejects(handleRuling(task,text,async()=>{throw Error("timeout");}),/timeout/);
  if(id==="M09") {let calls=0;const r=await handleRuling(task,text,async()=>{calls++;return "";});assert.ok(!r.ok && calls===2);}
  if(id==="M10" || id==="M11" || id==="M12"){
    const a=await handleRuling(task,text,async()=>JSON.stringify(proposal));
    const b=await handleRuling(task,text,async()=>proposal);
    assert.deepEqual(a,b);assert.ok(a.ok);
  }
  if(id==="M14") assert.deepEqual(evaluateAuthority(blink),evaluateAuthority(JSON.parse(JSON.stringify(blink))));
  if(id==="M15") assert.ok(api.resolve(step("deliver","client"),s).error);
  assert.equal(s.questRun.accepted,false);
});
for(const id of ["D01","D04","D05","D06","D07","D09","D10"]) test(id,()=>{
  const d=id==="D09"?design([effect("ward",8)]):id==="D07"?growth:strike;
  const report=evaluateAuthority(d);
  const row=report.stages[0].events.find(x=>x.event==="E01");
  if(id==="D01") assert.ok(row.special[0].success>row.baseline.success);
  if(id==="D04" || id==="D10") assert.ok(report.stages[0].sequence.some(x=>x.event==="C01" && x.repeatBlocked && x.laterRestriction));
  if(id==="D05" || id==="D06") assert.ok(!Object.hasOwn(row.special[0],"damage"));
  if(id==="D07") assert.equal(report.stages.length,2);
  if(id==="D09") assert.ok(row.special[0].hp>row.baseline.hp);
  return { row,sequence:report.stages[0].sequence };
});
for(const id of ["N01","N03","N04","N05"]) test(id,async()=>{
  const old=structuredClone(strike);
  const calls=[];
  const revised=design([effect("strike",3)],[cost("numb",1)]);
  const invoke=async(kind,job)=>{
    calls.push(kind);
    if(id==="N05") throw Error("timeout");
    if(kind==="authority-review") return validReview(revised);
    if(id==="N04") return design([effect("strike",5),effect("ward",8)],[],{uses:3,cooldown:2});
    assert.match(job.user,/麻痺/);
    return revised;
  };
  const output=await handleCustomAuthority(request("我願意付麻痺一幕",old),invoke).catch(error=>({ ok:false,error:error.message }));
  assert.deepEqual(old,strike);
  if(id==="N04" || id==="N05") assert.equal(output.ok,false);
  else { assert.ok(output.ok);assert.deepEqual(calls,["authority-generate","authority-review"]); }
  return { calls,output };
});

export const unsupported = new Set(["S08","S09","S13","S14","S15","S16","S19","D02","D03","D08"]);
export const browserCases = new Set(["A02","B05","C07","T13","M13","N06","N07","N08"]);
export const liveOnly = new Set(["M01","M02","M03"]);
export { runAuthorityEventAction };
