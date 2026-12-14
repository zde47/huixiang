#!/bin/bash
# play.sh : step to END, typing a free action every 3rd event. JP must be set.
cd /tmp/tools
acts=("$@")
ai=0
for i in $(seq 1 200); do
  r=$(./j 'if(__view().indexOf("view-end")>=0) "END"; else if(S.phase==="event"&&!S.awaiting&&!S.busy&&!S._listening&&!S._rerollPending&&!S.levelUpOpen&&!S.skillLearnOpen&&S.turnsUsed%3===1&&S._freeDone!==S.turnsUsed){S._freeDone=S.turnsUsed;"FREE"} else __step({stay:true, pick:(S.current&&S.current.skel&&S.current.skel.id==="campfire")?1:0})')
  if [ "$r" = END ]; then echo "END at step $i"; break; fi
  if [ "$r" = FREE ] && [ $ai -lt ${#acts[@]} ]; then echo ">> ${acts[$ai]}"; ./j "__say('${acts[$ai]}')" >/dev/null; sleep 3.5; ./j '__dialog(3).join(" / ").slice(0,400)'; ai=$((ai+1)); fi
  sleep 2.2
done
./j 'document.getElementById("view-end").textContent.replace(/\s+/g," ").slice(0,700)'
curl -s localhost:$JP/logs | head -c 1500
