// 迴響大陸新版：規則引擎（模組模式的程式裁定部分）。
// 遊戲和模擬共用這一份。所有數字從 config/balance.json 讀，不在程式裡寫死。
// 玩家的選擇由「策略」物件決定：遊戲裡是真人按鈕，模擬裡是自動打法。

import { Dice } from './dice.mjs';

const REACTIONS = ['承擔', '釋懷', '改寫', '逃避', '沉溺'];

export class GameOver extends Error {
  constructor(ending, act, cause) { super(ending); this.ending = ending; this.act = act; this.cause = cause; }
}

export class Game {
  constructor(cfg, opts) {
    this.cfg = cfg;
    this.dice = new Dice(opts.seed);
    this.strategy = opts.strategy;
    this.tracker = opts.tracker || null;
    this.companions = (opts.companions || []).slice();
    this.regionChoice = opts.regionChoice || {}; // {1:'lamp',2:'crown',3:'bell'}，沒給就隨機
    this.makePlayer(opts.identity, opts.seal, opts.startItem);
    this.act = 1;
    this.segment = 1;
    this.log = opts.log ? [] : null;
  }

  // ───────── 建角 ─────────
  makePlayer(identityId, sealId, itemId) {
    const R = this.cfg.rules;
    const idn = this.cfg.identities[identityId];
    const p = {
      identity: identityId, idn, seal: sealId, sealCfg: this.cfg.seals[sealId],
      startItem: itemId, itemCfg: this.cfg.startItems[itemId],
      attrs: { ...idn.attrs }, profs: new Set(idn.profs),
      money: 0, earned: 0, spent: 0,
      inv: { hpPotion: 0, mpIncense: 0, charm: 0, paperCharm: 0 },
      uses: {}, // 每局一次的東西：true = 還能用
      rewards: new Set(),
      tags: { 承擔: 0, 釋懷: 0, 改寫: 0, 逃避: 0, 沉溺: 0, 彌補: 0 },
      ropes: R.ferryRope.perAccount,
      learnFast: {},
      letterAdv: false,
      act5Mend: false,
      answered: false,
      ropeUsedSeg1: false,
      echoAppear: 0,
    };
    p.hpMax = p.attrs['力'] + R.hpBase;
    p.mpMax = p.attrs['感'] + R.mpBase;
    p.hp = p.hpMax; p.mp = p.mpMax;
    p.def = R.defenseBase + this.mod(p.attrs['敏']);
    if (p.itemCfg.usesPerRun) p.uses[itemId] = true;
    if (p.itemCfg.startMoney) { p.money += p.itemCfg.startMoney; }
    this.p = p;
  }

  mod(x) { return Math.floor((x - 10) / 2); }
  escapes() { return this.p.tags['逃避']; }
  addTag(t, n = 1) { this.p.tags[t] += n; }
  earn(n) { this.p.money += n; this.p.earned += n; }
  spend(n) { this.p.money -= n; this.p.spent += n; }
  note(s) { if (this.log) this.log.push(`[第${this.act}幕] ${s}`); }

  // ───────── 判定 ─────────
  // type: 'hit' | 'see' | 'talk' | 'flee' | 技能名（察覺、運動…）| 'trap'
  checkBonus(type, extra = {}) {
    const p = this.p, cfg = this.cfg;
    let attrVal, prof = false;
    if (cfg.combatChecks[type]) {
      const cc = cfg.combatChecks[type];
      attrVal = Math.max(...cc.attrs.map(a => p.attrs[a]));
      prof = cc.profs.some(s => p.profs.has(s));
    } else {
      let attr = null;
      for (const [a, list] of Object.entries(cfg.skills)) if (list.includes(type)) attr = a;
      attrVal = p.attrs[attr];
      prof = p.profs.has(type);
    }
    let b = this.mod(attrVal) + (prof ? cfg.rules.proficiencyBonus : 0);
    const t = p.idn.trait;
    if (t === 'insight' && (type === '洞察' || type === 'see')) b += p.idn.traitBonus;
    if (t === 'persuade' && (type === 'talk' || type === '說服' || type === '安撫')) b += p.idn.traitBonus;
    if (t === 'disarm' && extra.trap) b += p.idn.traitBonus;
    if (p.seal === 'unfinished' && type === 'talk') b += p.sealCfg.talkBonus;
    if (p.seal === 'leftfirst' && type === 'see') b += p.sealCfg.seeBonus;
    if (t === 'learnFast' && p.learnFast[type]) b += p.idn.traitBonus;
    return b;
  }

  // 一般判定（含學生的學得快、緞帶抵銷劣勢）。回傳 {ok, nat}
  rollCheck(type, dc, adv = 0, extra = {}) {
    const p = this.p;
    if (adv < 0 && p.rewards.has('ribbon') && p.uses.ribbon) { p.uses.ribbon = false; adv = 0; }
    const bonus = this.checkBonus(type, extra);
    if (p.idn.trait === 'learnFast') p.learnFast[type] = false;
    const nat = this.dice.d20(Math.sign(adv));
    const ok = nat + bonus >= dc;
    if (!ok && p.idn.trait === 'learnFast') p.learnFast[type] = true;
    return { ok, nat, total: nat + bonus };
  }

  // 有重擲機會的判定（戰鬥裡、金冠慶典的重唱）
  checkWithRerolls(type, dc, adv, fight, extra = {}) {
    let r = this.rollCheck(type, dc, adv, extra);
    if (r.ok) return r;
    const p = this.p;
    if (fight) {
      if (p.seal === 'unfinished' && type === 'talk' && fight.talkReroll > 0) { fight.talkReroll--; r = this.rollCheck(type, dc, adv, extra); if (r.ok) return r; }
      if (p.seal === 'lookback' && fight.reroll > 0) { fight.reroll--; r = this.rollCheck(type, dc, adv, extra); if (r.ok) return r; }
    }
    if (this.resingAvailable() && this.strategy.useResing(this)) {
      this.useResing(fight);
      r = this.rollCheck(type, dc, adv, extra);
    }
    return r;
  }

  resingAvailable() { return this.inCrown && !this.crownRefused; }
  useResing(fight) {
    this.resingCount = (this.resingCount || 0) + 1;
    this.addTag('改寫');
    if (fight) fight.usedResing = true;
    if (this.resingCount >= this.cfg.regions.crown.resing.offerCrownAt) {
      this.crownOffered = true;
      if (this.strategy.acceptCrown(this)) throw new GameOver('困在改寫裡', this.act, '接受金冠');
      this.crownRefused = true;
    }
  }

  // ───────── 傷害 ─────────
  damage(track, n, fight) {
    const p = this.p;
    if (n <= 0) return;
    if (track === 'mp') {
      if (p.inv.paperCharm > 0 && this.strategy.usePaperCharm?.(this, n)) { p.inv.paperCharm--; return; }
      if (p.rewards.has('rosary') && p.uses.rosary && n >= 2) { p.uses.rosary = false; n = Math.ceil(n / 2); }
      p.mp -= n;
    } else {
      p.hp -= n;
    }
    if (fight) fight.dmgTaken[track] += n;
  }
  heal(track, n) {
    const p = this.p;
    if (track === 'hp') p.hp = Math.min(p.hpMax, p.hp + n);
    else p.mp = Math.min(p.mpMax, p.mp + n);
  }
  fullRest() { this.p.hp = this.p.hpMax; this.p.mp = this.p.mpMax; }

  // ───────── 一局 ─────────
  run() {
    let ending, endAct, cause;
    try {
      this.fill(2, 1, 0);
      this.regionAct(1);
      this.collapse5();
      this.segment = 2;
      this.fill(6, 2, 0);
      this.regionAct(2);
      this.fill(9, 2, 1);
      this.collapse10();
      this.segment = 3;
      this.fill(11, 3, 0);
      this.regionAct(3);
      this.fill(14, 3, 1);
      this.snapshot(3);
      this.act = 15;
      ending = this.finalBattle();
      endAct = 15;
    } catch (e) {
      if (!(e instanceof GameOver)) throw e;
      ending = e.ending; endAct = e.act; cause = e.cause;
    }
    const result = { ending, endAct, cause, p: this.p, game: this };
    if (this.tracker) this.tracker.endRun(this, result);
    return result;
  }

  snapshot(seg) {
    if (this.tracker) this.tracker.segmentEnd(this, seg);
  }

  // 第 5 幕：看見
  collapse5() {
    this.act = 5;
    this.snapshot(1);
    const p = this.p, E = this.cfg.echo;
    if (this.strategy.answerQuestions(this)) { p.answered = true; p.mp = Math.max(1, p.mp - E.act5AnswerMp); }
    const c = this.strategy.act5Choice(this);
    if (c === '彌補') { p.act5Mend = true; this.addTag('彌補'); }
    else this.addTag(c);
    this.fullRest();
  }

  // 第 10 幕：認清
  collapse10() {
    this.act = 10;
    this.snapshot(2);
    const p = this.p, E = this.cfg.echo;
    if (p.answered && this.strategy.answerQuestions(this)) {
      p.mp -= E.act10AnswerMp * E.act10Questions;
      p.mp -= this.dice.roll(E.act10BlankMp);
      p.mp = Math.max(1, p.mp);
    }
    this.addTag(this.strategy.act10Choice(this));
    this.fullRest();
  }

  // ───────── 填充空位 ─────────
  fill(act, seg, indexInSeg) {
    this.act = act; this.segment = seg;
    this.fillEvent(seg, indexInSeg);
  }

  fillEvent(seg, indexInSeg) {
    const F = this.cfg.fill;
    const hasXier = this.companions.includes('xier');
    const ferryP = hasXier ? F.ferryChanceWithXier : F.ferryChance;
    let ev;
    if (this.dice.chance(ferryP)) ev = 'ferry';
    else if (F.campfireGuaranteeSegments.includes(seg) && indexInSeg === 1 && !this.campfireInSeg?.[seg]) ev = 'campfire';
    else {
      const total = F.table.reduce((s, e) => s + e.weight, 0);
      let r = this.dice.rand() * total;
      for (const e of F.table) { r -= e.weight; if (r < 0) { ev = e.event; break; } }
    }
    this.tracker?.fillEvent(this, ev);
    this.note('填充事件：' + ev);
    if (ev === 'campfire') { (this.campfireInSeg ||= {})[seg] = true; this.shortRest(); }
    else if (ev === 'ferry') this.ferry();
    else if (ev === 'merchant') this.strategy.shop(this);
    else if (ev === 'pickup') this.earn(this.dice.range(this.cfg.money.pickup));
    else if (ev === 'trap') this.trap(seg);
    else if (ev === 'encounter') this.encounter(seg);
  }

  shortRest() {
    const S = this.cfg.rules.shortRest;
    this.heal('hp', this.dice.roll(S.hp));
    this.heal('mp', this.dice.roll(S.mp) + (this.p.itemCfg.shortRestMpBonus || 0));
  }

  ferry() {
    const p = this.p, FE = this.cfg.ferry;
    this.fullRest();
    p.letterAdv = true; // 顧攤抵信錢：託小滿寫信
    if (this.strategy.buyPaperCharm?.(this) && p.money >= FE.paperCharm.price) { this.spend(FE.paperCharm.price); p.inv.paperCharm++; }
  }

  trap(seg) {
    const T = this.cfg.trap, p = this.p;
    const lethal = seg === 2 && this.dice.chance(T.lethalShareSegment2);
    this.tracker?.trap(this, lethal);
    // 從兩種應對裡挑加值高的
    const opt = this.checkBonus('察覺', { trap: true }) >= this.checkBonus('靈巧', { trap: true }) ? '察覺' : '靈巧';
    let adv = 0;
    if (p.uses.key) { p.uses.key = false; adv = 1; }
    else if (opt === '察覺' && p.uses.phone) { p.uses.phone = false; adv = 1; }
    let r = this.rollCheck(opt, T.dc[seg], adv, { trap: true });
    if (lethal && r.nat === 1) {
      // 巴托替你避開一次 → 保命符重擲
      if (this.companions.includes('bato') && !this.batoUsed) { this.batoUsed = true; r = { ok: false, nat: 0 }; }
      else if (p.inv.charm > 0) { p.inv.charm--; r = this.rollCheck(opt, T.dc[seg], adv, { trap: true }); if (r.nat === 1) { this.tracker?.lethal(this); throw new GameOver('意外', this.act, '陷阱'); } }
      else { this.tracker?.lethal(this); throw new GameOver('意外', this.act, '陷阱'); }
    }
    if (!r.ok) {
      const dmg = this.dice.roll(T.damage[seg]);
      p.hp -= dmg;
      if (seg === 1 || p.hp > 0) p.hp = Math.max(this.cfg.rules.segment1HpFloor, p.hp);
      else throw new GameOver('迷失', this.act, '陷阱體力歸零');
    }
  }

  encounter(seg) {
    const M = this.cfg.monsters.fogShade;
    const n = seg === 1 ? 1 : this.dice.int(1, 2);
    const mons = [];
    for (let i = 0; i < n; i++) mons.push({ key: 'fogShade', defAdd: M.defBySegment[seg] });
    const f = this.fight({ kind: 'encounter', key: `填充遭遇戰·第${seg}段`, monsters: mons });
    this.afterNormalFight(f, 'encounter');
    if (f.outcome === 'win') this.earn(this.dice.range(this.cfg.money.normalFightDrop));
  }

  // 一般戰鬥（小怪、遭遇戰、自己的憶獸）輸了怎麼處理
  afterNormalFight(f, type) {
    const p = this.p;
    if (f.outcome === 'drown') this.mpZero(f);
    else if (f.outcome === 'lose') {
      if (type === 'region') p.hp = Math.max(1, Math.floor(f.startHp * this.cfg.rules.regionLossHpRatio));
      else if (this.segment === 1) p.hp = Math.max(1, p.hp);
      else throw new GameOver('迷失', this.act, '遭遇戰體力歸零');
    }
    this.postFight();
  }

  postFight() {
    const p = this.p;
    if (p.idn.trait === 'firstAid' && p.hp > 0) this.heal('hp', this.dice.roll(p.idn.traitDice));
    this.strategy.afterFight?.(this);
  }

  // 心神歸零：第一段用渡繩，否則沉溺
  mpZero(f) {
    const p = this.p;
    if (this.segment === 1 && this.act < 5 && p.ropes > 0) {
      p.ropes--; p.ropeUsedSeg1 = true;
      p.mp = Math.max(1, Math.floor(p.mpMax * this.cfg.rules.ferryRope.mpRatioAfter));
      this.addTag('沉溺');
      if (f) f.ropeUsed = true;
      this.tracker?.rope(this);
      return;
    }
    throw new GameOver('沉溺', this.act, '心神歸零');
  }

  // ───────── 地區 ─────────
  regionAct(seg) {
    const S = this.cfg.segments[seg];
    const rid = this.regionChoice[seg] || this.dice.pick(S.regions);
    this.act = S.regionActs[0];
    this.region(rid, seg);
  }

  region(rid, seg) {
    const R = this.cfg.regions[rid], p = this.p;
    this.curRegion = rid;
    this.clues = new Set(R.autoClues || []);
    if (R.clueCheck?.autoClues) R.clueCheck.autoClues.forEach(c => this.clues.add(c));
    if (rid === 'crown') this.inCrown = true;

    // 迴響冒出來（每個地區探索時擲一次）
    const E = this.cfg.echo;
    const chance = Math.min(E.maxChance, E.baseChance + E.perEscape * this.escapes());
    if (this.dice.chance(chance)) this.echoAppears();

    // 探索：線索判定
    if (R.clueCheck) {
      let adv = 0;
      if (R.clueCheck.skill === '察覺' && p.uses.phone) { p.uses.phone = false; adv = 1; }
      const r = this.checkWithRerolls(R.clueCheck.skill, R.clueCheck.dc, adv, null);
      if (r.ok) this.clues.add(R.clueCheck.clue);
    }
    if (R.memoryItems) this.memoryItems = R.memoryItems;

    // 探索：小怪戰（地區戰）
    const sf = R.smallFight;
    const count = this.dice.int(sf.count[0], sf.count[1]);
    const mons = Array.from({ length: count }, () => ({ key: sf.monster }));
    const f = this.fight({ kind: 'small', key: `${R.name}·小怪戰`, region: rid, monsters: mons });
    this.afterNormalFight(f, 'region');
    if (f.outcome === 'win') this.earn(this.dice.range(this.cfg.money.normalFightDrop));

    // 探索：居民委託
    this.earn(this.dice.range(this.cfg.money.errand));

    // 眠燈之城：旅店過眠燈
    if (rid === 'nightlamp') {
      const inn = R.inn;
      this.nights = 0;
      while (this.strategy.innSleep(this, this.nights)) {
        this.nights++;
        this.fullRest();
        if (this.nights >= inn.drownFrom) this.addTag('沉溺');
        if (this.nights >= inn.stayOfferAt) {
          this.tracker?.stayOffer(this);
          if (this.strategy.stayInCity(this)) throw new GameOver('安頓', this.act, '留下來');
        }
      }
      this.tracker?.inn(this, this.nights);
    }

    // 準備離開：幫不幫
    this.act = this.cfg.segments[seg].regionActs[1];
    if (!this.strategy.helpRegion(this, rid)) {
      this.addTag('釋懷');
      this.tracker?.regionResult(this, rid, 'nohelp');
      this.fillEvent(seg, -1);
      this.inCrown = false;
      return;
    }

    // 墨塔學庭：爬樓梯
    if (R.stairs) {
      const n = R.stairs.base + this.escapes();
      for (let i = 0; i < n; i++) {
        const r = this.rollCheck(R.stairs.skill, R.stairs.dc, 0);
        if (!r.ok) { p.hp -= this.dice.roll(R.stairs.failDmg); p.hp = Math.max(1, p.hp); }
      }
    }

    // 頭目戰
    const bm = [];
    for (const m of R.boss.monsters) for (let i = 0; i < m.count; i++) bm.push({ key: m.monster });
    const bf = this.fight({ kind: 'boss', key: `${R.name}·頭目戰`, region: rid, monsters: bm, endWhenDown: R.boss.endWhenDown, noCompanionAttack: R.boss.companionsNoAttack });
    let out = bf.outcome;
    if (out === 'cleared') {
      out = (bf.unlocked || this.unlockAfterClear(rid, bf)) ? 'unlock' : 'defeat';
    }
    bf.regionOutcome = out;
    if (out === 'unlock') { this.earn(this.cfg.money.regionUnlock); p.rewards.add(R.reward); p.uses[R.reward] = true; this.addTag('承擔'); }
    else if (out === 'defeat') { this.earn(this.cfg.money.regionDefeat); this.addTag('改寫'); }
    else if (out === 'lose') { p.hp = Math.max(1, Math.floor(bf.startHp * this.cfg.rules.regionLossHpRatio)); if (R.lossEscape) this.addTag('逃避', R.lossEscape); }
    this.tracker?.fightEnd(this, bf, true);
    this.tracker?.regionResult(this, rid, out);
    if (out === 'drown') this.mpZero(bf);
    this.postFight();
    this.inCrown = false;
  }

  // 執念歸零之後，算不算解開
  unlockAfterClear(rid, f) {
    if (f.betrayal) return false;
    if (rid === 'tower') return !f.pressedFlee && f.succ.talk;
    if (rid === 'crown') return f.succ.talk && !f.usedResing;
    if (rid === 'lake') {
      const left = this.itemsLeft(f);
      if (left > 0) return this.strategy.giveItems(this);
      if (!this.strategy.giveItems(this)) return false;
      const D = this.cfg.regions.lake.drawingTalk;
      return this.rollCheck('talk', D.dc, D.disadvantage ? -1 : 0).ok;
    }
    return false; // 長燈、眠燈、白鐘在戰鬥中就會觸發解開
  }

  itemsLeft(f) {
    const R = this.cfg.regions.lake;
    const faded = Math.max(0, f.round - (R.fadeFromRound - 1));
    return Math.max(0, (this.memoryItems || 0) - faded);
  }

  echoAppears() {
    const p = this.p, E = this.cfg.echo;
    p.echoAppear++;
    const c = this.strategy.echoChoice(this);
    if (c === 'follow') {
      this.addTag('承擔');
      const f = this.fight({ kind: 'own', key: '自己的憶獸', monsters: [{ key: 'ownBeast' }] });
      this.afterNormalFight(f, 'region');
    } else if (c === 'listen') {
      this.addTag('沉溺');
      const r = this.rollCheck('感覺', E.listenDc, p.letterAdv ? 1 : 0);
      if (p.letterAdv) p.letterAdv = false;
      if (!r.ok) { this.damage('mp', this.dice.roll(E.listenFailMp)); if (p.mp <= 0) this.mpZero(null); }
    } else {
      this.addTag('逃避');
    }
  }

  // ───────── 戰鬥 ─────────
  makeMonster(def, idx) {
    const spec = this.cfg.monsters[def.key];
    let baseDef = spec.def + (def.defAdd || 0);
    if (def.key === 'ownBeast') baseDef += Math.min(spec.defPerEscapeMax, spec.defPerEscape * this.escapes());
    return {
      key: def.key, spec, name: spec.name, idx,
      hp: def.hp ?? spec.hp, maxHp: def.hp ?? spec.hp,
      baseDef, talkDefUp: 0, tempDef: 0, weigh: 0,
      skip: false, charged: false, retreated: false, retreatedLastRound: false, actFirst: false,
      deflatedRound: null, rewinds: 0, lastRoundHp: def.hp ?? spec.hp,
      attackBonus: def.attackBonus, dmg: def.dmg, track: def.track, special: def.special,
    };
  }

  monDef(m, f) {
    let d = m.baseDef + m.talkDefUp + m.tempDef + m.weigh;
    if (f.kind === 'final') {
      const fs = f.finalSpec;
      if (fs.special === 'lookback' && f.seenKinds.has(m.key)) d = fs.defAfterSeen + m.talkDefUp + m.tempDef + f.escapeDef;
      if (fs.special === 'doorClose' && f.doorClosed && !f.seenKinds.has(m.key)) d += fs.doorDefUp;
    }
    return d;
  }

  alive(f) { return f.monsters.filter(m => m.hp > 0); }
  targetable(f) { return f.monsters.filter(m => m.hp > 0 && !m.retreated); }

  fight(opts) {
    const p = this.p, R = this.cfg.rules;
    const f = {
      kind: opts.kind, key: opts.key, region: opts.region || null,
      monsters: opts.monsters.map((d, i) => this.makeMonster(d, i)),
      endWhenDown: opts.endWhenDown || null,
      noCompanionAttack: !!opts.noCompanionAttack,
      companions: opts.kind === 'final' ? [] : this.companions,
      seenKinds: new Set(), round: 0,
      succ: { hit: false, see: false, talk: false }, talkAttempts: 0,
      pressedFlee: false, betrayal: false, lastPacified: false, rang: false, usedResing: false,
      reroll: p.seal === 'lookback' ? p.sealCfg.rerollPerFight : 0,
      talkReroll: p.seal === 'unfinished' ? p.sealCfg.talkRerollPerFight : 0,
      freeClue: p.seal === 'leftfirst',
      startHp: p.hp, startMp: p.mp, dmgTaken: { hp: 0, mp: 0 },
      playerDefUp: 0, playerDefDown: 0, nextSeeDis: false, nextTalkDis: false,
      outcome: null, lastTarget: null, unlocked: false,
      finalSpec: opts.finalSpec || null, escapeDef: opts.escapeDef || 0,
      lookbackRound: opts.finalSpec?.special === 'lookback' ? this.dice.int(...opts.finalSpec.lookbackRounds) : 0,
      hairpinSeen: false, ropeUsed: false,
    };
    this.curFight = f;
    // 先攻
    const pInit = p.seal === 'late' ? 999 : this.dice.d20() + this.mod(p.attrs['敏']);
    const order = [{ type: 'player', init: pInit }];
    for (const m of f.monsters) order.push({ type: 'mon', m, init: this.dice.d20() + R.monsterInitiativeBonus });
    order.sort((a, b) => b.init - a.init || (a.type === 'player' ? -1 : 1));
    f.order = order;

    const MAX_ROUNDS = 60;
    try {
      while (!f.outcome) {
        f.round++;
        if (f.round > MAX_ROUNDS) { f.outcome = 'stalemate'; break; }
        this.roundStart(f);
        // 「下次見」退回人群的虛諾，下一回合先出手
        const seq = [...f.order.filter(o => o.type === 'mon' && o.m.actFirst), ...f.order.filter(o => !(o.type === 'mon' && o.m.actFirst))];
        for (const o of f.monsters) o.actFirst = false;
        for (const o of seq) {
          if (f.outcome) break;
          if (o.type === 'player') {
            this.playerTurn(f);
            if (!f.outcome) this.companionTurn(f);
          } else this.monsterTurn(f, o.m);
          this.checkEnd(f);
        }
        if (!f.outcome) this.roundEnd(f);
        if (!f.outcome) this.checkEnd(f);
      }
    } finally {
      this.curFight = null;
    }
    f.rounds = f.round;
    if (opts.kind !== 'boss' && opts.kind !== 'final') this.tracker?.fightEnd(this, f, false);
    return f;
  }

  roundStart(f) {
    if (f.kind === 'final') {
      const fs = f.finalSpec;
      f.lookbackNow = fs.special === 'lookback' && f.round === f.lookbackRound && !f.seenKinds.has('final');
      if (fs.special === 'doorClose' && f.round === fs.doorRound) f.doorClosed = true;
      f.callNow = fs.special === 'call' && f.round % fs.callEvery === 0;
    }
  }

  roundEnd(f) {
    // 白鐘：齊鳴
    const bells = f.monsters.filter(m => m.key === 'urgeBell' && m.hp > 0);
    const UB = this.cfg.monsters.urgeBell;
    if (bells.length >= UB.chorusMin && !f.seenKinds.has('urgeBell')) {
      for (const b of bells) {
        if (UB.chorusOnlyUnhit && b.hitRound === f.round) continue;
        b.hp = Math.min(b.maxHp, b.hp + UB.chorusHeal);
      }
    }
    // 眠燈：虛諾兩回合後鼓起來
    for (const m of f.monsters) {
      if (m.key === 'hollowDoll' && m.hp <= 0 && m.deflatedRound != null && !f.seenKinds.has('hollowDoll')) {
        if (f.round - m.deflatedRound >= m.spec.regrowAfterRounds) { m.hp = m.maxHp; m.deflatedRound = null; }
      }
      if (m.retreated) { m.retreated = false; m.actFirst = true; m.retreatedLastRound = true; }
      else m.retreatedLastRound = false;
      m.lastRoundHp = m.hp;
    }
  }

  checkEnd(f) {
    const p = this.p;
    if (f.outcome) return;
    if (p.mp <= 0) { f.outcome = 'drown'; return; }
    if (p.hp <= 0) {
      if (f.kind === 'encounter' && this.segment === 1) { p.hp = 1; }
      else { f.outcome = 'lose'; return; }
    }
    if (f.unlocked) { f.outcome = 'cleared'; return; }
    if (f.endWhenDown) {
      const boss = f.monsters.find(m => m.key === f.endWhenDown);
      if (boss.hp <= 0) { f.outcome = f.kind === 'boss' ? 'cleared' : 'win'; return; }
    }
    if (this.alive(f).length === 0) f.outcome = (f.kind === 'boss' || f.kind === 'final') ? 'cleared' : 'win';
  }

  // 對玩家的有效防禦
  playerDef(f) {
    return this.p.def + f.playerDefUp - f.playerDefDown;
  }

  monsterTurn(f, m) {
    if (m.hp <= 0) return;
    m.tempDef = 0; // 退後只到下一回合
    if (m.skip) { m.skip = false; return; }
    const seen = f.seenKinds.has(m.key);
    if (f.kind === 'final') return this.finalMonsterTurn(f, m);
    const acts = m.spec.actions.filter(a => {
      if (a.disabledWhenSeen && seen) return false;
      if (m.key === 'doorBlocker' && seen) return false; // 看穿後不再攻擊
      if (a.type === 'retreat') {
        if (f.monsters.some(o => o.retreated)) return false;
        if (m.retreatedLastRound) return false;
      }
      if (a.type === 'rewind') { if (m.rewinds >= a.maxPerFight || m.hp >= m.lastRoundHp) return false; }
      return true;
    });
    if (acts.length === 0) return;
    const a = this.dice.pick(acts);
    switch (a.type) {
      case 'attack': {
        const adv = m.charged ? 1 : 0; m.charged = false;
        const roll = this.dice.d20(adv) + a.bonus;
        if (roll >= this.playerDef(f)) this.damage(a.track, this.dice.roll(a.dmg), f);
        break;
      }
      case 'charge': m.charged = true; break;
      case 'debuffNextSee': f.nextSeeDis = true; break;
      case 'debuffNextTalk': f.nextTalkDis = true; break;
      case 'retreat': m.retreated = true; break;
      case 'defUp': m.tempDef = a.amount; break;
      case 'playerDefDown': f.playerDefDown = a.amount; break;
      case 'rewind': m.rewinds++; m.hp = m.lastRoundHp; break;
    }
    if (m.key === 'whiteMask' && a.id === 'approach') f.hairpinSeen = true;
  }

  finalMonsterTurn(f, m) {
    const fs = f.finalSpec;
    const roll = this.dice.d20() + this.cfg.finalBattle.attackBonus;
    if (roll >= this.playerDef(f)) this.damage(fs.track, this.dice.roll(fs.dmg), f);
  }

  companionTurn(f) {
    if (f.noCompanionAttack) return;
    for (const c of f.companions) {
      const C = this.cfg.companions[c];
      let t = f.lastTarget && f.lastTarget.hp > 0 && !f.lastTarget.retreated ? f.lastTarget : this.targetable(f)[0];
      if (!t || t.hp <= 1) { t = this.targetable(f).find(m => m.hp > 1); if (!t) continue; }
      const roll = this.dice.d20() + C.attackBonus;
      if (roll >= this.monDef(t, f)) t.hp = Math.max(1, t.hp - 1);
    }
  }

  // 玩家的回合
  playerTurn(f) {
    const p = this.p;
    f.playerDefUp = 0; f.playerDefDown = 0;
    const act = this.strategy.combatAction(this, f);
    const wasPacified = f.lastPacified;
    f.lastPacified = false;
    switch (act.type) {
      case 'hit': this.actHit(f, act.target, wasPacified); break;
      case 'see': this.actSee(f, act.target); break;
      case 'talk': this.actTalk(f, act.target, act); break;
      case 'flee': this.actFlee(f); break;
      case 'defend': f.playerDefUp = p.itemCfg.defendBonus || this.cfg.rules.defendBonus; break;
      case 'item': this.useItem(act.item); break;
      case 'ring': f.rang = true; break;
      case 'leave': f.outcome = 'release'; break;
      case 'stay': f.outcome = 'stay'; break;
      default: throw new Error('不認得的動作 ' + act.type);
    }
  }

  useItem(item) {
    const p = this.p, S = this.cfg.shop;
    if (item === 'hpPotion' && p.inv.hpPotion > 0) { p.inv.hpPotion--; this.heal('hp', this.dice.roll(S.hpPotion.heal)); }
    if (item === 'mpIncense' && p.inv.mpIncense > 0) { p.inv.mpIncense--; this.heal('mp', this.dice.roll(S.mpIncense.restore)); }
  }

  // 優勢／劣勢的共同來源
  baseAdv(f, type) {
    let adv = 0;
    if (f.kind === 'final') {
      if (f.lookbackNow) adv++;
      if (f.callNow && (type === 'talk' || type === 'see')) adv++;
      const top = this.topReaction();
      if (top === '承擔' && type === 'talk') adv++;
      if (top === '釋懷' && type === 'see') adv++;
      if (top === '改寫' && type === 'hit') adv++;
    }
    return adv;
  }

  failedAction(f) {
    // 秤衛：玩家每失敗一次，防禦 +2（最多 +4）
    for (const m of f.monsters) if (m.key === 'scaleGuard' && m.hp > 0 && !f.seenKinds.has('scaleGuard')) {
      m.weigh = Math.min(m.spec.weighMax, m.weigh + m.spec.weighStep);
    }
  }

  pickTarget(f, t) {
    if (t && t.hp > 0 && !t.retreated) return t;
    return this.targetable(f)[0] || null;
  }

  actHit(f, target, wasPacified) {
    const p = this.p;
    target = this.pickTarget(f, target);
    if (!target) return;
    f.lastTarget = target;
    let adv = this.baseAdv(f, 'hit');
    if (target.spec?.hitDisadvantageUntilSeen && !f.seenKinds.has(target.key)) adv--;
    if (f.kind === 'final' && f.callNow && !f.seenKinds.has('final')) this.finalCallHeal(f);
    const r = this.checkWithRerolls('hit', this.monDef(target, f), adv, f);
    if (!r.ok) { this.failedAction(f); return; }
    f.succ.hit = true;
    if (wasPacified) f.betrayal = true;
    let dmg = f.seenKinds.has(target.key) ? this.cfg.rules.hit.damageAfterSeen : this.cfg.rules.hit.damage;
    if (r.nat === 20) dmg += this.cfg.rules.hit.critBonus;
    // 白鐘：緘默者護衛催鈴
    let victim = target;
    if (target.key === 'urgeBell' && !f.seenKinds.has('silentOne')) {
      const g = f.monsters.find(m => m.key === 'silentOne' && m.hp > 0 && m.hp * 2 >= m.maxHp);
      if (g) victim = g;
    }
    this.applyMonDamage(f, victim, dmg);
  }

  applyMonDamage(f, m, dmg) {
    m.hp -= dmg;
    m.hitRound = f.round;
    if (m.hp <= 0 && m.key === 'hollowDoll') m.deflatedRound = f.round;
  }

  finalCallHeal(f) {
    const m = f.monsters[0];
    m.hp = Math.min(m.maxHp, m.hp + f.finalSpec.callHeal);
  }

  hasClue(f, target) {
    if (f.kind === 'final') return this.p.answered;
    if (f.kind === 'boss') {
      if (f.region === 'lake') return this.itemsLeft(f) > 0 || this.clues.size > 0;
      if (f.region === 'nightlamp') return this.clues.has('髮夾') || f.hairpinSeen;
      return this.clues.size > 0;
    }
    return false;
  }

  actSee(f, target) {
    const p = this.p;
    target = this.pickTarget(f, target) || f.monsters.find(m => m.hp > 0);
    if (!target) return;
    f.lastTarget = target;
    let adv = this.baseAdv(f, 'see');
    const clue = this.hasClue(f, target) || f.freeClue;
    if (clue || f.talkAttempts > 0) adv++;
    if (f.kind === 'small' && target.key === 'hollowDoll' && f.monsters.some(m => m.retreated)) adv++;
    if (f.nextSeeDis) { adv--; f.nextSeeDis = false; }
    if (f.kind === 'final' && p.letterAdv) { adv++; p.letterAdv = false; }
    // 心神代價
    const high = target.hp * 2 >= target.maxHp;
    let costFree = (p.idn.trait === 'sketch' && clue);
    if (!costFree && f.kind === 'final' && p.rewards.has('hairpin') && p.uses.hairpin) { p.uses.hairpin = false; costFree = true; }
    if (!costFree) this.damage('mp', this.dice.roll(high ? this.cfg.rules.see.costHigh : this.cfg.rules.see.costLow), f);
    if (p.mp <= 0) return;
    const r = this.checkWithRerolls('see', this.monDef(target, f), adv, f);
    if (!r.ok) { this.failedAction(f); return; }
    f.succ.see = true;
    f.seenKinds.add(target.key);
    if (target.key === 'scaleGuard') target.weigh = 0;
  }

  actTalk(f, target, act) {
    const p = this.p;
    target = this.pickTarget(f, target) || f.monsters.find(m => m.hp > 0);
    if (!target) return;
    f.lastTarget = target;
    const citeHairpin = f.region === 'nightlamp' && f.kind === 'boss' && act.citeHairpin && (this.clues.has('髮夾') || f.hairpinSeen);
    if (!citeHairpin) {
      f.talkAttempts++;
      if (!f.succ.hit && !f.succ.see && f.talkAttempts >= this.cfg.rules.enrageTalkCount) {
        f.enraged = true;
        f.outcome = f.kind === 'final' ? 'drown' : 'lose';
        return;
      }
    }
    if (f.betrayal) { this.failedAction(f); return; }
    let adv = this.baseAdv(f, 'talk');
    if (citeHairpin) adv++;
    if (f.nextTalkDis) { adv--; f.nextTalkDis = false; }
    if (f.kind === 'final' && f.callNow) { /* 回應呼喚 */ }
    const r = this.checkWithRerolls('talk', this.monDef(target, f), adv, f);
    const seen = f.seenKinds.has(target.key);
    if (!r.ok) {
      this.failedAction(f);
      if (!seen) target.talkDefUp += this.cfg.rules.talk.failDefenseUp;
      if (f.kind === 'final' && f.finalSpec.special === 'swallow' && !seen) {
        target.hp = Math.min(target.maxHp, target.hp + f.finalSpec.swallowHeal);
      }
      return;
    }
    f.succ.talk = true;
    if (citeHairpin) { f.unlocked = true; return; }
    if (f.kind === 'boss') {
      if (f.region === 'lamp' && f.seenKinds.has('doorBlocker')) { f.unlocked = true; return; }
      if (f.region === 'bell' && f.rang) { f.unlocked = true; return; }
    }
    if (seen) this.applyMonDamage(f, target, this.cfg.rules.talk.damageAfterSeen);
    else { target.skip = true; f.lastPacified = true; }
  }

  actFlee(f) {
    const p = this.p;
    f.pressedFlee = true;
    this.addTag('逃避');
    if (f.kind === 'final' && this.topReaction() === '逃避') { f.outcome = 'flee'; return; }
    if (f.kind === 'final' && f.callNow && !f.seenKinds.has('final')) this.finalCallHeal(f);
    if (p.rewards.has('duskTongue') && p.uses.duskTongue) { p.uses.duskTongue = false; f.outcome = 'flee'; return; }
    let adv = 0;
    if (p.idn.trait === 'pathfinder') adv++;
    if (p.seal === 'late') adv++;
    if (f.region === 'tower') adv++;
    if (p.uses.ticket) { p.uses.ticket = false; adv++; }
    adv = Math.min(1, adv) + Math.min(0, this.baseAdv(f, 'flee'));
    const r = this.checkWithRerolls('flee', this.cfg.rules.flee.dc, adv, f);
    if (r.ok) f.outcome = 'flee';
    else this.failedAction(f);
  }

  topReaction() {
    const t = this.p.tags;
    let best = null, bestV = -1, tie = false;
    for (const k of REACTIONS) {
      if (t[k] > bestV) { best = k; bestV = t[k]; tie = false; }
      else if (t[k] === bestV) tie = true;
    }
    return tie ? null : best;
  }

  // ───────── 第 15 幕：最後一戰 ─────────
  finalBattle() {
    const FB = this.cfg.finalBattle, fs = FB.bySeal[this.p.seal];
    const escapeDef = Math.min(FB.defPerEscapeMax, FB.defPerEscape * this.escapes());
    const f = this.fight({
      kind: 'final', key: `最後一戰·${fs.name}`, finalSpec: fs, escapeDef,
      monsters: [{ key: 'final', hp: FB.hp, defAdd: fs.def + escapeDef }],
    });
    let ending;
    switch (f.outcome) {
      case 'cleared': ending = (f.succ.see && f.succ.talk && !f.betrayal) ? (this.p.act5Mend ? '彌補' : '承擔') : '改寫'; break;
      case 'release': ending = '釋懷'; break;
      case 'flee': case 'lose': ending = '迷失'; break;
      case 'drown': case 'stay': ending = '沉溺'; break;
      default: ending = '迷失';
    }
    f.finalEnding = ending;
    this.tracker?.finalEnd(this, f);
    return ending;
  }
}

// 最後一戰用的「憶獸」規格（由設定檔組出來，掛在 cfg.monsters.final 上）
export function prepareConfig(cfg) {
  if (!cfg.monsters.final) {
    cfg.monsters.final = { name: '你的遺憾', hp: cfg.finalBattle.hp, def: 0, actions: [] };
  }
  // 感覺判定（停下來聽）用感
  if (!cfg.skills['感'].includes('感覺')) cfg.skills['感'] = [...cfg.skills['感'], '感覺'];
  return cfg;
}

export { REACTIONS };
