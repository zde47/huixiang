/* 具名 hook 管線：feature 模組（story/ui/quests/assets）不再用
 * var prev = fn; fn = function(){...prev...} 覆寫公開函式，
 * 改向 HookPipeline 註冊具名 stage。公開函式只定義一次：
 * 一般目標由 src/core/installHooks.js 在全部模組載入後統一
 * 安裝 dispatcher；已有專屬管線的目標（presentEvent/endRun/
 * useItem/Teller.* 等）由其公開定義在正確位置呼叫
 * HookPipeline.around 插入 stage（守衛/結算層維持最外）。
 * order＝build MANIFEST 位置（越大越外層），與舊包裝鏈
 * 註冊順序等價；stage 名＝模組:目標#序，職責見各註冊點註解。 */
var HookPipeline = (function(){
  var registry = {};   /* target -> [{stage, order, factory}] */
  var cache = {};      /* target -> {core, count, fn} */
  function register(target, stage, order, factory){
    (registry[target] = registry[target] || []).push(
      { stage:stage, order:order, factory:factory });
  }
  function compose(target, core){
    var list = (registry[target] || []).slice()
      .sort(function(a, b){ return a.order - b.order; });
    var hit = cache[target];
    if (hit && hit.core === core && hit.count === list.length) return hit.fn;
    var fn = core;
    for (var i = 0; i < list.length; i++) fn = list[i].factory(fn);
    cache[target] = { core:core, count:list.length, fn:fn };
    return fn;
  }
  /* 在公開定義的指定位置執行 stage 管線（core 為原定義） */
  function around(target, core, thisArg, args){
    return compose(target, core).apply(thisArg, args);
  }
  /* 一般目標的公開 dispatcher：lazy compose，註冊順序不敏感 */
  function install(target, core){
    return function(){ return around(target, core, this, arguments); };
  }
  function stages(target){
    return (registry[target] || []).slice()
      .sort(function(a, b){ return a.order - b.order; })
      .map(function(s){ return s.stage + "@" + s.order; });
  }
  function targets(){ return Object.keys(registry).sort(); }
  return { register:register, compose:compose, around:around,
           install:install, stages:stages, targets:targets };
})();

/* feature 模組註冊入口：factory(next) 回傳 stage 函式，
 * next 即管線內層（原 capture 的 prev）。 */
function registerHookStage(target, stage, order, factory){
  HookPipeline.register(target, stage, order, factory);
}
