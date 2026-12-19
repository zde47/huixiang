/* 雲端：同步狀態機（Phase 2）。流程與規則見 docs/phase2-design.md 第 3 節。
 *   pulling → 圖鑑／通關紀錄聯集 → planning（三方基準）→
 *   push-local | pull-remote | auto | conflict(等玩家選) → pushing → synced
 * 任何網路錯誤：退回本機模式、低調提示一次，本機資料不動。
 * 依賴可注入（client、storage、merge、history、now、hooks），網頁版與未設定時不發任何請求。 */
import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../config/supabase.js';
import { makeSupabaseClient } from './supabaseClient.js';
import { CloudMerge } from './merge.js';
import { RunHistory } from '../state/history.js';

var CLOUD_KEYS = {
  meta:"huixiang_meta_v1", codex:"huixiang_codex_v1", prev:"huixiang_prev_v1",
  save:"huixiang_save_v2", base:"huixiang_sync_v1"
};

function makeCloudSync(opts){
  opts = opts || {};
  var client = opts.client, merge = opts.merge, hist = opts.history;
  var hooks = Object.assign({}, opts.hooks || {});
  var running = null, pending = null, notified = false;
  var info = { state:"idle", message:"", lastSyncAt:null };

  function store(){ return opts.storage || (typeof StorageAdapter !== "undefined" ? StorageAdapter : null); }
  function now(){ return opts.now ? opts.now() : Date.now(); }
  function isWeb(){ return typeof opts.isWeb === "function" ? !!opts.isWeb() : false; }
  function hook(name){ return typeof hooks[name] === "function" ? hooks[name] : null; }
  function readJSON(k){ var st = store(); return st ? st.getJSON(k, null) : null; }
  function writeJSON(k, v){
    var st = store();
    if (!st) return false;
    try { if (v == null) st.remove(k); else st.set(k, JSON.stringify(v)); return true; }
    catch (e){ return false; }
  }
  function setState(state, message){
    info.state = state; info.message = message || "";
    var f = hook("onStatus"); if (f) try { f(status()); } catch (e){}
  }

  function available(){ return !isWeb() && !!(client && client.configured()); }
  function signedUser(){ return client && client.user ? client.user() : null; }
  function status(){
    var u = available() ? signedUser() : null;
    var base = readJSON(CLOUD_KEYS.base);
    return { available:available(), web:isWeb(), configured:!!(client && client.configured()),
      reason:isWeb() ? "web" : (client ? client.configReason() : "unconfigured"),
      signedIn:!!u, email:u ? u.email : null, state:info.state, message:info.message,
      lastSyncAt:info.lastSyncAt || (base && u && base.userId === u.id ? base.lastSyncAt : null),
      pendingConflict:!!pending };
  }

  /* ---------- 本機快照與基準 ---------- */
  function validMeta(m){ return !!(m && typeof m === "object" && m.v === 1 && Array.isArray(m.travelers)); }
  function validSave(s){ return !!(s && typeof s === "object" && [2,3,4].indexOf(s.version) >= 0); }
  function localSnap(){
    return { meta:readJSON(CLOUD_KEYS.meta), save:readJSON(CLOUD_KEYS.save), prev:readJSON(CLOUD_KEYS.prev) };
  }
  function snapHash(sn){ return merge.hash(JSON.stringify([sn.meta || null, sn.save || null, sn.prev || null])); }
  function baseline(uid){
    var b = readJSON(CLOUD_KEYS.base);
    return b && b.userId === uid ? b : null;
  }
  function writeBaseline(uid, remoteAt, sn){
    var b = { userId:uid, remoteAt:remoteAt || 0, localHash:snapHash(sn),
      saveId:merge.saveId(sn.save), lastSyncAt:new Date(now()).toISOString() };
    writeJSON(CLOUD_KEYS.base, b);
    info.lastSyncAt = b.lastSyncAt;
    return b;
  }
  function timeOf(v){ var t = Date.parse(v); return isFinite(t) ? t : 0; }
  function runLive(){ var f = hook("isRunLive"); try { return !!(f && f()); } catch (e){ return false; } }

  /* 套用到本機（只寫通過格式檢查的資料） */
  function applyLocal(meta, save, prev){
    if (meta !== undefined){ if (meta == null || validMeta(meta)) writeJSON(CLOUD_KEYS.meta, meta); }
    if (save !== undefined){ if (save == null || validSave(save)) writeJSON(CLOUD_KEYS.save, save); }
    if (prev !== undefined && prev != null) writeJSON(CLOUD_KEYS.prev, prev);
    var f = hook("onApplied"); if (f) try { f(); } catch (e){}
  }

  /* ---------- 推送 ---------- */
  function runRow(uid, r){
    return { user_id:uid, client_run_id:r.clientRunId, seed:r.seed || null,
      mode:r.mode === "tavern" ? "tavern" : "main", quest:r.quest || null, ending:r.ending || null,
      grade:(r.score && r.score.grade) || null, score:(r.score && Number(r.score.total)) || 0,
      shards:Number(r.shards) || 0, turns_used:Number(r.turnsUsed) || 0,
      ended_at:r.endedAt || new Date(now()).toISOString(), payload:r };
  }
  function pushRuns(uid, list){
    list = (list || []).filter(function(r){ return r && r.clientRunId && r.devDirty !== true; });
    var chunks = [];
    for (var i = 0; i < list.length; i += 50) chunks.push(list.slice(i, i + 50));
    return chunks.reduce(function(p, chunk){
      return p.then(function(prevRes){
        if (prevRes && !prevRes.ok) return prevRes;
        return client.rest("POST", "run_records?on_conflict=user_id,client_run_id",
          chunk.map(function(r){ return runRow(uid, r); }), "resolution=ignore-duplicates,return=minimal");
      });
    }, Promise.resolve({ ok:true }));
  }
  function pushProfile(uid, fields){
    var body = Object.assign({ user_id:uid }, fields);
    return client.rest("POST", "player_profiles?on_conflict=user_id", [body],
      "resolution=merge-duplicates,return=representation");
  }
  function pushFull(uid, sn, codex){
    var sentAt = new Date(now()).toISOString();
    return pushProfile(uid, { meta:sn.meta || null, codex:codex || null, prev_run:sn.prev || null,
      active_save:sn.save || null, client_updated_at:sentAt }).then(function(r){
      if (!r.ok) return r;
      var row = Array.isArray(r.data) ? r.data[0] : r.data;
      writeBaseline(uid, timeOf((row && row.client_updated_at) || sentAt), sn);
      return { ok:true };
    });
  }

  function fail(r){
    if (r && r.reason === "signed-out"){ setState("signed-out"); return { ok:false, reason:"signed-out" }; }
    setState("error", "同步暫時失敗，已改用本機紀錄，下次再試。");
    var f = hook("notify");
    if (f && !notified){ notified = true; try { f("雲端同步暫時失敗，進度都留在這台裝置上。"); } catch (e){} }
    return { ok:false, reason:(r && r.reason) || "error" };
  }

  /* ---------- 主流程 ---------- */
  function syncNow(o){
    if (running) return running;
    if (!available()) return Promise.resolve({ ok:false, state:"local", reason:isWeb() ? "web" : "unconfigured" });
    setState("pulling");
    running = client.session().then(function(s){
      if (!s || !s.user || !s.user.id) return fail({ reason:"signed-out" });
      var uid = s.user.id;
      return Promise.all([
        client.rest("GET", "player_profiles?select=*&user_id=eq." + encodeURIComponent(uid)),
        client.rest("GET", "run_records?select=client_run_id,payload,ended_at&order=ended_at.desc&limit=500")
      ]).then(function(res){
        var pr = res[0], rr = res[1];
        if (!pr.ok) return fail(pr);
        if (!rr.ok) return fail(rr);
        var remote = Array.isArray(pr.data) ? (pr.data[0] || null) : null;
        var remoteRuns = (rr.data || []).map(function(row){
          return Object.assign({}, row.payload || {}, { clientRunId:row.client_run_id, endedAt:(row.payload && row.payload.endedAt) || row.ended_at });
        });
        /* 1. 通關紀錄與圖鑑聯集（不受衝突影響） */
        var mr = merge.mergeRuns(hist.list(), remoteRuns);
        hist.mergeIn(mr.toLocal);
        var finished = {};
        mr.all.forEach(function(r){ finished[r.clientRunId] = true; });
        var localCodex = readJSON(CLOUD_KEYS.codex);
        var codex = merge.mergeCodex(localCodex, remote && remote.codex);
        if (codex && JSON.stringify(codex) !== JSON.stringify(localCodex)) writeJSON(CLOUD_KEYS.codex, codex);
        return pushRuns(uid, mr.toUpload).then(function(up){
          if (!up.ok) return fail(up);
          setState("planning");
          return plan(uid, remote, codex, finished, o);
        });
      });
    }).then(function(r){ running = null; return r; }, function(e){ running = null; return fail({ reason:"error" }); });
    return running;
  }

  function plan(uid, remote, codex, finished, o){
    var sn = localSnap();
    if (runLive()){
      /* 進行中的一局：只同步圖鑑與紀錄，旅人與存檔延後到回大廳 */
      return pushProfile(uid, { codex:codex }).then(function(r){
        if (!r.ok) return fail(r);
        setState("deferred", "旅途進行中，旅人與存檔等回大廳再同步。");
        return { ok:true, state:"deferred" };
      });
    }
    var base = baseline(uid);
    var remoteAt = remote ? timeOf(remote.client_updated_at) : 0;
    var mode = merge.syncMode(base, remoteAt, snapHash(sn), !!remote);
    if (pending && pending.uid === uid && (mode === "noop" || mode === "push")) mode = "merge";
    if (mode === "noop") return done(uid, "noop", remoteAt, sn);
    if (mode === "push") return pushFull(uid, sn, codex).then(function(r){ return r.ok ? finish("push") : fail(r); });
    var remoteSnap = { meta:remote ? remote.meta : null, save:remote ? remote.active_save : null, prev:remote ? remote.prev_run : null };
    if (mode === "pull"){
      var rs = merge.liveSave(remoteSnap.save, finished);
      if (rs && base && base.saveId && merge.saveId(rs) === base.saveId && !sn.save) rs = null;
      applyLocal(validMeta(remoteSnap.meta) ? remoteSnap.meta : sn.meta, rs, remoteSnap.prev);
      return pushFull(uid, localSnap(), codex).then(function(r){ return r.ok ? finish("pull") : fail(r); });
    }
    var input = { localMeta:sn.meta, remoteMeta:validMeta(remoteSnap.meta) ? remoteSnap.meta : null,
      localSave:sn.save, remoteSave:validSave(remoteSnap.save) ? remoteSnap.save : null,
      finishedIds:finished, lastSaveId:base ? base.saveId : null };
    var p = merge.planProfile(input);
    var prev = sn.prev || remoteSnap.prev || null;
    if (p.kind === "conflict"){
      pending = { uid:uid, plan:p, input:input, prev:prev, codex:codex };
      setState("conflict", "兩邊的進度不同，請選擇要保留的內容。");
      var ask = hook("askConflict"); if (ask) try { ask(p); } catch (e){}
      return pushProfile(uid, { codex:codex }).then(function(){ return { ok:true, state:"conflict", plan:p }; });
    }
    if (p.kind === "remote-only" || p.kind === "auto") applyLocal(p.meta, p.save, prev);
    else if (p.kind === "local-only" && sn.save && !p.save) applyLocal(undefined, null, undefined); /* 本機存檔是已結束的舊局 */
    return pushFull(uid, localSnap(), codex).then(function(r){ return r.ok ? finish(p.kind) : fail(r); });
  }
  function done(uid, kind, remoteAt, sn){
    writeBaseline(uid, remoteAt, sn);
    return finish(kind);
  }
  function finish(kind){
    pending = null;
    setState("synced", "");
    return { ok:true, state:"synced", kind:kind };
  }

  /* 玩家在「同步合併選擇」彈窗的決定；choice 為 null 表示稍後再決定 */
  function resolveConflict(choice){
    if (!pending) return Promise.resolve({ ok:false, reason:"no-conflict" });
    if (choice == null){ setState("conflict", "合併尚未決定，進度只留在這台裝置。"); return Promise.resolve({ ok:true, deferred:true }); }
    if (runLive()) return Promise.resolve({ ok:false, reason:"run-live" });
    var r = merge.resolveConflict(pending.plan, pending.input, choice);
    if (!r.ok) return Promise.resolve(r);
    var job = pending;
    applyLocal(r.meta, r.save, job.prev);
    setState("pushing");
    return pushFull(job.uid, localSnap(), job.codex).then(function(res){
      if (!res.ok) return fail(res);
      return finish("resolved");
    });
  }

  function afterRunEnded(record){
    if (!available() || !signedUser() || !record || record.devDirty === true) return false;
    var later = typeof setTimeout === "function" ? setTimeout : function(f){ f(); };
    later(function(){ syncNow({ reason:"run-ended" }); }, 1200);
    return true;
  }

  /* 開機：處理 OAuth／Email 連結回跳，清掉網址參數，已登入就同步一次 */
  function boot(href){
    if (!available()) return Promise.resolve({ ok:false, reason:isWeb() ? "web" : "unconfigured" });
    return client.handleCallback(href).then(function(cb){
      var after = signedUser() ? syncNow({ reason:"boot" }) : Promise.resolve({ ok:false, reason:"signed-out" });
      return after.then(function(sync){ return { ok:true, callback:cb, sync:sync }; });
    }, function(){ return { ok:false, reason:"error" }; });
  }

  function signOut(){
    pending = null;
    writeJSON(CLOUD_KEYS.base, null);
    info.lastSyncAt = null;
    var p = client ? client.signOut() : Promise.resolve({ ok:true });
    return p.then(function(){ setState("idle"); return { ok:true }; });
  }

  function setHooks(h){ Object.keys(h || {}).forEach(function(k){ hooks[k] = h[k]; }); }

  return { available:available, status:status, setHooks:setHooks, syncNow:syncNow, resolveConflict:resolveConflict,
    afterRunEnded:afterRunEnded, boot:boot, signOut:signOut, client:client,
    pendingPlan:function(){ return pending ? pending.plan : null; } };
}

/* 全域實例：網頁版（Claude Artifact 沙盒）不連雲端，只保留本機旅途史冊 */
var CloudSync = makeCloudSync({
  client: makeSupabaseClient({ url:SUPABASE_URL, key:SUPABASE_ANON_KEY }),
  merge: CloudMerge,
  history: RunHistory,
  isWeb: function(){ return typeof WebTeller !== "undefined"; }
});
export { makeCloudSync, CloudSync, CLOUD_KEYS };
