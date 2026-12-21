// 收集模擬數字。每個組合一份 Agg，最後合併。

import { REACTIONS } from '../engine/engine.mjs';

const ROUND_BINS = 21; // 1..20, 21+ 放最後一格

export function newAgg() {
  return {
    runs: 0,
    endings: {}, endingAct: {}, causes: {},
    fights: {},
    seg: { 1: newSeg(), 2: newSeg(), 3: newSeg() },
    rope1: 0,
    earned: 0, spent: 0, earnedSq: 0, earnedHist: new Array(13).fill(0), // 每 5 文一格，60+ 最後一格
    earnedFinal: 0,
    tags: Object.fromEntries([...REACTIONS, '彌補'].map(k => [k, 0])),
    topTag: {}, tie: 0, finalReached: 0,
    echo: 0, echoHist: [0, 0, 0, 0],
    traps: 0, lethalTraps: 0, lethal: 0,
    crownOffered: 0, stayOffer: 0, innNights: [0, 0, 0, 0], innVisits: 0,
    regions: {},
    fill: {},
  };
}
function newSeg() { return { n: 0, hp: 0, mp: 0, hpBins: new Array(11).fill(0), mpBins: new Array(11).fill(0) }; }
function newFight() { return { n: 0, rounds: 0, roundsHist: new Array(ROUND_BINS).fill(0), out: {}, hpEnd: 0, mpEnd: 0, hpEndBins: new Array(11).fill(0) }; }

const inc = (o, k, v = 1) => { o[k] = (o[k] || 0) + v; };
const bin10 = x => Math.max(0, Math.min(10, Math.floor(x * 10)));

export class Tracker {
  constructor(agg) { this.a = agg; }
  fillEvent(g, ev) { inc(this.a.fill, ev); }
  trap(g, lethal) { this.a.traps++; if (lethal) this.a.lethalTraps++; }
  lethal() { this.a.lethal++; }
  rope() {}
  stayOffer() { this.a.stayOffer++; }
  inn(g, n) { this.a.innVisits++; this.a.innNights[Math.min(3, n)]++; }
  regionResult(g, rid, out) { const r = (this.a.regions[rid] ||= {}); inc(r, out); }
  fightEnd(g, f, isBoss) {
    const key = f.key;
    const F = (this.a.fights[key] ||= newFight());
    F.n++;
    F.rounds += f.rounds;
    F.roundsHist[Math.min(ROUND_BINS, f.rounds) - 1]++;
    inc(F.out, isBoss ? f.regionOutcome : f.outcome);
    const p = g.p;
    const hpf = Math.max(0, p.hp) / p.hpMax, mpf = Math.max(0, p.mp) / p.mpMax;
    F.hpEnd += hpf; F.mpEnd += mpf;
    F.hpEndBins[bin10(hpf)]++;
  }
  segmentEnd(g, seg) {
    const S = this.a.seg[seg], p = g.p;
    const hpf = p.hp / p.hpMax, mpf = p.mp / p.mpMax;
    S.n++; S.hp += hpf; S.mp += mpf;
    S.hpBins[bin10(hpf)]++; S.mpBins[bin10(mpf)]++;
  }
  finalEnd(g, f) {
    const key = f.key;
    const F = (this.a.fights[key] ||= newFight());
    F.n++;
    F.rounds += f.rounds;
    F.roundsHist[Math.min(ROUND_BINS, f.rounds) - 1]++;
    inc(F.out, f.finalEnding);
    const p = g.p;
    F.hpEnd += Math.max(0, p.hp) / p.hpMax; F.mpEnd += Math.max(0, p.mp) / p.mpMax;
  }
  endRun(g, res) {
    const a = this.a, p = g.p;
    a.runs++;
    inc(a.endings, res.ending);
    inc(a.endingAct, res.ending + '@' + res.endAct);
    if (res.cause) inc(a.causes, res.cause);
    if (p.ropeUsedSeg1) a.rope1++;
    a.earned += p.earned; a.spent += p.spent; a.earnedSq += p.earned * p.earned;
    a.earnedHist[Math.min(12, Math.floor(p.earned / 5))]++;
    a.echo += p.echoAppear; a.echoHist[Math.min(3, p.echoAppear)]++;
    if (g.crownOffered) a.crownOffered++;
    if (res.endAct === 15) {
      a.finalReached++;
      a.earnedFinal += p.earned;
      for (const k of Object.keys(a.tags)) a.tags[k] += p.tags[k];
      const top = g.topReaction();
      if (top) inc(a.topTag, top); else a.tie++;
    }
  }
}

// 合併兩份 Agg（數字相加）
export function mergeAgg(a, b) {
  if (!a) return JSON.parse(JSON.stringify(b));
  const walk = (x, y) => {
    for (const k of Object.keys(y)) {
      if (typeof y[k] === 'number') x[k] = (x[k] || 0) + y[k];
      else if (Array.isArray(y[k])) { x[k] ||= new Array(y[k].length).fill(0); y[k].forEach((v, i) => (x[k][i] += v)); }
      else if (y[k] && typeof y[k] === 'object') { x[k] ||= {}; walk(x[k], y[k]); }
    }
  };
  walk(a, b);
  return a;
}
