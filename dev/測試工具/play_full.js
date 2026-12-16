// node play.js <html> <port> <label> <mode:say|click> [seed]
const http=require('http'),fs=require('fs'),cp=require('child_process');
const [,,html,port,label,mode,seed]=process.argv;
function ev(js){return new Promise((res,rej)=>{const r=http.request({host:'127.0.0.1',port,path:'/eval',method:'POST'},x=>{let d='';x.on('data',c=>d+=c);x.on('end',()=>res(d))});r.on('error',rej);r.end(js);});}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
  for(let i=0;i<40;i++){ await sleep(500); try{ await ev('1'); break;}catch(e){} }
  await ev(fs.readFileSync(require('path').join(__dirname,'helpers.js'),'utf8')); if (process.env.DELAY) await ev('var of=window.fetch; window.fetch=function(u,o){ var d=/teller\/(scene|narrate)/.test(String(u))?'+process.env.DELAY+':0; return new Promise(function(r){setTimeout(r,d)}).then(function(){return of(u,o)}); }; 1'); await ev(fs.readFileSync(require('path').join(__dirname,'step.js'),'utf8'));
  if (process.env.PRE) await ev(process.env.PRE);
  await ev(`__click("#btn-new-journey"); __click("#btn-trial-gate"); document.getElementById("char-name").value="${label}"; var b=document.getElementById("char-bg"); b.value="一個在城裡賣書的店員"; b.dispatchEvent(new Event("input")); __click("#alloc-avg"); document.getElementById("seed-input").value="${seed||label}"; __click("#btn-summon"); 1`);
  await sleep(4000); await ev('__click("#btn-enter"); 1'); await sleep(1500);
  const say = mode==='say' ? `{say:function(S){ var L=["我想先問清楚你要什麼","你是誰？","我拔劍衝上去","我蹲下來看看地上的痕跡","算了，我走了","我想幫忙","給我滾開","小心地繞過去"]; if (S.turnsUsed%3!==1 || window.__saidAt===S.turnsUsed+":"+S.schedIdx) return null; window.__saidAt=S.turnsUsed+":"+S.schedIdx; return L[(S.turnsUsed*5+S.regionIdx)%L.length]; }}` : '{}';
  const steps=[]; let last='';
  for(let i=0;i<400;i++){
    const r=await ev(`(function(){ var w=null; if (S && S.busy) return "busy"; if (Teller._pending.length) return "pend"; return __step(${say}); })()`);
    steps.push(r); if(r==='END'||/stuck|ERR/.test(r)) break;
    await sleep(mode==='say'?700:350);
  }
  const out=await ev(`JSON.stringify({plot:S.plot, regions:S.regions, sched:S.schedule.map(function(e){return e.skel+"/"+e.slot}), log:S.log.filter(function(l){return /check|chain|plot|ending|teller/.test(l.type)}).map(function(l){return [l.type,l.turn,l.skel||l.plot||"",l.input||l.action||"",l.outcome||""].join("|")}), story:S.story.map(function(e){return e.k+"| "+e.t}), ending:S.ending||null, endId:S.endingId||null, phase:S.phase, view:__view()})`);
  fs.mkdirSync(require("path").join(__dirname,"out"),{recursive:true}); fs.writeFileSync(require("path").join(__dirname,"out",label+".json"), out);
  const logs=await ev('1'); 
  console.log(label, steps.length, steps.slice(-3).join(' / '));
})();
