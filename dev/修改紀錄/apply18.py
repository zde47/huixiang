import sys,shutil
for p in sys.argv[1:]:
    s=open(p,encoding='utf-8').read()
    shutil.copy(p,p+'.bak18')
    def rep(a,b,n=1):
        global s
        c=s.count(a)
        assert c==n,(p,a[:60],c)
        s=s.replace(a,b)
    # 1) 補給 icon
    rep('function itemIcon(name){',
        'ITEM_ICONS["補給"] = \'<path d="M6 10h12l-1.2 10H7.2z"/><path d="M9 10V7.5a3 3 0 0 1 6 0V10"/><path d="M9.5 14h5M10 17h4"/>\';\nfunction itemIcon(name){')
    rep('(it.name === "補給" ? "" : itemIcon(it.name))','itemIcon(it.name)')
    # 2) remove any traveler, with second-press confirm
    rep('''    if (arg === m.activeId){ toast("目前旅人不能移除，先切換到另一位。"); return; }
    m.travelers = m.travelers.filter(function(x){ return x.id !== arg; });
    saveMeta(m); openTravelers(); refreshHallSystems();''',
'''    var gone = null;
    m.travelers.forEach(function(x){ if (x.id === arg) gone = x; });
    if (!gone) return;
    var runOf = null;
    try { var sv0 = JSON.parse(localStorage.getItem(SAVE_KEY) || "null"); runOf = sv0 ? sv0.travelerId : null; } catch(e){}
    if (btn && btn.getAttribute("data-confirm") !== "1"){
      btn.setAttribute("data-confirm", "1");
      btn.textContent = runOf === arg
        ? "「" + gone.name + "」還有一趟路沒走完，移除會一併抹去——再按一次確認"
        : "移除後無法復原——再按一次確認";
      return;
    }
    m.travelers = m.travelers.filter(function(x){ return x.id !== arg; });
    if (m.activeId === arg) m.activeId = m.travelers.length ? m.travelers[0].id : null;
    saveMeta(m);
    if (runOf === arg){ try { localStorage.removeItem(SAVE_KEY); } catch(e){} }
    try { refreshPrevNote(); } catch(e){}
    if (m.activeId) prefillFromTraveler(activeTraveler(m));
    openTravelers(); refreshHallSystems();
    toast("「" + gone.name + "」的檔案已從眾魂之座移除。");''')
    rep('''      (isActive ? ""
        : "<button type='button' class='btn sys-btn' data-sys='traveler-switch' data-arg='" + t.id + "'>切換為目前旅人</button>" +
          "<button type='button' class='btn ghost sys-btn' data-sys='traveler-remove' data-arg='" + t.id + "'>移除檔案</button>") +''',
'''      (isActive ? ""
        : "<button type='button' class='btn sys-btn' data-sys='traveler-switch' data-arg='" + t.id + "'>切換為目前旅人</button>") +
      "<button type='button' class='btn ghost sys-btn' data-sys='traveler-remove' data-arg='" + t.id + "'>移除檔案</button>" +''')
    open(p,'w',encoding='utf-8').write(s)
    print('ok',p)
