window.__rec = window.__rec || { events:[], texts:[] };
window.__step = function(opts){
  opts = opts || {};
  if (__view().indexOf("view-end")>=0) return "END";
  var all = Array.from(document.querySelectorAll("#choices button")).filter(function(x){return !x.disabled});
  var txt = all.map(function(x){return x.textContent});
  if (S && S.current && S.current.skel){ var key=S.regionIdx+":"+S.turnsUsed+":"+S.current.skel.id; if (__rec.events.indexOf(key)<0) __rec.events.push(key); }
  function click(i){ all[i].click(); var inp=document.getElementById("free-input"); if (inp.value.trim()) document.getElementById("free-send").click(); return "click:"+txt[i].slice(0,30); }
  var k;
  if ((k = txt.findIndex(function(t){return /接受這個結果/.test(t)}))>=0) return click(k);
  if (S.phase==="gate"){ if(opts.stopAtGate) return "GATE"; k = txt.findIndex(function(t){return opts.stay ? /留在/.test(t) : /踏入歸還之門/.test(t)}); if (k<0) k=0; return click(k); }
  if ((k = txt.findIndex(function(t){return /再次挑戰|最後一次挑戰|繼續|前往|走向|^繼續前進/.test(t)}))>=0 && !/營火休整|買補給|殘響/.test(txt[k])) return click(k);
  if (S.phase==="gate"){ if(opts.stopAtGate) return "GATE"; k = txt.findIndex(function(t){return opts.stay ? /留在/.test(t) : /踏入歸還之門/.test(t)}); if (k<0) k=0; return click(k); }
  if (txt.some(function(t){return /命運牌|新 特 質|屬 性/.test(t)})) return click(opts.lv||0);
  if (txt.some(function(t){return /技 能 庫/.test(t)})) return click(0);
  if (opts.say && S.phase==="event"){ var line = opts.say(S); if (line){ __say(line); return "say:"+line; } }
  var cards = all.map(function(b,i){return i}).filter(function(i){return !/剩 ?\d+ ?次|冷卻|換個說法/.test(txt[i])});
  if (!cards.length) return "stuck:"+txt.join("|");
  return click(cards[Math.min(opts.pick||0, cards.length-1)]);
};
"step ok";
