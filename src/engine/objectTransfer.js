/* A transfer changes custody of one existing unique object. Registry entries are authored rules, never model data. */
const WORLD_OBJECT_TOKEN=/^[a-z][a-z0-9_]{0,39}$/;

function worldObjectSnapshot(state,registry,id){
  if(typeof id!=="string" || !WORLD_OBJECT_TOKEN.test(id) || !Object.hasOwn(registry,id)) return null;
  const rule=registry[id], inventory=state?.questInventory;
  if(!inventory || typeof inventory!=="object" || Array.isArray(inventory)) return null;
  const records=state.objectCustody;
  if(records!==undefined && (!records || typeof records!=="object" || Array.isArray(records))) return null;
  const count=Object.hasOwn(inventory,rule.inventoryId)?inventory[rule.inventoryId]:0;
  if(!Number.isSafeInteger(count) || count<0) return null;
  const hasRecord=!!records && Object.hasOwn(records,id);
  const recorded=hasRecord?records[id]:null;
  if(hasRecord && (!recorded || typeof recorded!=="object" || !rule.holders.includes(recorded.holderId) ||
      (recorded.custody==="legacy" ? recorded.holderId!=="player" :
        !Object.hasOwn(rule.methods,recorded.custody) || rule.methods[recorded.custody].to!==recorded.holderId) ||
      count!==(recorded.holderId==="player"?1:0))) return null;
  // Older saves have only an inventory count. Recognize existing ownership and never grant a second unit.
  const holderId=recorded?.holderId || (count>0?"player":rule.initialHolderId);
  const custody=recorded?.custody || (count>0?"legacy":rule.initialHolderId);
  const reachable=!!rule.reachable(state,holderId);
  const methods=reachable ? Object.keys(rule.methods).filter(key=>rule.methods[key].from===holderId &&
    (!rule.methods[key].allows || rule.methods[key].allows(state))) : [];
  return {id,label:rule.label,holderId,actorId:rule.actorId,reachable,custody,methods};
}

function validateWorldObjectTransfer(state,registry,proposal){
  if(!proposal || typeof proposal!=="object" || Array.isArray(proposal) ||
      Object.keys(proposal).length!==5 || !["objectId","from","to","actorId","method"].every(k=>
        Object.hasOwn(proposal,k) && typeof proposal[k]==="string" && WORLD_OBJECT_TOKEN.test(proposal[k])))
    return {ok:false,reason:"invalid-transfer"};
  const snapshot=worldObjectSnapshot(state,registry,proposal.objectId);
  if(!snapshot) return {ok:false,reason:"unknown-or-inconsistent-object"};
  const rule=registry[proposal.objectId];
  const route=Object.hasOwn(rule.methods,proposal.method)?rule.methods[proposal.method]:null;
  if(!snapshot.reachable || !route || !snapshot.methods.includes(proposal.method) || snapshot.holderId!==proposal.from || proposal.from===proposal.to ||
      route.from!==proposal.from || route.to!==proposal.to || proposal.actorId!==snapshot.actorId ||
      !rule.holders.includes(proposal.to)) return {ok:false,reason:"custody-or-reach"};
  return {ok:true,object:snapshot};
}

function commitWorldObjectTransfer(state,registry,proposal){
  const check=validateWorldObjectTransfer(state,registry,proposal);
  if(!check.ok) return check;
  const rule=registry[proposal.objectId], object=check.object;
  state.objectCustody={...state.objectCustody,[object.id]:{holderId:proposal.to,custody:proposal.method}};
  state.questInventory={...state.questInventory,[rule.inventoryId]:proposal.to==="player"?1:0};
  return {ok:true,object:worldObjectSnapshot(state,registry,object.id)};
}

export { worldObjectSnapshot, validateWorldObjectTransfer, commitWorldObjectTransfer };
