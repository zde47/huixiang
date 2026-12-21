// 模擬用的四種打法，加上驗證結局用的「結局專用打法」。
// 打法只決定「選什麼」，規則一律由引擎裁定。

const half = (v, max) => v < max / 2;

function lowestTarget(g, f) {
  const t = g.targetable(f);
  if (!t.length) return null;
  return t.reduce((a, b) => (b.hp < a.hp ? b : a));
}
function find(f, key) { return f.monsters.find(m => m.key === key && m.hp > 0); }

// 看穿之後，打和說哪個比較準（兩者都扣 2）
function bestDamage(g, f, target) {
  if (f.betrayal) return { type: 'hit', target };
  const hitB = g.checkBonus('hit') + (target.spec?.hitDisadvantageUntilSeen && !f.seenKinds.has(target.key) ? -5 : 0);
  const talkB = g.checkBonus('talk');
  return talkB > hitB ? { type: 'talk', target } : { type: 'hit', target };
}

// 避免「只有說」第三次激怒、避免「安撫後立刻打」背信
function guard(g, f, act, target) {
  if (act.type === 'talk' && !act.citeHairpin && !f.succ.hit && !f.succ.see && f.talkAttempts >= g.cfg.rules.enrageTalkCount - 1) {
    return { type: 'see', target };
  }
  if (act.type === 'hit' && f.lastPacified) return { type: 'see', target: act.target || target };
  return act;
}

// 小怪戰：執念 2 以上、還沒看穿的種類先看穿一次（看穿後打扣 2，也讓特殊能力失效），其他就打最低的
function smallFightAction(g, f) {
  const t = g.targetable(f).find(m => m.maxHp >= 2 && !f.seenKinds.has(m.key) && m.key !== 'fogShade' && m.key !== 'ownBeast');
  if (t) return { type: 'see', target: t };
  return { type: 'hit', target: lowestTarget(g, f) };
}

// 照解開條件打（解開派、謹慎派共用）
function unlockAction(g, f) {
  const p = g.p;
  if (f.kind === 'final') {
    const t = f.monsters[0];
    let a;
    if (!f.seenKinds.has('final')) a = { type: 'see', target: t };
    else if (!f.succ.talk) a = { type: 'talk', target: t };
    else a = bestDamage(g, f, t);
    return guard(g, f, a, t);
  }
  if (f.kind !== 'boss') return smallFightAction(g, f);
  let a, t;
  switch (f.region) {
    case 'lamp':
      t = find(f, 'doorBlocker');
      a = f.seenKinds.has('doorBlocker') ? { type: 'talk', target: t } : { type: 'see', target: t };
      break;
    case 'tower':
      t = find(f, 'wanderer');
      if (!f.seenKinds.has('wanderer')) a = { type: 'see', target: t };
      else if (!f.succ.talk) a = { type: 'talk', target: t };
      else a = bestDamage(g, f, t);
      break;
    case 'nightlamp':
      t = find(f, 'whiteMask');
      if (g.clues.has('髮夾') || f.hairpinSeen) a = { type: 'talk', target: t, citeHairpin: true };
      else a = { type: 'defend' };
      break;
    case 'crown':
      t = find(f, 'retuner');
      if (!f.seenKinds.has('retuner')) a = { type: 'see', target: t };
      else if (!f.succ.talk) a = { type: 'talk', target: t };
      else a = bestDamage(g, f, t);
      break;
    case 'lake':
      t = find(f, 'scaleGuard');
      a = !f.seenKinds.has('scaleGuard') ? { type: 'see', target: t } : bestDamage(g, f, t);
      break;
    case 'bell':
      t = find(f, 'silentOne');
      a = !f.rang ? { type: 'ring' } : { type: 'talk', target: t };
      break;
  }
  return guard(g, f, a, t);
}

function shopBasic(g, careful) {
  const p = g.p, S = g.cfg.shop;
  const free = () => { if (p.rewards.has('oldCoin') && p.uses.oldCoin) { p.uses.oldCoin = false; return true; } return false; };
  const buy = (item, price) => {
    if (free()) { p.inv[item]++; return true; }
    if (p.money >= price) { g.spend(price); p.inv[item]++; return true; }
    return false;
  };
  if (careful) {
    if (g.segment >= 2 && p.inv.charm === 0 && p.money >= S.charm.price) { g.spend(S.charm.price); p.inv.charm++; }
    if (p.inv.hpPotion === 0) buy('hpPotion', S.hpPotion.price);
    if (p.inv.mpIncense === 0) buy('mpIncense', S.mpIncense.price);
    // 低的話當場用掉
    if (half(p.hp, p.hpMax) && p.inv.hpPotion > 0) { g.useItem('hpPotion'); buy('hpPotion', S.hpPotion.price); }
    if (half(p.mp, p.mpMax) && p.inv.mpIncense > 0) { g.useItem('mpIncense'); buy('mpIncense', S.mpIncense.price); }
  } else {
    if (half(p.hp, p.hpMax) && buy('hpPotion', S.hpPotion.price)) g.useItem('hpPotion');
    if (half(p.mp, p.mpMax) && buy('mpIncense', S.mpIncense.price)) g.useItem('mpIncense');
  }
}

function base(name) {
  return {
    name,
    helpRegion: () => true,
    answerQuestions: () => true,
    act5Choice: () => '承擔',
    act10Choice: () => '承擔',
    echoChoice: () => 'follow',
    innSleep: () => false,
    stayInCity: () => false,
    useResing: () => false,
    acceptCrown: () => false,
    giveItems: () => true,
    usePaperCharm: (g, n) => n >= 3,
    buyPaperCharm: () => false,
    shop: g => shopBasic(g, false),
  };
}

export function makeStrategy(id) {
  switch (id) {
    case 'hard': {
      const s = base('硬打派');
      s.useResing = () => true;
      s.giveItems = () => false;
      s.combatAction = (g, f) => {
        if (f.kind === 'final') return { type: 'hit', target: f.monsters[0] };
        const t = lowestTarget(g, f);
        return t ? guard(g, f, { type: 'hit', target: t }, t) : { type: 'defend' };
      };
      return s;
    }
    case 'unlock': {
      const s = base('解開派');
      s.act5Choice = g => (g.dice.chance(0.5) ? '彌補' : '承擔');
      s.combatAction = (g, f) => unlockAction(g, f) || { type: 'defend' };
      return s;
    }
    case 'careful': {
      const s = base('謹慎派');
      s.act10Choice = () => '釋懷';
      s.echoChoice = () => 'listen';
      s.innSleep = (g, n) => n < 2 && (half(g.p.hp, g.p.hpMax) || half(g.p.mp, g.p.mpMax));
      s.buyPaperCharm = () => true;
      s.shop = g => shopBasic(g, true);
      s.combatAction = (g, f) => {
        const p = g.p;
        const lowH = half(p.hp, p.hpMax), lowM = half(p.mp, p.mpMax);
        if (lowH && p.inv.hpPotion > 0) return { type: 'item', item: 'hpPotion' };
        if (lowM && p.inv.mpIncense > 0) return { type: 'item', item: 'mpIncense' };
        if ((lowH || lowM) && !f._defendedLast) { f._defendedLast = true; return { type: 'defend' }; }
        f._defendedLast = false;
        return unlockAction(g, f) || { type: 'defend' };
      };
      return s;
    }
    case 'escape': {
      const s = base('逃避派');
      s.answerQuestions = () => false;
      s.act5Choice = g => (g.p.sealCfg.act5Options.includes('逃避') ? '逃避' : '承擔');
      s.act10Choice = () => '沉溺';
      s.echoChoice = () => 'cover';
      s.giveItems = () => false;
      s.combatAction = (g, f) => {
        if (half(g.p.hp, g.p.hpMax)) return { type: 'flee' };
        const t = f.kind === 'final' ? f.monsters[0] : lowestTarget(g, f);
        return t ? guard(g, f, { type: 'hit', target: t }, t) : { type: 'defend' };
      };
      return s;
    }
  }
  if (id.startsWith('ending:')) return endingStrategy(id.slice(7));
  throw new Error('不認得的打法 ' + id);
}

// 驗證每種結局拿不拿得到：前面照解開派走，最後一戰換成該結局的打法
function endingStrategy(ending) {
  const s = makeStrategy('unlock');
  s.name = '結局專用·' + ending;
  s.act5Choice = () => (ending === '彌補' ? '彌補' : '承擔');
  const inner = s.combatAction;
  s.combatAction = (g, f) => {
    if (f.kind !== 'final') return inner(g, f);
    const t = f.monsters[0];
    switch (ending) {
      case '承擔': case '彌補': return inner(g, f);
      case '釋懷': return f.seenKinds.has('final') ? { type: 'leave' } : { type: 'see', target: t };
      case '改寫': return { type: 'hit', target: t };
      case '迷失': return { type: 'flee' };
      case '沉溺': return g.topReaction() === '沉溺' ? { type: 'stay' } : { type: 'talk', target: t };
    }
  };
  return s;
}

export const STRATEGIES = ['hard', 'unlock', 'careful', 'escape'];
export const STRATEGY_NAMES = { hard: '硬打派', unlock: '解開派', careful: '謹慎派', escape: '逃避派' };
