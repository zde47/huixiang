// 產生模擬計畫檔（哪些組合、每組幾局、種子）。
import { writeFileSync, readFileSync } from 'node:fs';
const cfg = JSON.parse(readFileSync(new URL('../config/balance.json', import.meta.url)));
const ids = Object.keys(cfg.identities), seals = Object.keys(cfg.seals), items = Object.keys(cfg.startItems);
const comps = [[], ['bato'], ['bato', 'xier']];
const SEED = 20261221;

const main = [];
for (const strategy of ['hard', 'unlock', 'careful', 'escape'])
  for (const identity of ids) for (const seal of seals) for (const companions of comps) for (const startItem of items)
    main.push({ strategy, identity, seal, companions, startItem });
writeFileSync(new URL('./plans/main.json', import.meta.url), JSON.stringify({ name: '主模擬', n: 10000, seed: SEED, combos: main }));

const endings = [];
for (const e of ['承擔', '彌補', '釋懷', '改寫', '迷失', '沉溺'])
  for (const identity of ids) for (const seal of seals) for (const startItem of items)
    endings.push({ strategy: 'ending:' + e, identity, seal, companions: [], startItem });
writeFileSync(new URL('./plans/endings.json', import.meta.url), JSON.stringify({ name: '結局驗證', n: 2000, seed: SEED, combos: endings }));
console.log('main', main.length, 'endings', endings.length);
