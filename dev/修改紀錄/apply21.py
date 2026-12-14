# 首次通關全額、重複通關三成（每位旅人、每個試煉分開算）
import sys
FN = r'''function clearFactor(key, cleared){
  if (S._clearInfo) return S._clearInfo;
  var m = loadMeta(), t = null;
  m.travelers.forEach(function(x){ if (x.id === S.travelerId) t = x; });
  var prevN = (t && t.clears) ? (t.clears[key] || 0) : 0;
  var info = { key:key, cleared:!!cleared, first:!!cleared && prevN === 0, n:prevN, mult:(cleared && prevN > 0) ? 0.3 : 1 };
  if (t && cleared){ t.clears = t.clears || {}; t.clears[key] = prevN + 1; saveMeta(m); }
  S._clearInfo = info;
  return info;
}
function clearNote(){
  var c = S && S._clearInfo;
  if (!c || !c.cleared) return "";
  return "<br />" + (c.first ? "這位旅人第一次通過這場試煉，恩賜全額。"
    : "這位旅人已通過這場試煉 " + c.n + " 次，這次恩賜只算三成。換一位旅人走，就能再拿全額。");
}
function awardGrace(points){'''
for p in sys.argv[1:]:
    s=open(p,encoding='utf-8').read()
    def rep(a,b,n=1):
        global s
        c=s.count(a); assert c==n,(p,a[:70],c); s=s.replace(a,b)
    rep('function awardGrace(points){', FN)
    rep('var gracePts = Math.max(0, Math.floor(score.total / 25));\nawardGrace(gracePts);',
        'var clr = clearFactor("main", /^(return|stay)/.test(type));\nvar gracePts = Math.max(0, Math.floor(score.total / 25 * clr.mult));\nawardGrace(gracePts);')
    rep('  var gracePts = completed ? (8 + score.wins * 3 + (score.grade === "S" ? 6 : score.grade === "A" ? 4 : 0)) : 4;\n  awardGrace(gracePts);',
        '  var clr = clearFactor("quest-" + q.id, completed);\n  var gracePts = completed ? Math.max(1, Math.round((8 + score.wins * 3 + (score.grade === "S" ? 6 : score.grade === "A" ? 4 : 0)) * clr.mult)) : 4;\n  awardGrace(gracePts);')
    rep("'），可在大廳「恩賜天平」換開局道具。' +", "'），可在大廳「恩賜天平」換開局道具。' + clearNote() +", 2)
    open(p,'w',encoding='utf-8').write(s); print('ok',p)
# 追加修正（12/14）：已通關過的試煉，失敗也只算三成，避免故意失敗換更多恩賜
