// 《回響大陸》CSS computed-style 快照檢查（可重跑）
// 用法：
//   node css-snapshot.js --write-baseline [html]   對 built index.html 產生 baseline
//   node css-snapshot.js [html]                    與 baseline 比對，差異列出並 exit 1
//   node css-snapshot.js --print [html]            只印出目前快照 JSON
//
// 為什麼不用 jsdom getComputedStyle 當主判準：實測 jsdom 不評估 @media
// （window.matchMedia 未定義、(max-width:640px) 規則在 innerWidth=390 時仍不生效），
// 也無真 layout（量不到實際寬高）。因此主判準是本工具自寫的 cascade 解析器：
// 解析 built HTML 內全部 <style>，依序套用 media query（以假設 viewport 評估）、
// specificity、!important、inline style、來源順序、var() 與常用 shorthand 展開、
// 繼承屬性，並用 jsdom 的 element.matches() 判 selector 是否命中真實 DOM。
// jsdom getComputedStyle 另存為 jsdom 欄位僅供人工參考、不參與比對：實測其 cascade
// 對 media query、font:inherit 等 shorthand 重置的處理與瀏覽器不一致，會產生假差異。
//
// 已知限制（誠實說明）：
// - 無真 layout：width/height 等是 cascade 勝出宣告值，不是渲染後像素；
//   min()/clamp()/dvh 不求值，只比字串（var 已代入）。
// - 動態 pseudo-class（:hover/:focus/:active 等）在靜態 DOM 不命中，
//   其宣告不進快照；::before/::after 等 pseudo-element 規則略過。
// - prefers-color-scheme 固定 light、prefers-reduced-motion 固定 no-preference；
//   hover 桌面=hover、手機=none。暗色與 reduced-motion 規則不在快照範圍。
// - 部分 selector（choice 卡、守護者立繪、狀態列按鈕、select/summary 等）
//   初始 DOM 不存在，工具注入結構忠實的 probe 元素量測（data-css-probe）。
const fs = require('fs'), path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');

const args = process.argv.slice(2);
const writeBaseline = args.includes('--write-baseline');
const printOnly = args.includes('--print');
const file = args.find(a => !a.startsWith('--')) || path.join(__dirname, '..', '..', 'index.html');
const baselinePath = path.join(__dirname, 'css-snapshot-baseline.json');
const sleep = ms => new Promise(r => setTimeout(r, ms));

const VIEWPORTS = [
  { name: 'desktop-1100', width: 1100, height: 800, hover: 'hover', pointer: 'fine' },
  { name: 'mobile-390', width: 390, height: 740, hover: 'none', pointer: 'coarse' },
  { name: 'mobile-375', width: 375, height: 700, hover: 'none', pointer: 'coarse' },
  { name: 'mobile-360', width: 360, height: 640, hover: 'none', pointer: 'coarse' },
];

// 關鍵 selector：[名稱, selector, 取第幾個]；probe 注入後保證存在
const TARGETS = [
  ['html', 'html'], ['body', 'body'],
  ['大廳圖示按鈕', '#view-start .hall-icon'], ['大廳圖示列', '#view-start .hall-icons'],
  ['大廳圖示名', '#view-start .hall-icon .hi-name'], ['大廳圖示白話', '#view-start .hall-icon .hi-plain'],
  ['試煉之門', '#view-start .trial-gate'], ['返回列按鈕', '.btn-to-title'], ['大廳返回鈕', '.btn-hall-back'],
  ['創角+/-', '.alloc-cell .pm button'], ['創角格', '.alloc-cell'], ['創角列', '.alloc-rows'],
  ['創角頭按鈕', '.alloc-head button'], ['召喚卡1', '#summon-cards .card:nth-child(1)'],
  ['召喚卡2', '#summon-cards .card:nth-child(2)'], ['召喚卡3', '#summon-cards .card:nth-child(3)'],
  ['召喚卡面', '#summon-cards .card:nth-child(1) .front'], ['狀態列', '#statusbar'],
  ['狀態列按鈕', '#view-game #statusbar button'], ['舞台', '#view-game .stage'],
  ['守護者大立繪', '.stage .actor.foe.big'], ['敵立繪', '.stage .actor.foe:not(.big)'],
  ['玩家立繪', '.stage .actor.player'], ['立繪圖', '.stage .actor.foe.big .fig img'],
  ['名牌', '.stage .actor.foe.big .nameplate'], ['場景圖', '.stage .scene-img'],
  ['對話框', '#view-game .dialogue'], ['選擇卡', '#choices .choice-btn'],
  ['建議卡', '.suggest-card'], ['輸入列', '#view-game .inputrow'],
  ['輸入框', '#view-game .inputrow input'], ['送出鈕', '#view-game .inputrow button'],
  ['抽屜', '#drawer'], ['抽屜頁籤鈕', '.drawer-tabs button'], ['抽屜頭按鈕', '.drawer-head button'],
  ['彈窗卡', '.home-modal-card'], ['彈窗body', '#home-modal-body'], ['toast', '.toast'],
  ['hidden元素', '[data-css-probe="hidden"]'], ['hidden+inline', '[data-css-probe="hidden-inline"]'],
  ['一般button', '[data-css-probe="button"]'], ['select', '[data-css-probe="select"]'],
  ['summary', '[data-css-probe="summary"]'], ['sys-btn', '.sys-btn'],
  ['pack-detail按鈕', '.pack-detail button'], ['head-txt', '.head-txt'],
  ['大按鈕', '.btn.big'], ['對話小字', '.dialogue .d-sub'], ['選擇卡note', '.choice-btn .note'],
];
const PROPS = ['display', 'position', 'visibility', 'opacity', 'z-index', 'overflow', 'overflow-x', 'overflow-y',
  'width', 'min-width', 'max-width', 'height', 'min-height', 'max-height', 'box-sizing', 'object-fit', 'object-position',
  'font-size', 'line-height', 'font-weight', 'letter-spacing', 'white-space', 'text-align', 'color', 'background-color',
  'padding', 'padding-top', 'padding-right', 'padding-bottom', 'padding-left',
  'margin-top', 'margin-right', 'margin-bottom', 'margin-left',
  'top', 'right', 'bottom', 'left', 'flex', 'flex-direction', 'flex-wrap', 'gap',
  'grid-template-columns', 'grid-template-rows', 'grid-column', 'grid-row', 'align-items', 'justify-content',
  'transform', 'pointer-events', 'aspect-ratio', 'overflow-wrap', 'word-break'];
const INHERITED = new Set(['font-size', 'line-height', 'font-weight', 'letter-spacing', 'white-space',
  'text-align', 'color', 'visibility', 'pointer-events', 'word-break', 'overflow-wrap']);

/* ---------- CSS 解析 ---------- */
function stripComments(css) { return css.replace(/\/\*[\s\S]*?\*\//g, ''); }
function splitTop(s, sep) {
  const out = []; let depth = 0, cur = '', q = null;
  for (const ch of s) {
    if (q) { cur += ch; if (ch === q) q = null; continue; }
    if (ch === '"' || ch === "'") { q = ch; cur += ch; continue; }
    if ('([{'.includes(ch)) depth++;
    if (')]}'.includes(ch)) depth--;
    if (ch === sep && depth === 0) { out.push(cur); cur = ''; } else cur += ch;
  }
  if (cur.trim()) out.push(cur);
  return out;
}
function parseDecls(body) {
  const decls = [];
  for (const part of splitTop(body, ';')) {
    const i = part.indexOf(':');
    if (i < 0) continue;
    const prop = part.slice(0, i).trim().toLowerCase();
    let value = part.slice(i + 1).trim();
    if (!prop || !value) continue;
    let important = false;
    if (/!important\s*$/i.test(value)) { important = true; value = value.replace(/!important\s*$/i, '').trim(); }
    decls.push({ prop, value: value.replace(/\s+/g, ' '), important });
  }
  return decls;
}
// 回傳 [{selectors:[...], decls, media:[query,...], order}]
function parseCss(css) {
  css = stripComments(css);
  const rules = []; let order = 0;
  (function walk(text, media) {
    let i = 0;
    while (i < text.length) {
      const open = text.indexOf('{', i);
      if (open < 0) break;
      const prelude = text.slice(i, open).trim();
      let depth = 1, j = open + 1;
      while (j < text.length && depth) { if (text[j] === '{') depth++; else if (text[j] === '}') depth--; j++; }
      const body = text.slice(open + 1, j - 1);
      i = j;
      if (!prelude) continue;
      if (/^@media\b/i.test(prelude)) walk(body, media.concat(prelude.replace(/^@media/i, '').trim()));
      else if (/^@(supports|layer)\b/i.test(prelude)) walk(body, media);
      else if (prelude.startsWith('@')) continue; // @keyframes 等略過
      else rules.push({ selectors: splitTop(prelude, ',').map(s => s.trim()).filter(Boolean), decls: parseDecls(body), media, order: order++ });
    }
  })(css, []);
  return rules;
}
function mediaMatches(query, vp) {
  return splitTop(query, ',').some(q => {
    q = q.trim().toLowerCase();
    if (/\bprint\b/.test(q)) return false;
    const conds = q.match(/\([^)]+\)/g) || [];
    return conds.every(c => {
      const m = c.match(/^\(\s*([a-z-]+)\s*:\s*([^)]+)\)$/);
      if (!m) return false;
      const [, feat, raw] = m; const val = raw.trim();
      const px = parseFloat(val);
      switch (feat) {
        case 'max-width': return vp.width <= px;
        case 'min-width': return vp.width >= px;
        case 'max-height': return vp.height <= px;
        case 'min-height': return vp.height >= px;
        case 'hover': return vp.hover === val;
        case 'pointer': return vp.pointer === val;
        case 'prefers-color-scheme': return val === 'light';
        case 'prefers-reduced-motion': return val === 'no-preference';
        default: return false;
      }
    });
  });
}
function specificity(sel) {
  let a = 0, b = 0, c = 0;
  sel = sel.replace(/"[^"]*"|'[^']*'/g, '""');
  // :not/:is/:has 取參數中最高；:where 為 0
  sel = sel.replace(/:(not|is|has|matches)\(([^()]*(?:\([^()]*\)[^()]*)*)\)/gi, (m, fn, inner) => {
    const specs = splitTop(inner, ',').map(specificity);
    specs.sort((x, y) => x[0] - y[0] || x[1] - y[1] || x[2] - y[2]);
    const top = specs[specs.length - 1] || [0, 0, 0];
    a += top[0]; b += top[1]; c += top[2];
    return ' ';
  });
  sel = sel.replace(/:where\([^()]*\)/gi, ' ');
  a += (sel.match(/#[\w-]+/g) || []).length;
  b += (sel.match(/\.[\w-]+/g) || []).length;
  b += (sel.match(/\[[^\]]*\]/g) || []).length;
  c += (sel.match(/::[\w-]+/g) || []).length;
  const noPseudoEl = sel.replace(/::[\w-]+(\([^)]*\))?/g, ' ');
  b += (noPseudoEl.match(/:[\w-]+/g) || []).length;
  const rest = noPseudoEl.replace(/#[\w-]+/g, ' ').replace(/\.[\w-]+/g, ' ')
    .replace(/\[[^\]]*\]/g, ' ').replace(/:[\w-]+(\([^)]*\))?/g, ' ');
  c += rest.split(/[\s>+~]+/).filter(t => /^[a-zA-Z][\w-]*$/.test(t)).length;
  return [a, b, c];
}
const cmpSpec = (x, y) => x[0] - y[0] || x[1] - y[1] || x[2] - y[2];

/* ---------- shorthand 展開（原屬性保留，另展長手供競爭判定） ---------- */
function expand(prop, value) {
  const parts = splitTop(value.replace(/\s+/g, ' '), ' ').map(s => s.trim()).filter(Boolean);
  const self = [[prop, value]];
  const box = names => {
    if (parts.length < 1 || parts.length > 4) return self;
    const [t, r = t, b2 = t, l = r] = parts;
    return self.concat(names.map((n, i) => [n, [t, r, b2, l][i]]));
  };
  const sides = ['top', 'right', 'bottom', 'left'];
  switch (prop) {
    case 'padding': return box(sides.map(x => 'padding-' + x));
    case 'margin': return box(sides.map(x => 'margin-' + x));
    case 'inset': return box(sides);
    case 'border-width': return box(sides.map(x => 'border-' + x + '-width'));
    case 'border-style': return box(sides.map(x => 'border-' + x + '-style'));
    case 'border-color': return box(sides.map(x => 'border-' + x + '-color'));
    case 'overflow': return self.concat([['overflow-x', parts[0]], ['overflow-y', parts[1] || parts[0]]]);
    case 'gap': return self.concat([['row-gap', parts[0]], ['column-gap', parts[1] || parts[0]]]);
    case 'flex-flow': return self.concat([['flex-direction', parts[0]], ['flex-wrap', parts[1] || 'nowrap']]);
    case 'flex': {
      if (value === 'none') return self.concat([['flex-grow', '0'], ['flex-shrink', '0'], ['flex-basis', 'auto']]);
      const nums = parts.filter(x => /^[\d.]+$/.test(x));
      const basis = parts.find(x => !/^[\d.]+$/.test(x));
      return self.concat([['flex-grow', nums[0] || '0'], ['flex-shrink', nums[1] || '1'],
        ['flex-basis', basis || (nums.length ? '0%' : 'auto')]]);
    }
    case 'background': {
      const out = self.slice();
      if (/gradient\(|url\(/.test(value)) { out.push(['background-image', value]); out.push(['background-color', 'transparent']); }
      else if (/^(var\(|#[0-9a-f]+$|rgba?\(|hsla?\(|transparent$|[a-z]+$)/i.test(value)) out.push(['background-color', value]);
      return out;
    }
    case 'font': {
      if (value === 'inherit') return self.concat([['font-size', 'inherit'], ['font-family', 'inherit'], ['font-weight', 'inherit'], ['font-style', 'inherit'], ['font-variant', 'inherit'], ['line-height', 'inherit']]);
      const m = value.match(/([\d.]+(?:px|rem|em|%))(?:\/(\S+))?\s*(.*)$/);
      if (!m) return self;
      const out = self.concat([['font-size', m[1]]]);
      out.push(['line-height', m[2] || 'normal']); out.push(['font-style', /\bitalic\b|\boblique\b/.test(value) ? 'italic' : 'normal']);
      if (m[3]) out.push(['font-family', m[3]]);
      const w = value.match(/\b(100|200|300|400|500|600|700|800|900|bold|bolder|lighter|normal)\b/);
      out.push(['font-weight', w ? w[1] : 'normal']);
      return out;
    }
    case 'border': case 'border-top': case 'border-right': case 'border-bottom': case 'border-left': case 'outline': {
      const targets = prop === 'border' ? sides.map(x => 'border-' + x) : [prop];
      const style = parts.find(x => /^(none|hidden|solid|dashed|dotted|double|groove|ridge|inset|outset)$/.test(x));
      const width = parts.find(x => /^[\d.]+(px|rem|em)$|^(thin|medium|thick)$/.test(x) || x === '0');
      const color = parts.filter(x => x !== style && x !== width).join(' ');
      const out = self.slice();
      for (const t of targets) {
        out.push([t + '-style', style || 'none']);
        out.push([t + '-width', width || 'medium']);
        out.push([t + '-color', color || 'currentcolor']);
        if (value === 'none' || value === '0') { out.push([t + '-style', 'none']); out.push([t + '-width', '0']); }
      }
      return out;
    }
    case 'animation': {
      const first = splitTop(value, ',')[0].trim();
      const toks = splitTop(first, ' ').map(x => x.trim()).filter(Boolean);
      const times = toks.filter(x => /^[\d.]+m?s$/.test(x));
      const iter = toks.find(x => x === 'infinite' || /^[\d.]+$/.test(x));
      const name = toks.find(x => /^[a-zA-Z_][\w-]*$/.test(x) &&
        !/^(ease|linear|ease-in|ease-out|ease-in-out|infinite|both|forwards|backwards|none|normal|reverse|alternate|alternate-reverse|running|paused)$/.test(x));
      const out = self.concat([['animation-name', value === 'none' ? 'none' : (name || 'none')],
        ['animation-duration', times[0] || '0s'], ['animation-iteration-count', iter || '1']]);
      if (times[1]) out.push(['animation-delay', times[1]]);
      return out;
    }
    case 'transition': {
      const first = splitTop(value, ',')[0].trim();
      const toks = splitTop(first, ' ').map(x => x.trim()).filter(Boolean);
      const times = toks.filter(x => /^[\d.]+m?s$/.test(x));
      return self.concat([['transition-property', value === 'none' ? 'none' : (toks.find(x => /^[a-z-]+$/.test(x)) || 'all')],
        ['transition-duration', times[0] || '0s']]);
    }
    case 'grid-column': case 'grid-row': {
      const seg = value.split('/').map(x => x.trim());
      return self.concat([[prop + '-start', seg[0]], [prop + '-end', seg[1] || 'auto']]);
    }
    default: return self;
  }
}

/* ---------- cascade ---------- */
function elementMatches(el, sel) {
  if (/::/.test(sel)) return false; // pseudo-element 略過（見檔頭限制）
  try { return el.matches(sel); } catch (e) { return false; }
}
// 勝負鍵：important > inline > specificity > order（inline important 最高）
function cascadeKey(important, inline, spec, order) {
  return [important ? 1 : 0, inline ? 1 : 0, spec[0], spec[1], spec[2], order];
}
function cmpKey(x, y) { for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; }

function computeFor(el, rules, vp, cache) {
  if (cache.has(el)) return cache.get(el);
  const winners = new Map(); // prop -> {value, key}
  const consider = (prop, value, key) => {
    for (const [p, v] of expand(prop, value)) {
      const cur = winners.get(p);
      if (!cur || cmpKey(key, cur.key) >= 0) winners.set(p, { value: v, key });
    }
  };
  for (const rule of rules) {
    if (!rule.media.every(q => mediaMatches(q, vp))) continue;
    let best = null;
    for (const sel of rule.selectors) {
      if (elementMatches(el, sel)) {
        const s = specificity(sel);
        if (!best || cmpSpec(s, best) > 0) best = s;
      }
    }
    if (!best) continue;
    rule.decls.forEach((d, di) => consider(d.prop, d.value, cascadeKey(d.important, false, best, rule.order * 1000 + di)));
  }
  const inline = el.getAttribute && el.getAttribute('style');
  if (inline) parseDecls(inline).forEach((d, di) =>
    consider(d.prop, d.value, cascadeKey(d.important, true, [0, 0, 0], 1e9 + di)));
  cache.set(el, winners);
  return winners;
}
function customProps(el, rules, vp, cache) {
  const chain = [];
  for (let n = el; n && n.nodeType === 1; n = n.parentElement) chain.unshift(n);
  const vars = {};
  for (const node of chain) {
    for (const [p, w] of computeFor(node, rules, vp, cache))
      if (p.startsWith('--')) vars[p] = w.value;
  }
  return vars;
}
function resolveVars(value, vars, depth = 0) {
  if (depth > 8 || !value.includes('var(')) return value;
  const out = value.replace(/var\(\s*(--[\w-]+)\s*(?:,((?:[^()]|\([^()]*\))*)?)?\)/g,
    (m, name, fb) => vars[name] !== undefined ? vars[name] : (fb !== undefined ? fb.trim() : m));
  return resolveVars(out, vars, depth + 1);
}
function snapshotElement(el, rules, vp, cache) {
  const vars = customProps(el, rules, vp, cache);
  const out = {};
  const get = (node, prop) => {
    const w = computeFor(node, rules, vp, cache).get(prop);
    if (w && w.value !== 'inherit') return resolveVars(w.value, customProps(node, rules, vp, cache));
    if ((w && w.value === 'inherit') || INHERITED.has(prop)) {
      const parent = node.parentElement;
      return parent ? get(parent, prop) : null;
    }
    return null;
  };
  for (const prop of PROPS) {
    if (prop === 'padding') {
      const sides = ['padding-top', 'padding-right', 'padding-bottom', 'padding-left'].map(p => get(el, p));
      out[prop] = sides.every(s => s !== null) ? sides.join(' ') : null;
    } else if (prop === 'overflow') {
      const x = get(el, 'overflow-x'), y = get(el, 'overflow-y');
      out[prop] = x === null && y === null ? null : (x === y ? x : (x || 'visible') + ' ' + (y || 'visible'));
    } else out[prop] = get(el, prop);
  }
  return out;
}

/* ---------- probe 注入（初始 DOM 缺的關鍵結構） ---------- */
function injectProbes(doc) {
  const mk = (html) => { const t = doc.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  const sb = doc.querySelector('#statusbar');
  if (sb && !sb.querySelector('button')) sb.appendChild(mk('<button type="button" data-css-probe="status-btn">狀態</button>'));
  const stage = doc.querySelector('#stage-scene') || doc.querySelector('.stage');
  if (stage && !stage.querySelector('.actor.foe.big')) {
    stage.appendChild(mk('<img class="scene-img" data-css-probe="scene" alt="">'));
    stage.appendChild(mk('<div class="actor player"><div class="fig"><img alt=""></div><div class="nameplate">旅人</div></div>'));
    stage.appendChild(mk('<div class="actor foe"><div class="fig"><img alt=""></div><div class="nameplate">敵</div></div>'));
    stage.appendChild(mk('<div class="actor foe big"><div class="fig"><img alt=""></div><div class="nameplate">守護者</div></div>'));
  }
  const choices = doc.querySelector('#choices');
  if (choices && !choices.querySelector('.choice-btn'))
    choices.appendChild(mk('<button type="button" class="choice-btn" data-css-probe="choice">行動<span class="note">說明</span></button>'));
  if (!doc.querySelector('.suggest-card') && choices)
    choices.appendChild(mk('<button type="button" class="suggest-card" data-css-probe="suggest"><span class="stext">建議</span><span class="smeta">小字</span></button>'));
  const dialogue = doc.querySelector('#view-game .dialogue');
  if (dialogue && !dialogue.querySelector('.d-sub'))
    dialogue.appendChild(mk('<div class="d-sub" data-css-probe="d-sub">小字</div>'));
  const cards = doc.querySelector('#summon-cards');
  if (cards && cards.querySelectorAll('.card').length < 3) {
    cards.innerHTML = [1, 2, 3].map(i =>
      `<div class="card"><div class="face back">背</div><div class="face front"><div class="kind">種</div><div class="name">卡${i}</div><div class="desc">述</div></div></div>`).join('');
  }
  const host = doc.body;
  host.appendChild(mk('<div data-css-probe="hidden" hidden>藏</div>'));
  host.appendChild(mk('<div data-css-probe="hidden-inline" hidden style="display:block">藏</div>'));
  host.appendChild(mk('<button type="button" data-css-probe="button">鈕</button>'));
  host.appendChild(mk('<select data-css-probe="select"><option>選</option></select>'));
  host.appendChild(mk('<details><summary data-css-probe="summary">摘</summary></details>'));
  host.appendChild(mk('<button type="button" class="sys-btn" data-css-probe="sys">系</button>'));
  host.appendChild(mk('<div class="pack-detail"><button type="button" data-css-probe="pack">包</button></div>'));
}

async function snapshotViewport(vp, html) {
  const dom = new JSDOM(html, {
    runScripts: 'dangerously', pretendToBeVisual: true,
    url: 'https://zde47.github.io/huixiang/', virtualConsole: new VirtualConsole(),
    beforeParse(w) {
      Object.defineProperty(w, 'innerWidth', { value: vp.width, configurable: true });
      Object.defineProperty(w, 'innerHeight', { value: vp.height, configurable: true });
      w.matchMedia = q => {
        const max = /max-width:\s*(\d+)px/.exec(q), min = /min-width:\s*(\d+)px/.exec(q);
        return {
          matches: (!max || vp.width <= +max[1]) && (!min || vp.width >= +min[1]),
          media: q, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {},
        };
      };
      w.Element.prototype.scrollIntoView = function () {};
      w.scrollTo = () => {};
      if (w.HTMLMediaElement) w.HTMLMediaElement.prototype.play = () => Promise.resolve();
      w.fetch = () => Promise.reject(new Error('offline'));
    },
  });
  await sleep(900);
  const doc = dom.window.document;
  injectProbes(doc);
  const css = Array.prototype.map.call(doc.querySelectorAll('style'), e => e.textContent).join('\n');
  const rules = parseCss(css);
  const cache = new Map();
  const out = {};
  for (const [name, sel] of TARGETS) {
    const el = doc.querySelector(sel);
    if (!el) { out[name] = { selector: sel, missing: true }; continue; }
    const jsdomStyle = dom.window.getComputedStyle(el);
    const jsdom = {};
    for (const prop of PROPS) {
      const v = jsdomStyle.getPropertyValue(prop);
      if (v) jsdom[prop] = v.replace(/\s+/g, ' ').trim();
    }
    out[name] = { selector: sel, cascade: snapshotElement(el, rules, vp, cache), jsdom };
  }
  dom.window.close();
  return out;
}

function diff(a, b, pathStr, out) {
  if (JSON.stringify(a) === JSON.stringify(b)) return;
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)]))
      diff(a[k], b[k], pathStr ? pathStr + '.' + k : k, out);
  } else out.push(pathStr + '：baseline=' + JSON.stringify(a) + ' 目前=' + JSON.stringify(b));
}

async function main() {
  const html = fs.readFileSync(file, 'utf8');
  const snap = { file: path.basename(file), viewports: {} };
  for (const vp of VIEWPORTS) snap.viewports[vp.name] = await snapshotViewport(vp, html);
  if (printOnly) { console.log(JSON.stringify(snap, null, 1)); return; }
  if (writeBaseline) {
    fs.writeFileSync(baselinePath, JSON.stringify(snap, null, 1) + '\n');
    console.log('baseline 已寫入 ' + baselinePath + '（' + VIEWPORTS.map(v => v.name).join('、') + '，' + TARGETS.length + ' 個 selector）');
    return;
  }
  if (!fs.existsSync(baselinePath)) { console.error('找不到 baseline，請先跑 --write-baseline'); process.exit(2); }
  const baseline = JSON.parse(fs.readFileSync(baselinePath, 'utf8'));
  const diffs = [];
  const stripJsdom = vps => JSON.parse(JSON.stringify(vps, (k, v) => k === 'jsdom' ? undefined : v));
  diff(stripJsdom(baseline.viewports), stripJsdom(snap.viewports), '', diffs);
  if (diffs.length) {
    console.log('css-snapshot 差異 ' + diffs.length + ' 處：');
    diffs.forEach(d => console.log('  ' + d));
    process.exit(1);
  }
  console.log('css-snapshot 零差異（' + VIEWPORTS.map(v => v.name).join('、') + '，' + TARGETS.length + ' 個 selector × ' + PROPS.length + ' 屬性）');
}
if (require.main === module) main().catch(e => { console.error(e); process.exit(1); });
module.exports = { parseCss, mediaMatches, specificity, expand, computeFor, customProps, resolveVars, VIEWPORTS, TARGETS, PROPS, injectProbes };
