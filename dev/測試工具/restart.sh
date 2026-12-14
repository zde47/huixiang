#!/bin/bash
# restart.sh file port mode
pkill -f "jdriver.js [^ ]* $2( |$)" ; sleep 1; rm -f /tmp/ls.json
cd /tmp/tools && (GAME_URL=http://127.0.0.1:8787/ nohup node jdriver.js $1 $2 $3 > /tmp/jd_$2.log 2>&1 &)
for i in $(seq 1 30); do sleep 1; curl -s -X POST --data '1' http://127.0.0.1:$2/eval >/dev/null 2>&1 && break; done
curl -s -X POST --data-binary @helpers.js http://127.0.0.1:$2/eval; curl -s -X POST --data-binary @step.js http://127.0.0.1:$2/eval; echo
