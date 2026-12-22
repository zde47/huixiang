import { CUSTOM_EFFECTS, CUSTOM_WORLD_BINDINGS } from './customAuthority.js';
import { rulingObject, rulingArray, rulingEnum, rulingString, rulingParse, rulingShape } from '../teller/rulingProtocol.js';

// Wishes refer to the subject of the effect. The in-scene target of self movement is a landing point.
const AUTH_WISH_TARGETS = {
  check:["self"], strike:["enemy"], ward:["self"], brace:["frame"], lift:["object","cargo","frame"],
  blink:["self"], shrink:["self"], veil:["self"], influence:["npc"], read:["npc"],
  animal:["animal","cat","dog"], restore:["self"], focus:["lock"], world:Object.keys(CUSTOM_WORLD_BINDINGS)
};
const AUTH_UNSUPPORTED = {
  memory:{ label:"記錄或回述聲音、記憶", reason:"目前規則不能讓物件儲存或回述聲音、記憶。查問知情者是不同能力。", alternative:"試探知情人物已知的情報" },
  enlarge:{ label:"變大", reason:"目前規則沒有放大體型的結算能力。", alternative:"縮小自己，攀到狹窄開口後通過" },
  phase:{ label:"穿過實牆或不可見障礙", reason:"現有閃現只能到可見且可抵達的落腳處。", alternative:"短距閃現到看得見的落腳處" },
  revive:{ label:"復活或使其他對象回復", reason:"現有回復只作用於自己，無法復活或治療其他對象。", alternative:"回復自身現有傷勢" },
  invisibility:{ label:"完全隱身", reason:"目前規則不支援透明或保證不被看見。", alternative:"用有限的掩行加值避開觀察" },
  petrify:{ label:"真正石化", reason:"目前規則沒有將生物變成石頭的狀態。", alternative:"以定身為代價降低當次遭遇的生命損失" },
  domination:{ label:"無條件支配", reason:"可以檢定交涉或安撫，但無法讓其他角色無條件服從。", alternative:"試著說服願意交涉的人" },
  prediction:{ label:"預知將來", reason:"目前規則只驗證已發生或知情者已知道的線索，沒有預知結算。", alternative:"試探知情人物掌握的情報" },
  other:{ label:"缺乏相符的能力或對象", reason:"目前可執行的效果無法保留這個願望所需的能力與作用對象。", alternative:"" }
};
const AUTH_INTENT_SCHEMA = rulingObject({
  kind:rulingEnum("intent","unclear"),
  wants:rulingArray(rulingObject({ effect:rulingEnum(...Object.keys(AUTH_WISH_TARGETS),...Object.keys(AUTH_UNSUPPORTED)),
    target:rulingEnum("self","enemy","npc","cat","dog","animal","cargo","frame","lock","object","other",...Object.keys(CUSTOM_WORLD_BINDINGS)),quote:rulingString }))
});

// These are vocabulary for rule families and their subjects, not full player sentences.
const AUTH_WORLD_CUES = [
  ["self_elevation",/(?:讓我|讓自己|使自己|讓自身|(?:我|自己|自身|身體)(?:能|可以|短暫|先)?).{0,14}(?:離地|浮起|漂浮|懸浮|懸停|升空|滯空|飛行)|(?:踏空|騰空|(?:在)?空中(?:飄浮|漂浮|懸浮|懸停)|原地(?:漂浮|飄浮)|短暫飛行|漂浮術)/],
  ["obstacle_breach",/(?:打破|擊碎|破開|破壞|撞破|撞開|撞碎|震裂|鑿開|爆破|炸開|砸穿|打穿|擊穿).{0,12}(?:牆|障礙|柵|門板|木門|薄壁|磚面|石板)|(?:破牆|碎牆|裂牆)/]
];
const AUTH_GRAVITY_CORE=/(?:操縱|操控|調整|改變|扭曲|控制).{0,3}重力/;

const WISH_RULES = [
  ["memory","object",/(?:記錄|記住|錄下|儲存|保存|重播|回播|回放|回述|重述|轉述|覆述|複述|唸給).{0,22}(?:話|聲音|語音|音訊|記憶|原話)|(?:讀取|探查|聽見).{0,16}(?:器物|雕像|石頭|岩石|水晶|物品).{0,12}(?:記憶|說過|聽過|話)/],
  ["phase","self",/(?:穿牆|穿透|穿過|越過).{0,6}(?:實牆|實心|石牆|牆壁)|穿牆/],
  ["revive","other",/(?:復活|起死回生|救回死者)|(?:治療|治癒|使.{1,6}恢復).{0,10}(?:別人|隊友|夥伴|煤球|野狗)/],
  ["invisibility","self",/(?:隱形|隱身|完全.{0,5}(?:看不見|看不到)|讓.{0,7}(?:看不到|看不見)我)/],
  ["petrify","self",/(?:石化|變成石頭|化為石頭)/],
  ["domination","other",/(?:絕對|強制|永遠|無條件|永久|必須).{0,10}(?:服從|聽命|操控|控制)|(?:支配|操控).{0,8}(?:意志|思想)/],
  ["prediction","other",/(?:預知|預見|看見).{0,8}(?:未來|將來|明天|尚未發生)/],
  ["enlarge","self",/(?:變大|放大|增大|巨大化|變巨人)/],
  ["shrink","self",/(?:縮小|變小|縮形|縮身|縮.{0,4}體型)/],
  ["blink","self",/(?:瞬移|瞬間移動|閃現|短距.{0,4}傳送)/],
  ["lift","object",/(?:浮托|懸起|浮起|懸浮|失重|讓.{0,12}浮起)/],
  ["brace","frame",/(?:支撐|撐住|頂住).{0,8}(?:架|棚|梁)/],
  ["ward","self",/(?:抵銷|減少|吸收|擋住).{0,12}(?:傷害|損傷|攻擊)|護盾|護體|以身抵擋/],
  ["strike","enemy",/(?:攻擊.{0,5}(?:敵人|對手|野狗)|逼退|擊退|威嚇|雷光打|施放雷擊)/],
  ["veil","self",/(?:掩行|潛行|藏.{0,5}氣息|氣息藏|(?:避開|躲開|繞過).{0,8}(?:觀察|巡視|巡查|巡邏|監視|視線|耳目)|減少.{0,7}(?:被發現|察覺))/],
  ["read","npc",/(?:讀心|想法|探知.{0,10}(?:線索|情報)|探查.{0,8}證詞|試探.{0,20}線索)/],
  ["influence","npc",/(?:說服|影響態度|討價|交涉|讓別人聽我的話|魅惑)/],
  ["animal","animal",/(?:馴獸|控制.{0,3}(?:動物|野獸)|獸語|(?:與|跟).{0,8}(?:動物|野獸|馬匹|鳥兒|貓|狗).{0,6}(?:交流|溝通|對話)|安撫.{0,8}(?:動物|野獸|煤球|野狗|貓|犬|馬|鳥|狐狸)|理解.{0,8}(?:動物|野獸|馬匹|鳥兒|貓|犬).{0,5}(?:意圖|感受))/],
  ["restore","self",/(?:傷口.{0,8}(?:復原|癒合)|回復.{0,5}(?:自身|自己|生命)|自癒|再生|癒合.{0,6}(?:傷口|擦傷))/],
  ["focus","lock",/(?:手指|雙手|穩定|精準).{0,18}(?:開鎖|鎖芯)|撬鎖|精細.{0,6}開鎖/]
];

function targetFor(effect,target,wish){
  if(effect==="read" && /(?:物件|石頭|晶石|雕像|器具|石像|物品)/.test(wish)) return "object";

  if(["blink","shrink"].includes(effect) && /(?:讓|把|帶著|帶領|連同|使).{0,10}(?:敵人|隊友|同伴|夥伴|朋友|煤球|野狗|其他人|貨箱|自己以外).{0,12}(?:瞬移|移動|傳送|閃現|縮小|變小)/.test(wish)) return "other";
  if(effect==="lift"){
    if(/(?:讓|把|使|帶著).{0,10}(?:隊友|同伴|敵人|別人|他人).{0,14}(?:漂浮|懸浮|浮起|升空|離地|飛行)/.test(wish)) return "other";
    if(/(?:棚架|木架|框架|架體|架腳|承重梁)/.test(wish) && !/(?:貨箱|貨物)/.test(wish)) return "frame";
    if(/(?:貨箱|貨物)/.test(wish) && !/(?:棚架|木架|框架|架體|架腳|承重梁)/.test(wish)) return "cargo";
  }
  if(effect==="animal"){

    if(/(?:煤球|貓)/.test(wish) && !/(?:狗|犬)/.test(wish)) return "cat";
    if(/(?:狗|犬)/.test(wish) && !/(?:煤球|貓)/.test(wish)) return "dog";
  }
  return target;
}

function localAuthorityIntent(wish){
  const wants=[];
  const negate=at=>/(?:不要|不用|不必|無須|不會|不需|毋須|不想|不能|不)\s*$/.test(wish.slice(0,at));
  for(const [target,pattern] of AUTH_WORLD_CUES){
    const match=wish.match(pattern);
    if(match && !negate(match.index) &&
        (target!=="self_elevation" || !/(?:讓|把|使|帶著).{0,10}(?:隊友|同伴|敵人|別人|他人|貨物).{0,14}(?:漂浮|升空|離地|飛行)/.test(wish)))
      wants.push({effect:"world",target,quote:match[0]});
  }
  for (const [effect,target,pattern] of WISH_RULES){
    const match=wish.match(pattern);
    if (!match || negate(match.index)) continue;
    if (effect==="lift" && wants.some(w=>w.effect==="world" && w.target==="self_elevation") &&
        !/(?:貨物|貨箱|物件|重物|木架|棚架)/.test(wish)) continue;
    if (effect==="strike" && wants.some(w=>w.effect==="world" && w.target==="obstacle_breach") &&
        !/(?:敵人|對手|敵手|野狗)/.test(wish)) continue;
    wants.push({effect:effect==="read" && targetFor(effect,target,wish)==="object" ? "memory" : effect,
      target:targetFor(effect,target,wish),quote:match[0]});
  }
  const gravity=wish.match(AUTH_GRAVITY_CORE);
  if(gravity && !negate(gravity.index) && !wants.some(w=>w.effect==="lift" || w.effect==="world")){
    if(/(?:物件|重物|貨箱|貨物|木架|棚架)/.test(wish)) wants.push({effect:"lift",target:targetFor("lift","object",wish),quote:gravity[0]});
    else if(/(?:自己|自身|身體|離地|懸空|空中)/.test(wish)) wants.push({effect:"world",target:"self_elevation",quote:gravity[0]});
    else wants.push({effect:"world",target:"self_elevation",quote:gravity[0]},{effect:"lift",target:"object",quote:gravity[0]});
  }
  // A way to evade an observer is a self action; mentioning a pursuing animal does not make it an animal-affecting wish.
  if (wants.some(w=>w.effect==="veil")) return wants.filter(w=>w.effect!=="animal").slice(0,4);
  return wants.slice(0,4);
}

function screenedAuthorityIntent(wish,raw){
  const seen=localAuthorityIntent(wish);
  if (seen.length) return {source:wish,wants:seen};
  const parsed=rulingParse(raw);
  if (!rulingShape(parsed,AUTH_INTENT_SCHEMA) || parsed.kind!=="intent" || !parsed.wants.length || parsed.wants.length>3 ||
      parsed.wants.some(w=>!w.quote.trim() || !wish.includes(w.quote) || w.quote.length>160)) return null;
  return {source:wish,wants:parsed.wants};
}

function sameAuthorityWants(left,right){
  return JSON.stringify(left)===JSON.stringify(right);
}

function authorityWishSupported(want){
  const targets=AUTH_WISH_TARGETS[want.effect];
  return !!targets && targets.includes(want.target);
}

function authorityWishIsChoice(intent){
  return /(?:或者|或|擇一|任一|其中一種)/.test(intent.source) ||
    intent.wants.length===2 && intent.wants[0].effect==="world" &&
    intent.wants[0].target==="self_elevation" && intent.wants[1].effect==="lift" &&
    intent.wants[0].quote===intent.wants[1].quote && AUTH_GRAVITY_CORE.test(intent.wants[0].quote);
}

function authorityWishStatus(intent){
  const supported=intent.wants.filter(authorityWishSupported), remaining=intent.wants.filter(w=>!authorityWishSupported(w));
  const choice=authorityWishIsChoice(intent);
  if (!supported.length || remaining.length && !choice){
    const item=remaining[0], limit=AUTH_UNSUPPORTED[item?.effect] || AUTH_UNSUPPORTED.other;
    return { supported,remaining,blocked:true,note:limit.reason,alternative:limit.alternative ||
      (supported.length ? "只保留「"+CUSTOM_EFFECTS[supported[0].effect].label+"」的部分" : "") };
  }
  return {supported,remaining,blocked:false};
}

function effectFitsWish(effect,want){
  if (effect.type!==want.effect) return false;
  if (effect.type==="world") return effect.scope===want.target;
  if (effect.type==="lift") {
    if (want.target==="frame" || want.target==="cargo") return effect.scope===want.target;
    return ["standard","frame","cargo"].includes(effect.scope);
  }
  if (effect.type==="animal") {
    if (want.target==="cat") return effect.scope==="feline";
    if (want.target==="dog") return effect.scope==="canine";
    return ["standard","feline","canine"].includes(effect.scope);
  }
  return true;
}

function authorityDesignIssue(design,intent){
  const {supported}=authorityWishStatus(intent);
  const primary=design.stages[0]?.effects[0];
  const core=supported.find(w=>primary && effectFitsWish(primary,w));
  for (const [i,stage] of design.stages.entries()){
    const unrelated=stage.effects.filter(e=>!supported.some(w=>effectFitsWish(e,w)));
    if (!core || !stage.effects.some(e=>effectFitsWish(e,core)) || unrelated.length)
      return { field:`stages[${i}].effects`,actual:unrelated.length?unrelated.map(e=>e.type):stage.effects.map(e=>e.type),
        allowed:supported.map(w=>w.effect+"/"+w.target),suggestion:"保留玩家原有核心與對象，各階只加入原願望內的用法。" };
    if (i===design.stages.length-1 && !authorityWishIsChoice(intent) &&
        !supported.every(w=>stage.effects.some(e=>effectFitsWish(e,w))))
      return { field:`stages[${i}].effects`,actual:stage.effects.map(e=>e.type),allowed:supported.map(w=>w.effect),
        suggestion:"原願望需要多項效果。若只能保留其中一項，須先由玩家改寫願望。" };
  }
  return null;
}

function verifiedAuthorityIntent(intent,expected){
  if (!intent || typeof intent.source!=="string" || typeof expected!=="string" || intent.source!==expected ||
      !Array.isArray(intent.wants) || !intent.wants.length || intent.wants.length>4) return false;
  const local=localAuthorityIntent(expected);
  return local.length ? sameAuthorityWants(local,intent.wants) :
    sameAuthorityWants(screenedAuthorityIntent(expected,{ kind:"intent",wants:intent.wants })?.wants,intent.wants);
}

export { AUTH_WISH_TARGETS, AUTH_UNSUPPORTED, AUTH_INTENT_SCHEMA, localAuthorityIntent, screenedAuthorityIntent, authorityWishStatus, authorityDesignIssue, verifiedAuthorityIntent };
