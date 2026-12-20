/* 故事：時代變體（era）套用與還原。 */


/* ============================================================
   擴充（二十六）：碎片之路的另外兩段路。
   「三十年前」＝同一片大陸、更早的時代；「鏡之彼岸」＝平行世界，人和地方都倒過來。
   走完一次碎片之路才會打開。存在 S.era（舊存檔沒有這欄就是平常的大陸）。
   ============================================================ */
var ERA_DEFS = {
  past:{ name:"十年前的霧", short:"十年前", anomaly:"harvest",
    desc:"同一片白霧，退回十年前。醫院的燈還沒壞，夜市正熱鬧，渡口的招牌木牌漆面還是新的。",
    intro:"踏進白霧的一瞬間，潮濕氣味比記憶裡淡了一些——這座地區停在十年前的某個夜晚。",
    ending:"\n你回頭看了一眼。十年後這裡的霧會更厚，而今天留下的每一句話，都會成為某段記憶裡的迴音。",
    regions:{
      forest:{ name:"剛鋪好的林間小路", place:"路燈還亮著的公園步道" },
      ruins:{ name:"深夜值班長廊", place:"日光燈還亮著的住院走廊" },
      market:{ name:"收攤前的老夜市", place:"燈泡還亮著的鐵棚攤位間" },
      lake:{ name:"末班前的雨夜月台", place:"廣播還在報站的小站月台" },
      mountain:{ name:"微暗的舊樓梯間", place:"感應燈還會亮一下的樓梯轉角" },
      city:{ name:"剛放學的空教室", place:"黑板還沒擦乾淨的教室窗邊" } },
    npcs:{
      jianglai:{ title:"剛擺出書桌的年輕人", note:"十年前的江萊，把代筆攤剛支在渡口邊，偶爾盯著遠處出神。",
        lines:{ low:["「紙還沒乾，先坐旁邊躲雨吧。」","「寫信三文，字醜別嫌。」"],
                mid:["「這場雨應該快停了吧。……大概吧。」","「你看起來不像本地人，剛迷路進來的？」"],
                high:["「謝謝你陪我們坐這一會兒。這杯茶不算錢。」","「有空經過渡口，再來喝杯熱茶。」"] } },
      xiaoman:{ title:"剛練字的小滿", note:"墨汁還常沾到指尖，寫信時一筆一劃格外認真。",
        lines:{ low:["「這句我寫得慢一點，你等我一下。」","「信寫完我幫你摺好。」"],
                mid:["「阿兄說，替人把沒說完的話寫下來，心裡會輕一點。」","「外頭雨大，別急著走。」"],
                high:["「這支筆今天特別順手。你一路順風。」","「要是哪天再來，我字一定寫得更好看。」"] } },
      lin:{ title:"剛收攤的舊物販", note:"十年前的林姐，手裡的舊物箱還只有一小半。",
        lines:{ low:["「剛開張，不賒帳喔。」","「這個價錢很公道了，別砍了。」"],
                mid:["「大家帶進來的東西各有各的用處，留著總沒錯。」","「這批雨傘剛收來的，很耐用。」"],
                high:["「你是第一個沒嫌我東西舊的客人。這個算你便宜。」","「以後在霧裡碰見，報名字就行。」"] } } } },
  mirror:{ name:"反面的記憶", short:"反面記憶", anomaly:"fog",
    desc:"從記憶背面翻進去的一段霧。地景左右對調，熟面孔的脾氣也恰好相反。",
    intro:"腳底傳來一陣失重感，抬頭時路牌上的字全都左右反了過來——這是反面的記憶。",
    ending:"\n走出這片反面霧時，路牌上的字慢慢轉正。你確定剛才看見的那個影子，也是你自己。",
    regions:{
      forest:{ name:"倒影林道", place:"樹影朝反方向拉長的林間步道" },
      ruins:{ name:"靜音醫院", place:"聽不見任何腳步聲的白色長廊" },
      market:{ name:"白晝空夜市", place:"大白天卻空無一人的熄燈夜市" },
      lake:{ name:"晴夜月台", place:"沒有半滴雨卻滿地水痕的月台" },
      mountain:{ name:"長明樓梯間", place:"燈泡亮得刺眼卻走不到盡頭的樓梯" },
      city:{ name:"清晨空教室", place:"天剛亮卻已堆滿舊課本的教室" } },
    npcs:{
      jianglai:{ title:"話多的代筆先生", note:"反面記憶裡的江萊格外健談，什麼都愛問兩句。",
        lines:{ low:["「嘿，新面孔！別站著淋雨，快進來！」","「這天氣怪歸怪，喝口茶就暖了。」"],
                mid:["「大家都說這霧嚇人，其實安下心來走，路沒那麼長。」","「信寫得越短，越容易送到。」"],
                high:["「另一邊的我大概總是一聲不吭吧？替我勸他多說幾句話。」","「往前走，天亮前你一定能回到原本的地方。」"] } },
      xiaoman:{ title:"直率的小滿", note:"這頭的小滿有話直說，從不替人客套。",
        lines:{ low:["「這句話太拐彎抹角了，我照實寫喔。」","「字不好看我也照收三文。」"],
                mid:["「阿兄老愛把事情憋著，你別學他。」","「想說的話不現在說，等醒了又後悔。」"],
                high:["「你還挺乾脆的。這封信我幫你多封一層蠟。」","「出去了就別老回頭看。」"] } },
      lin:{ title:"老實的雜貨攤主", note:"這頭的林姐從不抬價，連瑕疵都會主動講。",
        lines:{ low:["「這個拉鍊有點卡，先說清楚，你要不要？」","「別的地方賣得比我便宜，我只是順路。」"],
                mid:["「照成本算給你，省得你說我坑人。」","「這把傘骨歪了一根，能撐就行。」"],
                high:["「少見你這麼好說話的旅人。拿去用吧，錢免了。」","「另一頭的我太愛算計了吧？別跟她一般見識。」"] } } } }
};

var ERA_SUBS = {
  past:[["黃昏空教室","剛放學的空教室"],["童年林道","剛鋪好的林間小路"],["長廊醫院","深夜值班長廊"],["熄燈夜市","收攤前的老夜市"],["雨夜月台","末班前的雨夜月台"],["停電樓梯間","微暗的舊樓梯間"]],
  mirror:[["黃昏空教室","清晨空教室"],["童年林道","倒影林道"],["長廊醫院","靜音醫院"],["熄燈夜市","白晝空夜市"],["雨夜月台","晴夜月台"],["停電樓梯間","長明樓梯間"]]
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
