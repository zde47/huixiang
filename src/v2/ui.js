/* 新版（v64）介面：霧的邊緣（大廳）→ 建角 → 16 幕旅程（探索、回合制戰鬥、自己的迴響、渡口、真結局）→ 結局頁。
 * 舊版介面整套封存，網址加 ?ui=classic 或在大廳點「舊版介面」可回去；帳號、旅人檔案、酒館委託、開發者模式沿用舊框架。 */
import { V2Data } from './data.js';
import { V2Engine } from './engine.js';

var V2UI = (function(){
  var D = V2Data, E = V2Engine;
  var SAVE_KEY = "huixiang_v2_run";
  var UI_KEY = "huixiang_ui_mode";
  var st = null;           /* 目前這一局 */
  var screen = "lobby";    /* lobby | create | play | end */
  var draft = null;        /* 建角中的草稿 */
  var ui = { target:null, cite:"", rewrite:false, leave:false, hint:false, echoAns:{}, callInput:"", lastCheck:null, lastText:"", modal:null };
  var booted = false;

  /* ---------- 小工具 ---------- */
  function $id(id){ return document.getElementById(id); }
  function esc(s){ return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){ return { "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]; }); }
  /* 儲存一律走 src/state/storage.js 的插座 */
  function storeGet(k){ try { return StorageAdapter.get(k); } catch (e){ return null; } }
  function storeSet(k, v){ try { StorageAdapter.set(k, v); } catch (e){} }
  function storeDel(k){ try { StorageAdapter.remove(k); } catch (e){} }
  function sessGet(k){ try { return SessionAdapter.get(k); } catch (e){ return null; } }
  function sessSet(k, v){ try { SessionAdapter.set(k, v); } catch (e){} }
  function sessDel(k){ try { SessionAdapter.remove(k); } catch (e){} }
  function devOn(){ return typeof location !== "undefined" && /[?&]dev=1/.test(location.search); }
  function classicMode(){
    if (typeof location !== "undefined" && /[?&]ui=classic/.test(location.search)) return true;
    return sessGet(UI_KEY) === "classic";
  }
  function art(kind, id){
    if (typeof ART === "undefined") return "";
    try {
      if (kind === "char") return ART.char[typeof charArtKey === "function" ? charArtKey(id, (draft && draft.gender) || (st && st.gender) || "m") : id] || "";
      if (kind === "bg") return ART.bg(id) || "";
      if (kind === "npc") return ART.npc[id] || "";
      if (kind === "ev") return ART.ev[id] || "";
      if (kind === "cover") return ART.cover || "";
    } catch (e){}
    return "";
  }
  function img(src, cls, alt){ return src ? '<img class="' + (cls || "") + '" src="' + src + '" alt="' + esc(alt || "") + '" decoding="async">' : ""; }
  function save(){
    if (!st) return;
    if (st.ending){ storeDel(SAVE_KEY); return; }
    var copy = Object.assign({}, st, { feed:[] });
    storeSet(SAVE_KEY, JSON.stringify(copy));
  }
  function loadSave(){
    try { var s = JSON.parse(storeGet(SAVE_KEY) || "null"); return s && s.v === 2 && !s.ending ? s : null; } catch (e){ return null; }
  }
  function sign(v){ return (v >= 0 ? "+" : "") + v; }
  function fill(t){ return st ? E.fill(st, t) : t; }
  function pct(a, b){ return Math.max(0, Math.min(100, Math.round(a / Math.max(1, b) * 100))); }
  function toastMsg(t){ if (typeof toast === "function") toast(t); }

  /* ---------- 進入點 ---------- */
  function root(){ return $id("v2-app"); }
  function show(){
    var v = $id("view-v2");
    if (!v) return;
    ["view-home","view-start","view-summon","view-game","view-end","view-recap"].forEach(function(id){ var x = $id(id); if (x) x.hidden = true; });
    v.hidden = false;
    document.body.classList.add("v2-on");
  }
  function hide(){
    var v = $id("view-v2");
    if (v) v.hidden = true;
    document.body.classList.remove("v2-on");
  }
  function render(){
    var r = root();
    if (!r) return;
    var html = "";
    if (screen === "lobby") html = lobbyHtml();
    else if (screen === "create") html = createHtml();
    else if (screen === "play") html = playHtml();
    else if (screen === "end") html = endHtml();
    r.innerHTML = (devOn() ? devBarHtml() : "") + html + modalHtml();
    var key = screen + ":" + (st ? st.act + ":" + (st.combat ? "c" : (st.scene && st.scene.type)) : "");
    r.classList.toggle("v2-enter", key !== ui.lastKey);
    ui.lastKey = key;
    var inp = $id("v2-call");
    if (inp) inp.value = ui.callInput || "";
    var nm = $id("v2-name");
    if (nm && draft) nm.value = draft.name || "";
    if (draft && draft.crew) draft.crew.forEach(function(m, i){ var el = $id("v2-cname-" + i); if (el) el.value = m.name || ""; });
    Array.prototype.forEach.call(r.querySelectorAll(".v2-clog"), function(el){ el.scrollTop = el.scrollHeight; });
    juice(r);
  }

  /* ---------- 回饋（juice）：擲骰滾動、生命條殘影、受擊閃光與飄字。prefers-reduced-motion 時只留結果 ---------- */
  function reduced(){ try { return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e){ return false; } }
  function floatNum(host, text, cls){
    if (!host) return;
    var f = document.createElement("span");
    f.className = "v2-float " + (cls || "");
    f.textContent = text;
    host.appendChild(f);
    setTimeout(function(){ if (f.parentNode) f.parentNode.removeChild(f); }, 1300);
  }
  function pulse(el, cls, ms){
    if (!el) return;
    el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls);
    setTimeout(function(){ el.classList.remove(cls); }, ms || 600);
  }
  function juice(r){
    var calm = reduced();
    var raf = window.requestAnimationFrame || function(f){ return setTimeout(f, 16); };
    raf(function(){ raf(function(){
      Array.prototype.forEach.call(r.querySelectorAll("[data-to]"), function(el){ el.style.width = el.getAttribute("data-to") + "%"; });
    }); });
    Array.prototype.forEach.call(r.querySelectorAll('.v2-die[data-roll="1"]'), function(d){
      var fin = d.getAttribute("data-final"), sp = d.querySelector("span"), n = 0;
      d.removeAttribute("data-roll");
      if (calm || !sp) return;
      d.classList.add("rolling");
      var t = setInterval(function(){
        n++; sp.textContent = 1 + Math.floor(Math.random() * 20);
        if (n >= 9){ clearInterval(t); sp.textContent = fin; d.classList.remove("rolling"); d.classList.add("landed"); }
      }, 45);
    });
    if (st && screen === "play"){
      var p = ui.prev || {};
      if (p.run === st.runId){
        if (st.hp < p.hp){ floatNum(r.querySelector('[data-bar="hp"]'), "−" + (p.hp - st.hp), "hp"); if (!calm){ pulse($id("view-v2"), "v2-hurt", 520); pulse(r.querySelector(".v2-top"), "v2-shake", 400); } }
        else if (st.hp > p.hp) floatNum(r.querySelector('[data-bar="hp"]'), "+" + (st.hp - p.hp), "heal");
        if (st.mind < p.mind){ floatNum(r.querySelector('[data-bar="mind"]'), "−" + (p.mind - st.mind), "mind"); if (!calm) pulse($id("view-v2"), "v2-shaken", 520); }
        else if (st.mind > p.mind) floatNum(r.querySelector('[data-bar="mind"]'), "+" + (st.mind - p.mind), "heal");
        if (st.coins > p.coins) floatNum(r.querySelector(".v2-coins"), "+" + (st.coins - p.coins) + " 文", "coin");
        if (st.combat && p.foes){
          st.combat.foes.forEach(function(f){
            var was = p.foes[f.uid];
            if (was != null && f.hp < was){
              var card = r.querySelector('.v2-foe[data-v="' + f.uid + '"]');
              floatNum(card, "−" + (was - f.hp), "foe");
              if (!calm) pulse(card, "hit", 450);
            }
          });
        }
      }
      var foes = {};
      if (st.combat) st.combat.foes.forEach(function(f){ foes[f.uid] = f.hp; });
      var crewP = {}; E.crew(st).forEach(function(m){ crewP[m.cid] = { hp:m.hp, mind:m.mind }; });
      ui.prev = { run:st.runId, hp:st.hp, mind:st.mind, coins:st.coins, foes:foes, crew:crewP };
    }
  }
  function go(s){ screen = s; ui.modal = null; render(); try { window.scrollTo(0, 0); } catch (e){} }

  /* ---------- 霧的邊緣（大廳） ---------- */
  function lobbyHtml(){
    var meta = E.metaGet(null), clues = 0, i;
    for (i = 1; i <= 7; i++) if (meta.clues[i]) clues++;
    var rope = E.ropeLeft({ dev:false });
    var ends = Object.keys(D.ENDINGS).filter(function(k){ return meta.ends[k]; });
    var sv = loadSave();
    var acct = acctLine();
    var dots = "";
    for (i = 1; i <= 7; i++) dots += '<span class="v2-dot' + (meta.clues[i] ? " on" : "") + '"></span>';
    return '<div class="v2-wrap v2-lobby">' +
      '<div class="v2-hero">' + img(art("cover"), "v2-hero-img") +
        '<button type="button" class="v2-acct" data-a="account">' + acct + '</button>' +
        '<div class="v2-hero-txt"><div class="v2-kick">迴響大陸</div><h1>霧的邊緣</h1><p>霧是從遺憾裡長出來的「憶」。</p></div></div>' +
      '<div class="v2-grid3">' +
        '<div class="v2-pn v2-pad"><div class="v2-kick">旅人手記 · 跨局</div><div class="v2-big">渡口線索 ' + clues + ' / 7</div><div class="v2-dots">' + dots + '</div>' +
          '<p class="v2-note">' + (clues >= 4 ? "已達 4 條：第三段的填充空位會響起雨聲。" : "線索跨局保留。湊滿 4 條，第三段會聽見雨聲。") + '</p></div>' +
        '<div class="v2-pn v2-pad"><div class="v2-kick">渡繩 · 新手保護</div><div class="v2-big">剩 ' + rope + ' / 3 次</div>' +
          '<p class="v2-note">第一段心神歸零時自動發動：心神回到上限三成、沉溺 +1，該場沒有獎勵。帳號層級，跨局計算。</p></div>' +
        '<div class="v2-pn v2-pad"><div class="v2-kick">殘響圖鑑</div><div class="v2-big">結局 ' + ends.length + ' / ' + Object.keys(D.ENDINGS).length + '</div>' +
          '<p class="v2-note">' + (ends.length ? ends.map(function(k){ return D.ENDINGS[k].title; }).slice(0, 4).join(" · ") + " 已收錄。" : "還沒有收錄任何結局。") +
          (meta.ends.truewake ? " 真結局「叫醒江萊」已解鎖。" : " 真結局「叫醒江萊」尚未解鎖。") + '</p></div>' +
      '</div>' +
      '<button type="button" class="v2-door" data-a="newgame"><svg width="40" height="46" viewBox="0 0 40 46" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 44V20a16 16 0 0 1 32 0v24z"/><path d="M12 44V22a8 8 0 0 1 16 0v22"/><path d="M20 14v30"/></svg>' +
        '<span class="v2-door-t">入霧之門</span><span class="v2-door-s">新的一局 · 16 幕</span></button>' +
      (sv ? '<button type="button" class="v2-continue" data-a="continue">上一局存檔：第 ' + sv.act + ' 幕' + (sv.regions && sv.regions.filter(Boolean).length ? " · " + D.REGIONS[sv.regions.filter(Boolean).slice(-1)[0]].name : "") + '（繼續）</button>' : "") +
      '<div class="v2-grid3">' +
        card("rules", "書中規矩", "d20＋屬性修正＋熟練 ≥ 難度。優勢取高、劣勢取低。四種打法與防禦速查。") +
        card("tavern", "他界之門 · 酒館委託", "找貓、採藥、史萊姆、送信。酒館規則與美術維持原樣，不套用新戰鬥。", "green") +
        card("travelers", "旅人檔案", "多個角色存檔、本機與雲端並存，沿用現有存檔格式。") +
        card("box", "封存之匣", "已解開地區的餘響與獎勵道具紀錄。") +
        card("history", "遊玩紀錄", "每局的路線、地區結果與結局。") +
        card("account", "帳號與同步", "登入、登出、雲端同步與 BYOK 說書人設定，沿用現有帳號系統。") +
      '</div>' +
      '<p class="v2-foot"><button type="button" class="v2-link" data-a="classic">舊版介面（封存）</button> · ' + esc(typeof GAME_VERSION !== "undefined" ? GAME_VERSION : "") + ' · 新版 v64</p>' +
    '</div>';
  }
  function card(a, t, d, tone){ return '<button type="button" class="v2-pn v2-card' + (tone ? " " + tone : "") + '" data-a="' + a + '"><span class="v2-card-t">' + t + '</span><span class="v2-note">' + d + '</span></button>'; }
  function acctLine(){
    var s = null;
    try { s = (typeof CloudSync !== "undefined" && CloudSync) ? CloudSync.status() : null; } catch (e){}
    var who = "旅人帳號", sub = "未登入 · 僅本機";
    if (s && s.user){ who = (s.user.email || "旅人") ; sub = s.state === "synced" || s.lastSyncAt ? "雲端同步完成" : "已登入"; }
    else if (s && !s.available) sub = "僅本機";
    return '<span class="v2-acct-ic">' + esc(who.charAt(0)) + '</span><span class="v2-acct-t"><b>' + esc(who) + '</b><span>' + esc(sub) + '</span></span>';
  }

  /* ---------- 開發者快捷列（?dev=1） ---------- */
  function devBarHtml(){
    return '<div class="v2-dev" role="toolbar" aria-label="開發者快捷列"><span class="v2-dev-tag">DEV</span>' +
      ['quick:一鍵開局','jump:跳到第 N 幕','fight:直接開戰','coins:文 +10','clues:手記全開','fixd20:擲骰固定','heal:回滿'].map(function(x){
        var p = x.split(":"); return '<button type="button" class="v2-btn sm" data-a="dev" data-v="' + p[0] + '">' + p[1] + '</button>'; }).join("") +
      '<span class="v2-dev-note">?dev=1 才顯示 · 開發者局不寫圖鑑與史冊 · 右下角保留「Dev 工具」</span></div>';
  }
  function devAction(v){
    if (v === "quick"){
      var idn = D.IDENTITIES[Math.floor(Math.random() * D.IDENTITIES.length)];
      st = E.newRun({ identity:idn.id, gender:Math.random() < 0.5 ? "m" : "f", dev:true, answers:{ q1:"c", q2:"d", q3:"d" } });
      E.nextAct(st); ui = freshUi(); go("play"); save(); return;
    }
    if (!st){ toastMsg("先開一局。"); return; }
    st.dev = true;
    if (v === "jump"){
      var n = parseInt(window.prompt("跳到第幾幕？（2～16）", String(Math.min(16, st.act + 1))) || "", 10);
      if (!(n >= 2 && n <= 16)) return;
      for (var s = 0; s < 3; s++) if (!st.regions[s] && n > [3,7,12][s]) st.regions[s] = D.SEGMENTS[s].pair[0];
      if (n > 5 && !st.echo.call) st.echo.call = "阿嬤";
      st.combat = null; st.act = n - 1; E.nextAct(st);
    } else if (v === "fight"){
      var rid = st.regions[E.seg(st)] || D.SEGMENTS[E.seg(st)].pair[0];
      st.regions[E.seg(st)] = rid;
      E.startCombat(st, D.REGIONS[rid].fight, { kind:"region", region:rid });
    } else if (v === "coins"){ st.coins += 10; }
    else if (v === "clues"){ for (var i = 1; i <= 7; i++) st.runClues[i] = true; }
    else if (v === "fixd20"){
      var d = parseInt(window.prompt("之後每次 d20 固定為幾？（1～20，0＝取消）", "15") || "0", 10);
      st.devD20 = d > 0 && d <= 20 ? d : 0; st.devD20Sticky = !!st.devD20;
    } else if (v === "heal"){ st.hp = st.maxHp; st.mind = st.maxMind; }
    if (screen !== "play") screen = "play";
    save(); render();
  }

  /* ---------- 建角 ---------- */
  function newDraft(){
    var t = null;
    try { t = typeof activeTraveler === "function" ? activeTraveler(loadMeta()) : null; } catch (e){}
    return { identity:"student", gender:"m", answers:{}, name:t && t.name ? t.name : "", run:null, crew:[] };
  }
  function draftRun(){
    if (!draft.run) return null;
    var keep = draft.run;
    var r = E.newRun({ identity:draft.identity, gender:draft.gender, answers:draft.answers, seal:keep.seal, crossing:keep.crossing, seed:keep.seed, name:draft.name });
    return r;
  }
  function createHtml(){
    var idn = E.identity(draft.identity), ws = E.sealWeights(draft.answers), tot = ws.reduce(function(a, b){ return a + b.w; }, 0);
    var run = draft.run, sealObj = run ? E.seal(run.seal) : null, cr = run ? D.CROSSINGS.filter(function(c){ return c.id === run.crossing; })[0] : null;
    var answered = D.SOUL_QUESTIONS.every(function(q){ return draft.answers[q.id]; });
    var step = run ? (draft.name ? 5 : 4) : (answered ? 3 : (Object.keys(draft.answers).length ? 2 : 1));
    var steps = ["形象","靈魂三問","抽心印","穿越","名字"].map(function(s, i){ return '<span class="v2-chip' + (i < step ? " on" : "") + '">' + (i + 1) + " " + s + '</span>'; }).join("");
    var ids = D.IDENTITIES.map(function(x){
      var on = x.id === draft.identity;
      return '<button type="button" class="v2-pn v2-idcard' + (on ? " on" : "") + '" data-a="identity" data-v="' + x.id + '" aria-pressed="' + on + '">' +
        img(art("char", x.id), "v2-idimg", x.name) + '<span>' + x.name + '</span></button>';
    }).join("");
    var qs = D.SOUL_QUESTIONS.map(function(q){
      return '<div class="v2-q"><div class="v2-q-t">' + q.title + '</div><div class="v2-opts">' +
        q.options.map(function(o){ var on = draft.answers[q.id] === o.id;
          return '<button type="button" class="v2-opt' + (on ? " on" : "") + '" data-a="answer" data-q="' + q.id + '" data-v="' + o.id + '" aria-pressed="' + on + '">' + o.label + '</button>'; }).join("") +
        '</div></div>';
    }).join("");
    var stats = D.ATTRS.map(function(a){ var v = idn.stats[a]; return '<div class="v2-stat"><span>' + a + '</span><b>' + v + '</b><span>' + sign(E.mod(v)) + '</span></div>'; }).join("");
    var bars = ws.map(function(w){ var p = Math.round(w.w / tot * 100);
      return '<div class="v2-wbar"><span class="v2-wbar-n">' + w.name + '</span><span class="v2-track"><span style="width:' + p + '%"></span></span><span class="v2-wbar-v">' + w.score + ' · ' + p + '%</span></div>'; }).join("");
    var defv = 10 + E.mod(idn.stats["敏"]);
    return '<div class="v2-wrap">' +
      '<div class="v2-row"><button type="button" class="v2-btn" data-a="lobby">← 回到霧的邊緣</button><span class="v2-flex"></span><div class="v2-chips">' + steps + '</div></div>' +
      '<div><div class="v2-kick">第 1 幕 · 開場</div><h1 class="v2-h1">只要點選，不用分配點數</h1></div>' +
      '<div class="v2-split">' +
        '<div class="v2-main">' +
          '<div class="v2-kick">一、選形象（身分決定屬性與熟練）</div>' +
          '<div class="v2-idgrid">' + ids + '</div>' +
          '<div class="v2-row"><span class="v2-flex"></span><button type="button" class="v2-opt' + (draft.gender === "m" ? " on" : "") + '" data-a="gender" data-v="m">男款</button><button type="button" class="v2-opt' + (draft.gender === "f" ? " on" : "") + '" data-a="gender" data-v="f">女款</button></div>' +
          '<div class="v2-kick">二、靈魂三問（像心理測驗，不必承認有遺憾）</div>' +
          '<div class="v2-pn v2-pad">' + qs + '</div>' +
          crewDraftHtml() +
        '</div>' +
        '<div class="v2-side">' +
          '<div class="v2-pn v2-pad"><div class="v2-kick">角色卡</div><div class="v2-h2">' + idn.name + ' · ' + esc(draft.name || idn.names[draft.gender]) + '</div>' +
            '<div class="v2-stats">' + stats + '</div>' +
            '<div class="v2-sheet">' +
              '<div>防禦 <b>' + defv + '</b>（10＋敏捷修正 ' + sign(E.mod(idn.stats["敏"])) + '）</div>' +
              '<div>熟練 <b class="gold">' + idn.prof.join("、") + '</b>（判定 +2）</div>' +
              '<div>特長 <b>' + idn.perk.name + '</b>：' + idn.perk.desc + '</div>' +
              '<div class="v2-mute">體力 20 · 心神 20（數值待平衡）</div></div></div>' +
          '<div class="v2-kick">三、抽一張心印（權重＝得分＋1）</div>' +
          '<div class="v2-pn v2-pad">' + bars + '</div>' +
          (sealObj ? '<div class="v2-seal"><div class="v2-kick">抽到的心印</div><div class="v2-seal-n">' + sealObj.name + '</div><div class="v2-seal-q">' + sealObj.quote + '</div><div class="v2-seal-a">能力：' + sealObj.ability + '</div></div>'
            : '<button type="button" class="v2-btn wide" data-a="draw"' + (answered ? "" : " disabled") + '>' + (answered ? "抽一張心印" : "先回答靈魂三問") + '</button>') +
          (run ? '<div class="v2-pn v2-pad v2-sheet"><div>四、隨機穿越：<b>' + cr.name + '</b> · 初始道具〈' + cr.item + '〉</div>' +
            '<label class="v2-namerow">五、名字：<input id="v2-name" class="v2-input" maxlength="12" placeholder="留白＝' + esc(idn.names[draft.gender]) + '"></label></div>' +
            '<button type="button" class="v2-primary" data-a="enter">踏入白霧</button>' : "") +
        '</div>' +
      '</div></div>';
  }

  /* ---------- 三人隊伍：建角時加入隊友 ---------- */
  function crewDraftHtml(){
    var list = draft.crew || [];
    var cards = list.map(function(m, i){
      var idn = E.identity(m.identity), g = m.gender === "f" ? "f" : "m";
      return '<div class="v2-pn v2-crewc">' + img(art("char", idn.id), "v2-crewc-img", idn.name) +
        '<div class="v2-crewc-b"><div class="v2-row"><b>隊友 ' + (i + 1) + ' · ' + idn.name + '</b><span class="v2-flex"></span>' +
          '<button type="button" class="v2-btn sm ghost" data-a="crewdel" data-v="' + i + '" aria-label="移除隊友 ' + (i + 1) + '">移除</button></div>' +
        '<div class="v2-row v2-crewc-row"><button type="button" class="v2-btn sm" data-a="crewid" data-v="' + i + ':-1" aria-label="上一個身分">‹</button>' +
          '<span class="v2-crewc-id">' + idn.name + '</span><button type="button" class="v2-btn sm" data-a="crewid" data-v="' + i + ':1" aria-label="下一個身分">›</button>' +
          '<button type="button" class="v2-opt sm' + (g === "m" ? " on" : "") + '" data-a="crewg" data-v="' + i + ':m">男</button><button type="button" class="v2-opt sm' + (g === "f" ? " on" : "") + '" data-a="crewg" data-v="' + i + ':f">女</button></div>' +
        '<div class="v2-row v2-crewc-row"><span class="v2-mute">操作：</span>' +
          '<button type="button" class="v2-opt sm' + (m.ctrl !== "manual" ? " on" : "") + '" data-a="crewc" data-v="' + i + ':ai">AI 自動</button>' +
          '<button type="button" class="v2-opt sm' + (m.ctrl === "manual" ? " on" : "") + '" data-a="crewc" data-v="' + i + ':manual">玩家手動</button></div>' +
        '<input id="v2-cname-' + i + '" class="v2-input" maxlength="12" placeholder="名字（留白＝' + esc(idn.names[g]) + '）">' +
        '<div class="v2-note">熟練 ' + idn.prof.join("、") + ' · 特長 ' + idn.perk.name + '</div></div></div>';
    }).join("");
    return '<div class="v2-kick">三、隊伍（可選）：最多再帶 2 名隊友</div>' +
      '<div class="v2-pn v2-pad v2-crewd"><p class="v2-note">隊友和你一樣有屬性、熟練與體力、心神，可以替隊伍擲判定、在戰鬥中輪流行動。' +
      '「AI 自動」由電腦替他做選擇；「玩家手動」輪到他時由你（或旁邊的朋友）操作。人數多時憶獸的執念也會變多。</p>' +
      cards + (list.length < 2 ? '<button type="button" class="v2-btn wide" data-a="crewadd">＋ 新增隊友（' + list.length + ' / 2）</button>' : "") + '</div>';
  }
  function memberCard(m){
    var idn = E.identity(m.identity);
    return '<div class="v2-mate' + (m.down ? " down" : "") + '">' + img(art("char", m.identity), "v2-mate-img", m.name) +
      '<div class="v2-mate-b"><div><b>' + esc(m.name) + '</b> · ' + idn.name + (m.down ? ' <span class="v2-tag warn">倒下</span>' : "") + '</div>' +
      '<span class="v2-mini"><i>體力</i>' + track("hp", m.hp, m.hp, m.maxHp) + '<em>' + m.hp + '</em></span>' +
      '<span class="v2-mini"><i>心神</i>' + track("mind", m.mind, m.mind, m.maxMind) + '<em>' + m.mind + '</em></span>' +
      '<div class="v2-row v2-mate-ctl"><button type="button" class="v2-opt sm' + (m.ctrl !== "manual" ? " on" : "") + '" data-a="ctrl" data-v="' + m.cid + ':ai">AI</button>' +
        '<button type="button" class="v2-opt sm' + (m.ctrl === "manual" ? " on" : "") + '" data-a="ctrl" data-v="' + m.cid + ':manual">手動</button>' +
        '<span class="v2-mute">熟練 ' + m.prof.join("、") + '</span></div></div></div>';
  }
  /* 由誰出手：非戰鬥的判定 */
  function actorBar(opts){
    var crew = E.crew(st);
    if (!crew.length) return "";
    var curA = st.actor || "lead";
    function chip(v, label, dis){ var on = curA === v; return '<button type="button" class="v2-opt sm' + (on ? " on" : "") + '" data-a="actor" data-v="' + v + '" aria-pressed="' + on + '"' + (dis ? " disabled" : "") + '>' + label + '</button>'; }
    var tips = "";
    if (opts && opts.length){
      tips = crew.filter(function(m){ return m.ctrl === "ai" && !m.down; }).map(function(m){
        var best = null;
        opts.forEach(function(o){ if (o.done) return; var v = E.bonusOf(st, m, o); if (!best || v > best.v) best = { v:v, o:o }; });
        if (!best || best.v < 1) return "";
        return '<div class="v2-aitip"><span class="v2-tag">AI</span> ' + esc(m.name) + '：「' + esc(best.o.say || "這個交給我。") + '」' +
          '<button type="button" class="v2-btn sm" data-a="aido" data-v="' + m.cid + '|' + esc(best.o.act) + '">交給' + esc(m.name) + '（' + sign(best.v) + '）</button></div>';
      }).join("");
    }
    return '<div class="v2-pn v2-actorbar"><span class="v2-kick">由誰出手</span>' + chip("lead", "你自己") + chip("auto", "自動：加值最高的人") +
      crew.map(function(m){ return chip(m.cid, esc(m.name) + (m.ctrl === "ai" ? "（AI）" : "（手動）"), m.down); }).join("") + tips + '</div>';
  }

  /* ---------- 遊玩畫面 ---------- */
  function topbarHtml(){
    var party = st.party.map(function(p){ return D.TRAVELERS[p.id].name; });
    return '<div class="v2-top" role="status">' +
      '<b>幕 ' + Math.min(st.act, 16) + ' / 16</b>' +
      bar("體力", st.hp, st.maxHp, "hp") + bar("心神", st.mind, st.maxMind, "mind") +
      '<span>防禦 <b>' + E.defense(st) + '</b></span><span class="gold v2-coins">● ' + st.coins + ' 文</span>' +
      '<span>渡繩 ' + E.ropeLeft(st) + '</span>' +
      (party.length ? '<span class="v2-mute">同行：' + party.join("、") + '</span>' : "") +
      (st.dev ? '<span class="v2-devmark">DEV 局</span>' : "") +
      '<span class="v2-flex"></span>' +
      ['sheet:角色卡','pack:背包','journal:旅人手記','route:旅程','log:日誌'].map(function(x){ var p = x.split(":"); return '<button type="button" class="v2-btn sm" data-a="modal" data-v="' + p[0] + '">' + p[1] + '</button>'; }).join("") +
      '<button type="button" class="v2-btn sm ghost" data-a="tolobby">回大廳</button></div>';
  }
  function bar(label, v, max, cls){
    var prev = ui.prev && ui.prev[cls] != null ? ui.prev[cls] : v;
    return '<span class="v2-bar" data-bar="' + cls + '"><span>' + label + '</span>' + track(cls, prev, v, max) + '<span class="v2-num">' + v + '/' + max + '</span></span>';
  }
  /* 生命條：先畫上一次的寬度，畫面出來後再動到新寬度；扣血時後面留一條慢慢退的殘影 */
  function track(cls, from, to, max){
    return '<span class="v2-track ' + cls + '"><i class="v2-ghost" style="width:' + pct(Math.max(from, to), max) + '%" data-to="' + pct(to, max) + '"></i>' +
      '<span class="v2-fill" style="width:' + pct(from, max) + '%" data-to="' + pct(to, max) + '"></span></span>';
  }
  function playHtml(){
    if (!st) return lobbyHtml();
    if (st.ending) { screen = "end"; return endHtml(); }
    var sc = st.scene || {}, main = "";
    if (st.combat) main = combatHtml();
    else if (sc.type === "fork") main = forkHtml(sc);
    else if (sc.type === "explore") main = exploreHtml(sc);
    else if (sc.type === "regionFight") main = regionFightHtml(sc);
    else if (sc.type === "filler") main = fillerHtml(sc);
    else if (sc.type === "ferry") main = ferryHtml(sc);
    else if (sc.type === "echo") main = echoHtml(sc);
    else main = '<div class="v2-pn v2-pad">霧散開了一點。<div class="v2-actions"><button type="button" class="v2-primary" data-a="next">繼續</button></div></div>';
    return topbarHtml() + '<div class="v2-wrap v2-play"><div class="v2-split"><div class="v2-main">' + main + '</div><div class="v2-side">' + sideHtml() + '</div></div></div>';
  }

  function sideHtml(){
    var idn = E.identity(st.identity), sl = E.seal(st.seal);
    var rid = st.regions[E.seg(st)];
    var clues = rid ? (st.clues[rid] || []) : [];
    var items = Object.keys(st.inv).map(function(k){ var it = D.ITEMS[k] || {}; return '<div>' + esc(k) + (st.inv[k] > 1 ? " ×" + st.inv[k] : "") + (it.reward && st.used[k] ? ' <span class="v2-mute">（已用）</span>' : "") + ' <span class="v2-mute">' + esc(it.desc || "") + '</span></div>'; }).join("");
    return '<div class="v2-pn v2-pad v2-me">' + img(art("char", st.identity), "v2-me-img", st.name) +
        '<div class="v2-sheet"><b class="v2-me-n">' + esc(st.name) + '</b> · ' + idn.name + '<br>心印〈' + sl.name + '〉<br>熟練：' + st.prof.join("、") + '</div></div>' +
      (rid ? '<div class="v2-pn v2-pad"><div class="v2-kick">本地區線索</div><div class="v2-list">' +
        (clues.length ? clues.map(function(c){ return '<div class="v2-li"><span>' + esc(c) + '</span><span class="v2-tag">可引用</span></div>'; }).join("") : '<div class="v2-mute">還沒有找到線索。</div>') +
        (st.memItems.length ? '<div class="v2-li"><span>記憶物件：' + st.memItems.join("、") + '</span><span class="v2-tag">會褪色</span></div>' : "") +
        '</div><p class="v2-note">戰鬥中引用線索，判定有優勢；引用自己的記憶會花 1 點心神' + (idn.perk.id === "sketch" ? "（描摹免除）" : "（畫家的描摹免除）") + '。</p></div>' : "") +
      (E.crew(st).length ? '<div class="v2-pn v2-pad"><div class="v2-kick">隊伍（' + (E.crew(st).length + 1) + ' 人）</div>' + E.crew(st).map(memberCard).join("") +
        '<p class="v2-note">AI／手動可以隨時切換。</p></div>' : "") +
      '<div class="v2-pn v2-pad"><div class="v2-kick">背包</div><div class="v2-list v2-sheet">' + (items || '<div class="v2-mute">空的。</div>') + '</div></div>' +
      '<div class="v2-pn v2-pad"><div class="v2-kick">同行旅人</div>' +
        (st.party.length ? st.party.map(function(p){ var T = D.TRAVELERS[p.id]; return '<div class="v2-sheet"><b>' + T.name + '</b> · ' + T.title + '<br><span class="v2-mute">' + T.role + '：' + T.perk + '</span></div>'; }).join("")
          : '<p class="v2-note">尚無。填充空位擲 d20 ≥ 15 遇到旅人，再擲 ≥ 10 同行（最多兩位）。</p>') + '</div>';
  }

  function checkCard(r){
    if (!r || !r.label) return "";
    var dice = r.rolls && r.rolls.length > 1 ? 'd20（' + (r.adv ? "優勢" : "劣勢") + ' ' + r.rolls.join("、") + '）<b>' + r.nat + '</b>' : 'd20 <b>' + r.nat + '</b>';
    var fresh = r !== ui.lastShownCheck;
    ui.lastShownCheck = r;
    var crit = r.nat === 20 ? " crit" : (r.nat === 1 ? " fumble" : "");
    return '<div class="v2-pn v2-check ' + (r.ok ? "ok" : "bad") + crit + (fresh ? " fresh" : "") + '"><div class="v2-die" data-final="' + r.nat + '"' + (fresh ? ' data-roll="1"' : "") + '><span>' + r.nat + '</span></div><div class="v2-check-t">' +
      '<div><b>' + esc(r.label) + '</b> · 難度 ' + r.dc + '</div>' +
      '<div class="v2-mute2">' + dice + ' ' + (r.mods || []).map(function(m){ return "＋ " + esc(m.l) + " " + sign(m.v); }).join(" ") +
      ' ＝ <b class="' + (r.ok ? "ok" : "bad") + '">' + r.total + (r.ok ? " 成功" : " 失敗") + '</b></div>' +
      (r.notes && r.notes.length ? '<div class="v2-mute">' + esc(r.notes.join("、")) + '</div>' : "") + '</div></div>';
  }
  function band(bg, chipL, chipR, kick, title){
    return '<div class="v2-band">' + img(bg, "v2-band-img") + '<div class="v2-band-fade"></div>' +
      (chipL ? '<div class="v2-band-l">' + chipL + '</div>' : "") + (chipR ? '<div class="v2-band-r">' + chipR + '</div>' : "") +
      '<div class="v2-band-b"><div class="v2-kick">' + kick + '</div><div class="v2-band-t">' + title + '</div></div></div>';
  }
  function feedHtml(){
    var f = (st.feed || []).filter(function(x){ return x.kind !== "dice" && x.kind !== "act"; });
    if (!f.length) return "";
    return '<div class="v2-pn v2-pad v2-feed">' + f.slice(-8).map(function(x){ return '<p class="lk-' + x.kind + '">' + esc(fill(x.text)) + '</p>'; }).join("") + '</div>';
  }
  var SEG_NAME = ["第一段","第二段","第三段"];

  /* 岔路 */
  function routeStrip(){
    var cells = "";
    for (var i = 1; i <= 16; i++){
      var a = D.ACTS[i], cls = a.kind, lab = a.label;
      if (a.kind === "regionA" || a.kind === "regionB"){ var rid = st.regions[a.seg]; lab = rid ? D.REGIONS[rid].name.slice(0, 2) : (a.kind === "regionA" ? "岔路" : "地區"); }
      if (a.kind === "filler" && st.fillers[i]) lab = (D.FILLERS[st.fillers[i]] || {}).name || ({ ferry:"渡口", rain:"雨聲", traveler:"旅人", tchoice:"抉擇" })[st.fillers[i]] || lab;
      cells += '<div class="v2-act k-' + cls + (i === st.act ? " now" : "") + (i < st.act ? " past" : "") + '">' + i + '<br>' + esc(lab) + '</div>';
    }
    var done = st.regions.filter(Boolean).map(function(r, i){ return SEG_NAME[i] + "：" + D.REGIONS[r].name + " · <b class='gold'>" + resName(st.results[r]) + "</b>"; }).join("　");
    return '<div class="v2-pn v2-pad"><div class="v2-acts">' + cells + '</div>' +
      '<div class="v2-legend"><span><i class="k-filler"></i>填充事件（營火、陷阱、商人、遭遇戰、拾獲、委託、旅人、渡口）</span><span><i class="k-regionA"></i>地區（玩家選，各佔 2 幕）</span><span><i class="k-echo"></i>自己的迴響（收束點：長休全滿、無致命判定）</span></div>' +
      (done ? '<div class="v2-sheet">' + done + (st.echo.call ? "　· 第 5 幕看見：稱呼「" + esc(E.callName(st)) + "」" : "") + '</div>' : "") + '</div>';
  }
  function resName(r){ return ({ unlock:"解開", beaten:"打倒", skip:"沒有幫", help:(st && st.ending ? "沒走完" : "進行中"), lost:"輸了", fled:"逃出" })[r] || (st && st.ending ? "沒走完" : "進行中"); }
  function forkHtml(sc){
    var S = D.SEGMENTS[sc.seg];
    var bato = st.party.some(function(p){ return p.id === "bato"; });
    return '<div class="v2-kick">旅程總覽</div><h1 class="v2-h1">16 幕：主線固定，隨機只填空位</h1>' + routeStrip() +
      '<div><div class="v2-kick">第 ' + st.act + ' 幕 · 岔路</div><h2 class="v2-h2">' + S.title + '</h2><p class="v2-note">' + S.theme + '</p></div>' +
      (bato ? '<div class="v2-pn v2-pad v2-sheet">巴托捏著鑰匙說：「左邊那裡的人，是在等一個不會來的人；右邊那裡的人，是怕自己走不出去。」</div>' : "") +
      '<div class="v2-fork">' + S.pair.map(function(rid){
        var R = D.REGIONS[rid];
        return '<div class="v2-pn v2-forkcard">' + img(art("bg", R.art), "v2-fork-img") + '<div class="v2-pad">' +
          '<div class="v2-kick">' + D.REACTIONS[R.reaction].name + '</div><div class="v2-h2">' + R.name + '<span class="v2-sub">' + R.sub + '</span></div>' +
          '<p>' + R.surface + '。' + R.hint + '</p>' + (R.rule ? '<div class="v2-note">' + R.rule + '</div>' : "") +
          '<button type="button" class="v2-btn wide" data-a="region" data-v="' + rid + '">走向' + R.name + '</button></div></div>';
      }).join("") + '</div>';
  }

  /* 地區探索 */
  function exploreHtml(sc){
    var R = D.REGIONS[sc.region];
    var spots = R.spots.map(function(sp){
      var done = st.spotsDone[R.id + ":" + sp.id] && !sp.inn;
      var hint = sp.inn ? ("已過 " + st.nights + " 個眠燈") : sp.hint;
      return '<button type="button" class="v2-spot' + (done ? " done" : "") + '" data-a="spot" data-v="' + sp.id + '"' + (done || sc.pending ? " disabled" : "") + '><b>' + sp.name + '</b><span>' + (done ? "已看過" : esc(hint)) + '</span>' +
        (sp.skill ? '<span class="v2-tag">' + sp.skill + ' · 難度 ' + sp.dc + '</span>' : (sp.fight ? '<span class="v2-tag warn">可能遇敵</span>' : "")) + '</button>';
    }).join("");
    var pend = sc.pending ? '<div class="v2-pn v2-pad v2-warnbox"><b>金冠慶典：</b>失敗了。這座城允許你「改寫」這一刻（改寫 ' + st.rewrites + ' 次，第三次城會遞出金冠）。' +
      '<div class="v2-actions"><button type="button" class="v2-btn" data-a="rewrite" data-v="1">改寫，重擲一次</button><button type="button" class="v2-btn" data-a="rewrite" data-v="0">接受這個結果</button></div></div>' : "";
    var settle = st.flags.settleOffer ? '<div class="v2-pn v2-pad v2-warnbox">第三個眠燈。旅店老闆替你留了一把鑰匙。<div class="v2-actions"><button type="button" class="v2-btn" data-a="settle" data-v="1">留下來（提早結束 · 安頓）</button><button type="button" class="v2-btn" data-a="settle" data-v="0">把鑰匙放回櫃台</button></div></div>' : "";
    var crown = st.flags.crownOffer ? crownOfferHtml() : "";
    var leave = ui.leave ? '<div class="v2-pn v2-pad v2-goldbox"><p>' + R.leave.text + '</p><div class="v2-actions"><button type="button" class="v2-primary" data-a="leave" data-v="1">' + R.leave.help + '</button><button type="button" class="v2-btn" data-a="leave" data-v="0">' + R.leave.skip + '</button></div><p class="v2-note">要不要幫地區主人，由你決定。不幫不懲罰：找到出口就能離開，主人繼續留在迴響裡。</p></div>' : "";
    return band(art("bg", R.art), '◆ ' + SEG_NAME[R.seg] + ' · ' + R.name + '｜' + R.sub + ' · ' + D.REACTIONS[R.reaction].name, "自由探索 · 每處一次", "第 " + st.act + " 幕 · 探索", R.surface) +
      '<div class="v2-pn v2-pad v2-prose">' + R.intro + (R.rule ? '<div class="v2-note">地區規則：' + R.rule + '</div>' : "") + '</div>' +
      (ui.lastCheck ? checkCard(ui.lastCheck) : "") + feedHtml() + pend + settle + crown +
      actorBar(R.spots.filter(function(sp){ return sp.skill && !sc.pending; }).map(function(sp){
        return { skill:sp.skill, done:!!st.spotsDone[R.id + ":" + sp.id], act:"spot:" + sp.id, say:"我去看看〈" + sp.name + "〉，" + sp.skill + "我比較在行。" }; })) +
      '<div class="v2-kick">去哪裡看看？</div><div class="v2-spots">' + spots + '</div>' +
      (ui.leave ? leave : '<button type="button" class="v2-spot v2-leave" data-a="preleave"' + (sc.pending ? " disabled" : "") + '><b>準備離開</b><span class="gold">' + esc(R.leave.text.split("。")[0]) + ' →</span></button>') +
      '<form class="v2-pn v2-free" data-a="free"><input class="v2-input" id="v2-free" maxlength="60" placeholder="也可以自己寫：你想怎麼做？（剩 ' + (2 - sc.free) + ' 次）"' + (sc.free >= 2 ? " disabled" : "") + '><button type="submit" class="v2-btn"' + (sc.free >= 2 ? " disabled" : "") + '>行動</button></form>';
  }
  function crownOfferHtml(){
    return '<div class="v2-pn v2-pad v2-goldbox">城把金冠遞給你：「留下來，在這裡你永遠不會失敗。」<div class="v2-actions"><button type="button" class="v2-btn" data-a="crown" data-v="1">接過金冠（提早結束）</button><button type="button" class="v2-primary" data-a="crown" data-v="0">推回去</button></div></div>';
  }

  /* 地區第二幕：頭目戰前 */
  function regionFightHtml(sc){
    var R = D.REGIONS[sc.region];
    return band(art("bg", R.art), '◆ ' + R.name + '｜' + R.sub, R.owner, "第 " + st.act + " 幕 · 地區", R.surface) +
      (ui.lastCheck ? checkCard(ui.lastCheck) : "") + feedHtml() +
      (sc.pre === "climb" ? actorBar() : "") +
      '<div class="v2-pn v2-pad v2-prose">' + (sc.pre === "climb" ? "你抱著書往上爬。樓梯判定次數＝1＋本局累積的「逃避」（目前 " + st.reactions.evade + "）。失敗扣 1d4 體力，照樣往上。" : R.fightIntro) + '</div>' +
      '<div class="v2-actions">' + (sc.pre === "climb" ? '<button type="button" class="v2-primary" data-a="climb">爬上塔</button>' : '<button type="button" class="v2-primary" data-a="bossfight">面對</button>') + '</div>' +
      '<details class="v2-pn v2-pad v2-hint"><summary>不知道怎麼解開？</summary><p>' + R.unlock + '。線索都藏在第一幕的探索裡。用「打」硬打倒也能過，但地區不會解開。</p></details>';
  }

  /* 回合制戰鬥 */
  function combatHtml(){
    var c = st.combat, B = E.bossOf(c);
    var title = c.kind === "own" ? "自己的迴響 · 最後一戰" : (c.kind === "region" ? D.REGIONS[c.region].name + " · 地區戰" : "遭遇戰");
    if (!ui.target || !c.foes.some(function(f){ return f.uid === ui.target && f.hp > 0 && !f.hidden; })){
      var tg = E.targetable(c); ui.target = tg.length ? (tg.filter(function(f){ return f.boss; })[0] || tg[0]).uid : null;
    }
    var foes = c.foes.map(function(f){
      var F = D.FOES[f.id], down = f.hp <= 0, chips = [];
      if (f.seen) chips.push("已看穿"); if (f.calm) chips.push("安靜"); if (f.hidden) chips.push("退進人群"); if (f.defUp) chips.push("防禦 +" + f.defUp);
      if (f.boss) chips.push(c.kind === "own" ? "你的憶獸" : "頭目");
      if (down) chips.push("消散");
      var sprite = (typeof V2Sprites !== "undefined") ? V2Sprites.foe(f.id) : "";
      return '<button type="button" class="v2-foe v2-foe-sp' + (f.boss ? " boss" : "") + (ui.target === f.uid ? " sel" : "") + (down ? " down" : "") + (f.hidden ? " hid" : "") + (f.seen ? " seen" : "") +
        '" data-a="target" data-v="' + f.uid + '" data-name="' + esc(F.name) + '"' + (down || f.hidden ? " disabled" : "") + ' aria-label="' + esc(F.name + "，執念 " + f.hp + "/" + f.max) + '">' +
        '<span class="v2-sp-wrap">' + sprite + (ui.target === f.uid && !down ? '<span class="v2-reticle"></span>' : "") + '</span>' +
        '<span class="v2-foe-tag"><span class="v2-foe-n">' + F.name + '</span>' + track("foe", ui.prev && ui.prev.foes && ui.prev.foes[f.uid] != null ? ui.prev.foes[f.uid] : f.hp, f.hp, f.max) +
        '<span class="v2-foe-s">執念 ' + f.hp + '/' + f.max + ' · 防禦 ' + (f.def + f.defUp) + '</span><span class="v2-foe-c">' + chips.map(function(x){ return '<i>' + x + '</i>'; }).join("") + '</span></span></button>';
    }).join("");
    var heroImg = art("char", st.identity);
    var crewIn = (c.crewIds || []).map(function(id){ return E.crewById(st, id); }).filter(Boolean);
    var turnM = c.turn ? E.crewById(st, c.turn) : null;
    var mates = crewIn.map(function(m){
      var pi = art("char", m.identity);
      return '<div class="v2-hero-unit crew' + (m.guard ? " guarding" : "") + (m.down ? " down" : "") + (turnM === m && !c.over ? " turn" : "") + '" data-who="' + m.cid + '"><span class="v2-hero-frame">' +
        (pi ? img(pi, "v2-hero-pic", m.name) : '<span class="v2-hero-pic ph"></span>') + (m.guard ? '<span class="v2-guard-badge" aria-hidden="true">' + ICON.guard + '</span>' : "") +
        '<span class="v2-ctrl-badge">' + (m.ctrl === "ai" ? "AI" : "手動") + '</span></span>' +
        '<span class="v2-hero-tag"><b>' + esc(m.name) + '</b><span class="v2-mute">防禦 ' + E.defense(st, m) + (m.down ? " · 倒下" : "") + '</span>' +
        '<span class="v2-mini" data-bar="hp"><i>體</i>' + track("hp", ui.prev && ui.prev.crew && ui.prev.crew[m.cid] ? ui.prev.crew[m.cid].hp : m.hp, m.hp, m.maxHp) + '<em>' + m.hp + '</em></span>' +
        '<span class="v2-mini" data-bar="mind"><i>心</i>' + track("mind", ui.prev && ui.prev.crew && ui.prev.crew[m.cid] ? ui.prev.crew[m.cid].mind : m.mind, m.mind, m.maxMind) + '<em>' + m.mind + '</em></span></span></div>';
    }).join("");
    var hero = '<div class="v2-hero-unit' + (c.guard ? " guarding" : "") + (!c.turn && !c.over && crewIn.length ? " turn" : "") + '" id="v2-hero" data-who="lead"><span class="v2-hero-frame">' + (heroImg ? img(heroImg, "v2-hero-pic", st.name) : '<span class="v2-hero-pic ph"></span>') +
      (c.guard ? '<span class="v2-guard-badge" aria-hidden="true">' + ICON.guard + '</span>' : "") + '</span>' +
      '<span class="v2-hero-tag"><b>' + esc(st.name) + '</b><span class="v2-mute">' + E.identity(st.identity).name + ' · 防禦 ' + E.defense(st) + '</span>' +
      '<span class="v2-mini" data-bar="hp"><i>體力</i>' + track("hp", ui.prev && ui.prev.run === st.runId ? ui.prev.hp : st.hp, st.hp, st.maxHp) + '<em>' + st.hp + '</em></span>' +
      '<span class="v2-mini" data-bar="mind"><i>心神</i>' + track("mind", ui.prev && ui.prev.run === st.runId ? ui.prev.mind : st.mind, st.mind, st.maxMind) + '<em>' + st.mind + '</em></span></span></div>';
    var bgKey = c.kind === "own" ? "forest" : ((c.region && D.REGIONS[c.region]) ? D.REGIONS[c.region].art : (st.regions[E.seg(st)] ? D.REGIONS[st.regions[E.seg(st)]].art : "lake"));
    var arena = '<div class="v2-arena k-' + c.kind + (crewIn.length ? " has-party" : "") + '">' + img(art("bg", bgKey), "v2-arena-bg") + '<span class="v2-arena-fog"></span><span class="v2-arena-floor"></span>' +
      '<div class="v2-arena-hud"><span>第 ' + st.act + ' 幕 · 第 ' + c.round + ' 回合</span><b>' + title + '</b></div>' +
      '<div class="v2-arena-hero' + (crewIn.length ? " party n" + (crewIn.length + 1) : "") + '">' + hero + mates + '</div><div class="v2-arena-foes n' + c.foes.length + '">' + foes + '</div></div>';
    var over = c.over;
    var acts = over ? "" : E.actions(st).map(function(a){
      var dis = (a.id === "hit" || a.id === "see" || a.id === "talk") && !ui.target;
      return '<button type="button" class="v2-act-btn a-' + a.id + '" data-a="cact" data-v="' + a.id + '"' + (dis ? " disabled" : "") + '><span class="v2-act-ic" aria-hidden="true">' + (ICON[a.id] || "") + '</span><b>' + a.label + '</b><span>' + esc(a.sub) + '</span></button>';
    }).join("");
    var cites = E.citeOptions(st);
    var citeSel = (!over && cites.length) ? '<label class="v2-cite">引用（看穿／說有優勢）：<select id="v2-cite" class="v2-input"><option value="">不引用</option>' +
      cites.map(function(x){ return '<option value="' + esc(x.id) + '"' + (ui.cite === x.id ? " selected" : "") + '>' + esc(x.label) + (x.memory ? "（花 1 心神）" : "") + '</option>'; }).join("") + '</select></label>' : "";
    var usable = Object.keys(st.inv).filter(function(k){ var it = D.ITEMS[k]; return it && (it.use === "hp" || it.use === "mind" || it.use === "adv"); });
    var items = (!over && usable.length) ? '<div class="v2-row v2-items"><span class="v2-mute">道具（用掉這回合）：</span>' + usable.map(function(k){ return '<button type="button" class="v2-btn sm" data-a="citem" data-v="' + esc(k) + '">' + esc(k) + ' ×' + st.inv[k] + '</button>'; }).join("") + '</div>' : "";
    var rw = (!over && !c.turn && E.canRewrite(st)) ? '<label class="v2-check-row"><input type="checkbox" id="v2-rw"' + (ui.rewrite ? " checked" : "") + '> 失敗時「改寫」重擲（解開條件要求不改寫）</label>' : "";
    var cbLog = st.log.slice(-40).filter(function(l){ return l.kind === "fight" || l.kind === "foe" || l.kind === "ally" || l.kind === "dice" || l.kind === "hurt" || l.kind === "clue" || l.kind === "item"; }).slice(-12);
    var status = [];
    if (E.lookingBack(st)) status.push("回望：這一回合你所有判定都有優勢");
    if (E.calling(st)) status.push("再喚：回應它（說或看穿）有優勢");
    if (c.betray) status.push("背信：之後的「說」一律失敗");
    if (c.perched) status.push("啞鶯停在你肩上：下一次「說」有劣勢");
    if (c.rooted) status.push("纏根：防禦 −2");
    if (c.guard) status.push("防守中：防禦 +2");
    var res = over ? combatResultHtml() : "";
    return arena +
      (c.kind === "own" && !over ? '<div class="v2-pn v2-pad v2-prose">' + esc((D.ECHO[st.seal] || D.ECHO.unfinished).s3.text) + '</div>' : "") +
      (status.length ? '<div class="v2-status">' + status.map(function(s){ return '<span>' + s + '</span>'; }).join("") + '</div>' : "") +
      (function(){ var ck = (c.ev || []).filter(function(e){ return e.t === "act" && e.check && e.check.label; }).map(function(e){ return e.check; });
        return ck.length > 1 ? '<div class="v2-checks">' + ck.map(checkCard).join("") + '</div>' : (c.last ? checkCard(c.last) : ""); })() + res +
      (over ? "" : '<div class="v2-kick' + (turnM ? " v2-turnk" : "") + '">' + (turnM ? esc(turnM.name) + "的回合（手動操作）：選一個動作" : (crewIn.length ? "你的回合（之後輪到隊友）：選一個動作" : "你的回合：選一個動作")) + (ui.target ? "（目標：" + esc((c.foes.filter(function(f){ return f.uid === ui.target; })[0] || {}).name) + "，點憶獸可以換）" : "") + '</div>' +
        '<div class="v2-cacts">' + acts + '</div>' + citeSel + rw + items) +
      '<div class="v2-pn v2-pad v2-clog"><div class="v2-kick">戰鬥紀錄</div>' + cbLog.map(function(l){ return '<p class="lk-' + l.kind + '">' + esc(fill(l.text)) + '</p>'; }).join("") + '</div>' +
      (over ? "" : '<details class="v2-pn v2-pad v2-hint"><summary>四種打法速查</summary><p><b>打</b>（力／敏）扣執念，看穿過傷害 +1。<b>看穿</b>（智／感）不扣執念，每次嘗試都扣心神（執念一半以上 1d6，以下 1d4），成功後特殊能力失效。<b>說</b>（魅）還沒看穿只能安撫：成功它下一回合不行動，失敗它防禦 +2；看穿後成功扣 2 點執念。<b>逃</b>（敏）離開戰鬥，累積「逃避」。只靠說而不打不看穿，第三次說它會爆發；安撫成功的下一回合就打，會變成背信。</p></details>');
  }
  /* 動作圖示：拳印、眼睛、嘴巴、逃跑、盾牌、鈴、轉身、停留 */
  var ICON = {
    hit:'<svg viewBox="0 0 48 48"><path d="M10 20 C12 12 22 10 32 11 C40 12 42 18 42 24 C42 34 36 38 28 38 C20 38 14 36 12 32 Z" fill="#ffe2c4" stroke="#1a1022" stroke-width="3.5" stroke-linejoin="round"/><path d="M32 12 C38 13 40 17 39 21 M33 22 C39 22 42 25 41 29 M31 31 C36 32 38 35 35 38" fill="none" stroke="#1a1022" stroke-width="3" stroke-linecap="round"/><path d="M16 22 C22 19 28 21 29 25 C29 28 24 29 20 28 C17 27 15 25 16 22 Z" fill="#ffd2ab" stroke="#1a1022" stroke-width="3"/><path d="M4 18 L9 16 M3 26 L9 26 M4 34 L9 32" stroke="#ffd166" stroke-width="3" stroke-linecap="round"/></svg>',
    see:'<svg viewBox="0 0 48 48"><path d="M3 24 C12 10 36 10 45 24 C36 38 12 38 3 24 Z" fill="#fff" stroke="#1a1022" stroke-width="3.5"/><circle cx="24" cy="24" r="9" fill="#e9a83a" stroke="#1a1022" stroke-width="3"/><circle cx="24" cy="25" r="4" fill="#1a1022"/><circle cx="20.5" cy="20.5" r="2.6" fill="#fff"/><path d="M8 13 L5 8 M16 9 L15 4 M32 9 L33 4 M40 13 L43 8" stroke="#1a1022" stroke-width="3" stroke-linecap="round"/></svg>',
    talk:'<svg viewBox="0 0 48 48"><path d="M6 16 C16 12 30 12 40 16 C38 32 30 40 23 40 C16 40 8 32 6 16 Z" fill="#7a1d2a" stroke="#1a1022" stroke-width="3.5" stroke-linejoin="round"/><path d="M8 17 C18 14 28 14 38 17 L37 21 C28 19 18 19 9 21 Z" fill="#fff"/><path d="M15 33 C19 29 27 29 31 33 C27 37 19 37 15 33 Z" fill="#f07c8a"/><path d="M42 10 L46 7 M43 18 L47 18 M42 26 L46 29" stroke="#ffd6e7" stroke-width="3" stroke-linecap="round"/></svg>',
    flee:'<svg viewBox="0 0 48 48"><g stroke="#1a1022" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" fill="none"><circle cx="30" cy="9" r="5.5" fill="#ffe2c4"/><path d="M28 15 L22 29" stroke-width="7" stroke="#3d5a80"/><path d="M27 18 L37 23 L42 19 M26 19 L17 20 L12 15 M22 29 L31 35 L30 45 M22 29 L15 38 L6 37"/></g><path d="M2 14 L10 14 M1 22 L8 22 M3 30 L10 30" stroke="#7fd3ff" stroke-width="3" stroke-linecap="round"/></svg>',
    guard:'<svg viewBox="0 0 48 48"><path d="M24 3 L42 9 C42 28 35 40 24 45 C13 40 6 28 6 9 Z" fill="#5b8fc7" stroke="#1a1022" stroke-width="3.5" stroke-linejoin="round"/><path d="M24 9 L37 13 C36 27 31 35 24 39 C17 35 12 27 11 13 Z" fill="none" stroke="#e9d38a" stroke-width="2.5"/><path d="M24 16 L27 22 L33 23 L28 27 L30 33 L24 30 L18 33 L20 27 L15 23 L21 22 Z" fill="#f3cf86" stroke="#1a1022" stroke-width="2"/></svg>',
    ring:'<svg viewBox="0 0 48 48"><path d="M24 6 L24 10 M14 34 C14 18 17 11 24 10 C31 11 34 18 34 34 L38 38 L10 38 Z" fill="#f2c46a" stroke="#1a1022" stroke-width="3.5" stroke-linejoin="round"/><circle cx="24" cy="42" r="3.5" fill="#7a5a2a" stroke="#1a1022" stroke-width="2.5"/><path d="M41 18 q4 6 0 12 M7 18 q-4 6 0 12" stroke="#fff3c4" stroke-width="3" fill="none" stroke-linecap="round"/></svg>',
    leave:'<svg viewBox="0 0 48 48"><path d="M10 44 L10 8 L30 8 L30 44" fill="#3a3046" stroke="#1a1022" stroke-width="3.5"/><path d="M30 26 L44 26 M38 20 L44 26 L38 32" stroke="#f3cf86" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="25" cy="27" r="2" fill="#f3cf86"/></svg>',
    stay:'<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="18" fill="#2a3a5a" stroke="#1a1022" stroke-width="3.5"/><path d="M15 26 Q24 33 33 26" stroke="#bfe0ff" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M15 19 L20 19 M28 19 L33 19" stroke="#bfe0ff" stroke-width="3" stroke-linecap="round"/></svg>'
  };

  /* 動畫式戰鬥：你的動作 → 結算 → 憶獸依序反擊。動畫期間鎖住輸入。 */
  var TALK_LINES = ["聽我說！", "我看見了……", "你在等什麼？", "我知道。", "不是你的錯。"];
  function combatAnim(a){
    if (ui.busy || !st || !st.combat) return;
    var c = st.combat;
    c.ev = [];
    E.act(st, a);
    var evs = (c.ev || []).slice();
    var acts = evs.filter(function(e){ return e.t === "act"; }), hits = evs.filter(function(e){ return e.t === "foe"; });
    ui.busy = true;
    var root0 = root();
    root0.classList.add("v2-busy");
    var fx = (typeof V2FX !== "undefined") ? V2FX : null;
    function unitEl(who){ var r = root(); return r && r.querySelector('.v2-hero-unit[data-who="' + (who || "lead") + '"]'); }
    function foeEl(uid){ var r = root(); return r && r.querySelector('.v2-foe[data-v="' + uid + '"]'); }
    function finish(){ ui.busy = false; var r = root(); if (r) r.classList.remove("v2-busy"); }
    function mark(el){ if (!el) return; el.classList.remove("acting"); void el.offsetWidth; el.classList.add("acting"); }
    function playAct(e, done){
      var u = unitEl(e.who);
      mark(u);
      var mm = e.who && e.who !== "lead" ? E.crewById(st, e.who) : null;
      var o = { ok:!!e.ok, crit:!!e.crit, who:mm ? esc(mm.name) + (mm.ctrl === "ai" ? " · AI" : "") : (acts.length > 1 ? esc(st.name) : "") };
      if (e.kind === "hit" || e.kind === "see" || e.kind === "talk"){
        o.target = foeEl(e.target);
        o.line = e.cite ? "「" + String(e.cite).replace(/^echo$/, "那天的事") + "」" : TALK_LINES[Math.floor(Math.random() * TALK_LINES.length)];
      } else if (e.kind === "flee"){ /* 全螢幕逃跑畫面 */ }
      else { o.target = u; if (e.kind === "item") o.text = e.text; }
      fx.play(e.kind, o, done);
    }
    function foeChain(){
      if (!fx || !hits.length || !st.combat){ finish(); return; }
      var i = 0;
      (function next(){
        if (i >= hits.length){ finish(); return; }
        var h = hits[i++], fe = foeEl(h.foe), u = unitEl(h.who);
        if (fe){ fe.classList.remove("lunge"); void fe.offsetWidth; fe.classList.add("lunge"); }
        setTimeout(function(){
          if (h.hit) fx.play("claw", { target:u, mind:h.mind, text:h.move + (h.dmg ? " −" + h.dmg : "") }, next);
          else { if (u){ u.classList.remove("dodge"); void u.offsetWidth; u.classList.add("dodge"); } fx.play("item", { target:u, text:"閃開了" }, next); }
        }, 260);
      })();
    }
    if (!fx){ after(); finish(); return; }
    var k = 0;
    (function nextAct(){
      if (k >= acts.length){ after(); foeChain(); return; }
      playAct(acts[k++], nextAct);
    })();
  }

  function combatResultHtml(){
    var c = st.combat, t = "", how = c.over;
    if (c.kind === "region"){
      var r = st.results[c.region];
      t = ({ unlock:"地區解開", beaten:"打倒了，但地區沒有解開", fled:"你逃開了", lost:"你輸了" })[r] || "戰鬥結束";
    } else if (c.kind === "own"){
      t = "最後一戰結束：" + (D.ENDINGS[st.finalHow] ? D.ENDINGS[st.finalHow].title : "");
    } else t = ({ defeated:"憶獸消散了", fled:"你逃開了", lost:"你倒下了" })[how] || "戰鬥結束";
    var echoes = st.log.slice(-12).filter(function(l){ return l.kind === "echo" || (l.kind === "story" && l.act === st.act); }).slice(-4);
    return '<div class="v2-pn v2-pad v2-goldbox"><div class="v2-kick">結果</div><div class="v2-h2">' + t + '</div>' +
      echoes.map(function(l){ return '<p class="lk-' + l.kind + '">' + esc(fill(l.text)) + '</p>'; }).join("") +
      '<div class="v2-actions"><button type="button" class="v2-primary" data-a="cdone">繼續</button></div></div>';
  }

  /* 填充事件 */
  var FILLER_ART = { camp:"campfire", merchant:"stall", trap:"trap", encounter:"monster", pickup:"lostpack", errand:"crossroad", traveler:"traveler", tchoice:"traveler" };
  function fillerHtml(sc){
    var id = sc.id.split(":")[0], arg = sc.id.split(":")[1], F = D.FILLERS[id], body = "", title = F ? F.name : "", text = F ? F.text : "";
    if (id === "camp"){
      body = sc.done ? "" : '<button type="button" class="v2-primary" data-a="rest">在營火邊短休（回一部分體力和心神）</button>';
    } else if (id === "merchant"){
      var coin = st.inv["老人的硬幣"] && !st.used["老人的硬幣"];
      body = '<div class="v2-shop">' + D.SHOP.map(function(k){ var it = D.ITEMS[k];
        return '<div class="v2-pn v2-shopi"><b>' + k + '</b><span class="v2-mute">' + it.desc + '</span><button type="button" class="v2-btn sm" data-a="buy" data-v="' + k + '"' + (st.coins < it.price && !(coin && it.price <= 8) ? " disabled" : "") + '>' + it.price + ' 文</button></div>'; }).join("") + '</div>' +
        (coin ? '<p class="v2-note">你有〈老人的硬幣〉：可以免費拿一樣 8 文以內的東西。</p>' : "");
      sc.done = true;
    } else if (id === "trap" || id === "errand"){
      body = sc.fatalPending ? fatalHtml() : (sc.done ? "" : actorBar(F.opts.map(function(o, i){ return { skill:o.skill, act:"fcheck:" + i, say:"「" + o.t + "」這個我來。" }; })) + '<div class="v2-actions">' + F.opts.map(function(o, i){ var fatal = id === "trap" && E.seg(st) === 1;
        return '<button type="button" class="v2-btn" data-a="fcheck" data-v="' + i + '">' + o.t + ' <span class="v2-tag' + (fatal ? " warn" : "") + '">' + o.skill + ' · 難度 ' + o.dc + (fatal ? " · 致命" : "") + '</span></button>'; }).join("") + '</div>');
    } else if (id === "encounter"){
      body = sc.done ? "" : '<div class="v2-actions"><button type="button" class="v2-primary" data-a="encounter">迎戰</button></div><p class="v2-note">' + sc.foes.map(function(x){ return D.FOES[x].name; }).join("、") + '</p>';
    } else if (id === "pickup"){
      body = sc.done ? "" : '<button type="button" class="v2-primary" data-a="pickup">打開布包</button>';
    } else if (id === "traveler"){
      var T = D.TRAVELERS[arg]; title = "旅人 · " + T.name; text = T.meet;
      body = sc.done ? "" : '<p class="v2-note">' + T.title + '（' + T.role + '）：' + T.perk + '</p><div class="v2-actions"><button type="button" class="v2-primary" data-a="meet" data-v="1"' + (st.party.length >= 2 ? " disabled" : "") + '>邀請同行（擲 d20 ≥ 10）</button><button type="button" class="v2-btn" data-a="meet" data-v="0">道別</button></div>' + (st.party.length >= 2 ? '<p class="v2-note">同行最多兩位。</p>' : "");
    } else if (id === "tchoice"){
      var T2 = D.TRAVELERS[arg]; title = "抉擇 · " + T2.name; text = T2.choice.q;
      body = sc.done ? "" : '<div class="v2-actions v2-col">' + T2.choice.opts.map(function(o, i){ return '<button type="button" class="v2-btn" data-a="tchoice" data-v="' + i + '">' + o.t + '</button>'; }).join("") + '</div>';
    }
    var ev = art("ev", FILLER_ART[id] || "traveler");
    return band(ev, sc.exit ? "◆ 出口外" : "◆ 填充事件", null, "第 " + st.act + " 幕 · " + (sc.exit ? "離開地區之後" : "填充"), title) +
      '<div class="v2-pn v2-pad v2-prose">' + esc(text) + '</div>' +
      (sc.lastCheck ? checkCard(sc.lastCheck) : (ui.lastCheck ? checkCard(ui.lastCheck) : "")) + feedHtml() + body +
      ((sc.done || id === "merchant") && !sc.fatalPending ? '<div class="v2-actions"><button type="button" class="v2-primary" data-a="next">繼續前進</button></div>' : "");
  }
  function fatalHtml(){
    var hasCharm = st.inv["保命符"] > 0, bato = st.party.some(function(p){ return p.id === "bato"; }) && !st.used.batoSave;
    return '<div class="v2-pn v2-pad v2-warnbox"><b>致命：</b>擲出自然 1。要用保命道具重擲嗎？<div class="v2-actions">' +
      (hasCharm ? '<button type="button" class="v2-btn" data-a="fatal" data-v="charm">用保命符重擲</button>' : "") +
      (bato ? '<button type="button" class="v2-btn" data-a="fatal" data-v="bato">讓巴托拉住你</button>' : "") +
      '<button type="button" class="v2-btn" data-a="fatal" data-v="none">接受這個結果（提早結束 · 意外）</button></div></div>';
  }

  /* 渡口 */
  function ferryHtml(sc){
    var k = E.knownClues(st);
    var steps = "";
    if (sc.rain && sc.ledger && sc.talk !== "done"){
      if (sc.talk === "choice"){
        steps = '<div class="v2-pn v2-pad v2-goldbox"><div class="v2-kick">最後的選擇</div><p>江萊聽懂了，問你：「那你說，我該醒嗎？」</p><div class="v2-actions"><button type="button" class="v2-primary" data-a="truechoice" data-v="1">叫他醒來</button><button type="button" class="v2-btn" data-a="truechoice" data-v="0">讓他再待一會兒</button></div></div>';
      } else if (sc.talk === "over"){
        steps = '<div class="v2-pn v2-pad">他笑著說：「你累了，喝杯茶吧。」線索都留在手記裡，下一局可以再來。</div>';
      } else {
        steps = '<div class="v2-pn v2-pad"><div class="v2-kick">真結局：四步開導 · 失敗 ' + sc.fails + ' / 2</div><div class="v2-steps">' + D.TRUE_STEPS.map(function(s, i){
          var cls = i < sc.step ? "done" : (i === sc.step ? "now" : "");
          var ev = E.trueStepEvidence(st, i);
          return '<div class="v2-stepi ' + cls + '"><b>' + (i + 1) + ' · ' + s.claim + '</b>' + (i === sc.step ? '<span class="v2-mute">' + (ev ? "你有證據：" + esc(fill(s.say)) : "你手上的證據還不夠，只能直接說。") + '</span>' : "") + '</div>';
        }).join("") + '</div><div class="v2-actions">' +
          (E.trueStepEvidence(st, sc.step) ? '<button type="button" class="v2-primary" data-a="truestep" data-v="1">引用證據說（優勢）</button>' : "") +
          '<button type="button" class="v2-btn" data-a="truestep" data-v="0">直接說</button></div><p class="v2-note">每一步都是「說」的判定（魅力，難度 13）。總共只能失敗兩次。</p></div>';
      }
    }
    var dots = "";
    for (var i = 1; i <= 7; i++) dots += '<span class="v2-dot' + (k[i] ? " on" : "") + '" title="' + esc(D.FERRY_CLUES[i]) + '"></span>';
    return band(art("bg", "lake"), sc.rain ? "◆ 遠處傳來雨聲" : "◆ 渡口 · 補給站", "只有這裡在下雨", "第 " + st.act + " 幕 · 渡口", "下雨的渡口") +
      '<div class="v2-npcs">' + img(art("npc", "nova"), "v2-npc", "江萊") + img(art("npc", "rim"), "v2-npc", "小滿") + '</div>' +
      (ui.lastCheck ? checkCard(ui.lastCheck) : "") + feedHtml() +
      '<div class="v2-pn v2-pad"><div class="v2-kick">渡口線索 · 旅人手記</div><div class="v2-dots">' + dots + '</div><p class="v2-note">每次拜訪最多看到兩條（這次已看到 ' + sc.seen + ' 條）。</p></div>' +
      '<div class="v2-shop">' +
        '<div class="v2-pn v2-shopi"><b>託小滿寫信</b><span class="v2-mute">下一次跟自己迴響有關的判定有優勢；手記記下「小滿的字跡」</span><button type="button" class="v2-btn sm" data-a="letter"' + (sc.letter ? " disabled" : "") + '>' + (sc.letter ? "已寫" : (sc.stall ? "顧攤抵了" : "3 文")) + '</button></div>' +
        '<div class="v2-pn v2-shopi"><b>幫小滿顧攤</b><span class="v2-mute">可抵一封信的錢</span><button type="button" class="v2-btn sm" data-a="stall"' + (sc.stall ? " disabled" : "") + '>' + (sc.stall ? "顧過了" : "幫忙") + '</button></div>' +
        '<div class="v2-pn v2-shopi"><b>摺紙護符（江萊賣）</b><span class="v2-mute">免除一次心神傷害</span><button type="button" class="v2-btn sm" data-a="ward"' + (st.coins < 10 ? " disabled" : "") + '>10 文</button></div>' +
        '<div class="v2-pn v2-shopi"><b>長休</b><span class="v2-mute">免費。體力、心神全部回滿（已休）</span></div>' +
        '<div class="v2-pn v2-shopi"><b>看看四周</b><span class="v2-mute">不尋常的地方只用細節透露</span><button type="button" class="v2-btn sm" data-a="look"' + (sc.seen >= 2 ? " disabled" : "") + '>看看</button></div>' +
      '</div>' + steps +
      '<div class="v2-actions"><button type="button" class="v2-primary" data-a="leaveferry">離開渡口</button></div>';
  }

  /* 自己的迴響 */
  var STAGE = { 1:["看見","夢裡：第一段結束的長休","同伴都睡了。"], 2:["認清","清醒，在濃霧裡：第二段長休醒來時，霧特別濃","同伴的聲音被霧隔開，你暫時落單。"], 3:["選擇","現實：迴響整個出現在眼前","同伴走不進你的迴響，只能在霧外等。"] };
  function echoHtml(sc){
    var E1 = D.ECHO[st.seal] || D.ECHO.unfinished, S = STAGE[sc.stage], body = "";
    var head = band(art("bg", "forest"), "◆ 自己的迴響 · " + E.seal(st.seal).name, S[0], "第 " + st.act + " 幕 · " + S[0], S[1]);
    if (sc.stage === 1){
      body = '<div class="v2-pn v2-pad v2-prose">' + esc(E1.s1.text) + '<p class="v2-mute">' + S[2] + '</p></div>' +
        (sc.done ? feedHtml() + travelerLines() + '<div class="v2-actions"><button type="button" class="v2-primary" data-a="next">醒來</button></div>' :
        '<label class="v2-pn v2-pad v2-namerow">' + esc(E1.s1.ask) + '<input id="v2-call" class="v2-input" maxlength="12" placeholder="想不起來也可以留白"></label>' +
        '<div class="v2-actions v2-col">' + E1.s1.opts.map(function(o, i){ return '<button type="button" class="v2-btn" data-a="echo1" data-v="' + i + '">' + o.t + '</button>'; }).join("") + '</div>');
    } else if (sc.stage === 2){
      body = '<div class="v2-pn v2-pad v2-prose">' + esc(fill(E1.s2.text)) + '<p class="v2-mute">' + S[2] + '</p></div>' +
        (sc.done ? feedHtml() + travelerLines() + '<p class="v2-pn v2-pad">霧散了。同伴找到你：「你剛剛跑去哪了？」</p><div class="v2-actions"><button type="button" class="v2-primary" data-a="next">繼續</button></div>' :
        E1.s2.q.map(function(q){ return '<div class="v2-pn v2-pad"><div class="v2-q-t">' + q.t + '</div><div class="v2-opts">' + q.o.map(function(o){ var on = ui.echoAns[q.id] === o;
          return '<button type="button" class="v2-opt' + (on ? " on" : "") + '" data-a="echo2" data-q="' + q.id + '" data-v="' + esc(o) + '">' + esc(o) + '</button>'; }).join("") + '</div></div>'; }).join("") +
        '<div class="v2-actions"><button type="button" class="v2-primary" data-a="echo2done"' + (E1.s2.q.every(function(q){ return ui.echoAns[q.id]; }) ? "" : " disabled") + '>認清</button></div>');
    } else {
      var pend = st.party.filter(function(p){ return !st.travelerDone[p.id]; })[0];
      if (pend){
        var T = D.TRAVELERS[pend.id];
        body = '<div class="v2-pn v2-pad v2-prose">最後一戰之前，' + T.name + '停下腳步。' + esc(T.choice.q) + '</div><div class="v2-actions v2-col">' +
          T.choice.opts.map(function(o, i){ return '<button type="button" class="v2-btn" data-a="tchoice2" data-v="' + pend.id + ':' + i + '">' + o.t + '</button>'; }).join("") + '</div>';
      } else {
        var dom = E.dominant(st);
        body = '<div class="v2-pn v2-pad v2-prose">重演來到那一刻。' + esc(E1.s3.text) + '<p class="v2-mute">' + S[2] + '</p></div>' + feedHtml() +
          '<div class="v2-pn v2-pad v2-sheet">整局累積最多的反應：<b class="gold">' + (dom ? D.REACTIONS[dom].name : "沒有") + '</b>' +
          (dom ? '<span class="v2-mute">（' + ({ bear:"「說」有優勢", mend:"「說」有優勢", release:"「看穿」有優勢", rewrite:"「打」有優勢", evade:"「逃」自動成功", indulge:"每回合多一個「就待在這裡」" })[dom] + '；整局的習慣變成最後一刻的誘惑，你仍然可以反抗）</span>' : "") + '</div>' +
          '<div class="v2-actions"><button type="button" class="v2-primary" data-a="final">面對它</button></div>';
      }
    }
    return head + body;
  }
  function travelerLines(){
    var f = (st.feed || []).filter(function(x){ return /：.*(說|交給|問)/.test(x.text) && x.kind === "story"; });
    return "";
  }

  /* ---------- 結局頁 ---------- */
  function endHtml(){
    if (!st || !st.ending) return lobbyHtml();
    recordOnce();
    var EN = D.ENDINGS[st.ending] || { title:st.ending, text:"" };
    var rx = Object.keys(st.reactions).map(function(k){ return '<div class="v2-wbar"><span class="v2-wbar-n">' + D.REACTIONS[k].name + '</span><span class="v2-track"><span style="width:' + Math.min(100, st.reactions[k] * 12) + '%"></span></span><span class="v2-wbar-v">' + st.reactions[k] + '</span></div>'; }).join("");
    var route = st.regions.filter(Boolean).map(function(r, i){ return '<div class="v2-li"><span>' + SEG_NAME[i] + ' · ' + D.REGIONS[r].name + '</span><span class="v2-tag">' + resName(st.results[r]) + '</span></div>'; }).join("");
    var echoLine = (st.ending === "bear" || st.ending === "mend") ? st.log.filter(function(l){ return l.kind === "echo" && l.act >= 15; }).slice(-1)[0] : null;
    return '<div class="v2-wrap v2-end">' +
      '<div class="v2-kick">第 16 幕 · 結局頁' + (EN.early ? "（提早結束）" : "") + '</div><h1 class="v2-h1">' + esc(EN.title) + '</h1>' +
      '<div class="v2-pn v2-pad v2-prose">' + esc(EN.text) + (echoLine && /^餘響/.test(echoLine.text) && !EN.early ? '<p class="v2-echo">' + esc(fill(echoLine.text)) + '</p>' : "") + '</div>' +
      (st.truth === "wake" ? '<div class="v2-pn v2-pad v2-goldbox"><div class="v2-kick">真結局 · 叫醒江萊</div><p>雨停了，渡口第一次出太陽。霧散之後，世界還在：原住民照常生活，困在地區裡的主人回到被拉進來的那一刻，留下的旅人想起自己來自哪裡。「叫醒江萊」已解鎖在圖鑑裡。</p></div>' : "") +
      '<div class="v2-split"><div class="v2-main"><div class="v2-pn v2-pad"><div class="v2-kick">這一局的路線</div><div class="v2-list">' + (route || '<div class="v2-mute">還沒走進任何地區。</div>') + '</div></div></div>' +
      '<div class="v2-side"><div class="v2-pn v2-pad"><div class="v2-kick">反應標籤</div>' + rx + '</div></div></div>' +
      (st.dev ? '<p class="v2-note">開發者局：不寫入圖鑑與遊玩紀錄。</p>' : "") +
      '<div class="v2-actions"><button type="button" class="v2-primary" data-a="newgame">再走一次</button><button type="button" class="v2-btn" data-a="tolobby">回到霧的邊緣</button></div></div>';
  }
  function recordOnce(){
    if (!st || st.recorded) return;
    st.recorded = true;
    storeDel(SAVE_KEY);
    try {
      var rec = E.runRecord(st);
      if (typeof onRunEnded === "function") onRunEnded(rec);
      if (!st.dev && typeof codexUnlock === "function") codexUnlock("endings", "v2-" + st.ending);
    } catch (e){}
  }

  /* ---------- 彈窗：角色卡、背包、手記、旅程、日誌、規矩、封存之匣 ---------- */
  function modalHtml(){
    if (!ui.modal) return "";
    var t = "", b = "";
    if (ui.modal === "sheet" && st){
      var idn = E.identity(st.identity), sl = E.seal(st.seal);
      t = "角色卡";
      b = '<div class="v2-stats">' + D.ATTRS.map(function(a){ return '<div class="v2-stat"><span>' + D.ATTR_NAME[a] + '</span><b>' + st.stats[a] + '</b><span>' + sign(E.amod(st, a)) + '</span></div>'; }).join("") + '</div>' +
        '<div class="v2-sheet"><div>身分：<b>' + idn.name + '</b> · ' + idn.perk.name + '：' + idn.perk.desc + '</div><div>熟練：<b class="gold">' + st.prof.join("、") + '</b></div>' +
        '<div>心印〈' + sl.name + '〉：' + sl.ability + '</div><div>防禦 ' + E.defense(st) + ' · 體力 ' + st.hp + '/' + st.maxHp + ' · 心神 ' + st.mind + '/' + st.maxMind + '</div>' +
        '<div>技能：' + Object.keys(D.SKILLS).map(function(s){ var v = E.amod(st, D.SKILLS[s]) + (st.prof.indexOf(s) >= 0 ? 2 : 0); return s + " " + sign(v); }).join("　") + '</div></div>';
    } else if (ui.modal === "pack" && st){
      t = "背包";
      var keys = Object.keys(st.inv);
      b = keys.length ? keys.map(function(k){ var it = D.ITEMS[k] || {}, can = !st.combat && (it.use === "hp" || it.use === "mind" || it.use === "adv");
        return '<div class="v2-li"><span><b>' + esc(k) + '</b>' + (st.inv[k] > 1 ? " ×" + st.inv[k] : "") + ' <span class="v2-mute">' + esc(it.desc || "") + '</span></span>' + (can ? '<button type="button" class="v2-btn sm" data-a="useitem" data-v="' + esc(k) + '">使用</button>' : "") + '</div>'; }).join("") : '<p class="v2-mute">空的。</p>';
    } else if (ui.modal === "journal"){
      t = "旅人手記";
      var kc = st ? E.knownClues(st) : E.metaGet(null).clues;
      b = '<div class="v2-kick">渡口線索（跨局保留）</div><div class="v2-list">' + [1,2,3,4,5,6,7].map(function(i){ return '<div class="v2-li"><span>' + (kc[i] ? esc(D.FERRY_CLUES[i]) : "？？？") + '</span><span class="v2-tag">' + (kc[i] ? "已記下" : "未知") + '</span></div>'; }).join("") + '</div>' +
        (st ? '<div class="v2-kick">這一局</div><div class="v2-sheet">' + (st.echo.call ? "你叫他「" + esc(E.callName(st)) + "」。" : "還沒看見自己的迴響。") +
          Object.keys(st.echo.ans).map(function(k){ return "　" + esc(st.echo.ans[k]); }).join("") + '</div>' +
          st.regions.filter(Boolean).map(function(r){ return '<div class="v2-li"><span>' + D.REGIONS[r].name + '：' + (st.clues[r] || []).join("、") + '</span><span class="v2-tag">' + resName(st.results[r]) + '</span></div>'; }).join("") : "");
    } else if (ui.modal === "route" && st){
      t = "旅程總覽"; b = routeStrip();
    } else if (ui.modal === "log" && st){
      t = "日誌（含擲骰明細）";
      b = '<div class="v2-clog tall">' + st.log.slice(-160).map(function(l){ return '<p class="lk-' + l.kind + '">' + esc(fill(l.text)) + '</p>'; }).join("") + '</div>';
    } else if (ui.modal === "rules"){
      t = "書中規矩"; b = rulesHtml();
    } else if (ui.modal === "box"){
      t = "封存之匣";
      var m = E.metaGet(null);
      b = '<div class="v2-list">' + Object.keys(D.REGIONS).map(function(k){ var R = D.REGIONS[k], r = m.regions[k];
        return '<div class="v2-pn v2-pad"><b>' + R.name + '｜' + R.sub + '</b> <span class="v2-tag">' + (r === "unlock" ? "已解開" : (r ? "走過" : "未踏入")) + '</span>' +
          (r === "unlock" ? '<p class="v2-echo">餘響——' + esc(R.echo) + '</p><p class="v2-note">獎勵道具〈' + R.reward + '〉：' + D.ITEMS[R.reward].desc + '</p>' : "") + '</div>'; }).join("") + '</div>';
    }
    return '<div class="v2-modal" role="dialog" aria-modal="true" aria-label="' + esc(t) + '"><div class="v2-modal-bg" data-a="closemodal"></div><div class="v2-modal-card"><div class="v2-row"><h2 class="v2-h2">' + esc(t) + '</h2><span class="v2-flex"></span><button type="button" class="v2-btn sm" data-a="closemodal" aria-label="關閉">✕</button></div>' + b + '</div></div>';
  }
  function rulesHtml(){
    return '<div class="v2-sheet v2-rules"><h3>判定</h3><p>依照 D&amp;D 的寫法：擲 d20，加上屬性修正與技能熟練，達到難度就成功。屬性修正＝（屬性 − 10）÷ 2，無條件捨去。自然 20 一定成功，自然 1 一定失敗。</p>' +
      '<p>力：運動、硬闖　敏：隱匿、靈巧　智：調查、拆解　魅：說服、安撫、欺瞞　感：察覺、洞察、急救。每個身分熟練兩項技能，判定 +2。</p>' +
      '<h3>優勢與劣勢</h3><p>擲兩顆 d20，優勢取高、劣勢取低。引用線索、站到有利位置會得到優勢；引用自己的記憶也有優勢，但要花 1 點心神（畫家的描摹免除）。</p>' +
      '<h3>防禦</h3><p>防禦＝10＋敏捷修正＋道具加值。憶獸要擲過你的防禦才打得中你；「防守」讓防禦 +2 直到下一回合。</p>' +
      '<h3>四種打法</h3><p><b>打</b>（力、敏）扣執念，已經看穿過傷害 +1。<b>看穿</b>（智、感）不扣執念，成功後它的特殊能力失效；每次嘗試都扣心神（執念一半以上 1d6，以下 1d4）。<b>說</b>（魅）還沒看穿只能安撫，成功它下一回合不行動，失敗它防禦 +2；已經看穿，成功扣 2 點執念。只能說親眼看到的事。<b>逃</b>（敏）離開戰鬥，累積「逃避」。</p>' +
      '<p>只用說而不打不看穿：第三次說時它爆發，照地區「輸了」處理。安撫成功的下一回合就打：背信，之後的說一律失敗。同伴的攻擊不會讓憶獸執念歸零，最後一擊留給你。</p>' +
      '<h3>兩條生命值</h3><p><b>體力</b>：地區戰輸了扣現有體力 70%（至少留 1）；一般遭遇戰歸零才迷失，第一段不會。<b>心神</b>：歸零就被迴響吞沒。第一段有三次「渡繩」（帳號層級，跨局計算）。</p>' +
      '<h3>16 幕</h3><p>第 1 幕建角；第一段 2 填充、3～4 地區、5 看見；第二段 6 填充、7～8 地區、9 填充、10 認清；第三段 11 填充、12～13 地區、14 填充、15 最後一戰；第 16 幕結局頁。提早結束只出現在第二段。致命判定擲出自然 1 才觸發，觸發前先問要不要用保命道具重擲。</p>' +
      '<h3>休息與貨幣</h3><p>營火可以短休，每段結束（第 5、10 幕）長休全滿。只有一種貨幣「文」，不跨局保留。</p></div>';
  }

  /* ---------- 互動 ---------- */
  function freshUi(){ return { target:null, cite:"", rewrite:false, leave:false, hint:false, echoAns:{}, callInput:"", lastCheck:null, lastText:"", modal:null, prev:ui && ui.prev }; }
  function after(){ save(); if (st && st.ending){ screen = "end"; } render(); }
  function onClick(ev){
    var b = ev.target && ev.target.closest ? ev.target.closest("[data-a]") : null;
    if (!b || !root() || !root().contains(b)) return;
    if (b.tagName === "FORM") return;
    if (b.disabled) return;
    var a = b.getAttribute("data-a"), v = b.getAttribute("data-v");
    if (ui.busy && (a === "cact" || a === "citem" || a === "target" || a === "cdone")) return;
    var citeEl = $id("v2-cite"); if (citeEl) ui.cite = citeEl.value;
    var rwEl = $id("v2-rw"); if (rwEl) ui.rewrite = rwEl.checked;
    var callEl = $id("v2-call"); if (callEl) ui.callInput = callEl.value;
    var nameEl = $id("v2-name"); if (nameEl && draft) draft.name = nameEl.value.trim();
    if (draft && draft.crew) draft.crew.forEach(function(m, i){ var el = $id("v2-cname-" + i); if (el) m.name = el.value.trim(); });
    handle(a, v, b);
  }
  function handle(a, v, b){
    switch (a){
      case "newgame": draft = newDraft(); go("create"); return;
      case "continue": st = loadSave(); if (!st){ render(); return; } ui = freshUi(); go(st.ending ? "end" : "play"); return;
      case "lobby": case "tolobby": save(); ui.modal = null; go("lobby"); return;
      case "rules": ui.modal = "rules"; render(); return;
      case "box": ui.modal = "box"; render(); return;
      case "tavern": if (typeof openQuests === "function") openQuests(); return;
      case "travelers": if (typeof openTravelers === "function") openTravelers(); return;
      case "history": if (typeof openRunHistory === "function") openRunHistory(); return;
      case "account": if (typeof openAccount === "function") openAccount(); return;
      case "classic": toClassic(); return;
      case "dev": devAction(v); return;
      case "modal": ui.modal = v; render(); return;
      case "closemodal": ui.modal = null; render(); return;
      case "useitem": E.useItem(st, v); after(); return;
      /* 建角 */
      case "identity": draft.identity = v; if (draft.run) draft.run = draftRun(); render(); return;
      case "gender": draft.gender = v; render(); return;
      case "answer": draft.answers[b.getAttribute("data-q")] = v; draft.run = null; render(); return;
      case "crewadd": if ((draft.crew || []).length < 2){ var ids0 = D.IDENTITIES.map(function(x){ return x.id; }).filter(function(x){ return x !== draft.identity && !draft.crew.some(function(m){ return m.identity === x; }); });
        draft.crew.push({ identity:ids0[0] || "nurse", gender:"m", ctrl:"ai", name:"" }); } render(); return;
      case "crewdel": draft.crew.splice(Number(v), 1); render(); return;
      case "crewid": var ci = v.split(":"), cm = draft.crew[Number(ci[0])], all = D.IDENTITIES.map(function(x){ return x.id; });
        if (cm){ cm.identity = all[(all.indexOf(cm.identity) + Number(ci[1]) + all.length) % all.length]; } render(); return;
      case "crewg": var cg = v.split(":"); if (draft.crew[Number(cg[0])]) draft.crew[Number(cg[0])].gender = cg[1]; render(); return;
      case "crewc": var cc = v.split(":"); if (draft.crew[Number(cc[0])]) draft.crew[Number(cc[0])].ctrl = cc[1]; render(); return;
      case "ctrl": var ct = v.split(":"); E.setCtrl(st, ct[0], ct[1]); save(); render(); return;
      case "actor": E.setActor(st, v === "lead" ? null : v); save(); render(); return;
      case "aido": var ad = v.split("|"), prevA = st.actor; E.setActor(st, ad[0]); var pa = ad[1].split(":");
        E.log(st, E.crewById(st, ad[0]).name + "（AI）自己決定了要做什麼。", "story");
        handle(pa[0], pa[1], b); E.setActor(st, prevA); save(); render(); return;
      case "draw": draft.run = E.newRun({ identity:draft.identity, gender:draft.gender, answers:draft.answers, name:draft.name }); render(); return;
      case "enter":
        st = E.newRun({ identity:draft.identity, gender:draft.gender, answers:draft.answers, seal:draft.run.seal, crossing:draft.run.crossing, seed:draft.run.seed, name:draft.name, crew:draft.crew || [] });
        st.feed = [];
        var cr = D.CROSSINGS.filter(function(c){ return c.id === st.crossing; })[0];
        E.nextAct(st);
        E.log(st, cr.text, "story");
        ui = freshUi(); screen = "play"; after(); return;
      /* 推進 */
      case "next": ui.lastCheck = null; E.nextAct(st); after(); return;
      case "region": E.chooseRegion(st, v); ui.lastCheck = null; ui.leave = false; after(); return;
      case "spot":
        st.feed = [];
        var res = E.explore(st, v);
        ui.lastCheck = res && res.check ? res.check : null;
        after(); return;
      case "rewrite": st.feed = []; var rr = E.exploreRewrite(st, v === "0"); ui.lastCheck = rr && rr.check; after(); return;
      case "settle": st.flags.settleOffer = false; if (v === "1") E.finish(st, "settle"); after(); return;
      case "crown": E.crownAnswer(st, v === "1"); after(); return;
      case "preleave": ui.leave = true; render(); return;
      case "leave": ui.leave = false; ui.lastCheck = null; E.leaveRegion(st, v === "1"); after(); return;
      case "climb": st.feed = []; var cl = E.climbTower(st); ui.lastCheck = cl && cl.length ? cl[cl.length - 1] : null; after(); return;
      case "bossfight": st.feed = []; ui.lastCheck = null; ui.target = null; E.startRegionFight(st); after(); return;
      /* 戰鬥 */
      case "target": ui.target = v; render(); return;
      case "cact": combatAnim({ id:v, target:ui.target, cite:ui.cite || null, rewrite:ui.rewrite, bell:true }); return;
      case "citem": combatAnim({ id:"item", item:v }); return;
      case "cdone": ui.target = null; ui.cite = ""; ui.lastCheck = null; E.leaveCombat(st); after(); return;
      /* 填充 */
      case "rest": st.feed = []; E.shortRest(st); after(); return;
      case "buy": var br = E.buy(st, v); if (!br.ok) toastMsg(br.why); st.scene.done = true; after(); return;
      case "fcheck": st.feed = []; E.fillerCheck(st, Number(v)); after(); return;
      case "fatal": E.fatalReroll(st, v); after(); return;
      case "encounter": st.feed = []; ui.target = null; E.startCombat(st, st.scene.foes, { kind:"minor" }); after(); return;
      case "pickup": st.feed = []; E.pickup(st); after(); return;
      case "meet": st.feed = []; E.meetTraveler(st, st.scene.id.split(":")[1], v === "1"); after(); return;
      case "tchoice": st.feed = []; E.travelerChoice(st, st.scene.id.split(":")[1], Number(v)); after(); return;
      case "tchoice2": st.feed = []; var tp = v.split(":"); E.travelerChoice(st, tp[0], Number(tp[1])); after(); return;
      /* 渡口 */
      case "letter": var lr = E.ferryLetter(st); if (!lr.ok) toastMsg(lr.why); after(); return;
      case "stall": E.ferryStall(st); after(); return;
      case "ward": var wr = E.buyWard(st); if (!wr.ok) toastMsg(wr.why); after(); return;
      case "look": if (E.revealFerry(st) == null) toastMsg("你看了很久，沒有再發現什麼。"); after(); return;
      case "truestep": ui.lastCheck = E.trueStep(st, v === "1"); after(); return;
      case "truechoice": E.trueChoice(st, v === "1"); after(); return;
      case "leaveferry": ui.lastCheck = null; E.leaveFerry(st); after(); return;
      /* 自己的迴響 */
      case "echo1": st.feed = []; E.echoStage1(st, ui.callInput, Number(v)); after(); return;
      case "echo2": ui.echoAns[b.getAttribute("data-q")] = v; render(); return;
      case "echo2done": st.feed = []; E.echoStage2(st, ui.echoAns); ui.echoAns = {}; after(); return;
      case "final": st.feed = []; ui.target = null; E.startFinal(st); after(); return;
    }
  }
  function onSubmit(ev){
    var f = ev.target;
    if (!f || !root() || !root().contains(f) || f.getAttribute("data-a") !== "free") return;
    ev.preventDefault();
    var inp = $id("v2-free"), text = inp ? inp.value.trim() : "";
    if (!text) return;
    st.feed = [];
    var r = E.freeAction(st, text);
    ui.lastCheck = r && r.check;
    after();
  }
  function onKey(ev){ if (ev.key === "Escape" && ui.modal){ ui.modal = null; render(); } }

  /* ---------- 新舊介面切換 ---------- */
  function toClassic(){
    sessSet(UI_KEY, "classic");
    hide();
    classicFab(true);
    if (typeof showView === "function") showView("home");
  }
  function toNew(){
    sessDel(UI_KEY);
    classicFab(false);
    if (typeof location !== "undefined" && /[?&]ui=classic/.test(location.search)){ location.search = location.search.replace(/([?&])ui=classic&?/, "$1").replace(/[?&]$/, ""); return; }
    openLobby();
  }
  function classicFab(on){
    var b = $id("v2-back-new");
    if (on && !b){
      b = document.createElement("button");
      b.id = "v2-back-new"; b.type = "button"; b.className = "v2-back-new";
      b.textContent = "回到新版介面";
      b.addEventListener("click", toNew);
      document.body.appendChild(b);
    } else if (!on && b) b.remove();
  }
  function openLobby(){
    show();
    if (screen === "play" && st && !st.ending){ render(); return; }
    screen = "lobby"; ui.modal = null; render();
  }

  function boot(){
    if (booted || typeof document === "undefined") return;
    var v = $id("view-v2");
    if (!v) return;
    booted = true;
    var app = $id("v2-app");
    app.addEventListener("click", onClick);
    app.addEventListener("submit", onSubmit);
    document.addEventListener("keydown", onKey);
    if (classicMode()){ classicFab(true); return; }
    openLobby();
  }

  return { boot:boot, openLobby:openLobby, show:show, hide:hide, classicMode:classicMode, toClassic:toClassic, toNew:toNew,
    render:render, state:function(){ return st; }, setState:function(s){ st = s; } };
})();

/* 舊版的 showView("home"／"start") 一律導回新版大廳（酒館結束、放棄本輪、回大廳都會走到這裡） */
(function(){
  if (typeof registerHookStage !== "function") return;
  registerHookStage("showView", "v2/ui:showView#1", 90.000, function(next){
    return function(v){
      if (!V2UI.classicMode() && (v === "home" || v === "start")){ V2UI.openLobby(); return; }
      V2UI.hide();
      return next.apply(this, arguments);
    };
  });
  registerHookStage("init", "v2/ui:init#1", 90.000, function(next){
    return function(){
      var r = next.apply(this, arguments);
      try { V2UI.boot(); } catch (e){ if (typeof console !== "undefined") console.error(e); }
      return r;
    };
  });
})();

export { V2UI };
