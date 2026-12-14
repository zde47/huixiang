import sys
for f in ['/mnt/project-files/huixiang/index.html','/mnt/project-files/huixiang/web/index.html']:
    s=open(f,encoding='utf-8').read(); o=s
    def rep(a,b):
        global s
        assert s.count(a)==1,(f,a[:40],s.count(a)); s=s.replace(a,b)
    # companions answer a question addressed to them by name
    rep('''lines:{ like:"洛恩撥了一下接好的弦''','''lines:{ ask:"洛恩撥了一下斷過的弦：「這個問題值一首歌，可惜不是現在唱。」", like:"洛恩撥了一下接好的弦''')
    rep('''lines:{ like:"薩爾把弓弦拉緊又放鬆''','''lines:{ ask:"薩爾的獨眼沒離開前方：「問題留到火堆邊再說。現在先看路。」", like:"薩爾把弓弦拉緊又放鬆''')
    rep('''lines:{ like:"琪可吹了聲口哨''','''lines:{ ask:"琪可聳聳肩：「問我？我只知道哪裡有錢、哪裡有麻煩——眼前這個是麻煩。」", like:"琪可吹了聲口哨''')
    rep('''lines:{ like:"鐸摸了摸腰間的鑿子''','''lines:{ ask:"鐸握緊腰間的鑿子，低聲說：「師傅的事……等這段路走完，我再慢慢跟你說。」", like:"鐸摸了摸腰間的鑿子''')
    rep('''lines:{ like:"灰牙咧開缺了門牙的嘴''','''lines:{ ask:"灰牙哼了一聲：「少廢話，先把眼前這關過了。」", like:"灰牙咧開缺了門牙的嘴''')
    rep('''    if (npcAsk && !parse.question){''','''    var compAsk = parse.question && S.party && S.party.length ? S.party.filter(function(p){
      var C = COMPANIONS[p.id]; return C && C.lines.ask && text.indexOf(C.name) >= 0; })[0] : null;
    if (compAsk){
      var CQ = COMPANIONS[compAsk.id];
      pushStory("npc", CQ.lines.ask, { who:CQ.name + " · " + CQ.title });
      pushStory("n", "你把眼前的局面再看一遍：" + hint);
    } else if (npcAsk && !parse.question){''')
    # "受傷的旅人" openers only for the real wounded traveller
    rep('''(EVENT_ACTOR[S.current.skel.id] || "") : "";''','''(EVENT_ACTOR[S.current.skel.id] || "") : "";
      if (qk === "traveler" && S.current.skel.id !== "traveler") qk = HUMAN_FOE[S.current.skel.id] ? "foe" : "";''')
    rep('''        campfire:["火堆劈啪響了一聲，沒有人回答。''','''        foe:["領頭的那個只把刀背往掌心又拍了一下，沒打算回答。你看清楚的是：", "對方冷笑一聲，沒人接你的話。你只好自己看："],
        campfire:["火堆劈啪響了一聲，沒有人回答。''')
    open(f,'w',encoding='utf-8').write(s); print('ok',f,len(s)-len(o))
