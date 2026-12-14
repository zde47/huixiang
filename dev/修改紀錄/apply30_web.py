import sys
p = sys.argv[1]
s = open(p, encoding="utf-8").read()
old_test = '''    if (!WebTeller.available()){ status("這裡請不到說書人，旅程由規則之書講述。"); return; }
    status("說書人清了清喉嚨……");'''
new_test = '''    if (!WebTeller.available()){
      status("正在請說書人入席……");
      fetchSample(true).then(function(ok){
        if (ok) testOnce();
        else status("這裡請不到說書人：請先登入 Claude，再從自己的 Claude 帳號打開這一頁，並在跳出的確認裡按允許。沒請到之前，旅程照樣由規則之書講述。");
      });
      return;
    }
    status("說書人清了清喉嚨……");'''
assert s.count(old_test) == 1
s = s.replace(old_test, new_test)
old_seat = '''      "<p class='sys-note' id='tw-status' role='status' aria-live='polite'></p></div>";'''
new_seat = '''      "<p class='sys-note' id='tw-status' role='status' aria-live='polite'>" + (WebTeller.available() ? "說書人已在席上等候。" : (on ? "說書人還沒入席，按「讓他試說一句」請他過來。" : "")) + "</p></div>";'''
assert s.count(old_seat) == 1
s = s.replace(old_seat, new_seat)
old_tail = '''  window.openTellerSeat = openSeat;
  if (window.claude && typeof window.claude.use === "function"){
    window.claude.use("sample").then(function(s){
      if (!s) return;
      WebTeller.setSample(s);
      if (typeof Teller === "object") Teller.init();
      if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", addIcon); else addIcon();
    }, function(){});
  }
})();'''
new_tail = '''  window.openTellerSeat = openSeat;
  /* apply30：入口永遠放進大廳；說書人能否入席另外去請，請不到就由規則之書講述 */
  var asking = null;
  function fetchSample(again){
    if (WebTeller.available()) return Promise.resolve(true);
    if (asking && !again) return asking;
    if (!(window.claude && typeof window.claude.use === "function")) return Promise.resolve(false);
    var wait = new Promise(function(res){ setTimeout(function(){ res(null); }, again ? 20000 : 90000); });
    asking = Promise.race([window.claude.use("sample"), wait]).then(function(s){
      if (!s) { asking = null; return false; }
      WebTeller.setSample(s);
      if (typeof Teller === "object") Teller.init();
      return true;
    }, function(){ asking = null; return false; });
    return asking;
  }
  function placeIcon(){
    addIcon();
    if (!document.getElementById("btn-teller-seat")){
      var tries = 0, iv = setInterval(function(){ addIcon(); if (document.getElementById("btn-teller-seat") || ++tries > 40) clearInterval(iv); }, 250);
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function(){ setTimeout(placeIcon, 0); });
  else setTimeout(placeIcon, 0);
  fetchSample(false);
})();'''
assert s.count(old_tail) == 1
s = s.replace(old_tail, new_tail)
open(p, "w", encoding="utf-8").write(s)
print("apply30 ok", p)
