# 技能搬回主神大廳（權柄之座）＋自創技能評估報告與自選代價
import sys
JS = r'''/* ---------- 權柄之座：主神在大廳賦予技能 ----------
   旅途中升級只給屬性或特質；每 2 級累積一份權柄，回大廳在這裡領。
   可領份數＝floor(等級 / 2) − 已有技能數，舊存檔不必另存欄位。 */
var AUTH_TRADES = [
  { id:"uses", label:"次數減 1", note:"每趟路少用一次" },
  { id:"cd", label:"冷卻加 2 回合", note:"用完要等更久" },
  { id:"hp", label:"使用後 HP -6", note:"權柄向身體收費" }
];
var AUTH_V = null;
function authorityPoints(t){
  if (!t) return 0;
  return Math.max(0, Math.floor((t.level || 1) / 2) - ((t.skills || []).length));
}
function authBestMod(t, attr){
  var st = (t && t.stats) || {};
  if (attr !== "all") return attrMod(st[attr] || 10);
  return Math.max.apply(null, ATTRS.map(function(a){ return attrMod(st[a] || 10); }));
}
function authRate(dc, mod, bonus){
  var need = dc - mod - bonus;
  return Math.round(Math.max(0, Math.min(20, 21 - need)) / 20 * 100);
}
function authUsesIn(turns, uses, cd){
  return Math.min(uses, Math.floor((turns - 1) / Math.max(1, cd)) + 1);
}
function authApplyTrades(v, trades){
  var sk = { bonus:v.bonus, uses:v.uses, cooldown:v.cooldown, debuff:v.debuff || "" };
  var cap = v.maxBonus + 1;
  trades.forEach(function(id){
    if (sk.bonus >= cap) return;
    if (id === "uses" && sk.uses > 1){ sk.uses -= 1; sk.bonus += 1; }
    else if (id === "cd"){ sk.cooldown += 2; sk.bonus += 1; }
    else if (id === "hp"){ sk.debuff = (sk.debuff ? sk.debuff + "；" : "") + "使用後 HP -6（自選代價）"; sk.bonus += 1; }
  });
  return sk;
}
function authReportHtml(v, t, trades){
  var sk = authApplyTrades(v, trades);
  var mod = authBestMod(t, v.attr);
  var who = v.attr === "all" ? "最擅長的屬性" : ATTR_NAME[v.attr];
  var rows = [];
  rows.push("① 強度檢查：請求威力 +" + v.requested + "，Lv." + t.level + " 的上限 +" + v.maxBonus +
    (v.hits.length ? "（強度詞：" + v.hits.join("、") + "）" : "") + (v.over ? "，超出上限，權柄被削弱。" : "，在上限之內。"));
  v.seals.forEach(function(n){ rows.push("② 特殊能力：" + n); });
  rows.push("③ 對照技能庫：專精技能 +3（3 次、冷卻 2 回合）；任意判定 +2。這份權柄 " +
    (v.attr === "all" ? "任意" : ATTR_NAME[v.attr]) + "判定 +" + sk.bonus + "，" + sk.uses + " 次，冷卻 " + sk.cooldown + " 回合。");
  rows.push("④ 三種難度試擲（以" + who + "修正 " + fmtSigned(mod) + " 估算）：" +
    [["日常", 10], ["險境", 13], ["守護者", 16]].map(function(x){
      return x[0] + "（難度 " + x[1] + "）" + authRate(x[1], mod, 0) + "% → " + authRate(x[1], mod, sk.bonus) + "%";
    }).join("；") + "。");
  rows.push("⑤ 不同故事：碎片試煉 16 回合裡最多用 " + authUsesIn(16, sk.uses, sk.cooldown) + " 次；酒館委託約 6 回合，最多用 " +
    authUsesIn(6, sk.uses, sk.cooldown) + " 次。每一趟路開始時次數回滿。");
  if (sk.debuff) rows.push("⑥ 代價：" + sk.debuff + "。");
  if (v.effect) rows.push("⑦ 特色保留：" + v.effect.label + "——" +
    (v.effect.kind === "heal" ? "判定成功時回復 8 HP" : (v.effect.kind === "bond" ? "判定成功時羈絆 +1" : "判定成功時下一次判定 +1")) + "。");
  if (v.unlock) rows.push("⑧ 成長：" + v.unlock);
  var tradeBtns = AUTH_TRADES.map(function(tr){
    var on = trades.indexOf(tr.id) >= 0;
    return "<button type='button' class='btn ghost sys-btn" + (on ? " on" : "") + "' data-sys='auth-trade' data-arg='" + tr.id + "'>" +
      (on ? "✔ " : "") + tr.label + "，威力 +1</button>";
  }).join("");
  return "<div class='verdict-card'><span class='vc-k'>主 神 裁 定</span>" +
    "<div class='vc-name'>〈" + esc(v.name) + "〉</div>" +
    "<div class='vc-row'>你寫下的願望：〈" + esc(v.originalName) + "〉" + esc(v.desc) + "</div>" +
    rows.map(function(r){ return "<div class='vc-row'>" + esc(r) + "</div>"; }).join("") +
    "<div class='vc-row'><b>想要更強？</b>自己提出代價，天平最多讓你多 +1（上限 +" + (v.maxBonus + 1) + "）。</div>" +
    "<div class='auth-trades'>" + tradeBtns + "</div>" +
    "<div style='margin-top:12px;display:flex;gap:8px;flex-wrap:wrap'>" +
    "<button type='button' class='btn sys-btn' data-sys='auth-accept'>接受這份權柄</button>" +
    "<button type='button' class='btn ghost sys-btn' data-sys='auth-back'>改寫願望</button></div></div>";
}
function openAuthority(){
  var m = loadMeta(), t = activeTraveler(m);
  var h = "<span class='locked-kicker'>權 柄 之 座 · 主 神 賦 予</span>" +
    "<p class='locked-oracle'>「走得越遠，我給得越多。」</p>";
  if (!t){
    h += sysNote("眾魂之座還沒有旅人。先走一趟試煉，讓霧記下你的名字，再回來領權柄。");
    openHomeModal("權柄之座", h); bindModalButtons(); return;
  }
  if (AUTH_V){ h += authReportHtml(AUTH_V.v, t, AUTH_V.trades); openHomeModal("權柄之座", h); bindModalButtons(); return; }
  var pts = authorityPoints(t);
  h += sysNote("白話說明：旅人每升 2 級，主神多給一份權柄，只在這裡領。領到的技能跟著這位旅人進每一趟試煉，開局時次數回滿。" +
    "目前旅人 <b>" + esc(t.name) + "</b> Lv." + (t.level || 1) + "，可領 <b>" + pts + "</b> 份。");
  var owned = (t.skills || []);
  h += "<div class='sys-row'><span class='sys-shop-main'><b>已有權柄</b><br /><small>" +
    (owned.length ? owned.map(function(sk){ return esc((sk.icon || "✦") + " " + sk.name) + "（" + (sk.attr === "all" ? "任意" : ATTR_NAME[sk.attr]) +
      " +" + sk.bonus + " · " + (sk.maxUses || sk.uses) + " 次 · 冷卻 " + sk.cooldown + "）"; }).join("<br />") : "還沒有。") + "</small></span></div>";
  if (!pts){
    var next = (Math.floor((t.level || 1) / 2) + 1) * 2;
    if (owned.length >= Math.floor((t.level || 1) / 2)) h += sysNote("下一份權柄在 Lv." + next + "。在試煉裡累積經驗，回來再領。");
    openHomeModal("權柄之座", h); bindModalButtons(); return;
  }
  var ids = owned.map(function(x){ return x.id; });
  h += "<p class='sys-note'><b>技能庫</b>：直接領一份。</p><div class='lvl-grid'>" +
    SKILL_LIBRARY.filter(function(x){ return ids.indexOf(x.id) < 0; }).map(function(sk){
      return "<button type='button' class='lvl-card sys-btn' data-sys='auth-lib' data-arg='" + sk.id + "'><span class='kind'>技 能 庫</span>" +
        "<span class='mark'>" + esc(sk.icon) + "</span><span class='name'>" + esc(sk.name) + "</span>" +
        "<span class='desc'>" + esc(sk.desc) + "<br />" + sk.uses + " 次 · 冷卻 " + sk.cooldown + " 回合</span></button>";
    }).join("") + "</div>";
  h += "<div class='skill-form'><b>自創權柄</b>" +
    "<label for='auth-name'>技能名稱</label><input id='auth-name' type='text' maxlength='16' autocomplete='off' placeholder='例如：讀心術' />" +
    "<label for='auth-desc'>技能描述（寫清楚它能做什麼）</label><textarea id='auth-desc' maxlength='120' placeholder='例如：能讀取所有人的心思，隨時使用'></textarea>" +
    "<div style='margin-top:10px'><button type='button' class='btn sys-btn' data-sys='auth-eval'>交給主神裁定</button></div>" +
    "<p class='sys-note'>主神會用固定的步驟秤它：強度、特殊能力、和技能庫比、三種難度試擲、不同長度的故事。太重的願望會被削弱或封印，你也可以自己提出代價換更強。</p></div>";
  openHomeModal("權柄之座", h); bindModalButtons();
}
function authAction(act, arg){
  var m = loadMeta(), t = activeTraveler(m);
  if (!t){ openAuthority(); return; }
  if (act === "auth-lib"){
    if (!authorityPoints(t)){ toast("目前沒有可領的權柄。"); return; }
    var lib = null; SKILL_LIBRARY.forEach(function(x){ if (x.id === arg) lib = x; });
    if (!lib) return;
    t.skills = t.skills || [];
    t.skills.push({ id:lib.id, name:lib.name, icon:lib.icon, attr:lib.attr, bonus:lib.bonus,
      uses:lib.uses, maxUses:lib.uses, cooldown:lib.cooldown, cdUntil:0, desc:lib.desc, custom:false });
    t.grown = true; saveMeta(m); openAuthority(); refreshHallSystems();
    toast("主神把權柄〈" + lib.name + "〉放進你掌心。");
    return;
  }
  if (act === "auth-eval"){
    if (!authorityPoints(t)){ toast("目前沒有可領的權柄。"); return; }
    var name = stripTags(($("auth-name") || {}).value || "").trim();
    var desc = stripTags(($("auth-desc") || {}).value || "").trim();
    if (!name || !desc){ toast("先寫下技能名稱與描述，主神才能裁定。"); return; }
    AUTH_V = { v:SkillEvaluator.evaluate(name, desc, t.level || 1), trades:[] };
    openAuthority(); return;
  }
  if (act === "auth-trade" && AUTH_V){
    var i = AUTH_V.trades.indexOf(arg);
    if (i >= 0) AUTH_V.trades.splice(i, 1);
    else if (AUTH_V.trades.length < 1) AUTH_V.trades.push(arg);
    else { AUTH_V.trades = [arg]; }
    openAuthority(); return;
  }
  if (act === "auth-back"){ AUTH_V = null; openAuthority(); return; }
  if (act === "auth-accept" && AUTH_V){
    if (!authorityPoints(t)){ AUTH_V = null; toast("目前沒有可領的權柄。"); openAuthority(); return; }
    var v = AUTH_V.v, sk = authApplyTrades(v, AUTH_V.trades);
    t.skills = t.skills || [];
    t.skills.push({ id:"custom-" + Date.now(), name:v.name, icon:"✦", attr:v.attr, bonus:sk.bonus,
      uses:sk.uses, maxUses:sk.uses, cooldown:sk.cooldown, cdUntil:0, desc:v.desc, debuff:sk.debuff,
      effect:v.effect || null, custom:true, verdict:{ requested:v.requested, maxBonus:v.maxBonus, seals:v.seals, trades:AUTH_V.trades.slice() } });
    t.grown = true; AUTH_V = null; saveMeta(m); openAuthority(); refreshHallSystems();
    toast("主神把權柄〈" + v.name + "〉放進你掌心。");
  }
}
/* ---------- 恩賜天平 ---------- */'''
ICON = '''            <button type="button" class="hall-icon" id="btn-authority" aria-label="權柄之座：領取主神賦予的技能">
              <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M24 5l3 7 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z"/><path d="M10 42c2-8 8-12 14-12s12 4 14 12"/><path d="M6 42h36"/></svg><span class="hi-name">權柄之座</span><span class="hi-sub" id="authority-sub">主神賦予</span><span class="hi-plain">領取技能 · 自創技能</span>
            </button>
            <button type="button" class="hall-icon" id="btn-grace"'''
import sys
for p in sys.argv[1:]:
    s=open(p,encoding='utf-8').read()
    def rep(a,b,n=1):
        global s
        c=s.count(a); assert c==n,(p,a[:70],c); s=s.replace(a,b)
    rep('/* ---------- 恩賜天平 ---------- */\nfunction openGraceShop', JS + '\nfunction openGraceShop')
    rep('            <button type="button" class="hall-icon" id="btn-grace"', ICON)
    rep('  $("btn-grace").addEventListener("click", openGraceShop);',
        '  $("btn-grace").addEventListener("click", openGraceShop);\n  $("btn-authority").addEventListener("click", function(){ AUTH_V = null; openAuthority(); });')
    rep('function sysAction(act, arg, btn){\n  var m = loadMeta();',
        'function sysAction(act, arg, btn){\n  if (act.indexOf("auth-") === 0){ authAction(act, arg); return; }\n  var m = loadMeta();')
    rep('  if (gr) gr.textContent = "恩賜點數 " + m.grace;',
        '  if (gr) gr.textContent = "恩賜點數 " + m.grace;\n  var au = $("authority-sub");\n  if (au) au.textContent = t ? (authorityPoints(t) ? "可領 " + authorityPoints(t) + " 份" : "已領完") : "主神賦予";')
    # 旅途中升級不再給技能
    rep('if (S.level % 2 === 0){ S.pendingSkill = (S.pendingSkill || 0) + 1; deltas.push({ t:"✦ 主神權柄可領取（每 2 級學技能）", up:true}); }',
        'if (S.level % 2 === 0){ deltas.push({ t:"✦ 主神權柄 +1：回大廳到「權柄之座」領取", up:true}); }')
    rep('    S.pendingSkill = S.pendingSkill || 0;\n    S.skillLearnOpen = !!S.skillLearnOpen;\n    S.skillOptions = S.skillOptions || null;',
        '    /* 舊存檔：旅途中未領的技能改到大廳「權柄之座」領（份數由等級推算） */\n    S.pendingSkill = 0;\n    S.skillLearnOpen = false;\n    S.skillOptions = null; S._skillVerdict = null;')
    # 結算提示
    rep("'<br />殘響圖鑑 ' + pr.got + \" / \" + pr.total + \"——霧會替你記著。回到大廳，門還開著。</div></div>\";",
        "'<br />殘響圖鑑 ' + pr.got + \" / \" + pr.total + \"——霧會替你記著。回到大廳，門還開著。\" + authEndHint() + \"</div></div>\";")
    rep("'），可在大廳「恩賜天平」換開局道具。</div></div>';\n  $(\"end-story\")",
        "'），可在大廳「恩賜天平」換開局道具。' + authEndHint() + '</div></div>';\n  $(\"end-story\")")
    rep('function authorityPoints(t){', 'function authEndHint(){\n  var n = authorityPoints(activeTraveler(loadMeta()));\n  return n ? "<br />主神權柄可領 <b>" + n + "</b> 份：回大廳到「權柄之座」領取技能。" : "";\n}\nfunction authorityPoints(t){')
    # 說明文字
    rep('每 2 級學一個技能——從技能庫選，或自己創一個，由主神裁定強度：太強的願望會被削弱、封印，但特色效果會保留，威力不弱於技能庫。',
        '每升 2 級，主神多給一份權柄，回大廳到「權柄之座」領：從技能庫選，或自己創一個，由主神用固定步驟裁定強度，太強的願望會被削弱或封印，也可以自己提出代價換更強。')
    rep('      .tab-page[hidden]{ display:none; }',
        '      .tab-page[hidden]{ display:none; }\n      .hall-icons > .hall-icon:last-child:nth-child(3n+1){ grid-column:2; }\n      .auth-trades{ display:flex; flex-wrap:wrap; gap:6px; margin-top:6px; }\n      .auth-trades .on{ border-color:var(--gold); color:var(--gold); }\n      #home-modal-body .lvl-grid{ margin:8px 0; }')
    open(p,'w',encoding='utf-8').write(s); print('ok',p)
