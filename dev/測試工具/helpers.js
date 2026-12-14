// injected helpers for playing
window.__txt = function(el){ return el ? el.textContent.replace(/\s+/g,' ').trim() : ''; };
window.__view = function(){ var v=['view-home','view-start','view-summon','view-game','view-end','view-recap']; return v.filter(function(id){var e=document.getElementById(id); return e && !e.hidden;}); };
window.__choices = function(){ return Array.from(document.querySelectorAll('#choices button')).map(function(b,i){return i+': '+__txt(b)+(b.disabled?' [disabled]':'');}); };
window.__dialog = function(n){ var d=document.getElementById('dialogue'); var items = d ? Array.from(d.children).map(__txt) : []; return items.slice(-(n||8)); };
window.__status = function(){ return __txt(document.getElementById('statusbar')); };
window.__clickChoice = function(i){ var b=document.querySelectorAll('#choices button')[i]; if(!b) return 'no choice '+i; b.click(); return 'clicked '+__txt(b); };
window.__say = function(t){ var i=document.getElementById('free-input'); i.value=t; document.getElementById('free-send').click(); return 'said'; };
window.__click = function(sel){ var e=document.querySelector(sel); if(!e) return 'none '+sel; e.click(); return 'clicked '+sel; };
window.__snap = function(){ return { view:__view(), status:__status(), dialog:__dialog(10), choices:__choices(), phase:S&&S.phase, turns:S&&S.turnsUsed, shards:S&&S.shards, hp:S&&S.hp, busy:S&&S.busy }; };
'helpers ok';
