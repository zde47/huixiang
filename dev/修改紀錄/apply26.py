# apply26: 第 10 項 同世界不同時間（三十年前）與平行世界（鏡之彼岸）
import sys
ANCHOR = '\ndocument.addEventListener("DOMContentLoaded", init);\n</script>'
ADD = r'''
/* ============================================================
   擴充（二十六）：碎片之路的另外兩段路。
   「三十年前」＝同一片大陸、更早的時代；「鏡之彼岸」＝平行世界，人和地方都倒過來。
   走完一次碎片之路才會打開。存在 S.era（舊存檔沒有這欄就是平常的大陸）。
   ============================================================ */
var ERA_DEFS = {
  past:{ name:"三十年前的回響大陸", short:"三十年前", anomaly:"harvest",
    desc:"同一片大陸，三十年前。王城還沒沉，集市還沒燒，諾瓦也還沒成為殘影。你在這裡說過的話，三十年後的人會記得。",
    intro:"門的另一邊，霧比你記得的薄。遠處的王城還亮著燈——這是三十年前的回響大陸。",
    ending:"\n你回到門前時，回頭看了一眼。三十年後，這裡的霧會變厚，而你今天說過的話，會變成某個人口中的傳聞。",
    regions:{
      forest:{ name:"新芽森林", place:"還沒長高的古樹之間" },
      ruins:{ name:"未傾的神殿", place:"石柱還立著的神殿前庭" },
      market:{ name:"繁花集市", place:"還沒起過火的帳篷之間" },
      lake:{ name:"清湖", place:"水清得見底的湖畔" },
      mountain:{ name:"星辰山脈", place:"星星還沒碎落的山隘" },
      city:{ name:"未沉的王城", place:"燈火通明的王座廳" } },
    npcs:{
      nova:{ title:"灰袍見習生", note:"還沒成為殘影的諾瓦，什麼都想問，什麼都想試。",
        lines:{ low:["「你也是被叫來的？……我叫諾瓦，我才不會像那些人一樣走丟。」","「別擋路，我要趕在天黑前把地圖畫完。」"],
                mid:["「你走路的樣子，好像以前來過這裡。怎麼可能嘛。」","「我想記住每一條路。總有一天，我要帶別人走出去。」"],
                high:["「如果有一天我在霧裡迷路了……你會來找我嗎？開玩笑的。」","「謝謝你。我會把你說的話記下來，記很久很久。」"] } },
      rim:{ title:"學徒小販", note:"三十年前的莉姆，剛學會用天平，還不太會算帳。",
        lines:{ low:["「師父說不能讓客人賒帳……那、那你下次一定要來喔。」","「這個多少錢？等等，我看一下帳本。」"],
                mid:["「天平是師父留給我的。它說的話，我都信。」","「我算錯了？……謝謝你告訴我。」"],
                high:["「你是第一個沒有騙我的客人。這個送你，別告訴師父。」","「等我開了自己的攤子，你一定要來。我會記得你。」"] } },
      kain:{ title:"見習騎士", note:"劍還沒磨亮，話倒是很多。",
        lines:{ low:["「站住！……呃，請問你是壞人嗎？」","「我的劍還沒出過鞘。今天也不打算。」"],
                mid:["「師父說，劍要為值得的理由出鞘。我還在找那個理由。」","「霧裡有聲音。你先走，我、我殿後。」"],
                high:["「我想我找到那個理由了。是你。」","「以後如果有人問起，我會說，是你教會我站穩的。」"] } } } },
  mirror:{ name:"鏡之彼岸", short:"鏡之彼岸", anomaly:"fog",
    desc:"從鏡湖的另一面走進去的平行世界。地名倒過來，人的性子也倒過來：愛說謊的人說真話，沉默的人停不下嘴。",
    intro:"你踏進門，腳下的水面映出另一個天空。這裡的一切都像回響大陸，又都不是——這是鏡之彼岸。",
    ending:"\n你走出門時，水面晃了一下。鏡子另一邊的你，也在同一刻走到了門前。",
    regions:{
      forest:{ name:"倒影森林", place:"樹根朝天生長的林間" },
      ruins:{ name:"倒懸遺跡", place:"懸在半空的石柱之間" },
      market:{ name:"白燼集市", place:"白灰飄落的帳篷之間" },
      lake:{ name:"無影湖", place:"照不出人影的湖畔" },
      mountain:{ name:"倒星山脈", place:"星星往上墜的山隘" },
      city:{ name:"浮空王城", place:"浮在雲上的王座廳" } },
    npcs:{
      nova:{ title:"白袍旅者", note:"鏡子這邊的諾瓦樂觀得過頭，什麼都說，什麼都不怕。",
        lines:{ low:["「哈！新來的！別擔心，這裡沒人會迷路——大概。」","「你皺眉的樣子，跟那邊的我一模一樣。」"],
                mid:["「我把知道的全告訴你，反正說出來的話，霧都會替我記著。」","「往前走，路會自己變短的，我保證。」"],
                high:["「那邊的我太愛擔心了。替我跟他說，偶爾也笑一下。」","「門就在前面。這次你一定走得出去，我看得出來。」"] } },
      rim:{ title:"不說謊的貨攤主人", note:"這一邊的莉姆從不說謊，連客套話都不會講。",
        lines:{ low:["「這東西不值這個價，我老實說。你還要嗎？」","「我不賒帳，因為我記性很差，會忘記你欠我。」"],
                mid:["「天平偏左一點。我跟你說，是因為我不想騙人。」","「你剛剛說的那句話，是真的嗎？我聽得出來喔。」"],
                high:["「你是少數肯聽實話的客人。這個，照成本價給你。」","「那邊的我很會算帳吧？……替我跟她說，帳不一定要算得那麼清。」"] } },
      kain:{ title:"怯戰的騎士", note:"劍從不出鞘——因為他怕。話卻多得停不下來。",
        lines:{ low:["「別、別過來！我先說好，我不打架的！」","「霧好安靜……安靜得好可怕，你說是不是？」"],
                mid:["「我知道騎士不該怕。可是怕的人，才會記得要小心。」","「你走前面好不好？我會在後面替你看著。真的。」"],
                high:["「跟你一起走，我好像沒那麼怕了。」","「如果我有一天敢拔劍，一定是為了你這樣的人。」"] } } } }
};
var ERA_SUBS = {
  past:[["潮濕石板與遠處宴會音樂一起漫過腳踝","打過蠟的石板上，宴會音樂從遠處傳來"],["水淹到腳踝的王城裡","燈火通明的王城裡"],["沉沒王城","未沉的王城"],["半淹的","石板乾淨的"],["溺亡騎士","王城衛兵"],["泡水的","嶄新的"],
        ["王座廳的水面泛起漣漪","王座廳的燭火晃了一下"],["水聲與樂聲","樂聲"],["灰燼集市","繁花集市"],["灰燼巷子","花瓣巷子"],["灰燼與香料","花香與香料"],
        ["香料、炭火與灰燼","香料、炭火與花香"],["灰燼堆","花攤"],["灰燼味","花香"],["灰毛沙鼠","花斑沙鼠"],
        ["碎星山脈","星辰山脈"],["遺忘遺跡","未傾的神殿"],["倒塌的石柱與斷牆","還立著的石柱與完整的牆"],["低語森林","新芽森林"],["鏡湖","清湖"]],
  mirror:[["潮濕石板與遠處宴會音樂一起漫過腳踝","雲氣與遠處宴會音樂一起漫過腳踝"],["水淹到腳踝的王城裡","浮在雲上的王城裡"],["沉沒王城","浮空王城"],["半淹的","懸空的"],["灰燼集市","白燼集市"],["低語森林","倒影森林"],
          ["遺忘遺跡","倒懸遺跡"],["碎星山脈","倒星山脈"],["鏡湖","無影湖"]]
};
function eraSub(text, era){
  era = era || ERA_ACTIVE;
  if (!era || typeof text !== "string" || !ERA_SUBS[era]) return text;
  ERA_SUBS[era].forEach(function(p){ text = text.split(p[0]).join(p[1]); });
  return text;
}
function eraDeep(v, era){
  if (typeof v === "string") return eraSub(v, era);
  if (Array.isArray(v)) return v.map(function(x){ return eraDeep(x, era); });
  if (v && typeof v === "object"){ var o = {}; Object.keys(v).forEach(function(k){ o[k] = k === "id" || k === "attr" ? v[k] : eraDeep(v[k], era); }); return o; }
  return v;
}
var ERA_ORIG = { regions:{}, npcs:{}, clues:JSON.parse(JSON.stringify(REGION_CLUES)) };
REGIONS.forEach(function(r){ ERA_ORIG.regions[r.id] = JSON.parse(JSON.stringify(r)); });
Object.keys(NPCS).forEach(function(id){ ERA_ORIG.npcs[id] = { title:NPCS[id].title, note:NPCS[id].note, lines:NPCS[id].lines }; });
var ERA_ACTIVE = null, pendingEra = null;
function applyEra(era){
  var D = era ? ERA_DEFS[era] : null;
  REGIONS.forEach(function(r){
    var o = ERA_ORIG.regions[r.id], v = D && D.regions[r.id], src = D ? eraDeep(o, era) : JSON.parse(JSON.stringify(o));
    Object.keys(src).forEach(function(k){ r[k] = src[k]; });
    if (v){ r.name = v.name; r.place = v.place; }
  });
  Object.keys(ERA_ORIG.clues).forEach(function(k){ REGION_CLUES[k] = D ? eraSub(ERA_ORIG.clues[k], era) : ERA_ORIG.clues[k]; });
  Object.keys(NPCS).forEach(function(id){
    var o = ERA_ORIG.npcs[id], v = D && D.npcs[id];
    NPCS[id].title = v ? v.title : o.title; NPCS[id].note = v ? v.note : o.note; NPCS[id].lines = v ? v.lines : o.lines;
  });
  ERA_ACTIVE = D ? era : null;
}
function eraUnlocked(){
  var m = loadMeta();
  return m.travelers.some(function(t){ return t.clears && (t.clears.main || 0) > 0; });
}
(function(){
  var ps = pushStory;
  pushStory = function(kind, text){
    if (ERA_ACTIVE && typeof text === "string"){
      var a = Array.prototype.slice.call(arguments); a[1] = eraSub(text);
      if (a[1].indexOf("主神的聲音剛從耳邊退去") >= 0 && S && S.mode !== "tavern") a[1] = ERA_DEFS[ERA_ACTIVE].intro + "\n" + a[1];
      return ps.apply(this, a);
    }
    return ps.apply(this, arguments);
  };
  var nr = newRun;
  newRun = function(seedStr, charInput, opts){
    opts = opts || {};
    var era = (opts.mode === "tavern") ? null : (opts.era || pendingEra || null);
    pendingEra = null;
    if (era && !ERA_DEFS[era]) era = null;
    applyEra(era);
    var keepA = ANOMALIES;
    if (era){
      var forced = keepA.filter(function(a){ return a.id === ERA_DEFS[era].anomaly; });
      if (forced.length) ANOMALIES = forced;
    }
    try { return nr.apply(this, arguments); }
    finally {
      ANOMALIES = keepA;
      if (S) S.era = era;
    }
  };
  var lg = loadGame;
  loadGame = function(){
    var ok = lg.apply(this, arguments);
    applyEra(ok && S && S.era && ERA_DEFS[S.era] ? S.era : null);
    return ok;
  };
  var cf = clearFactor;
  clearFactor = function(key, cleared){
    if (key === "main" && S && S.era && ERA_DEFS[S.era]) key = "main-" + S.era;
    return cf.call(this, key, cleared);
  };
  var er = endRun;
  endRun = function(type){
    var era = S && S.era && ERA_DEFS[S.era] ? S.era : null;
    if (era){
      var c = loadCodex();
      c.eras = c.eras || {};
      if (/^(return|stay)/.test(type)) c.eras["era_" + era] = true;
      Object.keys(NPCS).forEach(function(id){ if (S.metNpc && S.metNpc[id]) c.eras[era + "_" + id] = true; });
      saveCodex(c);
    }
    var r = er.apply(this, arguments);
    if (era){
      try { var st = $("end-story"); if (st) st.textContent += ERA_DEFS[era].ending; } catch(e){}
    }
    return r;
  };
})();
function codexEraList(){
  var out = [];
  ["past", "mirror"].forEach(function(era){
    var D = ERA_DEFS[era];
    out.push({ id:"era_" + era, name:D.name, desc:D.desc, art:'<span class="codex-icon">' + (era === "past" ? "⧗" : "◐") + "</span>" });
    Object.keys(D.npcs).forEach(function(id){
      out.push({ id:era + "_" + id, name:ERA_ORIG.npcs[id] ? NPCS[id].name + " · " + D.npcs[id].title : id,
        desc:D.short + "的" + NPCS[id].name + "：" + D.npcs[id].note, art:'<span class="codex-icon">' + (era === "past" ? "⧗" : "◐") + "</span>" });
    });
  });
  return out;
}
(function(){
  var cn = codexNorm;
  codexNorm = function(c){ c = cn(c); if (!c.eras || typeof c.eras !== "object") c.eras = {}; return c; };
  var cp = codexProgress;
  codexProgress = function(c){
    c = codexNorm(c || loadCodex());
    var p = cp(c), list = codexEraList();
    p.total += list.length;
    p.got += list.filter(function(it){ return c.eras[it.id]; }).length;
    return p;
  };
  var ch = codexHtml;
  codexHtml = function(){
    var keep = ERA_ACTIVE;
    applyEra(null);
    try {
      var c = codexNorm(loadCodex()), h = ch.apply(this, arguments), list = codexEraList();
      var n = list.filter(function(it){ return c.eras[it.id]; }).length;
      h += '<div class="codex-cat">另一段時光<span class="prog">' + n + " / " + list.length + '</span></div><div class="codex-grid">' +
        list.map(function(it){ return codexCard(!!c.eras[it.id], it.art, it.name, it.desc); }).join("") + "</div>";
      return h;
    } finally { applyEra(keep); }
  };
  var sa = sysAction;
  sysAction = function(act, arg, btn){
    if (act === "main-trial") pendingEra = null;
    if (act === "era-trial"){
      if (!ERA_DEFS[arg] || !eraUnlocked()) return;
      closeHomeModal();
      pendingNewTraveler = false;
      openHallCreate(false);
      pendingEra = arg;
      return;
    }
    return sa.apply(this, arguments);
  };
  var oq = openQuests;
  openQuests = function(){
    var r = oq.apply(this, arguments);
    try {
      var btn = document.querySelector("[data-sys='main-trial']");
      var host = btn ? btn.closest(".sys-card") : null;
      if (host){
        var m = loadMeta(), t = activeTraveler(m), clears = (t && t.clears) || {}, open = eraUnlocked();
        var h = "";
        ["past", "mirror"].forEach(function(era){
          var D = ERA_DEFS[era], n = clears["main-" + era] || 0;
          h += "<div class='sys-card'><div class='sys-card-head'><b>" + esc(D.name) + "</b>" +
            (open ? (n ? "<span class='sys-tag'>已通過 " + n + " 次 · 再走只算三成</span>" : (t ? "<span class='sys-tag gold'>首次通過 · 恩賜全額</span>" : ""))
                  : "<span class='sys-tag'>霧還沒散開</span>") + "</div>" +
            "<p>" + esc(open ? D.desc : "先走完一次碎片之路，霧才會讓你看見這段路。") + "</p>" +
            (open ? "<button type='button' class='btn sys-btn' data-sys='era-trial' data-arg='" + era + "'>走進" + esc(D.short) + "</button>" : "") + "</div>";
        });
        host.insertAdjacentHTML("afterend", h);
        Array.prototype.forEach.call(document.querySelectorAll("[data-sys='era-trial']"), function(b){
          b.addEventListener("click", function(){ sysAction("era-trial", b.getAttribute("data-arg"), b); });
        });
      }
    } catch(e){}
    return r;
  };
  var hc = openHallCreate;
  openHallCreate = function(){
    var r = hc.apply(this, arguments);
    pendingEra = null;
    return r;
  };
})();
'''
for f in sys.argv[1:]:
    s = open(f, encoding="utf-8").read()
    if "擴充（二十六）" in s: print("skip", f); continue
    assert s.count(ANCHOR) == 1, f
    s = s.replace(ANCHOR, ADD + ANCHOR)
    open(f, "w", encoding="utf-8").write(s); print("ok", f)
