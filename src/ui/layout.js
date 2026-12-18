/* 介面：版面規格與主／支線一致性（樣式已整併至 styles/）。 */




/* 擴充（三十二）：截圖檢查後的畫面修正，見 dev/修改紀錄/apply33.py */
(function(){
    
  function setSb(){
    var sb = document.getElementById("statusbar");
    if (sb && sb.offsetHeight > 0) document.documentElement.style.setProperty("--sb-h", sb.offsetHeight + "px");
  }
  function put(){
    
    setSb();
    var sb = document.getElementById("statusbar");
    if (sb && window.ResizeObserver) try { new ResizeObserver(setSb).observe(sb); } catch (e){}
    window.addEventListener("resize", setSb);
    /* 大廳圖示的說明：只在「·」之間換行 */
    Array.prototype.forEach.call(document.querySelectorAll(".hall-icon .hi-plain"), function(el){
      if (el.querySelector(".nw") || el.textContent.indexOf(" · ") < 0) return;
      el.innerHTML = el.textContent.split(" · ").map(function(t){ return '<span class="nw">' + esc(t) + "</span>"; }).join(" · ");
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", put); else put();
})();


/* 擴充（三十三）：複檢後的畫面修正，見 dev/修改紀錄/apply34.py */
(function(){
    
  var mq = window.matchMedia ? window.matchMedia("(max-width:640px)") : { matches:false };
  function dockBubble(){
    var scene = document.getElementById("stage-scene"), dock = document.getElementById("bubble-dock");
    if (!scene || !dock) return;
    var b = scene.querySelector(".bubble");
    if (b && (mq.matches || String(b.textContent || "").length > 40)){ dock.innerHTML = ""; dock.appendChild(b); dock.hidden = false; }
  }
  function put(){
    
    var stage = document.getElementById("stage"), scene = document.getElementById("stage-scene");
    if (!stage || !scene) return;
    var dock = document.createElement("div");
    dock.id = "bubble-dock"; dock.hidden = true; dock.setAttribute("aria-live", "polite");
    stage.parentNode.insertBefore(dock, stage.nextSibling);
    if (window.MutationObserver) new MutationObserver(function(list){
      var redraw = list.some(function(m){ return m.target === scene && m.addedNodes.length; });
      if (redraw && !scene.querySelector(".bubble")){ dock.innerHTML = ""; dock.hidden = true; }
      dockBubble();
    }).observe(scene, { childList:true, subtree:true });
    /* 手機擲骰：骰子在場景裡，先捲回場景，免得骰子滾在畫面外 */
    var dl = document.getElementById("dice-layer");
    if (dl && window.MutationObserver) new MutationObserver(function(){
      if (!dl.hidden && mq.matches){
        var r = stage.getBoundingClientRect();
        if (r.top < 0 || r.bottom > window.innerHeight) stage.scrollIntoView({ block:"start" });
      }
    }).observe(dl, { attributes:true, attributeFilter:["hidden"] });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", put); else put();
})();

/* 手機浮字：一行一個、由上往下排，不再兩欄互相疊住 */
(function(){
  if (typeof spawnFloaters !== "function") return;
  
  registerHookStage("spawnFloaters", "ui/layout:spawnFloaters#1", 35.000, function(next){
    return function(){
    var layer = document.getElementById("fx-layer");
    var before = layer ? layer.querySelectorAll(".floater").length : 0;
    var r = next.apply(this, arguments);
    try {
      if (layer && window.matchMedia && window.matchMedia("(max-width:640px)").matches){
        var all = layer.querySelectorAll(".floater");
        for (var i = before, j = 0; i < all.length; i++, j++){
          all[i].classList.add("stack");
          all[i].style.top = (24 + j * 12) + "%";
        }
      }
    } catch (e){}
    return r;
  };
  });
})();

/* 手機建議卡：標題留在卡片上方，說明移到卡片下方，第一屏看得到選項 */
(function(){
  if (typeof renderSuggestionCards !== "function") return;
  
  registerHookStage("renderSuggestionCards", "ui/layout:renderSuggestionCards#2", 35.001, function(next){
    return function(){
    var area = next.apply(this, arguments);
    try {
      if (window.matchMedia && window.matchMedia("(max-width:640px)").matches){
        var hc = area.querySelector(".hint-card"), grid = area.querySelector(".suggest-grid"), lab = hc && hc.querySelector(".h-label");
        if (hc && grid && lab){
          var head = document.createElement("div");
          head.className = "hint-card hint-head";
          head.appendChild(lab);
          hc.classList.add("hint-after");
          hc.parentNode.insertBefore(head, hc);
          grid.parentNode.insertBefore(hc, grid.nextSibling);
        }
      }
    } catch (e){}
    return area;
  };
  });
})();


