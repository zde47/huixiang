#!/bin/bash
# llmcycle.sh id 'json' ["free phrase"] : answer pending (id 0 = none), then advance until next LLM request or END.
# If a phrase is given, it is typed at the first free-input moment instead of picking a card.
export JP=9335
cd /tmp/tools
if [ "$1" != 0 ]; then ./j "__llmAnswer($1, $2)" >/dev/null; sleep 2; ./j '__dialog(3).reverse().join("\n  | ").slice(0,700)'; echo; fi
PH="$3"
for i in $(seq 1 45); do
  p=$(./j '__llmPending()')
  if [ -n "$p" ]; then echo "$p" > /tmp/llm_pending.json; python3 -c "
import json;d=json.load(open('/tmp/llm_pending.json'));c=d['ctx'];s=c.get('scene') or {}
print('>> REQ',d['id'],'T'+str(c.get('turn')),c.get('phase'),s.get('name'),'|',d['text'])"; echo "$p"; exit; fi
  st=$(./j 'if(__view().indexOf("view-end")>=0) "END"; else if(S.busy||S._listening) "BUSY"; else if(!S._rerollPending&&!S.levelUpOpen&&!S.skillLearnOpen&&(S.phase==="event"||S.phase==="guardian")&&!S.awaiting) "FREE"; else "OTHER"')
  if [ "$st" = END ]; then echo END; ./j '__dialog(6).reverse().join("\n  | ").slice(0,1500)'; exit; fi
  if [ "$st" = BUSY ]; then sleep 1; continue; fi
  if [ "$st" = FREE ] && [ -n "$PH" ]; then ./j "__say($(python3 -c 'import json,sys;print(json.dumps(sys.argv[1]))' "$PH"))" >/dev/null; PH=""; sleep 1; continue; fi
  ./j '__step({stay:true})' >/dev/null; sleep 1
done
echo TIMEOUT; ./j '__view()+" "+S.phase+" busy="+S.busy+" aw="+S.awaiting'
