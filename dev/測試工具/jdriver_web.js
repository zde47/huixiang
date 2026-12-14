// jsdom interactive driver: node jdriver.js <htmlfile> <port> [mobile]
const { JSDOM, VirtualConsole } = require('/tmp/tools/node_modules/jsdom');
const fs = require('fs'); const http = require('http');
const file = process.argv[2], port = +process.argv[3] || 9333, mobile = process.argv[4] === 'mobile';
let storePath = process.argv[5];
const logs = [];
const vc = new VirtualConsole();
vc.on('log', (...a)=>logs.push('log: '+a.join(' ')));
vc.on('warn', (...a)=>logs.push('warn: '+a.join(' ')));
vc.on('error', (...a)=>logs.push('error: '+a.map(x=>x&&x.stack||x).join(' ')));
vc.on('jsdomError', e=>logs.push('JSDOMERR: '+(e.message||e)+' '+(e.detail&&e.detail.stack||'')));
let dom;
function boot(){
  const html = fs.readFileSync(file,'utf8');
  dom = new JSDOM(html, { runScripts:'dangerously', pretendToBeVisual:true, url: process.env.GAME_URL || 'http://localhost:8787/', virtualConsole: vc,
    beforeParse(w){
      w.matchMedia = q => ({ matches: mobile ? /max-width/.test(q) : false, media:q, addListener(){}, removeListener(){}, addEventListener(){}, removeEventListener(){} });
      w.Element.prototype.scrollIntoView = function(){};
      w.scrollTo = ()=>{};
      w.HTMLMediaElement && (w.HTMLMediaElement.prototype.play = ()=>Promise.resolve());
      if (mobile){ Object.defineProperty(w,'innerWidth',{value:390,configurable:true}); Object.defineProperty(w,'innerHeight',{value:844,configurable:true}); }
      if (storePath && fs.existsSync(storePath)){ const st = JSON.parse(fs.readFileSync(storePath,'utf8')); for (const k in st) w.localStorage.setItem(k, st[k]); }
      w.AbortController = global.AbortController;

      w.__sampleCalls = []; w.__sampleMode = process.env.SAMPLE_MODE || 'ok'; w.__fetchCalls = [];
      const realFetch = (u,o)=>global.fetch(new URL(String(u), 'http://127.0.0.1:8787/'), o);
      w.fetch = (u,o)=>{ w.__fetchCalls.push(String(u)); return Promise.reject(new TypeError('blocked')); };
      const pick = (p, tag) => { const m = p.match(new RegExp('<'+tag+'>\\n([\\s\\S]*?)\\n</'+tag+'>')); return m ? m[1] : ''; };
      async function mockJson(input, opts){
        const p = String(input); const kind = /^你是回響大陸的說書人助手/.test(p) ? 'intent' : /^你是回響大陸的說書人，/.test(p) ? 'narrate' : /^你扮演/.test(p) ? 'npc' : '?';
        w.__sampleCalls.push({ kind, tier: opts && opts.modelTier, len: p.length });
        if (w.__sampleMode === 'deny') throw { code:'not_granted', message:'declined' };
        if (w.__sampleMode === 'bad') throw { code:'invalid_json', message:'x', text:'??' };
        const ctx = JSON.parse(pick(p,'world_state') || '{}'); const text = pick(p,'player_input');
        await new Promise(r=>setTimeout(r,20));
        if (kind === 'intent'){
          const r = await realFetch('/api/teller/intent', { method:'POST', headers:{'content-type':'application/json'}, body: JSON.stringify({ text, ctx }) }).then(r=>r.json());
          return r.result;
        }
        if (kind === 'narrate'){ const ru = JSON.parse(pick(p,'ruling')||'{}'); return { text:'霧裡，你照著自己的意思去做。' + ru.template }; }
        if (kind === 'npc'){ const mem = pick(p,'memory').split('\n').filter(Boolean).pop() || ''; return { text:'「' + (mem ? '我記得你' + mem.replace(/^- 第 \d+ 幕：/,'').slice(0,20) + '。' : '') + '你問的事，我只知道一點。」' }; }
        throw { code:'upstream_error', message:'?' };
      }
      const sampleFn = async (input, opts) => ({ text: JSON.stringify(await mockJson(input, opts)), truncated:false });
      sampleFn.json = mockJson; sampleFn.limits = async () => ({ maxPromptBytes:262144 });
      w.claude = { use: (name) => new Promise(r => setTimeout(() => r(name === 'sample' ? sampleFn : null), 50)) };
    }});
}
boot();
http.createServer((req,res)=>{ let body=''; req.on('data',c=>body+=c); req.on('end', async ()=>{
  try{
    const u = new URL(req.url,'http://x'); let out;
    if (u.pathname==='/eval'){ out = dom.window.eval(body); if (out && typeof out.then==='function') out = await out; }
    else if (u.pathname==='/logs') out = logs.splice(0);
    else if (u.pathname==='/reboot'){ const ls = {}; const s = dom.window.localStorage; for (let i=0;i<s.length;i++){ const k=s.key(i); ls[k]=s.getItem(k);} fs.writeFileSync('/tmp/ls.json', JSON.stringify(ls)); dom.window.close(); storePath='/tmp/ls.json'; boot(); out='rebooted'; }
    else if (u.pathname==='/wait'){ await new Promise(r=>setTimeout(r, +body||500)); out='ok'; }
    else if (u.pathname==='/quit'){ res.end('bye'); process.exit(0); }
    res.end(typeof out==='string'?out:JSON.stringify(out,null,1));
  }catch(e){ res.statusCode=500; res.end('ERR '+(e.stack||e)); }
});}).listen(port, ()=>console.log('jdriver ready '+port));
