#!/bin/bash
# JP set; name bg seed
./j '__click("#btn-new-journey"); __click("#btn-trial-gate"); document.getElementById("char-name").value="'"$1"'"; var b=document.getElementById("char-bg"); b.value="'"$2"'"; b.dispatchEvent(new Event("input")); __click("#alloc-avg"); document.getElementById("seed-input").value="'"$3"'"; __click("#btn-summon")' >/dev/null
sleep 5
./j '__click("#btn-enter")' >/dev/null
