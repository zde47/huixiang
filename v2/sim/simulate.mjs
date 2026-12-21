// 整局模擬的主程式。
// 用法：node v2/sim/simulate.mjs <計畫檔.json> <輸出.json> [--config 另一份設定檔] [--set 路徑=值 ...]
// 計畫檔列出要跑的組合；每個組合用「組合名稱＋基礎種子」算出固定種子，結果可以重現。

import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import os from 'node:os';
import { Game, prepareConfig } from '../engine/engine.mjs';
import { hashSeed } from '../engine/dice.mjs';
import { makeStrategy } from './strategies.mjs';
import { Tracker, newAgg, mergeAgg } from './tracker.mjs';

const here = dirname(fileURLToPath(import.meta.url));
export const DEFAULT_CONFIG = resolve(here, '../config/balance.json');

export function loadConfig(path = DEFAULT_CONFIG, sets = []) {
  const cfg = JSON.parse(readFileSync(path, 'utf8'));
  for (const s of sets) applySet(cfg, s);
  return prepareConfig(cfg);
}

// "monsters.scaleGuard.def=12" 這種寫法，給「調整後」的模擬用
export function applySet(cfg, s) {
  const [path, raw] = s.split('=');
  const keys = path.split('.');
  let o = cfg;
  for (let i = 0; i < keys.length - 1; i++) o = o[keys[i]];
  o[keys.at(-1)] = JSON.parse(raw);
}

export function comboKey(c) {
  return [c.strategy, c.identity, c.seal, (c.companions || []).join('+') || 'none', c.startItem, c.tag || ''].join('|');
}

export function runCombo(cfg, combo, n, baseSeed) {
  const agg = newAgg();
  const tracker = new Tracker(agg);
  const seed0 = hashSeed(comboKey(combo), baseSeed);
  const strategy = makeStrategy(combo.strategy);
  for (let i = 0; i < n; i++) {
    const g = new Game(cfg, {
      seed: (seed0 + Math.imul(i, 0x9e3779b1)) >>> 0,
      strategy, tracker,
      identity: combo.identity, seal: combo.seal, startItem: combo.startItem,
      companions: combo.companions || [],
    });
    g.run();
  }
  return agg;
}

if (!isMainThread) {
  const { configPath, sets, combos, n, baseSeed } = workerData;
  const cfg = loadConfig(configPath, sets);
  const out = [];
  for (const c of combos) {
    out.push({ combo: c, key: comboKey(c), agg: runCombo(cfg, c, n, baseSeed) });
    parentPort.postMessage({ type: 'progress' });
  }
  parentPort.postMessage({ type: 'done', out });
}

export async function runPlan(plan, { configPath = DEFAULT_CONFIG, sets = [], threads = os.cpus().length, onProgress } = {}) {
  const combos = plan.combos;
  const chunks = Array.from({ length: Math.min(threads, combos.length) }, () => []);
  combos.forEach((c, i) => chunks[i % chunks.length].push(c));
  let done = 0;
  const results = await Promise.all(chunks.map(chunk => new Promise((res, rej) => {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: { configPath, sets, combos: chunk, n: plan.n, baseSeed: plan.seed } });
    w.on('message', m => {
      if (m.type === 'progress') { done++; onProgress?.(done, combos.length); }
      else if (m.type === 'done') res(m.out);
    });
    w.on('error', rej);
  })));
  return results.flat();
}

// 命令列
if (isMainThread && process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const [planPath, outPath] = args;
  let configPath = DEFAULT_CONFIG; const sets = [];
  for (let i = 2; i < args.length; i++) {
    if (args[i] === '--config') configPath = args[++i];
    else if (args[i] === '--set') sets.push(args[++i]);
  }
  const plan = JSON.parse(readFileSync(planPath, 'utf8'));
  const t0 = Date.now();
  const out = await runPlan(plan, {
    configPath, sets,
    onProgress: (d, t) => { if (d % 20 === 0 || d === t) process.stderr.write(`\r${d}/${t} 組合`); },
  });
  writeFileSync(outPath, JSON.stringify({ plan: { ...plan, combos: undefined, count: plan.combos.length }, sets, results: out }));
  process.stderr.write(`\n完成，用了 ${((Date.now() - t0) / 1000).toFixed(1)} 秒\n`);
}

export { mergeAgg };
