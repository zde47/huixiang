import sys
src, dst = sys.argv[1], sys.argv[2]
h = open(src, encoding='utf-8').read()
tw = open('/tmp/web/teller_web.js', encoding='utf-8').read()
def rep(old, new, count=1):
    global h
    n = h.count(old)
    assert n == count, (old[:40], n)
    h = h.replace(old, new)
rep('/* NPC 的故事記憶', tw + '\n/* NPC 的故事記憶')
rep('<title>回響大陸</title>', '<title>回響大陸</title>\n    <meta name="claude:search" content="回響大陸是一款暗黑木刻塔羅風格的文字冒險，像桌上角色扮演的跑團。你捏一名旅人，在霧中的大陸擲骰、選擇或自由寫下行動，集齊碎片、接酒館委託，由說書人把結果說成故事。畫面是黑底木刻版畫與塔羅牌框。" />')
open(dst, 'w', encoding='utf-8').write(h)
print('ok', len(h.encode()))
