// v55 LLM mock 偏差格式測試：node llm55.js [html]
const fs=require('fs'),path=require('path');
const {JSDOM,VirtualConsole}=require('jsdom');
const file=process.argv[2]||path.join(__dirname,'..','..','index.html');
let queue=[],calls=[];
const dom=new JSDOM(fs.readFileSync(file,'utf8'),{runScripts:'dangerously',pretendToBeVisual:true,
 url:'https://zde47.github.io/huixiang/',virtualConsole:new VirtualConsole(),
 beforeParse(w){
  w.matchMedia=q=>({matches:false,media:q,addListener(){},removeListener(){},addEventListener(){},removeEventListener(){}});
  w.Element.prototype.scrollIntoView=function(){}; w.scrollTo=()=>{};
  if(w.HTMLMediaElement)w.HTMLMediaElement.prototype.play=()=>Promise.resolve();
  w.fetch=(url,opt)=>{ calls.push({url,body:opt&&opt.body?JSON.parse(opt.body):null});
    const r=queue.shift(); if(!r) return Promise.reject(new Error('no mock'));
    if(r.reject) return Promise.reject(new Error(r.reject));
    return Promise.resolve({ok:r.status<400,status:r.status,json:()=>Promise.resolve(r.j)}); };
 }});
const w=dom.window,ev=js=>w.eval(js),sleep=ms=>new Promise(r=>setTimeout(r,ms));
let pass=0,fail=0; const check=(n,c,x)=>{c?pass++:fail++;console.log((c?'ok  ':'FAIL ')+n+(c?'':' :: '+(x||'')));};
const chat=content=>({status:200,j:{choices:[{message:{content}}]}});
const intentOk=JSON.stringify({kind:'action',intent:'search',attr:'感',echo:null,items:[],background:'none',stance:'neutral',risky:false,clarify:[],summary:'觀察'});
(async()=>{
 await sleep(900);
 check('版號 v55',ev('window.GAME_VERSION')==='v55');
 ev(`ByokTeller.set({provider:'groq',model:'qwen/qwen3.8-27b',key:'test-key-123456'}); Teller.init();1`);
 check('未驗證不入座',ev('Teller.on')===false&&ev('Teller.tellerState55()')==='configured',ev('Teller.tellerState55()'));
 const ctx=`{phase:'explore',inventory:[],all_items:[],other_guardians:[]}`;
 // {} 拒絕
 queue=[chat('{}')];
 let r=await ev(`ByokTeller.call('intent',{text:'看霧',ctx:${ctx}},5000)`);
 check('主線 {} 拒絕',r.ok===false,JSON.stringify(r));
 // enum 正規化 + trailing comma + think未閉合
 queue=[chat('<think>想一下 {"kind":" Action ","intent":"感知","attr":"感","items":[],"summary":"看",}')];
 r=await ev(`ByokTeller.call('intent',{text:'看霧',ctx:${ctx}},5000)`);
 check('enum正規化/think/trailing',r.ok&&r.result.intent==='search',JSON.stringify(r));
 // narrate object text 拒絕
 queue=[chat(JSON.stringify({text:{a:1}}))];
 r=await ev(`ByokTeller.call('narrate',{ctx:${ctx},input:'看',template:'你蹲下來看霧，霧貼著地面慢慢流過去，遠處有水聲。',outcome:'成功',gained:[],lost:[],changes:[]},5000)`);
 check('narrate 非字串拒絕',r.ok===false,JSON.stringify(r));
 // array content + reasoning fallback
 queue=[{status:200,j:{choices:[{message:{content:[{type:'text',text:intentOk}]}}]}}];
 r=await ev(`ByokTeller.call('intent',{text:'看霧',ctx:${ctx}},5000)`);
 check('array content',r.ok===true,JSON.stringify(r));
 queue=[{status:200,j:{choices:[{message:{content:'',reasoning_content:intentOk}}]}}];
 r=await ev(`ByokTeller.call('intent',{text:'看霧',ctx:${ctx}},5000)`);
 check('reasoning_content fallback',r.ok===true,JSON.stringify(r));
 // 錯誤 body 分類：402 quota / 400 model
 queue=[{status:402,j:{error:{message:'insufficient credits'}}}];
 r=await ev(`ByokTeller.call('intent',{text:'看霧',ctx:${ctx}},5000).then(()=>({ok:true}),e=>({ok:false,code:e.code}))`);
 check('402額度分類 busy',r.code==='busy',JSON.stringify(r));
 queue=[{status:400,j:{error:{message:'model not found: x'}}}];
 // 400 會先降級重試兩次，補兩份
 queue.push({status:400,j:{error:{message:'model not found: x'}}},{status:400,j:{error:{message:'model not found: x'}}});
 r=await ev(`ByokTeller.call('intent',{text:'看霧',ctx:${ctx}},5000).then(()=>({ok:true}),e=>({ok:false,code:e.code}))`);
 check('400模型分類 model',r.code==='model',JSON.stringify(r));
 check('送 json_schema+max_tokens+reasoning',calls.some(c=>c.body&&c.body.response_format&&c.body.response_format.type==='json_schema'&&c.body.max_tokens&&c.body.reasoning_effort==='low'));
 // 找貓容錯：多欄位少reason/suggestedCheck
 const task=`{protocol:'quest-intent-v1',sceneId:'offer',locationId:'tavern',actions:[{actionType:'ask_habits_offer'}]}`;
 const questBad=JSON.stringify({protocol:'quest-intent-v1',kind:'action',goal:'問習性',extra:1,steps:[{actionType:'ask_habits_offer',targetId:'stall',extra2:2}]});
 queue=[chat(questBad)];
 r=await ev(`ByokTeller.call('intent',{text:'問老婆婆煤球愛去哪',ctx:{task:${task}}},5000)`);
 check('找貓容錯正規化',r.ok&&r.result.steps[0].suggestedCheck.attribute==='none',JSON.stringify(r));
 // 找貓重試一次：先壞後好
 queue=[chat('{"protocol":"quest-intent-v1","kind":"action"}'),chat(questBad)];
 r=await ev(`ByokTeller.call('intent',{text:'問老婆婆',ctx:{task:${task}}},5000)`);
 check('找貓格式重試一次',r.ok===true,JSON.stringify(r));
 // 入座真測試
 queue=[chat(intentOk),chat(JSON.stringify({text:'你蹲下來，霧貼著地面慢慢流，遠處的水聲一下一下。你把手按在濕冷的石頭上，等霧散開一點。'}))];
 let ok=await ev(`window.__verifySeat55('groq','qwen/qwen3.8-27b','test-key-123456',function(){})`);
 check('入座真測試通過',ok===true&&ev('Teller.on')===true&&ev('Teller.tellerState55()')==='verified');
 // protectedTail：narrate 不含代價句，Teller._post 補回
 ev(`S=window.S||S;1`);
 queue=[chat(JSON.stringify({text:'你伸手接住碎片，石像的眼睛慢慢閉上，霧從腳邊退開了一點。'}))];
 r=await ev(`Teller._post('narrate',{ctx:${ctx},input:'答應',template:'碎片落進掌心。媽媽在廚房喊你名字的聲音，你想不起來了。',outcome:'成功',gained:[],lost:[],changes:[]},5000)`);
 check('protectedTail 補代價句',r.ok&&/喊你名字/.test(r.text),JSON.stringify(r));
 // 失敗可見：連續失敗退場 toast 狀態
 ev(`Teller._misses=3;1`);
 queue=[chat('{}')];
 r=await ev(`Teller._post('intent',{text:'看霧',ctx:${ctx}},5000).then(()=>({ok:true}),e=>({ok:false,code:e.code||e.message}))`);
 check('失敗 lastError+停用',ev('Teller.on')===false&&!!ev('Teller.lastError&&Teller.lastError.code'),JSON.stringify(r));
 console.log('llm55:',pass+'/'+(pass+fail));
 dom.window.close(); process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
