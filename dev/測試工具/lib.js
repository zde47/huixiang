const http=require('http'),fs=require('fs');
const port=process.env.PORT||9502;
function ev(js){return new Promise((res,rej)=>{const r=http.request({host:'127.0.0.1',port,path:'/eval',method:'POST'},x=>{let d='';x.on('data',c=>d+=c);x.on('end',()=>res(d))});r.on('error',rej);r.end(js);});}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function init(){ for(let i=0;i<40;i++){ await sleep(300); try{ await ev('1'); break;}catch(e){} }
  await ev(fs.readFileSync(require('path').join(__dirname,'helpers.js'),'utf8')); await ev(fs.readFileSync(require('path').join(__dirname,'step.js'),'utf8'));
  await ev(`window.__mark=function(){ window.__s0=S.story.length; window.__l0=S.log.length; return 1; };
  window.__diff=function(){ return JSON.stringify({story:S.story.slice(__s0).map(function(e){return e.k+"| "+e.t}), log:S.log.slice(__l0).filter(function(l){return /check|understand|teller|chain|intent-parse|fx/.test(l.type)}).map(function(l){ var r=(l.pipeline&&l.pipeline.adjudication)||{}; return {type:l.type, route:l.verdictRoute||(l.verdict&&l.verdict.route)||l.route, attr:r.attr, dc:r.dc, no_turn:r.no_turn, skill:r.skill_used, out:l.outcome, intent:l.intent||(l.parsed&&l.parsed.intent), note:l.note||l.why||l.rule}; }), turns:S.turnsUsed, gold:S.gold, sup:S.sup, hp:S.hp, phase:S.phase}); }; 1`);
}
async function start(seed, name){
  const r = await ev(`(function(){ __click("#btn-new-journey"); var g=document.getElementById("btn-trial-gate"); var t1=__txt(g); g.click(); var started = !!(document.getElementById("char-name") && !document.getElementById("view-start").hidden); if(!started){ g.click(); } document.getElementById("char-name").value="${name||'測'}"; var b=document.getElementById("char-bg"); b.value="一個在城裡賣書的店員"; b.dispatchEvent(new Event("input")); __click("#alloc-avg"); document.getElementById("seed-input").value="${seed}"; __click("#btn-summon"); return t1+" / second press needed: "+(!started); })()`);
  await sleep(3500); await ev('__click("#btn-enter"); 1'); await sleep(1200); return r;
}
async function scene(skel, npc, pre){
  return ev(`(function(){ ${pre||''}; S._rerollPending=false; S.levelUpOpen=false; S.skillLearnOpen=false; S.busy=false; S.awaiting=false; S.schedule.splice(S.schedIdx,0,{skel:"${skel}", npc:${npc?JSON.stringify(npc):'null'}, slot:"x"}); presentEvent(); renderAll(); return S.current.skel.id+" npc="+S.current.npcId+" :: "+S.story.slice(-3).map(function(e){return e.t}).join(" // "); })()`);
}
async function idle(){ for(let i=0;i<60;i++){ const b=await ev('(S.busy||Teller._pending.length)?"1":"0"'); if(b==="0") return; await sleep(300);} }
async function say(t){ await ev('__mark()'); await ev(`__say(${JSON.stringify(t)})`); await sleep(1500); await idle(); await sleep(300); for(let k=0;k<2;k++){ const a=await ev('(function(){var b=Array.from(document.querySelectorAll("#choices button")).find(function(x){return /接受這個結果/.test(x.textContent)}); if(b){b.click(); return "1";} return "0";})()'); if(a!=="1") break; await sleep(400); await idle(); } return JSON.parse(await ev('__diff()')); }
async function click(re){ await ev('__mark()'); const r=await ev(`(function(){ var bs=Array.from(document.querySelectorAll("#choices button")); var b=bs.find(function(x){return ${re}.test(x.textContent)}); if(!b) return "none: "+bs.map(function(x){return x.textContent}).join("|"); b.click(); return "ok"; })()`); await sleep(400); await idle(); await sleep(300); for(let k=0;k<2;k++){ const a=await ev('(function(){var b=Array.from(document.querySelectorAll("#choices button")).find(function(x){return /接受這個結果/.test(x.textContent)}); if(b){b.click(); return "1";} return "0";})()'); if(a!=="1") break; await sleep(400); await idle(); } return [r, JSON.parse(await ev('__diff()'))]; }
function show(label, d){ console.log("\n### "+label); console.log(JSON.stringify(d,null,1).slice(0,2500)); }
module.exports={ev,sleep,init,start,scene,say,click,show,idle};
