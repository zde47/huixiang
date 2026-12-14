import sys,hashlib
def rep(s,a,b,n=1,name=''):
    c=s.count(a)
    assert c==n,(name,c)
    return s.replace(a,b)
for fn in ['/mnt/project-files/huixiang/index.html','/mnt/project-files/huixiang/web/index.html']:
    s=open(fn,encoding='utf-8').read()
    # attack synonyms
    s=rep(s,'"揮棒","出拳"] },','"揮棒","出拳","一拳","揍他","揍牠","揍她","狠揍","揍一頓","一腳踢","踢他","踢牠","踢她","打過去","掃過去","橫掃","掄起","拉弓","開弓","張弓","射向","射牠","射他","射她","撞向","撲向","捅向","敲向","揮向","甩向","扭打"] },',name='attack')
    # rest synonyms with guard
    a='''        this._find(text, "療傷") >= 0 ||'''
    b='''        this._find(text, "療傷") >= 0 ||
        (/(睡覺|躺下|打個盹|打盹|小睡|閉目養神|歇一會|歇一下|歇會兒|歇口氣|喘口氣)/.test(text) &&
         !/(趁|牠|他在|她在|假裝|裝死|叫醒|吵醒|不睡|別睡|不能睡|不要睡)/.test(text)) ||'''
    s=rep(s,a,b,name='rest')
    # 學…叫 → 模仿
    a='''    var scan = text.replace(/離開的人/g, "遠行的人");'''
    b='''    var scan = text.replace(/離開的人/g, "遠行的人")
      .replace(/學([^，。；]{0,4})(叫|嚎|鳴|啼)/g, "模仿$1$2");'''
    s=rep(s,a,b,name='scan')
    # presentClarify: rank cards by the player's words
    a='''function presentClarify(llmCards){
  var cards;'''
    b='''function clarifyRank(cards, said){
  if (!said) return cards;
  function grams(t){ var g = {}; t = String(t).replace(/[^\\u4e00-\\u9fff]/g, ""); for (var i = 0; i + 1 < t.length; i++) g[t.substr(i, 2)] = 1; return g; }
  var mine = grams(said);
  return cards.map(function(c, i){
    var gs = grams(fillSuggestion(c.text)), n = 0;
    for (var k in gs) if (mine[k]) n++;
    return { c:c, n:n, i:i };
  }).sort(function(x, y){ return (y.n - x.n) || (x.i - y.i); }).map(function(x, r){
    return r === 0 && x.n > 0 ? { tag:"也許你想", text:x.c.text } : x.c;
  });
}
function presentClarify(llmCards, said){
  var cards;'''
    s=rep(s,a,b,name='pc')
    a='''    cards = SUGGESTION_SETS[S.current.skel.id] || SUGGESTION_SETS.guardian;
  }
  var choices = cards.map'''
    b='''    cards = SUGGESTION_SETS[S.current.skel.id] || SUGGESTION_SETS.guardian;
  }
  if (!(llmCards && llmCards.length)) cards = clarifyRank(cards, said);
  var choices = cards.map'''
    s=rep(s,a,b,name='pc2')
    s=rep(s,'renderAll(); presentClarify(parse.llm && parse.llm.clarify); saveGame(); return;',
          'renderAll(); presentClarify(parse.llm && parse.llm.clarify, safeQuote(text)); saveGame(); return;',name='call')
    open(fn,'w',encoding='utf-8').write(s)
    print(fn,hashlib.sha256(s.encode()).hexdigest()[:8])
