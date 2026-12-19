// 全域重名檢查：scripts/build.mjs 移除 import/export 後把 src/ 模組串接成單一
// script scope，本工具以 tokenizer + brace depth 掃描每個被串接檔案的頂層
// function/var/let/const/class 宣告，列出重複宣告（串接後互相覆蓋或 SyntaxError）。
// 用法：node dev/測試工具/top-level-duplicates.js [--json]
// exit 0 = 無重名；exit 1 = 有重名（或掃描失敗）。
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..');

function manifest() {
  const build = fs.readFileSync(path.join(ROOT, 'scripts', 'build.mjs'), 'utf8');
  const m = /const MANIFEST = \[([\s\S]*?)\];/.exec(build);
  if (!m) throw new Error('build.mjs 找不到 MANIFEST');
  return [...m[1].matchAll(/'([^']+)'/g)].map(x => x[1]);
}

// tokenizer：跳過註解、字串、template literal、regex literal，回傳 {t, v, line}
function tokenize(code, file) {
  const toks = [];
  let i = 0, line = 1;
  const n = code.length;
  const regexAllowed = () => {
    const p = toks[toks.length - 1];
    if (!p) return true;
    if (p.t === 'id') return ['return','typeof','case','delete','void','in','instanceof','new','do','else','yield','await'].includes(p.v);
    if (p.t === 'num' || p.t === 'str') return false;
    return ![')', ']', '}'].includes(p.v);
  };
  while (i < n) {
    const c = code[i];
    if (c === '\n') { line++; i++; continue; }
    if (c === ' ' || c === '\t' || c === '\r' || c === '\f' || c === '\v') { i++; continue; }
    if (c === '/' && code[i + 1] === '/') { while (i < n && code[i] !== '\n') i++; continue; }
    if (c === '/' && code[i + 1] === '*') {
      const end = code.indexOf('*/', i + 2);
      if (end < 0) throw new Error(file + ' 未閉合區塊註解 @' + line);
      line += code.slice(i, end).split('\n').length - 1;
      i = end + 2; continue;
    }
    if (c === '"' || c === "'") {
      const q = c; i++;
      while (i < n && code[i] !== q) { if (code[i] === '\\') i++; if (code[i] === '\n') line++; i++; }
      i++; toks.push({ t: 'str', v: q, line }); continue;
    }
    if (c === '`') {
      i++;
      let depth = 0;
      while (i < n) {
        if (code[i] === '\\') { i += 2; continue; }
        if (code[i] === '\n') line++;
        if (depth === 0 && code[i] === '`') { i++; break; }
        if (code[i] === '$' && code[i + 1] === '{') { depth++; i += 2; continue; }
        if (depth > 0 && code[i] === '{') depth++;
        if (depth > 0 && code[i] === '}') depth--;
        i++;
      }
      toks.push({ t: 'str', v: '`', line }); continue;
    }
    if (c === '/' && regexAllowed()) {
      i++; let inClass = false;
      while (i < n && code[i] !== '\n') {
        if (code[i] === '\\') { i += 2; continue; }
        if (code[i] === '[') inClass = true;
        if (code[i] === ']') inClass = false;
        if (code[i] === '/' && !inClass) { i++; break; }
        i++;
      }
      while (i < n && /[a-z]/i.test(code[i])) i++;
      toks.push({ t: 'str', v: '/', line }); continue;
    }
    if (/[A-Za-z_$]/.test(c)) {
      let j = i + 1;
      while (j < n && /[A-Za-z0-9_$]/.test(code[j])) j++;
      toks.push({ t: 'id', v: code.slice(i, j), line });
      i = j; continue;
    }
    if (/[0-9]/.test(c)) {
      let j = i + 1;
      while (j < n && /[A-Za-z0-9_.]/.test(code[j])) j++;
      toks.push({ t: 'num', v: code.slice(i, j), line });
      i = j; continue;
    }
    const three = code.slice(i, i + 3), two = code.slice(i, i + 2);
    if (['...', '===', '!==', '**=', '<<=', '>>=', '&&=', '||=', '??='].includes(three)) {
      toks.push({ t: 'p', v: three, line }); i += 3; continue;
    }
    if (['=>', '==', '!=', '<=', '>=', '&&', '||', '??', '?.', '++', '--', '+=', '-=', '*=', '/=', '%=', '**', '<<', '>>'].includes(two)) {
      toks.push({ t: 'p', v: two, line }); i += 2; continue;
    }
    toks.push({ t: 'p', v: c, line }); i++;
  }
  return toks;
}

// 從 pattern 起點收集綁定名稱，回傳下一個 token index
function patternNames(toks, i, out, kind, file) {
  const t = toks[i];
  if (!t) return i;
  if (t.t === 'id') { out.push({ name: t.v, kind, file, line: t.line }); return i + 1; }
  if (t.v === '{' || t.v === '[') {
    const close = t.v === '{' ? '}' : ']';
    i++;
    while (i < toks.length && toks[i].v !== close) {
      if (toks[i].v === ',') { i++; continue; }
      if (toks[i].v === '...') { i = patternNames(toks, i + 1, out, kind, file); }
      else if (toks[i].t === 'id' || toks[i].t === 'str' || toks[i].t === 'num') {
        if (toks[i + 1] && toks[i + 1].v === ':') i = patternNames(toks, i + 2, out, kind, file);
        else { if (toks[i].t === 'id') out.push({ name: toks[i].v, kind, file, line: toks[i].line }); i++; }
      } else if (toks[i].v === '{' || toks[i].v === '[') i = patternNames(toks, i, out, kind, file);
      else i++;
      // 預設值 = expr，跳到 , 或 close（同層）
      if (toks[i] && toks[i].v === '=') {
        i++; let d = 0;
        while (i < toks.length && !(d === 0 && (toks[i].v === ',' || toks[i].v === close))) {
          if (['{', '[', '('].includes(toks[i].v)) d++;
          if (['}', ']', ')'].includes(toks[i].v)) d--;
          i++;
        }
      }
    }
    return i + 1;
  }
  return i + 1;
}

function topLevelDecls(code, file) {
  const toks = tokenize(code, file);
  const out = [];
  let depth = 0, paren = 0;
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    if (t.v === '{') { depth++; continue; }
    if (t.v === '}') { depth--; continue; }
    if (t.v === '(') { paren++; continue; }
    if (t.v === ')') { paren--; continue; }
    if (depth !== 0 || paren !== 0 || t.t !== 'id') continue;
    let j = i;
    if (t.v === 'export') {
      const nx = toks[i + 1];
      if (!nx || nx.v === '{' || nx.v === '*') continue;
      j = i + 1;
      if (toks[j].v === 'default') j++;
    }
    const kw = toks[j] && toks[j].v;
    if (kw === 'async' && toks[j + 1] && toks[j + 1].v === 'function') {
      let k = j + 2; if (toks[k] && toks[k].v === '*') k++;
      if (toks[k] && toks[k].t === 'id') out.push({ name: toks[k].v, kind: 'function', file, line: toks[k].line });
    } else if (kw === 'function') {
      let k = j + 1; if (toks[k] && toks[k].v === '*') k++;
      if (toks[k] && toks[k].t === 'id') out.push({ name: toks[k].v, kind: 'function', file, line: toks[k].line });
    } else if (kw === 'class') {
      const k = j + 1;
      if (toks[k] && toks[k].t === 'id' && toks[k].v !== 'extends')
        out.push({ name: toks[k].v, kind: 'class', file, line: toks[k].line });
    } else if (kw === 'var' || kw === 'let' || kw === 'const') {
      let k = patternNames(toks, j + 1, out, kw, file);
      // 後續 declarator：跳過 initializer 到同層 , 或 ;
      let d = 0;
      while (k < toks.length) {
        const v = toks[k].v;
        if (['{', '[', '('].includes(v)) d++;
        else if (['}', ']', ')'].includes(v)) { if (d === 0) break; d--; }
        else if (d === 0 && v === ';') break;
        else if (d === 0 && v === ',') { k = patternNames(toks, k + 1, out, kw, file); continue; }
        k++;
      }
      i = k;
    }
  }
  if (depth !== 0) throw new Error(file + ' brace depth 結尾不為 0（' + depth + '），tokenizer 可能誤判 regex/字串');
  return out;
}

function check(label, files) {
  const all = [];
  for (const rel of files) {
    const code = fs.readFileSync(path.join(ROOT, 'src', rel), 'utf8');
    all.push(...topLevelDecls(code, 'src/' + rel));
  }
  const byName = new Map();
  for (const d of all) {
    if (!byName.has(d.name)) byName.set(d.name, []);
    byName.get(d.name).push(d);
  }
  const dups = [...byName.entries()].filter(([, v]) => v.length > 1)
    .sort((a, b) => a[0].localeCompare(b[0]));
  return { label, files: files.length, decls: all.length, unique: byName.size, dups };
}

const base = manifest();
const webFiles = [];
for (const rel of base) {
  webFiles.push(rel);
  if (rel === 'teller/client.js') webFiles.push('teller/webTeller.js');
}
const results = [check('index.html（本機/Pages）', base), check('web/index.html（網頁版）', webFiles)];
if (process.argv.includes('--json')) {
  console.log(JSON.stringify(results, null, 1));
} else {
  for (const r of results) {
    console.log(r.label + '：串接 ' + r.files + ' 檔，頂層宣告 ' + r.decls +
      ' 個，唯一名稱 ' + r.unique + ' 個，重名 ' + r.dups.length + ' 組');
    for (const [name, v] of r.dups)
      console.log('  DUP ' + name + ' :: ' + v.map(d => d.kind + ' ' + d.file + ':' + d.line).join(' | '));
  }
}
process.exit(results.some(r => r.dups.length) ? 1 : 0);
