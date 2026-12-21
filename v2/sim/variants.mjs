// 調整前後比較：同一組組合、同樣的種子，只改設定檔裡的幾個數字。
// 用法：node v2/sim/variants.mjs <計畫檔> <輸出.json> <variants.json>
import { readFileSync, writeFileSync } from 'node:fs';
import { runPlan } from './simulate.mjs';
const [planPath, outPath, varPath] = process.argv.slice(2);
const plan = JSON.parse(readFileSync(planPath, 'utf8'));
const variants = JSON.parse(readFileSync(varPath, 'utf8'));
const out = {};
for (const [name, sets] of Object.entries(variants)) {
  const t0 = Date.now();
  out[name] = { sets, results: await runPlan(plan, { sets }) };
  process.stderr.write(`${name} ${((Date.now() - t0) / 1000).toFixed(1)}s\n`);
}
writeFileSync(outPath, JSON.stringify(out));
