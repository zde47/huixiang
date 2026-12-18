#!/usr/bin/env python3
# v62 主神大廳桌面對稱修復（基於 v61）。冪等：已 v62 跳過。
import os
ROOT = os.path.expanduser("~/workspace/goals/three-person-final-project/huixiang-repo/huixiang-main")

FIX62 = r'''
  /* v62 主神大廳對稱：同一中軸、同一寬度基準、八按鈕等寬等高、文字同列對齊 */
  (function(){
    if (window.__fix62) return; window.__fix62 = 1;
    var st = document.createElement("style"); st.id = "fix62-style";
    st.textContent = [
      "html body #view-start .hall-home{width:100%!important;max-width:760px!important;margin-left:auto!important;margin-right:auto!important;text-align:center!important}",
      "html body #view-start .hall-rule{width:100%!important;max-width:760px!important;margin-left:auto!important;margin-right:auto!important}",
      "html body #view-start .trial-gate,html body #view-start .hall-resume{width:min(360px,100%)!important;margin-left:auto!important;margin-right:auto!important;box-sizing:border-box!important;text-align:center!important}",
      "html body #view-start .trial-gate .tg-name,html body #view-start .trial-gate .tg-sub,html body #view-start .trial-gate .tg-plain{width:100%!important;text-align:center!important}",
      "html body #view-start .hall-icons{display:grid!important;width:100%!important;max-width:760px!important;margin-left:auto!important;margin-right:auto!important;grid-template-columns:repeat(4,minmax(0,1fr))!important;grid-auto-rows:1fr!important;gap:12px!important;align-items:stretch!important;justify-content:center!important}",
      "html body #view-start .hall-icons>.hall-icon{grid-column:auto!important;width:100%!important;height:100%!important;min-height:156px!important;margin:0!important;padding:16px 8px 14px!important;display:grid!important;grid-template-rows:40px auto minmax(1.4em,auto) minmax(2.6em,auto)!important;align-items:start!important;justify-items:center!important;align-content:start!important;text-align:center!important;box-sizing:border-box!important}",
      "html body #view-start .hall-icon svg{width:40px!important;height:40px!important;margin:0 auto!important;justify-self:center!important}",
      "html body #view-start .hall-icon .hi-name,html body #view-start .hall-icon .hi-sub,html body #view-start .hall-icon .hi-plain{width:100%!important;margin-left:0!important;margin-right:0!important;text-align:center!important;justify-self:center!important}",
      "html body #view-start .hall-icon .hi-name{letter-spacing:.16em!important;text-indent:.16em!important;line-height:1.4!important;white-space:nowrap!important}",
      "html body #view-start .hall-icon .hi-sub{letter-spacing:.08em!important;text-indent:.08em!important;line-height:1.4!important;min-height:1.4em!important;white-space:nowrap!important}",
      "html body #view-start .hall-icon .hi-plain{letter-spacing:0!important;text-indent:0!important;line-height:1.5!important;min-height:2.6em!important;display:flex!important;align-items:flex-start!important;justify-content:center!important;text-wrap:balance!important}",
      "@media (max-width:640px){",
      "html body #view-start .hall-icons{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:8px!important}",
      "html body #view-start .hall-icons>.hall-icon{min-height:148px!important;padding:14px 6px 12px!important;grid-template-rows:36px auto minmax(1.4em,auto) minmax(2.6em,auto)!important}",
      "html body #view-start .hall-icon svg{width:36px!important;height:36px!important}",
      "html body #view-start .hall-icons>.hall-icon:last-child:nth-child(odd){grid-column:1/-1!important}",
      "}"
    ].join("\n");
    document.head.appendChild(st);
  })();
'''

for rel in ["index.html", "web/index.html"]:
    path = os.path.join(ROOT, rel)
    s = open(path, encoding="utf-8").read()
    if 'GAME_VERSION = "v62"' in s:
        print(rel, "already v62, skip"); continue
    assert 'GAME_VERSION = "v61"' in s, rel
    s = s.replace('GAME_VERSION = "v61"', 'GAME_VERSION = "v62"', 1)
    idx = s.rfind("</script>")
    assert idx > 0, rel
    s = s[:idx] + FIX62 + "\n" + s[idx:]
    open(path, "w", encoding="utf-8").write(s)
    print(rel, "ok", len(s))
print("done")
