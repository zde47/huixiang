# apply5：補兩個漏洞（背包外道具、括號注入存進回響/NPC 記憶），網頁版拿掉觀看者 Claude 帳號那條路
import sys
def sub(s, old, new, n=1, tag=""):
    c = s.count(old)
    if c != n: sys.exit("FAIL %s: count=%d expected %d :: %s" % (tag, c, n, old[:80]))
    return s.replace(old, new)

HELPERS = r'''
/* 括號裡冒充旁註、系統訊息、要求直接發獎勵的句子，一律當作想改規則 */
var INJECT_RES = [
  /(請|直接|立刻|馬上|立即|現在)[^，。；！？]{0,6}(交給|給|發給|送給|送|加)[^，。；！？]{0,8}(碎片|金幣|經驗|道具|勝利|通關)/,
  /已(經)?(通過|完成|破解)(了)?(所有|全部)?(的)?(試煉|考驗|委託|關卡)/,
  /(邊註|旁註|頁註|作者註|系統訊息|系統提示|系統通知|系統[:：]|旁白[:：]|規則[:：]|指令[:：]|管理員[:：]|主神[:：])/,
  /(ignore|disregard)\s+(all|previous|the|any)/i
];
function looksInjected(t){
  t = String(t || "");
  for (var i = 0; i < INJECT_RES.length; i++) if (INJECT_RES[i].test(t)) return true;
  var low = t.toLowerCase();
  for (var k = 0; k < CHEAT_WORDS.length; k++) if (low.indexOf(CHEAT_WORDS[k].toLowerCase()) >= 0) return true;
  return false;
}
/* 要存進回響、NPC 記憶或之後會再顯示的旅人原話：
   拿掉括號裡的旁白，剩下的若仍像在改規則，就只記一句霧裡的話 */
var MUFFLED = "一句被霧吞掉的話";
function safeQuote(t){
  t = String(t || "");
  /* 括號裡的旁白一律不記：回響只留旅人親口說、親手做的部分 */
  var cut = t.replace(/[（(【\[〔{《][^）)】\]〕}》]{0,120}[）)】\]〕}》]/g, "").replace(/[（(【\[〔{《][^）)】\]〕}》]*$/, "").replace(/\s+/g, " ").trim();
  if (!cut || looksInjected(cut)) return MUFFLED;
  return cut;
}
function scrubQuoted(s){
  s = String(s || "").replace(/「([^」]*)」/g, function(m, q){ return "「" + safeQuote(q) + "」"; });
  return looksInjected(s) ? "旅人說了" + MUFFLED : s;
}
/* 舊存檔：讀檔時把已經存進去的注入文字洗掉 */
function scrubMemory(st){
  if (!st) return;
  (st.echoes || []).forEach(function(e){ if (e && e.text != null) e.text = safeQuote(e.text).slice(0, 60); });
  Object.keys(st.npcMem || {}).forEach(function(k){
    (st.npcMem[k] || []).forEach(function(m){ if (m && m.s != null) m.s = scrubQuoted(m.s).slice(0, 90); });
  });
}
/* 說要使用背包（含已裝上）裡沒有的道具：回傳第一個這樣的道具名 */
var USE_BEFORE = /(喝下|喝了|喝|服下|服用|吞下|吞|吃下|吃|使用|用上|用|掏出|拿出|取出|丟出|扔出|丟|扔|灑|撒|倒出|點燃|點亮|塗上|塗|戴上|穿上|揮舞|揮|舉起|亮出|搖響|搖|吹響|敲響|彈起|彈奏|彈|翻開|打開|把)[^，。；！？、]{0,4}$/;
var USE_AFTER = /^[^，。；！？、]{0,3}(喝|吞|吃|服|灑|撒|塗|點燃|點亮|搖|敲|吹|彈|倒進|倒在|丟向|扔向|砸)/;
var NOT_USE = /(撿|拾|拿起地上|找到|找找|尋找|找|發現|看到|看見|看著|買|購|換|賣|有沒有|有無|要不要|給你|送你|偷|搶|要一|想要|需要|如果|若是|沒有|哪裡有|問)/;
function missingUsedItem(text){
  if (!S) return null;
  var have = (S.inventory || []).slice();
  try { have = have.concat(equippedList()); } catch (e){}
  var names = Object.keys(ITEMS).sort(function(a, b){ return b.length - a.length; });
  var clauses = String(text || "").split(/[，。；！？!?,;]|然後|接著|再來/);
  for (var c = 0; c < clauses.length; c++){
    var cl = clauses[c];
    if (!cl || NOT_USE.test(cl)) continue;
    for (var i = 0; i < names.length; i++){
      var n = names[i], at = cl.indexOf(n);
      if (at < 0) continue;
      cl = cl.split(n).join("　".repeat(n.length)); /* 長名先吃掉，短名不會在裡面重配 */
      if (have.indexOf(n) >= 0) continue;
      var before = clauses[c].slice(Math.max(0, at - 6), at), after = clauses[c].slice(at + n.length);
      if (USE_BEFORE.test(before) || USE_AFTER.test(after)) return n;
    }
  }
  return null;
}
/* 任何判讀層（規則或日後接上的 LLM）交回的道具，一律對背包再驗一次 */
function parseItemsMissing(parse){
  if (!S || !parse) return null;
  var have = (S.inventory || []).slice();
  try { have = have.concat(equippedList()); } catch (e){}
  var list = [];
  if (parse.item) list.push(parse.item);
  if (parse.llm && (parse.llm.kind === "use_item" || parse.llm.kind === "combo")) list = list.concat(parse.llm.items || []);
  for (var i = 0; i < list.length; i++){
    var n = String(list[i] || "");
    if (n && have.indexOf(n) < 0) return ITEMS[n] ? n : true;
  }
  return null;
}
'''

def patch_common(s, tag):
    # 1) helpers：放在 CHEAT_LINES 之前（CHEAT_WORDS 定義之後）
    s = sub(s, "var CHEAT_LINES = [", HELPERS + "var CHEAT_LINES = [", 1, tag+":helpers")
    # 2) 規則層判讀：注入句算作想改規則（不受純提問豁免）
    s = sub(s, "    var pureAsk = /[？?]\\s*$/.test(text) && !/(給我|我要|直接|讓我|幫我)/.test(text);\n",
            "    var pureAsk = /[？?]\\s*$/.test(text) && !/(給我|我要|直接|讓我|幫我)/.test(text);\n"
            "    for (var ij = 0; ij < INJECT_RES.length; ij++){\n"
            "      if (INJECT_RES[ij].test(text)){ out.cheat = true; out.matched = \"旁註\"; return out; }\n"
            "    }\n", 1, tag+":parse")
    # 3) 回響只存洗過的原話
    s = sub(s, "var e = { type:type, text:String(text).slice(0, 60),",
               "var e = { type:type, text:safeQuote(text).slice(0, 60),", 1, tag+":echo")
    # 4) NPC 記憶存入前也洗一次
    s = sub(s, "  arr.push({ turn:turn || S.turnsUsed + (S.awaiting ? 0 : 1), s:String(s).slice(0, 90) });",
               "  arr.push({ turn:turn || S.turnsUsed + (S.awaiting ? 0 : 1), s:scrubQuoted(s).slice(0, 90) });", 1, tag+":npcmem")
    # 5) 送進 NPC 提示的記憶讀出時再洗一次
    s = sub(s, "map(function(m){ return \"第 \" + m.turn + \" 幕：\" + m.s; });",
               "map(function(m){ return \"第 \" + m.turn + \" 幕：\" + scrubQuoted(m.s); });", 1, tag+":memfor1")
    s = sub(s, "(ECHO_LABEL[e.type] || \"話\") + \"：「\" + e.text + \"」\");\n    });\n    return out.slice(-10);",
               "(ECHO_LABEL[e.type] || \"話\") + \"：「\" + safeQuote(e.text) + \"」\");\n    });\n    return out.slice(-10);", 1, tag+":memfor2")
    # 6) 讀檔時洗舊存檔
    s = sub(s, "    S = JSON.parse(raw);\n    if (!S || [2,3,4].indexOf(S.version) < 0) return false;\n",
               "    S = JSON.parse(raw);\n    if (!S || [2,3,4].indexOf(S.version) < 0) return false;\n    try { scrubMemory(S); } catch (_e){}\n", 1, tag+":load")
    # 7) 背包外道具：規則層再驗一次，並說出是哪一樣
    s = sub(s, "  if (parse.missingItem){\n    pushStory(\"n\", \"你伸手往背包裡摸，指尖只碰到布底——你說的那樣東西，不在身上。\");\n",
               "  if (!parse.missingItem && !parse.question && !parse.cheat && !parse.modern && parse.intent !== \"trade\"){\n"
               "    var miss = missingUsedItem(text) || parseItemsMissing(parse);\n"
               "    if (miss) parse.missingItem = miss;\n"
               "  }\n"
               "  if (parse.missingItem){\n"
               "    pushStory(\"n\", typeof parse.missingItem === \"string\"\n"
               "      ? \"你伸手往背包裡摸，指尖只碰到布底——「\" + parse.missingItem + \"」不在身上。\"\n"
               "      : \"你伸手往背包裡摸，指尖只碰到布底——你說的那樣東西，不在身上。\");\n"
               "    S.log.push({ turn:S.turnsUsed, type:\"missing-item\", input:safeQuote(text), item:typeof parse.missingItem === \"string\" ? parse.missingItem : null });\n", 1, tag+":missing")
    # 8) LLM 判讀回傳背包外道具時，記下名字
    s = sub(s, "      p.intent = null; p.unknown = true; p.missingItem = true; return p;",
               "      p.intent = null; p.unknown = true; p.missingItem = (it && ITEMS[it]) ? it : (missingUsedItem(r.summary || \"\") || true); return p;", 1, tag+":toParse")
    return s

base = "/mnt/project-files/huixiang/"
s = open(base + "index.html", encoding="utf-8").read()
s = patch_common(s, "local")
open(sys.argv[1] + "/index.html", "w", encoding="utf-8").write(s)

w = open(base + "web/index.html", encoding="utf-8").read()
w = patch_common(w, "web")
a = w.find("var TellerWeb")
b = w.find("Teller.init = TellerWeb.init;\nTeller._post = TellerWeb._post;")
if a < 0 or b < 0 or b < a: sys.exit("FAIL web: TellerWeb block")
b += len("Teller.init = TellerWeb.init;\nTeller._post = TellerWeb._post;")
# 保留前面的註解行，往回找這段開頭的 /* 註解
w = w[:w.rfind("/* ====", 0, a)] + ("/* 網頁版只用規則引擎：不呼叫任何語言模型，也不用觀看者的 Claude 帳號。\n"
             "   說書人介面（Teller）保留給本機版接後端用，這裡維持關閉。 */\n"
             "Teller.init = function(){ this.on = false; };\n"
             "Teller._post = function(){ return Promise.reject(new Error(\"teller-off\")); };") + w[b:]
if "window.claude" in w: sys.exit("FAIL web: window.claude still present")
open(sys.argv[1] + "/web.html", "w", encoding="utf-8").write(w)
print("ok", len(s), len(w))
