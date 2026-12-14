# apply12: 霧中之人回答「這裡怎麼了」時，場景提示改放在引號外當旁白，不再讓 NPC 用第三人稱說自己
OLD='''      if (npcId === "nova") return line("你看得到的，我也看得到。" + h + "要怎麼做，是你的事。");
      if (npcId === "rim") return line("情報免費送你一句：" + h + "下一句就要收錢了。");
      if (npcId === "kain") return line(h + "動手之前，先想清楚你要的是什麼。");
      return line(h);'''
NEW='''      if (npcId === "nova") return line("你看得到的，我也看得到。要怎麼做，是你的事。") + "你順著他的目光再看一遍：" + h;
      if (npcId === "rim") return line("這句免費，下一句就要收錢了：自己看。") + "你把眼前的局面再看一遍：" + h;
      if (npcId === "kain") return line("動手之前，先想清楚你要的是什麼。") + "你把眼前的局面再看一遍：" + h;
      return "你把眼前的局面再看一遍：" + h;'''
for f in ["/mnt/project-files/huixiang/index.html","/mnt/project-files/huixiang/web/index.html"]:
    s=open(f,encoding="utf-8").read()
    assert s.count(OLD)==1,(f,s.count(OLD))
    s=s.replace(OLD,NEW); open(f,"w",encoding="utf-8").write(s); print(f,"ok")
