import sys
for p in ["/mnt/project-files/huixiang/index.html","/mnt/project-files/huixiang/web/index.html"]:
    s=open(p,encoding="utf-8").read()
    old='''  var isCombo = llmCombo ||
                (comboItems.length >= 2'''
    new='''  /* 「喝下藥水，再用繃帶纏好傷口」是兩次一般使用，不是混成炸彈丟出去 */
  if (llmCombo && comboItems.length && !/(混|丟|扔|砸|炸|燃燒|點燃|綁|沾|塗|潑|撒向)/.test(text) &&
      comboItems.every(function(n){ return ITEMS[n] && ITEMS[n].use; })){
    if (parse.echo) recordEcho(parse.echo, text, S.current ? S.current.npcId : null);
    S._pendingEchoes = [];
    comboItems.slice(0, 2).forEach(function(n){ useItem(n); });
    return;
  }
  var isCombo = llmCombo ||
                (comboItems.length >= 2'''
    assert s.count(old)==1, p
    s=s.replace(old,new)
    open(p,"w",encoding="utf-8").write(s)
    print("ok",p)
