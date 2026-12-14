for f in ['/mnt/project-files/huixiang/index.html','/mnt/project-files/huixiang/web/index.html']:
    s=open(f,encoding='utf-8').read()
    a='''    if (["event","guardian","interlude"].indexOf(S.phase) < 0) return false;
    return !!stripTags(raw || "").trim();'''
    assert s.count(a)==1,f
    b='''    if (["event","guardian","interlude"].indexOf(S.phase) < 0) return false;
    /* 點建議卡送出的原字是寫好的行動，直接交規則層：省一次判讀，也不會被誤判成提問而卡在原地 */
    var said = stripTags(raw || "").trim();
    if (isSuggestionText(said)) return false;
    if (S.phase === "guardian" && (regionNow().trial || []).some(function(tr){ return tr.t === said; })) return false;
    return !!said;'''
    s=s.replace(a,b); open(f,'w',encoding='utf-8').write(s); print('ok',f)
