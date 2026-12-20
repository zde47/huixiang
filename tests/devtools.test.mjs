/* 開發者工具（?dev=1）單元測試：一鍵開局的 devDirty 隔離、非 dev 網址零節點。
 * 以 vm 依建置相同方式（移除行首 import/export）串接真正的 src 模組，
 * 只替換 DOM／畫面層函式；localStorage 用可記錄寫入的假實作。 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const FORMAL_KEYS = ['huixiang_meta_v1', 'huixiang_codex_v1', 'huixiang_runs_v1', 'huixiang_save_v2'];

function src(rel) {
  return fs.readFileSync(path.join(ROOT, 'src', rel), 'utf8')
    .split('\n').filter((l) => !/^\s*(import|export)\s/.test(l)).join('\n');
}

function fakeLocalStorage(seed) {
  const data = Object.assign({}, seed);
  const writes = [];
  return {
    writes, data,
    getItem: (k) => (Object.prototype.hasOwnProperty.call(data, k) ? data[k] : null),
    setItem: (k, v) => { writes.push(k); data[k] = String(v); },
    removeItem: (k) => { writes.push(k); delete data[k]; },
  };
}

/* 正式資料：一名已成長的旅人、一份進行中的存檔、一筆史冊、圖鑑、待帶入的開局佇列 */
function formalSeed() {
  return {
    huixiang_meta_v1: JSON.stringify({ v: 1, travelers: [{ id: 't-real', name: '正式旅人', bg: '書店店員', avatar: 'student',
      stats: { 力: 14, 敏: 10, 智: 10, 魅: 10, 感: 12 }, traits: [], level: 4, xp: 3, skills: [], grown: true }],
      activeId: 't-real', safebox: { cap: 4, items: [] }, grace: 7, graceEarned: 9,
      queue: [{ name: '藥水', from: 'safebox' }], quests: {} }),
    huixiang_save_v2: JSON.stringify({ version: 4, seed: 'REAL', charName: '正式旅人', phase: 'event', turnsUsed: 5 }),
    huixiang_runs_v1: JSON.stringify([{ clientRunId: 'real-1', endedAt: '2026-12-01T00:00:00Z' }]),
    huixiang_codex_v1: JSON.stringify({ endings: { a: true }, npcs: {}, guardians: {}, regions: {}, runs: 1, bestScore: 10, bestGrade: 'C' }),
  };
}

function quickStartContext(search) {
  const ls = fakeLocalStorage(formalSeed());
  const calls = { present: [], summon: 0, beforeNewRun: 0, upload: 0 };
  const ctx = vm.createContext({
    console, JSON, Math, Date, Object, Array, String, Number, Boolean, Error, RegExp, Map, Set, Promise,
    crypto: globalThis.crypto, localStorage: ls, location: { search },
    $: () => null, toast: () => {},
    /* 畫面與故事層替身：只記錄被呼叫 */
    showView: (v) => calls.present.push('view:' + v),
    presentEvent: () => calls.present.push('event'),
    presentGuardian: () => calls.present.push('guardian'),
    presentGate: () => calls.present.push('gate'),
    renderAll: () => {}, preloadArt: () => {}, wovenOpening: () => '開場',
    showSummonReveal: () => { calls.summon++; ctx.saveGame(); },
    buildSchedule: () => Array.from({ length: 16 }, (_, i) => ({ skel: 'ev' + i, affix: null, npc: null })),
    parseCharacter: (name, bg, avatar, alloc) => ({ name, bg, avatar, stats: Object.assign({}, alloc), traits: [],
      weakness: { name: '怕黑', attr: '感', desc: '' }, gold: 30, cheat: false, bgCut: false }),
    QuestActions: { active: () => false, beforeNewRun: () => { calls.beforeNewRun++; return true; } },
    CloudSync: { afterRunEnded: () => { calls.upload++; } },
  });
  const files = ['state/storage.js', 'data/character.js', 'data/regions.js', 'data/items.js', 'engine/dice.js',
    'state/store.js', 'state/history.js', 'dev/devPanel.js'];
  /* 模擬 story/ledger、story/bridge 的 newRun hook：建局後立刻 saveGame()，
   * 確保 devDirty 是在 newRun 內建局當下就標上，而不是事後補標。 */
  const hook = '\n;newRun = (function(orig){ return function(){ var r = orig.apply(this, arguments); saveGame(); return r; }; })(newRun);';
  vm.runInContext(files.map(src).join('\n') + hook + '\n;globalThis.__get = function(){ return S; };', ctx);
  return { ctx, ls, calls };
}

test('Dev 一鍵開局：建局當下標記 devDirty，正式 meta／存檔／史冊／圖鑑一個字都不寫、不上傳', () => {
  const { ctx, ls, calls } = quickStartContext('?dev=1');
  const before = JSON.stringify(ls.data);
  assert.equal(ctx.devQuickStart('act1'), true);
  const S = ctx.__get();
  assert.equal(S.devDirty, true);
  assert.equal(S.travelerId, 'dev-sandbox', '沙盒旅人，不綁正式旅人');
  assert.equal(S.charName, '測試旅人');
  assert.deepEqual(JSON.parse(JSON.stringify(S.stats)), { 力: 11, 敏: 11, 智: 12, 魅: 11, 感: 11 }, '平均屬性');
  assert.equal(S.level, 1, '不沿用正式旅人的等級');
  assert.equal(S.inventory.filter((x) => x === '藥水').length, 0, '不帶入也不消耗正式開局佇列');
  assert.ok(S.inventory.includes('醫療繃帶'), '主線開局改為現代寫實隨身物件');
  assert.equal(S.schedIdx, 0);
  assert.deepEqual(calls.present, ['view:game', 'event'], '直接進第 1 幕');
  assert.equal(calls.summon, 0, '略過召喚動畫');
  assert.equal(calls.beforeNewRun, 0);

  ctx.saveGame();                                   /* 遊戲中途存檔 */
  ctx.syncTravelerFromRun();                        /* 旅人回寫 */
  S.phase = 'ended'; S.ending = 'lost-hp';
  ctx.onRunEnded(ctx.buildRunRecord(S));            /* 結算 */
  assert.equal(ctx.RunHistory.devRuns()[0].devDirty, true, 'dev 紀錄只留記憶體');
  assert.equal(calls.upload, 0, '不上傳雲端');
  assert.deepEqual(ls.writes.filter((k) => FORMAL_KEYS.includes(k)), [], '沒有任何正式鍵被寫入或刪除');
  assert.equal(JSON.stringify(ls.data), before);
});

test('Dev 一鍵開局：區 2／區 3／守護者／歸還之門 直接跳到對應進度，同樣不寫正式鍵', () => {
  const { ctx, ls, calls } = quickStartContext('?dev=1');
  const before = JSON.stringify(ls.data);
  assert.equal(ctx.devQuickStart('region2'), true);
  assert.equal(ctx.__get().regionIdx, 1);
  assert.equal(ctx.__get().schedIdx, 5);
  assert.equal(ctx.devQuickStart('region3'), true);
  assert.equal(ctx.__get().regionIdx, 2);
  assert.equal(ctx.__get().schedIdx, 10);
  assert.equal(ctx.devQuickStart('guardian'), true);
  assert.equal(calls.present.at(-1), 'guardian');
  assert.equal(ctx.devQuickStart('gate'), true);
  assert.equal(calls.present.at(-1), 'gate');
  assert.equal(ctx.__get().shards, 3);
  assert.equal(ctx.__get().devDirty, true);
  assert.deepEqual(ls.writes.filter((k) => FORMAL_KEYS.includes(k)), []);
  assert.equal(JSON.stringify(ls.data), before);
});

test('非 ?dev=1：一鍵開局不動作；正常 newRun 仍照舊寫正式 meta', () => {
  const { ctx, ls, calls } = quickStartContext('');
  assert.equal(ctx.devQuickStart('act1'), false);
  assert.equal(ctx.__get(), null);
  assert.equal(ls.writes.length, 0);
  ctx.newRun('S1', { name: '甲', bg: '乙', avatar: 'student', alloc: { 力: 11, 敏: 11, 智: 12, 魅: 11, 感: 11 } });
  assert.equal(ctx.__get().devDirty, undefined, '正式局不帶 devDirty');
  assert.equal(calls.summon, 1, '正式局照常播召喚');
  assert.ok(ls.writes.includes('huixiang_meta_v1'), '正式局照常寫 meta（對照組）');
  assert.ok(ls.writes.includes('huixiang_save_v2'), '正式局照常存檔（對照組）');
});

/* ---------- 非 dev 網址零節點 ---------- */
function fakeDom() {
  const byId = new Map();
  function el(tag) {
    const e = {
      tagName: tag, children: [], dataset: {}, hidden: false, className: '', _html: '', listeners: {},
      parentNode: null, attrs: {},
      setAttribute(k, v) { this.attrs[k] = v; }, focus() {},
      addEventListener(t, f) { (this.listeners[t] ||= []).push(f); },
      appendChild(c) { c.parentNode = this; this.children.push(c); if (c.id) byId.set(c.id, c); return c; },
      insertBefore(c, ref) { c.parentNode = this; const i = this.children.indexOf(ref); this.children.splice(i < 0 ? 0 : i, 0, c); return c; },
      get firstChild() { return this.children[0] || null; },
      querySelector(sel) {
        const cls = sel.startsWith('.') ? sel.slice(1) : null;
        return this.children.find((c) => cls && String(c.className).split(/\s+/).includes(cls)) || null;
      },
      querySelectorAll() { return []; },
      classList: { add() {}, remove() {} },
      set innerHTML(h) { this._html = h; for (const m of h.matchAll(/id="([^"]+)"/g)) { const c = el('x'); c.id = m[1]; byId.set(m[1], c); } },
      get innerHTML() { return this._html; },
    };
    return e;
  }
  const body = el('body');
  for (const id of ['view-home', 'view-start', 'dev-wrap']) { const s = el('section'); s.id = id; byId.set(id, s); }
  const listeners = {};
  const document = {
    body, createElement: el, getElementById: (id) => byId.get(id) || null,
    addEventListener: (t, f) => (listeners[t] ||= []).push(f),
  };
  return { document, byId, body, fire: (t) => (listeners[t] || []).forEach((f) => f()) };
}

function uiContext(search) {
  const dom = fakeDom();
  const ctx = vm.createContext({
    console, JSON, Math, Date, Object, Array, String, Number, location: { search }, document: dom.document,
    $: (id) => dom.document.getElementById(id), S: null, toast: () => {},
  });
  vm.runInContext(src('dev/devPanel.js'), ctx);
  dom.fire('DOMContentLoaded');
  return { ctx, dom };
}

test('非 ?dev=1 網址：不建立快捷列、浮動鈕與彈窗，抽屜的 dev 區維持隱藏', () => {
  const { ctx, dom } = uiContext('?seed=1&debug=1');
  ctx.renderDev();
  assert.equal(ctx.devMountUi(), false);
  assert.equal(ctx.devOpenPanel(), false);
  assert.equal(dom.body.children.length, 0, 'body 沒有新增任何節點');
  assert.equal(dom.byId.get('view-home').children.length, 0);
  assert.equal(dom.byId.get('view-start').children.length, 0);
  assert.equal(dom.document.getElementById('dev-fab'), null);
  assert.equal(dom.document.getElementById('dev-modal'), null);
  assert.equal(dom.byId.get('dev-wrap').innerHTML, '');
});

test('?dev=1 網址：大廳與封面各一條快捷列、一顆浮動鈕、一個寬版彈窗，抽屜改為單一開啟鈕', () => {
  const { ctx, dom } = uiContext('?dev=1');
  ctx.devMountUi(); /* 重複掛載不重複建立 */
  const ids = dom.body.children.map((c) => c.id);
  assert.deepEqual(ids, ['dev-fab', 'dev-modal']);
  for (const v of ['view-home', 'view-start']) {
    const bars = dom.byId.get(v).children.filter((c) => /dev-quickbar/.test(c.className));
    assert.equal(bars.length, 1, v + ' 快捷列');
    for (const label of ['⚡ Dev 一鍵開局', '區 2', '區 3', '守護者', '歸還之門'])
      assert.ok(bars[0].innerHTML.includes(label), v + ' 有「' + label + '」');
  }
  assert.equal(dom.document.getElementById('dev-modal').hidden, true, '彈窗預設關閉');
  assert.equal(dom.byId.get('dev-wrap').hidden, false);
  assert.match(dom.byId.get('dev-wrap').innerHTML, /開啟寬版開發者面板/);
  assert.doesNotMatch(dom.byId.get('dev-wrap').innerHTML, /dev-state|dev-log/, '抽屜不再塞整個面板');
});
