/* 雲端：輕量 Supabase 用戶端（Phase 2）。只用瀏覽器原生 fetch，不引入 SDK。
 * Header 規範（新版 sb_publishable_ 金鑰，非 JWT）：
 *   - 每個請求都帶 apikey: <公開金鑰>；
 *   - 只有已登入、持有使用者 access_token 的請求才帶 Authorization: Bearer <access_token>；
 *   - 公開金鑰永遠不放進 Authorization。
 * 依賴全部可注入（fetch、storage、now、crypto），方便單元測試以 mock 驗證。
 * 網路錯誤一律回 { ok:false, reason } 而不拋錯，呼叫端據此退回本機模式。 */
import { supabaseConfigCheck } from '../config/supabase.js';

var SUPABASE_SESSION_KEY = "huixiang_auth_v1";
var SUPABASE_PKCE_KEY = "huixiang_pkce_v1";

function makeSupabaseClient(opts){
  opts = opts || {};
  var url = String(opts.url || "").replace(/\/+$/, "");
  var key = String(opts.key || "");
  var check = (typeof supabaseConfigCheck === "function") ? supabaseConfigCheck(url, key)
    : { ok:!!(url && key), reason:url && key ? "" : "unconfigured" };
  function doFetch(){ var f = opts.fetch || (typeof fetch === "function" ? fetch : null); return f; }
  function storage(){ return opts.storage || (typeof StorageAdapter !== "undefined" ? StorageAdapter : null); }
  function now(){ return opts.now ? opts.now() : Date.now(); }
  function cryptoApi(){ return opts.crypto || (typeof crypto !== "undefined" ? crypto : null); }

  function configured(){ return check.ok; }
  function configReason(){ return check.reason; }

  /* ---------- session ---------- */
  function readSession(){
    var st = storage();
    var s = st ? st.getJSON(SUPABASE_SESSION_KEY, null) : null;
    return s && s.access_token && s.user && s.user.id ? s : null;
  }
  function writeSession(s){
    var st = storage();
    if (!st) return;
    try {
      if (s) st.set(SUPABASE_SESSION_KEY, JSON.stringify(s));
      else st.remove(SUPABASE_SESSION_KEY);
    } catch (e){}
  }
  function toSession(data){
    if (!data || !data.access_token) return null;
    var exp = data.expires_at ? Number(data.expires_at) * 1000
      : now() + (Number(data.expires_in) || 3600) * 1000;
    var u = data.user || {};
    return { access_token:data.access_token, refresh_token:data.refresh_token || null,
      expires_at:exp, user:{ id:u.id || null, email:u.email || null } };
  }

  /* ---------- HTTP ---------- */
  function headers(token, extra){
    var h = { "apikey":key, "Content-Type":"application/json" };
    if (token) h["Authorization"] = "Bearer " + token;
    if (extra) Object.keys(extra).forEach(function(k){ h[k] = extra[k]; });
    return h;
  }
  function request(method, path, body, token, extra){
    if (!configured()) return Promise.resolve({ ok:false, reason:"unconfigured", status:0, data:null });
    var f = doFetch();
    if (!f) return Promise.resolve({ ok:false, reason:"offline", status:0, data:null });
    var init = { method:method, headers:headers(token, extra) };
    if (body !== undefined) init.body = JSON.stringify(body);
    var p;
    try { p = Promise.resolve(f(url + path, init)); }
    catch (e){ return Promise.resolve({ ok:false, reason:"offline", status:0, data:null }); }
    return p.then(function(res){
      var status = res && res.status || 0;
      var parse = (res && typeof res.text === "function") ? res.text() : Promise.resolve("");
      return Promise.resolve(parse).then(function(txt){
        var data = null;
        try { data = txt ? JSON.parse(txt) : null; } catch (e){ data = null; }
        if (res && res.ok) return { ok:true, status:status, data:data, reason:"" };
        var msg = data && (data.error_description || data.msg || data.message || data.error) || "";
        return { ok:false, status:status, data:data, reason:"http-" + status, message:String(msg) };
      });
    }, function(){ return { ok:false, reason:"offline", status:0, data:null }; });
  }

  /* 取得有效 session：到期前 60 秒自動續期，失敗清掉 session 回 null */
  function session(){
    var s = readSession();
    if (!s) return Promise.resolve(null);
    if (s.expires_at - now() > 60000) return Promise.resolve(s);
    if (!s.refresh_token){ writeSession(null); return Promise.resolve(null); }
    return request("POST", "/auth/v1/token?grant_type=refresh_token", { refresh_token:s.refresh_token }, null)
      .then(function(r){
        if (r.ok){ var ns = toSession(r.data); writeSession(ns); return ns; }
        if (r.reason === "offline") return null; /* 離線先不清 session，下次再試 */
        writeSession(null);
        return null;
      });
  }
  function user(){ var s = readSession(); return s ? s.user : null; }

  function finishAuth(r){
    if (!r.ok) return r;
    var s = toSession(r.data);
    if (s && s.user.id){ writeSession(s); return { ok:true, session:s, user:s.user }; }
    /* 註冊需要先到信箱確認：沒有 session，但請求成功 */
    return { ok:true, session:null, user:(r.data && (r.data.user || r.data)) || null, needsConfirm:true };
  }

  function withRedirect(path, redirectTo){
    return redirectTo ? path + (path.indexOf("?") >= 0 ? "&" : "?") + "redirect_to=" + encodeURIComponent(redirectTo) : path;
  }
  function signUp(email, password, redirectTo){
    return request("POST", withRedirect("/auth/v1/signup", redirectTo), { email:email, password:password }, null).then(finishAuth);
  }
  function signInPassword(email, password){
    return request("POST", "/auth/v1/token?grant_type=password", { email:email, password:password }, null).then(finishAuth);
  }
  function sendOtp(email, redirectTo){
    return request("POST", withRedirect("/auth/v1/otp", redirectTo), { email:email, create_user:true }, null);
  }
  function verifyOtp(email, token){
    return request("POST", "/auth/v1/verify", { email:email, token:String(token || "").trim(), type:"email" }, null).then(finishAuth);
  }
  function resetPassword(email, redirectTo){
    return request("POST", withRedirect("/auth/v1/recover", redirectTo), { email:email }, null);
  }
  function updatePassword(password){
    return session().then(function(s){
      if (!s) return { ok:false, reason:"signed-out" };
      return request("PUT", "/auth/v1/user", { password:password }, s.access_token);
    });
  }
  function signOut(){
    var s = readSession();
    writeSession(null);
    if (!s) return Promise.resolve({ ok:true });
    return request("POST", "/auth/v1/logout", {}, s.access_token).then(function(){ return { ok:true }; });
  }

  /* ---------- PKCE（Google） ---------- */
  function b64url(bytes){
    var bin = "";
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    var b64 = typeof btoa === "function" ? btoa(bin) : Buffer.from(bin, "binary").toString("base64");
    return b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function randomVerifier(){
    var c = cryptoApi();
    var bytes = new Uint8Array(48);
    if (!c || typeof c.getRandomValues !== "function") return null;
    c.getRandomValues(bytes);
    return b64url(bytes);
  }
  function challengeFor(verifier){
    var c = cryptoApi();
    if (!c || !c.subtle || typeof c.subtle.digest !== "function") return Promise.resolve(null);
    var data = new Uint8Array(verifier.length);
    for (var i = 0; i < verifier.length; i++) data[i] = verifier.charCodeAt(i) & 0xff;
    return Promise.resolve(c.subtle.digest("SHA-256", data)).then(function(buf){ return b64url(new Uint8Array(buf)); });
  }
  function oauthSupported(){
    var c = cryptoApi();
    return configured() && !!(c && c.subtle && typeof c.getRandomValues === "function");
  }
  /* 產生 Google 登入網址；verifier 存本機，回跳後交換 session */
  function googleUrl(redirectTo){
    if (!oauthSupported()) return Promise.resolve({ ok:false, reason:"unsupported" });
    var verifier = randomVerifier();
    if (!verifier) return Promise.resolve({ ok:false, reason:"unsupported" });
    return challengeFor(verifier).then(function(ch){
      if (!ch) return { ok:false, reason:"unsupported" };
      var st = storage();
      try { if (st) st.set(SUPABASE_PKCE_KEY, JSON.stringify({ v:verifier, at:now() })); } catch (e){}
      return { ok:true, url:url + "/auth/v1/authorize?provider=google&redirect_to=" + encodeURIComponent(redirectTo) +
        "&code_challenge=" + encodeURIComponent(ch) + "&code_challenge_method=s256" };
    });
  }

  /* 解析回跳網址：?code=（PKCE）、#access_token=（Email 連結）、錯誤參數。
   * 回傳 { kind, code, tokens, error, recovery, cleanUrl }；不是回跳網址時 kind 為 "none"。 */
  function parseCallback(href){
    var u;
    try { u = new URL(href); } catch (e){ return { kind:"none", cleanUrl:href }; }
    var hash = new URLSearchParams((u.hash || "").replace(/^#/, ""));
    var q = u.searchParams;
    var AUTH_KEYS = ["code", "error", "error_code", "error_description", "access_token", "refresh_token",
      "expires_in", "expires_at", "token_type", "type", "provider_token", "provider_refresh_token"];
    var TRIGGERS = ["code", "error", "error_description", "access_token"];
    var touched = TRIGGERS.some(function(k){ return q.has(k) || hash.has(k); });
    if (!touched) return { kind:"none", cleanUrl:href };
    AUTH_KEYS.forEach(function(k){ q.delete(k); hash.delete(k); });
    var rest = hash.toString();
    var cleanUrl = u.origin + u.pathname + (q.toString() ? "?" + q.toString() : "") + (rest ? "#" + rest : "");
    var src = new URLSearchParams((u.hash || "").replace(/^#/, ""));
    var sq = new URL(href).searchParams;
    var err = sq.get("error_description") || src.get("error_description") || sq.get("error") || src.get("error");
    if (err) return { kind:"error", error:err, cleanUrl:cleanUrl };
    if (sq.get("code")) return { kind:"code", code:sq.get("code"), cleanUrl:cleanUrl };
    if (src.get("access_token")){
      return { kind:"tokens", recovery:src.get("type") === "recovery", cleanUrl:cleanUrl,
        tokens:{ access_token:src.get("access_token"), refresh_token:src.get("refresh_token"),
          expires_in:Number(src.get("expires_in")) || 3600, expires_at:Number(src.get("expires_at")) || 0 } };
    }
    return { kind:"none", cleanUrl:cleanUrl };
  }

  /* 處理回跳：交換 session（PKCE code 或 Email 連結 token），回傳 { handled, ok, error, recovery, cleanUrl } */
  function handleCallback(href){
    var cb = parseCallback(href);
    if (cb.kind === "none") return Promise.resolve({ handled:false, cleanUrl:cb.cleanUrl });
    var done = function(extra){ return Object.assign({ handled:true, cleanUrl:cb.cleanUrl }, extra); };
    if (cb.kind === "error") return Promise.resolve(done({ ok:false, error:cb.error }));
    if (!configured()) return Promise.resolve(done({ ok:false, error:"unconfigured" }));
    if (cb.kind === "code"){
      var st = storage();
      var pk = st ? st.getJSON(SUPABASE_PKCE_KEY, null) : null;
      try { if (st) st.remove(SUPABASE_PKCE_KEY); } catch (e){}
      if (!pk || !pk.v) return Promise.resolve(done({ ok:false, error:"missing-verifier" }));
      return request("POST", "/auth/v1/token?grant_type=pkce", { auth_code:cb.code, code_verifier:pk.v }, null)
        .then(finishAuth).then(function(r){ return done({ ok:!!(r.ok && r.session), error:r.ok ? null : (r.message || r.reason) }); });
    }
    /* Email 連結：先拿 token 查使用者，確認有效再存 session */
    var t = cb.tokens;
    return request("GET", "/auth/v1/user", undefined, t.access_token).then(function(r){
      if (!r.ok || !r.data || !r.data.id) return done({ ok:false, error:r.message || r.reason });
      var s = toSession(Object.assign({}, t, { user:r.data }));
      writeSession(s);
      return done({ ok:true, recovery:!!cb.recovery });
    });
  }

  /* ---------- PostgREST ---------- */
  function rest(method, path, body, prefer){
    return session().then(function(s){
      if (!s) return { ok:false, reason:"signed-out", status:0, data:null };
      var extra = prefer ? { "Prefer":prefer } : null;
      return request(method, "/rest/v1/" + path, body, s.access_token, extra).then(function(r){
        if (r.status === 401) writeSession(null);
        return r;
      });
    });
  }

  return { configured:configured, configReason:configReason, oauthSupported:oauthSupported,
    session:session, user:user, signUp:signUp, signInPassword:signInPassword, sendOtp:sendOtp,
    verifyOtp:verifyOtp, resetPassword:resetPassword, updatePassword:updatePassword, signOut:signOut,
    googleUrl:googleUrl, parseCallback:parseCallback, handleCallback:handleCallback, rest:rest,
    challengeFor:challengeFor, headers:headers };
}
export { makeSupabaseClient, SUPABASE_SESSION_KEY, SUPABASE_PKCE_KEY };
