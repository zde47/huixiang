import sys
# 「告訴他我會怎麼選」這類「告訴對方…」的話，是說出口的回答，不是向對方發問
old = '''        } else if (/(吃東西|吃點東西|吃乾糧|吃飯|填飽肚子|填肚子)/.test(t) && !IntentParser._negated(t, t.search(/吃|填/))){
          out.rest = true; out.unknown = false; out.question = false;
        }
      }
'''
new = old + '''      if (out && out.question && /^(告訴|跟(他|她|牠|它|你|妳|諾瓦)說|對(他|她|牠|它|你|妳|諾瓦)說|回答(他|她|你|妳)|答覆)/.test(t) && !/[？?嗎呢]\\s*$/.test(t)){
        out.question = false;
      }
'''
for p in sys.argv[1:]:
    s = open(p, encoding="utf-8").read()
    assert s.count(old) == 1, p
    s = s.replace(old, new)
    open(p, "w", encoding="utf-8").write(s)
    print("apply30_tell ok", p)
