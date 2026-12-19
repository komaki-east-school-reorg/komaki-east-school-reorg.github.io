/* 東部たんけんクイズが3ページで表示されるかの点検（2026-12-19）。site_lint.py の quiz_runs が呼ぶ。
   ブラウザの代わりに最小限の仮の画面を用意して js/quiz.js をそのまま動かし、
     トップ・community.html（#quiz-map が無い）／quiz.html（#quiz-map がある）
   のどちらでも #east-quiz の hidden が外れ、問題と選択肢3つが出るかを見る。外部にはアクセスしない。
   2026-12-15〜19、quiz.html にしか無い #quiz-map を全ページで読みにいき、2ページの枠が消えていた。
   使い方：node .github/scripts/quiz_smoke.js [js/quiz.js]（リポジトリの直下で）。不合格なら1行ずつ書いて exit 3。 */
'use strict';
const fs = require('fs'), vm = require('vm');
const SRC = fs.readFileSync(process.argv[2] || 'js/quiz.js', 'utf8');
const LANGS = fs.readdirSync('data/quiz').filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5));

class El {
  constructor(tag, hidden) { Object.assign(this, { tag, hidden: !!hidden, kids: [], attrs: {}, dataset: {}, style: {}, className: '', text: '', find: {}, classList: { add() {} } }); }
  appendChild(n) { this.kids.push(n); return n; }
  insertBefore(n) { this.kids.push(n); return n; }
  setAttribute(k, v) { this.attrs[k] = v; }
  removeAttribute(k) { delete this.attrs[k]; }
  addEventListener() {}
  scrollIntoView() {}
  querySelector(s) {
    if (/data-quiz-t/.test(s)) { const e = new El('span'); e.text = s; return e; }
    return this.find[s] || null;
  }
  get childNodes() { return this.kids; }
  get textContent() { return this.text; }
  set textContent(v) { this.text = v; this.kids = []; }
}

async function run(lang, isQuizPage) {
  const stage = new El('div'), box = new El('div', true), map = new El('section', true), store = {}, errors = [];
  box.find = { '.east-quiz-stage': stage, '.east-quiz-lead': new El('p') };
  map.find = { '.quiz-map-grid': new El('div') };
  if (lang === 'ja-kids') store.komaki_kids = '1';
  const ctx = {
    console: { error: (...a) => errors.push(a.map(String).join(' ')), log() {} },
    localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } },
    document: {
      getElementById: (id) => (id === 'east-quiz' ? box : id === 'quiz-map' && isQuizPage ? map : null),
      createElement: (t) => new El(t), createTextNode: (t) => ({ text: t }), addEventListener() {},
    },
    window: { KomakiLang: () => (lang === 'ja-kids' ? 'ja' : lang) },
    fetch: async (u) => ({ ok: fs.existsSync(u), json: async () => JSON.parse(fs.readFileSync(u, 'utf8')) }),
  };
  ctx.window.console = ctx.console;
  vm.createContext(ctx);
  vm.runInContext(SRC, ctx);
  for (let i = 0; i < 50 && box.hidden && !errors.length; i++) await new Promise((r) => setTimeout(r, 10));
  const opts = stage.kids.find((k) => k.className === 'east-quiz-opts');
  const where = (isQuizPage ? 'quiz.html' : 'index.html・community.html') + '（' + lang + '）';
  if (errors.length) return where + ': エラー — ' + errors[0];
  if (box.hidden) return where + ': クイズの枠が表示されない';
  if (!opts || opts.kids.length !== 3 || opts.kids.some((b) => !b.text)) return where + ': 問題か選択肢3つが出ていない';
  return null;
}

(async () => {
  const bad = [];
  for (const isQuizPage of [false, true]) for (const l of LANGS) { const r = await run(l, isQuizPage); if (r) bad.push(r); }
  if (bad.length) { console.log(bad.join('\n')); process.exit(3); }
  console.log('OK ' + LANGS.length * 2);
})();
