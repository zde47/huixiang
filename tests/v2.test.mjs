/* 新版（v64）規則引擎：單元測試與自動遊玩（機器人跑完整 16 幕）。 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { V2Data } from '../src/v2/data.js';
import { V2Engine as E } from '../src/v2/engine.js';

const D = V2Data;

test('身分：屬性總和 60、熟練兩項、防禦＝10＋敏捷修正', () => {
  assert.equal(D.IDENTITIES.length, 7);
  for (const id of D.IDENTITIES) {
    assert.equal(Object.values(id.stats).reduce((a, b) => a + b, 0), 60, id.id);
    assert.equal(id.prof.length, 2);
    id.prof.forEach((p) => assert.ok(D.SKILLS[p], p + ' 應是技能'));
  }
  const st = E.newRun({ identity: 'courier', seed: 't1' });
  assert.equal(E.defense(st), 12, '外送員（敏捷 15）空手防禦 12');
  assert.equal(E.mod(15), 2);
  assert.equal(E.mod(9), -1);
});

test('靈魂三問：權重＝得分＋1，三題都選第五項時四張權重相同', () => {
  const w = E.sealWeights({ q1: 'e', q2: 'e', q3: 'e' });
  assert.equal(w.length, 4);
  assert.ok(w.every((x) => x.w === 1));
  const w2 = E.sealWeights({ q1: 'c', q2: 'd', q3: 'd' });
  assert.equal(w2.find((x) => x.id === 'unfinished').score, 6, '每張卡最高得分 6');
});

test('判定：熟練 +2、優勢取高、大成功與大失敗', () => {
  const st = E.newRun({ identity: 'student', seed: 't2' });
  st.devD20 = 11;
  const r = E.check(st, { skill: '察覺', dc: 12 });
  assert.equal(r.total, 11 + 1 + 2);
  assert.equal(r.ok, true);
  st.devD20 = 20; assert.equal(E.check(st, { skill: '運動', dc: 40 }).ok, true);
  st.devD20 = 1; assert.equal(E.check(st, { skill: '運動', dc: 2 }).ok, false);
  const a = E.check(st, { skill: '調查', dc: 10, adv: true });
  assert.equal(a.rolls.length, 2);
  assert.equal(a.nat, Math.max(...a.rolls));
});

test('16 幕骨架：第 5、10、15 幕是自己的迴響，填充空位五個', () => {
  const kinds = D.ACTS.slice(1).map((a) => a.kind);
  assert.equal(kinds.length, 16);
  assert.equal(kinds[4], 'echo'); assert.equal(kinds[9], 'echo'); assert.equal(kinds[14], 'echo');
  assert.equal(kinds.filter((k) => k === 'filler').length, 5);
  assert.deepEqual(D.SEGMENTS.map((s) => s.pair), [['lamp', 'tower'], ['sleep', 'crown'], ['lake', 'bell']]);
});

test('長燈旅舍：看穿＋說解開拒門者', () => {
  const st = E.newRun({ identity: 'teacher', seed: 't3' });
  st.act = 4; st.regions[0] = 'lamp'; st.clues.lamp = ['燙疤', '茶漬'];
  E.startCombat(st, ['doorarm'], { kind: 'region', region: 'lamp' });
  const c = st.combat; c.foes[0].hp = 99; st.hp = 99; st.maxHp = 99; st.mind = 99; st.maxMind = 99;
  let guard = 0;
  while (!c.over && guard++ < 50) {
    const boss = c.foes[0];
    st.devD20 = 18;
    E.act(st, boss.seen ? { id: 'talk' } : { id: 'see', cite: '燙疤' });
  }
  assert.equal(c.over, 'unlock');
  assert.equal(st.results.lamp, 'unlock');
  assert.ok(st.inv['老人的硬幣']);
});

test('背信：安撫成功的下一回合就打，之後說一律失敗', () => {
  const st = E.newRun({ identity: 'teacher', seed: 't4' });
  st.act = 4; st.hp = 99; st.maxHp = 99; st.mind = 99; st.maxMind = 99;
  E.startCombat(st, ['doorarm'], { kind: 'region', region: 'lamp' });
  const c = st.combat; c.foes[0].hp = 99; c.foes[0].max = 99;
  st.devD20 = 19; E.act(st, { id: 'talk' });
  st.devD20 = 19; E.act(st, { id: 'hit' });
  assert.equal(c.betray, true);
  st.devD20 = 20; E.act(st, { id: 'talk' });
  assert.equal(c.last.ok, false);
});

test('第一段心神歸零用渡繩，不進結局', () => {
  const st = E.newRun({ identity: 'student', seed: 't5', dev: true });
  st.act = 2; st.mind = 0;
  assert.equal(E.checkVitals(st), null);
  assert.equal(st.mind, Math.ceil(st.maxMind * 0.3));
  assert.equal(st.reactions.indulge, 1);
  st.act = 7; st.mind = 0;
  assert.equal(E.checkVitals(st), 'lostmind');
});

test('彌補：化解，而且第 5 幕選了「醒來就去補」；只化解是承擔', () => {
  for (const [idx, want] of [[3, 'mend'], [0, 'bear']]) {
    const st = E.newRun({ identity: 'teacher', seed: 'mend-' + idx, dev: true });
    st.act = 5; st.scene = { type: 'echo', stage: 1 };
    E.echoStage1(st, '阿嬤', idx);
    st.act = 15; st.echo.ans = { kind: '道歉' };
    E.startFinal(st);
    st.hp = 99; st.mind = 99; st.maxMind = 99;
    let n = 0;
    while (!st.combat.over && n++ < 40) { st.devD20 = 18; const B = E.bossOf(st.combat); E.act(st, { id: B.seen ? 'talk' : 'see', cite: 'echo' }); }
    assert.equal(st.finalHow, want);
  }
  assert.equal(D.SEALS.filter((s) => s.open).every((s) => D.ECHO[s.id].s1.opts.some((o) => o.tag === 'mend')), true);
});

function bot(seed, opts = {}) {
  const st = E.newRun({ identity: D.IDENTITIES[seed.length % 7].id, seed, dev: true, answers: { q1: 'a', q2: 'd', q3: 'b' }, crew: opts.crew });
  if (opts.actor) E.setActor(st, opts.actor);
  E.nextAct(st);
  let steps = 0;
  const rnd = () => E.rnd(st);
  function fight() {
    let n = 0;
    while (st.combat && !st.combat.over && n++ < 80) {
      const c = st.combat;
      if (st.flags.crownOffer) E.crownAnswer(st, false);
      if (c.turn) { E.act(st, E.aiChoose(st, E.crewById(st, c.turn))); continue; }
      const B = E.bossOf(c) || E.targetable(c)[0];
      const tg = E.targetable(c);
      if (!tg.length) { E.act(st, { id: 'guard' }); continue; }
      const all = E.citeOptions(st);
      const bossF = E.bossOf(c) && D.FOES[E.bossOf(c).id];
      const cites = all.filter((x) => x.id === 'echo' || (bossF && (bossF.cite || []).some((k) => String(x.id).includes(k)))).concat(all);
      const ids = E.actions(st).map((a) => a.id);
      if (ids.includes('ring') && rnd() < 0.5) { E.act(st, { id: 'ring' }); continue; }
      const r = rnd();
      const boss = E.bossOf(c);
      const usable = Object.keys(st.inv).filter((k) => D.ITEMS[k] && (D.ITEMS[k].use === 'mind' && st.mind < 6 || D.ITEMS[k].use === 'hp' && st.hp < 6));
      if (usable.length) { E.act(st, { id: 'item', item: usable[0] }); continue; }
      if (!boss) { const doll = tg.find((f) => f.id === 'hollowdoll' && !f.seen); if (doll && c.zipper) { E.act(st, { id: 'see', target: doll.uid }); continue; } E.act(st, { id: r < 0.04 ? 'flee' : 'hit', target: tg[0].uid }); continue; }
      const minion0 = tg.find((f) => !f.boss);
      if (r < 0.04) E.act(st, { id: 'flee' });
      else if (c.region === 'sleep' && cites[0] && String(cites[0].id).includes('星星')) E.act(st, { id: 'talk', target: boss.uid, cite: cites[0].id });
      else if (minion0 && c.kind !== 'own' && r < 0.6 && c.region !== 'sleep') E.act(st, { id: 'hit', target: minion0.uid });
      else if (!boss.seen && (c.seeTries = (c.seeTries || 0) + 1) <= 3 && st.mind > 6) E.act(st, { id: 'see', target: boss.uid, cite: cites[0] && cites[0].id });
      else if (boss.seen || ((c.region === 'sleep' || c.region === 'tower') && r < 0.8)) E.act(st, { id: 'talk', target: boss.uid, cite: cites[0] && cites[0].id });
      else { const minion = tg.find((f) => !f.boss); E.act(st, { id: 'hit', target: (minion || boss).uid }); }
    }
    if (st.combat && !st.combat.over) st.combat.over = 'timeout';
    if (st.combat) E.leaveCombat(st);
  }
  while (!st.ending && steps++ < 400) {
    const sc = st.scene;
    if (st.flags.settleOffer) { st.flags.settleOffer = false; if (rnd() < 0.1) { E.finish(st, 'settle'); break; } }
    if (st.combat) { fight(); continue; }
    if (!sc) { E.nextAct(st); continue; }
    if (sc.type === 'fork') { E.chooseRegion(st, D.SEGMENTS[sc.seg].pair[Math.floor(rnd() * 2)]); continue; }
    if (sc.type === 'explore') {
      const R = D.REGIONS[sc.region];
      for (const sp of R.spots) {
        if (st.ending || st.combat) break;
        const res = E.explore(st, sp.id);
        if (res && res.rewrite) E.exploreRewrite(st, rnd() < 0.5);
        if (st.combat) fight();
        if (st.ending) break;
      }
      if (st.ending) break;
      if (!st.combat && st.scene && st.scene.type === 'explore') { E.freeAction(st, '我仔細看看四周'); E.leaveRegion(st, rnd() < 0.8); }
      continue;
    }
    if (sc.type === 'regionFight') { if (sc.pre === 'climb') E.climbTower(st); if (st.ending) break; E.startRegionFight(st); fight(); continue; }
    if (sc.type === 'filler') {
      const id = sc.id.split(':')[0];
      if (sc.done) { E.nextAct(st); continue; }
      if (id === 'camp') E.shortRest(st);
      else if (id === 'merchant') { E.buy(st, '安神香'); E.buy(st, '回復藥'); }
      else if (id === 'trap' || id === 'errand') { const r = E.fillerCheck(st, 0); if (r && r.fatal) E.fatalReroll(st, st.inv['保命符'] ? 'charm' : 'none'); }
      else if (id === 'encounter') { E.startCombat(st, sc.foes, { kind: 'minor' }); fight(); if (st.ending) break; continue; }
      else if (id === 'pickup') E.pickup(st);
      else if (id === 'traveler') E.meetTraveler(st, sc.id.split(':')[1], true);
      else if (id === 'tchoice') E.travelerChoice(st, sc.id.split(':')[1], 0);
      if (!st.ending) E.nextAct(st);
      continue;
    }
    if (sc.type === 'ferry') {
      E.ferryStall(st); E.ferryLetter(st);
      if (sc.rain) { let k = 0; while (sc.talk !== 'choice' && sc.talk !== 'over' && k++ < 10) E.trueStep(st, true); if (sc.talk === 'choice') E.trueChoice(st, true); }
      E.leaveFerry(st); continue;
    }
    if (sc.type === 'echo') {
      if (sc.stage === 1) E.echoStage1(st, '阿嬤', 0);
      if (sc.stage === 2) E.echoStage2(st, {});
      if (sc.stage === 3) {
        st.party.slice().forEach((p) => { if (!st.travelerDone[p.id]) E.travelerChoice(st, p.id, 0); });
        E.startFinal(st); fight(); continue;
      }
      E.nextAct(st); continue;
    }
    throw new Error('未知場景 ' + JSON.stringify(sc).slice(0, 80));
  }
  return st;
}

test('自動遊玩 300 局：每局都走到結局，不會卡住或拋錯', () => {
  const ends = {};
  for (let i = 0; i < 300; i++) {
    const st = bot('bot-seed-' + i);
    assert.ok(st.ending, '第 ' + i + ' 局沒有結局（停在第 ' + st.act + ' 幕 ' + JSON.stringify(st.scene && st.scene.type) + '）');
    assert.ok(D.ENDINGS[st.ending], '未知結局 ' + st.ending);
    ends[st.ending] = (ends[st.ending] || 0) + 1;
    assert.ok(st.hp >= 0 && st.mind >= 0);
  }
  console.log('結局分布', ends);
  assert.ok(Object.keys(ends).length >= 4, '結局應有多種走向');
});

/* ---------- v64.4 三人隊伍 ---------- */
const CREW = [{ name: '阿明', identity: 'courier', ctrl: 'ai' }, { name: '小雨', identity: 'teacher', gender: 'f', ctrl: 'manual' }];

test('隊伍：最多兩名隊友，屬性與熟練照身分', () => {
  const st = E.newRun({ identity: 'student', seed: 'p1', crew: CREW });
  assert.equal(st.crew.length, 2);
  assert.deepEqual(st.crew[0].stats, D.IDENTITIES.find((x) => x.id === 'courier').stats);
  assert.equal(st.crew[1].ctrl, 'manual');
  assert.equal(E.addCrew(st, { identity: 'nurse' }), null, '第三名隊友加不進來');
  E.setCtrl(st, 'm2', 'ai');
  assert.equal(st.crew[1].ctrl, 'ai');
});

test('判定：可指定隊友出手，「自動」交給加值最高的人', () => {
  const st = E.newRun({ identity: 'student', seed: 'p2', crew: CREW });
  E.setActor(st, 'm1');
  st.devD20 = 10;
  const r = E.check(st, { attr: '敏', dc: 12 });
  assert.equal(r.who, 'm1');
  assert.equal(r.total, 10 + E.mod(st.crew[0].stats['敏']));
  assert.ok(r.label.startsWith('【阿明】'));
  E.setActor(st, 'auto');
  st.devD20 = 10;
  const r2 = E.check(st, { skill: '說服', dc: 12 });
  assert.equal(r2.who, 'm2', '老師（魅力高、熟練說服）自動出手');
  E.setActor(st, null);
  st.devD20 = 10;
  assert.equal(E.check(st, { skill: '說服', dc: 12 }).who, null);
});

test('戰鬥輪序：你 → AI 隊友自動 → 手動隊友等輸入 → 憶獸', () => {
  const st = E.newRun({ identity: 'student', seed: 'p3', crew: CREW });
  st.act = 2;
  E.startCombat(st, ['mistling', 'mistling'], { kind: 'minor' });
  const c = st.combat;
  assert.equal(c.foes[0].max, Math.round(D.FOES.mistling.hp * 1.8), '三人隊伍：憶獸執念 ×1.8');
  if (!c.playerFirst) assert.equal(c.turn, null);
  const before = st.log.length;
  st.devD20 = 15;
  E.act(st, { id: 'guard' });
  assert.equal(c.turn, 'm2', '輪到手動隊友');
  assert.ok(st.log.slice(before).some((l) => /阿明|【阿明】/.test(l.text)), 'AI 隊友已行動');
  assert.ok(!st.log.slice(before).some((l) => l.text.startsWith(D.FOES.mistling.name + '·')), '憶獸還沒行動');
  assert.equal(E.act(st, { id: 'flee' }), null, '隊友不能帶隊逃跑');
  E.act(st, { id: 'guard' });
  assert.equal(c.turn, null);
  assert.ok(st.crew[1].guard || c.over);
});

test('隊友倒下：這場不能再行動，戰鬥後被扶起來；自己的迴響隊友不在場', () => {
  const st = E.newRun({ identity: 'student', seed: 'p4', crew: CREW });
  st.act = 2; st.hp = 99; st.maxHp = 99;
  E.startCombat(st, ['mistling'], { kind: 'minor' });
  const m = st.crew[0];
  E.hurt(st, 'hp', 50, '測試', m);
  assert.equal(m.down, true);
  st.combat.foes.forEach((f) => { f.hp = 1; });
  let n = 0;
  while (!st.combat.over && n++ < 30) { if (st.combat.turn) E.act(st, { id: 'guard' }); else { st.devD20 = 20; E.act(st, { id: 'hit' }); } }
  assert.equal(m.down, false);
  assert.equal(m.hp, 1);
  E.leaveCombat(st);
  st.act = 5; E.startFinal(st);
  assert.deepEqual(st.combat.crewIds, []);
});

test('自動遊玩 150 局（三人隊伍、出手者自動）：每局都走到結局', () => {
  const ends = {};
  for (let i = 0; i < 150; i++) {
    const st = bot('crew-seed-' + i, { crew: CREW, actor: i % 2 ? 'auto' : null });
    assert.ok(st.ending, '第 ' + i + ' 局沒有結局（停在第 ' + st.act + ' 幕）');
    assert.ok(st.crew.every((m) => m.hp >= 0 && m.mind >= 0));
    assert.doesNotThrow(() => JSON.parse(JSON.stringify(st)), '存檔可以序列化');
    ends[st.ending] = (ends[st.ending] || 0) + 1;
  }
  console.log('隊伍結局分布', ends);
});
