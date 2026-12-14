import hashlib
def rep(s,a,b,n=1,name=''):
    c=s.count(a); assert c==n,(name,c); return s.replace(a,b)
for fn in ['/mnt/project-files/huixiang/index.html','/mnt/project-files/huixiang/web/index.html']:
    s=open(fn,encoding='utf-8').read()
    s=rep(s,'"揍一頓","一腳踢","踢他"','"揍一頓","踢他"',name='a')
    s=rep(s,'''        (/(睡覺|躺下|打個盹|打盹|小睡|閉目養神|歇一會|歇一下|歇會兒|歇口氣|喘口氣)/.test(text) &&
         !/(趁|牠|他在|她在|假裝|裝死|叫醒|吵醒|不睡|別睡|不能睡|不要睡)/.test(text)) ||''',
'''        (/(睡覺|躺下|打個盹|打盹|小睡|閉目養神|歇一會|歇一下|歇會兒|歇口氣|喘口氣)/.test(text) &&
         !this._negated(text, text.search(/(睡覺|躺下|打個盹|打盹|小睡|閉目養神|歇一會|歇一下|歇會兒|歇口氣|喘口氣)/)) &&
         !/(趁|牠|他在|她在|假裝|裝死|叫醒|吵醒|搖醒)/.test(text)) ||''',name='r')
    s=rep(s,'"扶起","攙扶",','"扶起","攙扶","叫醒","搖醒",',name='h')
    s=rep(s,'"瞪著他","瞪著她"] },','"瞪著他","瞪著她","嚇跑牠","嚇跑他","嚇跑她","嚇走牠","嚇走他","嚇走她"] },',name='t')
    s=rep(s,'"推開","搬開",','"推開","搬開","踢開","撞開",',name='m')
    open(fn,'w',encoding='utf-8').write(s); print(fn,hashlib.sha256(s.encode()).hexdigest()[:8])
