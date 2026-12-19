/* 東部たんけんクイズが3ページで表示されるかの点検（2026-12-19）。site_lint.py の quiz_runs が呼ぶ。
   ブラウザの代わりに最小限の仮の画面を用意して js/quiz.js をそのまま動かし、
     トップ・community.html（#quiz-map が無い）／quiz.html（#quiz-map がある）
   のどちらでも #east-quiz の hidden が外れ、問題と選択肢3つが出るかを見る。外部にはアクセスしない。
   あわせて、今日の1問（全員同じ・次の日は別のテーマ）、?quiz= のリンク、まちがえた問題だけの回も見る（2026-12-19）。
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
  addEventListener(ev, fn) { if (ev === 'click') this.click = fn; }
  scrollIntoView() {}
  querySelector(s) {
    if (/data-quiz-t/.test(s)) { const e = new El('span'); e.text = s; return e; }
    return this.find[s] || null;
  }
  get childNodes() { return this.kids; }
  get textContent() { return this.text; }
  set textContent(v) { this.text = v; this.kids = []; }
}

async function open(lang, isQuizPage, search) {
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
    URL, URLSearchParams,
    window: { KomakiLang: () => (lang === 'ja-kids' ? 'ja' : lang), location: { search: search || '', href: 'https://example.test/quiz.html' + (search || '') }, history: { replaceState() {} } },
    fetch: async (u) => ({ ok: fs.existsSync(u), json: async () => JSON.parse(fs.readFileSync(u, 'utf8')) }),
  };
  ctx.window.console = ctx.console;
  vm.createContext(ctx);
  vm.runInContext(SRC, ctx);
  for (let i = 0; i < 50 && box.hidden && !errors.length; i++) await new Promise((r) => setTimeout(r, 10));
  return { box, stage, errors, window: ctx.window };
}
const part = (stage, cls) => stage.kids.find((k) => k.className === cls);
const text = (stage, cls) => (part(stage, cls) || { text: '' }).text;

async function run(lang, isQuizPage) {
  const { box, stage, errors } = await open(lang, isQuizPage);
  const opts = part(stage, 'east-quiz-opts');
  const where = (isQuizPage ? 'quiz.html' : 'index.html・community.html') + '（' + lang + '）';
  if (errors.length) return where + ': エラー — ' + errors[0];
  if (box.hidden) return where + ': クイズの枠が表示されない';
  if (!opts || opts.kids.length !== 3 || opts.kids.some((b) => !b.text)) return where + ': 問題か選択肢3つが出ていない';
  return null;
}

/* 今日の1問・問題のリンク・まちがえた問題だけ */
async function features() {
  const bad = [], Q = JSON.parse(fs.readFileSync('data/quiz/ja.json', 'utf8')), byQ = {};
  Q.items.forEach((x) => { byQ[x.q] = x; });
  const a = await open('ja', false), b = await open('en', true);
  const easy = Q.items.filter((x) => x.lv === 'easy'), th = (id) => Q.items.find((x) => x.id === id).theme;
  const days = easy.map((_, i) => a.window.KomakiQuizDaily(Q.items, 20000 + i));
  if (new Set(days).size !== easy.length) bad.push('今日の1問が一巡するまでに重なる');
  if (days.some((id, i) => i && th(id) === th(days[i - 1]))) bad.push('今日の1問が2日続けて同じテーマになる');
  const today = a.window.KomakiQuizDaily(Q.items, Math.floor((Date.now() + 9 * 36e5) / 864e5));
  const en = JSON.parse(fs.readFileSync('data/quiz/en.json', 'utf8')).items.find((x) => x.id === today);
  if ((byQ[text(a.stage, 'east-quiz-q')] || {}).id !== today || text(b.stage, 'east-quiz-q') !== en.q) bad.push('今日の1問がページや言語で違う');
  if (text(a.stage, 'east-quiz-bridge') !== Q.ui.br_daily) bad.push('「今日の1問」の印が出ない');
  const want = Q.items.find((x) => x.lv === 'hard'), c = await open('ja', true, '?quiz=' + want.id);
  if (text(c.stage, 'east-quiz-q') !== want.q) bad.push('リンク（?quiz=）の問題が最初に出ない');
  const d = await open('ja', true, '?quiz=z99');
  if (!byQ[text(d.stage, 'east-quiz-q')]) bad.push('知らない番号のリンクで始まらない');
  // 全部まちがえて、まちがえた問題だけの回へ。出た問題がそのまま同じ順に並ぶこと
  const first = [], right = (q) => (byQ[q] ? byQ[q].o[0] : null), btn = (st, label) => st.kids.find((k) => k.tag === 'button' && k.text === label);
  for (let i = 0; i < 5; i++) {
    const q = text(d.stage, 'east-quiz-q'), os = part(d.stage, 'east-quiz-opts').kids;
    first.push(q);
    os.find((o) => right(q) == null || (o.text !== right(q) && !/^@/.test(right(q))) || !o.text.startsWith(String(right(q)).slice(2))).click();
    d.stage.kids.find((k) => k.className === 'east-quiz-next').click();
  }
  const again = btn(d.stage, Q.ui.again);
  if (!again) bad.push('「まちがえた問題だけ」のボタンが出ない');
  else {
    again.click();
    if (!first.includes(text(d.stage, 'east-quiz-q'))) bad.push('「まちがえた問題だけ」で別の問題が出る');
  }
  [a, b, c, d].forEach((x) => bad.push(...x.errors));
  return bad;
}

(async () => {
  const bad = await features();
  for (const isQuizPage of [false, true]) for (const l of LANGS) { const r = await run(l, isQuizPage); if (r) bad.push(r); }
  if (bad.length) { console.log(bad.join('\n')); process.exit(3); }
  console.log('OK ' + LANGS.length * 2);
})();
