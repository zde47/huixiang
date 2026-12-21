/* 新版（v64）規則引擎：D&D 式 d20 判定、16 幕排程、回合制戰鬥、地區解開、渡口與真結局、跨局手記。
 * 只操作傳入的狀態物件 st，不碰 DOM。跨局資料寫進殘響圖鑑（huixiang_codex_v1）的 v2* 分類，沿用雲端聯集同步。 */
import { V2Data } from './data.js';

var V2Engine = (function(){
  var D = V2Data;

  /* ---------- 亂數（存進狀態，讀檔後可延續） ---------- */
  function rnd(st){
    var t = (st.rs = (st.rs + 0x6D2B79F5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function seedOf(str){
    var h = 2166136261;
    str = String(str || "");
    for (var i = 0; i < str.length; i++){ h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h >>> 0;
  }
  function die(st, n){ return 1 + Math.floor(rnd(st) * n); }
  function roll(st, spec){
    var m = /^(\d+)d(\d+)([+-]\d+)?$/.exec(String(spec));
    if (!m) return Number(spec) || 0;
    var t = 0;
    for (var i = 0; i < Number(m[1]); i++) t += die(st, Number(m[2]));
    return t + (m[3] ? Number(m[3]) : 0);
  }
  function pick(st, arr){ return arr[Math.floor(rnd(st) * arr.length)]; }
  function d20(st){
    if (st.devD20){ var v = st.devD20; if (!st.devD20Sticky) st.devD20 = 0; return v; }
    return die(st, 20);
  }

  /* ---------- 跨局（帳號層級）資料 ---------- */
  var memCodex = null;
  function codexRead(){
    if (typeof loadCodex === "function") return loadCodex();
    memCodex = memCodex || { endings:{}, npcs:{}, guardians:{}, regions:{}, runs:0, bestScore:0, bestGrade:"" };
    return memCodex;
  }
  function codexWrite(c){
    if (typeof saveCodex === "function"){
      if (typeof StorageAdapter !== "undefined" && typeof CODEX_KEY !== "undefined"){
        try { StorageAdapter.set(CODEX_KEY, JSON.stringify(c)); return; } catch (e){}
      }
      saveCodex(c); return;
    }
    memCodex = c;
  }
  function metaGet(st){
    var c = codexRead();
    return { clues:c.v2clue || {}, rope:c.v2rope || {}, ends:c.v2end || {}, regions:c.v2region || {}, truth:c.v2true || {} };
  }
  function metaPut(st, cat, id, val){
    if (st && st.dev) return false; /* 開發者局不寫正式紀錄 */
    var c = codexRead();
    c[cat] = c[cat] || {};
    if (c[cat][id] === val) return false;
    c[cat][id] = val;
    codexWrite(c);
    return true;
  }
  function knownClues(st){
    var m = metaGet(st), out = {};
    Object.keys(m.clues).forEach(function(k){ if (m.clues[k]) out[k] = true; });
    Object.keys(st.runClues || {}).forEach(function(k){ out[k] = true; });
    return out;
  }
  function clueCount(st){ return Object.keys(knownClues(st)).length; }
  function ropeLeft(st){
    if (st.dev) return 3 - (st.devRope || 0);
    var r = metaGet(st).rope;
    return Math.max(0, 3 - ["r1","r2","r3"].filter(function(k){ return r[k]; }).length);
  }
  function useRope(st){
    if (st.dev){ st.devRope = (st.devRope || 0) + 1; return; }
    var r = metaGet(st).rope;
    var k = ["r1","r2","r3"].filter(function(x){ return !r[x]; })[0];
    if (k) metaPut(st, "v2rope", k, true);
  }

  /* ---------- 日誌 ---------- */
  function log(st, text, kind){
    st.log.push({ act:st.act, text:text, kind:kind || "story" });
    if (st.log.length > 400) st.log.splice(0, st.log.length - 400);
    if (st.feed) st.feed.push({ text:text, kind:kind || "story" });
  }

  /* ---------- 角色 ---------- */
  function identity(id){ return D.IDENTITIES.filter(function(x){ return x.id === id; })[0] || D.IDENTITIES[0]; }
  function seal(id){ return D.SEALS.filter(function(x){ return x.id === id; })[0] || D.SEALS[0]; }
  function mod(score){ return Math.floor((score - 10) / 2); }
  /* ---------- 三人隊伍：隊友（AI 或手動） ---------- */
  function crewList(st){ return st.crew || (st.crew = []); }
  function crewById(st, cid){ return crewList(st).filter(function(m){ return m.cid === cid; })[0] || null; }
  function isLead(st, ch){ return !ch || ch === st; }
  function nameOf(st, ch){ return isLead(st, ch) ? "你" : ch.name; }
  function makeMember(st, o, i){
    var idn = identity(o.identity), g = o.gender === "f" ? "f" : "m";
    return { cid:"m" + (i + 1), name:(o.name && String(o.name).trim()) || idn.names[g], identity:idn.id, gender:g,
      stats:Object.assign({}, idn.stats), prof:idn.prof.slice(), learn:{}, ctrl:o.ctrl === "manual" ? "manual" : "ai",
      hp:20, maxHp:20, mind:20, maxMind:20, down:false, guard:false };
  }
  function addCrew(st, o){
    var list = crewList(st);
    if (list.length >= 2) return null;
    var used = list.map(function(m){ return m.cid; }), i = 0;
    while (used.indexOf("m" + (i + 1)) >= 0) i++;
    var m = makeMember(st, o || {}, i);
    list.push(m);
    log(st, m.name + "（" + identity(m.identity).name + "）加入了隊伍。" + (m.ctrl === "ai" ? "（AI 操作）" : "（玩家操作）"), "story");
    return m;
  }
  function setCtrl(st, cid, ctrl){ var m = crewById(st, cid); if (m) m.ctrl = ctrl === "manual" ? "manual" : "ai"; return m; }
  function setActor(st, v){ st.actor = (v === "auto" || crewById(st, v)) ? v : null; return st.actor; }
  /* 誰在擲骰：戰鬥中由輪到的人；戰鬥外看「由誰出手」 */
  function cur(st){ return st._as || st; }
  function lastOf(st){ return (st.lastActor && crewById(st, st.lastActor)) || st; }
  function ready(st){ return crewList(st).filter(function(m){ return !m.down; }); }
  function estBonus(st, ch, opt){
    var attr = opt.attr || D.SKILLS[opt.skill] || "感";
    return mod(ch.stats[attr] || 10) + (opt.skill && ch.prof.indexOf(opt.skill) >= 0 ? 2 : 0);
  }
  function pickActor(st, opt){
    if (st.combat || !st.actor) return st;
    if (st.actor === "auto"){
      var best = st, bv = estBonus(st, st, opt);
      ready(st).forEach(function(m){ var v = estBonus(st, m, opt); if (v > bv){ best = m; bv = v; } });
      return best;
    }
    var m = crewById(st, st.actor);
    return m && !m.down ? m : st;
  }
  function amod(st, attr){ return mod(cur(st).stats[attr] || 10); }
  function defense(st, ch){
    ch = ch || st;
    var d = 10 + mod(ch.stats["敏"] || 10);
    if (st.combat && (isLead(st, ch) ? st.combat.guard : ch.guard)) d += 2;
    if (st.combat && st.combat.rooted) d -= 2;
    return d;
  }

  function sealWeights(answers){
    var open = D.SEALS.filter(function(s){ return s.open; });
    var score = {};
    open.forEach(function(s){ score[s.id] = 0; });
    D.SOUL_QUESTIONS.forEach(function(q){
      var a = answers && answers[q.id];
      q.options.forEach(function(o){
        if (o.id !== a) return;
        Object.keys(o.score).forEach(function(k){ if (score[k] != null) score[k] += o.score[k]; });
      });
    });
    return open.map(function(s){ return { id:s.id, name:s.name, score:score[s.id], w:score[s.id] + 1 }; });
  }
  function drawSeal(st, answers){
    var ws = sealWeights(answers), tot = ws.reduce(function(a, b){ return a + b.w; }, 0);
    var r = rnd(st) * tot;
    for (var i = 0; i < ws.length; i++){ r -= ws[i].w; if (r < 0) return ws[i].id; }
    return ws[ws.length - 1].id;
  }

  function newRun(o){
    o = o || {};
    var seed = o.seed || ("FOG-" + Math.floor(Math.random() * 1e6));
    var idn = identity(o.identity);
    var st = {
      v:2, game:"v64", runId:"v2-" + Date.now().toString(36) + "-" + Math.floor(Math.random() * 1e6).toString(36),
      seed:seed, rs:seedOf(seed), dev:!!o.dev,
      act:1, phase:"create", identity:idn.id, gender:o.gender === "f" ? "f" : "m",
      name:(o.name && String(o.name).trim()) || idn.names[o.gender === "f" ? "f" : "m"],
      stats:Object.assign({}, idn.stats), prof:idn.prof.slice(), answers:o.answers || {},
      hp:20, maxHp:20, mind:20, maxMind:20, coins:3, inv:{ "回復藥":1 }, used:{},
      regions:[null, null, null], results:{}, clues:{}, spotsDone:{}, memItems:[], fadedItems:[],
      reactions:{ evade:0, bear:0, release:0, mend:0, indulge:0, rewrite:0 },
      echo:{ call:"", tag:null, ans:{} }, party:[], crew:[], actor:null, met:{}, travelerDone:{},
      fillers:{}, camps:{}, nights:0, forgot:false, rewrites:0, crownDone:false,
      runClues:{}, ferryVisits:0, rainDone:false, truth:null,
      flags:{}, learn:{}, log:[], feed:[], scene:null, combat:null, ending:null
    };
    st.seal = o.seal || drawSeal(st, st.answers);
    (o.crew || []).slice(0, 2).forEach(function(m, i){ st.crew.push(makeMember(st, m, i)); });
    var cr = o.crossing ? D.CROSSINGS.filter(function(c){ return c.id === o.crossing; })[0] : pick(st, D.CROSSINGS);
    st.crossing = cr.id;
    st.inv[cr.item] = 1;
    log(st, "你被拉進了霧裡（" + cr.name + "）。手上拿著〈" + cr.item + "〉。", "story");
    return st;
  }

  /* ---------- d20 判定 ---------- */
  /* opt: { skill, attr, dc, adv, dis, bonus:[{l,v}], label, tag, fatal } */
  function check(st, opt){
    var as0 = st._as, ch = as0 || pickActor(st, opt);
    st._as = isLead(st, ch) ? null : ch;
    try { return checkAs(st, opt, ch); } finally { st._as = as0; }
  }
  function checkAs(st, opt, ch){
    st.lastOpt = opt;
    st.lastActor = isLead(st, ch) ? null : ch.cid;
    var lead = isLead(st, ch);
    var attr = opt.attr || D.SKILLS[opt.skill] || "感";
    var mods = [{ l:D.ATTR_NAME[attr] + "修正", v:mod(ch.stats[attr] || 10) }];
    if (opt.skill && ch.prof.indexOf(opt.skill) >= 0) mods.push({ l:"熟練（" + opt.skill + "）", v:2 });
    var perk = identity(ch.identity).perk.id;
    if (perk === "gravitas" && (opt.skill === "說服" || opt.skill === "安撫" || opt.tag === "talk")) mods.push({ l:"說話有分量", v:2 });
    if (perk === "read_room" && (opt.skill === "洞察" || opt.tag === "see")) mods.push({ l:"察言觀色", v:2 });
    if (perk === "dismantle" && opt.trap) mods.push({ l:"拆解", v:2 });
    if (perk === "pathfinder" && opt.tag === "path") mods.push({ l:"認路", v:2 });
    var key = opt.skill || opt.tag || attr;
    var learn = ch.learn || (ch.learn = {});
    if (perk === "fast_learner" && learn[key]){ mods.push({ l:"學得快", v:2 }); }
    if (lead && st.seal === "unfinished" && opt.tag === "talk") mods.push({ l:"心印·沒說完的話", v:2 });
    if (lead && st.seal === "leftfirst" && opt.tag === "see") mods.push({ l:"心印·先走的人", v:2 });
    if (lead && st.seal === "lookback" && opt.help) mods.push({ l:"心印·回頭的人", v:2 });
    (opt.bonus || []).forEach(function(b){ mods.push(b); });
    var adv = !!opt.adv, dis = !!opt.dis, notes = [];
    if (st.flags.nextAdv && !opt.noItemAdv){ adv = true; notes.push(st.flags.nextAdv); st.flags.nextAdv = null; }
    if (dis && st.inv["綁豎琴的緞帶"] && !st.used["綁豎琴的緞帶"] && opt.allowRibbon !== false){
      dis = false; st.used["綁豎琴的緞帶"] = true; notes.push("緞帶抵銷了劣勢");
    }
    var a = d20(st), b = (adv || dis) ? d20(st) : null, n = a;
    if (adv && dis){ b = null; n = a; }
    else if (adv) n = Math.max(a, b);
    else if (dis) n = Math.min(a, b);
    var total = n + mods.reduce(function(s, m){ return s + m.v; }, 0);
    var ok = n === 20 ? true : (n === 1 ? false : total >= opt.dc);
    if (perk === "fast_learner"){ if (ok) delete learn[key]; else learn[key] = true; }
    var r = { who:lead ? null : ch.cid, label:(lead ? "" : "【" + ch.name + "】") + (opt.label || ((opt.skill || D.ATTR_NAME[attr]) + "判定")), dc:opt.dc, rolls:b == null ? [a] : [a, b],
      adv:adv && !dis, dis:dis && !adv, nat:n, mods:mods, total:total, ok:ok, notes:notes, fatal:!!opt.fatal && n === 1 };
    log(st, describe(r), "dice");
    return r;
  }
  function sign(v){ return (v >= 0 ? "+" : "") + v; }
  function describe(r){
    var dice = r.rolls.length > 1 ? ("d20（" + (r.adv ? "優勢" : "劣勢") + " " + r.rolls.join("、") + "→" + r.nat + "）") : ("d20 " + r.nat);
    return r.label + " · 難度 " + r.dc + "：" + dice + " " + r.mods.map(function(m){ return m.l + " " + sign(m.v); }).join(" ") +
      " ＝ " + r.total + (r.ok ? " 成功" : " 失敗") + (r.nat === 20 ? "（大成功）" : r.nat === 1 ? "（大失敗）" : "");
  }

  /* ---------- 生命值 ---------- */
  function hurt(st, pool, n, why, target){
    if (n <= 0) return 0;
    var tg = target || st._as || st;
    if (!isLead(st, tg)) return hurtMember(st, tg, pool, n, why);
    if (pool === "mind"){
      if (st.inv["摺紙護符"] > 0){ st.inv["摺紙護符"] -= 1; if (!st.inv["摺紙護符"]) delete st.inv["摺紙護符"]; log(st, "摺紙護符替你擋下了這次心神傷害。", "item"); return 0; }
      if (st.inv["修士的念珠"] && !st.used["修士的念珠"]){ st.used["修士的念珠"] = true; n = Math.ceil(n / 2); log(st, "修士的念珠讓心神傷害減半。", "item"); }
      st.mind = Math.max(0, st.mind - n);
    } else st.hp = Math.max(0, st.hp - n);
    log(st, (why ? why + "：" : "") + (pool === "mind" ? "心神" : "體力") + " −" + n + "（" + (pool === "mind" ? st.mind + "/" + st.maxMind : st.hp + "/" + st.maxHp) + "）", "hurt");
    return n;
  }
  function hurtMember(st, m, pool, n, why){
    if (pool === "mind") m.mind = Math.max(0, m.mind - n); else m.hp = Math.max(0, m.hp - n);
    log(st, m.name + "：" + (why ? why + "，" : "") + (pool === "mind" ? "心神" : "體力") + " −" + n + "（" + (pool === "mind" ? m.mind + "/" + m.maxMind : m.hp + "/" + m.maxHp) + "）", "hurt");
    if ((m.hp <= 0 || m.mind <= 0) && !m.down){
      m.down = true;
      if (st.combat) log(st, m.name + "倒下了，這場戰鬥無法再行動。", "fight");
      else { m.hp = Math.max(1, m.hp); m.mind = Math.max(1, m.mind); m.down = false; log(st, m.name + "跌坐在地上，緩了一下才站起來。", "story"); }
    }
    return n;
  }
  function heal(st, pool, n, target){
    var tg = target || st._as || st;
    if (pool === "mind") tg.mind = Math.min(tg.maxMind, tg.mind + n);
    else tg.hp = Math.min(tg.maxHp, tg.hp + n);
  }
  function healCrew(st, full, h, m){
    crewList(st).forEach(function(x){
      if (full){ x.hp = x.maxHp; x.mind = x.maxMind; }
      else { x.hp = Math.min(x.maxHp, x.hp + h); x.mind = Math.min(x.maxMind, x.mind + m); }
      x.down = false;
    });
  }
  function addReaction(st, k, n){ if (st.reactions[k] != null) st.reactions[k] += (n || 1); }
  function dominant(st){
    var best = null, v = 0;
    Object.keys(st.reactions).forEach(function(k){ if (st.reactions[k] > v){ v = st.reactions[k]; best = k; } });
    return best;
  }
  function seg(st){ return st.act <= 5 ? 0 : (st.act <= 10 ? 1 : 2); }
  function addCoins(st, n, why){ st.coins += n; log(st, (why || "得到") + " " + n + " 文（共 " + st.coins + " 文）", "coin"); }
  function addItem(st, name, n){ st.inv[name] = (st.inv[name] || 0) + (n || 1); }
  function useItem(st, name){
    var it = D.ITEMS[name];
    if (!it || !st.inv[name]) return null;
    if (it.reward && st.used[name]) return null;
    var msg = "";
    var who = cur(st), pre = isLead(st, who) ? "" : who.name;
    if (it.use === "hp"){ var h = roll(st, it.dice); heal(st, "hp", h, who); msg = pre + "體力回復 " + h; }
    else if (it.use === "mind"){ var m = roll(st, it.dice); heal(st, "mind", m, who); msg = pre + "心神回復 " + m; }
    else if (it.use === "adv"){ st.flags.nextAdv = name; msg = "下一次判定有優勢"; }
    else return null;
    st.inv[name] -= 1;
    if (st.inv[name] <= 0) delete st.inv[name];
    log(st, "使用〈" + name + "〉：" + msg, "item");
    return msg;
  }

  /* 心神歸零：第一段用渡繩 */
  function checkVitals(st){
    if (st.ending) return st.ending;
    if (st.mind <= 0){
      if (st.combat && st.combat.kind === "own") return null; /* 最後一戰另行處理 */
      if (seg(st) === 0 && ropeLeft(st) > 0){
        useRope(st);
        st.mind = Math.ceil(st.maxMind * 0.3);
        addReaction(st, "indulge");
        st.flags.ropeUsed = true;
        log(st, "霧裡垂下一條繩子，把你拉回岸邊。（渡繩剩 " + ropeLeft(st) + " 次；心神回到 " + st.mind + "，沉溺 +1）", "rope");
        if (st.combat) st.combat.noReward = true;
        return null;
      }
      return finish(st, "lostmind");
    }
    if (st.hp <= 0){
      if (st.combat && st.combat.kind === "region") return null;
      if (st.combat && st.combat.kind === "own") return null;
      if (seg(st) === 0){
        st.hp = 1;
        log(st, "你倒在霧裡，醒來時已經是另一個地方。第一段，霧還不肯帶走你。", "story");
        return null;
      }
      return finish(st, "losthp");
    }
    return null;
  }

  /* ---------- 幕的推進 ---------- */
  function actDef(st){ return D.ACTS[st.act]; }
  function regionOf(st){ return D.REGIONS[st.regions[seg(st)]]; }

  function enterAct(st){
    var a = actDef(st);
    st.scene = null;
    st.feed = [];
    if (!a) return;
    if (a.kind === "filler") return enterFiller(st);
    if (a.kind === "regionA"){
      if (!st.regions[a.seg]){ st.scene = { type:"fork", seg:a.seg }; return; }
      st.scene = { type:"explore", region:st.regions[a.seg], free:0 };
      return;
    }
    if (a.kind === "regionB"){
      var rid = st.regions[a.seg];
      if (st.results[rid] === "skip") return enterFiller(st, true);
      st.scene = { type:"regionFight", region:rid, pre:D.REGIONS[rid].climb ? "climb" : null };
      return;
    }
    if (a.kind === "echo") return enterEcho(st, a.stage);
    if (a.kind === "end") return finish(st, finalEnding(st));
  }
  function nextAct(st){
    if (st.ending) return;
    st.combat = null;
    st.act += 1;
    log(st, "— 第 " + st.act + " 幕 —", "act");
    enterAct(st);
  }

  /* 岔路選地區 */
  function chooseRegion(st, rid){
    var s = seg(st);
    if (D.SEGMENTS[s].pair.indexOf(rid) < 0) return false;
    st.regions[s] = rid;
    st.clues[rid] = st.clues[rid] || [];
    log(st, "你走向〈" + D.REGIONS[rid].name + "｜" + D.REGIONS[rid].sub + "〉。", "story");
    st.scene = { type:"explore", region:rid, free:0 };
    return true;
  }

  /* ---------- 地區探索 ---------- */
  function spot(rid, sid){ return D.REGIONS[rid].spots.filter(function(x){ return x.id === sid; })[0]; }
  function addClue(st, rid, c){
    st.clues[rid] = st.clues[rid] || [];
    if (st.clues[rid].indexOf(c) < 0){ st.clues[rid].push(c); log(st, "線索：" + c, "clue"); }
  }
  function explore(st, sid){
    var rid = st.scene.region, sp = spot(rid, sid), key = rid + ":" + sid;
    if (!sp || (st.spotsDone[key] && !sp.inn)) return null;
    if (sp.fight){
      st.spotsDone[key] = true;
      startCombat(st, sp.fight, { kind:"minor", region:rid, after:{ spot:sid } });
      return { fight:true };
    }
    if (sp.inn) return innNight(st);
    if (sp.memory){
      st.spotsDone[key] = true;
      var pool = ["舊便當盒", "運動會的接力棒", "褪色的毛線帽"];
      st.memItems = [pool[0], pool[1]];
      log(st, sp.ok + "（撿到〈舊便當盒〉〈運動會的接力棒〉，最多兩件）", "story");
      return { text:sp.ok, items:st.memItems.slice() };
    }
    var r = check(st, { skill:sp.skill, dc:sp.dc, help:!!sp.help, tag:sp.help ? "help" : null, label:sp.skill + "判定" });
    if (!r.ok && canRewrite(st)){ st.scene.pending = { spot:sid, check:r }; return { check:r, rewrite:true }; }
    return exploreResolve(st, sid, r);
  }
  function exploreRewrite(st, accept){
    var p = st.scene && st.scene.pending;
    if (!p) return null;
    st.scene.pending = null;
    var sp = spot(st.scene.region, p.spot), r = p.check;
    if (!accept){
      r = rewriteRoll(st, { skill:sp.skill, dc:sp.dc, help:!!sp.help, label:sp.skill + "判定（改寫）" }) || r;
    }
    return exploreResolve(st, p.spot, r);
  }
  function exploreResolve(st, sid, r){
    var rid = st.scene.region, sp = spot(rid, sid), key = rid + ":" + sid;
    st.spotsDone[key] = true;
    var out = { check:r, text:r.ok ? sp.ok : (sp.fail || "沒有發現。") };
    if (r.ok){ (sp.clues || []).forEach(function(c){ addClue(st, rid, c); }); }
    else { (sp.failClues || []).forEach(function(c){ addClue(st, rid, c); }); }
    if (sp.coins && r.ok){ addCoins(st, sp.coins[0] + Math.floor(rnd(st) * (sp.coins[1] - sp.coins[0] + 1)), "委託酬勞"); addReaction(st, "mend"); }
    log(st, out.text, "story");
    return out;
  }

  /* 金冠慶典：失敗時可以「改寫」重擲；第三次，城遞出金冠 */
  function canRewrite(st){ return !!(st.regions[1] === "crown" && seg(st) === 1 && !st.crownDone && st.act >= 7 && st.act <= 8 && st.results.crown !== "skip"); }
  function crownAnswer(st, accept){
    st.flags.crownOffer = false;
    if (accept) return finish(st, "crowned");
    st.crownDone = true;
    log(st, "你把金冠推了回去。從此，這座城不再讓你改寫。", "story");
    return null;
  }
  function rewriteRoll(st, opt){
    if (!canRewrite(st)) return null;
    st.rewrites += 1;
    addReaction(st, "rewrite");
    if (st.combat) st.combat.rewrites = (st.combat.rewrites || 0) + 1;
    log(st, "你讓這一刻「改寫」了。（改寫 " + st.rewrites + " 次）", "story");
    var r = check(st, opt);
    if (st.rewrites >= 3){
      if (tinoPull(st)){ st.rewrites = 0; log(st, "城捧著金冠走過來。提諾拉著你：「我們走了啦。」金冠又被收了回去。", "story"); }
      else st.flags.crownOffer = true;
    }
    return r;
  }

  /* 提諾：誘惑最深時拉著玩家說「我們走了啦」，誘惑計數歸零一次 */
  function tinoPull(st){
    if (!st.party.some(function(p){ return p.id === "tino"; }) || st.used.tinoPull) return false;
    st.used.tinoPull = true;
    return true;
  }
  /* 眠燈之城：過眠燈 */
  function innNight(st){
    st.nights += 1;
    var t;
    if (st.nights === 1){
      st.hp = st.maxHp; st.mind = st.maxMind; healCrew(st, true);
      t = "燈暗下來，你在旅店睡了一個眠燈。醒來時體力、心神全滿。";
    } else if (st.nights === 2){
      addReaction(st, "indulge");
      if (st.party.some(function(p){ return p.id === "glen"; })){
        t = "第二個眠燈。你記得的那個人的樣子開始模糊——葛藍把它畫了回來。";
      } else {
        st.forgot = true;
        t = "第二個眠燈。你想起那個人時，名字變成了一片霧。（稱呼暫時改成「那個人」，第 10 幕長休時會回來）";
      }
    } else {
      addReaction(st, "indulge");
      if (tinoPull(st)){ st.nights = 1; t = "第三個眠燈。旅店老闆替你留了一把鑰匙——提諾拉著你的衣角：「我們走了啦。」你把鑰匙放回櫃台。"; }
      else { t = "第三個眠燈。旅店老闆替你留了一把鑰匙：「要不要就住下來？」"; st.flags.settleOffer = true; }
    }
    log(st, t, "story");
    return { text:t, inn:true };
  }

  /* 自由行動：關鍵詞對應技能 */
  var FREE_MAP = [
    [/看|找|觀察|聽|聞/, "察覺"], [/查|翻|讀|研究/, "調查"], [/問|說|勸|請/, "說服"], [/安慰|陪|抱/, "安撫"],
    [/騙|假裝|謊/, "欺瞞"], [/爬|推|撞|搬|跑/, "運動"], [/躲|溜|偷偷/, "隱匿"], [/拆|修|撬|解開/, "拆解"],
    [/包紮|急救|照顧/, "急救"], [/猜|看穿|心思|表情/, "洞察"]
  ];
  function freeAction(st, text){
    if (!st.scene || st.scene.type !== "explore") return null;
    if (st.scene.free >= 2) return { text:"霧裡的時間不多了，先做決定吧。", none:true };
    st.scene.free += 1;
    var skill = "察覺";
    for (var i = 0; i < FREE_MAP.length; i++) if (FREE_MAP[i][0].test(text)) { skill = FREE_MAP[i][1]; break; }
    var rid = st.scene.region, R = D.REGIONS[rid];
    log(st, "你嘗試：「" + String(text).slice(0, 40) + "」", "story");
    var r = check(st, { skill:skill, dc:12, label:skill + "判定（自由行動）" });
    var res = { check:r };
    if (r.ok){
      var hidden = [];
      R.spots.forEach(function(sp){ if (!st.spotsDone[rid + ":" + sp.id]) (sp.clues || []).forEach(function(c){ if ((st.clues[rid] || []).indexOf(c) < 0) hidden.push(c); }); });
      if (hidden.length){ var c = pick(st, hidden); addClue(st, rid, c); res.text = "你注意到一件事：" + c + "。"; }
      else res.text = "你把這裡看得很仔細，沒有漏掉什麼。";
    } else res.text = "霧太濃了，你沒有看出什麼。";
    log(st, res.text, "story");
    return res;
  }

  function leaveRegion(st, help){
    var rid = st.scene.region, R = D.REGIONS[rid];
    if (!help){
      st.results[rid] = "skip";
      log(st, "你選擇「" + R.leave.skip + "」。主人繼續留在迴響裡。", "story");
    } else {
      st.results[rid] = "help";
      log(st, "你選擇「" + R.leave.help + "」。", "story");
    }
    nextAct(st);
  }

  /* 墨塔學庭：爬塔 */
  function climbTower(st){
    var n = 1 + st.reactions.evade, out = [];
    for (var i = 0; i < n; i++){
      var r = check(st, { skill:"運動", dc:11, label:"樓梯判定（運動）" + (i + 1) + "/" + n });
      if (!r.ok) hurt(st, "hp", roll(st, "1d4"), "腳下一滑", lastOf(st));
      out.push(r);
      if (checkVitals(st)) return out;
    }
    if (st.hp <= 0) st.hp = 1;
    st.scene.pre = null;
    log(st, "你爬到了塔頂。", "story");
    return out;
  }

  function startRegionFight(st){
    var R = regionOf(st);
    startCombat(st, R.fight, { kind:"region", region:R.id });
  }

  /* ---------- 填充事件 ---------- */
  function fillerPool(st){
    var s = seg(st), pool = ["camp","merchant","trap","encounter","pickup","errand"];
    var fillerActs = s === 1 ? [6, 9] : (s === 2 ? [11, 14] : [2]);
    var hadCamp = fillerActs.some(function(a){ return st.fillers[a] === "camp"; });
    var last = fillerActs[fillerActs.length - 1] === st.act;
    if (s > 0 && last && !hadCamp) return ["camp"]; /* 保底：第二、三段各至少一次營火 */
    return pool;
  }
  function enterFiller(st, exit){
    var choice = null, a = st.act;
    /* 待抉擇的同伴 */
    var pend = st.party.filter(function(p){ return p.stage === 2 && !st.travelerDone[p.id]; })[0];
    if (!choice && seg(st) === 2 && !st.rainDone && clueCount(st) >= 4 && !exit) choice = "rain";
    if (!choice && pend) choice = "tchoice:" + pend.id;
    if (!choice){
      var need = st.party.some(function(p){ return p.id === "shir"; }) ? 18 : 20;
      var fr = d20(st);
      if (fr >= need){ choice = "ferry"; log(st, "填充空位擲 d20：" + fr + "（≥ " + need + " 遇到渡口）", "dice"); }
    }
    if (!choice){
      var unmet = Object.keys(D.TRAVELERS).filter(function(k){ return !st.met[k]; });
      var tr = d20(st);
      if (unmet.length && tr >= 15){ choice = "traveler:" + pick(st, unmet); log(st, "填充空位擲 d20：" + tr + "（≥ 15 遇到旅人）", "dice"); }
    }
    if (!choice) choice = pick(st, fillerPool(st));
    st.fillers[a] = choice.split(":")[0];
    var sc = { type:"filler", id:choice, exit:!!exit, done:false };
    if (choice === "encounter"){ var F = D.FILLERS.encounter; sc.foes = pick(st, F.foes); }
    st.scene = sc;
    if (choice === "ferry" || choice === "rain") enterFerry(st, choice === "rain");
  }

  function fillerCheck(st, idx){
    var F = D.FILLERS[st.scene.id], o = F.opts[idx];
    if (!o || st.scene.done) return null;
    var fatal = (o.trap || st.scene.id === "trap") && seg(st) === 1;
    var r = check(st, { skill:o.skill, dc:o.dc, trap:!!o.trap, help:!!o.help, fatal:fatal, label:o.skill + "判定" + (fatal ? "（致命）" : "") });
    st.scene.lastCheck = r;
    if (r.fatal && !isLead(st, lastOf(st))){
      r.fatal = false;
      var who = lastOf(st);
      log(st, who.name + "一腳踩空，你們一起把他拉了回來。", "story");
      hurt(st, "hp", roll(st, "2d4"), "摔傷", who);
    }
    if (r.fatal){ st.scene.fatalPending = { idx:idx }; return { check:r, fatal:true }; }
    return resolveFiller(st, r);
  }
  function fatalReroll(st, how){
    var p = st.scene && st.scene.fatalPending;
    if (!p) return null;
    st.scene.fatalPending = null;
    if (how === "charm"){ st.inv["保命符"] -= 1; if (!st.inv["保命符"]) delete st.inv["保命符"]; log(st, "你捏碎了保命符。", "item"); }
    else if (how === "bato"){ st.used.batoSave = true; log(st, "巴托一把拉住你：「這裡不能踩。」", "story"); return resolveFiller(st, { ok:true, nat:10 }); }
    else { finish(st, "accident"); return { ended:true }; }
    var F = D.FILLERS[st.scene.id], o = F.opts[p.idx];
    var r = check(st, { skill:o.skill, dc:o.dc, trap:!!o.trap, label:o.skill + "判定（重擲）" });
    if (r.fatal){ finish(st, "accident"); return { ended:true, check:r }; }
    return resolveFiller(st, r);
  }
  function resolveFiller(st, r){
    var F = D.FILLERS[st.scene.id];
    st.scene.done = true;
    if (r.ok){
      if (F.okCoins) addCoins(st, F.okCoins[0] + Math.floor(rnd(st) * (F.okCoins[1] - F.okCoins[0] + 1)));
      if (st.scene.id === "errand") addReaction(st, "mend");
      log(st, F.ok, "story");
      return { check:r, text:F.ok };
    }
    if (F.failHp) hurt(st, "hp", roll(st, F.failHp), "受傷", lastOf(st));
    log(st, F.fail, "story");
    checkVitals(st);
    return { check:r, text:F.fail };
  }
  function shortRest(st){
    if (st.scene.done) return null;
    st.scene.done = true;
    var h = roll(st, "1d6"), m = roll(st, "1d6");
    if (st.party.some(function(p){ return p.id === "tino"; })) m += 2;
    heal(st, "hp", h, st); heal(st, "mind", m, st); healCrew(st, false, h, m);
    log(st, "短休" + (crewList(st).length ? "（全隊）" : "") + "：體力 +" + h + "、心神 +" + m + "。", "rest");
    return { hp:h, mind:m };
  }
  function pickup(st){
    if (st.scene.done) return null;
    st.scene.done = true;
    var c = 1 + Math.floor(rnd(st) * 5);
    addCoins(st, c, "撿到");
    return c;
  }
  function buy(st, name){
    var it = D.ITEMS[name];
    if (!it || !it.price) return { ok:false, why:"買不到" };
    var free = st.inv["老人的硬幣"] && !st.used["老人的硬幣"] && it.price <= 8;
    if (!free && st.coins < it.price) return { ok:false, why:"文不夠" };
    if (free){ st.used["老人的硬幣"] = true; log(st, "你遞出老人的硬幣，商人點點頭，什麼也沒收。", "item"); }
    else st.coins -= it.price;
    addItem(st, name);
    log(st, "買了〈" + name + "〉" + (free ? "（免費）" : "（−" + it.price + " 文）"), "coin");
    return { ok:true };
  }

  /* ---------- 旅人 ---------- */
  function meetTraveler(st, id, join){
    st.met[id] = true;
    st.scene.done = true;
    if (!join){ log(st, "你和" + D.TRAVELERS[id].name + "道別，各走各的路。", "story"); return { joined:false }; }
    var r = d20(st);
    log(st, "同行判定 d20：" + r + "（≥ 10 願意同行）", "dice");
    if (r >= 10 && st.party.length < 2){
      st.party.push({ id:id, stage:1, used:{} });
      log(st, D.TRAVELERS[id].name + "決定和你同行。", "story");
      return { joined:true, roll:r };
    }
    log(st, D.TRAVELERS[id].name + "搖搖頭：「我還想在這裡待一下。」", "story");
    return { joined:false, roll:r };
  }
  function advanceTravelers(st){
    var lines = [];
    st.party.forEach(function(p){
      if (p.stage === 1){ p.stage = 2; lines.push(D.TRAVELERS[p.id].name + "：" + D.TRAVELERS[p.id].confide); }
    });
    lines.forEach(function(l){ log(st, l, "story"); });
    return lines;
  }
  function travelerChoice(st, id, idx){
    var T = D.TRAVELERS[id], o = T.choice.opts[idx];
    if (!o) return null;
    st.travelerDone[id] = o.res;
    st.party = st.party.filter(function(p){ return p.id !== id; });
    var t;
    if (o.res === "wake"){ addReaction(st, "mend"); addCoins(st, 5, "讓同行旅人醒來"); t = T.name + "的身影在霧裡慢慢變淡。你知道，他醒了。"; }
    else if (o.res === "stay") t = T.name + "點點頭，留了下來，成為這裡的居民。";
    else t = T.name + "沒有再說話，走進了更濃的霧裡。";
    log(st, t, "story");
    if (st.scene && st.scene.type === "filler") st.scene.done = true;
    return { res:o.res, text:t };
  }

  /* ---------- 渡口與真結局 ---------- */
  function enterFerry(st, rain){
    st.ferryVisits += 1;
    st.scene = { type:"ferry", rain:!!rain, seen:0, done:false, stall:false, ledger:false, letter:false, step:0, fails:0, talk:null };
    st.hp = st.maxHp; st.mind = st.maxMind; healCrew(st, true);
    log(st, rain ? "遠處傳來雨聲。你循著雨聲走，霧裡出現一個下著雨的渡口。" : "你走進一個下著雨的渡口。雨棚下有一個代筆攤。", "story");
    log(st, "雨棚下，一個十六、七歲的女孩蘸好墨，抬頭問你：「寫信嗎？一封三文。」攤子邊有個男人在裁紙，女孩叫他江萊。渡口的對岸只有霧。", "story");
    var crowd = [];
    if (!st.met.tino) crowd.push("抱著枕頭的小孩");
    if (!st.met.bato) crowd.push("捏著一串鑰匙的老先生");
    if (crowd.length) log(st, "攤前還有幾個慌張的旅人：" + crowd.join("、") + "。", "story");
    log(st, "長休：體力、心神全滿。", "rest");
    revealFerry(st);
    if (st.party.some(function(p){ return p.id === "shir"; })) revealFerry(st, "希兒小聲說：");
  }
  function revealFerry(st, prefix){
    if (st.scene.seen >= 2) return null;
    var known = knownClues(st), cand = [1,2,3,4,5].filter(function(i){ return !known[i]; });
    if (!cand.length) return null;
    var i = pick(st, cand);
    st.scene.seen += 1;
    gainFerryClue(st, i, prefix);
    return i;
  }
  function gainFerryClue(st, i, prefix){
    st.runClues[i] = true;
    metaPut(st, "v2clue", String(i), true);
    log(st, (prefix || "") + D.FERRY_DETAIL[i] + "（旅人手記：" + D.FERRY_CLUES[i] + "）", "clue");
  }
  function ferryLetter(st){
    var sc = st.scene;
    if (sc.letter) return { ok:false, why:"已經託她寫過了" };
    var free = sc.stall;
    if (!free && st.coins < 3) return { ok:false, why:"文不夠" };
    if (!free) st.coins -= 3;
    sc.letter = true;
    st.flags.letterAdv = true;
    log(st, "小滿抬頭問：「寫給誰？」" + (st.echo.call ? "你說了{稱呼}。" : "你說想不起來，她就先空著。") + "她寫得很慢。" + (free ? "（顧攤抵了信錢）" : "（−3 文）"), "story");
    if (!knownClues(st)[7]) gainFerryClue(st, 7);
    return { ok:true };
  }
  function ferryStall(st){
    var sc = st.scene;
    if (sc.stall) return null;
    sc.stall = true;
    log(st, "你幫小滿顧了一會兒攤子。她說這可以抵一封信的錢。", "story");
    if (!knownClues(st)[6] && sc.seen < 2){ sc.seen += 1; gainFerryClue(st, 6); }
    if (sc.rain){
      sc.ledger = true;
      st.inv["灰色舊帳本"] = 1;
      log(st, "小滿請你去攤子底下的木箱拿紙。紙堆上放著一本灰色舊帳本。江萊很自然地說：「舊帳本，現在用不到了。」帳本前幾頁字跡年輕、工整：「□□，欠：回來一次」。後面一頁又一頁都寫著「今天沒回來。」同一個人的筆跡越寫越老。最後一頁泡過水，一個字都看不出來。", "clue");
    }
    return { ledger:sc.ledger };
  }
  function buyWard(st){
    if (st.coins < 10) return { ok:false, why:"文不夠" };
    st.coins -= 10; addItem(st, "摺紙護符");
    log(st, "江萊把一隻摺紙鶴放在你掌心。「拿著，霧裡冷。」（−10 文）", "item");
    return { ok:true };
  }
  function trueStepEvidence(st, i){
    var k = knownClues(st), s = D.TRUE_STEPS[i];
    if (i === 0) return !!(k[1] || k[2] || k[4]);
    if (i === 1) return !!(st.scene.ledger && (k[7] || k[3]));
    if (i === 2) return Object.keys(st.results).filter(function(r){ return st.results[r] !== "skip"; }).length > 0;
    if (i === 3) return !!st.echo.call;
    return !!s;
  }
  function trueStep(st, cite){
    var sc = st.scene, i = sc.step;
    if (!sc.ledger || i >= 4 || sc.talk === "over") return null;
    var ev = cite && trueStepEvidence(st, i);
    var r = check(st, { attr:"魅", dc:13, tag:"talk", adv:ev, label:"開導第 " + (i + 1) + " 步（說）" });
    if (r.ok){
      sc.step += 1;
      log(st, "江萊沉默了一下：「……" + D.TRUE_STEPS[i].claim + "。」", "story");
      if (sc.step >= 4){ sc.talk = "choice"; log(st, "江萊聽懂了。他問你：「那你說，我該醒嗎？」", "story"); }
    } else {
      sc.fails += 1;
      if (sc.fails > 2){
        sc.talk = "over";
        log(st, "他笑著說：「你累了，喝杯茶吧。」對話結束了。線索都留在手記裡，下一局可以再來。", "story");
      }
    }
    return r;
  }
  function trueChoice(st, wake){
    var sc = st.scene;
    if (sc.talk !== "choice") return null;
    sc.talk = "done"; st.rainDone = true;
    st.truth = wake ? "wake" : "stay";
    metaPut(st, "v2true", st.truth, true);
    if (wake) log(st, "江萊閉上眼睛。雨停了，渡口第一次出太陽。他翻開帳本，那一頁邊上的水漬在陽光下慢慢乾了：「江萊，欠：回來一次」那一行被輕輕劃掉，旁邊一行小字，是她晚年發抖的筆跡：「晚了些。」霧開始變淡。你自己的迴響還在，第 15 幕照常進行。", "story");
    else log(st, "他向你道謝，雨繼續下。", "story");
    return st.truth;
  }
  function leaveFerry(st){ if (st.scene && st.scene.rain) st.rainDone = true; nextAct(st); }

  /* ---------- 自己的迴響 ---------- */
  function callName(st){ return st.forgot ? "那個人" : (st.echo.call || "那個人"); }
  function enterEcho(st, stage){
    if (stage < 3){ st.hp = st.maxHp; st.mind = st.maxMind; healCrew(st, true); log(st, "長休：體力、心神全滿。", "rest"); }
    if (stage === 2 && st.forgot){ st.forgot = false; log(st, "霧特別濃的這一夜，那個人的名字又回來了。", "story"); }
    st.scene = { type:"echo", stage:stage, done:false };
  }
  function echoStage1(st, name, idx){
    var E = D.ECHO[st.seal] || D.ECHO.unfinished, o = E.s1.opts[idx];
    st.echo.call = String(name || "").trim().slice(0, 12) || "";
    if (/^(想不起來|不知道|忘了)$/.test(st.echo.call)) st.echo.call = "";
    st.echo.tag = o.tag;
    addReaction(st, o.tag);
    st.scene.done = true;
    log(st, "你叫他「" + callName(st) + "」。你選擇：" + o.t + "。" + o.res, "story");
    advanceTravelers(st);
    return o;
  }
  function echoStage2(st, ans){
    var E = D.ECHO[st.seal] || D.ECHO.unfinished;
    E.s2.q.forEach(function(q){ st.echo.ans[q.id] = ans[q.id] || "想不起來"; });
    st.scene.done = true;
    log(st, "你認清了：他只能照你的認知說話。" + E.s2.q.map(function(q){ return q.t + "「" + st.echo.ans[q.id] + "」"; }).join("；"), "story");
    advanceTravelers(st);
  }
  function startFinal(st){
    var E = D.ECHO[st.seal] || D.ECHO.unfinished;
    startCombat(st, [E.s3.foe], { kind:"own" });
  }

  /* ---------- 回合制戰鬥 ---------- */
  function startCombat(st, ids, o){
    var inFight = o.kind === "own" ? [] : ready(st);
    var scale = 1 + 0.4 * inFight.length;
    var foes = ids.map(function(id, i){
      var F = D.FOES[id], hp = Math.round(F.hp * scale);
      return { uid:id + "#" + i, id:id, name:F.name, hp:hp, max:hp, def:F.def, boss:!!F.boss, seen:false, calm:false,
        defUp:0, hidden:false, hidLast:false, downRound:0, rewinds:0, roundHp:F.hp, cracks:0, distracted:false };
    });
    var c = { kind:o.kind, region:o.region || null, after:o.after || null, foes:foes, round:1, guard:false, rooted:false,
      used:{ hit:0, see:0, talk:0 }, talkTries:0, talkAfterSeen:0, fled:0, hits:0, betray:false, calmedBy:false,
      rerollTalk:false, rerollFail:false, rang:false, rewrites:0, hairpinTalk:0, perched:false, stayed:0,
      startHp:st.hp, noReward:false, over:null, lookRound:o.kind === "own" ? 2 + Math.floor(rnd(st) * 3) : 0, last:null, allyUsed:{},
      crewIds:inFight.map(function(m){ return m.cid; }), turn:null, ev:[] };
    inFight.forEach(function(m){ m.guard = false; });
    st.combat = c;
    st.scene = { type:"combat", back:st.scene };
    /* 先攻：d20＋敏捷修正；遲到的人一定先手 */
    var pi = d20(st) + amod(st, "敏"), fi = d20(st) + 1;
    c.playerFirst = st.seal === "late" || pi >= fi;
    log(st, "擲先攻：你 " + pi + " 對 " + fi + (st.seal === "late" ? "（遲到的人：一定先手）" : "") + " → " + (c.playerFirst ? "你先行動" : "憶獸先行動"), "dice");
    if (inFight.length) log(st, "隊伍：你、" + inFight.map(function(m){ return m.name + (m.ctrl === "ai" ? "（AI）" : "（手動）"); }).join("、") + "。輪序：你 → 隊友 → 憶獸。", "fight");
    else if (o.kind === "own" && crewList(st).length) log(st, "這是你自己的迴響。隊友留在霧外等你。", "fight");
    log(st, "戰鬥開始：" + foes.map(function(f){ return f.name + "（執念 " + f.hp + "，防禦 " + f.def + "）"; }).join("、"), "fight");
    if (st.seal === "leftfirst"){
      var boss = foes.filter(function(f){ return D.FOES[f.id].clue; })[0] || foes[0];
      log(st, "先走的人：你先看到一條線索——" + (D.FOES[boss.id].clue || D.FOES[boss.id].seenTxt), "clue");
    }
    if (st.flags.seeAdvNext){ c.seeAdv = true; st.flags.seeAdvNext = false; }
    if (!c.playerFirst) foesTurn(st);
    return c;
  }
  function alive(c){ return c.foes.filter(function(f){ return f.hp > 0; }); }
  function targetable(c){ return alive(c).filter(function(f){ return !f.hidden; }); }
  function foeById(c, uid){ return c.foes.filter(function(f){ return f.uid === uid; })[0]; }
  function bossOf(c){ return c.foes.filter(function(f){ return f.boss; })[0] || null; }
  function lookingBack(st){ var c = st.combat; return c && c.kind === "own" && st.seal === "leftfirst" && c.round === c.lookRound && !(bossOf(c) && bossOf(c).seen); }
  function calling(st){ var c = st.combat; return c && c.kind === "own" && st.seal === "lookback" && c.round % 2 === 0; }
  function domBonus(st, kind){
    var c = st.combat;
    if (!c || c.kind !== "own") return false;
    var d = dominant(st);
    if (kind === "talk") return d === "bear" || d === "mend";
    if (kind === "see") return d === "release";
    if (kind === "hit") return d === "rewrite";
    return false;
  }
  function regionRules(st){ return st.combat && st.combat.region; }

  /* 玩家可用的動作（給 UI） */
  function actions(st){
    var c = st.combat, B = bossOf(c), list = [];
    if (!c || c.over) return list;
    if (c.turn){
      list.push({ id:"hit", label:"打", sub:"力／敏 · 扣執念" });
      list.push({ id:"see", label:"看穿", sub:"智／感 · 花自己的心神" });
      list.push({ id:"talk", label:"說", sub:c.betray ? "背信之後，說一律失敗" : "魅 · 未看穿只能安撫" });
      list.push({ id:"guard", label:"防守", sub:"自己的防禦 +2 直到下一回合" });
      if (c.region === "bell" && c.kind === "region" && !c.rang) list.push({ id:"ring", label:"搖鈴", sub:"跑到他房門口，搖響積灰的鈴" });
      return list;
    }
    list.push({ id:"hit", label:"打", sub:"力／敏 · 扣執念" + (c.betray ? "" : "") });
    list.push({ id:"see", label:"看穿", sub:"智／感 · 花心神，讓特殊能力失效" });
    list.push({ id:"talk", label:"說", sub:c.betray ? "背信之後，說一律失敗" : "魅 · 未看穿只能安撫" });
    list.push({ id:"flee", label:"逃", sub:"敏 · 累積「逃避」" });
    list.push({ id:"guard", label:"防守", sub:"防禦 +2 直到下一回合" });
    if (c.region === "bell" && c.kind === "region" && !c.rang) list.push({ id:"ring", label:"搖鈴", sub:"花一回合跑到他房門口，搖響積灰的鈴" });
    if (c.kind === "own" && B && B.seen) list.push({ id:"leave", label:"放下，轉身離開", sub:"看穿之後才能這樣結束" });
    if (c.kind === "own" && dominant(st) === "indulge") list.push({ id:"stay", label:"就待在這裡", sub:"不扣心神，但它照常攻擊" });
    return list;
  }
  /* 可引用的線索 */
  function citeOptions(st, kind){
    var c = st.combat, out = [];
    if (!c) return out;
    if (c.kind === "own"){
      var E = D.ECHO[st.seal] || D.ECHO.unfinished, k = E.s3.cite, v = st.echo.ans[k];
      if (v && v !== "想不起來") out.push({ id:"echo", label:"引用第 10 幕：" + v, memory:true });
      return out;
    }
    var rid = c.region;
    (st.clues[rid] || []).forEach(function(cl){ out.push({ id:cl, label:cl }); });
    if (rid === "lake") st.memItems.forEach(function(m){ out.push({ id:m, label:m + "（記憶物件）" }); });
    return out;
  }
  function citeHelps(st, foe, citeId){
    if (!citeId) return false;
    if (citeId === "echo") return true;
    var F = D.FOES[foe.id], c = st.combat;
    if (c.region === "lake" && st.memItems.indexOf(citeId) >= 0) return true;
    return (F.cite || []).some(function(k){ return String(citeId).indexOf(k) >= 0; }) || (c.kind === "region" && foe.boss);
  }

  function act(st, a){
    var c = st.combat;
    if (!c || c.over || st.ending) return null;
    var m = c.turn ? crewById(st, c.turn) : null;
    if (c.turn && (!m || m.down)) return nextTurn(st);
    if (m && (a.id === "flee" || a.id === "leave" || a.id === "stay")) return null;
    var as0 = st._as;
    st._as = m;
    if (!m) st.feed = [];
    try { return actAs(st, a, m); } finally { st._as = as0; }
  }
  function pushEv(st, e){
    var c = st.combat;
    if (!c) return;
    if (e.t === "act" && (e.kind === "hit" || e.kind === "see" || e.kind === "talk" || e.kind === "flee") && c.last) e.check = c.last;
    c.ev = c.ev || []; c.ev.push(e);
  }
  function actAs(st, a, me){
    var c = st.combat, who = me ? me.cid : "lead", nm = me ? me.name : "你";
    if (me) me.guard = false; else c.guard = false;
    var prevCalm = c.calmedBy;
    if (!me) c.calmedBy = null;
    if (me) a = Object.assign({}, a, { rewrite:false, bell:false });
    var foe = a.target ? foeById(c, a.target) : (targetable(c).filter(function(f){ return f.boss; })[0] || targetable(c)[0]);
    var lb = lookingBack(st), cl = calling(st);
    var allAdv = lb ? [{ l:"回望", v:0 }] : [];
    if (a.id === "item"){
      var msg = useItem(st, a.item);
      if (!msg) return null;
      pushEv(st, { t:"act", who:who, kind:"item", ok:true, text:a.item });
      return endPlayerTurn(st);
    }
    if (a.id === "guard"){ if (me) me.guard = true; else c.guard = true; log(st, nm + "擺好架勢防守（防禦 +2）。", "fight"); pushEv(st, { t:"act", who:who, kind:"guard", ok:true }); return endPlayerTurn(st); }
    if (a.id === "ring"){ c.rang = true; pushEv(st, { t:"act", who:who, kind:"ring", ok:true }); log(st, nm + "跑到長廊盡頭，搖響了他房門口那個積灰的鈴。鈴聲很輕，卻蓋過了所有的鈴。", "fight"); resolveCheck(st); return endPlayerTurn(st); }
    if (a.id === "stay"){
      c.stayed += 1;
      log(st, "你就待在這裡。它還在。", "fight");
      if (c.stayed >= 3) return combatOver(st, "indulge");
      return endPlayerTurn(st);
    }
    if (a.id === "leave"){
      log(st, "你放下了。轉身，離開。", "fight");
      return combatOver(st, "release");
    }
    if (a.id === "flee"){
      c.fled += 1;
      addReaction(st, "evade");
      var auto = (c.kind === "own" && dominant(st) === "evade");
      if (!auto && a.bell && st.inv["黃昏鐘的鐘舌"] && !st.used["黃昏鐘的鐘舌"]){ st.used["黃昏鐘的鐘舌"] = true; auto = true; log(st, "黃昏鐘的鐘舌輕輕響了一下。", "item"); }
      var adv = st.seal === "late" || identity(st.identity).perk.id === "pathfinder" || c.region === "tower" || lb;
      var fr = auto ? { ok:true } : check(st, { attr:"敏", dc:12, adv:adv, tag:"path", label:"逃跑判定" });
      c.last = fr;
      pushEv(st, { t:"act", who:who, kind:"flee", ok:!!fr.ok });
      if (fr.ok) return combatOver(st, "fled");
      return endPlayerTurn(st);
    }
    if (!foe) return null;
    var r;
    if (a.id === "hit"){
      var hs = hitSkill(st), attr = hs[0];
      var dis = false;
      if ((prevCalm && prevCalm === foe.uid) || (foe.calmAt && c.round - foe.calmAt <= 1)){ c.betray = true; log(st, "它才剛平靜下來，" + nm + "就動手了。（背信：之後的「說」一律失敗）", "fight"); }
      r = check(st, { attr:attr, skill:hs[1], dc:foe.def + foe.defUp, adv:domBonus(st, "hit") || lb, dis:dis, label:"打（" + hs[1] + "）→ " + foe.name });
      r = maybeRerollFail(st, r, a, { attr:attr, skill:hs[1], dc:foe.def + foe.defUp, label:"打（重擲）" });
      c.last = r;
      if (r.ok){
        c.used.hit += 1; c.hits += 1;
        if (c.region === "sleep" && foe.boss) c.sleepHit = true;
        var dmg = roll(st, "1d6") + Math.max(0, amod(st, attr)) + (foe.seen ? 1 : 0);
        dealDamage(st, foe, dmg);
      } else onPlayerFail(st, foe);
    } else if (a.id === "see"){
      var cp = cur(st).prof;
      var sa = amod(st, "智") + (cp.indexOf("調查") >= 0 ? 2 : 0) >= amod(st, "感") + (cp.indexOf("洞察") >= 0 ? 2 : 0) ? ["智", "調查"] : ["感", "洞察"];
      var cite = citeHelps(st, foe, a.cite);
      var seeAdv = cite || domBonus(st, "see") || lb || cl || c.seeAdv || c.glen || (c.zipper && foe.id === "hollowdoll");
      if (a.cite === "echo") memoryCost(st);
      var cost = roll(st, foe.hp >= foe.max / 2 ? "1d6" : "1d4");
      hurt(st, "mind", cost, "看穿的代價");
      if (me && me.down){ c.last = null; return endPlayerTurn(st); }
      if (!me && st.mind <= 0){ c.last = null; return afterVitals(st); }
      r = check(st, { skill:sa[1], attr:sa[0], dc:foe.boss ? 12 : 11, adv:seeAdv, tag:"see", label:"看穿（" + sa[1] + "）→ " + foe.name + (cite ? "，引用線索" : "") });
      r = maybeRerollFail(st, r, a, { skill:sa[1], attr:sa[0], dc:foe.boss ? 12 : 11, tag:"see", label:"看穿（重擲）" });
      c.seeAdv = false; c.glen = false;
      c.last = r;
      if (r.ok){
        c.used.see += 1;
        foe.seen = true;
        if (foe.id === "farshadow") foe.def = 11;
        if (foe.id === "doorshade") foe.defUp = 0;
        log(st, "看穿：" + D.FOES[foe.id].seenTxt, "fight");
        c.foes.forEach(function(f){ if (f.id === foe.id && !f.boss) f.seen = true; if (foe.boss && f.id === "hollowdoll") f.seen = true; });
      } else onPlayerFail(st, foe);
      if (cl && !r.ok){ /* 再喚：回應失敗不罰 */ }
    } else if (a.id === "talk"){
      c.talkTries += 1;
      var hairpin = c.region === "sleep" && a.cite && String(a.cite).indexOf("星星髮夾") >= 0;
      var tcite = citeHelps(st, foe, a.cite);
      if (a.cite === "echo") memoryCost(st);
      var tAdv = tcite || domBonus(st, "talk") || lb || cl || (st.party.some(function(p){ return p.id === "lulu"; }) && c.kind === "region" && !st.flags["lulu:" + c.region]);
      if (st.party.some(function(p){ return p.id === "lulu"; }) && c.kind === "region") st.flags["lulu:" + c.region] = true;
      var tDis = c.perched;
      c.perched = false;
      if (c.betray){
        r = { ok:false, nat:0, total:0, dc:0, mods:[], rolls:[], label:"說" };
        log(st, nm + "開口了，但它已經不相信" + (me ? "他" : "你") + "。", "fight");
      } else {
        r = check(st, { attr:"魅", skill:"說服", dc:foe.boss ? 12 : 11, adv:tAdv, dis:tDis, tag:"talk", label:"說 → " + foe.name + (tcite ? "，引用：" + a.cite : "") });
        if (!me && !r.ok && st.seal === "unfinished" && !c.rerollTalk){ c.rerollTalk = true; log(st, "沒說完的話：你重擲了一次「說」。", "fight");
          r = check(st, { attr:"魅", skill:"說服", dc:foe.boss ? 12 : 11, adv:tAdv, dis:tDis, tag:"talk", label:"說（重擲）" }); }
        r = maybeRerollFail(st, r, a, { attr:"魅", skill:"說服", dc:foe.boss ? 12 : 11, tag:"talk", label:"說（重擲）" });
      }
      c.last = r;
      if (r.ok){
        c.used.talk += 1;
        if (c.rang) c.talkAfterRing = (c.talkAfterRing || 0) + 1;
        if (hairpin) c.hairpinTalk += 1;
        if (foe.seen){
          c.talkAfterSeen += 1;
          log(st, nm + "說的話打中了它。", "fight");
          if (!(c.region === "sleep" && hairpin)) dealDamage(st, foe, 2);
        } else {
          foe.calm = true; c.calmedBy = foe.uid; foe.calmAt = c.round;
          log(st, "它安靜下來，下一回合不會行動。", "fight");
        }
      } else {
        if (!foe.seen){ foe.defUp += 2; log(st, foe.name + "的防禦 +2。", "fight"); }
        if (foe.id === "hang" && !foe.seen){ foe.hp = Math.min(foe.max, foe.hp + 2); log(st, "吞字：它回復 2 點執念。", "fight"); }
        onPlayerFail(st, foe);
      }
      /* 只有說：第三次說時它爆發 */
      if (c.kind !== "minor" && !hairpin && c.used.hit === 0 && c.used.see === 0 && c.talkTries >= 3 && !c.over && !resolveCheck(st)){
        log(st, "它被你的話激怒了，猛地爆發。", "fight");
        return combatOver(st, "enraged");
      }
    }
    if (r) pushEv(st, { t:"act", who:who, kind:a.id, target:foe.uid, ok:!!r.ok, crit:r.nat === 20, cite:a.cite || null });
    if (cl && a.id === "hit"){ var B2 = bossOf(c); if (B2 && !B2.seen && B2.hp > 0){ B2.hp = Math.min(B2.max, B2.hp + 2); log(st, "再喚：你沒有回應，它回復 2 點執念。", "fight"); } }
    if (afterVitals(st)) return c;
    if (resolveCheck(st)) return c;
    if (ownResolved(st)){ log(st, "化解：你看穿了它，也把話說完了。", "fight"); return combatOver(st, "resolved"); }
    var Bv = bossOf(c);
    if (!alive(c).length || (c.kind !== "minor" && Bv && Bv.hp <= 0)) return combatOver(st, "defeated");
    return endPlayerTurn(st);
  }
  /* 打：力（運動、硬闖）或敏（隱匿、靈巧），取加值較高的一邊 */
  function hitSkill(st){
    var best = null;
    [["力","運動"],["力","硬闖"],["敏","靈巧"],["敏","隱匿"]].forEach(function(o){
      var v = amod(st, o[0]) + (cur(st).prof.indexOf(o[1]) >= 0 ? 2 : 0);
      if (!best || v > best[2]) best = [o[0], o[1], v];
    });
    return best;
  }
  function memoryCost(st){
    if (identity(cur(st).identity).perk.id === "sketch") { log(st, "描摹：引用記憶不花心神。", "fight"); return; }
    if (st.inv["米菈的星星髮夾"] && !st.used["米菈的星星髮夾"]){ st.used["米菈的星星髮夾"] = true; log(st, "星星髮夾：這次引用不花心神。", "item"); return; }
    hurt(st, "mind", 1, "引用記憶");
  }
  function maybeRerollFail(st, r, a, opt){
    var c = st.combat;
    if (r.ok || st._as) return r;
    if (st.seal === "lookback" && !c.rerollFail){ c.rerollFail = true; log(st, "回頭的人：讓這次失敗的判定重來。", "fight"); return check(st, opt); }
    if (canRewrite(st) && a.rewrite){ return rewriteRoll(st, opt) || r; }
    return r;
  }
  function onPlayerFail(st, foe){
    var c = st.combat;
    c.foes.forEach(function(f){
      if (f.id === "scale" && !f.seen && f.hp > 0 && f.defUp < 4){ f.defUp += 2; log(st, "衡量：秤衛的防禦 +2。", "fight"); }
    });
  }
  function dealDamage(st, foe, dmg){
    var c = st.combat;
    /* 緘默者的護衛：攻擊催鈴時改由它承受 */
    if (foe.id === "bell"){
      var g = c.foes.filter(function(f){ return f.id === "silent" && f.hp > f.max / 2 && !f.seen; })[0];
      if (g){ g.cracks += 1; log(st, "緘默者擋在鈴前面，替它承受了攻擊。蠟封裂開了一點，它的嘴唇動了一下。", "fight"); foe = g; }
    }
    foe.hp = Math.max(0, foe.hp - dmg);
    log(st, foe.name + " 執念 −" + dmg + "（" + foe.hp + "/" + foe.max + "）", "fight");
    if (foe.hp <= 0){
      if (foe.id === "hollowdoll" && !foe.seen){ foe.downRound = c.round; log(st, "虛諾癟了下去。", "fight"); }
      else log(st, foe.name + "消散了。", "fight");
    }
  }

  /* 地區的解開條件：每次動作後檢查 */
  function resolveCheck(st){
    var c = st.combat, B = bossOf(c);
    if (!c || c.over || c.kind !== "region") return false;
    var rid = c.region, ok = false;
    if (rid === "lamp") ok = B.seen && c.talkAfterSeen >= 1;
    if (rid === "tower") ok = c.fled === 0 && c.used.talk >= 2;
    if (rid === "sleep") ok = c.hairpinTalk >= 1 && !c.sleepHit;
    if (rid === "bell") ok = c.rang && (c.talkAfterRing || 0) >= 1;
    if (ok){ combatOver(st, "unlock"); return true; }
    return false;
  }

  function afterVitals(st){
    var c = st.combat;
    if (c.kind === "own"){
      if (st.hp <= 0){ combatOver(st, "losthp"); return true; }
      if (st.mind <= 0){ combatOver(st, "indulge"); return true; }
      return false;
    }
    if (st.hp <= 0){ combatOver(st, "lost"); return true; }
    var e = checkVitals(st);
    if (e){ c.over = "ending"; return true; }
    return false;
  }

  /* 輪序：你 → 隊友（AI 自動、手動等玩家）→ 同行旅人 → 憶獸 */
  function endPlayerTurn(st){ return nextTurn(st); }
  function nextTurn(st){
    var c = st.combat;
    st._as = null;
    if (!c || c.over) return c;
    var ids = c.crewIds || [], i = c.turn ? ids.indexOf(c.turn) + 1 : 0;
    for (; i < ids.length; i++){
      var m = crewById(st, ids[i]);
      if (!m || m.down) continue;
      c.turn = m.cid;
      if (m.ctrl === "manual") return c;
      var res = act(st, aiChoose(st, m));
      if (!res) res = act(st, { id:"guard" });
      return c;
    }
    c.turn = null;
    alliesTurn(st);
    if (c.over) return c;
    foesTurn(st);
    return c;
  }
  /* AI 隊友：依地區規則與自己的屬性選動作 */
  function aiChoose(st, m){
    var c = st.combat, tg = targetable(c);
    if (!tg.length) return { id:"guard" };
    var B = bossOf(c), boss = B && B.hp > 0 && !B.hidden ? B : null;
    var as0 = st._as; st._as = m;
    var hb = hitSkill(st)[2], tb = amod(st, "魅") + (m.prof.indexOf("說服") >= 0 ? 2 : 0);
    var sb = Math.max(amod(st, "智") + (m.prof.indexOf("調查") >= 0 ? 2 : 0), amod(st, "感") + (m.prof.indexOf("洞察") >= 0 ? 2 : 0));
    st._as = as0;
    if (m.hp <= 5 && st.inv["回復藥"]) return { id:"item", item:"回復藥", why:"體力太低" };
    function cite(foe){ var o = citeOptions(st).filter(function(x){ return !x.memory && citeHelps(st, foe, x.id); })[0]; return o ? o.id : null; }
    var calmed = function(f){ return f.calm || (f.calmAt && c.round - f.calmAt <= 1); };
    var minions = tg.filter(function(f){ return !f.boss && !calmed(f); });
    var weakest = (minions.length ? minions : tg.filter(function(f){ return !calmed(f); })).sort(function(a, b){ return a.hp - b.hp; })[0];
    var enrage = c.kind !== "minor" && c.used.hit === 0 && c.used.see === 0 && c.talkTries >= 2;
    if (c.kind === "region" && boss){
      var rid = c.region;
      if (rid === "bell" && !c.rang) return { id:"ring" };
      if (rid === "lamp"){
        if (!boss.seen && m.mind >= 8) return { id:"see", target:boss.uid, cite:cite(boss) };
        if (boss.seen && !c.betray) return { id:"talk", target:boss.uid, cite:cite(boss) };
      }
      if (rid === "sleep"){
        var pin = citeOptions(st).filter(function(x){ return String(x.id).indexOf("星星髮夾") >= 0; })[0];
        if (pin && !c.betray) return { id:"talk", target:boss.uid, cite:pin.id };
        if (weakest && !weakest.boss) return { id:"hit", target:weakest.uid };
        return { id:"guard" };
      }
      if ((rid === "tower" || rid === "bell" || rid === "crown") && !c.betray && !(enrage && rid !== "tower")) return { id:"talk", target:boss.uid, cite:cite(boss) };
    }
    if (!weakest) return { id:"guard" };
    if (!c.betray && tb >= hb + 2 && weakest.seen) return { id:"talk", target:weakest.uid };
    if (sb >= hb + 2 && !weakest.seen && m.mind >= 10 && weakest.boss) return { id:"see", target:weakest.uid };
    return { id:"hit", target:weakest.uid };
  }
  function alliesTurn(st){
    var c = st.combat;
    if (c.kind === "own") return; /* 自己的迴響：同伴不在場 */
    st.party.forEach(function(p){
      var T = D.TRAVELERS[p.id], f = T.fight, tg = targetable(c);
      if (!tg.length) return;
      if (f.k === "atk"){
        var t = pick(st, tg), r = d20(st) + f.bonus;
        if (r >= t.def + t.defUp){ if (t.hp > 1){ t.hp -= 1; log(st, T.name + "出手了：" + t.name + " 執念 −1（" + t.hp + "/" + t.max + "）", "ally"); } }
        else log(st, T.name + "出手，沒有打中。", "ally");
      } else if (f.k === "distract" && !c.allyUsed[p.id]){
        var t2 = pick(st, tg); t2.distracted = true; c.allyUsed[p.id] = true;
        log(st, "露露跑去找" + t2.name + "搭話，它這一回合有劣勢。", "ally");
      } else if (f.k === "cheer" && !c.allyUsed[p.id] && st.mind < st.maxMind){
        c.allyUsed[p.id] = true; var m = roll(st, "1d6"); heal(st, "mind", m);
        log(st, "提諾喊：「別怕！」心神 +" + m, "ally");
      } else if (f.k === "sketch" && !c.allyUsed[p.id]){
        c.allyUsed[p.id] = true; c.glen = true;
        log(st, "葛藍把一條線索畫了下來：你下一次看穿有優勢。", "ally");
      }
    });
  }
  function foesTurn(st){
    var c = st.combat;
    if (c.over) return;
    var acted = 0, hid = false;
    alive(c).forEach(function(f){
      if (c.over) return;
      var F = D.FOES[f.id];
      if (f.calm){ f.calm = false; log(st, f.name + "安靜地站著，沒有行動。", "foe"); return; }
      if (f.hidden){ f.hidden = false; f.returning = true; }
      var moves = F.acts.filter(function(m){
        if (m.k === "atk") return true;
        if (f.seen) return false;
        if (m.k === "hide") return !hid && !f.hidLast && rnd(st) < 0.35;
        if (m.k === "perch") return rnd(st) < 0.4;
        if (m.k === "rewind") return f.rewinds < 2 && f.hp < f.roundHp && rnd(st) < 0.6;
        if (m.k === "root") return rnd(st) < 0.35;
        return false;
      });
      var special = moves.filter(function(m){ return m.k !== "atk"; })[0];
      var m = special || pick(st, moves.filter(function(x){ return x.k === "atk"; }));
      f.hidLast = false;
      if (m.k === "hide"){ hid = true; f.hidden = true; f.hidLast = true; c.zipperNext = true; log(st, f.name + "揮揮手：「下次見。」退進人群裡。轉身時，你看見它背後的拉鍊。（這一回合看穿有優勢）", "foe"); return; }
      if (m.k === "perch"){ c.perched = true; log(st, f.name + "停在你肩上。你下一次「說」有劣勢。", "foe"); return; }
      if (m.k === "rewind"){ f.rewinds += 1; f.hp = f.roundHp; log(st, f.name + "改寫了：執念回到 " + f.hp + "。", "foe"); return; }
      if (m.k === "root"){ c.rooted = true; log(st, f.name + "的根纏住你的腳。（防禦 −2，到下一回合）", "foe"); return; }
      var adv = !!f.returning, dis = !!f.distracted;
      f.returning = false; f.distracted = false;
      var a1 = d20(st), a2 = (adv !== dis) ? d20(st) : null, n = a2 == null ? a1 : (adv ? Math.max(a1, a2) : Math.min(a1, a2));
      var pool = [st].concat((c.crewIds || []).map(function(id){ return crewById(st, id); }).filter(function(x){ return x && !x.down; }));
      var tgt = pool.length > 1 ? pool[Math.floor(rnd(st) * pool.length)] : st;
      var tot = n + m.atk, def = defense(st, tgt);
      var hit = n === 20 || (n !== 1 && tot >= def);
      log(st, f.name + "·" + m.n + (isLead(st, tgt) ? "" : "→" + tgt.name) + "：d20 " + (a2 == null ? a1 : (adv ? "優勢 " : "劣勢 ") + a1 + "、" + a2) + " ＋" + m.atk + " ＝ " + tot + " 對防禦 " + def + (hit ? " 命中" : " 沒打中"), "dice");
      var dealt = hit ? hurt(st, m.pool, roll(st, m.dmg), f.name, tgt) : 0;
      pushEv(st, { t:"foe", foe:f.uid, who:isLead(st, tgt) ? "lead" : tgt.cid, move:m.n, hit:hit, mind:m.pool === "mind", dmg:dealt });
      acted += 1;
      if (afterVitals(st)) return;
    });
    if (c.over) return;
    endRound(st);
  }
  function endRound(st){
    var c = st.combat;
    c.rooted = false;
    c.zipper = c.zipperNext || false;
    c.zipperNext = false;
    /* 齊鳴 */
    var bells = alive(c).filter(function(f){ return f.id === "bell" && !f.seen; });
    if (bells.length >= 2){ bells.forEach(function(b){ b.hp = Math.min(b.max, b.hp + 1); }); log(st, "齊鳴：催鈴各回復 1 點執念。", "foe"); }
    /* 虛諾重新鼓起來 */
    c.foes.forEach(function(f){
      if (f.id === "hollowdoll" && f.hp <= 0 && !f.seen && f.downRound && c.round - f.downRound >= 2){ f.hp = f.max; f.downRound = 0; log(st, "一隻虛諾重新鼓了起來。", "foe"); }
    });
    /* 褪色 */
    if (c.region === "lake" && c.round >= 3 && st.memItems.length){
      var gone = st.memItems.shift(); st.fadedItems.push(gone);
      log(st, "褪色：〈" + gone + "〉褪掉了，不能再引用。", "foe");
    }
    c.round += 1;
    c.foes.forEach(function(f){ f.roundHp = f.hp; });
    var B = bossOf(c);
    if (c.kind === "own" && B && B.hp > 0){
      if (st.seal === "late" && c.round === 4 && !B.seen){ B.defUp = 3; log(st, "閉門：門關上了，它的防禦 +3。你又遲到了。", "foe"); }
      if (st.seal === "leftfirst" && c.round === c.lookRound - 1) log(st, "它的腳步慢了下來。", "foe");
      if (st.seal === "leftfirst" && c.round === c.lookRound && !B.seen) log(st, "回望：它停下來，回頭看了你一眼。這一回合你所有判定都有優勢。", "foe");
      if (st.seal === "lookback" && c.round % 2 === 0) log(st, "再喚：它在叫你。這一回合回應它（說或看穿）有優勢；不回應，它會回復執念。", "foe");
    }
  }

  function combatOver(st, how){
    var c = st.combat;
    c.over = how;
    c.turn = null;
    (c.crewIds || []).forEach(function(id){
      var m = crewById(st, id); if (!m) return;
      m.guard = false;
      if (m.down){ m.down = false; m.hp = Math.max(1, m.hp); m.mind = Math.max(1, m.mind); log(st, "戰鬥結束，你把" + m.name + "扶了起來。", "story"); }
    });
    var out = { how:how };
    if (c.kind === "minor"){
      if (how === "defeated"){
        var g = c.noReward ? 0 : 1 + Math.floor(rnd(st) * 3);
        if (g) addCoins(st, g, "戰鬥掉落");
        if (c.after && c.after.spot){
          var sp = spot(c.region, c.after.spot);
          (sp.clues || []).forEach(function(cl){ addClue(st, c.region, cl); });
          log(st, sp.ok, "story");
        }
      } else if (how === "lost"){
        if (seg(st) === 0) st.hp = 1;
        else finish(st, "losthp");
      }
      if (how === "fled") log(st, "你逃開了。", "fight");
      nurseHeal(st);
      return out;
    }
    if (c.kind === "own") return finalOutcome(st, how);
    /* 地區戰 */
    var R = D.REGIONS[c.region], u = c.used;
    var res;
    if (how === "unlock") res = "unlock";
    else if (how === "defeated"){
      if (c.region === "crown" && u.talk >= 1 && c.rewrites === 0) res = "unlock";
      else if (c.region === "lake" && st.memItems.length) res = "unlock";
      else if (c.region === "tower" && c.fled === 0 && u.talk >= 2) res = "unlock";
      else res = "beaten";
    } else if (how === "fled") res = "fled";
    else res = "lost";
    st.results[c.region] = res;
    if (!st.dev) metaPut(st, "v2region", c.region, res === "unlock" ? "unlock" : ((metaGet(st).regions[c.region] === "unlock") ? "unlock" : res));
    out.result = res;
    if (res === "unlock"){
      addReaction(st, "mend");
      if (!c.noReward) addCoins(st, 10, "解開地區");
      if (R.reward && !c.noReward){ addItem(st, R.reward); log(st, "獲得獎勵道具〈" + R.reward + "〉：" + D.ITEMS[R.reward].desc, "item"); }
      log(st, R.solved, "story");
      log(st, "餘響——" + R.echo, "echo");
    } else if (res === "beaten"){
      if (!c.noReward) addCoins(st, 6, "打倒地區");
      if (c.region === "lake" && !st.memItems.length) log(st, R.fadedOut, "story");
      log(st, R.beaten, "story");
      if (u.hit && u.talk && !u.see) log(st, "主人平靜下來，留下一句話：「……謝謝你來過。」地區沒有解開。", "story");
      if (u.hit && u.see){ st.flags.seeAdvNext = true; log(st, "你看懂了：下一場戰鬥第一次看穿有優勢。", "story"); }
    } else if (res === "fled"){
      log(st, "你逃出了" + R.name + "。", "story");
      if (c.region === "tower") log(st, "回頭時，塔又高了一層。", "story");
    } else {
      var keep = Math.max(1, Math.floor(c.startHp * 0.3));
      st.hp = Math.min(st.hp > 0 ? st.hp : keep, keep);
      if (how === "enraged"){ st.hp = Math.max(1, st.hp - Math.ceil(st.hp * 0.7)); }
      if (c.region === "tower") addReaction(st, "evade");
      log(st, "你輸了。" + R.lostMark + "（體力剩 " + st.hp + "）", "story");
    }
    nurseHeal(st);
    return out;
  }
  function nurseHeal(st){
    if (identity(st.identity).perk.id === "first_aid" && st.hp > 0 && st.hp < st.maxHp){
      var h = roll(st, "1d4"); heal(st, "hp", h, st); log(st, "急救：戰鬥後體力 +" + h + "。", "rest");
    }
    var medic = crewList(st).filter(function(m){ return identity(m.identity).perk.id === "first_aid"; })[0];
    var hurtOnes = [st].concat(crewList(st)).filter(function(x){ return x.hp > 0 && x.hp < x.maxHp && (x !== st || identity(st.identity).perk.id !== "first_aid"); });
    if (medic && hurtOnes.length){
      hurtOnes.forEach(function(x){ var h2 = roll(st, "1d4"); heal(st, "hp", h2, x); });
      log(st, medic.name + "替大家包紮：每人體力 +1d4。", "rest");
    }
  }
  function finalOutcome(st, how){
    var map = { unlock:"bear", resolved:"bear", defeated:"rewrite", release:"release", fled:"evade", indulge:"indulge", enraged:"indulge", losthp:"losthp", lost:"losthp" };
    var B = bossOf(st.combat);
    var e = map[how] || "indulge";
    if (how === "defeated" && B && B.seen && st.combat.talkAfterSeen >= 1) e = "bear";
    if (e === "bear"){
      /* 彌補：化解，而且第 5 幕選了「醒來就去補」 */
      if (st.echo.tag === "mend") e = "mend";
      var E = D.ECHO[st.seal] || D.ECHO.unfinished;
      log(st, "餘響——" + E.s3.echo.replace(/他/g, callName(st) === "那個人" ? "他" : "他"), "echo");
    }
    st.finalHow = e;
    st.combat.over = how;
    return { how:how, ending:e };
  }
  /* 化解：看穿＋說，可再加打 */
  function ownResolved(st){
    var c = st.combat, B = bossOf(c);
    return c && c.kind === "own" && B && B.seen && c.talkAfterSeen >= 2;
  }

  /* 戰鬥結束後回到原本的場景 */
  function leaveCombat(st){
    var c = st.combat;
    if (!c || !c.over) return null;
    if (st.ending) return "ended";
    if (c.kind === "minor"){
      var back = st.scene && st.scene.back;
      st.combat = null;
      st.scene = back || null;
      if (back && back.type === "filler") back.done = true;
      if (!back) nextAct(st);
      return "back";
    }
    nextAct(st);
    return "next";
  }

  function finalEnding(st){ return st.finalHow || dominant(st) || "release"; }
  function finish(st, id){
    if (st.ending) return st.ending;
    st.ending = id;
    st.phase = "ended";
    if (st.combat) st.combat.over = st.combat.over || "ending";
    metaPut(st, "v2end", id, true);
    if (st.truth === "wake") metaPut(st, "v2end", "truewake", true);
    log(st, "結局：" + (D.ENDINGS[id] ? D.ENDINGS[id].title : id), "end");
    return id;
  }

  /* 給史冊與雲端同步的通關紀錄（沿用舊版 RunHistory 欄位） */
  function runRecord(st){
    var idn = identity(st.identity);
    return {
      clientRunId:st.runId, game:"回響大陸", version:"v64", seed:st.seed, mode:"main", quest:null,
      character:{ name:st.name, bg:"", identity:idn.name, traits:[{ name:seal(st.seal).name, attr:"" }], weakness:null, level:1 },
      talent:seal(st.seal).name, anomaly:null,
      route:st.regions.filter(Boolean).map(function(r){ return D.REGIONS[r].name; }),
      ending:D.ENDINGS[st.ending] ? D.ENDINGS[st.ending].title : st.ending,
      shards:0, bond:Object.keys(st.travelerDone).length, turnsUsed:st.act,
      score:null, echoes:st.regions.filter(Boolean).map(function(r){ return { type:st.results[r] || "", text:D.REGIONS[r].name, region:r, turn:0 }; }),
      keyChoices:st.log.filter(function(l){ return l.kind === "echo" || l.kind === "end"; }).map(function(l){ return l.text; }).slice(-12),
      party:Object.keys(st.met), crew:crewList(st).map(function(m){ return { name:m.name, identity:identity(m.identity).name, ctrl:m.ctrl }; }), devDirty:!!st.dev, endedAt:new Date().toISOString()
    };
  }

  function fill(st, text){ return String(text || "").replace(/\{稱呼\}/g, callName(st)); }

  return {
    rnd:rnd, roll:roll, d20:d20, die:die, mod:mod, amod:amod, defense:defense, identity:identity, seal:seal,
    sealWeights:sealWeights, drawSeal:drawSeal, newRun:newRun, check:check, describe:describe,
    hurt:hurt, heal:heal, addReaction:addReaction, dominant:dominant, seg:seg, useItem:useItem, addItem:addItem,
    checkVitals:checkVitals, enterAct:enterAct, nextAct:nextAct, chooseRegion:chooseRegion, regionOf:regionOf,
    explore:explore, exploreRewrite:exploreRewrite, crownAnswer:crownAnswer, freeAction:freeAction, leaveRegion:leaveRegion, climbTower:climbTower, startRegionFight:startRegionFight,
    canRewrite:canRewrite, rewriteRoll:rewriteRoll, innNight:innNight,
    enterFiller:enterFiller, fillerCheck:fillerCheck, fatalReroll:fatalReroll, shortRest:shortRest, pickup:pickup, buy:buy,
    meetTraveler:meetTraveler, travelerChoice:travelerChoice, advanceTravelers:advanceTravelers,
    enterFerry:enterFerry, revealFerry:revealFerry, ferryLetter:ferryLetter, ferryStall:ferryStall, buyWard:buyWard,
    trueStep:trueStep, trueStepEvidence:trueStepEvidence, trueChoice:trueChoice, leaveFerry:leaveFerry,
    echoStage1:echoStage1, echoStage2:echoStage2, startFinal:startFinal, callName:callName,
    startCombat:startCombat, actions:actions, citeOptions:citeOptions, act:act, alive:alive, targetable:targetable, bossOf:bossOf,
    lookingBack:lookingBack, calling:calling, ownResolved:ownResolved, leaveCombat:leaveCombat, finish:finish, finalEnding:finalEnding, runRecord:runRecord,
    crew:crewList, crewById:crewById, bonusOf:estBonus, addCrew:addCrew, setCtrl:setCtrl, setActor:setActor, aiChoose:aiChoose, pickActor:pickActor,
    leadMod:function(st, a){ return mod(st.stats[a] || 10); },
    metaGet:metaGet, metaPut:metaPut, knownClues:knownClues, clueCount:clueCount, ropeLeft:ropeLeft, fill:fill, log:log
  };
})();

export { V2Engine };
