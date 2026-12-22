
import { test } from "node:test";
import assert from "node:assert/strict";
import { catWorldAdapter } from "../src/quests/catFreedom.js";
import { CAT_QUEST_CORE as cat } from "../src/data/quests/cat.js";
import { fixture } from "../scripts/huixiang-v1-fixtures.mjs";

const meta=(success,check=null,outcome="success",effect)=>({
  step:{worldPlan:{success}},check,outcome,...(effect?{activation:{effect}}:{})
});
const transfer=(id,amount,method="stealth")=>({op:"transfer",id,to:"player",field:"method",value:method,amount});
const patch=(id,field,value,amount=0)=>({op:"patch",id,field,value,amount});
const move=(to,field,value)=>({op:"move",id:"self",to,field,value});
const skill=(scope,power)=>({type:"world",scope,power,attr:"none"});
function settle(s,rows,m){
  const adapter=catWorldAdapter(s);
  assert.equal(adapter.validate(s,rows,m),"");
  return adapter.apply(s.questRun,s,rows,m);
}

test("all visible goods can be stolen as one checked batch, never from excess stock or a failed roll",()=>{
  const s=fixture("investigate");
  const rows=[transfer("fish",4),transfer("jerky",3),transfer("rope",2)];
  const adapter=catWorldAdapter(s);
  const gold=s.gold;
  assert.equal(adapter.objects.fish.amount,4);
  assert.match(adapter.validate(s,rows,meta(rows)),/檢定/);
  assert.match(adapter.validate(s,rows,meta(rows,["敏",17],"failure")),/失敗/);
  assert.match(adapter.validate(s,[transfer("fish",3),transfer("fish",2)],meta(rows,["敏",17])),/庫存/);
  assert.ok(!s.questRun.market);
  settle(s,rows,meta(rows,["敏",17]));
  assert.deepEqual(s.questRun.market.stock,{fish:0,jerky:0,rope:0});
  assert.deepEqual(s.questRun.questInventory,{fish:4,jerky:3,rope:2});
  assert.equal(s.gold,gold);
  const caught=fixture("investigate");
  settle(caught,[patch("fishmonger","reaction","caught_stealing")],meta(rows,["敏",17],"failure"));
  assert.equal(caught.questRun.market.caughtStealing,true);
  assert.deepEqual(caught.questRun.market.stock,{fish:4,jerky:3,rope:2});
});
test("call for help has different audibility near tavern versus warehouse, not a new helper",()=>{
  const call=[{op:"signal",id:"self",to:"tavern_group"}];
  const far=fixture("rescue"),near=fixture("offer");
  assert.match(settle(far,call,meta(call)),/沒有聽見回應/);
  assert.equal(far.questRun.objects.tavernHelpHeard,undefined);
  assert.equal(far.questRun.cat.trapped,true);
  assert.match(settle(near,call,meta(call)),/有人應了一聲/);
  assert.equal(near.questRun.objects.tavernHelpHeard,true);
  assert.equal(near.questRun.accepted,false);
  assert.equal(catWorldAdapter(far).objects.loose_scrap.craftable,true);
});
test("contested cat return validates carried cat and risk, preserves separate dog-help history",()=>{
  const rows=[move("tavern","transport","carry")];
  const s=fixture("dog"), initial=s.hp;
  assert.match(catWorldAdapter(s).validate(s,rows,meta(rows)),/檢定/);
  const wrong=fixture("dog",q=>{q.cat.captured=false;});
  assert.match(catWorldAdapter(wrong).validate(wrong,rows,meta(rows,["敏",15])),/脫困/);
  const failures=[{op:"harm",id:"self",amount:4},patch("dog","alert","raised"),{op:"harm",id:"cat",amount:1}];
  settle(s,failures,meta(rows,["敏",15],"failure"));
  assert.equal(s.hp,initial-4);
  assert.equal(s.questRun.cat.currentInjury,s.questRun.cat.initialInjury+1);
  assert.equal(s.questRun.locationId,"alley_exit");
  settle(s,rows,meta(rows,["敏",16]));
  assert.equal(s.questRun.locationId,"tavern");
  assert.equal(cat.next(s.questRun),"return");
  assert.equal(s.questRun.dog.resolved,false);
  assert.equal(s.questRun.dog.helped,false);
  assert.equal(cat.dogRouteClear(s.questRun),true);
  assert.equal(s.questRun.cat.returned,false);
});
test("breaking or passing solid boundary requires real adjacency and independently scoped power",()=>{
  const s=fixture("entrance");
  const wall=patch("warehouse_wall","breached","yes");
  const passage=move("warehouse_inside","via","warehouse_wall");
  assert.equal(catWorldAdapter(s).objects.warehouse_wall.existingDestination,true);
  assert.match(catWorldAdapter(s).validate(s,[passage],meta([passage])),/未打通/);
  assert.match(catWorldAdapter(s).validate(s,[wall],meta([wall],["力",16],"success",skill("obstacle_breach",1))),/強度|威力/);
  assert.match(catWorldAdapter(s).validate(s,[patch("window","breached","yes")],meta([wall],["力",16])),/封閉邊界/);
  settle(s,[wall],meta([wall],["力",16],"success",skill("obstacle_breach",2)));
  assert.equal(s.questRun.objects.warehouseWallBreached,true);
  assert.equal(s.questRun.locationId,"warehouse_yard");
  settle(s,[passage],meta([passage]));
  assert.equal(s.questRun.locationId,"warehouse_inside");
  assert.equal(cat.next(s.questRun),"rescue");
  assert.equal(s.questRun.cat.trapped,true);
});
test("hover applies height to self only and cannot traverse an unverified or too-high opening",()=>{
  const s=fixture("entrance",q=>{
    q.objects.entranceChecked=true;q.warehouse.windowDiscovered=true;
  });
  const step=patch("self","elevation","hover",2),passage=move("warehouse_inside","via","window");
  assert.match(catWorldAdapter(s).validate(s,[step],meta([step],null,"success",skill("obstacle_breach",3))),/浮空/);
  assert.match(catWorldAdapter(s).validate(s,[step,passage],meta([step,passage],null,"success",skill("self_elevation",3))),/實際距離/);
  settle(s,[step],meta([step],null,"success",skill("self_elevation",2)));
  assert.equal(s.questRun.freedom.hoverHeight,2);
  assert.equal(s.questRun.locationId,"warehouse_yard");
  const high=patch("self","elevation","hover",3);
  settle(s,[high,passage],meta([high,passage],null,"success",skill("self_elevation",3)));
  assert.equal(s.questRun.locationId,"warehouse_inside");
  assert.equal(s.questRun.warehouse.entryMethod,"hover");
});
test("unique key transfer is explicitly stealth or deception, not inferred from the check type",()=>{
  const s=fixture("entrance");
  const correct=transfer("key",1),wrong=transfer("key",1,"bluff");
  assert.match(catWorldAdapter(s).validate(s,[wrong],meta([wrong],["敏",16])),/不符/);
  settle(s,[correct],meta([correct],["敏",16]));
  assert.equal(s.questRun.questInventory.key,1);
  assert.equal(s.questRun.objectCustody.key.custody,"theft");
});
