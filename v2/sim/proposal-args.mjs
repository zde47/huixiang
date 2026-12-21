// 把調整建議檔轉成 simulate.mjs 用的 --set 參數
import { readFileSync } from 'node:fs';
const p = JSON.parse(readFileSync(new URL(process.argv[2] || '../config/proposals/2026-12-21.json', import.meta.url)));
console.log(p.changes.map(c => `--set '${c.set}'`).join(' '));
