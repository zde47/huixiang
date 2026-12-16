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
      w.fetch = (u,o)=>global.fetch(new URL(String(u), w.location.href), o); w.AbortController = global.AbortController;
      if (process.env.FAKE_CLAUDE) w.eval(fs.readFileSync(process.env.FAKE_CLAUDE,'utf8'));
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
