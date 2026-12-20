/* 說書人串接：共用 Teller 介面（server／BYOK／web 依 build 掛載）。 */

/* ============================================================
   說書人（Teller）：LLM 負責說，程式負責算。
   - 只經同源後端 /api/teller/* 呼叫，金鑰永遠不在這個頁面裡。
   - 意圖判讀 → 交回規則層裁定（d20／數值／狀態不經 LLM）。
   - 敘事潤飾 → 生成前帶入當前狀態，生成後再檢查一次不存在之物。
   - NPC 對話 → 帶入該 NPC 親眼見過的故事記憶。
   - 後端不在、逾時、回傳不合格：一律退回規則引擎，照常演出。
   ============================================================ */
var Teller = {
  on:false, provider:null, _pending:[], _misses:0,
  initCore:function(){
    var self = this;
    if (!/^https?:$/.test(location.protocol) || typeof fetch !== "function") return;
    if (/[?&]teller=off/.test(location.search)) return;
    if (!/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) return; /* 靜態託管無後端，不打 /api 產生 404；BYOK 直連不受影響 */
    this._fetch("/api/teller/health", null, 2500).then(function(j){
      self.on = !!(j && j.ok); self.slow = !!(j && j.slow);
    }).catch(function(){ self.on = false; });
  },
  _fetch:function(url, body, ms){
    var ctl = typeof AbortController === "function" ? new AbortController() : null;
    var timer = setTimeout(function(){ if (ctl) ctl.abort(); }, ms || 12000);
    var opt = body ? { method:"POST", headers:{ "content-type":"application/json" }, body:JSON.stringify(body) } : {};
    if (ctl) opt.signal = ctl.signal;
    return fetch(url, opt).then(function(r){ return r.ok ? r.json() : { ok:false }; })
      .then(function(j){ clearTimeout(timer); return j; }, function(e){ clearTimeout(timer); throw e; });
  },
  _postCore:function(kind, body, ms){
    var self = this;
    return this._fetch("/api/teller/" + kind, body, ms).then(function(j){
      if (j && j.ok){ self._misses = 0; return j; }
      throw new Error("teller-miss");
    }).catch(function(e){
      self._misses++;
      if (self._misses >= 4) self.on = false; /* 連續失手就安靜退場，整局改用規則引擎 */
      throw e;
    });
  },
  isPending:function(e){ return this._pending.indexOf(e) >= 0; },
  _unpend:function(e){ var i = this._pending.indexOf(e); if (i >= 0) this._pending.splice(i, 1); },
  ctxCore:function(){
    var R = regionNow(), cur = S.current, inv = [];
    S.inventory.forEach(function(n){ if (inv.indexOf(n) < 0) inv.push(n); });
    var c = {
      phase:S.phase, mode:S.mode || "main", turn:S.turnsUsed + 1,
      region:{ name:R.name, place:R.place, guardian:R.guardian },
      traveler:{ name:S.charName, bg:S.charBg, identity:S.identity, gender:S.gender || "m",
        identity_skill:S.identitySkill ? S.identitySkill.name : null,
        echo_card:S.echoCard || null,
        traits:(S.traits || []).map(function(t){ return t.name; }),
        weakness:S.weakness ? S.weakness.name : null },
      hp:S.hp, max_hp:S.maxHp, mind:S.mind, max_mind:S.maxMind, gold:S.gold, supplies:S.sup, shards:S.shards,
      reactions:S.reactions || null,
      nightmare_memory:S.nightmareMemory || null,
      ferry_visits:S.ferryVisits || 0,
      inventory:inv, all_items:Object.keys(ITEMS),
      equipped:(typeof equippedList === "function") ? equippedList() : [],
      other_guardians:REGIONS.filter(function(r){ return r.id !== R.id; }).map(function(r){ return r.guardian; })
    };
    if (S.mode === "tavern" && S.quest){
      var q = questById(S.quest); c.quest = { name:q.name, client:q.client };
    }
    if (S.phase === "event" && cur && cur.skel){
      c.scene = { name:cur.skel.name,
        desc:String(fillText(cur.descText || cur.skel.desc || "", cur)).slice(0, 320),
        options:(cur.skel.options || []).map(function(o){ return fillSuggestion(o.t || ""); }).slice(0, 4),
        hint:EVENT_HINTS[cur.skel.id] || "" };
      if (cur.npcId && NPCS[cur.npcId]) c.npc = { name:NPCS[cur.npcId].name, title:NPCS[cur.npcId].title };
    } else if (S.phase === "guardian"){
      c.scene = { name:"地區之魘 · " + R.guardian, hint:"面對地區之魘可選擇打、用線索看穿、開口安撫或轉身逃走" };
    } else if (S.phase === "interlude"){
      c.scene = { name:"段間分岔", hint:"旅人站在白霧岔路前，可選擇下一座地區、休整或繼續前進" };
    }
    return c;
  },
  /* 自由輸入：先經 LLM 判讀，再交回規則層 */
  shouldAsk:function(raw){
    if (!this.on || !S || S.busy || S.phase === "ended") return false;
    if (S.awaiting && !(S.phase === "event" && S.current && (S.current.npcId || tavernSpeaker()))) return false;
    if (S._rerollPending || S.levelUpOpen || S.skillLearnOpen) return false;
    if (["event","guardian","interlude"].indexOf(S.phase) < 0) return false;
    /* 點建議卡送出的原字是寫好的行動，直接交規則層：省一次判讀，也不會被誤判成提問而卡在原地 */
    var said = stripTags(raw || "").trim();
    if (isSuggestionText(said)) return false;
    if (S.phase === "guardian" && (regionNow().trial || []).some(function(tr){ return tr.t === said; })) return false;
    return !!said;
  },
  routeFreeCore:function(raw){
    var self = this, input = $("free-input");
    var text = stripTags(raw || "");
    if (text.length > 240){ text = text.slice(0, 240); toast("這一句太長了，霧只記得住前 240 字。"); }
    var rule = IntentParser.parse(text, { inventory:S.inventory, phase:S.phase });
    if (rule.cheat || rule.modern){ try { handleFreeInner(); } catch (err){ recoverFromError(err); } scrollDialogue(); return; }
    input.value = "";
    S.busy = true; S._listening = true;
    renderAll();
    var go = function(parse){
      S.busy = false; S._listening = false;
      try { handleFreeInner(text, parse); } catch (err){ recoverFromError(err); }
      scrollDialogue();
    };
    this._post("intent", { text:text, ctx:this.ctx() }, 12000).then(function(j){
      go(self.toParse(j.result, rule));
    }).catch(function(){ go(rule); });
  },
  toParse:function(r, rule){
    if (!r || !r.kind) return rule;
    var p = Object.assign({}, rule, { llm:r, question:false, askedAlso:false, rest:false, item:null, unknown:false });
    if (r.kind === "cheat"){ p.cheat = true; return p; }
    if (r.kind === "out_of_world"){
      p.modern = rule.modern || { word:"那樣東西", thing:"這種東西" }; return p;
    }
    p.echo = r.echo || null;
    if (r.kind === "question"){ p.question = true; p.intent = null; p.intents = []; return p; }
    if (r.kind === "rest"){ p.rest = true; p.intent = null; return p; }
    if (r.kind === "inventory"){ p.inventoryView = true; p.intent = null; return p; }
    if (r.kind === "advance"){ p.intent = "advance"; p.intents = [{ id:"advance" }]; return p; }
    if (r.kind === "use_item"){
      var it = (r.items || [])[0];
      if (it && ITEMS[it] && S.inventory.indexOf(it) >= 0){
        /* 「拿長劍砍牠」是攻擊，不是換裝：被動裝備交回規則層的行動意圖 */
        if (!ITEMS[it].use && rule.intent) return Object.assign({}, rule, { llm:r });
        p.item = it; p.intent = null; return p;
      }
      p.intent = null; p.unknown = true; p.missingItem = (it && ITEMS[it]) ? it : (missingUsedItem(r.summary || "") || true); return p;
    }
    if (r.kind === "unclear" || !r.intent){
      if (rule.intent && !rule.question) return Object.assign({}, rule, { llm:r }); /* 說書人沒把握、規則層有把握：聽規則層的 */
      p.intent = null; p.unknown = true; return p;
    }
    p.intent = r.intent;
    INTENTS.forEach(function(it){ if (it.id === r.intent) p.attr = it.attr; });
    p.intents = [{ id:r.intent }];
    p.bg = r.background === "help" || r.background === "hinder" ? r.background : null;
    return p;
  },
  /* 敘事：規則層已算完，這裡只負責把同一個結果說得更貼近旅人原話 */
  narrateCore:function(entry, core, coreIdx, cfg, outcome, deltas, invBefore){
    if (!this.on || !cfg.input || coreIdx < 0 || !core) return;
    var self = this, full = entry.t;
    var cnt = function(arr){ var m = {}; arr.forEach(function(n){ m[n] = (m[n] || 0) + 1; }); return m; };
    var a = cnt(invBefore), b = cnt(S.inventory), gained = [], lost = [];
    Object.keys(b).forEach(function(n){ if ((b[n] || 0) > (a[n] || 0)) gained.push(n); });
    Object.keys(a).forEach(function(n){ if ((a[n] || 0) > (b[n] || 0)) lost.push(n); });
    var ctx = this.ctx();
    ctx.mentioned_npcs = ["江萊","小滿","林姐"].filter(function(n){ return core.indexOf(n) >= 0; });
    var named = Object.keys(ITEMS).filter(function(n){ return core.indexOf(n) >= 0; });
    var payload = { ctx:ctx, input:cfg.input, template:core,
      outcome:{ crit:"大成功", success:"成功", fail:"失敗", fumble:"大失敗" }[outcome] || outcome,
      gained:gained.concat(named), lost:lost, changes:(deltas || []).map(function(d){ return d.t; }) };
    this._pending.push(entry);
    this._post("narrate", payload, 15000).then(function(j){
      self._unpend(entry);
      if (!j.text || coreIdx < 0 || String(entry.t).slice(0, coreIdx) !== full.slice(0, coreIdx)) return;
      entry.t = full.slice(0, coreIdx) + j.text;
      entry.told = true;
      if (S && S.log) S.log.push({ turn:S.turnsUsed, type:"teller-narrate", input:cfg.input, text:j.text });
      if (S && S.phase !== "ended"){ renderAll(); saveGame(); }
    }).catch(function(){ self._unpend(entry); if (S && S.phase !== "ended") renderAll(); });
  },
  /* NPC：帶記憶回答；失敗就用規則層的台詞 */
  persona:function(npcId){
    if (npcId && NPCS[npcId]){
      var n = NPCS[npcId], att = S.attitudes[npcId] || 0, L = n.lines || {};
      var samples = [].concat(L.mid || [], L.high || [], L.low || []).slice(0, 3);
      return { name:n.name, title:n.title, note:n.note, samples:samples,
        mood: att >= 2 ? "親近" : (att <= -2 ? "戒備" : "觀望") };
    }
    var q = questById(S.quest);
    return { name:q.client, title:"委託人", note:q.desc, samples:[], mood:"著急又期待" };
  },
  memoryFor:function(key){
    var out = ((S.npcMem || {})[key] || []).slice(-8).map(function(m){ return "第 " + m.turn + " 幕：" + scrubQuoted(m.s); });
    (S.echoes || []).slice(-3).forEach(function(e){
      if (e.npcId !== key) out.push("聽說旅人在" + e.region + "的" + (ECHO_LABEL[e.type] || "話") + "：「" + safeQuote(e.text) + "」");
    });
    return out.slice(-10);
  },
  npcReply:function(entry, text, key, fallback){
    var self = this, persona = this.persona(key && NPCS[key] ? key : null);
    S.busy = true; S._listening = true;
    this._pending.push(entry);
    var done = function(ans, told){
      self._unpend(entry);
      S.busy = false; S._listening = false;
      if (!S || S.phase === "ended") return;
      entry.t = ans; if (told) entry.told = true;
      npcRemember(key, "你問「" + text.slice(0, 30) + "」，我答" + ans.slice(0, 40));
      S.log.push({ turn:S.turnsUsed, type:"npc-question", input:text, answer:ans, npcId:key, teller:!!told, region:regionNow().id });
      renderAll(); saveGame(); scrollDialogue();
    };
    this._post("npc", { ctx:this.ctx(), question:text, persona:persona, memory:this.memoryFor(key) }, 12000)
      .then(function(j){ done(j.text, true); })
      .catch(function(){ var f; try { f = fallback(); } catch (e){ f = "「……」"; } done(f, false); });
  }
};

/* ============================================================
   說書人公開介面：單一定義、具名管線（取代 byok→verify→leave
   等多層 capture-wrap）。Core 是原定義（上方物件字面量）；
   各功能模組只註冊具名 stage，不再覆寫公開函式。stage 未註冊
   時（模組尚未載入）行為等同該層尚不存在，與舊包裝的載入期
   語意一致。層序（外→內）：
   init：離席閘門 → BYOK 已設定（驗證閘門）→ 基礎（web／server）
   _post：離席閘門 → 驗證前置（must_keep）→ BYOK 直連或
          基礎路徑（scenePrev 注入 → 慢速放寬 → web／server）
          → 帳本文字守衛 → 驗證結算（protectedTail／失敗可見）
   ctx：core → companions → world → story（帳本三表）
   ============================================================ */
var TellerPipeline = {
  initBase:null,          /* webTeller 註冊；null 用 Teller.initCore（server health） */
  postBase:null,          /* webTeller 註冊；null 用 Teller._postCore（/api/teller） */
  byokConfigured:null,    /* byok 註冊：() => 是否已填 BYOK 金鑰 */
  byokPost:null,          /* byok 註冊：(teller,kind,body,ms) => Promise（直連） */
  novelByok:null,         /* byok 註冊：(src) => Promise（小說直連） */
  verifyGate:null,        /* verify 註冊：(teller) => BYOK 已設定時是否可入座 */
  stateByok:null,         /* verify 註冊：(teller) => 狀態字串 */
  postPrepare:null,       /* verify 註冊：(teller,kind,body) 送出前補 must_keep／ctx.story */
  postSettleOk:null,      /* verify 註冊：(teller,kind,body,result) => result（或 throw） */
  postSettleErr:null,     /* verify 註冊：(teller,kind,err) => throw（失敗可見） */
  postGuardText:null,     /* ledger 註冊：(kind,result) 清病句與近義重複 */
  scenePrevInject:null,   /* story/bridge 整合點：(kind,body) 基礎路徑才注入上一幕 */
  ctxCompanions:null,     /* story/core 整合點：(teller,ctx) 補 companions */
  ctxWorld:null,          /* story/conditions 整合點：(teller,ctx) 補 pace／party 等 */
  ctxStory:null,          /* verify 註冊：(teller,ctx) 補 story 三表 */
  narrateBefore:null,     /* story/bridge 整合點：(teller,args...) => 調整後 args 陣列或 null（在 verify 之前） */
  narrateAdjust:null,     /* verify 註冊：(args...) => 調整後 args 陣列或 null */
  narrateAfter:null,      /* story/bridge 整合點：(teller,entry) 敘事送出後收尾 */
  routeGuardianQuestion:null, /* verify 註冊：(teller,raw) => true 表示已處理 */
  isOff:null              /* leave 註冊：() => 是否離席（無 LLM） */
};

Teller.init = function(){
  if (TellerPipeline.isOff && TellerPipeline.isOff()){
    this.on = false; this.provider = null; return;
  }
  if (TellerPipeline.byokConfigured && TellerPipeline.byokConfigured()){
    this.provider = "byok";
    /* verify 尚未載入時等同舊 byok 層：已設定即入座；verify 載入後改走驗證閘門 */
    this.on = TellerPipeline.verifyGate ? TellerPipeline.verifyGate(this) : true;
    return;
  }
  this._disabled55 = false;
  this.provider = null;
  return (TellerPipeline.initBase || this.initCore).apply(this, arguments);
};

Teller._post = function(kind, body, ms){
  var self = this;
  if (TellerPipeline.isOff && TellerPipeline.isOff()){
    this.on = false;
    var offErr = new Error("teller-off"); offErr.code = "off";
    return Promise.reject(offErr);
  }
  body = body || {};
  if (TellerPipeline.postPrepare) TellerPipeline.postPrepare(this, kind, body);
  var inner;
  if (TellerPipeline.byokConfigured && TellerPipeline.byokConfigured()){
    inner = TellerPipeline.byokPost(this, kind, body, ms);
  } else {
    if (TellerPipeline.scenePrevInject) TellerPipeline.scenePrevInject(kind, body);
    /* 自己電腦上的說書人（slow）：等他的時間放寬三倍（原 seat 層，只作用於基礎路徑） */
    inner = (TellerPipeline.postBase || this._postCore)
      .call(this, kind, body, (ms || 12000) * (this.slow ? 3 : 1));
  }
  return inner.then(function(j){
    if (TellerPipeline.postGuardText) TellerPipeline.postGuardText(kind, j);
    if (TellerPipeline.postSettleOk) return TellerPipeline.postSettleOk(self, kind, body, j);
    return j;
  }).catch(function(e){
    if (TellerPipeline.postSettleErr) return TellerPipeline.postSettleErr(self, kind, e);
    throw e;
  });
};

Teller.ctx = function(){
  var c = this.ctxCore.apply(this, arguments);
  if (TellerPipeline.ctxCompanions) TellerPipeline.ctxCompanions(this, c);
  if (TellerPipeline.ctxWorld) TellerPipeline.ctxWorld(this, c);
  if (TellerPipeline.ctxStory) TellerPipeline.ctxStory(this, c);
  return c;
};

Teller.narrate = function(entry, core, coreIdx, cfg, outcome, deltas, invBefore){
  var args = [entry, core, coreIdx, cfg, outcome, deltas, invBefore];
  if (TellerPipeline.narrateBefore)
    args = TellerPipeline.narrateBefore.apply(null, [this].concat(args)) || args;
  if (TellerPipeline.narrateAdjust)
    args = TellerPipeline.narrateAdjust.apply(null, args) || args;
  var r = this.narrateCore.apply(this, args);
  if (TellerPipeline.narrateAfter) TellerPipeline.narrateAfter(this, args[0]);
  return r;
};

Teller.routeFree = function(raw){
  if (TellerPipeline.routeGuardianQuestion && TellerPipeline.routeGuardianQuestion(this, raw)) return;
  return this.routeFreeCore.apply(this, arguments);
};

Teller.tellerState55 = function(){
  if (TellerPipeline.isOff && TellerPipeline.isOff()) return "off";
  if (TellerPipeline.stateByok) return TellerPipeline.stateByok(this);
  return this.on ? "verified" : "off";
};

/* NPC 的故事記憶：只記這個人親眼看到或聽到的事 */
function npcRemember(key, s, turn){
  if (!key || !S) return;
  if (!S.npcMem) S.npcMem = {};
  var arr = S.npcMem[key] || (S.npcMem[key] = []);
  arr.push({ turn:turn || S.turnsUsed + (S.awaiting ? 0 : 1), s:scrubQuoted(s).slice(0, 90) });
  if (arr.length > 20) arr.splice(0, arr.length - 20);
}

function tavernSpeaker(){
  if (S.mode !== "tavern" || !S.quest || S.phase !== "event" || !S.current || !S.current.skel) return null;
  return S.current.skel.stage === 0 ? questById(S.quest).client : null;
}

function tavernClientAnswer(text){
  var q = questById(S.quest), d = String(S.current.skel.desc || ""), m = d.match(/「[^」]{4,80}」/);
  if (/報酬|謝禮|錢|多少/.test(text)) return "「錢不會少你的。」" + q.client + "拍了拍口袋，「先把事情辦好。」";
  var hint = EVENT_HINTS[S.current.skel.id] || "";
  if (/(怎麼辦|怎麼做|建議|從哪|先做什麼|有什麼線索|線索)/.test(text) && hint)
    return "「我只知道這些。」" + q.client + "壓低聲音：「" + hint.replace(/[。]$/, "") + "。」";
  if (/(危險|小心|會不會|安全)/.test(text))
    return "「我要是知道安不安全，就不會來找你了。」" + q.client + "搓著手，「你自己小心。」";
  if (/(你是誰|你叫什麼|你自己|為什麼找我|為什麼是我)/.test(text))
    return "「我就是" + q.client + "。酒館老闆說你靠得住，我才來找你的。」";
  S._clientAsk = (S._clientAsk || 0) + 1;
  if (S._clientAsk % 2 === 0) return "「我知道的都說了。」" + q.client + "嘆了口氣，「剩下的，只能靠你去看。」";
  return "「你問我？」" + q.client + "想了想，壓低聲音又提醒你一句：" + (m ? m[0] : "「拜託你了。」");
}
