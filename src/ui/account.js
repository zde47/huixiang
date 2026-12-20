/* 介面：大廳「旅人帳號」與「同步合併選擇」（Phase 2）。
 * 不登入照常遊玩；登入後由 CloudSync 同步。網頁版（Claude Artifact）與未設定
 * 雲端時只顯示說明，不發任何請求。所有表單錯誤只顯示在彈窗內，不洗版。 */

var acctMode = "signin";
var acctBusy = false;
var ACCT_STATE_TEXT = { idle:"", pulling:"同步中…", planning:"同步中…", pushing:"同步中…",
  synced:"已同步", error:"同步暫時失敗", conflict:"等你選擇合併", deferred:"旅途中，回大廳再同步",
  "signed-out":"" };

function acctRedirect(){
  if (typeof location === "undefined" || !/^https?:$/.test(location.protocol)) return null;
  return location.origin + location.pathname;
}

function acctTime(iso){
  var t = new Date(iso);
  if (!iso || !isFinite(t.getTime())) return "";
  function p(n){ return (n < 10 ? "0" : "") + n; }
  return p(t.getMonth() + 1) + "/" + p(t.getDate()) + " " + p(t.getHours()) + ":" + p(t.getMinutes());
}

function acctStatus(){
  return (typeof CloudSync !== "undefined" && CloudSync) ? CloudSync.status()
    : { available:false, web:false, configured:false, reason:"unconfigured", signedIn:false };
}

function refreshAccountSub(){
  var el = $("account-sub");
  if (!el) return;
  var st = acctStatus();
  var text;
  if (st.web) text = "網頁版僅存本機";
  else if (!st.available) text = "未設定雲端 · 僅本機";
  else if (!st.signedIn) text = "未登入 · 僅本機";
  else {
    var s = ACCT_STATE_TEXT[st.state] || "";
    if (st.state === "synced" || (!s && st.lastSyncAt)) s = "已同步 " + acctTime(st.lastSyncAt);
    text = (st.email || "已登入") + (s ? " · " + s : "");
  }
  el.textContent = text;
}

function acctFormHtml(mode, st){
  var h = "";
  var google = st.available && CloudSync.client.oauthSupported() && acctRedirect();
  if (mode === "newpw"){
    return sysNote("你從重設密碼的信件回來了。請設定新的密碼（至少 6 個字）。") +
      "<label class='acct-label' for='acct-pw'>新密碼</label>" +
      "<input class='acct-input' id='acct-pw' type='password' autocomplete='new-password' minlength='6' />" +
      "<button type='button' class='btn sys-btn' data-acct='newpw'>更新密碼</button>";
  }
  if (google && (mode === "signin" || mode === "signup"))
    h += "<button type='button' class='btn sys-btn acct-google' data-acct='google'>使用 Google 帳號登入</button>" +
      "<p class='acct-or'>或使用 Email</p>";
  h += "<div class='acct-tabs' role='group' aria-label='登入方式'>" +
    [["signin", "密碼登入"], ["signup", "註冊"], ["otp", "驗證碼登入"], ["reset", "忘記密碼"]].map(function(x){
      return "<button type='button' class='btn ghost sys-btn acct-tab" + (mode === x[0] ? " on" : "") +
        "' data-acct='mode' data-arg='" + x[0] + "' aria-pressed='" + (mode === x[0]) + "'>" + x[1] + "</button>";
    }).join("") + "</div>";
  h += "<label class='acct-label' for='acct-email'>Email</label>" +
    "<input class='acct-input' id='acct-email' type='email' autocomplete='email' inputmode='email' />";
  if (mode === "signin" || mode === "signup")
    h += "<label class='acct-label' for='acct-pw'>密碼" + (mode === "signup" ? "（至少 6 個字）" : "") + "</label>" +
      "<input class='acct-input' id='acct-pw' type='password' autocomplete='" + (mode === "signup" ? "new-password" : "current-password") + "' />";
  if (mode === "signin") h += "<button type='button' class='btn sys-btn' data-acct='signin'>登入</button>";
  if (mode === "signup") h += "<button type='button' class='btn sys-btn' data-acct='signup'>建立帳號</button>";
  if (mode === "otp")
    h += "<button type='button' class='btn ghost sys-btn' data-acct='otp-send'>寄送驗證碼到信箱</button>" +
      "<label class='acct-label' for='acct-code'>信中的驗證碼</label>" +
      "<input class='acct-input' id='acct-code' type='text' inputmode='numeric' autocomplete='one-time-code' maxlength='10' />" +
      "<button type='button' class='btn sys-btn' data-acct='otp-verify'>用驗證碼登入</button>";
  if (mode === "reset")
    h += "<button type='button' class='btn sys-btn' data-acct='reset'>寄送重設密碼信</button>";
  if (!google && (mode === "signin" || mode === "signup"))
    h += sysNote("Google 登入需要從正式網址（https）開啟遊戲；這個環境請使用 Email。");
  return h;
}

function accountHtml(){
  var st = acctStatus();
  var h = "";
  if (st.web){
    return sysNote("這是 Claude 網頁版：旅途史冊、旅人、圖鑑與存檔都保存在這台裝置的瀏覽器裡。") +
      sysNote("雲端帳號與跨裝置同步請到<b>網頁正式版（GitHub Pages）</b>使用：登入後，同一個帳號在手機與電腦會看到同一份進度。");
  }
  if (!st.available){
    return sysNote("這個版本沒有設定雲端，所有進度都保存在這台裝置上，可以照常遊玩。");
  }
  if (st.signedIn && acctMode !== "newpw"){
    var s = ACCT_STATE_TEXT[st.state] || "";
    h += "<div class='sys-card acct-card'><div class='sys-card-head'><b>已登入</b><span class='sys-tag gold'>" + esc(st.email || "") + "</span></div>" +
      "<p class='acct-state' id='acct-state' role='status'>" + esc(s || (st.lastSyncAt ? "上次同步 " + acctTime(st.lastSyncAt) : "尚未同步")) +
      (st.message ? "<br /><small>" + esc(st.message) + "</small>" : "") + "</p></div>";
    h += sysNote("同步範圍：旅途史冊、殘響圖鑑、旅人檔案（含封存之匣與恩賜點數）、上一位旅人與進行中的存檔。兩邊進度不同時會先問你，不會直接覆蓋。");
    h += "<div class='acct-actions'>" +
      (st.pendingConflict ? "<button type='button' class='btn sys-btn' data-acct='conflict'>選擇怎麼合併</button>" : "") +
      "<button type='button' class='btn sys-btn' data-acct='sync'>立即同步</button>" +
      "<button type='button' class='btn ghost sys-btn' data-acct='signout'>登出</button></div>";
    h += sysNote("登出只會中斷雲端同步，這台裝置上的旅人、存檔與史冊都會留著。");
    h += "<p class='acct-msg' id='acct-msg' role='status' aria-live='polite'></p>";
    return h;
  }
  h += sysNote("不登入也能完整遊玩，進度只存在這台裝置。登入旅人帳號後，史冊、圖鑑、旅人與存檔會跨裝置同步。");
  h += acctFormHtml(acctMode, st);
  h += "<p class='acct-msg' id='acct-msg' role='status' aria-live='polite'></p>";
  h += "<p class='sys-note acct-privacy'>帳號只用來識別你、保存遊戲進度。<a href='privacy.html' target='_blank' rel='noopener'>隱私權政策</a></p>";
  return h;
}

function openAccount(mode){
  if (mode) acctMode = mode;
  openHomeModal("旅人帳號", accountHtml());
  bindAccount();
}

function acctRerender(){
  var body = $("home-modal-body");
  if ($("home-modal").hidden || $("home-modal-title").textContent !== "旅人帳號") return;
  var email = $("acct-email") ? $("acct-email").value : "";
  body.innerHTML = accountHtml();
  if ($("acct-email") && email) $("acct-email").value = email;
  bindAccount();
}

function acctMsg(text, bad){
  var el = $("acct-msg");
  if (!el) return;
  el.textContent = text || "";
  el.classList.toggle("bad", !!bad);
}

function acctError(r){
  var m = (r && (r.message || r.reason)) || "";
  if (r && r.reason === "offline") return "連不上雲端，請稍後再試。進度仍保存在這台裝置。";
  if (/invalid login credentials/i.test(m)) return "Email 或密碼不正確。";
  if (/email not confirmed/i.test(m)) return "這個 Email 還沒有完成驗證，請先到信箱點確認連結。";
  if (/already registered|already exists/i.test(m)) return "這個 Email 已經註冊過，請直接登入。";
  if (/password should be at least|weak/i.test(m)) return "密碼太短或太簡單，請至少 6 個字。";
  if (/token has expired|invalid/i.test(m)) return "驗證碼不正確或已過期，請重新寄送。";
  if (/rate limit|too many/i.test(m)) return "嘗試太頻繁了，請過一會兒再試。";
  return "沒有成功，請稍後再試。";
}

function acctVal(id){ var el = $(id); return el ? String(el.value || "").trim() : ""; }

function acctAfterSignIn(){
  acctMode = "signin";
  refreshAccountSub();
  acctRerender();
  toast("已登入旅人帳號，開始同步。");
  CloudSync.syncNow({ reason:"sign-in" }).then(acctAfterSync);
}

function acctAfterSync(r){
  refreshAccountSub();
  refreshHallSystems();
  acctRerender();
  if (r && r.ok && r.state === "synced") acctMsg("同步完成。");
}

function acctRun(btn, promise, onOk){
  acctBusy = true;
  var all = $("home-modal-body").querySelectorAll("[data-acct]");
  Array.prototype.forEach.call(all, function(b){ b.disabled = true; });
  acctMsg("處理中…");
  return Promise.resolve(promise).then(function(r){
    acctBusy = false;
    Array.prototype.forEach.call(all, function(b){ b.disabled = false; });
    if (r && r.ok) onOk(r);
    else acctMsg(acctError(r), true);
  }, function(){
    acctBusy = false;
    Array.prototype.forEach.call(all, function(b){ b.disabled = false; });
    acctMsg("沒有成功，請稍後再試。", true);
  });
}

function accountAction(act, arg, btn){
  if (acctBusy) return;
  var c = CloudSync.client, email = acctVal("acct-email"), pw = $("acct-pw") ? $("acct-pw").value : "";
  var needEmail = { signin:1, signup:1, "otp-send":1, "otp-verify":1, reset:1 };
  if (act === "mode"){ acctMode = arg; acctRerender(); return; }
  if (needEmail[act] && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){ acctMsg("請輸入正確的 Email。", true); return; }
  if (act === "google"){
    acctRun(btn, c.googleUrl(acctRedirect()), function(r){ location.assign(r.url); });
    return;
  }
  if (act === "signin"){
    if (!pw){ acctMsg("請輸入密碼。", true); return; }
    acctRun(btn, c.signInPassword(email, pw), acctAfterSignIn);
    return;
  }
  if (act === "signup"){
    if (pw.length < 6){ acctMsg("密碼至少 6 個字。", true); return; }
    acctRun(btn, c.signUp(email, pw, acctRedirect()), function(r){
      if (r.session) acctAfterSignIn();
      else acctMsg("帳號已建立。請到信箱點確認連結，回到遊戲後就會登入。");
    });
    return;
  }
  if (act === "otp-send"){
    acctRun(btn, c.sendOtp(email, acctRedirect()), function(){ acctMsg("驗證碼已寄出，請查看信箱（也可能在垃圾郵件）。"); });
    return;
  }
  if (act === "otp-verify"){
    var code = acctVal("acct-code");
    if (!/^\d{6,10}$/.test(code)){ acctMsg("請輸入信中的數字驗證碼。", true); return; }
    acctRun(btn, c.verifyOtp(email, code), acctAfterSignIn);
    return;
  }
  if (act === "reset"){
    acctRun(btn, c.resetPassword(email, acctRedirect()), function(){ acctMsg("重設密碼的信已寄出，點信中的連結回到遊戲即可設定新密碼。"); });
    return;
  }
  if (act === "newpw"){
    if (pw.length < 6){ acctMsg("密碼至少 6 個字。", true); return; }
    acctRun(btn, c.updatePassword(pw), function(){
      acctMode = "signin"; toast("新密碼已設定。"); acctRerender(); CloudSync.syncNow({ reason:"recovery" }).then(acctAfterSync);
    });
    return;
  }
  if (act === "sync"){
    acctRun(btn, CloudSync.syncNow({ reason:"manual" }), function(r){
      acctAfterSync(r);
      if (r.state === "deferred") acctMsg("旅途進行中，旅人與存檔等回大廳再同步。");
    });
    return;
  }
  if (act === "conflict"){
    var plan = CloudSync.pendingPlan();
    if (plan) showSyncConflict(plan);
    return;
  }
  if (act === "signout"){
    CloudSync.signOut().then(function(){
      acctMode = "signin"; refreshAccountSub(); acctRerender(); toast("已登出。這台裝置上的進度都還在。");
    });
  }
}

function bindAccount(){
  var body = $("home-modal-body");
  Array.prototype.forEach.call(body.querySelectorAll("[data-acct]"), function(btn){
    btn.addEventListener("click", function(){ accountAction(btn.getAttribute("data-acct"), btn.getAttribute("data-arg"), btn); });
  });
}

/* ---------- 同步合併選擇（衝突彈窗） ---------- */
function syncSideHtml(title, side){
  var sv = side.save;
  var where = "";
  if (sv){
    var q = (sv.mode === "tavern" && typeof TAVERN_QUESTS !== "undefined") ? histFind(TAVERN_QUESTS, sv.quest) : null;
    where = (sv.mode === "tavern" ? (q ? q.name : "酒館委託") : "霧中主線") + " · 第 " + sv.turns + " 幕" +
      (sv.mode === "tavern" ? "" : " · 執念 " + sv.shards + "/3");
  }
  return "<div class='sync-side'><h3>" + esc(title) + "</h3>" +
    "<p><span class='k'>旅人</span>" + (side.travelers.length ? side.travelers.map(function(t){
      return esc(t.name) + " Lv." + t.level; }).join("、") : "（沒有）") + "</p>" +
    "<p><span class='k'>進行中</span>" + (sv ? esc(sv.name) + " Lv." + sv.level + " · " + esc(where) : "（沒有）") + "</p>" +
    "<p><span class='k'>恩賜點數</span>" + side.grace + "</p></div>";
}

function syncConflictHtml(plan){
  var h = sysNote("這台裝置和雲端各有不同的進度。殘響圖鑑與旅途史冊已經自動合併；下面這些請你決定，確認前不會覆蓋任何一邊。");
  h += "<div class='sync-sides'>" + syncSideHtml("這台裝置", plan.local) + syncSideHtml("雲端", plan.remote) + "</div>";
  if (plan.conflict.save){
    h += "<fieldset class='sync-group'><legend>進行中的旅程（只能保留一趟）</legend>" +
      "<label class='sync-opt'><input type='radio' name='sync-save' value='remote' /> 保留雲端的進行中進度</label>" +
      "<label class='sync-opt'><input type='radio' name='sync-save' value='local' /> 以這台裝置的進行中進度覆蓋雲端</label></fieldset>";
  }
  if (plan.conflict.travelers){
    h += "<fieldset class='sync-group'><legend>眾魂之座最多 3 位，請勾選要保留的旅人</legend>" +
      plan.candidates.map(function(t){
        return "<label class='sync-opt'><input type='checkbox' name='sync-traveler' value='" + esc(t.id) + "' /> " +
          esc(t.name) + " · Lv." + t.level + "</label>";
      }).join("") + "<p class='sys-note' id='sync-count'></p></fieldset>";
  }
  h += "<p class='acct-msg' id='sync-msg' role='status' aria-live='polite'></p>";
  h += "<div class='acct-actions'><button type='button' class='btn sys-btn' id='sync-confirm' disabled>確認合併</button>" +
    "<button type='button' class='btn ghost sys-btn' id='sync-later'>稍後再決定</button></div>";
  return h;
}

function showSyncConflict(plan){
  if (!plan) return;
  openHomeModal("同步合併選擇", syncConflictHtml(plan));
  var body = $("home-modal-body");
  function choice(){
    var c = {};
    var r = body.querySelector("input[name='sync-save']:checked");
    if (r) c.save = r.value;
    c.travelerIds = Array.prototype.map.call(body.querySelectorAll("input[name='sync-traveler']:checked"), function(x){ return x.value; });
    return c;
  }
  function lockedTraveler(c){
    var sv = plan.conflict.save ? (c.save === "local" ? plan.local.save : (c.save === "remote" ? plan.remote.save : null))
      : (plan.local.save || plan.remote.save);
    return sv && sv.travelerId ? sv.travelerId : null;
  }
  function update(){
    var c = choice(), ok = true, lock = lockedTraveler(c);
    if (plan.conflict.save && !c.save) ok = false;
    if (plan.conflict.travelers){
      Array.prototype.forEach.call(body.querySelectorAll("input[name='sync-traveler']"), function(x){
        var locked = lock && x.value === lock;
        if (locked) x.checked = true;
        x.disabled = !!locked;
        x.parentElement.classList.toggle("locked", !!locked);
      });
      c = choice();
      var need = Math.min(CloudMerge.TRAVELER_CAP, plan.candidates.length);
      var n = c.travelerIds.length;
      $("sync-count").textContent = "已勾選 " + n + " / " + need + " 位" + (lock ? "（進行中旅程的旅人必須保留）" : "") + "。";
      if (n !== need) ok = false;
    }
    $("sync-confirm").disabled = !ok;
    return c;
  }
  Array.prototype.forEach.call(body.querySelectorAll("input"), function(x){ x.addEventListener("change", update); });
  update();
  $("sync-later").addEventListener("click", function(){
    CloudSync.resolveConflict(null);
    closeHomeModal(); refreshAccountSub();
    toast("先不合併。進度都留在這台裝置，之後可在「旅人帳號」再選。");
  });
  $("sync-confirm").addEventListener("click", function(){
    var c = update();
    if ($("sync-confirm").disabled) return;
    $("sync-confirm").disabled = true;
    $("sync-msg").textContent = "合併中…";
    var payload = { save:c.save, travelerIds:c.travelerIds };
    /* 旅人未超過 3 位時不送 travelerIds（全部保留） */
    if (!plan.conflict.travelers) delete payload.travelerIds;
    CloudSync.resolveConflict(payload).then(function(r){
      if (r && r.ok){
        closeHomeModal(); refreshHallSystems(); refreshAccountSub();
        try { refreshPrevNote(); } catch (e){}
        toast("合併完成，兩邊的進度已一致。");
      } else {
        $("sync-msg").textContent = r && r.reason === "run-live" ? "請先回到大廳再合併。" : "合併沒有完成，請稍後再試。";
        $("sync-confirm").disabled = false;
      }
    });
  });
}

/* ---------- 開機：綁定大廳入口、接 CloudSync 回呼、處理登入回跳 ---------- */
function accountBoot(){
  var hb = $("btn-history"), ab = $("btn-account");
  if (hb && !hb.dataset.bound){ hb.dataset.bound = "1"; hb.addEventListener("click", openRunHistory); }
  if (ab && !ab.dataset.bound){ ab.dataset.bound = "1"; ab.addEventListener("click", function(){ openAccount(); }); }
  CloudSync.setHooks({
    isRunLive: function(){ return !!(S && S.phase !== "ended" && $("view-game") && !$("view-game").hidden); },
    onApplied: function(){ try { refreshHallSystems(); refreshPrevNote(); } catch (e){} },
    onStatus: function(){ refreshAccountSub(); },
    notify: function(msg){ toast(msg); },
    askConflict: function(plan){ showSyncConflict(plan); }
  });
  refreshHistorySub();
  refreshAccountSub();
  if (!CloudSync.available() || typeof location === "undefined") return;
  CloudSync.boot(location.href).then(function(res){
    var cb = res && res.callback;
    if (cb && cb.handled){
      try { if (window.history && window.history.replaceState) window.history.replaceState(null, "", cb.cleanUrl); } catch (e){}
      if (cb.ok === false) toast("登入沒有完成，請在「旅人帳號」再試一次。");
      else if (cb.recovery) openAccount("newpw");
      else toast("已登入旅人帳號。");
    }
    refreshAccountSub();
  });
}

(function(){
  registerHookStage("init", "ui/account:init#1", 56.500, function(next){
    return function(){
      var r = next.apply(this, arguments);
      try { accountBoot(); } catch (e){}
      return r;
    };
  });
})();
export { openAccount, refreshAccountSub, showSyncConflict, accountBoot };
