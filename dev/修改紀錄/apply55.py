# v55 LLM P0+P1：源頭錨點修改 + fix55 守衛層。勿重跑。
import re, sys, os
HERE = os.path.dirname(os.path.abspath(__file__))
MOD = open(os.path.join(HERE, "fix55.js"), encoding="utf-8").read()

PARSE_NEW = r'''function parseJsonLoose(text){
  let t = String(text == null ? "" : text);
  t = t.replace(/<think>[\s\S]*?<\/think>/gi, "");
  if (/<think>/i.test(t)) t = t.replace(/[\s\S]*<think>[\s\S]*?(?=\{)/i, ""); /* 未閉合 think：只取其後 JSON */
  t = t.replace(/```(?:json)?/gi, "").trim();
  const a = t.indexOf("{");
  if (a < 0) throw new Error("no json");
  let depth = 0, inStr = false, esc = false, end = -1;
  for (let i = a; i < t.length; i++){
    const ch = t[i];
    if (inStr){ if (esc) esc = false; else if (ch === "\\") esc = true; else if (ch === '"') inStr = false; continue; }
    if (ch === '"') inStr = true;
    else if (ch === "{") depth++;
    else if (ch === "}"){ depth--; if (depth === 0){ end = i; break; } }
  }
  if (end < 0) throw new Error("no json");
  let raw = t.slice(a, end + 1);
  try { return JSON.parse(raw); } catch (e){}
  raw = raw.replace(/,\s*([}\]])/g, "$1"); /* trailing comma */
  return JSON.parse(raw);
}
function contentText55(msg){
  if (!msg) return "";
  let c = msg.content;
  if (Array.isArray(c)) c = c.map(b => typeof b === "string" ? b : (b && (b.text || b.content)) || "").join("");
  if (typeof c === "string" && c.trim()) return c;
  const r = msg.reasoning_content || msg.reasoning || "";
  if (Array.isArray(r)) return r.map(b => typeof b === "string" ? b : (b && (b.text || b.content)) || "").join("");
  return typeof r === "string" ? r : "";
}
function classifyHttp55(st, j){
  const msg = JSON.stringify((j && (j.error || j.message || j)) || "").toLowerCase();
  if (/insufficient|quota|credit|billing|payment|balance/.test(msg)) return "busy";
  if (/api[_ ]?key|unauthorized|authentication|permission|forbidden/.test(msg)) return "key";
  if (/model.*(not found|does not exist|unknown|invalid)|no such model|unknown model/.test(msg)) return "model";
  if (st === 401 || st === 403) return "key";
  if (st === 404) return "model";
  if (st === 429 || st === 402) return "busy";
  return "http";
}'''

VALIDATE_NEW = r'''function validateIntent(o, ctx){
  if (!o || typeof o !== "object" || Array.isArray(o)) throw new Error("bad intent");
  const norm = v => typeof v === "string" ? v.trim().toLowerCase() : v;
  const KIND_ALIAS = { "行動":"action", "提問":"question", "休息":"rest", "使用道具":"use_item",
    "組合":"combo", "背包":"inventory", "前進":"advance", "作弊":"cheat", "不清楚":"unclear" };
  const INTENT_ALIAS = { "感知":"search", "觀察":"search", "搜尋":"search", "交談":"talk", "幫助":"help",
    "攻擊":"attack", "逃跑":"flee", "交易":"trade", "承諾":"promise", "說謊":"lie", "威脅":"threaten",
    "治療":"heal", "潛行":"sneak", "祈禱":"pray", "思考":"think", "移動":"move", "前進":"advance", "順從":"yield" };
  let kind = norm(o.kind); kind = KIND_ALIAS[kind] || kind;
  if (!KINDS.includes(kind)) throw new Error("bad intent kind"); /* {}／找貓格式／缺 kind 一律拒絕，不假成功 */
  let intent = norm(o.intent); intent = INTENT_ALIAS[intent] || intent;
  if ((kind === "action" || kind === "combo") && !INTENT_IDS.includes(intent)) throw new Error("bad intent id");
  const inv = ((ctx && ctx.inventory) || []).map(String);
  const attrRaw = typeof o.attr === "string" ? o.attr.trim() : o.attr;
  const echoRaw = norm(o.echo);
  return {
    kind: kind,
    intent: INTENT_IDS.includes(intent) ? intent : null,
    attr: ATTRS.includes(attrRaw) ? attrRaw : null,
    echo: ECHOS.includes(echoRaw) ? echoRaw : null,
    items: Array.isArray(o.items) ? o.items.filter(x => typeof x === "string").map(x => x.trim()).filter(n => inv.includes(n)).slice(0, 3) : [],
    background: ["help","hinder","none"].includes(norm(o.background)) ? norm(o.background) : "none",
    stance: ["accept","neutral","decline","dismiss","mock","hostile"].includes(norm(o.stance)) ? norm(o.stance) : "neutral",
    risky: o.risky === true,
    clarify: Array.isArray(o.clarify) ? o.clarify.filter(x => typeof x === "string").map(s => clean(s, 30)).filter(s => s && !hasMeta(s)).slice(0, 3) : [],
    summary: typeof o.summary === "string" ? clean(o.summary, 40) : ""
  };
}'''

QUEST_NEW = r'''  function validId(value){ return typeof value === "string" && /^[a-z][a-z0-9_]{0,39}$/i.test(value); }
  function ids(value, limit){
    return Array.isArray(value) && value.length <= limit && value.every(validId) && new Set(value).size === value.length;
  }
  function normalize(value){
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    const v = Object.assign({}, value);
    if (v.protocol !== protocol) return null;
    if (!schema.properties.kind.enum.includes(v.kind)) return null;
    v.goal = typeof v.goal === "string" ? v.goal.slice(0, 100) : "";
    v.reason = typeof v.reason === "string" ? v.reason.slice(0, 160) : "";
    if (!Array.isArray(v.steps)) v.steps = [];
    if (v.kind !== "action") return { protocol:protocol, kind:v.kind, goal:v.goal, reason:v.reason, steps:[] };
    if (!v.goal.trim() || v.steps.length < 1 || v.steps.length > maxSteps) return null;
    const steps = [];
    for (const raw of v.steps){
      if (!raw || typeof raw !== "object") return null;
      const step = {
        actionType: raw.actionType, targetId: raw.targetId,
        toolIds: Array.isArray(raw.toolIds) ? raw.toolIds.slice(0, 4) : [],
        evidenceIds: Array.isArray(raw.evidenceIds) ? raw.evidenceIds.slice(0, 4) : [],
        skillId: typeof raw.skillId === "string" ? raw.skillId : "",
        suggestedCheck: (raw.suggestedCheck && typeof raw.suggestedCheck === "object")
          ? { attribute: raw.suggestedCheck.attribute, dc: raw.suggestedCheck.dc }
          : { attribute:"none", dc:0 }
      };
      const ATTR_ALIAS = { "力量":"力", "敏捷":"敏", "感知":"感", "魅力":"魅", "智力":"智", "none":"none" };
      step.suggestedCheck.attribute = ATTR_ALIAS[step.suggestedCheck.attribute] || step.suggestedCheck.attribute;
      if (!validId(step.actionType) || !validId(step.targetId) ||
          !ids(step.toolIds, 4) || !ids(step.evidenceIds, 4) ||
          (step.skillId !== "" && !validId(step.skillId))) return null;
      const check = step.suggestedCheck;
      if (check.attribute === "none") check.dc = 0;
      else {
        if (!attributes.includes(check.attribute)) { check.attribute = "none"; check.dc = 0; }
        else check.dc = Math.max(1, Math.min(30, Math.round(Number(check.dc) || 12)));
      }
      steps.push(step);
    }
    return { protocol:protocol, kind:"action", goal:v.goal, reason:v.reason, steps:steps };
  }
  function validate(value){ return normalize(value); }'''

def sub(s, old, new, path, required=True, count=None):
    n = s.count(old)
    if required and n == 0: raise AssertionError("anchor missing in %s: %s" % (path, old[:80]))
    if count is not None and n != count: raise AssertionError("anchor count %d != %d in %s: %s" % (n, count, path, old[:80]))
    return s.replace(old, new)

def regex_sub(s, pat, new, path, required=True):
    s2, n = re.subn(pat, lambda m: new, s, flags=re.S)
    if required and n == 0: raise AssertionError("regex anchor missing in %s: %s" % (path, pat[:80]))
    return s2

def common(s, path):
    # parseJsonLoose + helpers
    s = regex_sub(s, r'function parseJsonLoose\(text\)\{.*?\n\}', PARSE_NEW, path)
    s = regex_sub(s, r'function validateIntent\(o, ctx\)\{.*?\n\}', VALIDATE_NEW, path)
    # checkStory typeof
    s = sub(s, 'function checkStory(text, ctx, extraAllowed, opts){\n  const t = clean(text, 400);',
               'function checkStory(text, ctx, extraAllowed, opts){\n  if (typeof text !== "string") return { ok:false, reason:"bad-type" };\n  const t = clean(text, 400);', path)
    # quest validate -> normalize (replace exact..validate block)
    s = regex_sub(s, r'  function exact\(value, spec\)\{.*?  function job\(task, text\)\{',
                  QUEST_NEW + '\n  function job(task, text){', path)
    # quest handle retry once
    s = sub(s, '''    const result = validate(await runJob("intent", job(task, text), { text:text, questIntent:true }));
    return result ? { ok:true, result:result } : { ok:false, error:"quest-format" };''',
               '''    let result = validate(await runJob("intent", job(task, text), { text:text, questIntent:true }));
    if (!result){
      const j2 = job(task, text);
      j2.user += "\\n上一次回覆格式不合格。只輸出 quest-intent-v1 JSON：protocol、kind、goal、reason、steps；每步含 actionType、targetId、toolIds、evidenceIds、skillId、suggestedCheck{attribute,dc}。不要多餘文字。";
      try { result = validate(await runJob("intent", j2, { text:text, questIntent:true, repair:true })); } catch (e){ result = null; }
    }
    return result ? { ok:true, result:result } : { ok:false, error:"quest-format" };''', path)
    # handleApi intent validate throw -> ok:false
    s = sub(s, '''    const raw = await runJob("intent", intentPrompt(ctx, text), { text, ctx });
    return { ok:true, result: validateIntent(raw, ctx) };''',
               '''    const raw = await runJob("intent", intentPrompt(ctx, text), { text, ctx });
    try { return { ok:true, result: validateIntent(raw, ctx) }; }
    catch (e){ return { ok:false, error:"format", reason:"bad-intent" }; }''', path)
    # narrate must_keep into ruling
    s = s.replace('changes: (payload.changes || []).slice(0, 8)',
                  'changes: (payload.changes || []).slice(0, 8), must_keep: (payload.must_keep || []).slice(0, 3),\n    story: payload.ctx && payload.ctx.story ? payload.ctx.story : undefined')
    return s

def html(s, path):
    s = common(s, path)
    # statusCode body-aware
    s = sub(s, 'function statusCode(st){ return st === 401 || st === 403 ? "key" : st === 404 ? "model" : st === 429 ? "busy" : "http"; }',
               'function statusCode(st, j){ return classifyHttp55(st, j); }', path)
    # httpJson signal threading
    s = sub(s, 'function httpJson(url, opt, ms){', 'function httpJson(url, opt, ms, signal){', path)
    s = sub(s, '    if (ctl) o.signal = ctl.signal;',
               '    if (ctl) o.signal = ctl.signal;\n    if (signal && ctl){ if (signal.aborted) ctl.abort(); else signal.addEventListener("abort", function(){ ctl.abort(); }, { once:true }); }', path)
    # runJob signature + anthropic
    s = sub(s, 'async function runJob(kind, job){', 'async function runJob(kind, job, payload, signal){', path, required=False)
    s = s.replace('body:JSON.stringify({ model:model, max_tokens:job.maxTokens || 2000, system:job.system,',
                  'body:JSON.stringify({ model:model, max_tokens:job.maxTokens || 2000, system:job.system, output_config:{ format:{ type:"json_schema", schema:job.schema } },')
    s = s.replace('}, ms);\n      if (!r.ok) throw err(statusCode(r.status));',
                  '}, ms, signal);\n      if (!r.ok) throw err(statusCode(r.status, r.j));')
    s = s.replace('''      var text = ((r.j && r.j.content) || []).filter(function(b){ return b.type === "text"; })
        .map(function(b){ return b.text; }).join("");''',
                  '      var text = contentText55({ content: r.j && r.j.content });')
    # compat full
    s = sub(s, '''    var full = { model:model, messages:messages, temperature:0.6 };
    if (p.json === "schema") full.response_format = { type:"json_schema", json_schema:{ name:"teller", strict:false, schema:job.schema } };
    else full.response_format = { type:"json_object" };
    if (p.effort) full.reasoning_effort = "low";
    if (job.maxOut) full.max_tokens = job.maxOut;''',
               '''    var full = { model:model, messages:messages, temperature:0.2, max_tokens: job.maxOut || job.maxTokens || 2000 };
    full.response_format = { type:"json_schema", json_schema:{ name:"teller", strict:false, schema:job.schema } };
    if (p.effort || /qwen3|deepseek|gpt-5|^o[134]/i.test(model)) full.reasoning_effort = "low";''', path)
    s = sub(s, '''    var rr = await httpJson(p.base + "/chat/completions", { method:"POST", headers:headers, body:JSON.stringify(full) }, ms);
    if (rr.status === 400 || rr.status === 422)
      rr = await httpJson(p.base + "/chat/completions", { method:"POST", headers:headers, body:JSON.stringify({ model:model, messages:messages }) }, ms);
    if (!rr.ok) throw err(statusCode(rr.status));
    var msg = rr.j && rr.j.choices && rr.j.choices[0] && rr.j.choices[0].message;
    if (!msg || !msg.content) throw err("format");
    try { return parseJsonLoose(stripThink(msg.content)); } catch (e){ throw err("format"); }''',
               '''    var rr = await httpJson(p.base + "/chat/completions", { method:"POST", headers:headers, body:JSON.stringify(full) }, ms, signal);
    if (rr.status === 400 || rr.status === 422){
      var full2 = Object.assign({}, full, { response_format:{ type:"json_object" } });
      rr = await httpJson(p.base + "/chat/completions", { method:"POST", headers:headers, body:JSON.stringify(full2) }, ms, signal);
    }
    if (rr.status === 400 || rr.status === 422)
      rr = await httpJson(p.base + "/chat/completions", { method:"POST", headers:headers, body:JSON.stringify({ model:model, messages:messages, max_tokens:full.max_tokens }) }, ms, signal);
    if (!rr.ok) throw err(statusCode(rr.status, rr.j));
    var msg = rr.j && rr.j.choices && rr.j.choices[0] && rr.j.choices[0].message;
    var content = contentText55(msg);
    if (!content) throw err("format");
    try { return parseJsonLoose(content); } catch (e){ throw err("format"); }''', path)
    # call timeout true cancel
    s = regex_sub(s, r'  function call\(kind, body, ms\)\{\n    var ctl = typeof AbortController[^\n]*\n    var timer;\n    var limit = new Promise.*?  \}\n  function test\(\)\{',
        '''  function call(kind, body, ms){
    var ctl = typeof AbortController === "function" ? new AbortController() : null;
    var timer = setTimeout(function(){ if (ctl) ctl.abort(); }, ms || 20000);
    return handleApi(kind, body, ctl ? ctl.signal : null).then(function(j){ clearTimeout(timer); return j; },
      function(e){ clearTimeout(timer); throw (ctl && ctl.signal.aborted) ? err("timeout") : e; });
  }
  function test(){''', path)
    # handleApi signal threading (BYOK copy; web WebTeller copy has no signal param, harmless)
    s = s.replace('async function handleApi(kind, body){', 'async function handleApi(kind, body, signal){')
    s = s.replace('return QuestIntentProtocol.handle(ctx.task, text, runJob);',
                  'return QuestIntentProtocol.handle(ctx.task, text, function(k, j, p){ return runJob(k, j, p, signal); });')
    s = s.replace('await runJob("intent", intentPrompt(ctx, text), { text, ctx })',
                  'await runJob("intent", intentPrompt(ctx, text), { text, ctx }, signal)')
    s = s.replace('await runJob("narrate", narratePrompt(ctx, body), body)',
                  'await runJob("narrate", narratePrompt(ctx, body), body, signal)')
    s = s.replace('await runJob("novel", job, job.journey)', 'await runJob("novel", job, job.journey, signal)')
    s = s.replace('await runJob("scene", scenePrompt(ctx, body), body)',
                  'await runJob("scene", scenePrompt(ctx, body), body, signal)')
    s = s.replace('await runJob("npc", npcPrompt(ctx, body), body)',
                  'await runJob("npc", npcPrompt(ctx, body), body, signal)')
    # listModels filter + classify
    s = s.replace('''        if (!r.ok) fail(r.status === 401 || r.status === 403 ? "key" :
          r.status === 429 ? "busy" : r.status === 404 ? "model" : "http");''',
                  '        if (!r.ok) fail(classifyHttp55(r.status, j));')
    s = s.replace('        if (!id || seen[id]) return;',
                  '        if (!id || seen[id] || /embed|whisper|tts|rerank|guard|moderation/i.test(id)) return;')
    # skill明示
    s = s.replace('自創技能會經主神天平評估', '自創技能會經規則天平評估（不經說書人判讀）')
    s = s.replace('提交主神裁定', '提交規則天平裁定')
    s = s.replace('交給主神裁定', '交給規則天平裁定')
    # version + append
    assert 'GAME_VERSION = "v54"' in s, path
    s = s.replace('GAME_VERSION = "v54"', 'GAME_VERSION = "v55"')
    assert 'v55 LLM P0+P1' not in s, path
    i = s.rfind("\n</script>")
    assert i > 0
    s = s[:i] + "\n" + MOD + s[i:]
    return s

def server(s, path):
    s = common(s, path)
    s = regex_sub(s, r'function statusCode\(st\)\{.*?\n\}', 'function statusCode(st, j){ return classifyHttp55(st, j); }', path)
    s = s.replace('throw errCode(statusCode(r.status))', 'throw errCode(statusCode(r.status, r.j))')
    s = s.replace('const text = resp.content.filter(b => b.type === "text").map(b => b.text).join("");',
                  'const text = contentText55({ content: resp.content });')
    s = sub(s, '''  const full = { model, messages };
  if (!c.noTemp) full.temperature = 0.6;
  if (c.json === "schema") full.response_format = { type:"json_schema", json_schema:{ name:"teller", strict:false, schema: job.schema } };
  else full.response_format = { type:"json_object" };
  if (c.effort) full.reasoning_effort = "low";
  if (job.maxOut) full.max_tokens = job.maxOut; /* 小說比較長，有的服務預設上限太短 */''',
               '''  const full = { model, messages, max_tokens: job.maxOut || job.maxTokens || 2000 };
  if (!c.noTemp) full.temperature = 0.2;
  full.response_format = { type:"json_schema", json_schema:{ name:"teller", strict:false, schema: job.schema } };
  if (c.effort || /qwen3|deepseek|gpt-5|^o[134]/i.test(model)) full.reasoning_effort = "low";''', path)
    s = sub(s, '''  if (r.status === 400 || r.status === 422){
    r = await httpJson(base + "/chat/completions", { method:"POST", headers, body:JSON.stringify({ model, messages }) }, ms);
  }
  if (!r.ok) throw errCode(statusCode(r.status, r.j));
  const msg = r.j && r.j.choices && r.j.choices[0] && r.j.choices[0].message;
  if (!msg || !msg.content) throw errCode("format");
  try { return parseJsonLoose(stripThink(msg.content)); } catch (e){ throw errCode("format"); }''',
               '''  if (r.status === 400 || r.status === 422){
    r = await httpJson(base + "/chat/completions", { method:"POST", headers, body:JSON.stringify(Object.assign({}, full, { response_format:{ type:"json_object" } })) }, ms);
  }
  if (r.status === 400 || r.status === 422){
    r = await httpJson(base + "/chat/completions", { method:"POST", headers, body:JSON.stringify({ model, messages, max_tokens:full.max_tokens }) }, ms);
  }
  if (!r.ok) throw errCode(statusCode(r.status, r.j));
  const msg = r.j && r.j.choices && r.j.choices[0] && r.j.choices[0].message;
  const content = contentText55(msg);
  if (!content) throw errCode("format");
  try { return parseJsonLoose(content); } catch (e){ throw errCode("format"); }''', path)
    # CSP 四家 origin
    s = sub(s, "\"content-security-policy\":\"default-src 'self' 'unsafe-inline' data: blob:; connect-src 'self'\"",
               "\"content-security-policy\":\"default-src 'self' 'unsafe-inline' data: blob:; connect-src 'self' https://api.groq.com https://generativelanguage.googleapis.com https://openrouter.ai https://api.anthropic.com\"", path)
    return s

for path in sys.argv[1:]:
    s = open(path, encoding="utf-8").read()
    s = server(s, path) if path.endswith("server.js") else html(s, path)
    open(path, "w", encoding="utf-8").write(s)
    print("ok", path)
