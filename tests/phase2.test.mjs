/* Phase 2 單元測試：通關紀錄、devDirty 隔離、找貓結算、雲端合併、
 * Supabase header 規範、降級與靜態安全掃描。網路全部用 mock fetch，不連真後端。 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { StorageAdapter, makeStorageAdapter } from '../src/state/storage.js';
import { RunHistory, RUNS_KEY } from '../src/state/history.js';
import { buildRunRecord, onRunEnded, legacyRunId } from '../src/state/store.js';
import { CloudMerge } from '../src/cloud/merge.js';
import { makeSupabaseClient } from '../src/cloud/supabaseClient.js';
import { makeCloudSync } from '../src/cloud/sync.js';
import { SUPABASE_URL, SUPABASE_ANON_KEY, supabaseConfigCheck } from '../src/config/supabase.js';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const KEY = 'sb_publishable_testkey123';
const URL0 = 'https://example.supabase.co';

function rec(id, endedAt, extra = {}) {
  return Object.assign({ clientRunId: id, game: '回響大陸', mode: 'main', seed: 's-' + id,
    character: { name: '測', level: 1, traits: [] }, ending: 'return-calm', shards: 3, bond: 1,
    turnsUsed: 16, score: { total: 1200, grade: 'B' }, echoes: [], keyChoices: [], party: [],
    devDirty: false, endedAt }, extra);
}

/* ---------- 通關紀錄 ---------- */
test('clientRunId：buildRunRecord 帶穩定去重鍵（runId → questRun.runId → 舊存檔雜湊）', () => {
  const st = { seed: '42', runId: 'run-a', charName: '測', regions: [], echoes: [], keyChoices: [] };
  assert.equal(buildRunRecord(st).clientRunId, 'run-a');
  assert.equal(buildRunRecord({ seed: '1', questRun: { runId: 'q-9' } }).clientRunId, 'q-9');
  const legacy = { seed: '7', travelerId: 't1', charName: '舊', turnsUsed: 12, ending: 'lost-hp' };
  const a = buildRunRecord(legacy).clientRunId, b = buildRunRecord(legacy).clientRunId;
  assert.equal(a, b);
  assert.equal(a, legacyRunId(legacy));
  assert.match(a, /^legacy-/);
  assert.equal(buildRunRecord(st).log, undefined, '紀錄不含肥大日誌');
});

test('RunHistory：同 clientRunId 只記一次、倒序、上限 50、不存日誌', () => {
  StorageAdapter.remove(RUNS_KEY);
  assert.equal(RunHistory.add(rec('a', '2026-12-01T00:00:00Z')).added, true);
  assert.equal(RunHistory.add(rec('a', '2026-12-01T00:00:00Z')).reason, 'duplicate');
  RunHistory.add(rec('b', '2026-12-03T00:00:00Z', { log: [1, 2, 3], story: ['x'] }));
  RunHistory.add(rec('c', '2026-12-02T00:00:00Z'));
  assert.deepEqual(RunHistory.list().map((r) => r.clientRunId), ['b', 'c', 'a']);
  assert.equal(RunHistory.get('b').log, undefined);
  assert.equal(RunHistory.get('b').story, undefined);
  for (let i = 0; i < 60; i++) RunHistory.add(rec('n' + i, new Date(Date.UTC(2027, 0, 1, 0, i)).toISOString()));
  const list = RunHistory.list();
  assert.equal(list.length, 50);
  assert.equal(list[0].clientRunId, 'n59');
  assert.equal(RunHistory.add(rec('', '2026-12-01T00:00:00Z')).reason, 'no-id');
  StorageAdapter.remove(RUNS_KEY);
});

test('RunHistory：配額錯誤逐步砍半，不拋錯', () => {
  let limit = 3;
  StorageAdapter.remove(RUNS_KEY);
  const origSet = StorageAdapter.set;
  StorageAdapter.set = function (k, v) {
    if (k === RUNS_KEY && JSON.parse(v).length > limit) { const e = new Error('quota'); e.name = 'QuotaExceededError'; throw e; }
    return origSet.call(this, k, v);
  };
  try {
    for (let i = 0; i < 6; i++) assert.doesNotThrow(() => RunHistory.add(rec('q' + i, new Date(Date.UTC(2027, 1, 1, i)).toISOString())));
    const list = RunHistory.list();
    assert.ok(list.length >= 1 && list.length <= limit, '保住最新的幾筆：' + list.length);
    assert.equal(list[0].clientRunId, 'q5');
    limit = 0;
    assert.equal(RunHistory.add(rec('q9', '2027-03-01T00:00:00Z')).reason, 'quota');
  } finally {
    StorageAdapter.set = origSet;
    StorageAdapter.remove(RUNS_KEY);
  }
});

test('devDirty 隔離：onRunEnded 不寫 huixiang_runs_v1、不上傳，只留記憶體', () => {
  StorageAdapter.remove(RUNS_KEY);
  const uploads = [];
  globalThis.RunHistory = RunHistory;
  globalThis.CloudSync = { afterRunEnded: (r) => uploads.push(r) };
  try {
    const dev = buildRunRecord({ seed: 'd', runId: 'dev-1', devDirty: true });
    assert.equal(onRunEnded(dev), dev);
    assert.equal(StorageAdapter.get(RUNS_KEY), null);
    assert.equal(uploads.length, 0);
    assert.equal(RunHistory.devRuns()[0].clientRunId, 'dev-1');
    assert.equal(RunHistory.add(dev).reason, 'dev');
    const real = buildRunRecord({ seed: 'r', runId: 'real-1' });
    onRunEnded(real);
    onRunEnded(real); /* 同一局重複結算只記一次、只上傳一次 */
    assert.equal(RunHistory.list().length, 1);
    assert.equal(uploads.length, 1);
  } finally {
    delete globalThis.CloudSync;
    delete globalThis.RunHistory;
    StorageAdapter.remove(RUNS_KEY);
  }
});

/* ---------- 找貓結算補接 ---------- */
test('找貓結算：beforeNewRun 補結算時 onRunEnded 只觸發一次（收據冪等）', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/quests/catActions.js'), 'utf8')
    .split('\n').filter((l) => !/^\s*(import|export)\s/.test(l)).join('\n');
  const store = makeStorageAdapter('local');
  const calls = [];
  const meta = { v: 1, travelers: [{ id: 't1', name: '測' }], activeId: 't1', quests: {}, grace: 0, graceEarned: 0,
    safebox: { cap: 4, items: [] }, queue: [] };
  store.set('huixiang_meta_v1', JSON.stringify(meta));
  const ctx = vm.createContext({
    console, JSON, Math, Date, Object, Array, Map, Set, Promise, crypto: globalThis.crypto,
    S: null, SAVE_KEY: 'huixiang_save_v2', META_KEY: 'huixiang_meta_v1', StorageAdapter: store,
    CAT_QUEST_CORE: { id: 'cat', version: 1, scenes: {} },
    loadMeta: () => JSON.parse(store.get('huixiang_meta_v1')),
    writeTravelerToMeta: () => true, toast: () => {}, registerHookStage: () => {},
    buildRunRecord: (st) => ({ clientRunId: st.runId, devDirty: !!st.devDirty }),
    onRunEnded: (r) => { calls.push(r); return r; },
  });
  vm.runInContext(src + '\n;globalThis.__QA = QuestActions;', ctx);
  const save = { version: 4, mode: 'tavern', quest: 'cat', runId: 'cat-run-1', travelerId: 't1', log: [],
    questRun: { definitionId: 'cat', schemaVersion: 1, runId: 'q-1', revision: 3, pendingSettlement: 'q-1',
      result: { completed: true, grade: 'A', total: 900, graceBase: 27, reason: null, ending: '平安交還', text: 'ok' } } };
  const raw = JSON.stringify(save);
  store.set('huixiang_save_v2', raw);
  assert.equal(ctx.__QA.beforeNewRun(), true);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].clientRunId, 'cat-run-1');
  assert.equal(store.get('huixiang_save_v2'), null, '結算後清掉存檔');
  /* 同一份收據再補結算一次（例如讀到舊備份）：不再記錄 */
  store.set('huixiang_save_v2', raw);
  assert.equal(ctx.__QA.beforeNewRun(), true);
  assert.equal(calls.length, 1);
  assert.ok(JSON.parse(store.get('huixiang_meta_v1')).questSettlements['q-1']);
});

test('找貓結算原始碼：onRunEnded 寫在第一次寫入收據的分支', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/quests/catActions.js'), 'utf8');
  const body = src.slice(src.indexOf('function creditResult'), src.indexOf('function clearSettled'));
  const early = body.indexOf('return meta.questSettlements[id];');
  /* 正式紀錄呼叫是最後一處；devDirty 分支的記憶體紀錄在 loadMeta 之前提早返回 */
  const hook = body.lastIndexOf('onRunEnded(buildRunRecord(state))');
  assert.ok(early > 0 && hook > early, '紀錄呼叫必須在已結算的提早返回之後');
  const devBranch = body.indexOf('if (state.devDirty === true)');
  assert.ok(devBranch > 0 && devBranch < body.indexOf('loadMeta()'), 'devDirty 分支必須在讀寫 meta 之前');
});

test('找貓 devDirty 結算隔離：結算不改 meta、不碰正式存檔、不寫史冊；仍顯示結算畫面並進 dev 記憶體檢視', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/quests/catActions.js'), 'utf8')
    .split('\n').filter((l) => !/^\s*(import|export)\s/.test(l)).join('\n');
  const store = makeStorageAdapter('local');
  const meta = { v: 1, travelers: [{ id: 't1', name: '測', clears: {} }], activeId: 't1', quests: {}, grace: 3, graceEarned: 5,
    safebox: { cap: 4, items: [] }, queue: [{ name: '藥水', from: 'safebox' }] };
  const formalSave = JSON.stringify({ version: 4, mode: 'main', seed: 'REAL', charName: '正式', phase: 'event' });
  store.set('huixiang_meta_v1', JSON.stringify(meta));
  store.set('huixiang_save_v2', formalSave);
  store.remove(RUNS_KEY);
  const before = { meta: store.get('huixiang_meta_v1'), save: store.get('huixiang_save_v2') };
  const ended = [];
  const views = [];
  /* 最小 DOM 替身：只讓結算畫面能畫出來 */
  const el = () => ({ textContent: '', innerHTML: '', dataset: {}, open: false, onclick: null,
    insertAdjacentHTML() {}, setAttribute() {}, addEventListener() {}, close() {},
    querySelector: () => el(), querySelectorAll: () => [] });
  const nodes = {};
  const ctx = vm.createContext({
    console, JSON, Math, Date, Object, Array, Map, Set, Promise, crypto: globalThis.crypto,
    S: null, SAVE_KEY: 'huixiang_save_v2', META_KEY: 'huixiang_meta_v1', StorageAdapter: store,
    CAT_QUEST_CORE: { id: 'cat', version: 1, scenes: {}, actions: {},
      initial: () => ({ timeUsed: 4 }),
      /* 刻意給「完成、A 級、有恩賜、有成就」：若隔離失效，meta 一定會被改 */
      result: () => ({ completed: true, grade: 'A', total: 900, graceBase: 27, achievement: 'family',
        reason: 'abandoned', ending: '平安交還', text: 'ok' }) },
    loadMeta: () => JSON.parse(store.get('huixiang_meta_v1')),
    writeTravelerToMeta: () => true, toast: () => {}, registerHookStage: () => {},
    buildRunRecord: (st) => ({ clientRunId: st.runId, devDirty: !!st.devDirty }),
    /* 與 state/store.js 的 onRunEnded 同語意：dev 紀錄只進記憶體，正式紀錄寫史冊 */
    onRunEnded: (r) => { ended.push(r); if (r.devDirty === true) RunHistory.pushDev(r); else RunHistory.add(r); return r; },
    RNG: { state: () => 0 }, closeDrawer: () => {},
    $: (id) => (nodes[id] ||= el()), document: { createElement: el, body: { appendChild() {} }, activeElement: { dataset: {} } },
    artImg: () => '', ART: { ev: {} }, regionParticles: () => '', playerArt: () => '', esc: (x) => String(x),
    questById: () => ({ title: '找貓' }), endSummaryWrap: (h) => h, renderEndSafebox: () => {}, updateEndButtons: () => {},
    buildRecapScenes: () => [], showView: (v) => views.push(v), renderChoices: () => {}, refreshHallSystems: () => {},
    window: { scrollTo() {} },
  });
  vm.runInContext(src + '\n;globalThis.__QA = QuestActions; globalThis.__setS = function(v){ S = v; }; globalThis.__getS = function(){ return S; };', ctx);
  const state = { version: 4, mode: 'tavern', quest: 'cat', runId: 'cat-dev-1', travelerId: 't1', devDirty: true,
    turnsUsed: 3, hp: 90, gold: 10, sup: 1, charName: '測', identity: 'student', story: [], log: [],
    questRun: { definitionId: 'cat', schemaVersion: 1, runId: 'q-dev', revision: 2, timeUsed: 4,
      pendingAction: null, lastActionId: null, result: null, pendingSettlement: null } };
  ctx.__setS(state);
  ctx.__QA.abandon(); /* 公開入口：terminate → persist → finish → creditResult */
  const S = ctx.__getS();
  assert.equal(S.questRun.devReceipt.devDirty, true);
  assert.equal(S.questRun.devReceipt.grace, 0);
  assert.deepEqual(views, ['end'], '找貓結算畫面照常顯示');
  assert.equal(ended.length, 1, 'onRunEnded 仍被呼叫一次（dev 記憶體檢視）');
  assert.equal(ended[0].devDirty, true);
  assert.equal(RunHistory.devRuns()[0].clientRunId, 'cat-dev-1');
  assert.equal(store.get('huixiang_meta_v1'), before.meta, 'huixiang_meta_v1 完全不變');
  assert.equal(store.get('huixiang_save_v2'), before.save, 'huixiang_save_v2 完全不變');
  assert.equal(store.get(RUNS_KEY), null, 'huixiang_runs_v1 不寫入');
  store.remove('huixiang_meta_v1'); store.remove('huixiang_save_v2');
});

/* ---------- 合併邏輯 ---------- */
test('圖鑑聯集：子分類聯集，場數與最高分取大', () => {
  const a = { endings: { stay: true }, npcs: { nova: true }, guardians: {}, regions: { forest: true }, items: { 藥水: true },
    runs: 3, bestScore: 1500, bestGrade: 'A' };
  const b = { endings: { 'lost-hp': true }, npcs: { rim: true }, guardians: { forest: true }, regions: {}, foes: { cr_forest: true },
    eras: { e1: true }, runs: 5, bestScore: 1800, bestGrade: 'S' };
  const m = CloudMerge.mergeCodex(a, b);
  assert.deepEqual(Object.keys(m.endings).sort(), ['lost-hp', 'stay']);
  assert.deepEqual(Object.keys(m.npcs).sort(), ['nova', 'rim']);
  assert.ok(m.guardians.forest && m.regions.forest && m.items['藥水'] && m.foes.cr_forest && m.eras.e1);
  assert.equal(m.runs, 5);
  assert.equal(m.bestScore, 1800);
  assert.equal(m.bestGrade, 'S');
  assert.deepEqual(CloudMerge.mergeCodex(null, a), a);
});

test('通關紀錄聯集：依 clientRunId 去重、補傳本機缺、拉回雲端多的', () => {
  const r = CloudMerge.mergeRuns([rec('a', '2026-12-01T00:00:00Z'), rec('b', '2026-12-02T00:00:00Z')],
    [rec('b', '2026-12-02T00:00:00Z'), rec('c', '2026-12-03T00:00:00Z')]);
  assert.deepEqual(r.all.map((x) => x.clientRunId), ['c', 'b', 'a']);
  assert.deepEqual(r.toUpload.map((x) => x.clientRunId), ['a']);
  assert.deepEqual(r.toLocal.map((x) => x.clientRunId), ['c']);
});

const T = (id, level = 1) => ({ id, name: '旅人' + id, level, xp: 0, skills: [] });
const META = (travelers, extra = {}) => Object.assign({ v: 1, travelers, activeId: travelers[0] ? travelers[0].id : null,
  safebox: { cap: 4, items: [] }, grace: 0, graceEarned: 0, queue: [], quests: {} }, extra);
const SAVE = (runId, travelerId, turns = 3) => ({ version: 4, runId, travelerId, charName: '存', level: 1, mode: 'main', turnsUsed: turns, shards: 1, phase: 'event' });

test('合併計畫：單邊為空直接同步（新帳號上傳本機／新裝置拉雲端）', () => {
  const local = { localMeta: META([T('a')], { grace: 5 }), remoteMeta: null, localSave: SAVE('r1', 'a'), remoteSave: null };
  const p1 = CloudMerge.planProfile(local);
  assert.equal(p1.kind, 'local-only');
  assert.equal(p1.save.runId, 'r1');
  const p2 = CloudMerge.planProfile({ localMeta: null, remoteMeta: META([T('b')]), localSave: null, remoteSave: SAVE('r2', 'b') });
  assert.equal(p2.kind, 'remote-only');
  assert.equal(p2.meta.travelers[0].id, 'b');
});

test('合併計畫：兩邊不同進行中存檔 → 衝突；同一局取較後', () => {
  const base = { localMeta: META([T('a')]), remoteMeta: META([T('a', 2)]) };
  const c = CloudMerge.planProfile(Object.assign({ localSave: SAVE('r1', 'a'), remoteSave: SAVE('r2', 'a') }, base));
  assert.equal(c.kind, 'conflict');
  assert.equal(c.conflict.save, true);
  assert.equal(c.conflict.travelers, false);
  const same = CloudMerge.planProfile(Object.assign({ localSave: SAVE('r1', 'a', 3), remoteSave: SAVE('r1', 'a', 9) }, base));
  assert.equal(same.kind, 'auto');
  assert.equal(same.save.turnsUsed, 9);
  assert.equal(same.meta.travelers[0].level, 2, '同一旅人取進度高者');
});

test('合併計畫：旅人聯集超過 3 位 → 衝突；選 3 位後合併', () => {
  const input = { localMeta: META([T('a'), T('b')], { grace: 10, graceEarned: 30 }),
    remoteMeta: META([T('c'), T('d')], { grace: 40, graceEarned: 50 }), localSave: null, remoteSave: SAVE('r9', 'd') };
  const p = CloudMerge.planProfile(input);
  assert.equal(p.kind, 'conflict');
  assert.equal(p.conflict.travelers, true);
  assert.equal(p.candidates.length, 4);
  assert.equal(CloudMerge.resolveConflict(p, input, { travelerIds: ['a', 'b'] }).reason, 'pick-travelers');
  assert.equal(CloudMerge.resolveConflict(p, input, { travelerIds: ['a', 'b', 'c'] }).reason, 'save-traveler',
    '進行中存檔的旅人必須保留');
  const r = CloudMerge.resolveConflict(p, input, { travelerIds: ['a', 'b', 'd'] });
  assert.equal(r.ok, true);
  assert.deepEqual(r.meta.travelers.map((t) => t.id).sort(), ['a', 'b', 'd']);
  assert.equal(r.meta.activeId, 'd');
  assert.equal(r.meta.grace, 40);
  assert.equal(r.save.runId, 'r9');
});

test('合併計畫：存檔衝突時玩家選本機或雲端', () => {
  const input = { localMeta: META([T('a')]), remoteMeta: META([T('a')]), localSave: SAVE('r1', 'a'), remoteSave: SAVE('r2', 'a') };
  const p = CloudMerge.planProfile(input);
  assert.equal(CloudMerge.resolveConflict(p, input, {}).reason, 'pick-save');
  assert.equal(CloudMerge.resolveConflict(p, input, { save: 'remote' }).save.runId, 'r2');
  assert.equal(CloudMerge.resolveConflict(p, input, { save: 'local' }).save.runId, 'r1');
});

test('合併計畫：已結束的局不會從雲端復活', () => {
  const p = CloudMerge.planProfile({ localMeta: META([T('a')]), remoteMeta: META([T('a')]), localSave: null,
    remoteSave: SAVE('done-1', 'a'), finishedIds: { 'done-1': true } });
  assert.equal(p.kind, 'auto');
  assert.equal(p.save, null);
  const p2 = CloudMerge.planProfile({ localMeta: META([T('a')]), remoteMeta: META([T('a')]), localSave: null,
    remoteSave: SAVE('gone', 'a'), lastSaveId: 'gone' });
  assert.equal(p2.save, null, '本機上次同步上去的那局已在本機結束');
});

test('三方基準：首次、推送、拉取、不動、合併', () => {
  assert.equal(CloudMerge.syncMode(null, 1, 'h', true), 'first');
  const b = { remoteAt: 100, localHash: 'h1' };
  assert.equal(CloudMerge.syncMode(b, 100, 'h1', true), 'noop');
  assert.equal(CloudMerge.syncMode(b, 100, 'h2', true), 'push');
  assert.equal(CloudMerge.syncMode(b, 200, 'h1', true), 'pull');
  assert.equal(CloudMerge.syncMode(b, 200, 'h2', true), 'merge');
  assert.equal(CloudMerge.syncMode(b, 0, 'h1', false), 'push');
});

/* ---------- Supabase：header 規範、PKCE、降級 ---------- */
function fakeSupabase() {
  const db = { profiles: {}, runs: [], calls: [] };
  const user = { id: 'u1', email: 'p@example.com' };
  const json = (status, body) => ({ ok: status < 400, status, text: async () => (body === undefined ? '' : JSON.stringify(body)) });
  const fetch = async (url, init) => {
    db.calls.push({ url, init });
    const u = new URL(url);
    const auth = init.headers.Authorization;
    if (u.pathname === '/auth/v1/token') {
      const g = u.searchParams.get('grant_type');
      const body = JSON.parse(init.body);
      if (g === 'password' && body.password !== 'right') return json(400, { error_description: 'Invalid login credentials' });
      return json(200, { access_token: 'user-jwt', refresh_token: 'rt', expires_in: 3600, user });
    }
    if (u.pathname === '/auth/v1/user') return auth === 'Bearer link-token' ? json(200, user) : json(401, {});
    if (u.pathname.startsWith('/auth/v1/')) return json(200, {});
    if (auth !== 'Bearer user-jwt') return json(401, { message: 'JWT' });
    if (u.pathname === '/rest/v1/player_profiles') {
      if (init.method === 'GET') return json(200, db.profiles.u1 ? [db.profiles.u1] : []);
      const row = JSON.parse(init.body)[0];
      db.profiles.u1 = Object.assign({}, db.profiles.u1 || {}, row);
      if (row.client_updated_at) db.profiles.u1.client_updated_at = row.client_updated_at.replace('Z', '+00:00');
      return json(201, [db.profiles.u1]);
    }
    if (u.pathname === '/rest/v1/run_records') {
      if (init.method === 'GET') return json(200, db.runs.map((r) => ({ client_run_id: r.client_run_id, payload: r.payload, ended_at: r.ended_at })));
      JSON.parse(init.body).forEach((r) => { if (!db.runs.some((x) => x.client_run_id === r.client_run_id)) db.runs.push(r); });
      return json(201);
    }
    return json(404, {});
  };
  return { db, fetch, user };
}

test('Header 規範：所有請求帶 apikey；未登入沒有 Authorization；publishable key 從不進 Bearer', async () => {
  const fx = fakeSupabase();
  const store = makeStorageAdapter('local');
  const c = makeSupabaseClient({ url: URL0, key: KEY, fetch: fx.fetch, storage: store });
  const bad = await c.signInPassword('p@example.com', 'wrong');
  assert.equal(bad.ok, false);
  await c.sendOtp('p@example.com');
  await c.resetPassword('p@example.com', 'https://zde47.github.io/huixiang/');
  const ok = await c.signInPassword('p@example.com', 'right');
  assert.equal(ok.ok, true);
  await c.rest('GET', 'player_profiles?select=*');
  assert.ok(fx.db.calls.length >= 5);
  for (const call of fx.db.calls) {
    assert.equal(call.init.headers.apikey, KEY, call.url);
    const a = call.init.headers.Authorization;
    if (call.url.includes('/auth/v1/token') || call.url.includes('/auth/v1/otp') || call.url.includes('/auth/v1/recover'))
      assert.equal(a, undefined, '未登入請求不帶 Authorization：' + call.url);
    if (a) {
      assert.equal(a, 'Bearer user-jwt');
      assert.ok(!a.includes('sb_publishable_'));
    }
  }
  const restCall = fx.db.calls.find((x) => x.url.includes('/rest/v1/'));
  assert.equal(restCall.init.headers.Authorization, 'Bearer user-jwt');
});

test('未登入時 REST 不發請求；session 過期自動續期', async () => {
  const fx = fakeSupabase();
  let now = 1_000_000;
  const store = makeStorageAdapter('local');
  const c = makeSupabaseClient({ url: URL0, key: KEY, fetch: fx.fetch, storage: store, now: () => now });
  const r = await c.rest('GET', 'player_profiles?select=*');
  assert.equal(r.reason, 'signed-out');
  assert.equal(fx.db.calls.length, 0);
  await c.signInPassword('p@example.com', 'right');
  now += 3600 * 1000;
  const s = await c.session();
  assert.ok(s && s.access_token === 'user-jwt');
  assert.ok(fx.db.calls.some((x) => x.url.includes('grant_type=refresh_token')));
});

test('設定檢查：未設定、密鑰樣式一律拒用；正式設定為公開金鑰', () => {
  assert.equal(supabaseConfigCheck('', '').reason, 'unconfigured');
  assert.equal(supabaseConfigCheck(URL0, 'sb_' + 'secret_abc').reason, 'secret-key');
  const payload = Buffer.from(JSON.stringify({ role: 'service' + '_role' })).toString('base64url');
  assert.equal(supabaseConfigCheck(URL0, 'eyJhbGciOiJIUzI1NiJ9.' + payload + '.sig').reason, 'secret-key');
  assert.equal(supabaseConfigCheck('http://insecure.example', KEY).reason, 'bad-url');
  assert.equal(supabaseConfigCheck(SUPABASE_URL, SUPABASE_ANON_KEY).ok, true);
  assert.match(SUPABASE_ANON_KEY, /^sb_publishable_/);
  assert.ok(!/[<>]/.test(SUPABASE_ANON_KEY), '金鑰不含角括號');
});

test('PKCE：RFC 7636 範例向量；Google 網址帶 S256 challenge 與 redirect', async () => {
  const c = makeSupabaseClient({ url: URL0, key: KEY, fetch: async () => { throw new Error('no'); }, storage: makeStorageAdapter('local') });
  assert.equal(await c.challengeFor('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk'), 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM');
  const g = await c.googleUrl('https://zde47.github.io/huixiang/');
  assert.equal(g.ok, true);
  const u = new URL(g.url);
  assert.equal(u.pathname, '/auth/v1/authorize');
  assert.equal(u.searchParams.get('provider'), 'google');
  assert.equal(u.searchParams.get('code_challenge_method'), 's256');
  assert.equal(u.searchParams.get('redirect_to'), 'https://zde47.github.io/huixiang/');
});

test('登入回跳：交換 session 並清掉網址上的 code／token', async () => {
  const fx = fakeSupabase();
  const store = makeStorageAdapter('local');
  const c = makeSupabaseClient({ url: URL0, key: KEY, fetch: fx.fetch, storage: store });
  await c.googleUrl('https://zde47.github.io/huixiang/');
  const r = await c.handleCallback('https://zde47.github.io/huixiang/?code=abc&dev=1');
  assert.equal(r.handled, true);
  assert.equal(r.ok, true);
  assert.equal(r.cleanUrl, 'https://zde47.github.io/huixiang/?dev=1');
  const pk = fx.db.calls.find((x) => x.url.includes('grant_type=pkce'));
  assert.ok(JSON.parse(pk.init.body).code_verifier);
  assert.equal(store.get('huixiang_pkce_v1'), null, 'verifier 用完即清');
  await c.signOut();
  const r2 = await c.handleCallback('https://zde47.github.io/huixiang/#access_token=link-token&refresh_token=x&expires_in=3600&type=recovery');
  assert.equal(r2.ok, true);
  assert.equal(r2.recovery, true);
  assert.equal(r2.cleanUrl, 'https://zde47.github.io/huixiang/');
  assert.equal(c.user().id, 'u1');
  const none = await c.handleCallback('https://zde47.github.io/huixiang/?dev=1');
  assert.equal(none.handled, false);
});

/* ---------- 同步狀態機 ---------- */
function setupSync(fx, store, extra = {}) {
  const client = makeSupabaseClient({ url: URL0, key: KEY, fetch: fx.fetch, storage: store });
  const hist = { list: () => store.getJSON(RUNS_KEY, []), mergeIn: (l) => { store.setJSON(RUNS_KEY, store.getJSON(RUNS_KEY, []).concat(l)); return l.length; } };
  const asked = [];
  const sync = makeCloudSync({ client, storage: store, merge: CloudMerge, history: hist,
    hooks: Object.assign({ askConflict: (p) => asked.push(p) }, extra) });
  return { client, sync, asked };
}

test('同步：未設定或網頁版不發請求、不報錯', async () => {
  let calls = 0;
  const f = async () => { calls++; throw new Error('x'); };
  const un = makeCloudSync({ client: makeSupabaseClient({ url: '', key: '', fetch: f }), merge: CloudMerge, history: RunHistory });
  assert.equal((await un.syncNow()).reason, 'unconfigured');
  const web = makeCloudSync({ client: makeSupabaseClient({ url: URL0, key: KEY, fetch: f }), merge: CloudMerge, history: RunHistory, isWeb: () => true });
  assert.equal((await web.syncNow()).reason, 'web');
  assert.equal(web.status().available, false);
  assert.equal(calls, 0);
});

test('同步：離線時退回本機，本機資料不動', async () => {
  const store = makeStorageAdapter('local');
  store.set('huixiang_auth_v1', JSON.stringify({ access_token: 'user-jwt', refresh_token: 'rt', expires_at: Date.now() + 3600e3, user: { id: 'u1', email: 'p@example.com' } }));
  store.setJSON('huixiang_meta_v1', META([T('a')], { grace: 7 }));
  const before = store.get('huixiang_meta_v1');
  const notes = [];
  const sync = makeCloudSync({ client: makeSupabaseClient({ url: URL0, key: KEY, fetch: async () => { throw new TypeError('Failed to fetch'); }, storage: store }),
    storage: store, merge: CloudMerge, history: { list: () => [], mergeIn: () => 0 }, hooks: { notify: (m) => notes.push(m) } });
  const r = await sync.syncNow();
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'offline');
  assert.equal(store.get('huixiang_meta_v1'), before);
  assert.equal(sync.status().state, 'error');
  await sync.syncNow();
  assert.equal(notes.length, 1, '失敗提示只出現一次');
});

test('同步：首次登入新帳號上傳本機進度與紀錄；第二台空白裝置拉回', async () => {
  const fx = fakeSupabase();
  const devA = makeStorageAdapter('local');
  devA.setJSON('huixiang_meta_v1', META([T('a', 3)], { grace: 12, graceEarned: 20 }));
  devA.setJSON('huixiang_codex_v1', { endings: { stay: true }, npcs: {}, guardians: {}, regions: {}, runs: 1, bestScore: 900, bestGrade: 'B' });
  devA.setJSON('huixiang_save_v2', SAVE('live-1', 'a'));
  devA.setJSON(RUNS_KEY, [rec('ra', '2026-12-10T00:00:00Z')]);
  const A = setupSync(fx, devA);
  await A.client.signInPassword('p@example.com', 'right');
  const r1 = await A.sync.syncNow();
  assert.equal(r1.ok, true, JSON.stringify(r1));
  assert.equal(r1.kind, 'local-only');
  assert.equal(fx.db.profiles.u1.meta.travelers[0].id, 'a');
  assert.equal(fx.db.profiles.u1.active_save.runId, 'live-1');
  assert.deepEqual(fx.db.runs.map((x) => x.client_run_id), ['ra']);
  /* 第二次同步：沒變 → noop，不重傳 */
  const r2 = await A.sync.syncNow();
  assert.equal(r2.kind, 'noop');
  assert.equal(fx.db.runs.length, 1);
  const devB = makeStorageAdapter('local');
  const B = setupSync(fx, devB);
  await B.client.signInPassword('p@example.com', 'right');
  const r3 = await B.sync.syncNow();
  assert.equal(r3.kind, 'remote-only');
  assert.equal(devB.getJSON('huixiang_meta_v1').travelers[0].level, 3);
  assert.equal(devB.getJSON('huixiang_save_v2').runId, 'live-1');
  assert.equal(devB.getJSON('huixiang_codex_v1').endings.stay, true);
  assert.equal(devB.getJSON(RUNS_KEY)[0].clientRunId, 'ra');
});

test('同步：兩台裝置各有不同進行中存檔 → 跳合併選擇，未選前不覆蓋', async () => {
  const fx = fakeSupabase();
  const devA = makeStorageAdapter('local');
  devA.setJSON('huixiang_meta_v1', META([T('a')]));
  devA.setJSON('huixiang_save_v2', SAVE('A-run', 'a'));
  const A = setupSync(fx, devA);
  await A.client.signInPassword('p@example.com', 'right');
  await A.sync.syncNow();
  const devB = makeStorageAdapter('local');
  devB.setJSON('huixiang_meta_v1', META([T('a')]));
  devB.setJSON('huixiang_save_v2', SAVE('B-run', 'a'));
  const B = setupSync(fx, devB);
  await B.client.signInPassword('p@example.com', 'right');
  const r = await B.sync.syncNow();
  assert.equal(r.state, 'conflict');
  assert.equal(B.asked.length, 1);
  assert.equal(devB.getJSON('huixiang_save_v2').runId, 'B-run', '未選前本機不動');
  assert.equal(fx.db.profiles.u1.active_save.runId, 'A-run', '未選前雲端不動');
  assert.equal((await B.sync.resolveConflict(null)).deferred, true);
  const done = await B.sync.resolveConflict({ save: 'remote' });
  assert.equal(done.ok, true);
  assert.equal(devB.getJSON('huixiang_save_v2').runId, 'A-run');
  assert.equal(fx.db.profiles.u1.active_save.runId, 'A-run');
});

test('同步：一局結束後推送，不會把已結束的存檔從雲端拉回', async () => {
  const fx = fakeSupabase();
  const dev = makeStorageAdapter('local');
  dev.setJSON('huixiang_meta_v1', META([T('a')]));
  dev.setJSON('huixiang_save_v2', SAVE('run-x', 'a'));
  const D = setupSync(fx, dev);
  await D.client.signInPassword('p@example.com', 'right');
  await D.sync.syncNow();
  dev.remove('huixiang_save_v2');
  dev.setJSON(RUNS_KEY, [rec('run-x', '2026-12-18T00:00:00Z')]);
  const r = await D.sync.syncNow();
  assert.equal(r.kind, 'push');
  assert.equal(dev.get('huixiang_save_v2'), null);
  assert.equal(fx.db.profiles.u1.active_save, null);
  assert.ok(fx.db.runs.some((x) => x.client_run_id === 'run-x'));
});

test('同步：進行中的一局只同步圖鑑與紀錄，旅人與存檔延後', async () => {
  const fx = fakeSupabase();
  const dev = makeStorageAdapter('local');
  dev.setJSON('huixiang_meta_v1', META([T('a')]));
  const D = setupSync(fx, dev, { isRunLive: () => true });
  await D.client.signInPassword('p@example.com', 'right');
  const r = await D.sync.syncNow();
  assert.equal(r.state, 'deferred');
  assert.equal(fx.db.profiles.u1.meta, undefined);
});

test('登出只清 session，不刪本機進度', async () => {
  const fx = fakeSupabase();
  const dev = makeStorageAdapter('local');
  dev.setJSON('huixiang_meta_v1', META([T('a')]));
  dev.setJSON(RUNS_KEY, [rec('k', '2026-12-01T00:00:00Z')]);
  const D = setupSync(fx, dev);
  await D.client.signInPassword('p@example.com', 'right');
  await D.sync.syncNow();
  await D.sync.signOut();
  assert.equal(D.sync.status().signedIn, false);
  assert.equal(dev.get('huixiang_auth_v1'), null);
  assert.ok(dev.get('huixiang_meta_v1'));
  assert.ok(dev.get(RUNS_KEY));
});

/* ---------- 靜態安全掃描 ---------- */
function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out); else if (e.name.endsWith('.js')) out.push(p);
  }
  return out;
}
const stripComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:"'\\])\/\/.*$/gm, '$1');

test('分層純淨：src/engine、src/data 沒有 DOM／網路／儲存／hook 引用', () => {
  const bad = [];
  for (const f of walk(path.join(ROOT, 'src/engine')).concat(walk(path.join(ROOT, 'src/data')))) {
    const code = stripComments(fs.readFileSync(f, 'utf8'));
    const m = code.match(/\bdocument\.|\bwindow\.|\blocalStorage\b|\bsessionStorage\b|\bfetch\s*\(|\bregisterHookStage\b/);
    if (m) bad.push(path.relative(ROOT, f) + ': ' + m[0]);
  }
  assert.deepEqual(bad, []);
});

test('儲存插座：只有 src/state/storage.js 直接碰 localStorage／sessionStorage', () => {
  const bad = [];
  for (const f of walk(path.join(ROOT, 'src'))) {
    if (f.endsWith(path.join('state', 'storage.js'))) continue;
    const code = stripComments(fs.readFileSync(f, 'utf8'));
    if (/\b(localStorage|sessionStorage)\b/.test(code)) bad.push(path.relative(ROOT, f));
  }
  assert.deepEqual(bad, []);
});

test('密鑰掃描：src、建置產物、server.js、privacy.html 沒有伺服器端密鑰字樣', () => {
  const files = walk(path.join(ROOT, 'src')).concat(['index.html', 'web/index.html', 'server.js', 'privacy.html']
    .map((x) => path.join(ROOT, x)).filter((x) => fs.existsSync(x)));
  const pat = /sb_secret_|service_role|GOCSPX-/;
  const hits = files.filter((f) => pat.test(fs.readFileSync(f, 'utf8'))).map((f) => path.relative(ROOT, f));
  assert.deepEqual(hits, []);
});

test('建置產物：兩份 html 都含 Phase 2 模組與大廳入口；CSP 允許 supabase', () => {
  for (const f of ['index.html', 'web/index.html']) {
    const html = fs.readFileSync(path.join(ROOT, f), 'utf8');
    assert.ok(html.includes('/* ===== src/cloud/sync.js ===== */'), f);
    assert.ok(html.includes('id="btn-history"') && html.includes('id="btn-account"'), f);
    assert.equal((html.match(/class="hall-icon" id=/g) || []).length, 8, f + ' 靜態圖示 8 格（執行期再加說書人之席成 9 格）');
  }
  const server = fs.readFileSync(path.join(ROOT, 'server.js'), 'utf8');
  assert.match(server, /connect-src[^"]*https:\/\/\*\.supabase\.co/);
});
