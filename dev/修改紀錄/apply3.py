import sys
src, dst = sys.argv[1], sys.argv[2]
s = open(src, encoding='utf-8').read()
def rep(old, new, count=1):
    global s
    n = s.count(old)
    if n != count:
        raise SystemExit("expected %d got %d for: %r" % (count, n, old[:90]))
    s = s.replace(old, new)

# ===== 修正 A：守護者重試有真正的代價 =====
# A1. 洞察：每次失敗 +1，上限 +2；另加威壓：每次失敗 -2（淨難度逐次升高）；試煉上限三次
rep('''function insightBonus(){ return Math.min(6, (S && S.guardianFails ? S.guardianFails * 2 : 0)); }''',
'''function insightBonus(){ return Math.min(2, (S && S.guardianFails ? S.guardianFails : 0)); }
/* 守護者重試的代價：洞察只多一點，威壓卻壓得更重（淨難度逐次升高）；同一位守護者最多三次 */
var GUARDIAN_TRIES = 3;
function guardianPressure(){ return Math.min(6, (S && S.guardianFails ? S.guardianFails * 2 : 0)); }
function guardianTriesLeft(){ return Math.max(0, GUARDIAN_TRIES - ((S && S.guardianFails) || 0)); }''')

rep('''  if (guardian){
    var ib = insightBonus();
    if (ib){ parts.push(["洞察（失敗累積）", ib]); total += ib; }
  }''',
'''  if (guardian){
    var ib = insightBonus();
    if (ib){ parts.push(["洞察（失敗累積）", ib]); total += ib; }
    var gp = guardianPressure();
    if (gp){ parts.push(["守護者威壓（重試）", -gp]); total -= gp; }
  }''')

# A2. 第三次失敗：守護者不再開門，碎片落空
rep('''  if (special === "guardian"){
    S.guardianFails++;
    S.guardianRetryTotal = (S.guardianRetryTotal || 0) + 1;
    S.pendingNext = "guardian";
    return showContinue();
  }''',
'''  if (special === "guardian"){
    S.guardianFails++;
    S.guardianRetryTotal = (S.guardianRetryTotal || 0) + 1;
    if (S.guardianFails >= GUARDIAN_TRIES) return guardianTurnsAway();
    S.pendingNext = "guardian";
    return showContinue();
  }''')

rep('''function retreatGuardian(){''',
'''/* 第三次失手：守護者不再開門。要碎片，只能以血換——最大 HP 永久減少、判語重扣；不換就空手離開。 */
var BLOOD_PACT_HP = 15;
function guardianTurnsAway(){
  var R = regionNow();
  S._lastOutcome = "fail";
  pushStory("npc", "「三次了。門檻不為同一個人開第四次。」" + R.guardian + "收回目光，卻沒有轉身，「碎片還在我手裡。你若真要，拿你身上的一部分來換。」", { who:R.guardian });
  S.pendingNext = "guardian-bargain";
  renderAll(); showContinue(); saveGame(); scrollDialogue();
}
function canBloodPact(){ return S.maxHp - BLOOD_PACT_HP >= 30 && S.hp > 1; }
function bloodPactGuardian(){
  var R = regionNow();
  S.maxHp -= BLOOD_PACT_HP;
  S.hp = Math.min(S.hp, S.maxHp);
  S.bloodPacts = (S.bloodPacts || 0) + 1;
  S.shards++;
  S.guardianFails = 0;
  codexUnlock("guardians", R.id);
  pushStory("res", "你把手按上門檻。有什麼從你身體裡被抽走了，像一盞燈被調暗了一格，再也調不回來。" + R.guardian + "鬆開手，碎片落進你掌心，冰得發燙。",
    { deltas:[{ t:"最大 HP -" + BLOOD_PACT_HP + "（永久）", up:false }, { t:"歸還碎片 +1（" + S.shards + "/3）", up:true }] });
  S.log.push({ turn:S.turnsUsed, type:"guardian-pact", region:R.id, regionName:R.name, guardian:R.guardian, shards:S.shards, maxHp:S.maxHp });
  S._travelFrom = { regionId:R.id, guardian:R.guardian, kind:"shard" };
  S._lastScene = { kind:"guardian", skelId:"guardian", npcId:null, regionId:R.id, outcome:"success", turn:S.turnsUsed };
  if (S.regionIdx >= 2) S.pendingNext = S.shards >= 3 ? "gate" : "time-end";
  else S.pendingNext = "interlude";
  renderAll(); showContinue(); saveGame(); scrollDialogue();
}
function leaveGuardianEmpty(){
  var R = regionNow();
  S.retreatedShards = (S.retreatedShards || 0) + 1;
  S.guardianFails = 0;
  pushStory("res", "你沒有伸手。" + R.guardian + "點了點頭，霧從兩側合攏——這一枚碎片的光，在你眼前熄了。",
    { deltas:[{ t:"碎片落空（" + S.shards + "/3）", up:false }] });
  S.log.push({ turn:S.turnsUsed, type:"guardian-retreat", forced:true, region:R.id, regionName:R.name,
    guardian:R.guardian, shards:S.shards });
  S._travelFrom = { regionId:R.id, guardian:R.guardian, kind:"retreat" };
  S._lastScene = { kind:"guardian", skelId:"guardian", npcId:null, regionId:R.id, outcome:"fail", turn:S.turnsUsed };
  S.pendingNext = S.regionIdx >= 2 ? "time-end" : "interlude";
  renderAll(); showContinue(); saveGame(); scrollDialogue();
}
function retreatGuardian(){''')

rep('''  var label;
  if (S.pendingNext === "guardian" && S.phase === "guardian")''',
'''  if (S.pendingNext === "guardian-bargain"){
    var pactOk = canBloodPact();
    renderChoices([
      { label:"以血換門：拿下碎片", primary:pactOk, disabled:!pactOk,
        note: pactOk ? "最大 HP 永久 -" + BLOOD_PACT_HP + "（" + S.maxHp + " → " + (S.maxHp - BLOOD_PACT_HP) + "），判語重扣。"
                     : "你身上已經沒有可以再交出去的了。",
        fn:function(){ if (!S.busy && canBloodPact()) bloodPactGuardian(); } },
      { label:"空手離開，放棄這枚碎片",
        note:"碎片不夠，歸還之門不會開啟——鐘聲響起時，霧會合攏。",
        fn:function(){ if (!S.busy) leaveGuardianEmpty(); } }
    ]);
    return;
  }
  var label;
  if (S.pendingNext === "guardian" && S.phase === "guardian")''')

rep('''    ["推理猜錯", -((S.guessWrongTotal || 0) * 30)]
  ];''',
    '''    ["推理猜錯", -((S.guessWrongTotal || 0) * 30)]
  ];
  if (S.bloodPacts) parts.push(["以血換門", -(S.bloodPacts * 150)]);''')

# A3. 重試台詞：一次比一次沉，最後一次說破
rep('''var retryLines = [
  "你重新站回門檻前，呼吸還沒完全平復。" + R.guardian + "靜靜看著你，像在等你把剛才看懂的那一角，用出來。",
  "這一次你站得更穩了。試煉的規律在你眼底越來越清楚，" + R.guardian + "的威壓也不再那麼陌生。",
  "你又一次站到" + R.guardian + "面前。這一次，你幾乎能預見下一步會發生什麼。"
];''',
'''var retryLines = [
  "你重新站回門檻前，呼吸還沒完全平復。" + R.guardian + "靜靜看著你，周遭的空氣比剛才更沉——你看懂了一角，它也記住了你。",
  "第三次站到" + R.guardian + "面前，肩上的重量幾乎壓彎了膝蓋。「最後一次，」它說，「門檻不為同一個人開第四次。」"
];''')
rep('''pushStory("n", retryLines[Math.min(S.guardianFails - 1, 2)] || retryLines[0]);''',
    '''pushStory("n", retryLines[Math.min(S.guardianFails - 1, 1)] || retryLines[0]);''')

# A4. 玩家看得到的提示（遊戲內語氣）
rep('''  if (S.guardianFails > 0) hint += " 你已看懂試煉的一部分（洞察 +" + insightBonus() + "），但重試的威壓會越來越重，判語也會被扣。";''',
    '''  if (S.guardianFails > 0) hint += " 你看懂了一角（洞察 +" + insightBonus() + "），但威壓更重了（-" + guardianPressure() + "），判語也被扣了。" +
      (guardianTriesLeft() <= 1 ? "這是最後一次，再失手門就不開了。" : "還能再試 " + guardianTriesLeft() + " 次。");''')
rep('''    label = "再次挑戰守護者（洞察 +" + insightBonus() + " · 威壓遞增 · 重試扣判語 · 不耗回合）";''',
    '''    label = guardianTriesLeft() <= 1
      ? "最後一次挑戰守護者（洞察 +" + insightBonus() + " · 威壓 -" + guardianPressure() + " · 再失手門就不開了）"
      : "再次挑戰守護者（洞察 +" + insightBonus() + " · 威壓 -" + guardianPressure() + " · 還能試 " + guardianTriesLeft() + " 次）";''')
rep('''sub = "守護者還在等你 · 你已看懂試煉的一部分（洞察 +" + insightBonus() + "）";''',
    '''sub = "守護者還在等你 · 還能試 " + guardianTriesLeft() + " 次（洞察 +" + insightBonus() + "，威壓 -" + guardianPressure() + "）";''')
rep('''    rows.push(["推進", "失敗不耗回合，洞察累積至 +" + insightBonus() + "；重試威壓遞增、判語 -40，可再次挑戰"]);''',
    '''    rows.push(["推進", S.guardianFails >= GUARDIAN_TRIES
      ? "第三次失敗，守護者不再開門：以血換碎片，或空手離開"
      : "不耗回合；洞察 +" + insightBonus() + "、威壓 -" + guardianPressure() + "、判語 -40；還能試 " + guardianTriesLeft() + " 次"]);''')

# A5. 書中規矩
rep('''挑戰失敗不扣回合，洞察會累積，但重試的威壓逐次遞增、判語逐次被扣——主動冒險的行動也真的會受傷，HP 歸零就是迷失結局。</p>''',
    '''挑戰失敗不扣回合，但同一位守護者最多只能挑戰三次：每失敗一次，洞察 +1（最多 +2），威壓卻 -2，淨難度一次比一次高，還會多受一些傷、判語被扣；三次都失敗，守護者不再開門：你可以「以血換門」拿下碎片（最大 HP 永久 -15、判語重扣），或空手離開讓碎片落空。一般事件失敗也不是白走一趟：如果那一幕本身沒有損失，會折損 1 份補給（沒有補給就扣 4 HP）。HP 歸零就是迷失結局。</p>''')

# A6. 一般事件失敗也有代價：本身沒有損失的失敗，折損補給或 HP
rep('''  var hp = eff.hp || 0;
  var hpNotes = [];''',
'''  var hp = eff.hp || 0;
  var hpNotes = [];
  /* 失敗不白走：這一幕本身沒有任何損失時，折損 1 份補給（沒有補給就扣 HP） */
  if (isFail && cfg.special !== "guardian" && !cfg.noCheck && !cfg.autoCheckKind &&
      hp >= 0 && (eff.gold || 0) >= 0 && (eff.sup || 0) >= 0){
    if (S.sup > 0){ eff.sup = (eff.sup || 0) - 1; cfg._wearNote = "空手而回，折損 1 份補給"; }
    else { hp = hp - 4; hpNotes.push("空手而回 -4"); }
  }''')

# A7. 舊存檔：若停在守護者且失敗次數已達上限，留最後一次機會
rep('''    S.guardianRetryTotal = S.guardianRetryTotal || 0;
    S.guessWrongTotal = S.guessWrongTotal || 0;''',
'''    S.guardianRetryTotal = S.guardianRetryTotal || 0;
    S.guessWrongTotal = S.guessWrongTotal || 0;
    if ((S.guardianFails || 0) >= GUARDIAN_TRIES && S.pendingNext !== "guardian-bargain") S.guardianFails = GUARDIAN_TRIES - 1;
    S.bloodPacts = S.bloodPacts || 0;''')


# A8. 商人：錢不夠的交易建議卡直接標明、不能按（避免一直被拒卻看不出原因）
rep('''  if (sk.id === "merchant"){
    var row = document.createElement("div");
    row.className = "shop-row";''',
'''  if (sk.id === "merchant"){
    Array.prototype.forEach.call(area.querySelectorAll("button"), function(btn){
      var t = btn.textContent || "";
      var need = /討價還價/.test(t) ? 15 : (/鑑定|真貨/.test(t) ? 18 : 0);
      if (need && S.gold < need){
        btn.disabled = true;
        var n = document.createElement("span");
        n.className = "note";
        n.textContent = "錢袋不夠：莉姆要 " + need + " 枚金幣（現有 " + S.gold + "）。可以先看看別的貨、幫她做點事，或離開。";
        btn.appendChild(n);
      }
    });
    var row = document.createElement("div");
    row.className = "shop-row";''')

# ===== 修正 B：放入書櫃——書背朝外、整本滑進去 =====
rep('''        <div class="shelf-book" id="shelf-book">
          <img id="shelf-book-img" alt="" decoding="sync" onerror="imgFailed(this)" />
          <div class="sb-title">回響大陸</div>
        </div>''',
'''        <div class="shelf-book" id="shelf-book">
          <div class="sb-face sb-front">
            <img id="shelf-book-img" alt="" decoding="sync" onerror="imgFailed(this)" />
            <div class="sb-title">回響大陸</div>
          </div>
          <div class="sb-face sb-back"></div>
          <div class="sb-face sb-pages"></div>
          <div class="sb-face sb-spine"><span class="sb-spine-band"></span><span class="sb-spine-title">回響大陸</span><span class="sb-spine-band"></span></div>
        </div>''')

old_css_start = '''      .shelf-book{ position:absolute; left:50%; top:50%; z-index:3; width:min(240px,52vw); aspect-ratio:3/4.12;'''
i0 = s.find(old_css_start)
i1 = s.find('''      .shelf-caption{''', i0)
if s.count(old_css_start) != 1 or i0 < 0 or i1 < 0:
    raise SystemExit("shelf css block not found")
new_css = '''      .shelf-case{ perspective:1100px; perspective-origin:50% 45%; }
      .shelf-transition{ opacity:0; transition:opacity .38s ease; }
      .shelf-transition.show{ opacity:1; }
      .shelf-transition.leaving{ opacity:0; transition:opacity .5s ease; }
      /* 一本有厚度的書：封面、封底、書口、書背四面；轉過來時看到的是真正的書背，不是被壓扁的封面 */
      .shelf-book{ position:absolute; left:50%; top:50%; z-index:3; width:min(240px,52vw); aspect-ratio:3/4.12;
        --thick:64px; transform-style:preserve-3d;
        transform:translate(-50%,-50%) rotateZ(-2deg); }
      .shelf-book .sb-face{ position:absolute; top:0; height:100%; backface-visibility:hidden; -webkit-backface-visibility:hidden; }
      .shelf-book .sb-front{ left:0; width:100%; overflow:hidden; background:#10201a; border:1px solid #0c1712;
        transform:translateZ(calc(var(--thick) / 2)); box-shadow:inset 14px 0 22px rgba(0,0,0,.5); }
      .shelf-book .sb-back{ left:0; width:100%; background:#0d1b15; border:1px solid #0c1712;
        transform:rotateY(180deg) translateZ(calc(var(--thick) / 2)); }
      .shelf-book .sb-pages{ left:100%; width:var(--thick); margin-left:calc(var(--thick) / -2);
        background:repeating-linear-gradient(90deg,#e9dcbb 0 2px,#cdbd96 2px 3px); border:1px solid #6b5a3a;
        transform:rotateY(90deg); }
      .shelf-book .sb-spine{ left:0; width:var(--thick); margin-left:calc(var(--thick) / -2);
        transform:rotateY(-90deg); background:#17352a; border:1px solid #0a1510;
        display:flex; flex-direction:column; align-items:center; justify-content:space-between; padding:9% 0;
        box-shadow:inset 4px 0 0 rgba(0,0,0,.35),inset -4px 0 0 rgba(0,0,0,.35); }
      .shelf-book .sb-spine-band{ display:block; width:100%; height:0; border-top:3px solid #b8954a; border-bottom:1px solid #b8954a; padding-top:4px; }
      .shelf-book .sb-spine-title{ writing-mode:vertical-rl; color:#d9b45c; font-weight:900;
        font-size:calc(var(--thick) * .42); letter-spacing:.32em; line-height:1; }
      .shelf-book .sb-front img{ position:absolute; inset:0; width:100%; height:100%; object-fit:cover; object-position:center 42%; }
      .shelf-book .sb-title{ position:absolute; left:18px; right:6px; top:7%; text-align:center; color:#f6ecd2;
        font-size:.95rem; font-weight:900; letter-spacing:.45em; text-indent:.45em; white-space:nowrap;
        text-shadow:0 2px 10px rgba(0,0,0,.9); }
      .shelf-slot{ background:#0b0703; box-shadow:inset 0 6px 10px rgba(0,0,0,.8); }
      .shelf-transition.play .shelf-book{ animation:shelfIn 2.15s both; }
      @keyframes shelfIn{
        0%{ transform:translate(-50%,-50%) translateZ(0) scale3d(1,1,1) rotateZ(-2deg) rotateY(0deg);
          animation-timing-function:cubic-bezier(.45,0,.35,1); }
        34%{ transform:translate(-50%,calc(-50% - 16px)) translateZ(40px) scale3d(var(--shelf-mid,.7),var(--shelf-mid,.7),var(--shelf-mid,.7)) rotateZ(0deg) rotateY(90deg);
          animation-timing-function:cubic-bezier(.4,0,.3,1); }
        66%{ transform:translate(calc(-50% + var(--shelf-dx,120px)),calc(-50% + var(--shelf-dy,0px))) translateZ(90px) scale3d(var(--shelf-scale,.3),var(--shelf-scale,.3),var(--shelf-scale,.3)) rotateZ(0deg) rotateY(90deg);
          animation-timing-function:cubic-bezier(.5,0,.6,1); }
        92%{ transform:translate(calc(-50% + var(--shelf-dx,120px)),calc(-50% + var(--shelf-dy,0px))) translateZ(-3px) scale3d(var(--shelf-scale,.3),var(--shelf-scale,.3),var(--shelf-scale,.3)) rotateZ(0deg) rotateY(90deg);
          animation-timing-function:ease-out; }
        100%{ transform:translate(calc(-50% + var(--shelf-dx,120px)),calc(-50% + var(--shelf-dy,0px))) translateZ(0) scale3d(var(--shelf-scale,.3),var(--shelf-scale,.3),var(--shelf-scale,.3)) rotateZ(0deg) rotateY(90deg); } }
'''
s = s[:i0] + new_css + s[i1:]

# 小提示的書背去掉發光
rep('''        background:linear-gradient(180deg,#17352a,#0d2018); border:1px solid #d9b45c;
        box-shadow:0 0 12px rgba(255,207,77,.55); }''',
'''        background:#17352a; border:1px solid #d9b45c; border-top-width:3px; border-bottom-width:3px; }''')

# JS：量出書背厚度，讓書背剛好塞進空位；結束時先換好封面再淡出
rep('''  var br = book.getBoundingClientRect(), sr = slot.getBoundingClientRect();
  book.style.setProperty("--shelf-dx", ((sr.left + sr.width / 2) - (br.left + br.width / 2)) + "px");
  book.style.setProperty("--shelf-dy", ((sr.top + sr.height / 2) - (br.top + br.height / 2)) + "px");
  book.style.setProperty("--shelf-scale", String(Math.max(.12, sr.height / Math.max(1, br.height))));
  shelfBusy = true;
  var finish = function(){
    if (!shelfBusy) return;
    shelfBusy = false; shelfDone = null;
    if (shelfTimer){ clearTimeout(shelfTimer); shelfTimer = null; }
    ov.hidden = true;
    ov.classList.remove("play");
    done();
  };
  shelfDone = finish;
  ov.classList.add("play");
  shelfTimer = setTimeout(finish, 1780);''',
'''  ov.classList.remove("leaving");
  var bh = book.offsetHeight || 1, bw = book.offsetWidth || 1;
  var cr = $("shelf-case").getBoundingClientRect(), sr = slot.getBoundingClientRect();
  var scale = Math.max(.12, sr.height / bh);
  /* 書背在空位裡的寬度 = 空位寬度：厚度換算回原尺寸 */
  var thick = Math.max(24, Math.min(bw * .4, (sr.width - 2) / scale));
  book.style.setProperty("--thick", thick.toFixed(1) + "px");
  book.style.setProperty("--shelf-dx", ((sr.left + sr.width / 2) - (cr.left + cr.width / 2)) + "px");
  book.style.setProperty("--shelf-dy", ((sr.top + sr.height / 2) - (cr.top + cr.height / 2)) + "px");
  book.style.setProperty("--shelf-scale", scale.toFixed(4));
  book.style.setProperty("--shelf-mid", Math.min(.8, (1 + scale) / 2).toFixed(4));
  shelfBusy = true;
  var finish = function(){
    if (!shelfBusy) return;
    shelfBusy = false; shelfDone = null;
    if (shelfTimer){ clearTimeout(shelfTimer); shelfTimer = null; }
    done();
    /* 封面已在底下就位，書櫃再慢慢淡出，不是一刀切換 */
    ov.classList.remove("show");
    ov.classList.add("leaving");
    setTimeout(function(){
      if (shelfBusy) return;
      ov.hidden = true;
      ov.classList.remove("play", "leaving");
    }, 520);
  };
  shelfDone = finish;
  void ov.offsetWidth;
  ov.classList.add("show");
  ov.classList.add("play");
  shelfTimer = setTimeout(finish, 2300);''')

open(dst, 'w', encoding='utf-8').write(s)
print("apply3 ok")
