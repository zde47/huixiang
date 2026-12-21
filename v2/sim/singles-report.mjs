// 單項調整的快速對照表
import { readFileSync, writeFileSync } from 'node:fs';
import { groupBy, keyMetrics, pct, num } from './analyze.mjs';
import { STRATEGY_NAMES } from './strategies.mjs';
const V = JSON.parse(readFileSync(process.argv[2]));
const L = ['# 單項調整的快速對照（2026-12-21）', '', '每一列只套一項（最後一列全部一起）。組合同主模擬，但只用最好和最不好用的道具、每組 1,000 局、同樣的種子。', ''];
for (const s of ['unlock', 'hard', 'careful', 'escape']) {
  L.push(`## ${STRATEGY_NAMES[s]}`, '', '| 調整 | 走到第 15 幕 | 沉溺結束 | 迷失結束 | 小怪戰回合 | 頭目戰回合 | 頭目戰勝率 | 第一段渡繩 | 賺（走到最後） |', '|---|---|---|---|---|---|---|---|---|');
  for (const [name, v] of Object.entries(V)) {
    const a = groupBy(v.results, c => c.strategy).get(s); const m = keyMetrics(a);
    L.push(`| ${name} | ${pct(m.finalReached, 0)} | ${pct(m.drownEnd, 0)} | ${pct(m.lostEnd, 0)} | ${num(m.smallRounds)} | ${num(m.bossRounds)} | ${pct(m.bossCleared, 0)} | ${pct(m.rope1)} | ${num(m.earnedFinal)} |`);
  }
  L.push('');
}
writeFileSync(process.argv[3], L.join('\n'));
