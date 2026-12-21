// 把模擬結果整理成數字（給報告和調整前後比較用）。
import { mergeAgg } from './tracker.mjs';

export const pct = (x, d = 1) => (Number.isFinite(x) ? (x * 100).toFixed(d) + '%' : '—');
export const num = (x, d = 1) => (Number.isFinite(x) ? x.toFixed(d) : '—');

export function filterMerge(results, pred) {
  let a = null;
  for (const r of results) if (pred(r.combo)) a = mergeAgg(a, r.agg);
  return a;
}

export function groupBy(results, keyFn, pred = () => true) {
  const m = new Map();
  for (const r of results) {
    if (!pred(r.combo)) continue;
    const k = keyFn(r.combo);
    m.set(k, mergeAgg(m.get(k) || null, r.agg));
  }
  return m;
}

// 一場戰鬥的摘要
export function fightSummary(F) {
  if (!F || !F.n) return null;
  const o = F.out, n = F.n;
  const g = k => (o[k] || 0) / n;
  return {
    n, rounds: F.rounds / n,
    win: g('win'), unlock: g('unlock'), defeat: g('defeat'), flee: g('flee'), lose: g('lose'),
    drown: g('drown'), stalemate: g('stalemate'),
    cleared: g('win') + g('unlock') + g('defeat'),
    hp: F.hpEnd / n, mp: F.mpEnd / n,
    roundsHist: F.roundsHist,
  };
}

// 回合數的百分位
export function roundsPct(hist, q) {
  const tot = hist.reduce((s, v) => s + v, 0); let acc = 0;
  for (let i = 0; i < hist.length; i++) { acc += hist[i]; if (acc >= q * tot) return i + 1; }
  return hist.length;
}

export function keyMetrics(agg) {
  const r = agg.runs;
  const end = k => (agg.endings[k] || 0) / r;
  const fights = agg.fights;
  const smalls = Object.keys(fights).filter(k => k.includes('小怪戰'));
  const bosses = Object.keys(fights).filter(k => k.includes('頭目戰'));
  const avgOf = (keys, f) => { let s = 0, n = 0; for (const k of keys) { const x = fightSummary(fights[k]); s += f(x) * x.n; n += x.n; } return n ? s / n : NaN; };
  return {
    runs: r,
    finalReached: agg.finalReached / r,
    drownEnd: end('沉溺'), lostEnd: end('迷失'),
    smallRounds: avgOf(smalls, x => x.rounds),
    smallDrown: avgOf(smalls, x => x.drown),
    bossRounds: avgOf(bosses, x => x.rounds),
    bossCleared: avgOf(bosses, x => x.cleared),
    bossUnlock: avgOf(bosses, x => x.unlock),
    seg: [1, 2, 3].map(i => ({ hp: agg.seg[i].hp / agg.seg[i].n, mp: agg.seg[i].mp / agg.seg[i].n, n: agg.seg[i].n,
      hpIn: agg.seg[i].hpBins.slice(2, 6).reduce((s, v) => s + v, 0) / (agg.seg[i].n || 1) })),
    rope1: agg.rope1 / r,
    earned: agg.earned / r, spent: agg.spent / r, earnedFinal: agg.finalReached ? agg.earnedFinal / agg.finalReached : NaN,
    earnedIn: agg.earnedHist.slice(6, 10).reduce((s, v) => s + v, 0) / r,
    endings: Object.fromEntries(Object.entries(agg.endings).map(([k, v]) => [k, v / r])),
    tie: agg.finalReached ? agg.tie / agg.finalReached : NaN,
  };
}
