window.__llmQ = []; window.__llmLog = []; var __llmSeq = 0;
Teller.on = true;
Teller._post = function(kind, body, ms){
  if (kind !== "intent") return Promise.reject(new Error("off-" + kind)); /* 只接判讀層：敘事與 NPC 走規則引擎 */
  return new Promise(function(res, rej){
    var id = ++__llmSeq;
    window.__llmQ.push({ id:id, body:body, res:res, rej:rej });
  });
};
window.__llmPending = function(){ var q = window.__llmQ[0]; return q ? JSON.stringify({ id:q.id, text:q.body.text, ctx:q.body.ctx }) : ""; };
window.__llmAnswer = function(id, j){
  var i = window.__llmQ.findIndex(function(q){ return q.id === id; }); if (i < 0) return "no such";
  var q = window.__llmQ.splice(i, 1)[0];
  window.__llmLog.push({ text:q.body.text, phase:q.body.ctx.phase, scene:q.body.ctx.scene && q.body.ctx.scene.name, result:j && j.result || null, ok:!!(j && j.ok) });
  if (j && j.ok) q.res(j); else q.rej(new Error("miss"));
  return "answered " + id;
};
"hook ok";
