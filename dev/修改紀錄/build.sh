#!/bin/bash
set -e
cd /tmp/patch
python3 apply.py /tmp/up/stripped.html s1.html >/dev/null
python3 apply2.py s1.html s2.html
python3 apply3.py s2.html s3.html
python3 apply4.py s3.html stripped_patched.html
python3 apply.py /tmp/up/game.html f1.html >/dev/null
python3 apply2.py f1.html f2.html
python3 apply3.py f2.html f3.html
python3 apply4.py f3.html /mnt/project-files/huixiang/index.html
node -e 'const fs=require("fs");for(const f of ["/tmp/patch/stripped_patched.html","/mnt/project-files/huixiang/index.html"]){const h=fs.readFileSync(f,"utf8");const re=/<script>([\s\S]*?)<\/script>/g;let m,i=0,bad=0;while((m=re.exec(h))){i++;try{new Function(m[1]);}catch(e){bad++;console.log("script",i,e.message);}}console.log(f,"scripts",i,"bad",bad);}'
python3 /tmp/web/build_web.py /mnt/project-files/huixiang/index.html /mnt/project-files/huixiang/web/index.html
python3 /tmp/web/build_web.py /tmp/patch/stripped_patched.html /tmp/web/stripped_web.html
node -e 'const fs=require("fs");for(const f of ["/mnt/project-files/huixiang/web/index.html"]){const h=fs.readFileSync(f,"utf8");const re=/<script>([\s\S]*?)<\/script>/g;let m,i=0,bad=0;while((m=re.exec(h))){i++;try{new Function(m[1]);}catch(e){bad++;console.log("script",i,e.message);}}console.log(f,"scripts",i,"bad",bad);}'
ls -l /mnt/project-files/huixiang/index.html /mnt/project-files/huixiang/web/index.html
