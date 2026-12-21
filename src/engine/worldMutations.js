// Typed changes are proposals; only the engine's validated transaction updates a draft.
import { rulingWorldPlan, rulingWorldReferences, safeRulingNote } from "../teller/rulingProtocol.js";

const WORLD_TOOLS = {
  transfer:"轉移現有物件：id 為可接觸物品、to 為已知收受者、amount 為現存數量；偷偷拿或以話術騙取時設定 field=method、value=stealth 或 bluff。庫存可用多筆同一擲骰；失敗不發貨，不複製。",
  signal:"從 id 送出訊號給已知聽者 to；無法聽見時不憑空生成援助。",
  move:"將 id 移至已存在的相鄰地點 to；跨越已知障礙填 field=via、value=障礙 ID；攜帶受保護對象移動填 field=transport、value=carry。如果需先改變障礙，使用同一分支位置較前的 patch。",
  harm:"已知危險造成傷害：id 為受傷者，amount 為數量；須可回溯到當前危險。",
  patch:"更新公開可變屬性：id、field、value 或 amount；破開合格障礙 field=breached、value=yes；自身浮空 field=elevation、value=hover、amount=公尺。不接受任意存檔欄位。",
  create:"由現有且公開允許當材料的 to 製作局部道具，填 id=local_開頭、kind=prop、label；不會建立場景、人物、金錢或任務物品。",
  delete:"移除當前場景中以 create 生成的局部道具，或使用該物件公開的毀壞操作。"
};
function validWorldProps(props,scenes){
  if (props===undefined) return true;
  if (!props || typeof props!=="object" || Array.isArray(props) || Object.keys(props).length>18) return false;
  return Object.entries(props).every(([id,row])=>/^local_[a-z0-9_]{1,33}$/.test(id) && row &&
    typeof row==="object" && Object.keys(row).length===4 && Object.hasOwn(scenes,row.scene) &&
    typeof row.label==="string" && row.label.length<=40 && safeRulingNote(row.label)===row.label &&
    /^[a-z][a-z0-9_]{0,39}$/.test(row.source) && ["ready","damaged","spent"].includes(row.condition));
}
function worldEntityView(state,adapter){
  const scene=state.questRun.sceneId;
  const local=Object.fromEntries(Object.entries(state.questRun.dynamicWorld || {}).filter(([,row])=>row?.scene===scene)
    .map(([id,row])=>[id,{kind:"prop",label:row.label,condition:row.condition,source:row.source,local:true,mutable:["condition"]}]));
  return {...adapter.objects,...local};
}
function separateWorldChanges(state,entities,changes){
  const run=state.questRun, scene=run.sceneId;
  const local={...(run.dynamicWorld || {})}, ordinary=[], notes=[];
  function keys(row,...used){
    return ["to","field","value","amount","kind","label"].every(k=>used.includes(k) || !row[k]);
  }
  for (const row of changes){
    if (row.op==="create"){
      const source=entities[row.to];
      if (!keys(row,"to","kind","label") || !row.id.startsWith("local_") || row.kind!=="prop" || !safeRulingNote(row.label) ||
          !source?.craftable || source.reachable===false || local[row.id] || Object.keys(local).length>=18 ||
          Object.values(local).some(r=>r?.scene===scene && r.source===row.to)) return {error:"這裡沒有可用的材料，或現有材料已用於另一件臨時道具。"};
      local[row.id]={scene,label:safeRulingNote(row.label),condition:"ready",source:row.to};
      notes.push("製成了「"+local[row.id].label+"」。");
    } else if (row.id.startsWith("local_")){
      const item=local[row.id];
      if (!item || item.scene!==scene) return {error:"臨時道具不在這個位置。"};
      if (row.op==="delete" && keys(row)){
        delete local[row.id]; notes.push("移除了「"+item.label+"」。");
      } else if (row.op==="patch" && keys(row,"field","value") && row.field==="condition" && ["ready","damaged","spent"].includes(row.value)){
        if (item.condition!=="ready" && row.value==="ready") return {error:"這個道具不能不經修復就回到可用狀態。"};
        local[row.id]={...item,condition:row.value};
        notes.push("已更新「"+item.label+"」的狀態。");
      } else return {error:"局部道具不能用來變更劇情或憑空增加背包物品。"};
    } else if (row.op==="delete") {
      return {error:"既有世界物件不能直接刪除；須按它可執行的受損、轉移等狀態處理。"};
    } else {
      if (row.to.startsWith("local_")) return {error:"這個操作不能把臨時道具當成既有地點或角色。"};
      ordinary.push(row);
    }
  }
  return {local,ordinary,notes};
}
function prepareWorldMutation(state,adapter,step,activation){
  const plan=rulingWorldPlan(step.worldPlan);
  const visible=worldEntityView(state,adapter);
  if (!plan || !Object.hasOwn(visible,step.targetId) || !rulingWorldReferences(plan,visible))
    return {error:"提案指向不存在、已移除或不在現場的物件。"};
  const check=step.suggestedCheck?.attribute!=="none" ? [step.suggestedCheck?.attribute,step.suggestedCheck?.dc] : null;
  if (check && (!["力","敏","感","魅","智"].includes(check[0]) || !Number.isSafeInteger(check[1]) || check[1]<5 || check[1]>25) ||
      !check && (step.suggestedCheck?.dc!==0 || plan.failure.length)) return {error:"擲骰提案不符合規則。"};
  const branches={};
  for (const outcome of ["success","failure"]){
    const meta={check,step,activation,outcome};
    const prepared=separateWorldChanges(state,visible,plan[outcome]);
    if (prepared.error) return prepared;
    const error=adapter.validate(state,prepared.ordinary,meta);
    if (error) return {error};
    branches[outcome]={...prepared,meta};
  }
  return {
    cost:plan.cost,check,
    moves:plan.success.concat(plan.failure).some(row=>row.op==="move" || row.op==="patch" && row.id==="self" && row.field==="elevation"),
    fine:plan.success.some(row=>row.op==="transfer"),
    apply(run,actor,ok){
      const next=branches[ok?"success":"failure"];
      const msg=next.ordinary.length ? adapter.apply(run,actor,next.ordinary,next.meta) : "";
      if (Object.keys(next.local).length || run.dynamicWorld) run.dynamicWorld=next.local;
      return [msg,...next.notes].filter(Boolean).join(" ") || "局勢沒有因此改變。";
    }
  };
}
export { WORLD_TOOLS,worldEntityView,prepareWorldMutation,validWorldProps };
