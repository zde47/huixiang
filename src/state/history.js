/* 狀態層：本機通關紀錄（旅途史冊，Phase 2）。
 * 鍵 huixiang_runs_v1 存在 StorageAdapter：依 endedAt 倒序、依 clientRunId
 * 去重、最多 RUNS_MAX 筆；寫入遇到配額錯誤逐步砍半重試，不拋錯。
 * devDirty 紀錄只留在記憶體（devRuns），絕不寫入本機清單、絕不上傳。 */
import { StorageAdapter } from './storage.js';

var RUNS_KEY = "huixiang_runs_v1";
var RUNS_MAX = 50;
var RUNS_DEV_MAX = 20;

var RunHistory = (function(){
  var devList = [];
  function store(){
    return (typeof StorageAdapter !== "undefined" && StorageAdapter) ? StorageAdapter : null;
  }
  function cut(s, n){
    if (s == null) return null;
    s = String(s);
    return s.length > n ? s.slice(0, n) : s;
  }
  function time(rec){
    var t = Date.parse(rec && rec.endedAt);
    return isFinite(t) ? t : 0;
  }
  function valid(rec){
    return !!(rec && typeof rec === "object" && typeof rec.clientRunId === "string" &&
      rec.clientRunId && rec.devDirty !== true);
  }
  /* 寫入前收斂：只留紀錄頁需要的欄位，字串截長，清單限筆數，避免撐爆儲存空間 */
  function normalize(rec){
    var ch = rec.character || {};
    var w = ch.weakness || null;
    return {
      clientRunId: cut(rec.clientRunId, 80),
      game: cut(rec.game || "回響大陸", 20),
      version: cut(rec.version, 20),
      seed: cut(rec.seed, 40),
      mode: rec.mode === "tavern" ? "tavern" : "main",
      quest: cut(rec.quest, 20),
      character: {
        name: cut(ch.name, 24), bg: cut(ch.bg, 80), identity: cut(ch.identity, 24),
        traits: (Array.isArray(ch.traits) ? ch.traits : []).slice(0, 6).map(function(t){
          return t && typeof t === "object" ? { name: cut(t.name, 24), attr: cut(t.attr, 4) } : { name: cut(t, 24) };
        }),
        weakness: w && typeof w === "object" ? { name: cut(w.name, 24), attr: cut(w.attr, 4) } : null,
        level: Number(ch.level) || 1
      },
      talent: cut(rec.talent, 24),
      anomaly: cut(rec.anomaly, 24),
      route: (Array.isArray(rec.route) ? rec.route : []).slice(0, 6).map(function(r){ return cut(r, 24); }),
      ending: cut(rec.ending, 40),
      shards: Number(rec.shards) || 0,
      bond: Number(rec.bond) || 0,
      turnsUsed: Number(rec.turnsUsed) || 0,
      score: rec.score && typeof rec.score === "object"
        ? { total: Number(rec.score.total) || 0, grade: cut(rec.score.grade, 4) || "" } : null,
      echoes: (Array.isArray(rec.echoes) ? rec.echoes : []).slice(0, 12).map(function(e){
        return { type: cut(e && e.type, 12), text: cut(e && e.text, 120), region: cut(e && e.region, 24), turn: Number(e && e.turn) || 0 };
      }),
      keyChoices: (Array.isArray(rec.keyChoices) ? rec.keyChoices : []).slice(-12).map(function(k){ return cut(k, 160); }),
      party: (Array.isArray(rec.party) ? rec.party : []).slice(0, 6).map(function(p){ return cut(p, 24); }),
      devDirty: false,
      endedAt: cut(rec.endedAt, 40) || new Date(0).toISOString()
    };
  }
  function sortDesc(list){
    return list.sort(function(a, b){ return time(b) - time(a); });
  }
  function read(){
    var st = store();
    if (!st) return [];
    var raw = st.getJSON(RUNS_KEY, []);
    if (!Array.isArray(raw)) return [];
    var seen = {}, out = [];
    raw.forEach(function(r){
      if (!valid(r) || seen[r.clientRunId]) return;
      seen[r.clientRunId] = true;
      out.push(r);
    });
    return sortDesc(out);
  }
  /* 寫入：超出配額時逐步砍半，至少保住最新一筆；全失敗回 false */
  function write(list){
    var st = store();
    if (!st) return false;
    var keep = list.slice(0, RUNS_MAX);
    while (keep.length){
      try { st.set(RUNS_KEY, JSON.stringify(keep)); return true; }
      catch (e){
        if (keep.length === 1) return false;
        keep = keep.slice(0, Math.max(1, Math.floor(keep.length / 2)));
      }
    }
    try { st.set(RUNS_KEY, "[]"); return true; } catch (e){ return false; }
  }
  function list(){ return read(); }
  function get(id){
    var hit = null;
    read().forEach(function(r){ if (r.clientRunId === id) hit = r; });
    return hit;
  }
  function has(id){ return !!get(id); }
  function add(rec){
    if (!rec || typeof rec !== "object") return { added:false, reason:"empty" };
    if (rec.devDirty === true) return { added:false, reason:"dev" };
    if (typeof rec.clientRunId !== "string" || !rec.clientRunId) return { added:false, reason:"no-id" };
    var cur = read();
    for (var i = 0; i < cur.length; i++)
      if (cur[i].clientRunId === rec.clientRunId) return { added:false, reason:"duplicate" };
    var next = sortDesc(cur.concat([normalize(rec)]));
    if (!write(next)) return { added:false, reason:"quota" };
    return { added:true, reason:"" };
  }
  /* 雲端拉回的紀錄聯集進本機，回傳新增筆數 */
  function mergeIn(records){
    if (!Array.isArray(records) || !records.length) return 0;
    var cur = read(), seen = {}, added = 0;
    cur.forEach(function(r){ seen[r.clientRunId] = true; });
    records.forEach(function(r){
      if (!valid(r) || seen[r.clientRunId]) return;
      seen[r.clientRunId] = true;
      cur.push(normalize(r));
      added++;
    });
    if (!added) return 0;
    return write(sortDesc(cur)) ? added : 0;
  }
  function pushDev(rec){
    if (!rec) return;
    devList.unshift(rec);
    if (devList.length > RUNS_DEV_MAX) devList.length = RUNS_DEV_MAX;
  }
  function devRuns(){ return devList.slice(); }
  return { list:list, get:get, has:has, add:add, mergeIn:mergeIn, normalize:normalize,
           pushDev:pushDev, devRuns:devRuns, key:RUNS_KEY, max:RUNS_MAX };
})();
export { RunHistory, RUNS_KEY, RUNS_MAX };
