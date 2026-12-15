#!/usr/bin/env python3
"""apply38：小說「存成文字檔」在網頁版改走頁面的存檔能力（downloads），拿不到就把按鈕收起來，只留「複製全文」。
用法：python3 apply38.py index.html web/index.html"""
import sys
MARK = "擴充（三十七）"
OLD_SAVE = """    on("nv-save", function(){
      try {"""
NEW_SAVE = """    /* 擴充（三十七）· 存檔可以換成別的做法（網頁版用頁面的存檔能力），拿不到就收起按鈕 */
    var sv = document.getElementById("nv-save");
    if (sv && NovelDesk.canSave === false) sv.hidden = true;
    on("nv-save", function(){
      var fname = (n.title.replace(/[\\\\/:*?"<>|]/g, "") || "回響大陸") + ".txt";
      if (typeof NovelDesk.saveFile === "function"){
        NovelDesk.saveFile(fname, plainText(n)).then(function(){ st("已經存成文字檔。"); }, function(e){
          var c = e && e.code;
          st(c === "declined" ? "沒有存檔。想留下來，可以再按一次或改用「複製全文」。"
            : c === "rate_limited" ? "存檔的確認還開著，稍等一下再試。"
            : "這裡沒辦法存檔，請改用「複製全文」。");
        });
        return;
      }
      try {"""
WEB_TAIL = """
/* 擴充（三十七）· 網頁版存小說：用頁面的存檔能力；拿不到（例如沒登入的訪客）就不顯示存檔按鈕 */
NovelDesk.canSave = false;
(function(){
  try {
    if (!window.claude || typeof window.claude.use !== "function") return;
    window.claude.use("downloads").then(function(d){
      if (!d || typeof d.save !== "function") return;
      NovelDesk.canSave = true;
      NovelDesk.saveFile = function(filename, text){ return d.save({ filename:filename, data:text }); };
      var sv = document.getElementById("nv-save"); if (sv) sv.hidden = false;
    }, function(){});
  } catch (e){}
})();
"""
for path in sys.argv[1:]:
    s = open(path, encoding="utf-8").read()
    if MARK in s:
        print("skip", path); continue
    assert s.count(OLD_SAVE) == 1, path
    s = s.replace(OLD_SAVE, NEW_SAVE, 1)
    if "WebTeller" in s:
        anchor = "NovelDesk.gate = function(go){"
        assert s.count(anchor) == 1
        s = s.replace(anchor, WEB_TAIL.strip("\n") + "\n" + anchor, 1)
    open(path, "w", encoding="utf-8").write(s)
    print("ok", path)
