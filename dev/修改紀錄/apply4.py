import sys
src, dst = sys.argv[1], sys.argv[2]
s = open(src, encoding='utf-8').read()
block = open('/tmp/patch/story4.js', encoding='utf-8').read()
anchor = 'document.addEventListener("DOMContentLoaded", init);\n</script>'
assert s.count(anchor) == 1, s.count(anchor)
s = s.replace(anchor, block + "\n" + anchor)
def rep(old, new):
    global s
    assert s.count(old) == 1, (s.count(old), old[:60])
    s = s.replace(old, new)
rep("attr:oc.attr, dc:oc.dc, noTurn:true, extraIntents:extraG,", "attr:oc.attr, dc:oc.dc, noTurn:true, extraIntents:(isSuggestionText(text) ? [] : extraG),")
rep("noCheck:daily, extraIntents:extra,", "noCheck:daily, extraIntents:(isSuggestionText(text) ? [] : extra),")
rep('kain:"凱恩把劍收回鞘裡，朝另一個方向走去', 'kain:"凱恩的手始終按在劍柄上，朝另一個方向走去')
rep('gatePre + "第三枚碎片在你掌心發熱，路在霧裡', 'gatePre + "第三枚碎片的光從指縫裡透出來，路在霧裡')
open(dst, 'w', encoding='utf-8').write(s)
