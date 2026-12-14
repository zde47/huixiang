import hashlib
def rep(s,a,b,n=1,name=''):
    c=s.count(a); assert c==n,(name,c); return s.replace(a,b)
for fn in ['/mnt/project-files/huixiang/index.html','/mnt/project-files/huixiang/web/index.html']:
    s=open(fn,encoding='utf-8').read()
    # A1: self / scene topics + rotation counter
    a='''  var warm = att >= 2, cold = att <= -2;
  function line(s){ return "「" + s + "」"; }
  if (/碎片|歸還之門|門/.test(text)){'''
    b='''  var warm = att >= 2, cold = att <= -2;
  function line(s){ return "「" + s + "」"; }
  var turnN = (S._npcAskCount && S._npcAskCount[npcId]) || 0;
  function pick(list){ return list[turnN % list.length]; }
  if (/(你|妳)(自己|是怎麼|為什麼|為何|的過去|從哪|怎麼會|以前是|在這裡多久|在這多久)/.test(text)){
    if (cold) return line("我的事輪不到你問。先管好你自己的路。");
    if (npcId === "nova") return line(pick([
      "我？上一輪被喚來的人，跟你一樣。集齊了碎片，卻在門前回了頭——之後就留在霧裡，變成你現在看到的樣子。",
      "我走得比你早一輪。路上答應過一個人會回來，結果我沒回去。這件灰袍，是那趟路剩下的。",
      "我記得的東西比我想記得的多。所以我說話慢——每一句，都怕說錯第二次。"]));
    if (npcId === "rim") return line(pick([
      "我啊，在霧裡擺攤擺得比守護者站崗還久。來來去去的旅人，帳都記在這本裡。",
      "為什麼做生意？霧裡什麼都會散，只有帳不會。記下來的，就算過一輪也還在。",
      "我以前也是旅人，後來發現賣東西給旅人比自己走路划算。別問我拿到幾枚碎片——商業機密。"]));
    if (npcId === "kain") return line(pick([
      "我守著這片霧，守了很久。上一個我想保護的人，在我拔劍之前就走進了霧裡。",
      "騎士的誓言只剩一半還算數。另一半，留在我沒來得及出鞘的那一天。",
      "我不多話。劍出鞘一次，就要有一次的理由——這是我給自己的規矩。"]));
    return line("我是" + npc.name + "，" + npc.title + "。" + npc.note);
  }
  if (/(這裡|眼前|現在|這是|這個|發生了什麼|怎麼回事)/.test(text) && S.phase === "event" && S.current && S.current.skel &&
      !/碎片|歸還之門|守護者|試煉|上一輪|殘影|價格|多少錢|路|方向|出口/.test(text)){
    var h = EVENT_HINTS[S.current.skel.id];
    if (h){
      if (npcId === "nova") return line("你看得到的，我也看得到。" + h + "要怎麼做，是你的事。");
      if (npcId === "rim") return line("情報免費送你一句：" + h + "下一句就要收錢了。");
      if (npcId === "kain") return line(h + "動手之前，先想清楚你要的是什麼。");
      return line(h);
    }
  }
  if (/碎片|歸還之門|門/.test(text)){
    if (npcId === "kain") return line("碎片在守護者身後。我不會替你去拿，但如果你拿得堂堂正正，我會讓路。");'''
    s=rep(s,a,b,name='a1')
    s=rep(s,'''    if (npcId === "rim") return line(R.guardian + "啊……那傢伙不收賄賂，收誠意。被震退了就喘口氣，再站回去，它等得起。");''','''    if (npcId === "rim") return line(R.guardian + "啊……那傢伙不收賄賂，收誠意。被震退了就喘口氣，再站回去，它等得起。");
    if (npcId === "kain") return line("我跟" + R.guardian + "交過手。它看的不是你的劍，是你出劍的理由。");''',name='g')
    s=rep(s,'''    if (npcId === "rim") return line("諾瓦？那個灰袍的。欠我一筆帳還沒還——上一輪的帳，這一輪還在。");''','''    if (npcId === "rim") return line("諾瓦？那個灰袍的。欠我一筆帳還沒還——上一輪的帳，這一輪還在。");
    if (npcId === "kain") return line("上一輪的旅人，我見過。他走得很快，快到忘了回頭說再見。");''',name='p')
    s=rep(s,'''    if (npcId === "rim") return line("小心太便宜的好運，還有說謊的人——包括我，偶爾。");''','''    if (npcId === "rim") return line("小心太便宜的好運，還有說謊的人——包括我，偶爾。");
    if (npcId === "kain") return line("霧安靜下來的地方最危險。聽見自己心跳的時候，就是該停下的時候。");''',name='d')
    s=rep(s,'''    if (npcId === "rim") return line("方向？往前走就是了。這裡的路，繞來繞去都通向守護者。");''','''    if (npcId === "rim") return line("方向？往前走就是了。這裡的路，繞來繞去都通向守護者。");
    if (npcId === "kain") return line("跟著我劍尖指的方向。那邊的霧最厚，守護者就在後面。");''',name='r')
    a='''  if (cold) return line("……你問得太多了。先證明自己，再來問我。");
  if (warm) return line("好問題。答案不在我這裡，在你接下來怎麼走——我會看著。");
  return line("好問題。這裡的規矩是：你說、你做，世界記得。想知道更多，就往前走。");'''
    b='''  if (cold) return line(pick(["……你問得太多了。先證明自己，再來問我。", "我沒義務回答你。", "問完了？那就讓開。"]));
  if (npcId === "nova") return line(pick([
    "這個問題，上一輪的我也問過。答案是我自己走出來的，不是別人給的。",
    "我知道一些，但說出口就不準了。你親眼看見的，比我說的可靠。",
    warm ? "你問得很好。答案不在我這裡，在你接下來怎麼走——我會看著。" : "霧會回答你，只是不一定用你聽得懂的方式。"]));
  if (npcId === "rim") return line(pick([
    "這種問題不在我的貨單上。要不要看看別的？今天藥水有貨。",
    "答案嘛，我有。價格嘛，你付不起。開玩笑的——我真的不知道。",
    warm ? "老顧客問，我就老實說：我不知道。但我知道誰都別全信，包括我。" : "嗯……這個嘛，下次再告訴你。"]));
  if (npcId === "kain") return line(pick([
    "我不擅長回答問題。我只知道，猶豫比選錯更傷人。",
    "這種事，問劍比問我有用。",
    warm ? "你想知道的，我也想知道。我們一起往前看吧。" : "……自己去找答案。"]));
  if (warm) return line("好問題。答案不在我這裡，在你接下來怎麼走——我會看著。");
  return line("好問題。這裡的規矩是：你說、你做，世界記得。想知道更多，就往前走。");'''
    s=rep(s,a,b,name='fb')
    # guardian fallback rotation
    a='''  return "「" + R.guardian + "緩緩睜眼，像是聽見了你的問題，卻只回以沉默——試煉本身，就是答案。」";'''
    b='''  S._gAsk = (S._gAsk || 0) + 1;
  return ["「" + R.guardian + "緩緩睜眼，像是聽見了你的問題，卻只回以沉默——試煉本身，就是答案。」",
    "「你問我，不如問你在" + R.name + "一路上看見了什麼。我守著的，就藏在那裡。」",
    "「答案你已經碰過了。說出你看見的，再說出你相信的——我就讓路。」"][(S._gAsk - 1) % 3];'''
    s=rep(s,a,b,name='gd')
    # B: question with no NPC — voice depends on who/what is in the scene
    a='''    } else if (parse.question){
      pushStory("n", "你把問題說出口，霧裡只有自己的回音。眼前的局面倒是很清楚：" + hint);'''
    b='''    } else if (parse.question){
      S._qCount = (S._qCount || 0) + 1;
      var qk = S.phase === "event" && S.current && S.current.skel ? (EVENT_ACTOR[S.current.skel.id] || "") : "";
      var qOpen = {
        traveler:["旅人喘著氣，只擠得出幾個字。你從他的眼神裡讀到：", "受傷的旅人搖搖頭，指了指自己的傷口。你懂了："],
        campfire:["火堆劈啪響了一聲，沒有人回答。你自己心裡清楚：", "你對著火光自言自語。火光照亮的是："],
        monster:["牠只回你一聲低吼。眼前的局面再清楚不過：", "沒有人會在這時候回答你。你只看得見："],
        trap:["機關不會回答問題，但銅線的走向會。你看著它想：", "四下沒有人，只有齒輪喀喀作響。你提醒自己："],
        runes:["石壁上的字微微發光，像在等你自己讀懂。你想：", "古文字不回答，只是一直在那裡。你對自己說："],
        altar:["燭火晃了一下，算是回應。你看著祭壇想：", "祭壇沉默著。燭光底下，你看清楚的是："]
      }[qk] || ["你把問題說出口，霧裡只有自己的回音。眼前的局面倒是很清楚：", "霧把你的問題原封不動還給你。你只好自己看：", "沒有人回答。你深吸一口氣，重新看了一遍眼前："];
      pushStory("n", qOpen[(S._qCount - 1) % qOpen.length] + hint);'''
    s=rep(s,a,b,name='q')
    # C: tavern client answers by topic
    a='''  if (/報酬|謝禮|錢|多少/.test(text)) return "「錢不會少你的。」" + q.client + "拍了拍口袋，「先把事情辦好。」";
  return "「你問我？」" + q.client + "想了想，又把剛才的話重說了一遍：" + (m ? m[0] : "「拜託你了。」");'''
    b='''  if (/報酬|謝禮|錢|多少/.test(text)) return "「錢不會少你的。」" + q.client + "拍了拍口袋，「先把事情辦好。」";
  var hint = EVENT_HINTS[S.current.skel.id] || "";
  if (/(怎麼辦|怎麼做|建議|從哪|先做什麼|有什麼線索|線索)/.test(text) && hint)
    return "「我只知道這些。」" + q.client + "壓低聲音：「" + hint.replace(/[。]$/, "") + "。」";
  if (/(危險|小心|會不會|安全)/.test(text))
    return "「我要是知道安不安全，就不會來找你了。」" + q.client + "搓著手，「你自己小心。」";
  if (/(你是誰|你叫什麼|你自己|為什麼找我|為什麼是我)/.test(text))
    return "「我就是" + q.client + "。酒館老闆說你靠得住，我才來找你的。」";
  S._clientAsk = (S._clientAsk || 0) + 1;
  if (S._clientAsk % 2 === 0) return "「我知道的都說了。」" + q.client + "嘆了口氣，「剩下的，只能靠你去看。」";
  return "「你問我？」" + q.client + "想了想，又把剛才的話重說了一遍：" + (m ? m[0] : "「拜託你了。」");'''
    s=rep(s,a,b,name='t')
    open(fn,'w',encoding='utf-8').write(s); print(fn,hashlib.sha256(s.encode()).hexdigest()[:8])
# follow-up applied separately: pronoun-neutral wording (從旅人的眼神 / 那人走得很快)
