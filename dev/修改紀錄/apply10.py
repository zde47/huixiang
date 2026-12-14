import hashlib
def rep(s,a,b,n=1,name=''):
    c=s.count(a); assert c==n,(name,c); return s.replace(a,b)
for fn in ['/mnt/project-files/huixiang/index.html','/mnt/project-files/huixiang/web/index.html']:
    s=open(fn,encoding='utf-8').read()
    # skill names from outside the world get renamed in-world
    a='''    return {
      name:grantedName, originalName:name, desc:desc, attr:attr, bonus:bonus,'''
    b='''    var sealNotes = seals.map(function(r){ return r.note; });
    var OUTWORLD = /(系統|管理員|管理者|GM|ＧＭ|開發|後台|作弊|外掛|程式|代碼|代码|bug|存檔|主控台|控制台|admin|prompt|指令|數值|修改器|AI)/i;
    if (OUTWORLD.test(grantedName)){
      grantedName = ({ "力":"蠻力之印", "敏":"疾行之印", "智":"博識之印", "魅":"巧言之印", "感":"洞察之印" })[attr] || "無名之印";
      sealNotes.push("天平不認得這個名字。霧裡沒有這種東西，權柄改記為〈" + grantedName + "〉。");
    }
    if (OUTWORLD.test(desc))
      desc = "一份被天平改寫過的願望：" + (attr === "all" ? "任意" : ATTR_NAME[attr]) + "判定 +" + bonus + "。";
    return {
      name:grantedName, originalName:name, desc:desc, attr:attr, bonus:bonus,'''
    s=rep(s,a,b,name='sk')
    s=rep(s,'''      seals:seals.map(function(r){ return r.note; }),
      benchmark:''','''      seals:sealNotes,
      benchmark:''',name='sk2')
    # portrait no longer overwrites the player's own allocation
    s=rep(s,'''var ALLOC_TOTAL = 56, ALLOC_MIN = 7, ALLOC_MAX = 15;''','''var ALLOC_TOTAL = 56, ALLOC_MIN = 7, ALLOC_MAX = 15, ALLOC_TOUCHED = false;''',name='t0')
    s=rep(s,'''      ALLOC[a] = next; renderAlloc();''','''      ALLOC[a] = next; ALLOC_TOUCHED = true; renderAlloc();''',name='t1')
    s=rep(s,'''    ALLOC = { "力":11, "敏":11, "智":12, "魅":11, "感":11 }; renderAlloc();''','''    ALLOC = { "力":11, "敏":11, "智":12, "魅":11, "感":11 }; ALLOC_TOUCHED = true; renderAlloc();''',name='t2')
    s=rep(s,'''      ALLOC[cand[Math.floor(Math.random() * cand.length)]]++; left2--;
    }
    renderAlloc();''','''      ALLOC[cand[Math.floor(Math.random() * cand.length)]]++; left2--;
    }
    ALLOC_TOUCHED = true; renderAlloc();''',name='t3')
    s=rep(s,'''      if (picked) setAllocFromStats(picked.stats); /* 牌面數值接上屬性分配，可再自由調整 */''','''      /* 牌面數值接上屬性分配；玩家自己動過配點就保留，不再蓋掉 */
      if (picked && !ALLOC_TOUCHED) setAllocFromStats(picked.stats);
      else if (picked) toast("你自己分配的屬性點保留不變。");''',name='t4')
    open(fn,'w',encoding='utf-8').write(s); print(fn,hashlib.sha256(s.encode()).hexdigest()[:8])
# follow-up (applied by inline script): reset ALLOC_TOUCHED=false where ALLOC is reset to the default; set true after prefillFromTraveler
