import sys, os
# 擴充（四十一）：試玩回饋——不自動跳頁、不先顯示再替換、幕間銜接、每個行動都有說書、沒接模型時固定路線
MARK = "擴充（四十一）"
HERE = os.path.dirname(os.path.abspath(__file__))
MOD = open(os.path.join(HERE, "fix41.js"), encoding="utf-8").read()

def rep(s, old, new, count=1, name=""):
    n = s.count(old)
    assert n == count, "anchor %s found %d times (want %d)" % (name or old[:50], n, count)
    return s.replace(old, new)

def client(s):
    # 一、不再自動前進：下一幕一律由旅人自己按
    s = rep(s, "    try { if (autoEligible()) armAuto(); } catch (e){}\n",
            "    /* 擴充（四十一）：不再自動前進，下一幕由旅人自己按 */\n", name="auto")
    # 二、幕間銜接：離開上一幕、趕路之後，先交代為什麼會遇上這件事，再寫事件本身
    s = rep(s, "  parts.push(fillText(ev.descText || ev.skel.desc, ev));",
            "  try { var lure41 = (typeof Bridge === \"object\") ? Bridge.lure(ev) : \"\"; if (lure41) parts.push(lure41); } catch (e){}\n"
            "  parts.push(fillText(ev.descText || ev.skel.desc, ev));", name="lure")
    s = rep(s, 'pushStory("n", (cons ? cons : "") + "路在這裡收束了。"',
            'pushStory("n", (cons ? cons : "") + (typeof Bridge === "object" ? Bridge.toGuardian(R) : "") + "路在這裡收束了。"', name="guardian")
    # 三、每個行動都有說書：結果寫進故事之前，補上「你做了什麼」與當下的反應
    s = rep(s, '    var resEntry = pushStory("res", resText, { deltas:deltas });',
            '    if (typeof Narration === "object") resText = Narration.ensure(resText, cfg, outcome);\n'
            '    var resEntry = pushStory("res", resText, { deltas:deltas });', name="narration")
    i = s.rfind("\n</script>")
    assert i > 0
    return s[:i] + "\n" + MOD + s[i:]

def core(s):
    s = rep(s, '    "4. 60 到 150 字，一段，不要引號開頭的對白以外的列表或標題。",',
            '    "4. 80 到 170 字，一段，不要引號開頭的對白以外的列表或標題。",', name="narr-len")
    s = rep(s, '    "6. <ruling>.template 是規則層的原文，可以改寫成更貼合旅人原話的版本，但事實要一致。",',
            '    "6. <ruling>.template 是規則層的原文，可以改寫成更貼合旅人原話的版本，但事實要一致。",\n'
            '    "7. 第一句先寫旅人做了什麼（第二人稱，照 <player_input> 的意思；說出口的話用「」引出，不要逐字照抄成指令），接著寫對方或環境的反應，最後才是結果。不要跳過旅人的動作直接寫結果。",', name="narr-beat")
    s = rep(s, '    "1. opening 80 到 220 字，一段；只能提到 world_state 裡存在的人、物、地點；不寫數字與規則用語。",',
            '    "1. opening 100 到 240 字，一段；只能提到 world_state 裡存在的人、物、地點；不寫數字與規則用語。",\n'
            '    "1a. opening 要先交代旅人怎麼從上一幕走到這裡、為什麼會遇上這件事（<scene>.previous 是上一幕旅人做的事與結果；<scene>.opening 裡規則層寫的銜接句要保留它的因果）。不要只寫霧氣散開、腳步聲遠去這類空泛的過場就直接跳到新事件。",', name="scene-bridge")
    s = rep(s, '  const scene = { name:clean(ev.name, 30), opening:clean(ev.opening, 600), ',
            '  const pv = ev.previous && typeof ev.previous === "object" ? { event:clean(ev.previous.event, 30), action:clean(ev.previous.action, 40), result:clean(ev.previous.result, 160) } : null;\n'
            '  const scene = { previous:pv, name:clean(ev.name, 30), opening:clean(ev.opening, 600), ', name="scene-prev")
    return s

def main():
    idx, web, srv = sys.argv[1], sys.argv[2], sys.argv[3]
    for path, is_web in ((idx, False), (web, True)):
        s = open(path, encoding="utf-8").read()
        assert MARK not in s, "already applied: " + path
        s = client(s)
        if is_web: s = core(s)
        open(path, "w", encoding="utf-8").write(s)
    s = open(srv, encoding="utf-8").read()
    assert "1a. opening" not in s
    s = core(s)
    open(srv, "w", encoding="utf-8").write(s)
    print("ok")

if __name__ == "__main__":
    main()
