import hashlib
def rep(s,a,b,n=1,name=''):
    c=s.count(a); assert c==n,(name,c); return s.replace(a,b)
for fn in ['/mnt/project-files/huixiang/index.html','/mnt/project-files/huixiang/web/index.html']:
    s=open(fn,encoding='utf-8').read()
    s=rep(s,'''function parseCharacter(name, bg, avatar, alloc){
bg = cleanBgText(bg);''','''function parseCharacter(name, bg, avatar, alloc){
var bgRaw = stripTags(bg);
bg = cleanBgText(bg);
var bgCut = !!bgRaw && bg.replace(/[，。；;\\s]/g, "") !== bgRaw.replace(/[，。；;\\s]/g, "");''',name='pc')
    s=rep(s,'return { name:name, bg:bg, avatar:avatar, traits:traits, weakness:weakness, stats:stats, cheat:cheat,',
            'return { name:name, bg:bg, avatar:avatar, traits:traits, weakness:weakness, stats:stats, cheat:cheat, bgCut:bgCut,',name='ret')
    s=rep(s,'charBg:ch.bg, traits:ch.traits, weakness:ch.weakness, bgCheat:ch.cheat,','charBg:ch.bg, traits:ch.traits, weakness:ch.weakness, bgCheat:ch.cheat, bgCut:!!ch.bgCut,',name='st')
    s=rep(s,'if (ch.cheat) pushStory("n", "主神的聲音冷冷落下：「誇口我收下了。在這裡，沒有人無敵——你得靠自己的腳走完。」");',
      'if (ch.cheat) pushStory("n", "主神的聲音冷冷落下：「誇口我收下了。在這裡，沒有人無敵——你得靠自己的腳走完。」");\nif (ch.bgCut) pushStory("n", "命運之書翻動時，你寫下的幾句話被墨跡吞掉了。書只記旅人自己的來歷，不聽任何人的差遣。");',name='story')
    s=rep(s,'''desc:"「" + S.charBg + "」" + traitText + " 弱點〈" + S.weakness.name + "〉 " + statText +''','''desc:"「" + S.charBg + "」" + (S.bgCut ? "（書頁劃掉了幾句不屬於來歷的話）" : "") + traitText + " 弱點〈" + S.weakness.name + "〉 " + statText +''',name='card')
    open(fn,'w',encoding='utf-8').write(s); print(fn,hashlib.sha256(s.encode()).hexdigest()[:8])
