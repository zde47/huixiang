import sys,re
p=sys.argv[1]; s=open(p,encoding="utf-8").read()
def rep(a,b,cnt=1):
    global s
    assert s.count(a)==cnt,(a[:60],s.count(a))
    s=s.replace(a,b)
rep('''const PROVIDER = (process.env.LLM_PROVIDER ||
  (process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN ? "anthropic" : "off")).toLowerCase();
const MODEL = process.env.LLM_MODEL || (PROVIDER === "anthropic" ? "claude-opus-5-5" : "");''',
'''/* 說書人設定：啟動時讀環境變數；本機版也能從遊戲裡的「說書人之席」改（只存在這支程式的記憶體，關掉就消失）。 */
const PROVIDERS = ["off","mock","anthropic","openai","groq"];
const DEFAULT_MODEL = { anthropic:"claude-opus-5-5", groq:"qwen/qwen3.8-27b", openai:"", mock:"", off:"" };
const DEFAULT_BASE = { groq:"https://api.groq.com/openai/v1", openai:"http://localhost:11434/v1" };
let PROVIDER = (process.env.LLM_PROVIDER ||
  (process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN ? "anthropic" :
   process.env.GROQ_API_KEY ? "groq" : "off")).toLowerCase();
if (PROVIDERS.indexOf(PROVIDER) < 0) PROVIDER = "off";
let MODEL = process.env.LLM_MODEL || DEFAULT_MODEL[PROVIDER] || "";
let BASE_URL = (process.env.LLM_BASE_URL || (PROVIDER === "groq" ? process.env.GROQ_BASE_URL : "") || DEFAULT_BASE[PROVIDER] || "").replace(/\\/$/, "");
let RUNTIME_KEY = ""; /* 從遊戲內設定填入的金鑰：只在記憶體，永不回傳、永不寫進紀錄 */
const CONFIG_ON = process.env.TELLER_CONFIG !== "off";
function envKey(){
  if (PROVIDER === "groq") return process.env.GROQ_API_KEY || process.env.LLM_API_KEY || "";
  if (PROVIDER === "anthropic") return process.env.ANTHROPIC_API_KEY || "";
  return process.env.LLM_API_KEY || "";
}
function activeKey(){ return RUNTIME_KEY || envKey(); }''')
rep('''    anthropic = new Anthropic({ timeout:TIMEOUT_MS, maxRetries:1 });''',
'''    anthropic = new Anthropic(Object.assign({ timeout:TIMEOUT_MS, maxRetries:1 }, RUNTIME_KEY ? { apiKey:RUNTIME_KEY } : {}));''')
rep('''  const base = (process.env.LLM_BASE_URL || "http://localhost:11434/v1").replace(/\\/$/, "");''',
'''  const base = (BASE_URL || DEFAULT_BASE[PROVIDER] || "http://localhost:11434/v1").replace(/\\/$/, "");
  const key = activeKey();''')
rep('''        process.env.LLM_API_KEY ? { authorization:"Bearer " + process.env.LLM_API_KEY } : {}),''',
'''        key ? { authorization:"Bearer " + key } : {}),''')
rep('''  if (PROVIDER === "openai") return callOpenAI(job);''','''  if (PROVIDER === "openai" || PROVIDER === "groq") return callOpenAI(job);''')
# config endpoints
rep('''  if (req.method === "GET" && url.pathname === "/api/teller/health"){''',
'''  if (url.pathname === "/api/teller/config" || url.pathname === "/api/teller/config/test"){
    if (!CONFIG_ON || !localOnly(req)) return send(res, 404, { ok:false });
    if (req.method === "GET" && url.pathname === "/api/teller/config") return send(res, 200, configView());
    if (req.method !== "POST" || !/^application\\/json/.test(req.headers["content-type"] || "")) return send(res, 400, { ok:false });
    let body;
    try { body = await readBody(req); } catch (e){ return send(res, 400, { ok:false }); }
    if (url.pathname === "/api/teller/config"){
      const err = applyConfig(body || {});
      if (err) return send(res, 200, Object.assign(configView(), { ok:false, error:err }));
      return send(res, 200, Object.assign(configView(), { ok:true }));
    }
    if (PROVIDER === "off") return send(res, 200, { ok:false, error:"off" });
    try {
      const out = await handleApi("intent", { text:"我仔細觀察四周的霧", ctx:{ phase:"explore", inventory:[], all_items:[], npcs:[] } });
      return send(res, 200, { ok: !!(out && out.ok) , error: out && out.ok ? null : "bad" });
    } catch (e){ return send(res, 200, { ok:false, error:"fail" }); }
  }
  if (req.method === "GET" && url.pathname === "/api/teller/health"){''')
rep('''function readBody(req){''','''/* 設定只接受本機：連線來自本機、Host 是本機名稱（防 DNS rebinding）、若有 Origin 也必須是同一個本機位址（防別的網頁偷改） */
function isLoopback(a){ return a === "127.0.0.1" || a === "::1" || a === "::ffff:127.0.0.1"; }
function localOnly(req){
  if (!isLoopback(req.socket.remoteAddress || "")) return false;
  const host = String(req.headers.host || "");
  if (!/^(localhost|127\\.0\\.0\\.1|\\[::1\\])(:\\d+)?$/.test(host)) return false;
  const origin = req.headers.origin;
  if (origin && origin !== "http://" + host) return false;
  return true;
}
function configView(){
  return { configurable:true, provider:PROVIDER, model:MODEL, baseUrl:BASE_URL,
    hasKey: !!activeKey(), keyFrom: RUNTIME_KEY ? "game" : (envKey() ? "env" : "none"),
    providers:PROVIDERS, defaults:{ model:DEFAULT_MODEL, baseUrl:DEFAULT_BASE } };
}
function applyConfig(b){
  const prov = String(b.provider || "").toLowerCase();
  if (PROVIDERS.indexOf(prov) < 0) return "provider";
  let model = typeof b.model === "string" ? b.model.trim() : "";
  if (model.length > 120 || /[\\s"'<>]/.test(model)) return "model";
  let base = typeof b.baseUrl === "string" ? b.baseUrl.trim().replace(/\\/$/, "") : "";
  if (base){
    if (base.length > 300) return "baseUrl";
    let u; try { u = new URL(base); } catch (e){ return "baseUrl"; }
    if (!/^https?:$/.test(u.protocol) || u.username || u.password) return "baseUrl";
  }
  if (typeof b.key === "string" && b.key){
    const k = b.key.trim();
    if (k.length < 8 || k.length > 400 || /[\\s"'<>]/.test(k)) return "key";
    RUNTIME_KEY = k;
  }
  if (b.clearKey === true) RUNTIME_KEY = "";
  if (prov !== PROVIDER) anthropic = null;
  if (b.key || b.clearKey) anthropic = null;
  PROVIDER = prov;
  MODEL = model || DEFAULT_MODEL[prov] || "";
  BASE_URL = base || DEFAULT_BASE[prov] || "";
  return null;
}
function readBody(req){''')
open(p,"w",encoding="utf-8").write(s)
print("ok server")
# 後續：手動在 server.js 加上讀 .env 的區塊（與 llm/server.groq.js 相同）與檔頭說明，見 apply27_說明.md
