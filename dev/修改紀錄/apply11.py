# apply11: 路口（interlude）提問不再回「使出來」
import sys
OLD='''    pushStory("n", "你還站在路口，霧在腳邊打轉。先沿著路往前走，到了地方再使出來。");'''
NEW='''    pushStory("n", parse.question
      ? "路口只有霧，沒有人能回答你。先沿著路往前走，到了地方再問。"
      : "你還站在路口，霧在腳邊打轉。先沿著路往前走，到了地方再使出來。");'''
for f in ["/mnt/project-files/huixiang/index.html","/mnt/project-files/huixiang/web/index.html"]:
    s=open(f,encoding="utf-8").read()
    assert s.count(OLD)==1,(f,s.count(OLD))
    s=s.replace(OLD,NEW); open(f,"w",encoding="utf-8").write(s); print(f,"ok")
