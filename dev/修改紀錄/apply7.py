import hashlib
def rep(s,a,b,n=1,name=''):
    c=s.count(a); assert c==n,(name,c); return s.replace(a,b)
for fn in ['/mnt/project-files/huixiang/index.html','/mnt/project-files/huixiang/web/index.html']:
    s=open(fn,encoding='utf-8').read()
    # ---- 1 extra: 唸/念 phrasing → talk
    s=rep(s,'"唸出謎底","回答謎語"] },','"唸出謎底","回答謎語","唸出","念出","對著霧唸","對著霧喊","朝霧裡喊"] },',name='talk')
    # ---- 6: turn cap follows the real schedule (16; old saves 18)
    s=rep(s,'function regionEventCount(){','''function turnCap(){
  if (S && S.mode === "tavern") return 6;
  var counts = (S && S.regionCounts) || [6,5,5];
  return counts.reduce(function(a, n){ return a + (n || 0); }, 0) || 16;
}
function regionEventCount(){''',name='cap')
    s=rep(s,'label = "繼續（第 " + Math.min(18, S.turnsUsed + 1) + " 回合）";','label = "繼續（第 " + Math.min(turnCap(), S.turnsUsed + 1) + " / " + turnCap() + " 回合）";',name='lbl')
    s=rep(s,'var turnMax = S.mode === "tavern" ? 6 : 18;','var turnMax = turnCap();',name='hud')
    s=rep(s,'["使用回合", S.turnsUsed + " / 18"]','["使用回合", S.turnsUsed + " / " + turnCap()]',name='sum')
    s=rep(s,'"使用回合 " + S.turnsUsed + "/18"','"使用回合 " + S.turnsUsed + "/" + turnCap()',name='recap')
    s=rep(s,"已走 ' + S.turnsUsed + \"/18 回合（事件消耗回合","已走 ' + S.turnsUsed + \"/\" + turnCap() + \" 回合（事件消耗回合",name='gatetxt')
    s=rep(s,'18 回合內走完 3 個區域（每區 5–6 個事件）','16 回合內走完 3 個區域（第一區 6 個事件，後兩區各 5 個）。HP 歸零會提早結束',n=1,name='help') if False else s
    s=rep(s,'18 回合內走完 3 個區域（每區 5–6 個事件）','16 回合內走完 3 個區域（第一區 6 個事件，後兩區各 5 個）',name='help')
    s=rep(s,'/* 真正 18 個耗回合事件：3 區 × 6。','/* （舊版排程，已由後面的版本取代；現行為 16 個耗回合事件：6／5／5。）',name='cmt')
    s=rep(s,'/* 18 回合用完後仍可挑戰最後的守護者（不耗回合）；','/* 回合用完後仍可挑戰最後的守護者（不耗回合）；',name='cmt2')
    # ---- 2: weak-only reasoning gives a bonus, not an automatic pass
    s=rep(s,'''    if (strongHit.length >= 1 || weakHit.length >= 2)
      return { pass:true, reason:"keyword", hits:strongHit.concat(weakHit) };
    return { pass:false, reason:"miss" };''','''    if (strongHit.length >= 1)
      return { pass:true, reason:"keyword", hits:strongHit.concat(weakHit) };
    if (weakHit.length >= 2) return { pass:false, reason:"partial", hits:weakHit, bonus:2 };
    return { pass:false, reason:"miss" };''',name='weak')
    s=rep(s,'''      logicSkip:logic.pass, logicHits:logic.hits || [], noCheck:daily, extraIntents''','''      logicSkip:logic.pass, logicHits:logic.hits || [], logicBonus:logic.bonus || 0, noCheck:daily, extraIntents''',name='lb')
    s=rep(s,'"sEff","fEff","noTurn","noCheck","logicSkip","logicHits",','"sEff","fEff","noTurn","noCheck","logicSkip","logicHits","logicBonus",',name='ser')
    s=rep(s,'''  var parts = [["d20", d20]].concat(bd.parts);
  var total = d20 + bd.total;''','''  var parts = [["d20", d20]].concat(bd.parts);
  var total = d20 + bd.total;
  if (opts && opts.cfg && opts.cfg.logicBonus){ parts.push(["推理接近", opts.cfg.logicBonus]); total += opts.cfg.logicBonus; }''',name='roll')
    # grade thresholds
    s=rep(s,'var grade = total >= 1600 ? "S" : (total >= 1350 ? "A" : (total >= 1000 ? "B" : "C"));','var grade = total >= 1750 ? "S" : (total >= 1450 ? "A" : (total >= 1100 ? "B" : "C"));',name='g1')
    s=rep(s,'r.grade = r.total >= 1600 ? "S" : (r.total >= 1350 ? "A" : (r.total >= 1000 ? "B" : "C"));','r.grade = r.total >= 1750 ? "S" : (r.total >= 1450 ? "A" : (r.total >= 1100 ? "B" : "C"));',name='g2')
    # ---- 5: score lines show count × weight; clearer names
    a='''    ["剩餘 HP ×2", Math.max(0, S.hp) * 2], ["羈絆", S.bond * 30],
    ["回響", S.echoes.length * 15], ["等級", S.level * 40],
    ["霧中之人的態度", attSum * 10], ["區域殘響", S.regionClues.length * 10],
    ["殘影線索", S.clues && S.clues.echo ? 60 : 0],
    ["技能權柄", (S.skills ? S.skills.length : 0) * 25],
    ["守護者重試", -((S.guardianRetryTotal || 0) * 40)],
    ["推理猜錯", -((S.guessWrongTotal || 0) * 30)]'''
    b='''    ["剩餘 HP " + Math.max(0, S.hp) + "×2", Math.max(0, S.hp) * 2], ["羈絆 " + S.bond + "×30", S.bond * 30],
    ["回響 " + S.echoes.length + "×15", S.echoes.length * 15], ["等級 " + S.level + "×40", S.level * 40],
    ["霧中之人的好感合計 " + (attSum >= 0 ? "+" : "") + attSum + "×10", attSum * 10], ["區域殘響 " + S.regionClues.length + "×10", S.regionClues.length * 10],
    ["殘影線索", S.clues && S.clues.echo ? 60 : 0],
    ["技能權柄 " + (S.skills ? S.skills.length : 0) + "×25", (S.skills ? S.skills.length : 0) * 25],
    ["守護者重試 " + (S.guardianRetryTotal || 0) + "×-40", -((S.guardianRetryTotal || 0) * 40)],
    ["推理猜錯 " + (S.guessWrongTotal || 0) + "×-30", -((S.guessWrongTotal || 0) * 30)]'''
    s=rep(s,a,b,name='parts')
    s=rep(s,'if (S.feats.trades) r.parts.push(["以物換門", -(S.feats.trades * 60)]);','if (S.feats.trades) r.parts.push(["以物換門 " + S.feats.trades + "×-60", -(S.feats.trades * 60)]);',name='p2')
    s=rep(s,'if (S.party.length) r.parts.push(["同行的夥伴", S.party.length * 30]);','if (S.party.length) r.parts.push(["同行的夥伴 " + S.party.length + "×30", S.party.length * 30]);',name='p3')
    s=rep(s,'if (S.bloodPacts) parts.push(["以血換門", -(S.bloodPacts * 150)]);','if (S.bloodPacts) parts.push(["以血換門 " + S.bloodPacts + "×-150", -(S.bloodPacts * 150)]);',name='p4')
    s=rep(s,"score.parts.map(function(x){ return x[0] + \" \" + x[1]; }).join(\" · \") +","score.parts.filter(function(x){ return x[1] !== 0; }).map(function(x){ return x[0] + \"＝\" + x[1]; }).join(\" · \") +",n=2,name='pdisp')
    s=rep(s,'["羈絆", String(S.bond)],','["羈絆（和這片土地的牽絆，決定能不能留下）", String(S.bond)],',name='bondrow')
    s=rep(s,'["最終狀態", "HP " + S.hp + " · 金幣 "','["最終狀態", "HP " + Math.max(0, S.hp) + " · 金幣 "',n=2,name='hp')
    s=rep(s,'''html += '<div class="row"><span class="k">霧中之人的態度</span>''','''html += '<div class="row"><span class="k">霧中之人的好感（各人）</span>''',name='att')
    open(fn,'w',encoding='utf-8').write(s); print(fn,hashlib.sha256(s.encode()).hexdigest()[:8])
