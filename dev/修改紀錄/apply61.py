#!/usr/bin/env python3
# v61 Antigravity 問題文件全排查修復（基於 v60）。冪等：已 v61 跳過。
import os
ROOT = os.path.expanduser("~/workspace/goals/three-person-final-project/huixiang-repo/huixiang-main")

REPL = [
 # 2 營火 song：呈現不種、重建依入隊、營火查在隊
 ('        if (e.type !== "event-start") return;',
  '        if (e.type === "companion-join" && e.companion === "bard") plant("song");\n        if (e.type !== "event-start") return;'),
 ('      if (id === "comp_bard"){ Story50.plant("song"); }\n', ''),
 ('      if (id === "campfire" && Story50.st() && Story50.st().ledger.song &&',
  '      if (id === "campfire" && S.party.some(function(p){ return p.id === "bard"; }) && Story50.st() && Story50.st().ledger.song &&'),
 # joinParty 成功才種 song（Story50 可能未定義時保護）
 ('  S.log.push({ turn:S.turnsUsed, type:"companion-join", companion:id, name:C.name, event:evName });',
  '  S.log.push({ turn:S.turnsUsed, type:"companion-join", companion:id, name:C.name, event:evName });\n  if (id === "bard" && typeof Story50 !== "undefined") { try { Story50.plant("song"); } catch(e){} }'),
 # 2 門前凱恩/洛恩在場判定
 ('          if (n.t.indexOf("凱恩站在") < 0)',
  '          if ((S.log || []).some(function(e){ return e.type === "event-start" && e.skel === "faction"; }) && n.t.indexOf("凱恩站在") < 0)'),
 ('          if (n.t.indexOf("洛恩站在") < 0)',
  '          if (S.party.some(function(p){ return p.id === "bard"; }) && n.t.indexOf("洛恩站在") < 0)'),
 # 2 結局洛恩：曾入隊才寫
 ('        if (t.indexOf("琴聲完整") < 0)',
  '        if ((S.log || []).some(function(e){ return e.type === "companion-join" && e.companion === "bard"; }) && t.indexOf("琴聲完整") < 0)'),
 # 5 道具/換裝不覆蓋主敘事：res -> item（renderDialogue 不選 item 當主文）
 ('pushStory("res", name === "藥水"', 'pushStory("item", name === "藥水"'),
 ('pushStory("res", "你翻開筆記本', 'pushStory("item", "你翻開筆記本'),
 ('pushStory("res", name === "星核"', 'pushStory("item", name === "星核"'),
 ('pushStory("res", "你把命運骰子握在掌心', 'pushStory("item", "你把命運骰子握在掌心'),
 ('pushStory("res", "回響鈴輕輕響了一聲', 'pushStory("item", "回響鈴輕輕響了一聲'),
 ('  pushStory("res", line + (prev ?', '  pushStory("item", line + (prev ?'),
 # 5 繼續鎖輸入（無 NPC 提問對象時；有 NPC 保留提問）
 ('      var lock = !!(S._rerollPending || S.levelUpOpen || S.skillLearnOpen || (S.awaiting && S.pendingNext === "guardian-bargain"));',
  '      var npcAsk = S.phase === "event" && S.current && (S.current.npcId || (typeof tavernSpeaker === "function" && tavernSpeaker()));\n'
  '      var lock = !!(S._rerollPending || S.levelUpOpen || S.skillLearnOpen || (S.awaiting && S.pendingNext === "guardian-bargain") || (S.awaiting && !npcAsk));\n'
  '      if (S.awaiting && npcAsk && !lock) input.placeholder = "可向眼前的人提問，或按繼續";'),
 # 5 awaiting 非問句提示改 toast 不洗結算
 ('''      pushStory("me", text);
      pushStory("sys", "這一幕已經落幕。先往下走，到了下一幕再說。");
      renderAll(); return;''',
  '''      toast("這一幕已經落幕。先往下走，到了下一幕再說。");
      return;'''),
 # 6 權柄次數下限按鈕禁用
 ('''  var tradeBtns = AUTH_TRADES.map(function(tr){
    var on = trades.indexOf(tr.id) >= 0;
    return "<button type='button' class='btn ghost sys-btn" + (on ? " on" : "") + "' data-sys='auth-trade' data-arg='" + tr.id + "'>" +
      (on ? "✔ " : "") + tr.label + "，威力 +1</button>";
  }).join("");''',
  '''  var tradeBtns = AUTH_TRADES.map(function(tr){
    var on = trades.indexOf(tr.id) >= 0;
    var noUses = tr.id === "uses" && v.uses <= 1;
    return "<button type='button' class='btn ghost sys-btn" + (on ? " on" : "") + "' data-sys='auth-trade' data-arg='" + tr.id + "'" + (noUses ? " disabled" : "") + ">" +
      (on ? "✔ " : "") + (noUses ? "次數已達下限 1 次，不能再換" : tr.label + "，威力 +1") + "</button>";
  }).join("");'''),
 # 6 Lv1 cap=0 文案分流（三處 + 大廳副標）
 ('    if (!pts && owned.length >= Math.floor((t.level || 1) / 2)){',
  '    if (!pts && Math.floor((t.level || 1) / 2) === 0){\n'
  '      h += sysNote("升至 Lv.2 後解鎖第一格隨身權柄。");\n'
  '    } else if (!pts && owned.length >= Math.floor((t.level || 1) / 2)){'),
 ('    h += "<p class=\'sys-note\'><b>技能庫</b>：" + (pts ? "挑一份帶在身上。" : "現在沒有空位，先放回一份才能挑。") + "</p><div class=\'lvl-grid\'>" +',
  '    h += "<p class=\'sys-note\'><b>技能庫</b>：" + (pts ? "挑一份帶在身上。" : (Math.floor((t.level || 1) / 2) === 0 ? "Lv.2 解鎖第一格後才能挑。" : "現在沒有空位，先放回一份才能挑。")) + "</p><div class=\'lvl-grid\'>" +'),
 ('      if (!authorityPoints(t)){ toast("現在沒有空位，先把身上的權柄放回技能庫。"); return; }',
  '      if (!authorityPoints(t)){ toast(Math.floor((t.level || 1) / 2) === 0 ? "升至 Lv.2 後解鎖第一格隨身權柄。" : "現在沒有空位，先把身上的權柄放回技能庫。"); return; }'),
 ('  if (au) au.textContent = t ? (authorityPoints(t) ? "可領 " + authorityPoints(t) + " 份" : "已領完") : "主神賦予";',
  '  if (au) au.textContent = t ? (authorityPoints(t) ? "可領 " + authorityPoints(t) + " 份" : (Math.floor((t.level || 1) / 2) === 0 ? "Lv.2 解鎖" : "已領完")) : "主神賦予";'),
 # 7 放棄確認不自動重置（15 秒 + 明示再按一次；到期只還原標籤但保留 armed 判斷窗拉長）
 ('      if (!armedAt || now - armedAt > 6000){',
  '      if (!armedAt || now - armedAt > 15000){'),
 ('        reset = setTimeout(function(){ armedAt = 0; label(b, false); }, 6000);',
  '        b.textContent = "確定放棄？再按一次";\n        reset = setTimeout(function(){ armedAt = 0; label(b, false); }, 15000);'),
 # 7 卸下：狀態 equipOff + syncEquip 不自動補裝 + equipItem 清除 + 詳情鈕
 ('''    var cur = S.equip[slot];
    if (cur && (inv.indexOf(cur) < 0 || equipSlotOf(cur) !== slot)) cur = null;
    if (!cur){''',
  '''    var cur = S.equip[slot];
    if (cur && (inv.indexOf(cur) < 0 || equipSlotOf(cur) !== slot)) cur = null;
    if (!cur && !(S.equipOff && S.equipOff[slot])){'''),
 ('  S.equip[slot] = name;\n  var lines = EQUIP_LINES[slot];',
  '  S.equip[slot] = name;\n  if (S.equipOff) delete S.equipOff[slot];\n  var lines = EQUIP_LINES[slot];'),
 ('  if (isEquipped(name)) return \'<br /><span class="pd-desc">已裝在\' + EQUIP_SLOTS[it.slot] + "格，效果生效中。</span>";',
  '  if (isEquipped(name)) return \'<br /><span class="pd-desc">已裝在\' + EQUIP_SLOTS[it.slot] + \'格，效果生效中。</span><br /><button type="button" data-unequip="\' + esc(name) + \'">卸下</button>\';'),
 # 7 羈絆標籤去（隱藏）
 ('rows.push(["羈絆（隱藏）",', 'rows.push(["與這片土地的牽絆",'),
 # 7 創角空值確認（第一次點提示、第二次才以無名旅人出發）
 ('''  $("btn-summon").addEventListener("click", function(){
    var v = $("seed-input").value.trim();''',
  '''  $("btn-summon").addEventListener("click", function(){
    var nameEl = $("char-name"), bgEl = $("char-bg");
    if (((nameEl && !nameEl.value.trim()) || (bgEl && !bgEl.value.trim())) && !$("btn-summon").dataset.emptyOk){
      $("btn-summon").dataset.emptyOk = "1";
      toast("名字或來歷留空，將以「無名旅人」出發。再按一次接受召喚確認。");
      if (nameEl && !nameEl.value.trim()) nameEl.focus({ preventScroll:true });
      return;
    }
    delete $("btn-summon").dataset.emptyOk;
    var v = $("seed-input").value.trim();'''),
 # 7 Pages 404：靜態網域不探 health/config/novel（localhost 才探）
 ('    if (/[?&]teller=off/.test(location.search)) return;\n    this._fetch("/api/teller/health"',
  '    if (/[?&]teller=off/.test(location.search)) return;\n'
  '    if (!/^(localhost|127\\.0\\.0\\.1|\\[::1\\])$/.test(location.hostname)) return; /* 靜態託管無後端，不打 /api 產生 404；BYOK 直連不受影響 */\n'
  '    this._fetch("/api/teller/health"'),
 ('  function openTellerSeat(){\n    tcFetch("/api/teller/config")',
  '  function openTellerSeat(){\n'
  '    if (!/^(localhost|127\\.0\\.0\\.1|\\[::1\\])$/.test(location.hostname)){ toast("這裡沒有說書人可請，規則之書會照常講述。"); return; }\n'
  '    tcFetch("/api/teller/config")'),
 ('  if (!/^https?:$/.test(location.protocol) || typeof fetch !== "function") return Promise.resolve({ ok:false, error:"file" });\n  return Teller._fetch("/api/teller/health"',
  '  if (!/^https?:$/.test(location.protocol) || typeof fetch !== "function") return Promise.resolve({ ok:false, error:"file" });\n'
  '  if (!/^(localhost|127\\.0\\.0\\.1|\\[::1\\])$/.test(location.hostname)) return Promise.resolve({ ok:false, error:"off" });\n'
  '  return Teller._fetch("/api/teller/health"'),
 # 二3 scrollDialogue 不搶舞台：僅對話框完全不在視窗內才捲
 ('''function scrollDialogue(){
  var d = $("dialogue");
  if (d && S && S.phase !== "ended") d.scrollIntoView({ block:"nearest" });
}''',
  '''function scrollDialogue(){
  var d = $("dialogue");
  if (!d || !S || S.phase === "ended") return;
  var r = d.getBoundingClientRect();
  if (r.bottom < 0 || r.top > window.innerHeight) d.scrollIntoView({ block:"nearest" });
}'''),
 # 二4 propArt 未知不貼背景圖，退剪影事件圖 traveler
 ('  return artImg(ART.bg(regionId || "forest")); /* 未知道具才退回區域圖 */',
  '  return artImg(ART.ev.traveler); /* 未知道具退回旅人圖，不把背景圖貼在自己前面 */'),
]

FIX61 = r'''
  /* v61 Antigravity 問題文件修復層：守衛 + CSS 權重（不靠注入順序） */
  (function(){
    if (window.__fix61) return; window.__fix61 = 1;
    /* 1 守護者明確答題不擲骰：亂答走失敗結算，不靠骰過關 */
    if (typeof resolveAction === "function"){
      var prevResolve = resolveAction;
      resolveAction = function(cfg){
        try {
          if (cfg && cfg.special === "guardian" && !cfg.logicSkip &&
              /^\s*(我的回答是|我的答案是|答案是)\s*[:：]/.test(String(cfg.input || ""))){
            cfg = Object.assign({}, cfg, { attr:null, dc:0, guessWrong:true,
              autoCheck:function(){ return false; } });
          }
          /* 3 真 unknown 沒說清：澄清不結算（明確拒絕已由 Verdict 分流） */
          if (cfg && cfg.verdictRoute === "unknown-safe54"){
            pushStory("n", "你開口了，卻沒把意思說清。對方等著你再說一次。");
            if (typeof presentClarify === "function") presentClarify();
            renderAll(); saveGame(); return;
          }
        } catch(e){}
        return prevResolve.apply(this, arguments.length ? [cfg].concat([].slice.call(arguments, 1)) : arguments);
      };
    }
    /* 3 明確拒絕不進 unknown-safe：清 unknown 走既有 disengage */
    if (typeof Verdict === "object" && Verdict.route){
      var prevRoute = Verdict.route;
      Verdict.route = function(sk, intentId, text, parse){
        try {
          if (parse && parse.unknown && parse.stance && typeof Stance === "object" && Stance.negative(parse.stance)){
            parse = Object.assign({}, parse, { unknown:false });
          }
        } catch(e){}
        return prevRoute.call(this, sk, intentId, text, parse);
      };
    }
    /* 4 liar 證據型式直過（靴子/裙襬乾 + 沒涉溪 + 說謊，三者齊備；否定不直過） */
    if (typeof LogicJudge === "object" && LogicJudge.judge){
      var prevJudge = LogicJudge.judge;
      LogicJudge.judge = function(text, kind, regionId){
        try {
          var t = String(text || "");
          if ((kind === "liar" || regionId === "liar") &&
              /(靴子|裙襬|鞋)[^，。]{0,4}不是乾|不乾/.test(t)){
            return { pass:false, reason:"negated61", guess:true };
          }
          if ((kind === "liar" || regionId === "liar") &&
              /(靴子|裙襬|鞋)[^，。]{0,8}乾/.test(t) && !/(靴子|裙襬|鞋)[^，。]{0,4}不是乾|不乾|濕/.test(t) &&
              /(沒|沒有|未)[^，。]{0,4}(涉|走過|過溪|下水)/.test(t) &&
              /(說謊|騙|假)/.test(t)){
            return { pass:true, reason:"evidence61", hits:["靴子是乾的","沒涉過溪"] };
          }
        } catch(e){}
        return prevJudge.apply(this, arguments);
      };
    }
    /* 4 提示文案分流：真謎題幕保留推理，其餘關鍵幕改證據+決定 */
    if (typeof checkModeText === "function"){
      var prevCheck = checkModeText;
      var PUZZLE = { liar:1, faction:1, runes:1, altar:1, rift:1, echo:1, guardian:1 };
      checkModeText = function(skelId){
        var r = prevCheck.apply(this, arguments);
        try {
          if (!PUZZLE[skelId] && /寫出推理/.test(r) && !/酒館委託|危險/.test(r))
            return "關鍵抉擇：需要判定；說出你看見的證據＋你的決定，或單純離開（「離開」「不關我的事」），可免判定。";
        } catch(e){}
        return r;
      };
    }
    /* 7 卸下鈕 delegation */
    document.addEventListener("click", function(ev){
      var b = ev.target && ev.target.closest ? ev.target.closest("[data-unequip]") : null;
      if (!b || !S) return;
      var name = b.getAttribute("data-unequip"), slot = equipSlotOf(name);
      if (!slot) return;
      if (!S.equipOff) S.equipOff = {};
      S.equipOff[slot] = true; S.equip[slot] = null;
      pushStory("item", "你把〈" + name + "〉卸下，收回背包裡。");
      S.log.push({ turn:S.turnsUsed, type:"unequip", item:name, slot:slot });
      renderAll(); saveGame();
      if (typeof openDrawer === "function") openDrawer("panel-pack");
    });
    /* 二 CSS：html body + !important 壓舊層權重 */
    var st = document.createElement("style"); st.id = "fix61-style";
    st.textContent = [
      "html body #view-game .stage .actor.foe.big{width:min(37%,336px,35dvh)!important}",
      "html body #view-game .stage .actor.foe{width:min(26%,228px,30dvh)!important}",
      "html body #view-game .stage .actor.player{width:min(23%,198px,32dvh)!important}",
      "html body #view-game .stage::before{inset:4px!important;opacity:.55!important}",
      "html body #view-game #statusbar button{min-height:44px!important;padding:6px 12px!important}",
      "html body .alloc-head button,html body .item-row button,html body .icon-chip,html body .cat-flow-open,html body #cat-flow-dialog .cat-flow-close{min-height:44px!important}",
      "html body .alloc-cell .pm button{width:44px!important;height:44px!important;min-height:44px!important;flex:0 0 auto!important}",
      "html,body{overflow-x:clip!important}",
      "html body .toast{z-index:120!important}",
      "html body .avatar-opt .ao-k,html body .avatar-opt .ao-it{white-space:nowrap!important}",
      "html body .suggest-card .smeta{text-wrap:balance!important}",
      "html body #view-game .scene-img.dim{filter:saturate(.8) contrast(1.05) brightness(.72)!important}",
      "html body .anomaly-night{background:rgba(10,16,44,.28)!important}",
      "@media (max-width:640px){",
      "html body #view-game .stage .actor.foe.big{width:min(55%,29dvh)!important}",
      "html body #view-game .stage .actor.player{width:min(33%,26dvh)!important}",
      "html body .alloc-rows{grid-template-columns:repeat(3,minmax(0,1fr))!important}",
      "html body #view-start .cover{height:214px!important}",
      "html body #view-start .cover-img,html body #view-start .cover-shade{top:56px!important;height:calc(100% - 56px)!important}",
      "html body .toast{bottom:calc(92px + env(safe-area-inset-bottom,0px))!important}",
      "html body .avatar-row{max-height:none!important;overflow:visible!important}",
      "html body #view-game .stage{scroll-margin-top:104px!important}",
      "}"
    ].join("\n");
    document.head.appendChild(st);
  })();
'''

for rel in ["index.html", "web/index.html"]:
    path = os.path.join(ROOT, rel)
    s = open(path, encoding="utf-8").read()
    if 'GAME_VERSION = "v61"' in s:
        print(rel, "already v61, skip"); continue
    assert 'GAME_VERSION = "v60"' in s, rel
    for old, new in REPL:
        n = s.count(old)
        assert n >= 1, (rel, old[:70], n)
        s = s.replace(old, new, 1)
    s = s.replace('GAME_VERSION = "v60"', 'GAME_VERSION = "v61"', 1)
    idx = s.rfind("</script>")
    s = s[:idx] + FIX61 + "\n" + s[idx:]
    open(path, "w", encoding="utf-8").write(s)
    print(rel, "ok", len(s))
print("done")
