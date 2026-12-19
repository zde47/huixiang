/* 雲端同步：純合併邏輯（Phase 2）。只處理資料，不碰 DOM、網路與儲存。
 * 規則見 docs/phase2-design.md 第 3 節：圖鑑與通關紀錄聯集；旅人檔案與
 * 進行中存檔在「兩邊都有不同的局」或「旅人聯集超過 3 位」時交給玩家選擇。 */

var CloudMerge = (function(){
  var TRAVELER_CAP = 3;
  var CODEX_CATS = ["endings", "npcs", "guardians", "regions", "identities", "eras", "items", "foes", "sides"];
  var GRADE_RANK = { S:4, A:3, B:2, C:1 };

  function copy(v){ return v == null ? v : JSON.parse(JSON.stringify(v)); }
  function isObj(v){ return !!v && typeof v === "object" && !Array.isArray(v); }

  /* FNV-1a：同步基準用的輕量雜湊（偵測本機自上次同步後是否變動） */
  function hash(str){
    str = String(str == null ? "" : str);
    var h = 0x811c9dc5;
    for (var i = 0; i < str.length; i++){ h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return h.toString(36);
  }

  /* ---------- 殘響圖鑑：子分類聯集，場數與最高分取大 ---------- */
  function mergeCodex(a, b){
    if (!isObj(a) && !isObj(b)) return null;
    if (!isObj(a)) return copy(b);
    if (!isObj(b)) return copy(a);
    var out = copy(a);
    var keys = {};
    CODEX_CATS.forEach(function(k){ keys[k] = true; });
    Object.keys(a).concat(Object.keys(b)).forEach(function(k){ if (isObj(a[k]) || isObj(b[k])) keys[k] = true; });
    Object.keys(keys).forEach(function(k){
      var x = isObj(a[k]) ? a[k] : {}, y = isObj(b[k]) ? b[k] : {};
      if (!isObj(a[k]) && !isObj(b[k]) && CODEX_CATS.indexOf(k) < 0) return;
      var m = {};
      Object.keys(x).forEach(function(id){ if (x[id]) m[id] = x[id]; });
      Object.keys(y).forEach(function(id){ if (y[id] && !m[id]) m[id] = y[id]; });
      out[k] = m;
    });
    out.runs = Math.max(Number(a.runs) || 0, Number(b.runs) || 0);
    var sa = Number(a.bestScore) || 0, sb = Number(b.bestScore) || 0;
    if (sb > sa || (sb === sa && (GRADE_RANK[b.bestGrade] || 0) > (GRADE_RANK[a.bestGrade] || 0))){
      out.bestScore = sb; out.bestGrade = b.bestGrade || "";
    } else {
      out.bestScore = sa; out.bestGrade = a.bestGrade || "";
    }
    return out;
  }

  /* ---------- 通關紀錄：依 clientRunId 聯集 ---------- */
  function runTime(r){ var t = Date.parse(r && r.endedAt); return isFinite(t) ? t : 0; }
  function mergeRuns(local, remote){
    local = Array.isArray(local) ? local : [];
    remote = Array.isArray(remote) ? remote : [];
    var map = {}, order = [];
    function put(r){
      if (!r || typeof r.clientRunId !== "string" || !r.clientRunId || r.devDirty === true) return;
      if (map[r.clientRunId]) return;
      map[r.clientRunId] = r; order.push(r);
    }
    local.forEach(put); remote.forEach(put);
    var remoteIds = {}, localIds = {};
    remote.forEach(function(r){ if (r && r.clientRunId) remoteIds[r.clientRunId] = true; });
    local.forEach(function(r){ if (r && r.clientRunId) localIds[r.clientRunId] = true; });
    return {
      all: order.sort(function(x, y){ return runTime(y) - runTime(x); }),
      toUpload: local.filter(function(r){ return r && r.clientRunId && r.devDirty !== true && !remoteIds[r.clientRunId]; }),
      toLocal: remote.filter(function(r){ return r && r.clientRunId && !localIds[r.clientRunId]; })
    };
  }

  /* ---------- 旅人檔案 meta ---------- */
  function metaEmpty(m){
    if (!isObj(m)) return true;
    var travelers = Array.isArray(m.travelers) ? m.travelers : [];
    var sb = isObj(m.safebox) ? m.safebox : {};
    var quests = isObj(m.quests) ? m.quests : {};
    return !travelers.length && !(Number(m.grace) || 0) && !(Number(m.graceEarned) || 0) &&
      !((sb.items || []).length) && !((m.queue || []).length) && !Object.keys(quests).length;
  }
  function travelerProgress(t){
    return [Number(t && t.level) || 0, Number(t && t.xp) || 0, (t && t.skills ? t.skills.length : 0)];
  }
  function moreProgressed(a, b){
    var x = travelerProgress(a), y = travelerProgress(b);
    for (var i = 0; i < x.length; i++){ if (y[i] > x[i]) return b; if (y[i] < x[i]) return a; }
    return a;
  }
  function unionTravelers(local, remote){
    var map = {}, order = [];
    (local || []).concat(remote || []).forEach(function(t){
      if (!t || !t.id) return;
      if (!map[t.id]){ map[t.id] = t; order.push(t.id); }
      else map[t.id] = moreProgressed(map[t.id], t);
    });
    return order.map(function(id){ return copy(map[id]); });
  }
  function mergeQuests(a, b){
    var out = {};
    [a || {}, b || {}].forEach(function(src){
      Object.keys(src).forEach(function(id){
        var r = src[id] || {}, cur = out[id] || { done:0, best:"" };
        cur.done = Math.max(Number(cur.done) || 0, Number(r.done) || 0);
        if ((GRADE_RANK[r.best] || 0) > (GRADE_RANK[cur.best] || 0)) cur.best = r.best;
        out[id] = cur;
      });
    });
    return out;
  }
  function unionByJson(a, b){
    var seen = {}, out = [];
    (Array.isArray(a) ? a : []).concat(Array.isArray(b) ? b : []).forEach(function(x){
      var k = JSON.stringify(x);
      if (!seen[k]){ seen[k] = true; out.push(copy(x)); }
    });
    return out;
  }
  /* 自動合併（無衝突時）；keepIds 給定時只保留這些旅人（衝突選擇結果） */
  function mergeMeta(local, remote, keepIds){
    if (metaEmpty(local) && metaEmpty(remote)) return copy(local || remote || null);
    if (metaEmpty(remote)) return copy(local);
    if (metaEmpty(local)) return copy(remote);
    var primary = (Number(remote.graceEarned) || 0) > (Number(local.graceEarned) || 0) ? remote : local;
    var out = copy(primary);
    var travelers = unionTravelers(local.travelers, remote.travelers);
    if (Array.isArray(keepIds)) travelers = travelers.filter(function(t){ return keepIds.indexOf(t.id) >= 0; });
    out.travelers = travelers;
    var ids = travelers.map(function(t){ return t.id; });
    out.activeId = ids.indexOf(local.activeId) >= 0 ? local.activeId
      : (ids.indexOf(remote.activeId) >= 0 ? remote.activeId : (ids[0] || null));
    out.grace = Math.max(Number(local.grace) || 0, Number(remote.grace) || 0);
    out.graceEarned = Math.max(Number(local.graceEarned) || 0, Number(remote.graceEarned) || 0);
    out.safebox = copy(isObj(primary.safebox) ? primary.safebox : { cap:4, items:[] });
    out.safebox.cap = Math.max(Number((local.safebox || {}).cap) || 4, Number((remote.safebox || {}).cap) || 4);
    out.quests = mergeQuests(local.quests, remote.quests);
    if (local.questSettlements || remote.questSettlements)
      out.questSettlements = Object.assign({}, copy(remote.questSettlements || {}), copy(local.questSettlements || {}));
    if (local.catRouteHistory || remote.catRouteHistory)
      out.catRouteHistory = unionByJson(local.catRouteHistory, remote.catRouteHistory);
    return out;
  }

  /* ---------- 進行中存檔 ---------- */
  function saveId(sv){
    if (!isObj(sv)) return null;
    return sv.runId || (sv.questRun && sv.questRun.runId) || null;
  }
  function saveProgress(sv){
    return [Number(sv.turnsUsed) || 0, Number(sv.questRun && sv.questRun.revision) || 0, (sv.log || []).length];
  }
  function laterSave(a, b){
    var x = saveProgress(a), y = saveProgress(b);
    for (var i = 0; i < x.length; i++){ if (y[i] > x[i]) return b; if (y[i] < x[i]) return a; }
    return a;
  }
  function sameSave(a, b){
    var ia = saveId(a), ib = saveId(b);
    if (ia && ib) return ia === ib;
    return JSON.stringify(a) === JSON.stringify(b);
  }
  /* 已結束的局（id 出現在通關紀錄）不再當成進行中存檔 */
  function liveSave(sv, finishedIds){
    if (!isObj(sv)) return null;
    var id = saveId(sv);
    if (id && finishedIds && finishedIds[id]) return null;
    if (sv.phase === "ended") return null;
    return sv;
  }

  /* 摘要（衝突彈窗用）：只取顯示需要的欄位 */
  function summarize(meta, save){
    var m = isObj(meta) ? meta : {};
    return {
      travelers: (m.travelers || []).map(function(t){ return { id:t.id, name:t.name || "無名旅人", level:Number(t.level) || 1 }; }),
      grace: Number(m.grace) || 0,
      save: isObj(save) ? {
        id: saveId(save), travelerId: save.travelerId || null, name: save.charName || "無名旅人",
        level: Number(save.level) || 1, mode: save.mode === "tavern" ? "tavern" : "main", quest: save.quest || null,
        turns: Number(save.turnsUsed) || 0, shards: Number(save.shards) || 0
      } : null
    };
  }

  /* ---------- 合併計畫（首次登入或兩邊都變動時） ----------
   * input：{ localMeta, remoteMeta, localSave, remoteSave, finishedIds, lastSaveId }
   * 回傳 { kind, meta, save, conflict:{ save, travelers }, local, remote }
   *   kind：empty | local-only | remote-only | auto | conflict */
  function planProfile(input){
    var fin = input.finishedIds || {};
    var lMeta = input.localMeta, rMeta = input.remoteMeta;
    var lSave = liveSave(input.localSave, fin), rSave = liveSave(input.remoteSave, fin);
    /* 本機沒有存檔、雲端存檔正是本機上次同步上去的那局：本機已結束或刪除 */
    if (!lSave && rSave && input.lastSaveId && saveId(rSave) === input.lastSaveId) rSave = null;
    var lEmpty = metaEmpty(lMeta) && !lSave, rEmpty = metaEmpty(rMeta) && !rSave;
    var base = { local: summarize(lMeta, lSave), remote: summarize(rMeta, rSave),
      conflict: { save:false, travelers:false } };
    if (lEmpty && rEmpty) return Object.assign(base, { kind:"empty", meta:copy(lMeta || rMeta || null), save:null });
    if (rEmpty) return Object.assign(base, { kind:"local-only", meta:copy(lMeta), save:copy(lSave) });
    if (lEmpty) return Object.assign(base, { kind:"remote-only", meta:copy(rMeta), save:copy(rSave) });
    var save = null;
    if (lSave && rSave){
      if (sameSave(lSave, rSave)) save = laterSave(lSave, rSave);
      else base.conflict.save = true;
    } else save = lSave || rSave;
    var union = unionTravelers((lMeta || {}).travelers, (rMeta || {}).travelers);
    if (union.length > TRAVELER_CAP) base.conflict.travelers = true;
    if (base.conflict.save || base.conflict.travelers)
      return Object.assign(base, { kind:"conflict", meta:null, save:null, candidates:union.map(function(t){
        return { id:t.id, name:t.name || "無名旅人", level:Number(t.level) || 1 }; }),
        localSave:copy(lSave), remoteSave:copy(rSave) });
    return Object.assign(base, { kind:"auto", meta:mergeMeta(lMeta, rMeta), save:copy(save) });
  }

  /* 玩家在衝突彈窗的選擇 → 最終 meta 與存檔。
   * choice：{ save:"local"|"remote", travelerIds:[...] }；不合法回 { ok:false, reason } */
  function resolveConflict(plan, input, choice){
    if (!plan || plan.kind !== "conflict") return { ok:false, reason:"no-conflict" };
    choice = choice || {};
    var save = null;
    if (plan.conflict.save){
      if (choice.save !== "local" && choice.save !== "remote") return { ok:false, reason:"pick-save" };
      save = choice.save === "local" ? plan.localSave : plan.remoteSave;
    } else save = plan.localSave || plan.remoteSave || null;
    var keep = null;
    if (plan.conflict.travelers){
      keep = Array.isArray(choice.travelerIds) ? choice.travelerIds.filter(function(id, i, a){ return a.indexOf(id) === i; }) : [];
      var known = plan.candidates.map(function(c){ return c.id; });
      if (keep.some(function(id){ return known.indexOf(id) < 0; })) return { ok:false, reason:"unknown-traveler" };
      if (keep.length !== Math.min(TRAVELER_CAP, known.length)) return { ok:false, reason:"pick-travelers" };
      if (save && save.travelerId && known.indexOf(save.travelerId) >= 0 && keep.indexOf(save.travelerId) < 0)
        return { ok:false, reason:"save-traveler" };
    }
    var meta = mergeMeta(input.localMeta, input.remoteMeta, keep);
    if (meta && save && save.travelerId) meta.activeId = save.travelerId;
    return { ok:true, meta:meta, save:copy(save) };
  }

  /* ---------- 三方基準：決定這次同步怎麼走 ----------
   * baseline：{ remoteAt, localHash }（上次同步）；回傳 first | push | pull | noop | merge */
  function syncMode(baseline, remoteAt, localHash, remoteExists){
    if (!baseline || !baseline.localHash) return "first";
    if (!remoteExists) return "push";
    var remoteChanged = String(remoteAt || "") !== String(baseline.remoteAt || "");
    var localChanged = localHash !== baseline.localHash;
    if (!remoteChanged && !localChanged) return "noop";
    if (!remoteChanged) return "push";
    if (!localChanged) return "pull";
    return "merge";
  }

  return { hash:hash, mergeCodex:mergeCodex, mergeRuns:mergeRuns, metaEmpty:metaEmpty,
    mergeMeta:mergeMeta, unionTravelers:unionTravelers, saveId:saveId, liveSave:liveSave,
    summarize:summarize, planProfile:planProfile, resolveConflict:resolveConflict,
    syncMode:syncMode, TRAVELER_CAP:TRAVELER_CAP, CODEX_CATS:CODEX_CATS };
})();
export { CloudMerge };
