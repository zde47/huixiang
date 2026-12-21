// 亂數與擲骰。遊戲和模擬共用；固定種子就能重現同樣的結果。

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 把字串變成 32 位元的種子（FNV-1a）
export function hashSeed(str, base = 0) {
  let h = 0x811c9dc5 ^ (base >>> 0);
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

export class Dice {
  constructor(seed) { this.rand = mulberry32(seed); }
  int(lo, hi) { return lo + Math.floor(this.rand() * (hi - lo + 1)); }
  d(n) { return this.int(1, n); }
  chance(p) { return this.rand() < p; }
  pick(arr) { return arr[Math.floor(this.rand() * arr.length)]; }
  // "1d6+2"、"1d4"
  roll(expr) {
    const m = /^(\d+)d(\d+)([+-]\d+)?$/.exec(expr);
    if (!m) throw new Error('骰子寫法看不懂：' + expr);
    let s = 0;
    for (let i = 0; i < +m[1]; i++) s += this.d(+m[2]);
    return s + (m[3] ? +m[3] : 0);
  }
  range([lo, hi]) { return this.int(lo, hi); }
  // 擲 d20，adv>0 優勢、<0 劣勢（同時有就抵銷）
  d20(adv = 0) {
    const a = this.d(20);
    if (adv === 0) return a;
    const b = this.d(20);
    return adv > 0 ? Math.max(a, b) : Math.min(a, b);
  }
}
