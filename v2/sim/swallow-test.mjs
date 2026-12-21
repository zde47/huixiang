// 「沒說完的話」最後一戰的吞字（說失敗回 2 點執念）在執念 8 的尺度下強不強。
// 只跑最後一戰：七種身分、進場時體力心神 70%，比較兩種打法、吞字回 0／1／2 點。
import { Game } from '../engine/engine.mjs';
import { loadConfig } from './simulate.mjs';
import { hashSeed } from '../engine/dice.mjs';

const N = 10000;
const tactics = {
  先看穿再說: (g, f) => {
    const t = f.monsters[0];
    if (!f.seenKinds.has('final')) return { type: 'see', target: t };
    return { type: 'talk', target: t };
  },
  先說: (g, f) => {
    const t = f.monsters[0];
    // 只有說會在第三次激怒，所以說兩次還沒看穿就改看穿
    if (!f.seenKinds.has('final') && f.talkAttempts < 2) return { type: 'talk', target: t };
    if (!f.seenKinds.has('final')) return { type: 'see', target: t };
    return { type: 'talk', target: t };
  },
};
const rows = [];
for (const heal of [2, 1, 0]) {
  const cfg = loadConfig(undefined, [`finalBattle.bySeal.unfinished.swallowHeal=${heal}`]);
  for (const seal of heal === 2 ? Object.keys(cfg.seals) : ['unfinished']) {
    for (const [tname, tac] of Object.entries(tactics)) {
      let ok = 0, rounds = 0, drown = 0, n = 0;
      for (const id of Object.keys(cfg.identities)) {
        for (let i = 0; i < N; i++) {
          const strategy = { combatAction: tac, usePaperCharm: () => false };
          const g = new Game(cfg, { seed: hashSeed(`${heal}|${seal}|${tname}|${id}|${i}`, 20261221), strategy, identity: id, seal, startItem: 'folder' });
          g.p.hp = Math.round(g.p.hpMax * 0.7); g.p.mp = Math.round(g.p.mpMax * 0.7); g.p.answered = true;
          g.act = 15; g.segment = 3;
          const e = g.finalBattle(); n++;
          if (e === '承擔' || e === '彌補') ok++;
          if (e === '沉溺') drown++;
        }
      }
      rows.push({ heal, seal: cfg.seals[seal].name, tactic: tname, resolve: ok / n, drown: drown / n });
    }
  }
}
console.log(JSON.stringify(rows));
