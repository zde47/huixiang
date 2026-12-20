/* 介面：旅人手冊（背包、旅人、圖鑑、日誌）。 */


function openDrawer(targetId){
  var tabMap = { "panel-pack":"pack", "panel-traveler":"traveler", "panel-codex":"codex", "panel-log":"log" };
  switchDrawerTab(tabMap[targetId] || targetId || "pack");
  $("drawer").classList.add("open");
  $("drawer-backdrop").hidden = false;
}

function closeDrawer(){
$("drawer").classList.remove("open");
$("drawer-backdrop").hidden = true;
}

function codexCard(unlocked, imgHtml, name, desc){
  return '<div class="codex-card' + (unlocked ? "" : " locked") + '"><div class="fig">' + imgHtml + "</div>" +
    '<div class="cn">' + esc(unlocked ? name : "？？？") + '</div><div class="cd">' + esc(unlocked ? desc : "霧猶蔽之") + "</div></div>";
}

function codexHtml(){
  var c = loadCodex(), pr = codexProgress(c);
  var h = "<h3>霧之所記</h3><p class='sans' style='font-size:.86rem;color:var(--ink-soft);margin:0 0 4px'>跨越每一趟路保存 · 總進度 <b style='color:var(--gold)'>" +
    pr.got + " / " + pr.total + "</b>" + (c.bestGrade ? " · 天平最高的判語 <b style='color:var(--gold)'>" + c.bestGrade + "（" + c.bestScore + "）</b>" : "") +
    (c.runs ? " · 已走完 " + c.runs + " 趟路" : "") + "</p>";
  var endArt = {
    "face":ART.ev.door, "letgo":ART.ev.door, "mend":ART.ev.door,
    "rewrite":ART.cover, "immerse":ART.cover, "evade":ART.endLost,
    "true-wake":ART.ev.door, "true-dream":ART.cover,
    "early-settle":ART.cover, "early-accident":ART.endLost,
    "lost-hp":ART.endLost, "lost-mind":ART.endLost, "lost-time":ART.endLost,
    "return-calm":ART.ev.door, "return-memory":ART.ev.door, "stay":ART.cover
  };
  h += '<div class="codex-cat">結局<span class="prog">' + Object.keys(c.endings).length + " / " + Object.keys(ENDINGS).length + '</span></div><div class="codex-grid">' +
    Object.keys(ENDINGS).map(function(id){
      return codexCard(!!c.endings[id], artImg(endArt[id] || ART.cover), ENDINGS[id].title.replace(/^(真|提早|隱藏)?結局 · /,""), "旅程終點");
    }).join("") + "</div>";
  h += '<div class="codex-cat">霧中之人<span class="prog">' + Object.keys(c.npcs).length + " / " + Object.keys(NPCS).length + '</span></div><div class="codex-grid">' +
    Object.keys(NPCS).map(function(id){
      return codexCard(!!c.npcs[id], npcArt(id), NPCS[id].name, NPCS[id].title);
    }).join("") + "</div>";
  h += '<div class="codex-cat">地區之魘<span class="prog">' + Object.keys(c.guardians).length + " / " + REGIONS.length + '</span></div><div class="codex-grid">' +
    REGIONS.map(function(r){
      return codexCard(!!c.guardians[r.id], guardianArt(r.id), r.guardian, r.name + "的魘");
    }).join("") + "</div>";
  h += '<div class="codex-cat">區域<span class="prog">' + Object.keys(c.regions).length + " / " + REGIONS.length + '</span></div><div class="codex-grid">' +
    REGIONS.map(function(r){
      return codexCard(!!c.regions[r.id], sceneImg(r.id), r.name, r.place);
    }).join("") + "</div>";
  return h;
}

function skillBarHtml(){
  if (!S.skills || !S.skills.length) return "";
  var chips = S.skills.map(function(sk, i){
    var armed = S.armedSkill === i;
    var cd = Math.max(0, (sk.cdUntil || 0) - S.turnsUsed);
    var dis = !skillUsable(sk) && !armed;
    return '<button type="button" class="skill-chip' + (armed ? " armed" : "") + '" data-skill="' + i + '"' + (dis ? " disabled" : "") + ">" +
      esc(sk.icon || "✦") + " " + esc(sk.name) + "（" + skillAttrName(sk) + " +" + sk.bonus +
      " · 剩 " + sk.uses + " 次" + (cd ? " · 冷卻 " + cd + " 幕" : "") + (armed ? " · 已啟用" : "") + "）</button>";
  }).join("");
  return '<div class="skill-bar"><span class="sb-k">記 憶 烙 印</span>' + chips +
    '<span class="sans" style="font-size:.78rem;color:var(--ink-soft)">點一下啟用，下一次判定生效</span></div>';
}

function bindSkillBar(area){
  Array.prototype.forEach.call(area.querySelectorAll("[data-skill]"), function(btn){
    btn.addEventListener("click", function(){
      if (!S || S.busy || S.awaiting) return;
      var i = Number(btn.getAttribute("data-skill"));
      var sk = S.skills[i];
      if (S.armedSkill === i){ S.armedSkill = null; toast("已取消啟用〈" + sk.name + "〉。"); }
      else if (skillUsable(sk)){ S.armedSkill = i; toast("記憶烙印〈" + sk.name + "〉已啟用，下一次判定 +" + sk.bonus + "。"); }
      renderAll();
      if (S.phase === "guardian") renderGuardianChoices();
      else if (S.phase === "event") renderEventChoices();
      saveGame();
    });
  });
}

function presentSkillLearn(){
  S.skillLearnOpen = true;
  if (!S.skillOptions){
    var owned = (S.skills || []).map(function(x){ return x.id; });
    var pool = SKILL_LIBRARY.filter(function(x){ return owned.indexOf(x.id) < 0; });
    S.skillOptions = RNG.shuffle(pool).slice(0, 3).map(function(x){ return x.id; });
    pushStory("h", "記憶烙印 · Lv." + S.level);
    pushStory("n", "白霧在你身側靜下來。這一路累積下來的經驗凝成新的記憶烙印——你可以從清單裡挑一種，或自己寫下想保留的本事，交給規則天平平衡強度。");
  }
  renderAll();
  var area = $("choices");
  var cards = S.skillOptions.map(function(id){
    var sk = null; SKILL_LIBRARY.forEach(function(x){ if (x.id === id) sk = x; });
    return '<button type="button" class="lvl-card" data-libskill="' + id + '"><span class="kind">技 能 庫</span>' +
      '<span class="mark">' + esc(sk.icon) + '</span><span class="name">' + esc(sk.name) + '</span>' +
      '<span class="desc">' + esc(sk.desc) + "<br />" + sk.uses + " 次 · 冷卻 " + sk.cooldown + " 幕</span></button>";
  }).join("");
  area.innerHTML = '<div class="hint-card"><span class="h-label">記憶烙印 · 每 2 級可學技能</span>從技能庫選一個，或在下方自創——自創技能會經規則天平評估，過強的效果會被平衡或限制次數。</div>' +
    '<div class="lvl-grid">' + cards + "</div>" +
    '<div class="skill-form"><b>自創記憶烙印</b>' +
    '<label for="skill-name">技能名稱</label><input id="skill-name" type="text" maxlength="16" autocomplete="off" placeholder="例如：臨危冷靜" />' +
    '<label for="skill-desc">技能描述（寫清楚它能做什麼）</label><textarea id="skill-desc" maxlength="120" placeholder="例如：在緊張場面深呼吸穩住心神，敏銳觀察破綻"></textarea>' +
    '<div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn" id="skill-submit">提交規則天平裁定</button></div>' +
    '<p class="sans" style="font-size:.8rem;color:var(--ink-soft);margin:8px 0 0">天平稱的是這份能力的重量；太過誇張的寫法會自動平衡。</p></div>';
  Array.prototype.forEach.call(area.querySelectorAll("[data-libskill]"), function(btn){
    btn.addEventListener("click", function(){
      var id = btn.getAttribute("data-libskill"), lib = null;
      SKILL_LIBRARY.forEach(function(x){ if (x.id === id) lib = x; });
      learnSkill({ id:lib.id, name:lib.name, icon:lib.icon, attr:lib.attr, bonus:lib.bonus,
        uses:lib.uses, maxUses:lib.uses, cooldown:lib.cooldown, cdUntil:0, desc:lib.desc, custom:false });
    });
  });
  $("skill-submit").addEventListener("click", function(){
    var name = stripTags($("skill-name").value || "");
    var desc = stripTags($("skill-desc").value || "");
    if (!name || !desc){ toast("先寫下技能名稱與描述，才能交給規則天平裁定。"); return; }
    var v = SkillEvaluator.evaluate(name, desc, S.level);
    S._skillVerdict = v;
    renderSkillVerdict(v);
    saveGame();
  });
  saveGame();
}

function renderSkillVerdict(v){
  var area = $("choices");
  var rows = "";
  rows += '<div class="vc-row">你寫下的本事：〈' + esc(v.originalName) + "〉" + esc(v.desc) + "</div>";
  rows += '<div class="vc-row">' + esc(v.benchmark) + "</div>";
  rows += '<div class="vc-row">天平判語：請求威力 <b>+' + v.requested + "</b>，上限 <b>+" + v.maxBonus + "</b>" +
    (v.hits.length ? "（強度詞：" + esc(v.hits.join("、")) + "）" : "") + (v.over ? "——超出上限，已自動平衡。" : "——在天平之內，照准。") + "</div>";
  v.seals.forEach(function(n){ rows += '<div class="vc-row">限制：' + esc(n) + "</div>"; });
  if (v.effect) rows += '<div class="vc-row">特色保留：' + esc(v.effect.label) + "——" +
    (v.effect.kind === "heal" ? "判定成功時回復 8 體力" : (v.effect.kind === "bond" ? "判定成功時羈絆 +1" : "判定成功時下一次判定 +1")) + "。</div>";
  rows += '<div class="vc-row">記憶烙印：<b>〈' + esc(v.name) + "〉</b>" + (v.attr === "all" && !(v.attrs && v.attrs.length) ? "任意判定" : skillAttrName(v) + "判定") +
    " <b>+" + v.bonus + "</b> · 共 " + v.uses + " 次 · 冷卻 " + v.cooldown + " 幕" +
    (v.debuff ? " · " + esc(v.debuff) : "") + (v.unlock ? " · " + esc(v.unlock) : "") + "</div>";
  area.innerHTML = '<div class="verdict-card"><span class="vc-k">天 平 裁 定</span>' +
    '<div class="vc-name">〈' + esc(v.name) + "〉</div>" + rows +
    '<div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap">' +
    '<button type="button" class="btn" id="skill-accept">收下這份記憶烙印</button>' +
    '<button type="button" class="btn ghost" id="skill-reedit">改寫描述</button>' +
    '<button type="button" class="btn ghost" id="skill-cancel">取消</button></div></div>';
  $("skill-accept").addEventListener("click", function(){
    learnSkill({ id:"custom-" + Date.now(), name:v.name, icon:"✦", attr:v.attr, bonus:v.bonus,
      uses:v.uses, maxUses:v.uses, cooldown:v.cooldown, cdUntil:0,
      desc:v.desc, debuff:v.debuff, effect:v.effect || null, attrs:v.attrs || null, custom:true, verdict:{ requested:v.requested, maxBonus:v.maxBonus, seals:v.seals } });
  });
  $("skill-reedit").addEventListener("click", function(){ S._skillVerdict = null; presentSkillLearn();
    var n44 = $("skill-name"), d44 = $("skill-desc"); if (n44) n44.value = v.originalName || v.name || ""; if (d44) d44.value = v.desc || ""; });
  $("skill-cancel").addEventListener("click", function(){ S._skillVerdict = null; presentSkillLearn(); });
}

ITEM_ICONS["補給"] = '<path d="M6 10h12l-1.2 10H7.2z"/><path d="M9 10V7.5a3 3 0 0 1 6 0V10"/><path d="M9.5 14h5M10 17h4"/>';

function itemIcon(name){
  var inner = ITEM_ICONS[name] || '<path d="M12 3l7 9-7 9-7-9z"/>';
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + inner + "</svg>";
}

EXTRA_SKELS.forEach(function(e){
  var sk = { id:e.id, name:e.name, desc:e.d, actorLabel:e.al, extra:true,
    options:e.o.map(function(o){ return { t:o[0], attr:o[1], dc:o[2], s:o[3], f:o[4] }; }),
    gSuc:e.gs, gFail:e.gf };
  if (e.region) sk.region = e.region;
  if (e.supply) sk.supply = true;
  if (e.pool){ sk.affixable = true; AFFIX_POOLS[e.id] = e.pool; }
  SKELETONS.push(sk);
  EXTRA_SKEL_IDS.push(e.id);
  if (e.d2) EVENT_DESC2[e.id] = e.d2;
  EVENT_HINTS[e.id] = e.h;
  SUGGESTION_SETS[e.id] = e.g.map(function(g){ var c = { tag:g[0], text:g[1] }; if (g[2] != null) c.optIdx = g[2]; return c; });
  INTENT_OPTION_MAP[e.id] = e.m;
  TEXT_ROUTES[e.id] = e.r;
  EVENT_ACTOR[e.id] = e.a;
  if (e.lk) LOGIC_KEYS[e.id] = e.lk;
  if (e.danger) DANGER_EVENTS[e.id] = 1;
  if (e.key) KEY_EVENTS[e.id] = 1;
  if (e.x) EXTRA_EXIT[e.id] = e.x;
});

(function(){
  var slotOf = {
    "折疊雨傘":"weapon","折疊扳手":"weapon","冰涼的門把":"weapon",
    "缺口長劍":"weapon","細長劍":"weapon","鍛錘":"weapon","長弓":"weapon","殘缺法杖":"weapon","灰燼短刀":"weapon",
    "厚外套":"armor","護身符":"armor","舊枕頭":"armor",
    "護符":"armor","舊皮甲":"armor","鏡鱗披肩":"armor","石紋護腕":"armor",
    "沒訊號的手機":"charm","識別證夾":"charm","隨身急救包":"charm","防風手套":"charm","紅筆與教案夾":"charm","隨身素描本":"charm","家門鑰匙":"charm","老式底片相機":"charm",
    "石藥缽":"charm","魯特琴":"charm","舊鑰匙串":"charm","長燭":"charm","提燈":"charm","苔光墜子":"charm"
  };
  ITEMS["灰燼短刀"] = { passive:{ attr:"敏", val:1 }, legacy:true, desc:"" };
  ITEMS["舊皮甲"] = { passive:{ reduceFail:3, mods:{ "敏":-1 } }, legacy:true, desc:"" };
  ITEMS["鏡鱗披肩"] = { passive:{ attr:"感", val:1, reduceFail:1 }, legacy:true, desc:"" };
  ITEMS["石紋護腕"] = { passive:{ attr:"力", val:1, reduceFail:1 }, legacy:true, desc:"" };
  ITEMS["苔光墜子"] = { passive:{ attr:"魅", val:1 }, legacy:true, desc:"" };
  Object.keys(slotOf).forEach(function(n){
    var it = ITEMS[n]; if (!it) return;
    it.slot = slotOf[n];
    var p = it.passive || {}, bits = [];
    if (p.attr) bits.push(ATTR_NAME[p.attr] + "判定 +" + p.val);
    if (p.reduceFail) bits.push("判定失敗傷害 -" + p.reduceFail);
    if (p.mods) Object.keys(p.mods).forEach(function(a){ bits.push(ATTR_NAME[a] + "判定 " + fmtSigned(p.mods[a])); });
    if (bits.length && !it.desc) it.desc = EQUIP_SLOTS[it.slot] + "：" + bits.join("，");
  });
  SHOP_ITEMS.push({ name:"舊皮甲", price:40, desc:"護具：判定失敗傷害 -3，敏捷判定 -1（限一件）", unique:true, legacy:true });
  ITEM_ICONS["灰燼短刀"] = '<path d="M6 18L15 9M15 9l4-5-1 5-3 0M6 14l4 4M4 20l2-2"/>';
  ITEM_ICONS["舊皮甲"] = '<path d="M8 3l4 2 4-2 4 4-3 3v11H7V10L4 7z"/><path d="M9 13h6M9 17h6"/>';
  ITEM_ICONS["鏡鱗披肩"] = '<path d="M5 5q7-3 14 0l-2 15H7z"/><path d="M9 9l2 2 2-2 2 2M9 14l2 2 2-2 2 2"/>';
  ITEM_ICONS["石紋護腕"] = '<rect x="5" y="7" width="14" height="10" rx="2"/><path d="M9 7v10M15 7v10M5 12h4M15 12h4"/>';
  ITEM_ICONS["苔光墜子"] = '<path d="M8 3q4 5 8 0"/><path d="M12 5v4"/><path d="M12 9c3 3 3 7 0 11-3-4-3-8 0-11z"/>';
})();

passiveBonus = function(attr){
  var v = 0;
  if (!S) return 0;
  activePassives().forEach(function(name){
    var p = (ITEMS[name] || {}).passive || {};
    if (p.attr === attr) v += p.val || 0;
    if (p.mods && p.mods[attr]) v += p.mods[attr];
  });
  return v;
};

failReduction = function(){
  var v = 0;
  if (!S) return 0;
  if (S.talent === "tough") v += 3;
  activePassives().forEach(function(name){
    var p = (ITEMS[name] || {}).passive || {};
    if (p.reduceFail) v += p.reduceFail;
  });
  return v;
};

(function(){
  
  registerHookStage("useItem", "ui/drawer:useItem#1", 23.000, function(next){
    return function(name){
    var it = ITEMS[name];
    if (S && it && it.slot && !it.use && !S.busy && S.phase !== "ended" && S.inventory.indexOf(name) >= 0){
      equipItem(name, false); renderAll(); saveGame(); return;
    }
    return next.apply(this, arguments);
  };
  });
})();

function equipRowHtml(){
  if (!S) return "";
  var eq = syncEquip();
  return '<div class="equip-row">' + EQUIP_ORDER.map(function(s){
    return '<span class="eq-cell"><span class="eq-k">' + EQUIP_SLOTS[s] + "</span>" +
      (eq[s] ? '<span class="eq-v">' + itemIcon(eq[s]) + esc(eq[s]) + "</span>" : '<span class="eq-v none">空著</span>') + "</span>";
  }).join("") + "</div>";
}

function equipDetailHtml(name){
  var it = ITEMS[name] || {};
  if (!it.slot) return '<br /><span class="pd-desc">被動道具，效果自動生效。</span>';
  if (isEquipped(name)) return '<br /><span class="pd-desc">已裝在' + EQUIP_SLOTS[it.slot] + '格，效果生效中。</span><br /><button type="button" data-unequip="' + esc(name) + '">卸下</button>';
  var cur = syncEquip()[it.slot];
  return '<br /><span class="pd-desc">' + (cur ? "目前" + EQUIP_SLOTS[it.slot] + "格是〈" + esc(cur) + "〉，換上後它會收回背包。" : "這一格空著。") +
    '</span><br /><button type="button" data-use="' + esc(name) + '">換上</button>';
}


function equipSummary(){
  if (!S) return "";
  var eq = syncEquip(), on = EQUIP_ORDER.filter(function(k){ return eq[k]; });
  if (!on.length) return "";
  return "身上裝著：" + on.map(function(k){ return EQUIP_SLOTS[k] + "〈" + eq[k] + "〉"; }).join("、") + "。";
}


/* ============================================================
   擴充（三）：他界之門新委託「送一封信」，六幕，與既有委託同一套規則。
   ============================================================ */
TAVERN_QUESTS.push(
{ id:"letter", name:"送信", title:"酒館委託 · 送信", client:"酒館裡的退役信差",
  desc:"退役的老信差坐在酒館最暗的角落，面前擺著一封蠟封發黑的信：「三十年前沒送出去的最後一封。收信人住在灰巷盡頭——如果她還在的話。我的腿走不動了，你替我走這一趟吧。」",
  reward:"報酬：金幣與老信差的人情（約 6 幕）",
  verdict:{ S:"信交到了，回信也帶回來了。老信差讀完，把它折好收進胸前的口袋，對著空酒杯笑了很久。酒館裡的人說，三十年的路，你一個下午就走完了。",
            A:"老信差捧著那封回信，手一直在抖：「她還記得……她還記得我。」他請整間酒館喝了一輪。",
            B:"信是送到了，路上吃了不少苦。老信差拍拍你的肩：「送到就好。信差這一行，送到就是本分。」",
            C:"信送到時封蠟已經碎了，你也一身是傷。老信差沒有怪你，只是默默替你倒了一杯酒：「辛苦了，這條路一直不好走。」" },
  stages:[
  { n:"沒送出去的信", a:"stall", al:"退役信差", h:"先問清收信人是誰、住在哪裡，信封上的字已經褪色了。",
    d:"老信差把信推到你面前。信封上的字褪得只剩一半：「灰巷……織布……」。他的手指在蠟封上摸了又摸：「她叫阿綾，以前在灰巷盡頭織布。那年霧來得太急，我沒來得及送。」",
    o:[["問清收信人和灰巷的路","智",11,{ flag:"insight", text:"老信差說得很慢：阿綾左手腕上有一道舊燙傷，灰巷第三個轉角掛著一盞鐵燈，燈下往左。你把這些都記住了。" },
                                         { text:"老信差說著說著就停了，望著酒杯出神。你只聽清了「灰巷」兩個字。" }],
       ["承諾一定把信送到","魅",11,{ bond:1, text:"你把信收進貼身的口袋。老信差盯著你看了很久，點點頭：「好。信差的承諾，比命還重。」" },
                                         { text:"老信差搖搖頭：「這話我年輕時也說過。」他還是把信交給了你。" }],
       ["先談好送信的報酬","魅",12,{ gold:8, text:"老信差從懷裡摸出一枚舊銀幣和幾枚銅幣：「先拿著當腳程錢。送到了，還有。」" },
                                         { text:"老信差苦笑：「我這把年紀，只剩這封信值錢。送到了再說吧。」" }]],
    g:[["打聽","詢問收信人阿綾是誰，灰巷該怎麼走"],
       ["承諾","承諾老信差，一定把這封信送到"],
       ["談價","和老信差談好送信的報酬"]],
    m:{ talk:0, think:0, search:0, promise:1, help:1, trade:2 },
    r:[[/問清|打聽|收信人|怎麼走|路/,0],[/承諾|一定|送到/,1],[/報酬|談好|價|錢/,2]],
    lk:{ strong:["左手腕","舊燙傷","鐵燈","第三個轉角"], weak:["阿綾","灰巷","織布"] } },
  { n:"灰巷的岔口", a:"crossroad", al:"灰巷岔口", h:"灰巷有好幾條，鐵燈、地上的痕跡、路人的話都可能指路。",
    d:"集市後方的灰巷像打翻的線團，一條纏著一條。灰燼落在每一塊石板上，所有的巷口看起來都一樣。遠處有人在敲打織機，聲音斷斷續續。",
    o:[["找那盞掛在轉角的鐵燈","感",11,{ flag:"insight", text:"第三個轉角，一盞生鏽的鐵燈在風裡吱呀作響。燈下往左，織機的聲音清楚了一些。" },
                                         { hp:-3, text:"你在灰巷裡繞了一圈，踢翻了一個灰桶，嗆得直咳嗽。" }],
       ["跟著織機的聲音走","感",12,{ gold:5, text:"你閉眼聽了一會兒，循著織機聲穿過兩條窄巷，在牆根撿到幾枚滾落的銅幣。" },
                                         { text:"織機聲忽遠忽近，你走到盡頭才發現是死巷。" }],
       ["向巷口的老人打聽","魅",11,{ bond:1, text:"抽菸斗的老人瞇眼看了看信封：「阿綾啊……往左，一直走到看不見灰的地方。」" },
                                         { text:"老人擺擺手：「灰巷的事，問灰去。」" }]],
    g:[["觀察","找出掛在第三個轉角的那盞鐵燈"],
       ["追蹤","閉上眼，跟著織機的聲音穿過窄巷"],
       ["打聽","向巷口抽菸斗的老人打聽阿綾住在哪裡"]],
    m:{ search:0, think:0, move:1, sneak:1, talk:2, promise:2, help:2 },
    r:[[/鐵燈|轉角|燈/,0],[/織機|聲音|閉上眼|跟著/,1],[/老人|打聽|問/,2]],
    lk:{ strong:["鐵燈","燈下往左","織機的聲音"], weak:["灰巷","轉角","織機"] } },
  { n:"冒名的收信人", a:"traveler", al:"冒名者", h:"有人自稱是收信人。看看手腕，問問只有本人知道的事。",
    d:"巷子中段，一名婦人攔住你，伸手就要拿信：「我就是阿綾。信給我吧，我等了好多年了。」她的笑容很熱絡，左手卻一直藏在袖子裡。",
    o:[["請她露出左手腕","感",12,{ flag:"insight", text:"你看著她的袖口：「請讓我看看你的左手。」婦人的笑僵住了，轉身就走——她的手腕上什麼都沒有。" },
                                    { hp:-4, text:"婦人一把搶過去又被你拽回來，信封角被撕破了一小塊，你手背也被她指甲劃了一道。" }],
       ["問一件只有本人知道的事","智",12,{ bond:1, text:"「寄信的人姓什麼？」婦人答不上來，訕訕地退回巷子裡。你把信收得更緊了。" },
                                    { text:"她答得含糊，你也拿不準，只好推說要親眼見到本人，繞開了她。" }],
       ["假裝把信交給她，看她反應","魅",13,{ gold:6, text:"你遞出信又收回來，她急得露了餡：「快給我，有人出錢買的！」她扔下幾枚銅幣當封口費，跑了。" },
                                    { hp:-5, text:"她比你快，一把搶過信就跑，你追了兩條巷子才搶回來，摔得一身灰。" }]],
    g:[["觀察","請她露出左手腕，看看有沒有那道舊燙傷"],
       ["盤問","問她一件只有真正的收信人才知道的事"],
       ["試探","假裝把信交給她，看她露出什麼反應"]],
    m:{ search:0, threaten:0, think:1, talk:1, lie:2, trade:2, attack:0, flee:1 },
    r:[[/手腕|燙傷|袖子|左手/,0],[/只有.{0,6}知道|姓什麼|問她|盤問/,1],[/假裝|試探|遞出/,2]],
    lk:{ strong:["左手腕","舊燙傷","寄信的人","只有本人知道"], weak:["手腕","袖子","冒名"] } },
  { n:"灰雨", a:"disaster", al:"灰雨", h:"灰雨會把信浸透。找地方躲、用身體護著，或趕在雨大之前跑過去。",
    d:"天色忽然暗下來，灰燼混著雨點落下，打在石板上嘶嘶作響。信封上的墨跡經不起這場雨——你得馬上決定怎麼護住它。",
    o:[["找屋簷躲雨","感",11,{ text:"你閃進一處屋簷，把信貼在胸口。灰雨下了一陣就停了，信封乾乾的。" },
                         { hp:-6, text:"屋簷是破的，灰雨從頭頂漏下來，你用背擋住了信，自己淋得一身黑。" }],
       ["把信塞進衣服裡硬闖","力",12,{ text:"你把信塞進最裡層的衣服，頂著灰雨大步穿過巷子，信一點都沒濕。" },
                         { hp:-8, text:"灰雨打得人睜不開眼，你撞上一堆木箱，信卻始終護在懷裡。" }],
       ["算準雨勢趕在最大前跑過","敏",12,{ flag:"insight", text:"你看準灰雨稀疏的那一陣衝過去，轉角後雨就大了——你剛好在一盞鐵燈下站定。" },
                         { hp:-7, text:"你算錯了雨勢，在最大的那一陣裡摔了一跤，膝蓋擦破了皮。" }]],
    g:[["躲避","找一處屋簷，把信護在胸口躲雨"],
       ["硬闖","把信塞進衣服最裡層，頂著灰雨走過去"],
       ["趕路","看準灰雨稀疏的空檔，一口氣跑過去"]],
    m:{ search:0, help:0, pray:0, move:1, attack:1, flee:2, sneak:2, think:2 },
    r:[[/屋簷|躲雨|躲/,0],[/塞進|硬闖|頂著/,1],[/空檔|稀疏|雨勢|跑過/,2]],
    lk:{ strong:["雨勢的空檔","稀疏的那一陣","護在胸口"], weak:["屋簷","雨勢","灰雨"] } },
  { n:"關著的門", a:"door", al:"灰巷盡頭的門", h:"門關著，裡面有織機的聲音。敲門、看看窗戶，或先在門口等。",
    d:"灰巷盡頭，灰燼忽然少了。一扇褪色的藍門關著，門縫裡透出燈光，織機的聲音一下一下，比心跳還慢。門邊掛著一個生鏽的信箱，信箱口被人用布塞住了。",
    o:[["輕輕敲門","魅",11,{ bond:1, text:"你敲了三下。織機的聲音停了，門後傳來一個老婦人的聲音：「……誰？」" },
                       { text:"你敲了很久，織機的聲音沒有停。也許她聽不見。" }],
       ["看看信箱口為什麼被塞住","感",12,{ flag:"insight", text:"你抽出那塊布——上面繡著一行小字：「信箱壞了，信請親手交給我。」她一直在等親手送來的信。" },
                                    { text:"布塞得太緊，你拉不出來，只扯下一根線頭。" }],
       ["在門口坐下等她出來","智",11,{ hp:6, text:"你在門口的石階上坐下。織機聲停的時候，門自己開了一條縫。" },
                                    { text:"你等了很久，天色暗了，門還是關著。" }]],
    g:[["敲門","輕輕敲三下門，等裡面的人回應"],
       ["觀察","看看信箱口塞著的布，上面是不是寫了什麼"],
       ["等待","在門口石階坐下，等織機聲停下來"]],
    m:{ talk:0, promise:0, help:0, search:1, think:1, pray:2, sneak:2, move:2 },
    r:[[/敲門|敲/,0],[/信箱|布/,1],[/等|坐下|石階/,2]],
    lk:{ strong:["親手交給我","親手送來","信箱壞了"], weak:["信箱","布","藍門"] } },
  { n:"交到她手裡", a:"stall", al:"阿綾", h:"門開了。把信交給她，或替她把信唸出來。",
    d:"門後站著一位白髮的老婦人，左手腕上一道淡淡的燙傷。她看見信封上的字，扶著門框站了很久：「……他終於寫完了。」屋裡的織機上，掛著一塊織了一半的布，布角繡著一個名字。",
    o:[["把信親手交給她","魅",10,{ gold:22, bond:2, text:"她接過信，手指在蠟封上停了很久。回到屋裡，她拿出一封早就寫好的回信：「替我交給他。」又硬塞給你一袋謝禮。" },
                              { gold:10, bond:1, text:"她接過信，點點頭就關上了門。過了一會兒，門縫裡塞出一封回信和幾枚金幣。" }],
       ["替她把信唸出來","魅",12,{ bond:3, hp:10, text:"她的眼睛看不清字了。你一句一句唸完，她笑著哭了，端出一碗熱湯，又把回信交到你手上。" },
                              { bond:1, text:"你唸到一半，她就伸手把信拿了回去：「剩下的，我想自己慢慢看。」" }],
       ["問她要不要回一封信","智",11,{ gold:15, sup:1, flag:"insight", text:"她愣了一下，從織機的抽屜裡拿出一疊信——三十年來，每年一封，都沒寄出去。她挑了最新的那封交給你。" },
                              { gold:8, text:"她搖搖頭：「讓我想想。」只給了你一點謝禮，送你出了門。" }]],
    g:[["交還","把信親手交到阿綾手裡"],
       ["唸信","替看不清字的阿綾，把信一句一句唸出來"],
       ["回信","問阿綾要不要寫一封回信，讓你帶回去"]],
    m:{ help:0, promise:0, trade:0, talk:1, heal:1, pray:1, think:2, search:2 },
    r:[[/交給|交到|親手/,0],[/唸|讀給/,1],[/回信|回一封/,2]],
    lk:{ strong:["他終於寫完了","回信","左手腕"], weak:["燙傷","織機","蠟封"] } }
  ] });

(function(){
  var q = TAVERN_QUESTS[TAVERN_QUESTS.length - 1];
  q.stages.forEach(function(st, i){
    var id = "q" + q.id + (i + 1);
    var sk = { id:id, name:st.n, desc:st.d, quest:q.id, stage:i,
      actorKind:st.a, actorLabel:st.al,
      options:st.o.map(function(o){ return { t:o[0], attr:o[1], dc:o[2], s:o[3], f:o[4] }; }) };
    TAVERN_SKELS[id] = sk;
    SUGGESTION_SETS[id] = st.g.map(function(g){ return { tag:g[0], text:g[1] }; });
    EVENT_HINTS[id] = st.h;
    INTENT_OPTION_MAP[id] = st.m;
    EVENT_ACTOR[id] = st.a;
    if (st.lk) LOGIC_KEYS[id] = st.lk;
    if (st.r) TEXT_ROUTES[id] = st.r;
  });
})();

buildSchedule = function(rng, regions){
  var picked = null;
  for (var t = 0; t < 50 && !picked; t++){
    var opt = rng.shuffle(SCHEDULE_OPTIONAL).slice(0, 6);
    if (opt.filter(function(id){ return SCHEDULE_DANGER[id]; }).length >= 2) picked = opt;
  }
  if (!picked) picked = ["ambush","trap","traveler","runes","crossroad","smith"];
  var pool = SCHEDULE_REQUIRED.concat([rng.pick(["merchant","hermit"])], picked);
  var excl = (regions || []).slice(0, 3).map(function(rid){ return regionExclusive(rng, rid); });
  var sizes = [5,4,4], order = null;
  for (var attempt = 0; attempt < 400 && !order; attempt++){
    var cand = rng.shuffle(pool), out = [], at = 0;
    for (var r = 0; r < 3; r++){
      var part = cand.slice(at, at + sizes[r]); at += sizes[r];
      if (excl[r]) part.splice(Math.floor(rng.next() * (part.length + 1)), 0, excl[r]);
      out = out.concat(part);
    }
    var ok = true;
    for (var i = 1; i < out.length; i++) if (out[i] === out[i-1]) ok = false;
    if (out.indexOf("echo") > 10) ok = false;
    var bounds = [[0,6],[6,11],[11,16]];
    for (var b = 0; b < 3 && ok; b++){
      var slice = out.slice(bounds[b][0], bounds[b][1]);
      if (!slice.some(function(id){ var sk = skelById(id); return sk && sk.supply; })) ok = false;
    }
    if (ok) order = out;
  }
  if (!order) order = pool.concat(excl.filter(Boolean));
  var liarNpc = rng.pick(["xiaoman","lin"]);
  return order.map(function(id){
    var sk = skelById(id);
    var affix = null;
    var affixPool = AFFIX_POOLS[id];
    if (affixPool && rng.next() < 0.6) affix = rng.pick(affixPool);
    var npc = null;
    if (sk.npc === "any") npc = liarNpc;
    else if (sk.npc) npc = sk.npc;
    return { skel:id, affix:affix, npc:npc };
  });
};

(function(){
  
  registerHookStage("sceneRouteIntent", "ui/drawer:sceneRouteIntent#2", 23.001, function(next){
    return function(text){
    var got = next.apply(this, arguments);
    if (got) return got;
    var idx = cardRouteIndex(text);
    if (idx < 0) return null;
    var sk = S.current.skel, map = INTENT_OPTION_MAP[sk.id] || {}, opt = sk.options[idx] || {};
    var cands = Object.keys(map).filter(function(k){ return map[k] === idx && k !== "flee" && k !== "advance"; });
    var same = cands.filter(function(k){ return INTENTS.some(function(it){ return it.id === k && it.attr === opt.attr; }); });
    return same[0] || cands[0] || ATTR_INTENT[opt.attr] || "search";
  };
  });
})();

(function(){
  /* 建議卡原文被當成「休息」等指令時，以這一幕的卡片為準
   * （IntentPipeline 插槽，順序鍵 23，guard 之內） */
  IntentPipeline.parseDrawerCard = function(out, text){
    try {
      if (out && !out.intent && out.rest && S && S.phase === "event" && S.current && S.current.skel){
        var t = String(text || "").trim();
        var hit = (SUGGESTION_SETS[S.current.skel.id] || []).some(function(c){ return c.text === t; });
        if (hit){
          var id = sceneRouteIntent(t);
          if (id){ out.intent = id; out.rest = false; out.unknown = false;
            INTENTS.forEach(function(it){ if (it.id === id){ out.attr = it.attr; } }); }
        }
      }
    } catch(e){}
    return out;
  };
})();


(function(){
  /* 場景路線意圖補漏（IntentPipeline 插槽，順序鍵 23） */
  IntentPipeline.parseDrawerScene = function(out, text, ctx){
    if (out && !out.intent && !out.cheat && !out.modern && !out.item && !out.rest &&
        !(out.question && /[？?]\s*$/.test(String(text || "")))){
      var id = sceneRouteIntent(String(text || ""));
      if (id){
        out.intent = id; out.question = false; out.unknown = false;
        INTENTS.forEach(function(it){ if (it.id === id){ out.attr = it.attr; out.echo = out.echo || it.echo || null; } });
        out.intents = [{ id:id }];
        out.sceneRoute = true;
      }
    }
    return out;
  };
})();

/* ---------- 手冊分頁 ---------- */
var drawerTab = "pack";

var drawerSub = "traveler";

function switchDrawerSub(sub){
  drawerSub = sub;
  ["traveler","npc","echoes","route"].forEach(function(t){
    var page = $("panel-" + t); if (page) page.hidden = t !== sub;
  });
  Array.prototype.forEach.call(document.querySelectorAll("[data-sub]"), function(b){
    var on = b.getAttribute("data-sub") === sub;
    b.classList.toggle("on", on); b.setAttribute("aria-selected", on ? "true" : "false");
  });
}

function switchDrawerTab(tab){
  drawerTab = tab;
  ["pack","traveler","codex","log"].forEach(function(t){
    var page = $("tab-" + t); if (page) page.hidden = t !== tab;
  });
  Array.prototype.forEach.call(document.querySelectorAll("[data-tab]"), function(b){
    var on = b.getAttribute("data-tab") === tab;
    b.classList.toggle("on", on); b.setAttribute("aria-selected", on ? "true" : "false");
  });
  var d = $("drawer"); if (d) d.scrollTop = 0;
}



function renderManual(){
var ta = talentObj(), an = anomalyObj();
var idDef = typeof identityById === "function" ? identityById(S.identity) : {};
var card = typeof echoCardById === "function" ? echoCardById(S.echoCard) : null;
var attrs = ATTRS.map(function(a){
var bonus = attrMod(S.stats[a]) + talentBonus(a) + anomalyBonus(a) + passiveBonus(a);
return "<div><span class='an'>" + ATTR_NAME[a] + "</span><span class='av'>" + S.stats[a] + "</span><span class='am'>屬性 " + fmtSigned(attrMod(S.stats[a])) + (bonus !== attrMod(S.stats[a]) ? " · 常駐合計 " + fmtSigned(bonus) : "") + "</span></div>";
}).join("");
var chips = [];
if (idDef && idDef.skill) chips.push({ icon:"★", name:"身分技能 · " + idDef.skill.name, desc:idDef.skill.desc, weak:false });
if (card) chips.push({ icon:"◈", name:"回響卡 · " + card.name, desc:(card.desc || "") + (card.quote ? "（" + card.quote + "）" : ""), weak:false });
chips.push({ icon:"☾", name:"霧象 · " + an.name, desc:an.desc, weak:false });
S.traits.forEach(function(t){
  if (idDef && idDef.skill && t.name === idDef.skill.name) return;
  chips.push({ icon:"◆", name:"特質〈" + t.name + "〉", desc:t.desc + "（相關" + ATTR_NAME[t.attr] + "判定 +1）", weak:false });
});
chips.push({ icon:"◇", name:"弱點〈" + S.weakness.name + "〉", desc:S.weakness.desc + "（相關" + ATTR_NAME[S.weakness.attr] + "判定 -1）", weak:true });
(S.skills || []).forEach(function(sk){
  chips.push({ icon:sk.icon || "✦", name:"記憶烙印〈" + sk.name + "〉",
    desc:(sk.desc || "") + "（" + skillAttrName(sk) + "判定 +" + sk.bonus +
      " · 剩 " + sk.uses + "/" + sk.maxUses + " 次 · 冷卻 " + sk.cooldown + " 幕" +
      (sk.debuff ? " · " + sk.debuff : "") + "）判定前在技能列點一下啟用。", weak:false });
});
var chipHtml = '<div class="icon-chips">' + chips.map(function(c, i){
  return '<button type="button" class="icon-chip' + (c.weak ? " weak" : "") + '" data-chip="' + i + '"><span class="ic">' +
    esc(c.icon) + "</span>" + esc(c.name) + "</button>";
}).join("") + '</div><div class="chip-detail" id="chip-detail">點上方圖示看效果。羈絆與好感不寫成數字，體現在對話與反應裡。</div>';
var reactRow = "";
if (S.mode !== "tavern" && S.reactions && typeof REACTIONS !== "undefined"){
  reactRow = '<div class="row"><span class="k">六種反應</span><span class="v">' +
    Object.keys(REACTIONS).map(function(k){ var r = REACTIONS[k]; return r.name + " " + (S.reactions[k] || 0); }).join(" · ") + "</span></div>";
}
$("panel-traveler").innerHTML = "<h3>旅人訊息</h3>" +
'<div class="row"><span class="k">旅人</span><span class="v">' + esc(S.charName) + " · " + esc(idDef.name || "旅人") + " · Lv." + S.level + "</span></div>" +
(card ? '<div class="row"><span class="k">回響卡</span><span class="v">' + esc(card.name) + "</span></div>" : "") +
(S.mode !== "tavern" && S.maxMind ? '<div class="row"><span class="k">心神</span><span class="v">' + S.mind + " / " + S.maxMind + "</span></div>" : "") +
reactRow +
'<div class="row"><span class="k">經驗</span><span class="v">' + S.xp + " / " + xpNeed(S.level) + "</span></div>" +
chipHtml +
'<div class="attrs">' + attrs + "</div>";
Array.prototype.forEach.call($("panel-traveler").querySelectorAll("[data-chip]"), function(btn){
  btn.addEventListener("click", function(){
    var c = chips[Number(btn.getAttribute("data-chip"))];
    $("chip-detail").innerHTML = "<b>" + esc(c.name) + "</b>：" + esc(c.desc);
  });
});
var counts = {};
S.inventory.forEach(function(n){ counts[n] = (counts[n] || 0) + 1;});
var names = Object.keys(counts);
if (S._packSel && names.indexOf(S._packSel) < 0) S._packSel = null;
var slots = "";
for (var i = 0; i < Math.max(4, Math.ceil(names.length / 4) * 4); i++){
  if (i < names.length){
    var n = names[i];
    slots += '<button type="button" class="pack-slot' + (S._packSel === n ? " sel" : "") + (isEquipped(n) ? " eq" : "") + '" data-pack="' + esc(n) +
      '" aria-label="' + esc(n) + " ×" + counts[n] + '">' + itemIcon(n) + '<span class="nm">' + esc(n) + "</span>" +
      (counts[n] > 1 ? '<span class="cnt">×' + counts[n] + "</span>" : "") + "</button>";
  } else {
    slots += '<span class="pack-slot empty" aria-hidden="true"></span>';
  }
}
var detail = '<div class="pack-detail"><span class="pd-desc">點一個格子看道具說明。' +
  (S.rerollArmed ? "保命重骰已啟用：下一次判定失敗將自動重擲。" : "使用道具不花時間。") + "</span></div>";
if (S._packSel){
  var it = ITEMS[S._packSel] || {};
  var capFull = (it.use === "bonus" || it.use === "bonusAll" || it.use === "echoBell") &&
    bonusNextTotal(it.use === "bonus" ? it.attr : null) >= BONUS_CAP;
  detail = '<div class="pack-detail"><span class="pd-name">' + esc(S._packSel) + " ×" + counts[S._packSel] + "</span><br />" +
    '<span class="pd-desc">' + esc(it.desc || "") + "</span>" +
    (it.use === "hp" && S.hp < S.maxHp
      ? '<br /><span class="pd-desc">預計回復 ' + Math.min(it.val, S.maxHp - S.hp) + " 點體力。</span>" : "") +
    (it.use === "mind" && S.maxMind && S.mind < S.maxMind
      ? '<br /><span class="pd-desc">預計回復 ' + Math.min(it.val, S.maxMind - S.mind) + " 點心神。</span>" : "") +
    (it.use ? (it.use === "hp" && S.hp >= S.maxHp
        ? '<br /><span class="pd-desc">體力已滿，先留著不浪費。</span>'
        : it.use === "mind" && S.maxMind && S.mind >= S.maxMind
        ? '<br /><span class="pd-desc">心神已滿，先留著不浪費。</span>'
        : capFull
        ? '<br /><span class="pd-desc">判定加成已達上限 +' + BONUS_CAP + "，先留著不浪費。</span>"
        : '<br /><button type="button" data-use="' + esc(S._packSel) + '">使用</button>')
            : equipDetailHtml(S._packSel)) + "</div>";
}
$("panel-pack").innerHTML = "<h3>背包</h3>" + equipRowHtml() + '<div class="pack-grid">' + slots + "</div>" + detail +
'<p class="sans" style="font-size:.8rem;color:var(--ink-soft);margin:8px 0 0">' +
(S.mode === "tavern"
  ? "補給 " + S.sup + " 份 · 金幣 " + S.gold + "。"
  : "醫療繃帶／止痛藥回復體力，熱薑茶回復心神，幸運硬幣可於失敗或致命大失敗時重擲。補給 " + S.sup + " 份 · 零錢 " + S.gold + "。") + "</p>";
Array.prototype.forEach.call($("panel-pack").querySelectorAll("[data-pack]"), function(btn){
  btn.addEventListener("click", function(){
    S._packSel = btn.getAttribute("data-pack");
    renderManual();
  });
});
Array.prototype.forEach.call($("panel-pack").querySelectorAll("[data-use]"), function(btn){
  btn.addEventListener("click", function(){ useItem(btn.getAttribute("data-use"));});
});
var npcs = Object.keys(NPCS).map(function(nid){
var n = NPCS[nid];
if (!S.metNpc[nid]) return '<div class="npc-row"><span class="unmet">？？？ · 尚未相遇</span></div>';
return '<div class="npc-row">' + esc(n.name) + " · " + esc(n.title) +
'<br /><span class="sans" style="font-size:.8rem;color:var(--ink-soft)">' + esc(n.note) + "</span></div>";
}).join("");
$("panel-npc").innerHTML = "<h3>霧中之人</h3>" + npcs;
var echoes = S.echoes.length? S.echoes.map(function(e){
return '<div class="echo-row"><span class="etype">' + ECHO_LABEL[e.type] + "</span>「" + esc(e.text) + '」<br /><span class="ewhere">' + esc(e.region) + " · 第 " + e.turn + " 幕</span></div>";
}).join(""): '<p class="sans" style="font-size:.88rem;color:var(--ink-soft)">還沒有回響。你在白霧裡說過的話與做出的選擇，都會留在這裡。</p>';
var clues = S.regionClues.map(function(rid, i){
return '<div class="echo-row"><span class="etype">地區線索 ' + (i + 1) + "</span>" + esc(REGION_CLUES[rid]) + '<br /><span class="ewhere">' + esc(regionName(rid)) + "</span></div>";
}).join("");
var hazyClues = Object.keys(S.regionHazyClues || {}).filter(function(rid){
  return S.regionClues.indexOf(rid) < 0 && S.regionHazyClues[rid];
}).map(function(rid){
  return '<div class="echo-row"><span class="etype">模糊線索</span>' + esc(S.regionHazyClues[rid]) + '<br /><span class="ewhere">' + esc(regionName(rid)) + " · 後續仍可再細查</span></div>";
}).join("");
var ledgerHintHtml = (S.clues && S.clues.ledgerHint && !S.clues.ledger)
  ? '<div class="echo-row"><span class="etype">模糊線索</span>渡口攤底舊木箱裡壓著一本灰色舊帳本，最後一行隱約寫著「不用還……等過了」。<br /><span class="ewhere">下雨的渡口 · 後續仍可再細查</span></div>'
  : "";
var memHtml = (S.nightmareMemory && S.nightmareMemory.details && S.nightmareMemory.details.length)
  ? S.nightmareMemory.details.map(function(d){ return '<div class="echo-row"><span class="etype">夢魘記憶</span>「' + esc(d) + "」</div>"; }).join("")
  : "";
$("panel-echoes").innerHTML = "<h3>回響與記憶線索</h3>" + memHtml + echoes + clues + hazyClues + ledgerHintHtml;
var route = QuestActions.active(S)
  ? '<span class="now">▶ ' + esc(S.current.skel.name) + '</span><span>⧗ ' + esc(QuestActions.clock(S.questRun)) + '</span>'
  : S.mode === "tavern"
  ? '<span class="now">▶ ' + esc(questById(S.quest).title) + "（第 " +
    Math.min(6, S.eventInRegion + 1) + " / 6 幕 · 已完成 " + (S.questWins || 0) + " 幕）</span>" +
    '<span>⧗ ' + tavernClock() + "，" + tavernDaysLeftText() + "（期限" + NUM_ZH[questDays(S.quest)] + "天）</span>"
  : S.regions.map(function(rid, i){
var nm = regionName(rid);
if (i < S.regionIdx || S.phase === "gate" || S.phase === "ended") return '<span class="done">✔ ' + esc(nm) + "（已穿過）</span>";
if (i === S.regionIdx){
var prog = (S.phase === "guardian" || S.pendingNext === "guardian")? "地區之魘": "事件 " + Math.min(regionEventCount(), S.eventInRegion + 1) + "/" + regionEventCount();
return '<span class="now">▶ ' + esc(nm) + "（" + prog + "）</span>";
}
return "<span>○ 待分岔選擇</span>";
}).join("<br />");
$("panel-route").innerHTML = S.mode === "tavern"
  ? "<h3>委託進度</h3><div class='route-line'>" + route + "</div>" +
    '<p class="sans" style="font-size:.8rem;color:var(--ink-soft);margin:8px 0 0">酒館委託約 6 幕，完成幕數決定結算判語與恩賜點數。結局時可把背包道具存入封存之匣，跨局保存。</p>'
  : "<h3>霧中之路</h3><div class='route-line'>" + route + "</div>" +
    '<p class="sans" style="font-size:.8rem;color:var(--ink-soft);margin:8px 0 0">三段旅程共 ' + turnCap() + ' 幕（第 5、10、15 幕為個人夢魘三階段：看見、認清、選擇）。已走 ' + S.turnsUsed + "/" + turnCap() + " 幕。</p>" +
    (S.clues && S.clues.ledger
      ? '<p class="sans" style="font-size:.8rem;color:var(--gold);margin:6px 0 0">★ 已在渡口見過「灰色舊帳本」：走到霧的盡頭時將開啟真結局分歧。</p>'
      : (S.clues && S.clues.ledgerHint
        ? '<p class="sans" style="font-size:.8rem;color:var(--ink-soft);margin:6px 0 0">？曾在渡口木箱縫瞥見灰色舊帳本的模糊字跡：若再經過渡口或細查仍有機會看清全貌。</p>'
        : ""));
var _cxSig = JSON.stringify(loadCodex());
if (window._codexSig !== _cxSig){ window._codexSig = _cxSig; $("panel-codex").innerHTML = codexHtml(); }
}
