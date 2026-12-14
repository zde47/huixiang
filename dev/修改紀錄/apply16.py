for f in ['/mnt/project-files/huixiang/index.html','/mnt/project-files/huixiang/web/index.html']:
    s=open(f,encoding='utf-8').read()
    def rep(a,b):
        global s
        assert s.count(a)==1,(f,a[:30],s.count(a)); s=s.replace(a,b)
    rep('''  if (!cands.length) return null;
  if (!S._npcAskCount) S._npcAskCount = {};
  var n = S._npcAskCount[npcId] || 0;
  return cands[n % cands.length];''','''  if (!S._npcAskCount) S._npcAskCount = {};
  /* 同一句記憶已經有人說過，就不讓第二個人原封不動再說一次 */
  cands = cands.filter(function(c){ return (S._memSaid || []).indexOf(c) < 0; });
  if (!cands.length) return null;
  var n = S._npcAskCount[npcId] || 0;
  return cands[n % cands.length];''')
    rep('''  if (mem && (S._npcAskCount[npcId] % 2 === 1 || /好問題/.test(base)))
    return base''','''  if (mem && (S._npcAskCount[npcId] % 2 === 1 || /好問題/.test(base))){
    (S._memSaid = S._memSaid || []).push(mem);
    return base''')
    # close the brace: find the line after
    a='''NPCS[npcId].name + "又看了你一眼：「" + mem + "」";
  return base;'''
    rep(a,'''NPCS[npcId].name + "又看了你一眼：「" + mem + "」";
  }
  return base;''')
    rep('霧裡站著諾瓦。他比你記憶中更淡，','霧裡站著諾瓦。他的身影比霧還淡，')
    open(f,'w',encoding='utf-8').write(s); print('ok',f)
