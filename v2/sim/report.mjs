// 產生模擬報告（Markdown）。
// 用法：node v2/sim/report.mjs <結果資料夾> <輸出.md>
// 資料夾裡要有 main.json、main_after.json、endings.json、endings_after.json、swallow.json
import { readFileSync, writeFileSync } from 'node:fs';
import { groupBy, filterMerge, fightSummary, keyMetrics, roundsPct, pct, num } from './analyze.mjs';
import { STRATEGY_NAMES } from './strategies.mjs';

const dir = process.argv[2], outPath = process.argv[3];
const load = f => JSON.parse(readFileSync(`${dir}/${f}`, 'utf8'));
const cfg = JSON.parse(readFileSync(new URL('../config/balance.json', import.meta.url)));
const proposal = JSON.parse(readFileSync(new URL('../config/proposals/2026-12-21.json', import.meta.url)));
const MAIN = load('main.json'), AFTER = load('main_after.json');
const END = load('endings.json'), END_AFTER = load('endings_after.json');
const SW = load('swallow.json');

const STRATS = ['hard', 'unlock', 'careful', 'escape'];
const SN = s => STRATEGY_NAMES[s];
const IDN = k => cfg.identities[k].name, SEALN = k => cfg.seals[k].name, ITEMN = k => cfg.startItems[k].name;
const COMPN = c => (c.length === 0 ? '沒有同伴' : c.length === 1 ? '一位（巴托）' : '兩位（巴托、希兒）');
const compKey = c => c.companions.join('+');

const L = [];
const P = s => L.push(s);
const table = (head, rows) => {
  P('| ' + head.join(' | ') + ' |');
  P('|' + head.map(() => '---').join('|') + '|');
  for (const r of rows) P('| ' + r.join(' | ') + ' |');
  P('');
};
const mark = (ok) => (ok ? '✅' : '⚠️ 超出');
const inR = (x, [lo, hi]) => x >= lo && x <= hi;

// ── 初始道具：最好用和最不好用 ──
function itemRanking(results) {
  const g = groupBy(results, c => c.startItem);
  const rows = [...g].map(([k, a]) => ({ k, m: keyMetrics(a) }));
  rows.sort((a, b) => b.m.finalReached - a.m.finalReached || a.m.drownEnd - b.m.drownEnd);
  return rows;
}
const itemRank = itemRanking(MAIN.results);
const BEST = itemRank[0].k, WORST = itemRank.at(-1).k;
const twoItems = c => c.startItem === BEST || c.startItem === WORST;

// ── 數字整理 ──
function byStrategy(results, pred = twoItems) {
  const g = groupBy(results, c => c.strategy, pred);
  return Object.fromEntries(STRATS.map(s => [s, g.get(s)]));
}
const B = byStrategy(MAIN.results), A = byStrategy(AFTER.results);
const allB = filterMerge(MAIN.results, twoItems), allA = filterMerge(AFTER.results, twoItems);

const FIGHT_ORDER = [
  '填充遭遇戰·第1段', '長燈旅舍·小怪戰', '長燈旅舍·頭目戰', '墨塔學庭·小怪戰', '墨塔學庭·頭目戰',
  '填充遭遇戰·第2段', '眠燈之城·小怪戰', '眠燈之城·頭目戰', '金冠慶典·小怪戰', '金冠慶典·頭目戰',
  '填充遭遇戰·第3段', '瑟薇湖堡·小怪戰', '瑟薇湖堡·頭目戰', '白鐘聖堂·小怪戰', '白鐘聖堂·頭目戰',
  '自己的憶獸', '最後一戰·懸言', '最後一戰·遠影', '最後一戰·殘刻', '最後一戰·喚影',
];

// 頭目戰：各組合（身分×心印×同伴）的勝率
function bossCombos(results, strategy) {
  const g = groupBy(results, c => `${c.identity}|${c.seal}|${compKey(c)}`, c => c.strategy === strategy && twoItems(c));
  const rows = [];
  for (const [k, a] of g) {
    const [identity, seal, comp] = k.split('|');
    let n = 0, cleared = 0, rounds = 0;
    for (const [fk, F] of Object.entries(a.fights)) if (fk.includes('頭目戰')) { const s = fightSummary(F); n += s.n; cleared += s.cleared * s.n; rounds += s.rounds * s.n; }
    rows.push({ identity, seal, comp, win: cleared / n, rounds: rounds / n, n });
  }
  return rows;
}
function weakStrong(results, strategy) {
  const rows = bossCombos(results, strategy);
  const none = rows.filter(r => r.comp === ''), two = rows.filter(r => r.comp === 'bato+xier');
  const weak = none.reduce((a, b) => (b.win < a.win ? b : a));
  const strong = two.reduce((a, b) => (b.win > a.win ? b : a));
  return { weak, strong };
}
const comboName = r => `${IDN(r.identity)}＋${SEALN(r.seal)}`;

const sumAgg = a => {
  const m = keyMetrics(a);
  const s1 = a.seg[1], s2 = a.seg[2], s3 = a.seg[3];
  return m;
};

// ───────── 報告開始 ─────────
const mB = keyMetrics(allB), mA = keyMetrics(allA);
P('# 迴響大陸 整局模擬報告（2026-12-21）');
P('');
P('數值來源：設計文件（新版）12/21 的版本，數字都放在 `v2/config/balance.json`。模擬程式和之後的遊戲讀同一份設定檔。');
P('');

// ── 摘要 ──
P('## 摘要');
P('');
const unl = keyMetrics(B.unlock), unlA = keyMetrics(A.unlock);
P(`- **現在的數值下，七到八成的局在半路心神歸零（沉溺）。** 四種打法裡最好的解開派，只有 ${pct(unl.finalReached, 0)} 的局走到第 15 幕。體力很少是問題，各段結束時體力大多還剩五到八成。`);
P(`- **心神最常在第 7 幕耗光：** 眠燈之城的虛諾每隻撲抱扣 1d6 心神，被打倒兩回合後還會鼓回來。第三段的白鐘聖堂也一樣傷：催鈴的齊鳴每回合替每隻回 1 點，只會打的人永遠打不完。`);
P(`- **硬打派會卡死在三個地方：** 徘徊者（看穿前打都有劣勢）、催鈴的齊鳴，還有最後一戰的喚影（在牠呼喚時打牠，牠就回 2 點執念）。`);
P(`- **調整建議一共 ${proposal.changes.length} 項**，大多是把心神的壓力降下來。套上之後，解開派走到最後一戰的比例從 ${pct(unl.finalReached, 0)} 升到 ${pct(unlA.finalReached, 0)}。每一項的調整前後都列在第 12 節。`);
P(`- **吞字不會太強：** 回 2、回 1、回 0 點，化解率幾乎一樣。真正的代價是說失敗時對方防禦 +2，以及先說再看穿比較慢（第 11 節）。`);
P(`- 初始道具的影響很小，最好用的是${ITEMN(BEST)}，最不好用的是${ITEMN(WORST)}，兩者走到最後一戰的比例只差 ${num((itemRank[0].m.finalReached - itemRank.at(-1).m.finalReached) * 100, 1)} 個百分點。`);
P('');

// ── 怎麼跑的 ──
P('## 怎麼跑的');
P('');
P(`- 組合：四種打法 × 七種身分 × 四張心印 × 三種同伴（沒有／一位攻擊型／兩位攻擊型）× 六件初始道具，共 ${MAIN.results.length} 組，每組 ${MAIN.plan.n.toLocaleString()} 局，總共 ${(MAIN.results.length * MAIN.plan.n).toLocaleString()} 局。`);
P(`- 你要的是「最好用和最不好用的道具各跑一次」，我六件都跑了，再挑出${ITEMN(BEST)}（最好用）和${ITEMN(WORST)}（最不好用）。下面的表除了第 9 節，都只算這兩件道具的局。`);
P(`- 固定亂數種子 ${MAIN.plan.seed}；每組的種子由「組合名稱＋基礎種子」算出來，同樣的指令跑出同樣的數字。`);
P('- 每段的地區（岔路兩邊）隨機選一邊，所以每個地區大約是一半的局。');
P('- 結局驗證另外跑：前面照解開派走，最後一戰換成每種結局的專用打法，每組 2,000 局。');
P('');
P('重跑的指令：');
P('');
P('```');
P('node v2/sim/make-plans.mjs');
P('node v2/sim/simulate.mjs v2/sim/plans/main.json out/main.json');
P('node v2/sim/simulate.mjs v2/sim/plans/main.json out/main_after.json $(node v2/sim/proposal-args.mjs)');
P('node v2/sim/simulate.mjs v2/sim/plans/endings.json out/endings.json');
P('node v2/sim/swallow-test.mjs > out/swallow.json');
P('node v2/sim/report.mjs out v2/docs/模擬報告.md');
P('```');
P('');

// ── 目標範圍 ──
const T = cfg.targets;
const smallAll = (agg) => { let n = 0, r = 0; for (const [k, F] of Object.entries(agg.fights)) if (k.includes('小怪戰') || k.startsWith('填充')) { n += F.n; r += F.rounds; } return r / n; };
const wsB = weakStrong(MAIN.results, 'unlock'), wsA = weakStrong(AFTER.results, 'unlock');
const wsBh = weakStrong(MAIN.results, 'hard'), wsAh = weakStrong(AFTER.results, 'hard');
P('## 目標範圍檢核');
P('');
P('「最弱組合」是沒有同伴時頭目戰勝率最低的身分＋心印；「最強組合」是兩位同伴時勝率最高的。勝率算打贏的比例，解開和打倒都算。');
P('');
const tgtRows = [];
const addT = (name, target, b, a, okB, okA) => tgtRows.push([name, target, b, mark(okB), a, mark(okA)]);
addT('小怪戰平均回合（所有打法）', '1～3', num(smallAll(allB)), num(smallAll(allA)), inR(smallAll(allB), T.smallFightRounds), inR(smallAll(allA), T.smallFightRounds));
for (const [lab, wb, wa] of [['解開派', wsB, wsA], ['硬打派', wsBh, wsAh]]) {
  addT(`頭目戰回合·最弱組合（${lab}）`, '6～7', `${num(wb.weak.rounds)}（${comboName(wb.weak)}）`, `${num(wa.weak.rounds)}（${comboName(wa.weak)}）`, inR(wb.weak.rounds, T.bossRoundsWeakest), inR(wa.weak.rounds, T.bossRoundsWeakest));
  addT(`頭目戰回合·最強組合（${lab}）`, '約 4', `${num(wb.strong.rounds)}（${comboName(wb.strong)}）`, `${num(wa.strong.rounds)}（${comboName(wa.strong)}）`, inR(wb.strong.rounds, T.bossRoundsStrongest), inR(wa.strong.rounds, T.bossRoundsStrongest));
  addT(`頭目戰勝率·最弱組合（${lab}）`, '60～80%', pct(wb.weak.win), pct(wa.weak.win), inR(wb.weak.win, T.bossWinWeakest), inR(wa.weak.win, T.bossWinWeakest));
  addT(`頭目戰勝率·最強組合（${lab}）`, '90～98%', pct(wb.strong.win), pct(wa.strong.win), inR(wb.strong.win, T.bossWinStrongest), inR(wa.strong.win, T.bossWinStrongest));
}
for (const s of [1, 2, 3]) addT(`第 ${s} 段結束時體力（平均）`, '20～60%', pct(mB.seg[s - 1].hp, 0), pct(mA.seg[s - 1].hp, 0), inR(mB.seg[s - 1].hp, T.segmentEndHp), inR(mA.seg[s - 1].hp, T.segmentEndHp));
addT('第一段用到渡繩', '低於 10%', pct(mB.rope1), pct(mA.rope1), mB.rope1 < T.ropeSegment1Max, mA.rope1 < T.ropeSegment1Max);
addT('一局賺多少文（全部的局）', '30～50', num(mB.earned), num(mA.earned), inR(mB.earned, T.moneyPerRun), inR(mA.earned, T.moneyPerRun));
addT('一局賺多少文（走到最後一戰的局）', '30～50', num(mB.earnedFinal), num(mA.earnedFinal), inR(mB.earnedFinal, T.moneyPerRun), inR(mA.earnedFinal, T.moneyPerRun));
const ENDINGS6 = ['承擔', '彌補', '釋懷', '改寫', '迷失', '沉溺'];
const endReach = (R) => {
  const g = groupBy(R.results, c => c.strategy);
  return Object.fromEntries(ENDINGS6.map(e => { const a = g.get('ending:' + e); return [e, (a.endingAct[e + '@15'] || 0) / a.finalReached]; }));
};
const erB = endReach(END), erA = endReach(END_AFTER);
const minE = o => Math.min(...Object.values(o));
addT('每種結局用對應打法都拿得到（走到最後一戰後的成功率最低的一種）', '都拿得到', `最低 ${pct(minE(erB))}`, `最低 ${pct(minE(erA))}`, minE(erB) > 0, minE(erA) > 0);
table(['項目', '目標', '現行', '', '調整後', ''], tgtRows);
P('體力剩太多不是因為好打，是因為大部分的局在體力用完之前，心神就先歸零了。');
P('');

// ── 1. 每場戰鬥 ──
P('## 1. 每場戰鬥（現行數值）');
P('');
P('「打贏」是小怪戰和遭遇戰全滅；頭目戰分成解開和打倒。「輸」是體力歸零或激怒（地區戰剩開戰時 30% 體力）；「心神歸零」是戰鬥中心神用完（第一段會用渡繩，其他段直接沉溺）。剩下的體力、心神是打完那一刻佔上限的比例。');
P('');
for (const s of STRATS) {
  P(`### ${SN(s)}`);
  P('');
  const rows = [];
  for (const k of FIGHT_ORDER) {
    const x = fightSummary(B[s].fights[k]);
    if (!x) continue;
    const boss = k.includes('頭目戰'), fin = k.startsWith('最後一戰');
    if (fin) continue;
    rows.push([k, x.n.toLocaleString(), num(x.rounds), `${roundsPct(x.roundsHist, 0.5)}／${roundsPct(x.roundsHist, 0.9)}`,
      boss ? '—' : pct(x.win), boss ? pct(x.unlock) : '—', boss ? pct(x.defeat) : '—', pct(x.flee), pct(x.lose), pct(x.drown), pct(x.hp, 0), pct(x.mp, 0)]);
  }
  table(['戰鬥', '場數', '平均回合', '回合中位數／九成', '打贏', '解開', '打倒', '逃', '輸', '心神歸零', '剩體力', '剩心神'], rows);
}

P('### 最後一戰（現行數值）');
P('');
const finRows = [];
for (const s of STRATS) for (const k of FIGHT_ORDER.filter(k => k.startsWith('最後一戰'))) {
  const F = B[s].fights[k]; if (!F) continue;
  const o = e => pct((F.out[e] || 0) / F.n);
  finRows.push([SN(s), k.replace('最後一戰·', ''), F.n.toLocaleString(), num(F.rounds / F.n), o('承擔'), o('彌補'), o('釋懷'), o('改寫'), o('迷失'), o('沉溺')]);
}
table(['打法', '對手', '場數', '平均回合', '承擔', '彌補', '釋懷', '改寫', '迷失', '沉溺'], finRows);

// ── 2. 頭目戰最弱最強 ──
P('## 2. 頭目戰：最弱和最強的組合');
P('');
const wsRows = [];
for (const s of STRATS) {
  const wb = weakStrong(MAIN.results, s), wa = weakStrong(AFTER.results, s);
  wsRows.push([SN(s), `${comboName(wb.weak)}`, pct(wb.weak.win), num(wb.weak.rounds), `${comboName(wb.strong)}`, pct(wb.strong.win), num(wb.strong.rounds), `${pct(wa.weak.win)}／${pct(wa.strong.win)}`]);
}
table(['打法', '最弱組合（沒同伴）', '勝率', '回合', '最強組合（兩位同伴）', '勝率', '回合', '調整後 最弱／最強勝率'], wsRows);
P('各地區頭目戰，依同伴人數（解開派，現行數值）：');
P('');
{
  const g = groupBy(MAIN.results, c => compKey(c), c => c.strategy === 'unlock' && twoItems(c));
  const rows = [];
  for (const k of FIGHT_ORDER.filter(k => k.includes('頭目戰'))) {
    const r = [k];
    for (const ck of ['', 'bato', 'bato+xier']) { const x = fightSummary(g.get(ck).fights[k]); r.push(`${pct(x.cleared, 0)}／${num(x.rounds)} 回合`); }
    rows.push(r);
  }
  table(['頭目戰', '沒同伴', '一位', '兩位'], rows);
}

// ── 3. 每段結束 ──
P('## 3. 每段結束（長休之前）剩多少');
P('');
P('第三段沒有長休，這一欄是第 14 幕結束、進最後一戰之前。');
P('');
{
  const rows = [];
  for (const s of STRATS) {
    const a = B[s], aa = A[s];
    for (const seg of [1, 2, 3]) {
      const S = a.seg[seg], SA = aa.seg[seg];
      const inBand = S.hpBins.slice(2, 6).reduce((x, y) => x + y, 0) / S.n;
      rows.push([SN(s), `第 ${seg} 段`, pct(S.n / a.runs, 0), pct(S.hp / S.n, 0), pct(S.mp / S.n, 0), pct(inBand, 0), `${pct(SA.hp / SA.n, 0)}／${pct(SA.mp / SA.n, 0)}`]);
    }
  }
  table(['打法', '段', '走到這裡的局', '體力', '心神', '體力落在 20～60%', '調整後 體力／心神'], rows);
}

// ── 4. 渡繩與提早結束 ──
P('## 4. 渡繩和提早結束');
P('');
{
  const rows = [];
  for (const s of STRATS) {
    const a = B[s], aa = A[s];
    const e = k => pct((a.endings[k] || 0) / a.runs);
    rows.push([SN(s), pct(a.rope1 / a.runs), e('安頓'), e('困在改寫裡'), e('意外'), pct(a.stayOffer / a.runs), pct(a.crownOffered / a.runs), `${pct(aa.rope1 / aa.runs)}／${pct((aa.endings['意外'] || 0) / aa.runs)}`]);
  }
  table(['打法', '第一段用到渡繩', '安頓', '困在改寫裡', '意外', '走到眠燈第三晚', '被遞金冠', '調整後 渡繩／意外'], rows);
}
P('四種打法都不選留下來、不接受金冠（照預設），所以安頓和困在改寫裡是 0。硬打派用重唱，所以有局被遞了金冠；謹慎派在眠燈最多睡兩晚，走不到第三晚。');
P('');

// ── 5. 結局分布 ──
P('## 5. 結局分布（照打法分開）');
P('');
P('「半路沉溺／迷失」是第 15 幕之前就結束的局。');
P('');
const endRow = (a) => {
  const r = a.runs;
  const at = (e, fin) => Object.entries(a.endingAct).filter(([k]) => k.startsWith(e + '@') && (fin ? k.endsWith('@15') : !k.endsWith('@15'))).reduce((x, [, v]) => x + v, 0) / r;
  return [pct(a.finalReached / r, 0), pct(at('承擔', 1)), pct(at('彌補', 1)), pct(at('釋懷', 1)), pct(at('改寫', 1)), pct(at('迷失', 1)), pct(at('沉溺', 1)), pct(at('沉溺', 0)), pct(at('迷失', 0)), pct(at('意外', 0))];
};
{
  const rows = [];
  for (const s of STRATS) rows.push([SN(s), '現行', ...endRow(B[s])]);
  for (const s of STRATS) rows.push([SN(s), '調整後', ...endRow(A[s])]);
  table(['打法', '數值', '走到第 15 幕', '承擔', '彌補', '釋懷', '改寫', '迷失', '沉溺', '半路沉溺', '半路迷失', '意外'], rows);
}
P('半路沉溺發生在哪一幕（現行，所有打法合計）：');
P('');
{
  const a = allB, r = a.runs;
  const acts = {};
  for (const [k, v] of Object.entries(a.endingAct)) if (k.startsWith('沉溺@') && !k.endsWith('@15')) acts[k.split('@')[1]] = v / r;
  table(['幕', ...Object.keys(acts).sort((x, y) => x - y).map(x => '第 ' + x + ' 幕')], [['比例', ...Object.keys(acts).sort((x, y) => x - y).map(k => pct(acts[k]))]]);
}

// ── 6. 金錢 ──
P('## 6. 金錢');
P('');
{
  const rows = [];
  for (const s of STRATS) {
    const m = keyMetrics(B[s]), ma = keyMetrics(A[s]);
    rows.push([SN(s), num(m.earned), num(m.earnedFinal), num(m.spent), pct(m.earnedIn, 0), `${num(ma.earned)}／${num(ma.earnedFinal)}`]);
  }
  table(['打法', '一局賺（全部的局）', '一局賺（走到最後一戰的局）', '一局花', '賺 30～49 文的局', '調整後 賺（全部／走到最後）'], rows);
}
P('花得少，是因為照預設只有體力或心神低於一半才買藥，謹慎派才多買保命符。');
P('');

// ── 7. 反應標籤 ──
P('## 7. 反應標籤（走到最後一戰的局）');
P('');
{
  const tags = ['承擔', '釋懷', '改寫', '逃避', '沉溺', '彌補'];
  const rows = [];
  for (const s of STRATS) {
    const a = B[s], n = a.finalReached;
    rows.push([SN(s), ...tags.map(t => num(a.tags[t] / n)), ...['承擔', '釋懷', '改寫', '逃避', '沉溺'].map(t => pct((a.topTag[t] || 0) / n, 0)), pct(a.tie / n)]);
  }
  table(['打法', '承擔', '釋懷', '改寫', '逃避', '沉溺', '彌補', '最多是承擔', '最多是釋懷', '最多是改寫', '最多是逃避', '最多是沉溺', '平手'], rows);
}
P('前六欄是平均累積幾次；「最多是…」是最後一戰時哪個標籤最多（決定哪種打法有優勢）；平手時沒有額外優勢。彌補不跟其他標籤比。');
P('');

// ── 8. 迴響和陷阱 ──
P('## 8. 迴響冒出來、陷阱');
P('');
{
  const rows = [];
  for (const s of STRATS) {
    const a = B[s], r = a.runs;
    rows.push([SN(s), num(a.echo / r, 2), ...a.echoHist.map(v => pct(v / r, 0)), num(a.traps / r, 2), pct(a.lethalTraps / Math.max(1, a.traps), 0), pct(a.lethal / Math.max(1, a.lethalTraps)), pct(a.lethal / r, 2)]);
  }
  table(['打法', '一局冒出幾次', '0 次', '1 次', '2 次', '3 次以上', '一局踩幾次陷阱', '陷阱裡致命的比例', '致命陷阱觸發意外', '一局出意外'], rows);
}
P('逃避派冒出來比較多，是因為每逃避一次機率加 10%。致命判定只在第二段的陷阱、擲出自然 1 才觸發，巴托和保命符可以擋掉。');
P('');

// ── 9. 身分、心印、同伴、道具 ──
P('## 9. 身分、心印、同伴、初始道具');
P('');
P('走到第 15 幕的比例（四種打法合計，現行數值）：');
P('');
{
  const gi = groupBy(MAIN.results, c => c.identity, twoItems);
  table(['身分', ...[...gi.keys()].map(IDN)], [['走到第 15 幕', ...[...gi.values()].map(a => pct(a.finalReached / a.runs, 0))], ['頭目戰勝率', ...[...gi.values()].map(a => pct(keyMetrics(a).bossCleared, 0))]]);
  const gs = groupBy(MAIN.results, c => c.seal, twoItems);
  table(['心印', ...[...gs.keys()].map(SEALN)], [['走到第 15 幕', ...[...gs.values()].map(a => pct(a.finalReached / a.runs, 0))]]);
  const gc = groupBy(MAIN.results, c => compKey(c), twoItems);
  table(['同伴', ...['', 'bato', 'bato+xier'].map(k => COMPN(k ? k.split('+') : []))], [
    ['走到第 15 幕', ...['', 'bato', 'bato+xier'].map(k => pct(gc.get(k).finalReached / gc.get(k).runs, 0))],
    ['頭目戰勝率', ...['', 'bato', 'bato+xier'].map(k => pct(keyMetrics(gc.get(k)).bossCleared, 0))],
    ['頭目戰平均回合', ...['', 'bato', 'bato+xier'].map(k => num(keyMetrics(gc.get(k)).bossRounds))]]);
  P('六件初始道具（全部的局）：');
  P('');
  P('雨傘略好一點，其他五件幾乎一樣；排最後的是照「沉溺結束比例」分出來的。'); P('');
  table(['道具', '效果', '走到第 15 幕', '沉溺結束', '一局賺'], itemRank.map(r => [ITEMN(r.k), cfg.startItems[r.k].effect, pct(r.m.finalReached, 1), pct(r.m.drownEnd, 1), num(r.m.earned)]));
}

// ── 10. 結局拿不拿得到 ──
P('## 10. 每種結局拿不拿得到');
P('');
P('前面照解開派走（「彌補」這一列第 5 幕一定選醒來就去補），最後一戰換成專用打法。成功率是「走到最後一戰的局裡，拿到這個結局的比例」。');
P('');
{
  const tac = { 承擔: '先看穿再說', 彌補: '先看穿再說（第 5 幕選醒來就去補）', 釋懷: '看穿成功後轉身離開', 改寫: '只用打', 迷失: '逃', 沉溺: '反應最多是沉溺就選「就待在這裡」，不然只用說（第三次激怒）' };
  table(['結局', '最後一戰的打法', '現行', '調整後'], ENDINGS6.map(e => [e, tac[e], pct(erB[e]), pct(erA[e])]));
}

// ── 11. 吞字 ──
P('## 11. 「沒說完的話」的吞字會不會太強');
P('');
P('只跑最後一戰：七種身分各 1 萬局，進場時體力、心神都剩 70%、第 10 幕有回答問題（看穿可以引用）。「先說」是一開始就說，說兩次還沒看穿就改看穿（避免第三次激怒）。化解率＝拿到承擔或彌補。');
P('');
table(['吞字回幾點', '心印', '打法', '化解率', '心神歸零'], SW.map(r => [String(r.heal), r.seal, r.tactic, pct(r.resolve), pct(r.drown)]));
P('結論：吞字回 2、1、0 點，化解率差不到 1 個百分點，在 8 點的尺度下不算太強。先說比先看穿差，原因是看穿前說失敗，對方防禦會 +2，而且還要另外花一回合看穿，跟吞字回多少關係不大。這張心印最後一戰的問題是心神被扣光（跟遠影、喚影一樣），不是吞字。');
P('');

// ── 12. 調整建議 ──
P('## 12. 調整建議（只是建議，設計文件和設定檔都沒改）');
P('');
P('建議的數字放在 `v2/config/proposals/2026-12-21.json`，模擬時用 `--set` 套上去，`balance.json` 本身沒動。');
P('');
const reasons = {
  'rules.mpBase=15': '心神同時被攻擊和看穿的代價扣，上限卻跟體力差不多；這是讓整體過得去影響最大的一項',
  'monsters.hollowDoll.actions.0.dmg="1d4"': '第 7 幕是半路沉溺最多的地方；地區裡其他扣心神的攻擊都是 1d4，只有虛諾和白面是 1d6',
  'monsters.whiteMask.actions.0.dmg="1d4"': '同上，跟其他扣心神的動作一致',
  'monsters.urgeBell.chorusOnlyUnhit=true': '現在打中一下、回合結束又回 1，只會打的人永遠打不完；改成打中的那隻不回，齊鳴還在，但打得完。硬打派的白鐘小怪戰勝率從 28% 升到 80%',
  'monsters.scaleGuard.weighMax=2': '秤衛防禦 14，衡量疊到 +4 變 18。只影響沒看穿就打的人：硬打派的瑟薇湖堡頭目戰勝率從 33% 升到 43%，解開派幾乎不變（看穿後衡量就沒了）',
  'monsters.retuner.actions.0.bonus=3': '其他地區頭目的攻擊都是 +3；金冠慶典頭目戰硬打派輸的比例從 54% 降到 50%，解開派從 20% 降到 17%，效果小，主要是讓各頭目一致',
  'regions.tower.smallFight.count=[2,2]': '小怪戰回合數超過 1～3；隻數少一點是最直接的',
  'regions.nightlamp.smallFight.count=[2,2]': '同上，也減少第 7 幕的心神壓力',
  'regions.crown.smallFight.count=[2,3]': '同上',
  'regions.lake.smallFight.count=[2,3]': '同上',
};
const finalReason = '最後一戰進場前沒有長休，四個對手每回合扣 1d6；解開派打懸言、遠影、喚影將近一半沉溺，打殘刻四成多迷失';
{ let prev = null; table(['調整', '為什麼'], proposal.changes.map(c => { const r = reasons[c.set] || finalReason; const out = [c.白話, r === prev ? '同上' : r]; prev = r; return out; })); }

P('### 調整前後的對照（同樣的組合、同樣的種子）');
P('');
{
  const rows = [];
  for (const s of STRATS) {
    const m = keyMetrics(B[s]), ma = keyMetrics(A[s]);
    rows.push([SN(s), `${pct(m.finalReached, 0)} → ${pct(ma.finalReached, 0)}`, `${pct(m.drownEnd, 0)} → ${pct(ma.drownEnd, 0)}`, `${pct(m.lostEnd, 0)} → ${pct(ma.lostEnd, 0)}`, `${num(m.smallRounds)} → ${num(ma.smallRounds)}`, `${num(m.bossRounds)} → ${num(ma.bossRounds)}`, `${pct(m.bossCleared, 0)} → ${pct(ma.bossCleared, 0)}`, `${pct(m.rope1)} → ${pct(ma.rope1)}`, `${num(m.earnedFinal)} → ${num(ma.earnedFinal)}`]);
  }
  table(['打法', '走到第 15 幕', '沉溺結束', '迷失結束', '小怪戰回合', '頭目戰回合', '頭目戰勝率', '第一段渡繩', '賺（走到最後）'], rows);
}
P('調整後每場戰鬥（解開派）：');
P('');
{
  const rows = [];
  for (const k of FIGHT_ORDER) {
    const x = fightSummary(B.unlock.fights[k]), y = fightSummary(A.unlock.fights[k]);
    if (!x || !y || k.startsWith('最後一戰')) continue;
    rows.push([k, `${num(x.rounds)} → ${num(y.rounds)}`, `${pct(x.cleared, 0)} → ${pct(y.cleared, 0)}`, `${pct(x.lose, 0)} → ${pct(y.lose, 0)}`, `${pct(x.drown, 0)} → ${pct(y.drown, 0)}`]);
  }
  table(['戰鬥', '平均回合', '打贏（含解開、打倒）', '輸', '心神歸零'], rows);
}
P('單項調整的效果（快速對照：最好和最不好用的道具、每組 1,000 局，解開派走到第 15 幕的比例）見 `v2/docs/模擬報告-單項對照.md`。');
P('');
P('**調整後還沒到目標的：** 小怪戰還是比 1～3 回合長（命中率大約五成，兩隻就要三、四回合），要再短得把小怪的防禦降 1～2，或一次只出 1～2 隻；各段結束的體力還是偏高，等心神的問題解決之後，可以考慮讓體力的傷害重一點；硬打派碰到徘徊者和喚影一樣打不贏，這是規則本身的設計，要不要留給你決定。');
P('');

// ── 13. 預設與解讀 ──
P('## 13. 模擬用的預設和我的解讀');
P('');
P('你回答過的 8 題照你的答案；下面這些是照預設跑的，或設計文件沒寫清楚、我自己的解讀：');
P('');
const assumptions = [
  '憶獸從能用的動作裡平均隨機挑一個，先攻加值 +0。',
  '一群憶獸裡看穿一隻，同種的都算看穿。',
  '說失敗時對方防禦 +2，整場都有效，可以疊加（最後一戰也一樣）。',
  '引用線索的說（眠燈的髮夾、瑟薇的物件）有優勢，不另外扣心神。',
  '第 5、10 幕回答問題扣的心神在長休前扣，最低留 1。',
  '頭目戰只拿 10 或 6 文，不另外掉 1～3 文。',
  '每局都當新帳號，有 3 次渡繩；手記從 0 條開始，所以模擬裡不會觸發雨聲和真結局。',
  '同伴：一位是巴托，兩位是巴托和希兒；整局都在，不做抉擇、不離隊；路上自然遇到旅人關掉。同伴打玩家正在打的那隻，不會把執念打到 0。',
  '四種打法都幫地區主人；謹慎派在眠燈之城體力或心神低於一半就睡，最多兩晚；只有硬打派用重唱；沒有打法選留下來或接受金冠。',
  '迴響冒出來：硬打派和解開派循聲找過去、謹慎派停下來聽、逃避派摀住耳朵走開。第 5 幕：解開派一半的局選醒來就去補，逃避派選逃避的選項，其他選承擔的選項。第 10 幕：硬打派、解開派繼續問，謹慎派不再問，逃避派換個話題。逃避派第 5、10 幕都回答「想不起來」，最後一戰不能引用。',
  '買東西：低於一半、身上有 5 文就買那一條的藥當場用；謹慎派身上留一瓶回復藥、一包安神香，第二段起買一張保命符，渡口買摺紙護符。',
  '逃跑判定：敏捷、熟練看靈巧、難度普通 13（設計文件沒寫難度）。外送員、遲到的人、墨塔學庭、車票，任一項就有優勢。',
  '上班族的「洞察 +2」也算進看穿。',
  '看穿的心神代價：對方執念在一半以上（含）扣 1d6，以下扣 1d4；畫家引用線索時不扣。頭目戰都有線索可以引用（探索時就找得到），小怪戰沒有，先走的人每場都算有一條。',
  '解開派、謹慎派的小怪戰：執念 2 以上的種類先看穿一次（看穿後打扣 2，也讓特殊能力失效），其他就打。硬打派、逃避派只打。',
  '解開派在白鐘聖堂先搖鈴再說；如果已經說了兩次都沒有其他打法成功，第三次改用看穿，避免「只有說」被激怒。',
  '眠燈之城沒找到髮夾的話，白面用過一次「靠近」之後就能引用髮夾。虛諾被打倒兩回合後以滿執念鼓回來。',
  '秤衛被看穿後，衡量累積的防禦一起歸零。瑟薇的記憶物件從第 3 回合結束開始每回合褪一件。',
  '金冠慶典的重唱在第 7、8 幕的任何判定都能用，包括戰鬥。',
  '第二段以後陷阱把體力扣到 0 算迷失；第一段最低留 1。',
  '最後一戰看穿成功之後，「轉身離開」一定成功。',
  '戰鬥超過 60 回合當作打不完（實際上幾乎沒有發生）。',
];
assumptions.forEach((s, i) => P(`${i + 1}. ${s}`));
P('');

// ── 14. 問題 ──
P('## 14. 實作時發現規則講不清楚的地方');
P('');
const qs = [
  '**逃跑判定的難度：** 設計文件寫用敏捷，沒寫跟什麼比。我先用普通 13。要改成跟憶獸的防禦比嗎？',
  '**第三段結束沒有長休：** 第 14 幕之後直接進最後一戰，進場時心神平均只剩六、七成。這是故意的嗎？如果要讓最後一戰從滿的狀態開始，心神的問題會小很多。',
  '**說失敗的防禦 +2 在最後一戰也算嗎？** 我照通用規則算了，加上吞字，說失敗的代價會疊兩層。',
  '**搖鈴算不算一種打法？** 白鐘聖堂「搖鈴＋說」的解法裡，如果說連失敗兩次，第三次照規則會被激怒（因為除了說之外沒有其他打法成功過）。要讓搖鈴過後的說不算進激怒嗎？',
  '**只會打的打法打不贏的對手：** 徘徊者（看穿前打都有劣勢）、催鈴的齊鳴、最後一戰的喚影（呼喚的回合被打就回 2 點）。這是故意要逼玩家看穿嗎？如果是，硬打派的結局表會一直很難看。',
  '**金冠慶典的重唱在戰鬥裡能不能用？** 我讓第 7、8 幕所有判定都能用，包括頭目戰；但頭目戰用了就解不開。',
  '**陷阱在第二段以後把體力扣到 0：** 設計文件只說第一段扣到剩 1 為止，沒說之後會怎樣。我當作迷失。',
  '**「轉身離開」需要判定嗎？** 我當作看穿成功後一定走得掉。',
];
qs.forEach((s, i) => P(`${i + 1}. ${s}`));
P('');

writeFileSync(outPath, L.join('\n'));
console.log('寫好了', outPath, L.length, '行');
