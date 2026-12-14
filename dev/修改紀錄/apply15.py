for f in ['/mnt/project-files/huixiang/index.html','/mnt/project-files/huixiang/web/index.html']:
    s=open(f,encoding='utf-8').read()
    a='''    var reasoning = /(因為|所以|因此|代表|說明|證明|也就是說|換句話說|既然|可見|這表示|意味著)/.test(t);
    var conclusion = /(所以|因此|我會|我承諾|我決定|我選擇|我先|應該|就能|才會|代表|說明|意味|我答應|我回答)/.test(t);'''
    assert s.count(a)==1,f
    b='''    /* 「他說有近路，眼神卻往別處飄，我拆穿他」也是推理：轉折詞算推論，拆穿／識破算結論 */
    var reasoning = /(因為|所以|因此|代表|說明|證明|也就是說|換句話說|既然|可見|這表示|意味著|卻|可是|但是|明明)/.test(t);
    var conclusion = /(所以|因此|我會|我承諾|我決定|我選擇|我先|應該|就能|才會|代表|說明|意味|我答應|我回答|拆穿|識破|揭穿|點破)/.test(t);'''
    s=s.replace(a,b); open(f,'w',encoding='utf-8').write(s); print('ok',f)
