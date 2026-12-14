# GUI：退出鍵移到手冊頂端、旅人頁分小頁
import sys
for p in sys.argv[1:]:
    s=open(p,encoding='utf-8').read()
    def rep(a,b,n=1):
        global s
        c=s.count(a); assert c==n,(p,a[:70],c); s=s.replace(a,b)
    rep('''          <h2>旅人手冊</h2>
          <button type="button" id="drawer-close" aria-label="關閉手冊">✕</button>''',
'''          <h2>旅人手冊</h2>
          <div class="head-acts">
            <button type="button" class="head-txt" id="btn-to-hall">回大廳</button>
            <button type="button" class="head-txt warn" id="btn-abandon">放棄本輪</button>
            <button type="button" id="drawer-close" aria-label="關閉手冊">✕</button>
          </div>''')
    rep('''          <div class="panel">
            <button class="btn ghost" id="btn-abandon">放棄本輪 · 重新召喚</button>
          </div>
''','')
    rep('''          <div class="tab-page" id="tab-traveler" hidden>
            <div class="panel" id="panel-traveler"></div>
            <div class="panel" id="panel-npc"></div>
            <div class="panel" id="panel-echoes"></div>
            <div class="panel" id="panel-route"></div>''',
'''          <div class="tab-page" id="tab-traveler" hidden>
            <div class="sub-tabs" role="tablist" aria-label="旅人分頁">
              <button type="button" data-sub="traveler" class="on" role="tab" aria-selected="true">旅人</button>
              <button type="button" data-sub="npc" role="tab">霧中之人</button>
              <button type="button" data-sub="echoes" role="tab">回響</button>
              <button type="button" data-sub="route" role="tab">路線</button>
            </div>
            <div class="panel sub-page" id="panel-traveler"></div>
            <div class="panel sub-page" id="panel-npc" hidden></div>
            <div class="panel sub-page" id="panel-echoes" hidden></div>
            <div class="panel sub-page" id="panel-route" hidden></div>''')
    rep('''      .tab-page[hidden]{ display:none; }''',
'''      .tab-page[hidden]{ display:none; }
      .head-acts{ display:flex; gap:6px; align-items:center; }
      .drawer-head .head-txt{ width:auto; padding:0 10px; font-family:"Noto Sans TC",sans-serif; font-size:.84rem; font-weight:700; white-space:nowrap; }
      .drawer-head .head-txt.warn{ color:#e6b0a0; border-color:#7a4a3e; }
      .sub-tabs{ display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:5px; }
      .sub-tabs button{ border:1px solid var(--line-soft); background:transparent; color:var(--ink-soft); padding:6px 2px; font-family:"Noto Sans TC",sans-serif; font-size:.82rem; font-weight:700; min-height:36px; overflow-wrap:anywhere; }
      .sub-tabs button.on{ color:var(--ink); border-color:var(--gold); background:rgba(42,66,52,.6); }
      .sub-page[hidden]{ display:none; }''')
    rep('''  $("btn-abandon").addEventListener("click", function(){
    try { localStorage.removeItem(SAVE_KEY); } catch(e){}
    goHome();
  });''',
'''  $("btn-abandon").addEventListener("click", function(){
    var b = $("btn-abandon");
    if (b.getAttribute("data-confirm") !== "1"){
      b.setAttribute("data-confirm", "1"); b.textContent = "再按一次放棄";
      setTimeout(function(){ b.removeAttribute("data-confirm"); b.textContent = "放棄本輪"; }, 4000);
      return;
    }
    b.removeAttribute("data-confirm"); b.textContent = "放棄本輪";
    try { localStorage.removeItem(SAVE_KEY); } catch(e){}
    goHome();
  });
  $("btn-to-hall").addEventListener("click", function(){
    goHome();
    toast("這一趟路先停在這裡，回大廳點任意處就能接著走。");
  });
  document.addEventListener("click", function(ev){
    var b = ev.target && ev.target.closest ? ev.target.closest("[data-sub]") : null;
    if (b) switchDrawerSub(b.getAttribute("data-sub"));
  });''')
    rep('''function switchDrawerTab(tab){''','''var drawerSub = "traveler";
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
function switchDrawerTab(tab){''')
    open(p,'w',encoding='utf-8').write(s); print('ok',p)
