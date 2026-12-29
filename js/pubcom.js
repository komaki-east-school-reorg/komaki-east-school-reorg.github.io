/* ===== PUBCOM GEN（パブコメジェネレータ。pubcom.html。2026-12-05 ユーザー指示、2026-12-12 高性能化） =====
   市のパブリックコメント（意見募集）の案件を選び、質問に答える（自由記載あり）と、
   行政が受け取って検討しやすい形（該当箇所 → 要旨 → 修正案 → 理由 → 求めること）の日本語の意見文を組み立てる。
   ・案件は data/pubcom.json（build_pubcom.py の生成物）の gen＝絞り込みをしないすべての案件のうち、今日が募集期間内のものだけ
     （終わった案件は選べない。2026-12-06 ユーザー指示「募集中の案件はすべてジェネレータの対象に」。council.html の一覧は items のまま絞る）。?id=<ページID> で直接選べる。
   ・質問・選択肢は data/pubcom_gen/<言語>.json（手で書く）。l は画面の文、o は意見文に入る日本語（ja.json だけが持つ）。
     案件ごとの箇所の中身（案に書いてあること・使える数字・考えるための問い）は data/pubcom_gen/cases/<ID>.json
     （1案件1ファイル。形は check_pubcom_gen.py の説明）。表示言語 → en → ja の順に補う（i18n.js と同じ連鎖）。
   ・組み立てと点検はこの端末の中だけ（AI なし）。住所・氏名は文に差し込むだけで、保存も送信もしない。
     控え（下書き）は「この端末に控えを残す」を選んだ人だけ localStorage に残す（住所・氏名は入れない。終わりから1年で消える）。
     募集が終わった翌日から、#mine にその控えを出し、ほかのページにも1行の知らせを出す（main.js の MY COMMENT。2026-12-27）。
   ・箇所を選ばなくても、自由に書いた文から箇所と項目を選べる（2026-12-28）。読み取りは js/pubcom-read.js が端末の中で行い、
     書いた文は一字も変えずに、理由か「市へ求めること」の欄へ入れる。意見ごとの【要旨】も、書いた文の中から要になる文を
     抜き出して入れる（2026-12-29 ユーザー指示）。
   ・自由に書いた外国語は、ブラウザ内蔵の翻訳（Translator API）があるときだけ、端末の中で日本語にできる。
   ・オプションの AI（ユーザー決定 2026-12-05・12-12・12-28）：できることは、足りない点を質問する・読者の答えだけで下書きする・
     文を整える・書いた文を箇所に仕分ける、の4つまで。渡すのは読者の答えと、選んだ箇所の計画案の本文（src の範囲。公開されている市の資料）。
     仕分けで返してもらうのは文の番号と選択肢の記号と、意見ごとの短い要旨だけ（要旨のほかの文は書かせない。ユーザー決定 2026-12-29）。仕分けだけは、ブラウザに入っている AI も使える。
     使い方は2通り：①依頼文をコピーして読者が自分の AI に貼る
     ②読者自身の Claude API キーで、この画面から api.anthropic.com を直接呼ぶ（キーは既定 sessionStorage、
     「記憶する」を選んだときだけ localStorage）。どちらも住所・氏名は送らず、意見の本文だけを渡す。
     送り先は auto_gates.py の PERMITTED_HOSTS で、このファイルだけに許してある。
   ・当サイトの見解は入れない（それは review / analysis だけ）。選択肢と問いは賛否どちらにも偏らないように並べる。
   ・同じ文の大量提出を助けない：完成した模範例や「別の言い回しで作り直す」機能は付けない（2026-12-12）。 */
(function () {
  var root = document.getElementById('pcg');
  if (!root) return;
  var API_URL = 'https://api.anthropic.com/v1/messages';
  var API_MODEL = 'claude-opus-5-5';
  var KEY_STORE = 'komaki_pcg_key';
  var DRAFT_STORE = 'komaki_pcg_draft';
  var PLAN_DIR = './data/official_pages/pubcom_cases/';
  var PLAN_EACH = 5000, PLAN_ALL = 15000;   // AI に渡す計画案の本文の長さ（1か所・全部の字数）
  var LANG_JA = {ja: '日本語', en: '英語', pt: 'ポルトガル語（ブラジル）', vi: 'ベトナム語', tl: 'フィリピノ語', es: 'スペイン語（中南米）', zh: '中国語（簡体字）',
                 id: 'インドネシア語', ko: '韓国語', ne: 'ネパール語', tr: 'トルコ語', my: 'ビルマ語', ur: 'ウルドゥー語', th: 'タイ語'};
  var LONG = 4000;          // これより長いと、分けて出す方法を案内する（市のフォームの上限は公表されていない）
  var MAX_SAME = 3;         // 同じ箇所に出せる意見の数
  var FIX = {add: ['a', 'b'], num: ['a', 'b'], reword: ['a', 'b'], cut: ['a'], keep: ['a']};
  var TAIL = /\s*(に係る意見募集について|に関するパブリックコメント|に係るパブリックコメント|に対する意見募集)$/;   // main.js の PUBCOM_TAIL と同じ
  // Chrome の Translator API が日本語へ訳せる言語のうち、このサイトにあるもの（使えるかは実行時に確かめる）
  var TR_LANGS = {en: 1, pt: 1, vi: 1, es: 1, zh: 1, id: 1, ko: 1, tr: 1, th: 1};

  var lang = window.KomakiLang ? window.KomakiLang() : 'ja';
  var JA = null, EN = null, LO = null, U = {}, C = {}, cases = [];
  var CASE = {};      // 案件ごとの中身（data/pubcom_gen/cases/<ID>.json）。無い案件は null
  var SUMMARY = {};   // 要約ページのある案件（data/pubcom_summary_index.json）
  var EXMAP = {}, EX = {};   // 箇所ごとの「ほかの市の例」（要約ページの場面カードから）と、例の一覧（data/pubcom_examples.json）
  var wantTopic = '';   // ?t=<箇所>：要約ページの「この点で意見を書く」から来たときに選んでおく箇所
  var st = null, aiBusy = false;
  var stash = {};     // 案件を選び直しても答えが消えないように、案件ごとにとっておく
  var who = {resid: '', attrs: {}, attrOther: '', addr: '', name: ''};   // 案件が変わっても同じ人
  var draftOn = false;

  function getJSON(url) {
    return fetch(url).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
  }
  function soft(url) { return getJSON(url).catch(function () { return null; }); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function count(name) { if (window.KomakiCount) window.KomakiCount('pubcom-gen/' + name); }
  function u(k) { return U[k] != null ? U[k] : ''; }
  function fill(t, o) { return String(t || '').replace(/\{([a-z]+)\}/g, function (m, k) { return o[k] != null ? o[k] : m; }); }
  function today() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function locale() {
    return lang === 'ja' ? 'ja-JP' : lang === 'es' ? 'es-419' : lang === 'th' ? 'th-TH-u-ca-gregory' : [lang, 'en-US'];
  }
  function fmtDate(iso, withDay) {
    var d = new Date(iso + 'T00:00:00');
    if (isNaN(d)) return iso || '';
    var o = {year: 'numeric', month: lang === 'ja' ? 'long' : 'short', day: 'numeric'};
    if (withDay) o.weekday = 'short';
    return d.toLocaleDateString(locale(), o);
  }
  function jaDate(iso) {
    var p = iso.split('-');
    return +p[0] + '年' + (+p[1]) + '月' + (+p[2]) + '日';
  }
  function daysLeft(iso) {
    return Math.round((new Date(iso + 'T00:00:00') - new Date(today() + 'T00:00:00')) / 86400000);
  }
  function shortTitle(t) { return String(t || '').replace(TAIL, ''); }

  /* ---------- 辞書を重ねる ---------- */
  function byKey(list) { var m = {}; (list || []).forEach(function (x) { m[x.k] = x; }); return m; }
  function merge() {
    var dicts = [LO, EN].filter(Boolean);
    U = Object.assign({}, JA.ui, EN ? EN.ui : {}, LO ? LO.ui : {});
    C = {};
    Object.keys(JA.common).forEach(function (g) {
      var others = dicts.map(function (d) { return byKey(d.common && d.common[g]); });
      C[g] = JA.common[g].map(function (x) {
        var lab = x.l;
        for (var i = 0; i < others.length; i++) { if (others[i][x.k]) { lab = others[i][x.k].l; break; } }
        return {k: x.k, l: lab, o: x.o || x.l};
      });
    });
  }
  // 表示言語の見出し・文型（「この文の意味」に使う）。無ければ en → ja
  function outLocal(k) {
    return (LO && LO.out && LO.out[k]) || (EN && EN.out && EN.out[k]) || JA.out[k] || '';
  }

  /* ---------- 箇所（案件ごとの中身） ---------- */
  function topicList() {
    var c = CASE[st.c], list = [];
    if (c) {
      var J = c.lang.ja, full = lang === 'ja' || lang === 'en';
      var mine = c.lang[lang] || c.lang.en || J, en = c.lang.en || J;
      list = c.base.map(function (b) {
        var j = J[b.k], m = mine[b.k] || en[b.k] || j, e = en[b.k] || j;
        return {
          k: b.k, p: b.p || '', l: m.l, o: j.l, d: m.d, src: b.src,
          // 小見出しは市の資料の見出しなので、日本語と英語だけを持つ（ほかの言語では英語を出し、日本語も並べる）
          sub: (b.sub || []).map(function (s) {
            return {k: s.k, p: s.p, o: j.sub[s.k], l: (m.sub && m.sub[s.k]) || (e.sub && e.sub[s.k]) || j.sub[s.k]};
          }),
          // 使える数字・問いは、訳のあるものだけを出す。言語を切り替える前に選んだものは、文から落とさない（show）
          n: (b.n || []).map(function (x) {
            var own = m.n && m.n[x.k];
            return {k: x.k, o: j.n[x.k], l: own || (e.n && e.n[x.k]) || j.n[x.k], show: !!(full || own)};
          }),
          ask: m.ask || [],
          // ほかの市の例：画面には表示言語の説明、意見文には出典つきの1文（say、日本語）
          ex: ((EXMAP[st.c] || {})[b.k] || []).map(function (id) {
            var x = EX[id]; if (!x) return null;
            var w = x.lang[lang] || x.lang.en;
            return {k: id, o: x.lang.ja.say, l: lang === 'ja' ? x.lang.ja.say : w.t, h: w.h, t: w.t, like: w.like || x.lang.en.like, diff: w.diff, src: x.src};
          }).filter(Boolean)
        };
      });
    } else {
      // 案件ごとの中身がまだ無い案件：箇所の名前だけ（あれば）
      var ja = (JA.cases || {})[st.c], others = [LO, EN].filter(Boolean).map(function (d) { return byKey(((d.cases || {})[st.c] || {}).topics); });
      list = ((ja && ja.topics) || []).map(function (x) {
        var lab = x.l;
        for (var i = 0; i < others.length; i++) { if (others[i][x.k]) { lab = others[i][x.k].l; break; } }
        return {k: x.k, p: x.p || '', l: lab, o: x.l, d: '', sub: [], n: [], ask: []};
      });
    }
    return list;
  }
  var _defs = null;
  function topicDefs() {
    if (!_defs) {
      _defs = topicList();
      _defs.push({k: '_all', p: '', l: u('topic_all'), o: JA.out.all, d: '', sub: [], n: [], ask: []});
      _defs.push({k: '_other', p: '', l: u('topic_other'), o: '', d: '', sub: [], n: [], ask: []});
    }
    return _defs;
  }
  function hasContent() { return topicDefs().length > 2; }
  function kOf(oid) { return oid.split('#')[0]; }
  function topicDef(oid) { var k = kOf(oid), l = topicDefs(); for (var i = 0; i < l.length; i++) if (l[i].k === k) return l[i]; return null; }
  function pick(g, k) { var l = C[g] || []; for (var i = 0; i < l.length; i++) if (l[i].k === k) return l[i]; return null; }
  function caseById(id) { for (var i = 0; i < cases.length; i++) if (cases[i].id === id) return cases[i]; return null; }

  /* ---------- 状態 ---------- */
  function fresh(caseId) {
    // edited＝手か AI で直した本文。from＝そのときの答えから作った本文（答えが変わったかを見る）
    return {c: caseId, order: [], t: {}, style: 'list', edited: null, by: '', from: '', tr: {}, qa: [], stray: [],
            read: {text: ''}};   // read＝自由に書いた文と、その読み取りの結果
  }
  function op(oid) {
    if (!st.t[oid]) st.t[oid] = {sub: '', stance: '', summary: '', reasons: {}, eg: {}, facts: {}, exs: {}, reasonFree: '',
                                 reqs: {}, reqFree: '', where: '', fix: '', fa: '', fb: ''};
    if (!st.t[oid].exs) st.t[oid].exs = {};   // 前の形の下書き
    return st.t[oid];
  }
  function sortOrder() {
    // 並びは一覧の順（読み手＝市の担当者が資料の順に読めるように）
    var defs = topicDefs().map(function (x) { return x.k; });
    st.order.sort(function (a, b) {
      return defs.indexOf(kOf(a)) - defs.indexOf(kOf(b)) || a.localeCompare(b);
    });
  }

  /* ---------- 意見文を組み立てる ---------- */
  var JP_CHAR = /[\u3040-\u30ff]/;          // ひらがな・カタカナ
  var HAN = /[\u4e00-\u9fff]/;
  // 自由に書いた文：端末内の翻訳があればそれを使う
  function ja(text) { var t = String(text || '').trim(); return st.tr[t] || t; }
  function lines(text) { return String(text || '').split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean); }
  function dot(s) { return /[。．.!！?？」』）)\u0964\u104b\u06d4\u061f]$/.test(s) ? s : s + '。'; }   // ネパール語・ミャンマー語・ウルドゥー語の文末の記号も
  function plainEnd(s) {   // 箇条書きの「〜ため。」を、文章では「〜考えます。」「〜あります。」に
    return s.replace(/考えるため。$/, '考えます。').replace(/あるため。$/, 'あります。');
  }
  function placeText(d, t, o) {
    if (kOf(d.k) === '_other') return (o ? ja(t.where) : t.where.trim());
    var s = null;
    d.sub.forEach(function (x) { if (x.k === t.sub) s = x; });
    var p = s ? s.p : d.p, name = o ? d.o : d.l;
    return name + (s ? (o ? '／' : ' / ') + (o ? s.o : s.l) : '') + (p ? (o ? '（' + p + '）' : ' (' + p + ')') : '');
  }
  function fixText(t, T, f) {
    if (!t.fix) return '';
    var a = f(t.fa), b = f(t.fb);
    if (FIX[t.fix].length === 2) {
      if (!b) return '';
      return fill(T('fix_' + t.fix + (a ? '' : '0')), {a: a, b: b});
    }
    if (!a && t.fix !== 'keep') return '';
    return fill(T('fix_' + t.fix + (a ? '' : '0')), {a: a});
  }
  // o=true なら提出する日本語、false なら表示言語での意味
  function compose(o) {
    var T = o ? function (k) { return JA.out[k] || ''; } : outLocal;
    var f = o ? ja : function (s) { return String(s || '').trim(); };
    var key = o ? 'o' : 'l', B = T('blank'), out = [];
    var sep = o || lang === 'zh' ? '、' : ', ';
    var at = C.attr.filter(function (x) { return who.attrs[x.k]; }).map(function (x) { return x[key]; });
    if (who.attrOther.trim()) at.push(f(who.attrOther));
    if (at.length) out.push(T('attr') + (o ? '：' : ': ') + at.join(sep));
    st.order.forEach(function (oid, i) {
      var d = topicDef(oid), t = op(oid);
      if (!d) return;
      var place = placeText(d, t, o) || B;
      var about = place;
      d.sub.forEach(function (x) { if (x.k === t.sub) about = x[key]; });
      if (about === place && d.k !== '_other') about = (o ? d.o : d.l).replace(/\s*[（(][^（）()]*[）)]$/, '');
      if (out.length) out.push('');
      out.push(fill(T('op'), {n: i + 1, h: fill(T('op_about'), {p: about})}));
      out.push(T('where') + place);
      var s = t.stance ? pick('stance', t.stance) : null;
      // 要旨：考え（賛成・反対など）と、この意見をひとことで言うと（書いた文から自動で入れたものか、手で書いたもの）
      var g = f(t.summary).replace(/\s*\n\s*/g, o ? '' : ' ');
      out.push(T('gist') + ([s ? s[key] : '', g && o ? dot(g) : g].filter(Boolean).join(o ? '' : ' — ') || B));
      var fx = fixText(t, T, f);
      if (fx) out.push(T('fix') + fx);

      var rs = [];
      d.n.forEach(function (x) { if (t.facts[x.k]) rs.push(x[key]); });
      (d.ex || []).forEach(function (x) { if (t.exs[x.k]) rs.push(x[key]); });
      C.reason.forEach(function (x) {
        if (!t.reasons[x.k]) return;
        var eg = f(t.eg[x.k]);
        var main = st.style === 'text' && o ? plainEnd(x[key]) : x[key];
        rs.push(main + (eg ? (o ? '' : ' ') + fill(T('eg'), {t: o ? dot(eg) : eg}) : ''));
      });
      var free = lines(f(t.reasonFree));
      if (st.style === 'text') {
        var para = rs.join(o ? '' : ' ');
        out.push(T('reason') + (para || free.length ? [para].concat(free.map(function (x) { return o ? dot(x) : x; })).filter(Boolean).join('\n') : B));
      } else {
        rs = rs.concat(free);
        out.push(T('reason') + (rs.length ? '' : B));
        rs.forEach(function (x) { out.push('・' + x); });
      }
      var rq = C.req.filter(function (x) { return t.reqs[x.k]; }).map(function (x) { return x[key]; }).concat(lines(f(t.reqFree)));
      if (rq.length) {
        if (st.style === 'text') out.push(T('req') + rq.map(function (x) { return o ? dot(x) : x; }).join(o ? '' : ' '));
        else { out.push(T('req')); rq.forEach(function (x) { out.push('・' + x); }); }
      }
    });
    return out.join('\n');
  }
  function body() { return st.edited != null ? st.edited : compose(true); }
  function head(withPersonal) {
    var O = JA.out, B = O.blank, it = caseById(st.c);
    var r = who.resid ? pick('resid', who.resid) : null;
    return [fill(O.title, {case: shortTitle(it ? it.title : '')}), '',
            O.date + '：' + jaDate(today()),
            O.addr + '：' + (withPersonal && who.addr.trim() ? who.addr.trim() : B),
            O.name + '：' + (withPersonal && who.name.trim() ? who.name.trim() : B),
            O.resid + '：' + (r ? r.o : B)].join('\n');
  }

  /* ---------- 出す前の点検（この端末の中で計算する） ---------- */
  function foreignLeft() {   // 日本語になっていない自由記載
    if (lang === 'ja') return [];
    var out = [];
    function add(s) {
      var t = String(s || '').trim();
      if (!t || st.tr[t] || out.indexOf(t) >= 0) return;
      if (JP_CHAR.test(t)) return;
      if (lang !== 'zh' && HAN.test(t) && !/[A-Za-z\u00c0-\u024f]{3}/.test(t)) return;
      if (t.toLowerCase() === t.toUpperCase() && !/[\u0300-\u1fff\u3400-\ud7ff]/.test(t)) return;   // 文字を含まない（数字・記号だけ）
      out.push(t);
    }
    add(who.attrOther);
    st.order.forEach(function (oid) {
      var t = op(oid);
      [t.summary, t.where, t.reasonFree, t.reqFree].forEach(add);
      if (t.fix) FIX[t.fix].forEach(function (x) { add(t['f' + x]); });
      Object.keys(t.eg).forEach(function (k) { if (t.reasons[k]) add(t.eg[k]); });
    });
    return out;
  }
  // 電話番号（0 で始まり、数字が10〜11桁）。年度の範囲や金額を拾わないよう、前後に数字が続くものは外す
  function hasPhone(text) {
    var re = /(^|[^\d])(0\d{1,4}[-‐−ー( ]?\d{1,4}[-‐−ー) ]?\d{3,4})(?!\d)/g, m;
    while ((m = re.exec(text))) {
      var n = m[2].replace(/\D/g, '').length;
      if (n === 10 || n === 11) return true;
      re.lastIndex = m.index + m[1].length + 1;
    }
    return false;
  }
  // 読者が書いた部分だけ（箇所の名前や、案から選んだ数字の文は除く）
  function ownText() {
    var s = st.edited != null ? st.edited : '';
    st.order.forEach(function (oid) {
      var t = op(oid), d = topicDef(oid);
      if (st.edited != null) {
        if (d) [d.o].concat(d.sub.map(function (x) { return x.o; }), d.n.map(function (x) { return x.o; }), (d.ex || []).map(function (x) { return x.o; })).forEach(function (x) { if (x) s = s.split(x).join(''); });
        return;
      }
      s += '\n' + [t.where, t.summary, t.reasonFree, t.reqFree, t.fix ? t.fa + '\n' + t.fb : ''].concat(Object.keys(t.eg).map(function (k) { return t.reasons[k] ? t.eg[k] : ''; })).map(ja).join('\n');
    });
    return s;
  }
  function checks() {
    var out = [], text = body();
    function add(lv, msg) { out.push({lv: lv, msg: msg}); }
    if (!st.order.length) add('ng', u('pick_topic'));
    if (!who.addr.trim() || !who.name.trim()) add('ng', u('need_name'));
    if (!who.resid) add('warn', u('ck_resid'));
    st.order.forEach(function (oid, i) {
      var t = op(oid), d = topicDef(oid), n = {n: i + 1};
      if (st.edited != null) return;   // 手で直した文は、答えの欄からは判断しない
      if (d && d.k === '_other' && !t.where.trim()) add('ng', fill(u('ck_where'), n));
      if (!t.stance) add(t.summary.trim() ? 'warn' : 'ng', fill(u(t.summary.trim() ? 'ck_stance' : 'ck_gist'), n));
      var chosen = Object.keys(t.reasons).some(function (k) { return t.reasons[k]; }) || Object.keys(t.facts).some(function (k) { return t.facts[k]; }) || Object.keys(t.exs).some(function (k) { return t.exs[k]; });
      var eg = Object.keys(t.eg).some(function (k) { return t.reasons[k] && t.eg[k].trim(); });
      if (!chosen && !t.reasonFree.trim() && t.stance !== 'ask') add('ng', fill(u('ck_reason'), n));
      else if (!t.summary.trim() && !t.reasonFree.trim() && !t.reqFree.trim() && !eg && !(t.fix && (t.fa.trim() || t.fb.trim()))) add('warn', fill(u('ck_own'), n));
    });
    var plain = text.normalize('NFKC');   // 全角の数字・記号も同じように見る
    var nm = who.name.normalize('NFKC').replace(/\s/g, ''), flat = plain.replace(/\s/g, '');
    if (hasPhone(plain) || /[\w.+-]+@[\w-]+\.[\w.]+/.test(plain) || (nm.length >= 2 && flat.indexOf(nm) >= 0)) add('ng', u('ck_private'));
    var lost = (st.stray || []).filter(function (n) { return numbers(plain).indexOf(n) >= 0; });
    if (st.edited != null && lost.length) add('warn', fill(u('ck_ainum'), {n: lost.slice(0, 6).join(', ')}));
    if (/修繕|補修|雨漏り|草刈り|草むしり|街灯|電球|落ち葉|陥没|故障|壊れて/.test(ownText())) add('warn', u('ck_repair'));
    if (foreignLeft().length) add('warn', u('ck_lang'));
    var len = text.replace(/\s/g, '').length;
    if (len > LONG) add('warn', fill(u('ck_long'), {n: len}));
    return out;
  }

  /* ---------- 画面の部品 ---------- */
  function stepBox(n, title) {
    var box = el('div', 'pcg-step');
    var h = el('h3', 'pcg-step-h');
    h.appendChild(el('span', 'pcg-step-n', String(n)));
    h.appendChild(document.createTextNode(title));
    box.appendChild(h);
    return box;
  }
  var uid = 0;
  function choice(type, name, label, checked, onChange) {
    var id = 'pcg-' + (++uid);
    var w = el('label', 'pcg-choice');
    w.setAttribute('for', id);
    var i = el('input');
    i.type = type; i.name = name; i.id = id; i.checked = !!checked;
    i.addEventListener('change', function () { onChange(i.checked); });
    w.appendChild(i);
    w.appendChild(el('span', null, label));
    return w;
  }
  function field(label, value, onInput, opts) {
    opts = opts || {};
    var id = 'pcg-' + (++uid);
    var w = el('div', 'pcg-field');
    var l = el('label', 'pcg-label', label);
    l.setAttribute('for', id);
    var i = el(opts.multi ? 'textarea' : 'input');
    i.id = id;
    i.setAttribute('dir', 'auto');
    if (!opts.multi) i.type = opts.type || 'text';
    if (opts.multi) i.rows = opts.rows || 3;
    if (opts.ph) i.placeholder = opts.ph;
    if (opts.auto) i.setAttribute('autocomplete', opts.auto);
    i.value = value || '';
    i.addEventListener('input', function () { onInput(i.value); });
    w.appendChild(l);
    w.appendChild(i);
    return w;
  }
  function group(legend, nodes, cls) {
    var f = el('fieldset', 'pcg-group' + (cls ? ' ' + cls : ''));
    f.appendChild(el('legend', 'pcg-legend', legend));
    var wrap = el('div', 'pcg-choices');
    nodes.forEach(function (n) { wrap.appendChild(n); });
    f.appendChild(wrap);
    return f;
  }
  function button(cls, label, onClick) {
    var b = el('button', cls, label);
    b.type = 'button';
    b.addEventListener('click', function () { onClick(b); });
    return b;
  }

  // 案件のページ（市。計画案の資料・意見提出用紙・フォームがある）へのリンク。url は pubcom.json の自動生成の値だけ
  function caseLink(it, cls) {
    if (!it || !it.url) return null;
    var a = el('a', cls || 'pcg-case-link', u('case_open') + ' →');
    a.href = window.KomakiSafeUrl ? window.KomakiSafeUrl(it.url) : it.url;
    a.target = '_blank'; a.rel = 'noopener';
    return a;
  }

  /* ---------- 手順1：案件 ---------- */
  function openCases() {
    var now = today();
    return cases.filter(function (c) { return c.start <= now && c.end >= now; });
  }
  function choose(id) {
    flushDraft();   // 切り替える直前に書いた分も残す
    if (st && st.c) stash[st.c] = st;
    st = stash[id] || (draftOn && openDraft(id)) || fresh(id);   // 下書きのある案件は、その続きから
    _defs = null;
    if (CASE[id] !== undefined) { fitKeys(); render(); return; }
    loadCase(id).then(function () {
      if (st.c !== id) return;
      _defs = null; fitKeys();
      var go = wantTopic; wantTopic = '';
      if (go && kOf(go) === go && topicDef(go) && st.order.indexOf(go) < 0) { st.order.push(go); sortOrder(); }
      render();
      if (go && st.order.indexOf(go) >= 0 && eachBox) eachBox.scrollIntoView();
    });
  }
  function loadCase(id) {
    if (CASE[id] !== undefined) return Promise.resolve();
    return Promise.all([soft('./data/pubcom_gen/cases/' + id + '.json'),
                        EXMAP[id] && !Object.keys(EX).length ? soft('./data/pubcom_examples.json') : null]).then(function (r) {
      var d = r[0];
      CASE[id] = d && d.base && d.lang && d.lang.ja ? d : null;
      ((r[1] && r[1].ex) || []).forEach(function (x) { EX[x.id] = x; });
    });
  }
  // 下書きを残したあとで箇所の一覧が変わったとき：無くなった箇所に書いた意見は「その他の箇所」に移し、文を失わない
  function fitKeys() {
    var names = st.names || {};
    // 無くなった箇所があれば、読み取りの結果は捨てて書いた文だけ残す（意見に入れた文は、下でそのまま残る）
    if (hasRead() && st.read.at.some(function (a) { return a.some(function (k) { return k !== '_skip' && !topicDef(k); }); })) st.read = {text: st.read.text};
    st.order = st.order.map(function (oid) {
      if (topicDef(oid)) return oid;
      var t = op(oid), n = 1, id = '_other';
      while (st.t[id] && st.order.indexOf(id) >= 0) id = '_other#' + (++n);
      delete st.t[oid];
      t.where = t.where || names[oid] || ''; t.sub = ''; t.facts = {}; t.exs = {};
      st.t[id] = t;
      st.order.push(id);   // 次に空いている番号を探すための目印。下で重なりを除く
      return id;
    }).filter(function (x, i, a) { return a.indexOf(x) === i; });
    sortOrder();
  }
  function renderCase() {
    var box = stepBox(1, u('step_case'));
    var open = openCases();
    if (!open.length) {
      box.appendChild(el('p', 'pcg-empty', u('case_none')));
      return box;
    }
    var list = el('div', 'pcg-cases');
    open.forEach(function (c) {   // 選べるのは募集中の案件だけ（終わった案件・これからの案件は community.html#pubcom の一覧で）
      var card = el('div', 'pcg-case' + (st.c === c.id ? ' is-on' : ''));
      var w = choice('radio', 'pcg-case', '', st.c === c.id, function () { count('case'); choose(c.id); });
      // 日本語では短い題名を出し、ほかの言語では data/headline_i18n.json の訳（キーは正式な題名）に置き換える
      var span = w.querySelector('span');
      var tt = el('span', 'pcg-case-title', shortTitle(c.title));
      tt.setAttribute('data-hl', c.title || '');
      span.appendChild(tt);
      card.appendChild(w);
      var meta = el('div', 'pcg-case-meta');
      meta.appendChild(el('span', null, u('case_period') + ' ' + fmtDate(c.start) + ' – ' + fmtDate(c.end)));
      if (c.dept) {
        var dp = el('span', null, u('case_dept') + ' ');
        var dj = el('span', null, c.dept); dj.setAttribute('lang', 'ja'); dj.setAttribute('translate', 'no');
        dp.appendChild(dj);
        meta.appendChild(dp);
      }
      var ln = caseLink(c, 'pcg-case-link pcg-case-link--card');
      if (ln) meta.appendChild(ln);
      card.appendChild(meta);
      // 当サイトの要約ページ（pubcom/<ID>.html、2026-12-06）がある案件だけ。期間・担当の行とは別の行に置く
      if (SUMMARY[c.id] && /^\d+$/.test(c.id)) {
        var act = el('div', 'pcg-case-actions');
        var sm = el('a', 'pcg-case-summary', u('case_summary') + ' →');
        sm.href = 'pubcom/' + c.id + '.html';
        act.appendChild(sm);
        card.appendChild(act);
      }
      list.appendChild(card);
    });
    box.appendChild(list);
    if (window.KomakiHeadline) window.KomakiHeadline.apply(list);
    return box;
  }

  /* ---------- 手順2：あなたについて ---------- */
  function renderWho() {
    var box = stepBox(2, u('step_who'));
    box.appendChild(group(u('resid_q'), C.resid.map(function (x) {
      return choice('radio', 'pcg-resid', x.l, who.resid === x.k, function () { who.resid = x.k; update(); });
    })));
    box.appendChild(group(u('attr_q'), C.attr.map(function (x) {
      return choice('checkbox', 'pcg-attr', x.l, who.attrs[x.k], function (on) { who.attrs[x.k] = on; update(); });
    })));
    box.appendChild(field(u('attr_other'), who.attrOther, function (v) { who.attrOther = v; update(); }));
    return box;
  }

  /* ---------- 書いた文から箇所を選ぶ（2026-12-28 ユーザー指示。読み取りは js/pubcom-read.js） ---------- */
  // st.read＝{text: 書いた文, s: [1文ずつ], at: [文ごとの行き先の箇所。[]＝まだ決まらない、['_skip']＝使わない], c: [文ごとの候補],
  //           w: [求める文か], l: 読み取ったときの言語, weak: [たぶん], pick: {箇所: {sub, stance, reasons, reqs}}, fixed: {文: 手で選んだ行き先}, auto: {意見: 自動で入れたもの}}
  // 文は一字も変えない。自動で入れたものは auto に覚えておき、手で直したところ（hand）には二度と触らない。
  var READ_DIR = './data/pubcom_gen/read/', TABLE_WAIT = 12000;
  var readKit = {}, readCue = {}, readModel = {}, readBack = {}, freeBox = null, freeBusy = false, freeOpen = -1;
  function rd() { if (!st.read) st.read = {text: ''}; return st.read; }
  function hasRead() { return !!(st.read && st.read.s); }
  // 書いた文の言語。ひらがな・カタカナがあれば日本語、なければ画面の言語。読み取ったあとは、読み取ったときの言語のまま（控えを別の言語で開いたとき）
  function textLang() {
    var r = rd();
    return r.s && r.text === r.src ? r.l || 'ja' : window.KomakiPubcomRead.langOf(r.text, lang);
  }
  function sentences() { var l = textLang(), s = window.KomakiPubcomRead.split(rd().text, l); s.l = l; return s; }
  // 読み取りに使うもの（日本語は辞書と言葉の近さの表、ほかの言語はその言語の辞書）。書きはじめたときに読み込みを始める。表が読めなければ辞書だけで読む
  var ALSO_EN = /^(ko|zh|tl|ne|ur|my|th)$/;   // 英語の言葉をまぜて書く人が多い言語・文字が違って紛れない言語は、英語の辞書も当てる
  function loadKit(l) {
    if (!readKit[l]) {
      var save = navigator.connection && navigator.connection.saveData;
      var table = save || l !== 'ja' ? null : Promise.race([
        fetch(READ_DIR + 'near-ja.bin').then(function (r) { return r.ok ? r.arrayBuffer() : null; }).then(function (b) { return b && window.KomakiPubcomRead.openTable(b); }).catch(function () { return null; }),
        new Promise(function (ok) { setTimeout(ok, TABLE_WAIT, null); })]);
      readKit[l] = Promise.all([getJSON(READ_DIR + 'ja.json'), table, l === 'ja' ? null : getJSON(READ_DIR + l + '.json'),
                                ALSO_EN.test(l) ? getJSON(READ_DIR + 'en.json').catch(function () { return null; }) : null]).then(function (r) {
        var own = r[2] && Object.assign({}, r[2], r[3] ? {en: r[3]} : {});
        readCue[l] = window.KomakiPubcomRead.cues(own || r[0]);
        return {dict: r[0], table: r[1], own: own};
      });
      readKit[l].catch(function () { delete readKit[l]; });
    }
    return readKit[l];
  }
  function planFile(f) {
    if (!/^[\w.-]+\.txt$/.test(f)) return Promise.resolve('');
    PLAN[f] = PLAN[f] || fetch(PLAN_DIR + f).then(function (r) { return r.ok ? r.text() : ''; }).catch(function () { return ''; });
    return PLAN[f].then(function (t) { return t.split('\n---\n').slice(1).join('\n---\n') || t; });
  }
  function loadModel(id, l) {
    var m = id + l;
    if (!readModel[m]) {
      readModel[m] = Promise.all([loadKit(l)].concat(CASE[id].base.map(function (b) {
        return b.src ? planFile(b.src.f).then(function (t) { return excerpt(t, b.src.from, b.src.to); }) : '';
      }))).then(function (r) {
        var src = {};
        CASE[id].base.forEach(function (b, i) { src[b.k] = r[i + 1]; });
        return window.KomakiPubcomRead.prepare(CASE[id], src, r[0].dict, r[0].table, r[0].own);
      });
      readModel[m].catch(function () { delete readModel[m]; });
    }
    return readModel[m];
  }
  function readHere(target, sents) {   // 端末の中で読み取る。返す形は AI の返事と同じ
    if (!CASE[target.c]) {
      return loadKit(sents.l).then(function () {
        var all = sents.map(function (x, i) { return i; });
        return {ops: [Object.assign({k: '_all'}, window.KomakiPubcomRead.choices(readCue[sents.l], all, sents))], rest: []};
      });
    }
    return loadModel(target.c, sents.l).then(function (m) { return window.KomakiPubcomRead.read(m, sents); });
  }
  function readCtx(sents) {
    var keys = function (g) { return C[g].map(function (x) { return x.k; }); };
    return {n: sents.length, topics: topicDefs().map(function (d) { return {k: d.k, sub: d.sub.map(function (s) { return s.k; })}; }),
            stance: keys('stance'), reasons: keys('reason'), reqs: keys('req'), sents: sents, lang: sents.l};
  }
  function setRead(sents, raw) {   // 読み取りの結果を st.read に入れて、意見に反映する
    var r = rd(), res = window.KomakiPubcomRead.clean(raw, readCtx(sents)), fixed = r.fixed || {};
    readBack[st.c] = {before: JSON.stringify({order: st.order, t: st.t, read: r})};
    r.s = sents.slice(); r.l = sents.l; r.fixed = fixed; r.auto = r.auto || {}; r.src = r.text; r.pick = {};
    r.at = sents.map(function () { return []; });
    r.w = r.at.map(function () { return false; }); r.weak = r.w.slice();
    res.ops.forEach(function (o) {
      r.pick[o.k] = {sub: o.sub, stance: o.stance, reasons: o.reasons, reqs: o.reqs, gist: o.gist, by: raw.ai && o.gist ? 'ai' : ''};
      o.s.concat(o.w).forEach(function (i) { r.at[i] = r.at[i].concat(o.k); });
      o.w.forEach(function (i) { r.w[i] = true; });
      o.weak.forEach(function (i) { r.weak[i] = true; });
    });
    r.c = res.cand;
    sents.forEach(function (s, i) {   // 前に手で選んだ行き先は、読み直しても変えない
      var f = Object.prototype.hasOwnProperty.call(fixed, s) ? fixed[s] : null;
      if (f && (f === '_skip' || topicDef(f)) && (r.at[i].length !== 1 || r.at[i][0] !== f)) { r.at[i].concat(f).forEach(function (k) { delete r.pick[k]; }); r.at[i] = [f]; }
      if (f) r.weak[i] = false;
    });
    freeOpen = -1;
    syncRead();
    readBack[st.c].after = JSON.stringify({order: st.order, t: st.t});
  }
  function pickFor(k, mine) {
    var r = rd();
    if (!r.pick[k]) {   // 手で動かした箇所は、入っている文から選び直す
      var cue = readCue[r.l || 'ja'], x = cue ? window.KomakiPubcomRead.choices(cue, mine, r.s) : {stance: '', reasons: [], reqs: [], gist: ''};
      r.pick[k] = {sub: '', stance: x.stance, reasons: x.reasons, reqs: x.reqs, gist: x.gist, by: ''};
    }
    var p = r.pick[k];
    var c = readCue[r.l || 'ja'];
    if (!p.gist && !p.none && c) {   // 要旨の無い AI の返事や、前の形の控え：書いた文から作る。作れなければ none（もう試さない）
      p.gist = window.KomakiPubcomRead.gist(c, mine, r.s);
      p.by = ''; p.none = !p.gist;
    }
    return p;
  }
  /* ----- 要旨（この意見をひとことで言うと）。t.summary に入れ、自動で入れたものは t.gist に覚える。t.gistBy＝'ai'（AI が書いた） ----- */
  // 自動で入れたもの（まだ手で直していない）だけを、文が変わったときに作り直す
  function gistAuto(t) { return typeof t.gist === 'string' && t.summary === t.gist; }
  function setGist(t, g, by) { t.summary = t.gist = g || ''; t.gistBy = t.gist ? by || '' : ''; }
  function loadCue(l) {   // 要旨と項目の手がかりだけを読む（言葉の近さの表は要らない）
    if (readCue[l]) return Promise.resolve(readCue[l]);
    return getJSON(READ_DIR + l + '.json').then(function (d) { return (readCue[l] = readCue[l] || window.KomakiPubcomRead.cues(d)); });
  }
  function opTexts(t) {   // 手順4でその意見に書いてある文（理由の例・理由・求めること）
    return Object.keys(t.eg).map(function (k) { return t.reasons[k] ? t.eg[k] : ''; }).concat(t.reasonFree, t.reqFree).filter(function (x) { return x.trim(); }).join('\n');
  }
  function textGist(t) {   // いま書いてある文から作る。手がかりをまだ読んでいなければ null
    var R = window.KomakiPubcomRead, text = opTexts(t), l = R.langOf(text, lang), cue = readCue[l];
    if (!cue) return null;
    var list = R.split(text, l);
    return R.gist(cue, list.map(function (x, i) { return i; }), list);
  }
  function makeGist(t, done) {   // 手がかりを読んでから作る。読めなければ null
    loadCue(window.KomakiPubcomRead.langOf(opTexts(t), lang)).then(function () { done(textGist(t) || ''); }, function () { done(null); });
  }
  function joinRead(list) {   // 続いている文は1行に、離れた文は行を分ける（意見文では1行が1つの箇条書きになる）
    var r = rd(), out = '', gap = /^(ja|zh)$/.test(r.l || 'ja') ? '' : ' ';
    list.forEach(function (i, n) { out += (n ? (list[n - 1] === i - 1 ? gap : '\n') : '') + r.s[i]; });
    return out;
  }
  function syncRead() {
    var r = rd(), by = {};
    r.at.forEach(function (a, i) { a.forEach(function (k) { if (k !== '_skip') (by[k] = by[k] || []).push(i); }); });
    Object.keys(r.auto).forEach(function (oid) { if (!by[kOf(oid)]) by[kOf(oid)] = []; });
    Object.keys(by).forEach(function (k) {
      if (!topicDef(k)) return;
      var mine = by[k], oid = Object.keys(r.auto).filter(function (x) { return kOf(x) === k; })[0] || st.order.filter(function (x) { return kOf(x) === k; })[0] || k;
      var a = r.auto[oid] = r.auto[oid] || {had: {reasonFree: [], reqFree: []}, text: {reasonFree: '', reqFree: ''}, sub: '', stance: '', reasons: [], reqs: [], hand: {}};
      var t = op(oid), p = mine.length ? pickFor(k, mine) : {sub: '', stance: '', reasons: [], reqs: [], gist: ''};
      ['reasonFree', 'reqFree'].forEach(function (f) {
        var list = mine.filter(function (i) { return r.w[i] === (f === 'reqFree'); }), want = list.map(function (i) { return r.s[i]; }), text = joinRead(list);
        if (t[f] === a.text[f]) t[f] = a.text[f] = text;   // 手で触っていない
        else {   // 手で直した欄：外した文だけを消し、新しく来た文だけを足す
          a.had[f].forEach(function (s) { if (want.indexOf(s) < 0) t[f] = t[f].split(s).join('').replace(/\n{2,}/g, '\n').trim(); });
          want.forEach(function (s) { if (a.had[f].indexOf(s) < 0 && t[f].indexOf(s) < 0) t[f] += (t[f].trim() ? '\n' : '') + s; });
        }
        a.had[f] = want;
      });
      if (gistAuto(t) || (t.gist == null && !t.summary.trim())) {   // 要旨：理由や求めることを手で直してあれば、いま書いてある文から作る
        var edited = t.reasonFree !== a.text.reasonFree || t.reqFree !== a.text.reqFree, g = edited ? textGist(t) : null;
        if (g == null) setGist(t, mine.length ? p.gist : '', p.by); else if (t.gistBy !== 'ai') setGist(t, g);
      }
      ['sub', 'stance'].forEach(function (f) {
        if (a.hand[f] || (t[f] && t[f] !== a[f])) return;
        t[f] = a[f] = p[f] || '';
      });
      ['reasons', 'reqs'].forEach(function (g) {
        a[g].forEach(function (x) { if (p[g].indexOf(x) < 0) delete t[g][x]; });
        a[g] = p[g].filter(function (x) { if (a.hand[g + x] || (t[g][x] && a[g].indexOf(x) < 0)) return false; t[g][x] = true; return true; });
      });
      if (mine.length) { if (st.order.indexOf(oid) < 0) st.order.push(oid); }
      else {
        delete r.auto[oid];
        if (blankOp(t)) { st.order = st.order.filter(function (x) { return x !== oid; }); delete st.t[oid]; }
      }
    });
    sortOrder();
  }
  function blankOp(t) {
    var on = function (o) { return Object.keys(o || {}).some(function (k) { return o[k]; }); };
    return !(t.summary || t.reasonFree.trim() || t.reqFree.trim() || t.where || t.fix || t.stance || t.sub || on(t.reasons) || on(t.reqs) || on(t.facts) || on(t.exs));
  }
  // 自動で選んだものか（「書いた文から」の印を付けるか）
  function isAuto(oid, f, key) {
    var a = st.read && st.read.auto && st.read.auto[oid], t = st.t[oid];
    if (!a || !t) return false;
    if (f === 'reasonFree' || f === 'reqFree') return !!a.text[f] && t[f] === a.text[f];
    return key ? a[f].indexOf(key) >= 0 && !!t[f][key] : !!a[f] && t[f] === a[f];
  }
  function byHand(oid, f, key, node) {   // 手で直した：印を消し、これから先の読み直しでも触らない
    var a = st.read && st.read.auto && st.read.auto[oid];
    if (!a) return;
    if (f !== 'reasonFree' && f !== 'reqFree') a.hand[f + (key || '')] = true;
    if (key) a[f] = a[f].filter(function (x) { return x !== key; }); else if (f === 'sub' || f === 'stance') a[f] = '';
    if (node) Array.prototype.forEach.call(node.querySelectorAll('.pcg-auto'), function (m) { m.remove(); });
  }
  function autoMark(node, oid, f, key) {
    if (isAuto(oid, f, key)) node.appendChild(el('span', 'pcg-auto', u('free_mark')));
    return node;
  }
  function placeRead(i, k) {   // 1文の行き先を手で決める
    var r = rd();
    r.at[i].concat(k).forEach(function (x) { delete r.pick[x]; });
    r.c[i] = r.at[i].filter(function (x) { return x !== '_skip'; }).concat(r.c[i]).filter(function (x, n, a) { return x !== k && a.indexOf(x) === n; }).slice(0, 3);
    r.at[i] = [k]; r.weak[i] = false; r.fixed[r.s[i]] = k;
    freeOpen = -1;
    redrawRead(i);
  }
  function releaseTopic(k) {   // 箇所を外したとき：入っていた文は捨てずに「行き先を選ぶ」に戻す
    if (!hasRead()) return;
    var r = rd();
    r.at.forEach(function (a, i) {
      if (a.indexOf(k) < 0) return;
      r.at[i] = a.filter(function (x) { return x !== k; });
      if (!r.at[i].length) { r.c[i] = [k].concat(r.c[i].filter(function (x) { return x !== k; })).slice(0, 3); delete r.fixed[r.s[i]]; }
    });
    delete r.pick[k];
    Object.keys(r.auto).forEach(function (oid) { if (kOf(oid) === k) delete r.auto[oid]; });
  }
  function redrawRead(from) {
    var l = rd().l || 'ja';
    if (readCue[l] === undefined) {   // 控えから開き直した直後：手がかりの辞書を読んでから。読めなければ項目は選ばずに文だけ動かす
      var target = st, go = function () { if (target === st) redrawRead(from); };
      loadCue(l).then(go, function () { readCue[l] = null; go(); });
      return;
    }
    var pos = freeBox ? freeBox.getBoundingClientRect().top : 0;
    syncRead();
    renderTopics(); renderEach(); update();
    if (freeBox && pos < 0) window.scrollBy(0, freeBox.getBoundingClientRect().top - pos);
    if (from == null || !freeBox) return;
    var r = rd(), next = -1;   // 続けて選べるように、次の「行き先を選ぶ」文へ
    for (var i = 0; i < r.at.length && next < 0; i++) if (!r.at[i].length) next = i;
    var f = freeBox.querySelector(next >= 0 ? '[data-n="' + next + '"] button' : '.pcg-free-res-h');
    if (f) f.focus({preventScroll: next < 0});
  }
  function runRead(btn) {
    var target = st, sents = sentences();
    if (!sents.length) { freeSay(u('free_empty')); freeBox.querySelector('textarea').focus(); return; }
    if (freeBusy) return;
    freeBusy = true; btn.disabled = true;
    freeSay(u('free_busy'));
    count('read');
    readHere(target, sents).then(function (raw) {
      freeBusy = false; btn.disabled = false;
      if (target !== st) return;
      setRead(sents, raw);
      renderTopics(); renderEach(); update();
      var h = freeBox.querySelector('.pcg-free-res-h');
      if (h) { h.focus({preventScroll: true}); h.scrollIntoView({block: 'nearest'}); }
    }).catch(function () {
      freeBusy = false; btn.disabled = false;
      if (target === st) freeSay(u('free_err'));
    });
  }
  function undoRead() {
    var b = readBack[st.c];
    if (!b) return;
    if (JSON.stringify({order: st.order, t: st.t}) !== b.after && !window.confirm(u('free_confirm'))) return;
    var old = JSON.parse(b.before), text = rd().text;
    st.order = old.order; st.t = old.t; st.read = old.read; st.read.text = text;
    delete readBack[st.c];
    renderTopics(); renderEach(); update();
    freeBox.querySelector('textarea').focus();
  }
  function freeSay(t) { var p = freeBox && freeBox.querySelector('.pcg-free-msg'); if (p) p.textContent = t; }
  function topicName(k) { var d = topicDef(k); return d ? d.l : ''; }
  function chooser(i, cand) {   // 行き先を選ぶ：候補・ほかの箇所・使わない
    var w = el('div', 'pcg-free-to'), now = rd().at[i];
    cand.filter(function (k) { return topicDef(k) && now.indexOf(k) < 0; }).forEach(function (k) {
      w.appendChild(button('pcg-chip', topicName(k), function () { placeRead(i, k); }));
    });
    var sel = el('select', 'pcg-select');
    sel.setAttribute('aria-label', u('free_pick'));
    sel.appendChild(el('option', null, u('free_pick'))).value = '';
    topicDefs().forEach(function (d) { if (now.indexOf(d.k) < 0) sel.appendChild(el('option', null, d.l)).value = d.k; });
    sel.addEventListener('change', function () { if (sel.value) placeRead(i, sel.value); });
    w.appendChild(sel);
    w.appendChild(button('pcg-reset', u('free_skip'), function () { placeRead(i, '_skip'); }));
    return w;
  }
  function readRow(i, tag) {
    var li = el(tag || 'li', 'pcg-free-s'), r = rd();
    li.setAttribute('data-n', i);
    var q = el('span', 'pcg-free-q', r.s[i]);
    q.setAttribute('dir', 'auto');
    li.appendChild(q);
    return li;
  }
  function renderRead(box) {   // 読み取りの結果
    var r = rd(), left = [], skip = [], by = {};
    r.at.forEach(function (a, i) {
      if (!a.length) left.push(i);
      a.forEach(function (k) { if (k === '_skip') skip.push(i); else (by[k] = by[k] || []).push(i); });
    });
    var w = el('div', 'pcg-free-res'), h = el('p', 'pcg-info-h pcg-free-res-h', u('free_res_h'));
    h.tabIndex = -1;
    w.appendChild(h);
    w.appendChild(el('p', 'pcg-note', u(hasContent() ? 'free_res' : 'free_res_all')));
    if (left.length) {
      var ask = el('div', 'pcg-free-ask');
      ask.appendChild(el('p', 'pcg-label', fill(u('free_ask_h'), {n: left.length})));
      var ul = el('ul', 'pcg-free-list');
      left.forEach(function (i) { var li = readRow(i); li.appendChild(chooser(i, r.c[i])); ul.appendChild(li); });
      ask.appendChild(ul);
      w.appendChild(ask);
    }
    topicDefs().forEach(function (d) {
      if (!by[d.k]) return;
      var g = el('div', 'pcg-free-k'), ul = el('ul', 'pcg-free-list');
      g.appendChild(el('p', 'pcg-label', d.l));
      by[d.k].forEach(function (i) {
        var li = readRow(i);
        if (r.weak[i]) li.appendChild(el('span', 'pcg-auto', u('free_weak')));
        var bar = el('span', 'pcg-free-bar');
        var mv = button('pcg-reset', u('free_move'), function () { freeOpen = freeOpen === i ? -1 : i; renderTopics(); var f = freeBox.querySelector('[data-n="' + i + '"] ' + (freeOpen === i ? '.pcg-free-to button, .pcg-free-to select' : 'button')); if (f) f.focus(); });
        mv.setAttribute('aria-expanded', String(freeOpen === i));
        bar.appendChild(mv);
        bar.appendChild(button('pcg-reset', u('free_drop'), function () { placeRead(i, '_skip'); }));
        li.appendChild(bar);
        if (freeOpen === i) li.appendChild(chooser(i, r.c[i]));
        ul.appendChild(li);
      });
      g.appendChild(ul);
      w.appendChild(g);
    });
    if (skip.length) {
      var de = el('details', 'pcg-free-skip'), us = el('ul', 'pcg-free-list');
      de.appendChild(el('summary', null, fill(u('free_skip_h'), {n: skip.length})));
      skip.forEach(function (i) {
        var li = readRow(i);
        li.appendChild(button('pcg-reset', u('free_unskip'), function () { r.at[i] = []; delete r.fixed[r.s[i]]; redrawRead(i); }));
        us.appendChild(li);
      });
      de.appendChild(us);
      w.appendChild(de);
    }
    renderReadAi(w);
    if (Object.keys(by).length) {
      var go = el('a', 'pcg-free-go', fill(u('free_done'), {n: Object.keys(by).length}) + ' ↓');
      go.href = '#pcg-each';
      go.addEventListener('click', function (e) { e.preventDefault(); eachBox.scrollIntoView(); eachBox.focus({preventScroll: true}); });
      w.appendChild(go);
    }
    box.appendChild(w);
  }
  function renderFree() {
    if (!window.KomakiPubcomRead) return null;
    var r = rd(), box = el('div', 'pcg-free');
    freeBox = box;
    var f = field(u('free_h'), r.text, function (v) {
      r = rd(); r.text = v;
      if (v.trim()) loadKit(textLang()).catch(function () {});
      freeSay(hasRead() && v !== r.src ? u('free_stale') : '');
      saveDraft();
    }, {multi: true, rows: 7, ph: u('free_ph')});
    var note = el('p', 'pcg-note', u('free_note'));
    f.insertBefore(note, f.lastChild);
    box.appendChild(f);
    var bar = el('div', 'pcg-bar');
    bar.appendChild(button('btn pcg-free-run', u(hasRead() ? 'free_again' : 'free_go'), runRead));
    if (readBack[st.c]) bar.appendChild(button('pcg-reset', u('free_back'), undoRead));
    box.appendChild(bar);
    var msg = el('p', 'pcg-note pcg-free-msg', hasRead() && r.text !== r.src ? u('free_stale') : '');
    msg.setAttribute('aria-live', 'polite');
    box.appendChild(msg);
    box.appendChild(el('p', 'pcg-note', u('free_private')));
    if (hasRead()) renderRead(box);
    return box;
  }

  /* ----- AI で読み取る（選んだ人だけ。返してもらうのは文の番号と選択肢の記号と、意見ごとの短い要旨だけ） ----- */
  // 3通り：①ブラウザに入っている AI（LanguageModel。文は端末の外に出ない）②依頼文を自分の AI に貼り、返事を貼り戻す ③自分の API キー
  var NANO_OPT = {expectedInputs: [{type: 'text', languages: lang === 'ja' ? ['ja'] : ['ja', lang]}], expectedOutputs: [{type: 'text', languages: lang === 'ja' ? ['ja'] : ['ja', lang]}]};
  var nano = null, readAsk = {}, readAiOpen = false, readAiMsg = '';
  function sortTopics() { return topicDefs().filter(function (d) { return d.k !== '_other'; }); }
  function sortSchema() {
    var many = function (list) { return {type: 'array', items: {type: 'string', enum: list}}; }, nums = {type: 'array', items: {type: 'integer'}};
    var keys = function (g) { return C[g].map(function (x) { return x.k; }); };
    var subs = ['none'];
    sortTopics().forEach(function (d) { d.sub.forEach(function (s) { if (subs.indexOf(s.k) < 0) subs.push(s.k); }); });
    return {type: 'object', additionalProperties: false, required: ['ops', 'rest'], properties: {
      ops: {type: 'array', items: {type: 'object', additionalProperties: false, required: ['k', 'sub', 'stance', 's', 'w', 'reasons', 'reqs', 'gist'], properties: {
        k: {type: 'string', enum: sortTopics().map(function (d) { return d.k; })}, sub: {type: 'string', enum: subs},
        stance: {type: 'string', enum: ['none'].concat(keys('stance'))}, s: nums, w: nums, reasons: many(keys('reason')), reqs: many(keys('req')), gist: {type: 'string'}}}},
      rest: nums}};
  }
  function sortSource(sents, brief) {   // brief＝小さい AI 向けに、箇所の説明を短くする
    var it = caseById(st.c);
    var pairs = function (g) { return JA.common[g].map(function (x) { return x.k + '＝' + x.l; }).join('／'); };
    return ['案件：「' + shortTitle(it ? it.title : '') + '」', '', '＝＝ 計画案の箇所（記号：名前） ＝＝'].concat(sortTopics().map(function (d) {
      var c = CASE[st.c], t = c && c.lang.ja[d.k], x = d.k + '：' + d.o;
      if (t && !brief) x += '\n　書いてあること：' + t.d;
      if (d.sub.length && !brief) x += '\n　小見出し：' + d.sub.map(function (s) { return s.k + '＝' + s.o; }).join('／');
      return x;
    }), ['', '＝＝ 選択肢 ＝＝', 'stance（考え）：none＝はっきり書いていない／' + pairs('stance'), 'reasons（理由）：' + pairs('reason'), 'reqs（市に求めること）：' + pairs('req'),
      '', '＝＝ 住民が書いた文 ＝＝'], sents.map(function (s, i) { return (i + 1) + '. ' + s; })).join('\n');
  }
  function fromAi(text, n) {   // AI の返事から JSON を取り出し、1から始まる番号を0からに直す。読めなければ例外
    var t = String(text || ''), a = t.indexOf('{'), b = t.lastIndexOf('}'), j = null;
    if (a < 0 || b < a) throw new Error('json');
    t = t.slice(a, b + 1);
    try { j = JSON.parse(t); } catch (e) { j = JSON.parse(t.replace(/[“”„]/g, '"').replace(/\u00a0/g, ' ').replace(/,\s*([\]}])/g, '$1')); }
    if (!j || !Array.isArray(j.ops)) throw new Error('json');
    var back = function (l) { return (Array.isArray(l) ? l : []).map(function (x) { return Number(x) - 1; }); };
    return {ops: j.ops.filter(function (o) { return o && typeof o === 'object'; }).map(function (o) { return Object.assign({}, o, {s: back(o.s), w: back(o.w)}); }), rest: [], ai: true};
  }
  function takeAi(target, sents, raw) {   // 決まらなかった文の候補は、端末の中の読み取りから出す
    return readHere(target, sents).then(function (h) { raw.cand = h.cand; return raw; }, function () { return raw; }).then(function () {
      if (target !== st) return;
      if (!window.KomakiPubcomRead.clean(raw, readCtx(sents)).ops.length) throw new Error('json');
      setRead(sents, raw);
      readAiMsg = u('free_ai_done');
      renderTopics(); renderEach(); update();
      var h = freeBox.querySelector('.pcg-free-res-h');
      if (h) { h.focus({preventScroll: true}); h.scrollIntoView({block: 'nearest'}); }
    });
  }
  function aiSay(t) { readAiMsg = t; var p = freeBox && freeBox.querySelector('.pcg-free-ai-msg'); if (p) p.textContent = t; }
  function readWith(btn, run) {   // run(文の一覧) → 返事（Promise）
    var target = st, sents = sentences();
    if (!sents.length || freeBusy || aiBusy) { if (!sents.length) freeSay(u('free_empty')); return; }
    freeBusy = true; btn.disabled = true;
    aiSay(u('free_ai_wait'));
    var end = function () { freeBusy = false; btn.disabled = false; };
    run(sents).then(function (t) { return takeAi(target, sents, fromAi(t, sents.length)); }).then(end, function (e) {
      end();
      if (target !== st) return;
      var m = String(e && e.message || e);
      aiSay(m === 'json' || e instanceof SyntaxError ? u('free_ai_bad') : fill(u('ai_err'), {e: m.slice(0, 160)}));
    });
  }
  function nanoState() {   // ブラウザの AI が使えるか（使えない端末には出さない）
    if (!nano) {
      nano = !('LanguageModel' in self) ? Promise.resolve('unavailable')
        : Promise.resolve().then(function () { return self.LanguageModel.availability(NANO_OPT); }).catch(function () { return 'unavailable'; });
    }
    return nano;
  }
  function askNano(sents) {
    var stop = window.AbortController ? new AbortController() : null, timer = setTimeout(function () { if (stop) stop.abort(); }, 1800000);
    function once(brief) {
      return self.LanguageModel.create(Object.assign({
        initialPrompts: [{role: 'system', content: prompt('p_sort')}],
        monitor: function (m) {
          m.addEventListener('downloadprogress', function (e) { aiSay(e.loaded < 1 ? fill(u('free_ai_load'), {n: Math.floor(e.loaded * 100)}) : u('free_ai_wait')); });
        }
      }, stop ? {signal: stop.signal} : {}, NANO_OPT)).then(function (s) {
        nano = Promise.resolve('available');
        var close = function () { try { s.destroy(); } catch (e) {} };
        return s.prompt(sortSource(sents, brief), Object.assign({responseConstraint: sortSchema()}, stop ? {signal: stop.signal} : {}))
          .then(function (t) { close(); return t; }, function (e) { close(); throw e; });
      });
    }
    return once(false).catch(function (e) {   // 長すぎて入らないときは、箇所の説明を短くしてもう一度
      if (e && e.name === 'QuotaExceededError') return once(true);
      throw e;
    }).then(function (t) { clearTimeout(timer); return t; }, function (e) { clearTimeout(timer); throw e; });
  }
  function renderReadAi(box) {
    if (!hasContent() || !CASE[st.c]) return;
    var d = el('details', 'pcg-ai pcg-free-ai');
    d.open = readAiOpen;
    d.addEventListener('toggle', function () { readAiOpen = d.open; });
    d.appendChild(el('summary', null, u('free_ai_h')));
    d.appendChild(el('p', 'pcg-ai-lead', u('free_ai_note')));
    var own = el('div', 'pcg-free-way');
    own.hidden = true;
    d.appendChild(own);
    nanoState().then(function (s) {
      if (s === 'unavailable') return;
      own.appendChild(el('p', 'pcg-label', u('free_ai_own_h')));
      own.appendChild(button('btn btn-outline pcg-free-nano', u('free_ai_own'), function (b) { count('read-browser'); readWith(b, askNano); }));
      own.appendChild(el('p', 'pcg-note', u('free_ai_own_note') + (s === 'available' ? '' : ' ' + u('free_ai_own_load'))));
      own.hidden = false;
    });
    var ext = el('div', 'pcg-free-way'), row = el('div', 'pcg-bar');
    ext.appendChild(el('p', 'pcg-label', u('free_ai_paste_h')));
    row.appendChild(button('btn btn-outline pcg-free-copy', u('free_ai_copy'), function (b) {
      var sents = sentences();
      if (!sents.length) { freeSay(u('free_empty')); return; }
      readAsk[st.c] = {text: rd().text, s: sents};   // 返事の番号は、このときの文につく
      copyText(prompt('p_sort') + '\n\n' + sortSource(sents), b, u('free_ai_copy'));
      count('read-copy');
    }));
    ext.appendChild(row);
    ext.appendChild(el('p', 'pcg-note', u('free_ai_copy_note')));
    var pf = field(u('free_ai_reply'), '', function () {}, {multi: true, rows: 3}), reply = pf.querySelector('textarea');
    ext.appendChild(pf);
    ext.appendChild(button('btn btn-outline pcg-free-take', u('free_ai_take'), function (b) {
      var q = readAsk[st.c], v = reply.value;
      if (!v.trim()) { reply.focus(); return; }
      if (!q) q = {text: rd().text, s: sentences()};   // 画面を開き直したあとの貼り付け
      if (q.text !== rd().text) { aiSay(u('free_ai_old')); return; }
      count('read-paste');
      readWith(b, function () { return Promise.resolve(v); });
    }));
    d.appendChild(ext);
    var key = el('details', 'pcg-ai-adv'), kb = keyBox();
    key.appendChild(el('summary', null, u('free_ai_key_h')));
    key.appendChild(kb.box);
    key.appendChild(el('p', 'pcg-note', u('free_ai_key_note')));
    var kbar = el('div', 'pcg-bar');
    kbar.appendChild(button('btn btn-outline pcg-free-key', u('free_ai_key'), function (b) {
      kb.use(function (k) { count('read-key'); readWith(b, function (sents) { return callApi(k, prompt('p_sort'), sortSource(sents), sortSchema()); }); });
    }));
    kbar.appendChild(kb.forget);
    key.appendChild(kbar);
    d.appendChild(key);
    var msg = el('p', 'pcg-note pcg-free-ai-msg', readAiMsg);
    msg.setAttribute('aria-live', 'polite');
    d.appendChild(msg);
    box.appendChild(d);
  }
  // 自分の API キーの欄（手順3と手順5で使う。片方に入れた値は、もう片方にも入る）
  var keyFields = [];
  function keyBox() {
    var saved = '', kept = false;
    try { saved = sessionStorage.getItem(KEY_STORE) || localStorage.getItem(KEY_STORE) || ''; kept = !!localStorage.getItem(KEY_STORE); } catch (e) {}
    keyFields = keyFields.filter(function (x) { return x.input.isConnected; });
    keyFields.forEach(function (x) { if (x.input.value) saved = x.input.value; });
    var box = el('div'), kf = field(u('ai_key'), saved, function (v) { keyFields.forEach(function (x) { if (x.input !== input) x.input.value = v; }); }, {type: 'password', auto: 'off'});
    var input = kf.querySelector('input');
    input.spellcheck = false;
    var rem = choice('checkbox', 'pcg-remember', u('ai_remember'), kept, function (on) { keyFields.forEach(function (x) { x.rem.checked = on; }); });
    box.appendChild(kf); box.appendChild(rem);
    keyFields.push({input: input, rem: rem.querySelector('input')});
    return {
      box: box,
      use: function (run) {
        var key = input.value.trim();
        if (!key || aiBusy) { if (!key) input.focus(); return; }
        try {
          sessionStorage.setItem(KEY_STORE, key);
          if (rem.querySelector('input').checked) localStorage.setItem(KEY_STORE, key); else localStorage.removeItem(KEY_STORE);
        } catch (e) {}
        run(key);
      },
      forget: button('pcg-reset', u('ai_forget'), function () {
        try { sessionStorage.removeItem(KEY_STORE); localStorage.removeItem(KEY_STORE); } catch (e) {}
        keyFields.forEach(function (x) { x.input.value = ''; x.rem.checked = false; });
      })
    };
  }

  /* ---------- 手順3：意見を出す箇所 ---------- */
  var topicBox = null;
  function leaveTopic(k) {   // 箇所を外した：書いた文から来た分は「行き先を選ぶ」に戻す
    if (!hasRead() || !rd().at.some(function (a) { return a.indexOf(k) >= 0; })) return;
    Object.keys(rd().auto).forEach(function (oid) { if (kOf(oid) === k) delete st.t[oid]; });
    releaseTopic(k);
    renderTopics();
  }
  function renderTopics() {
    var box = topicBox || stepBox(3, u('step_topics'));
    if (topicBox) { while (box.childNodes.length > 1) box.removeChild(box.lastChild); }
    topicBox = box;
    // 章や項目の名前だけでは中身がわからないので、先に資料（案件のページ）を読めるようにする（2026-12-06 ユーザー指示）
    var read = el('div', 'pcg-read');
    read.appendChild(el('p', null, u(CASE[st.c] ? 'topics_read2' : 'topics_read')));
    var rl = caseLink(caseById(st.c));
    if (rl) read.appendChild(rl);
    box.appendChild(read);
    if (!hasContent()) box.appendChild(el('p', 'pcg-note', u('topics_none')));
    var free = renderFree();
    if (free) box.appendChild(free);
    box.appendChild(group(u('topics_q'), topicDefs().map(function (d) {
      var label = d.l + (d.p ? (lang === 'ja' ? '（' + d.p + '）' : ' (' + d.p + ')') : '');
      var on = st.order.some(function (x) { return kOf(x) === d.k; });
      return choice('checkbox', 'pcg-topic', label, on, function (v) {
        if (v) { st.order.push(d.k); sortOrder(); }
        else { st.order = st.order.filter(function (x) { return kOf(x) !== d.k; }); leaveTopic(d.k); }
        renderEach();
        update();
      });
    }), 'pcg-group--list'));
    return box;
  }

  /* ---------- 手順4：それぞれの意見 ---------- */
  var eachBox = null;
  function infoBox(d) {   // 案に書いてあること（当サイトの言葉で書き直したもの）と、考えるための問い
    var box = el('div', 'pcg-info');
    box.appendChild(el('p', 'pcg-info-h', u('info_h')));
    box.appendChild(el('p', 'pcg-info-d', d.d));
    if (d.ask.length) {
      box.appendChild(el('p', 'pcg-info-h', u('ask_h')));
      var ul = el('ul', 'pcg-ask');
      d.ask.forEach(function (x) { ul.appendChild(el('li', null, x)); });
      box.appendChild(ul);
    }
    return box;
  }
  function renderFix(t, oid) {
    var wrap = el('div', 'pcg-fix');
    var fields = el('div', 'pcg-fix-fields');
    function draw() {
      fields.innerHTML = '';
      if (!t.fix) return;
      FIX[t.fix].forEach(function (x) {
        fields.appendChild(field(u('fix_' + t.fix + '_' + x), t['f' + x], function (v) { t['f' + x] = v; update(); }));
      });
    }
    var opts = [choice('radio', 'pcg-fx-' + oid, u('fix_none'), !t.fix, function () { t.fix = ''; draw(); update(); })];
    Object.keys(FIX).forEach(function (k) {
      opts.push(choice('radio', 'pcg-fx-' + oid, u('fix_' + k), t.fix === k, function () { t.fix = k; draw(); update(); }));
    });
    wrap.appendChild(group(u('fix_q'), opts));
    wrap.appendChild(fields);
    draw();
    return wrap;
  }
  function gistField(oid, t) {   // 要旨の欄：自動で入れたものには印を付け、手で直せる。空か AI のものなら、下に書いた文から作れる
    var target = st, box = field(u('summary_q'), t.summary, function (v) { t.summary = v; mark(); note.textContent = ''; update(); }, {multi: true, rows: 2, ph: u('summary_ph')});
    var area = box.querySelector('textarea'), label = box.querySelector('label');
    var bar = el('div', 'pcg-op-bar'), note = el('p', 'pcg-note');
    note.setAttribute('aria-live', 'polite');
    function mark() {
      Array.prototype.forEach.call(label.querySelectorAll('.pcg-auto'), function (m) { m.remove(); });
      if (t.summary && gistAuto(t)) label.appendChild(el('span', 'pcg-auto', u(t.gistBy === 'ai' ? 'gist_ai' : 'free_mark')));
      bar.hidden = !!t.summary.trim() && !(gistAuto(t) && t.gistBy === 'ai');
      fit();
    }
    function fit() {   // 文の長さに合わせて欄を伸ばす
      if (!area.offsetParent) return;
      area.style.height = '';
      if (area.scrollHeight > area.clientHeight) area.style.height = area.scrollHeight + 2 + 'px';
    }
    function put(g) { setGist(t, g); area.value = t.summary; mark(); }
    if (window.KomakiPubcomRead) {
      bar.appendChild(button('pcg-reset', u('gist_make'), function () {
        makeGist(t, function (g) {
          if (target !== st || st.t[oid] !== t) return;
          if (g) { put(g); area.focus(); } else note.textContent = u('gist_none');
          update();
        });
      }));
      box.appendChild(bar);
    }
    box.appendChild(note);
    mark();
    requestAnimationFrame(fit);
    return {box: box, sync: function () {   // 理由や求めることを手で直したら、自動の要旨も合わせる（AI が書いたものは変えない）
      if (!window.KomakiPubcomRead || !gistAuto(t) || t.gistBy === 'ai') return;
      var g = textGist(t);
      if (g != null) put(g);
      else makeGist(t, function (x) { if (x != null && gistAuto(t) && t.gistBy !== 'ai' && target === st && st.t[oid] === t) { put(x); update(); } });
    }};
  }
  function renderEach() {
    if (!eachBox) return;
    eachBox.innerHTML = '';
    var h = stepBox(4, u('step_each'));
    while (h.firstChild) eachBox.appendChild(h.firstChild);
    if (!st.order.length) { eachBox.appendChild(el('p', 'pcg-note', u('pick_topic'))); return; }
    st.order.forEach(function (oid, idx) {
      var d = topicDef(oid), t = op(oid);
      if (!d) return;
      var card = el('div', 'pcg-topic');
      var hd = el('h4', 'pcg-topic-h');
      hd.appendChild(el('span', 'pcg-op-n', fill(u('op_h'), {n: idx + 1})));
      hd.appendChild(document.createTextNode(d.l + (d.p ? (lang === 'ja' ? '（' + d.p + '）' : ' (' + d.p + ')') : '')));
      card.appendChild(hd);
      if (d.d) card.appendChild(infoBox(d));
      if (d.k === '_other') card.appendChild(field(u('topic_other'), t.where, function (v) { t.where = v; update(); }, {ph: u('topic_other_ph')}));
      if (d.sub.length) {
        var sid = 'pcg-' + (++uid), sw = el('div', 'pcg-field'), sl = el('label', 'pcg-label', u('sub_q')), sel = el('select', 'pcg-select');
        sl.setAttribute('for', sid); sel.id = sid;
        var o0 = el('option', null, u('sub_all')); o0.value = ''; sel.appendChild(o0);
        d.sub.forEach(function (x) {
          // 市の資料の見出しなので、外国語の表示でも日本語を並べる（資料と見比べられるように）
          var o = el('option', null, (x.l === x.o ? x.o : x.l + ' — ' + x.o) + (lang === 'ja' ? '（' + x.p + '）' : ' (' + x.p + ')'));
          o.value = x.k; o.selected = t.sub === x.k; sel.appendChild(o);
        });
        autoMark(sl, oid, 'sub');
        sel.addEventListener('change', function () { t.sub = sel.value; byHand(oid, 'sub', '', sw); update(); });
        sw.appendChild(sl); sw.appendChild(sel); card.appendChild(sw);
      }
      var stg = group(u('stance_q'), C.stance.map(function (x) {
        var c = choice('radio', 'pcg-st-' + oid, x.l, t.stance === x.k, function () { t.stance = x.k; byHand(oid, 'stance', '', stg); update(); });
        return t.stance === x.k ? autoMark(c, oid, 'stance') : c;
      }));
      card.appendChild(stg);
      var gw = gistField(oid, t);
      card.appendChild(gw.box);
      var facts = d.n.filter(function (x) { return x.show || t.facts[x.k]; });
      if (facts.length) {
        card.appendChild(group(u('facts_q'), facts.map(function (x) {
          return choice('checkbox', 'pcg-nf-' + oid, x.l, t.facts[x.k], function (on) { t.facts[x.k] = on; update(); });
        }), 'pcg-group--list'));
      }
      if (d.ex && d.ex.length) {
        var nodes = [];
        d.ex.forEach(function (x) {
          nodes.push(choice('checkbox', 'pcg-ex-' + oid, x.h, t.exs[x.k], function (on) { t.exs[x.k] = on; update(); }));
          var p = el('p', 'pcg-ex-d', x.t + ' ');
          p.appendChild(el('span', 'pcg-ex-diff', u('ex_like') + x.like + ' ' + u('ex_diff') + x.diff));
          x.src.slice(0, 2).forEach(function (s) {
            p.appendChild(document.createTextNode(' '));
            var a = el('a', null, s.t); a.href = s.url; a.target = '_blank'; a.rel = 'noopener'; a.setAttribute('lang', 'ja'); a.setAttribute('translate', 'no');
            p.appendChild(a);
          });
          nodes.push(p);
        });
        var exg = group(u('ex_q'), nodes, 'pcg-group--list');
        card.appendChild(exg);
      }
      function freeText(f, label, rows) {   // 書いた文がそのまま入る欄。長いときは全部見えるように高くする
        var w = field(label, t[f], function (v) { t[f] = v; if (!isAuto(oid, f)) byHand(oid, f, '', w); gw.sync(); update(); },
                      {multi: true, rows: Math.min(12, Math.max(rows, Math.ceil(t[f].length / 34) + 1))});
        autoMark(w.querySelector('label'), oid, f);
        return w;
      }
      // 理由：選ぶと「たとえば、どんなことですか」の欄が開き、定型文と自分の言葉が1つにつながる
      var egs = el('div', 'pcg-egs');
      function drawEgs() {
        egs.innerHTML = '';
        C.reason.forEach(function (x) {
          if (!t.reasons[x.k]) return;
          egs.appendChild(field(x.l + ' — ' + u('reason_eg'), t.eg[x.k], function (v) { t.eg[x.k] = v; gw.sync(); update(); }));
        });
      }
      card.appendChild(group(u('reason_q'), C.reason.map(function (x) {
        var c = choice('checkbox', 'pcg-rs-' + oid, x.l, t.reasons[x.k], function (on) { t.reasons[x.k] = on; byHand(oid, 'reasons', x.k, c); drawEgs(); if (t.eg[x.k]) gw.sync(); update(); });
        return autoMark(c, oid, 'reasons', x.k);
      })));
      card.appendChild(egs);
      drawEgs();
      card.appendChild(freeText('reasonFree', u('reason_free'), 4));
      card.appendChild(renderFix(t, oid));
      card.appendChild(group(u('req_q'), C.req.map(function (x) {
        var c = choice('checkbox', 'pcg-rq-' + oid, x.l, t.reqs[x.k], function (on) { t.reqs[x.k] = on; byHand(oid, 'reqs', x.k, c); update(); });
        return autoMark(c, oid, 'reqs', x.k);
      })));
      card.appendChild(freeText('reqFree', u('req_free'), 2));
      var bar = el('div', 'pcg-op-bar');
      var same = st.order.filter(function (x) { return kOf(x) === d.k; });
      if (same.length < MAX_SAME) {
        bar.appendChild(button('pcg-reset', '＋ ' + u('op_more'), function () {
          for (var i = 2; i <= MAX_SAME; i++) {
            var id = d.k + '#' + i;
            if (st.order.indexOf(id) < 0) { delete st.t[id]; st.order.push(id); break; }
          }
          sortOrder(); renderEach(); update();
        }));
      }
      bar.appendChild(button('pcg-reset', u('op_drop'), function () {
        st.order = st.order.filter(function (x) { return x !== oid; });
        delete st.t[oid];
        if (st.read && st.read.auto && st.read.auto[oid]) releaseTopic(kOf(oid));
        renderTopics(); renderEach(); update();
      }));
      card.appendChild(bar);
      eachBox.appendChild(card);
    });
  }

  /* ---------- 手順5：できあがった意見文 ---------- */
  var outArea = null, countEl = null, checkBox = null, stateBar = null, mirror = null, trBox = null, aiMsg = null, draftMsg = null;
  function renderOut() {
    var box = stepBox(5, u('step_out'));
    box.appendChild(group(u('style_q'), ['list', 'text'].map(function (k) {
      return choice('radio', 'pcg-style', u('style_' + k), st.style === k, function () { st.style = k; update(); });
    })));
    outArea = el('textarea', 'pcg-out');
    outArea.rows = 18;
    outArea.readOnly = aiBusy;
    outArea.setAttribute('lang', 'ja');
    outArea.setAttribute('dir', 'ltr');
    outArea.setAttribute('aria-label', u('step_out'));
    outArea.addEventListener('input', function () {
      if (st.edited == null) st.from = compose(true);
      st.edited = outArea.value; st.by = 'hand';
      update(true);
    });
    box.appendChild(el('p', 'pcg-note', (lang === 'ja' ? '' : u('lang_note') + ' ') + u('out_hint')));
    box.appendChild(outArea);
    stateBar = el('div', 'pcg-state');
    stateBar.setAttribute('aria-live', 'polite');
    box.appendChild(stateBar);
    countEl = el('p', 'pcg-count');
    box.appendChild(countEl);

    if (lang !== 'ja') {
      mirror = el('details', 'pcg-mirror');
      mirror.appendChild(el('summary', null, u('mirror_h')));
      mirror.appendChild(el('p', 'pcg-note', u('mirror_note')));
      mirror.appendChild(el('pre', 'pcg-mirror-t'));
      box.appendChild(mirror);
      trBox = el('div', 'pcg-tr');
      box.appendChild(trBox);
    } else { mirror = trBox = null; }

    var row = el('div', 'pcg-person');
    row.appendChild(field(u('addr'), who.addr, function (v) { who.addr = v; update(); }, {auto: 'street-address'}));
    row.appendChild(field(u('name'), who.name, function (v) { who.name = v; update(); }, {auto: 'name'}));
    box.appendChild(row);
    box.appendChild(el('p', 'pcg-note', u('private')));

    checkBox = el('div', 'pcg-check');
    checkBox.setAttribute('role', 'status');
    box.appendChild(checkBox);
    box.appendChild(renderDraft());   // 控えは、出すところ（コピー・印刷）の手前に置く（2026-12-27）

    var it = caseById(st.c);
    var sub = el('div', 'pcg-submit');
    sub.appendChild(el('h4', 'pcg-submit-h', u('submit_h')));
    if (it) {
      var left = daysLeft(it.end);
      sub.appendChild(el('p', 'pcg-days', fill(u(left > 0 ? 'ck_days' : 'ck_today'), {n: left, d: fmtDate(it.end, true)})));
    }
    if (it && it.submit && it.submit.how) {
      var how = el('p', 'pcg-how', it.submit.how);
      how.setAttribute('lang', 'ja'); how.setAttribute('translate', 'no');
      sub.appendChild(how);
    }
    var bar = el('div', 'pcg-bar');
    bar.appendChild(button('btn pcg-copy', u('copy'), function (b) { copyText(body(), b, u('copy')); count('copy'); }));
    var sl = caseLink(it);
    if (sl) bar.appendChild(sl);
    sub.appendChild(bar);
    sub.appendChild(el('p', 'pcg-note', u('copy_note')));
    var bar2 = el('div', 'pcg-bar');
    bar2.appendChild(button('btn btn-outline pcg-copy-all', u('copy_all'), function (b) { copyText(head(true) + '\n\n' + body(), b, u('copy_all')); count('copy-all'); }));
    bar2.appendChild(button('btn btn-outline pcg-print', u('print'), function () { count('print'); printSheet(); }));
    sub.appendChild(bar2);
    sub.appendChild(el('p', 'pcg-note', u('print_note')));
    sub.appendChild(el('p', 'pcg-note', u('submit_more')));
    box.appendChild(sub);
    box.appendChild(renderAi());
    box.appendChild(button('pcg-reset', u('reset'), function () {
      if (!window.confirm(u('reset_confirm'))) return;
      delete stash[st.c];
      st = fresh(st.c);
      saveDraft();
      render();
    }));
    return box;
  }

  function renderChecks() {
    if (!checkBox) return;
    checkBox.innerHTML = '';
    checkBox.appendChild(el('p', 'pcg-check-h', u('check_h')));
    var list = checks();
    if (!list.length) { checkBox.appendChild(el('p', 'pcg-check-ok', '✓ ' + u('check_ok'))); return; }
    var ul = el('ul');
    list.forEach(function (x) { ul.appendChild(el('li', 'is-' + x.lv, x.msg)); });
    checkBox.appendChild(ul);
  }
  function renderState() {
    if (!stateBar) return;
    stateBar.innerHTML = '';
    if (st.edited == null) return;
    var moved = compose(true) !== st.from;
    stateBar.appendChild(el('span', moved ? 'pcg-warn' : 'pcg-note', u(moved ? 'out_changed' : st.by === 'ai' ? 'ai_done' : 'out_edited')));
    stateBar.appendChild(document.createTextNode(' '));
    stateBar.appendChild(button('pcg-reset', u('rebuild'), function () { st.edited = null; st.by = ''; update(); }));
  }

  /* ---------- 自由に書いた文を日本語に（ブラウザ内蔵の翻訳。文は端末の外に出ない） ---------- */
  var trState = null;   // null＝まだ調べていない / false＝使えない / true＝使える
  function renderTr() {
    if (!trBox) return;
    var left = foreignLeft(), done = Object.keys(st.tr).filter(function (k) { return st.tr[k]; });
    trBox.innerHTML = '';
    if (!left.length && !done.length) return;
    trBox.appendChild(el('p', 'pcg-info-h', u('tr_h')));
    if (trState === null) {
      trState = false;
      if (TR_LANGS[lang] && 'Translator' in self) {
        self.Translator.availability({sourceLanguage: lang, targetLanguage: 'ja'}).then(function (a) {
          trState = a !== 'unavailable'; renderTr();
        }).catch(function () {});
      }
    }
    if (left.length) {
      if (trState) {
        trBox.appendChild(button('btn btn-outline', u('tr_run'), runTr));
        trBox.appendChild(el('p', 'pcg-note', u('tr_note')));
      } else trBox.appendChild(el('p', 'pcg-note', u('tr_no')));
    }
    if (done.length) {
      var dl = el('dl', 'pcg-tr-list');
      done.forEach(function (k) {
        dl.appendChild(el('dt', null, k));
        var j = el('dd', null, st.tr[k]); j.setAttribute('lang', 'ja'); dl.appendChild(j);
        if (st.back && st.back[k]) dl.appendChild(el('dd', 'pcg-tr-back', u('tr_back') + ' ' + st.back[k]));
      });
      trBox.appendChild(dl);
    }
  }
  function runTr(btn) {
    var list = foreignLeft();
    btn.disabled = true; btn.textContent = u('tr_running');
    count('translate');
    Promise.all([self.Translator.create({sourceLanguage: lang, targetLanguage: 'ja'}),
                 self.Translator.create({sourceLanguage: 'ja', targetLanguage: lang}).catch(function () { return null; })])
      .then(function (t) {
        st.back = st.back || {};
        return list.reduce(function (p, s) {
          return p.then(function () { return t[0].translate(s); }).then(function (j) {
            st.tr[s] = String(j).trim();
            return t[1] ? t[1].translate(j).then(function (b) { st.back[s] = b; }) : null;
          });
        }, Promise.resolve());
      }).then(function () { update(); })
      .catch(function () { trBox.appendChild(el('p', 'pcg-warn', u('tr_err'))); btn.disabled = false; btn.textContent = u('tr_run'); });
  }

  /* ---------- 印刷（A4。市の意見提出用紙と同じ項目の並び） ---------- */
  function printSheet() {
    var old = document.getElementById('pcg-sheet');
    if (old) old.remove();
    var O = JA.out, it = caseById(st.c), s = el('div');
    s.id = 'pcg-sheet'; s.setAttribute('lang', 'ja'); s.setAttribute('dir', 'ltr');
    s.appendChild(el('h1', null, fill(O.title, {case: shortTitle(it ? it.title : '')})));
    s.appendChild(el('p', 'pcg-sheet-date', jaDate(today())));
    [[O.addr, who.addr], [O.name, who.name]].forEach(function (x) {
      var p = el('p', 'pcg-sheet-row'); p.appendChild(el('b', null, x[0])); p.appendChild(el('span', null, x[1].trim())); s.appendChild(p);
    });
    var r = el('p', 'pcg-sheet-row'); r.appendChild(el('b', null, O.resid));
    var rs = el('span');
    JA.common.resid.forEach(function (x) { rs.appendChild(el('i', who.resid === x.k ? 'is-on' : '', x.o || x.l)); });
    r.appendChild(rs); s.appendChild(r);
    s.appendChild(el('div', 'pcg-sheet-body', body()));
    if (it) s.appendChild(el('p', 'pcg-sheet-to', (it.dept || '') + '　' + jaDate(it.end) + O.until));
    document.body.appendChild(s);
    document.documentElement.classList.add('pcg-printing');
    function done() {
      document.documentElement.classList.remove('pcg-printing');
      s.remove();
      window.removeEventListener('afterprint', done);
    }
    window.addEventListener('afterprint', done);
    window.print();
  }

  /* ---------- 控え（下書き。選んだ人だけ。住所・氏名は入れない） ----------
     1件の形：{end, at, st, x: できあがった意見文, t: 案件の題名, u: 市の案件ページ, keep, ask, seen}
     keep＝「終わったあとも残して知らせる」を選んだもの。ask・seen と、終わった控えを消す時期は main.js の KomakiMine（全ページの知らせと共通）。 */
  function readDrafts() {
    try {
      var d = JSON.parse(localStorage.getItem(DRAFT_STORE) || 'null');
      return d && d.v === 2 && d.cases ? d : null;
    } catch (e) { return null; }
  }
  function writeDrafts(d) {
    try {
      if (d && Object.keys(d.cases).length) localStorage.setItem(DRAFT_STORE, JSON.stringify(d));
      else localStorage.removeItem(DRAFT_STORE);
      if (window.KomakiMine && window.KomakiMine.sync) window.KomakiMine.sync();   // アプリの通知の写しも直す
      return true;
    } catch (e) { return false; }
  }
  var opened = {};   // この画面で開いたか書いた下書き。まだ開いていない下書きは、上書きも削除もしない
  function openDraft(id) {
    var d = readDrafts(), c = d && d.cases[id];
    if (!c) return null;
    opened[id] = true;
    var w = d.who || {};
    if (!who.resid) who.resid = w.resid || '';
    if (!Object.keys(who.attrs).length) who.attrs = w.attrs || {};
    if (!who.attrOther) who.attrOther = w.attrOther || '';
    return Object.assign(fresh(id), c.st);
  }
  var draftTimer = null, agreed = false;   // agreed＝今の約束の文を見て、この画面で欄を選んだ
  function storeDraft() {
    draftTimer = null;
    if (!draftOn || !st || !st.c) return;
    var d = readDrafts() || {v: 2, cases: {}}, it = caseById(st.c);
    d.who = {resid: who.resid, attrs: who.attrs, attrOther: who.attrOther};   // 住所・氏名は書かない
    var only = !st.order.length && st.read ? st.read.text.trim() : '';   // 書いただけで、まだ箇所を選んでいない文
    if (st.order.length || only) {
      // 箇所の名前も残す（あとで箇所の一覧が変わっても、どこへの意見かわかるように。fitKeys）
      st.names = {};
      st.order.forEach(function (oid) { var t = topicDef(oid); if (t && t.o) st.names[oid] = placeText(t, op(oid), true); });
      // 前の約束（募集が終わると消える）で残した下書きは、自分で欄を選び直すまで keep を付けない
      var old = d.cases[st.c];
      d.cases[st.c] = {end: it ? it.end : today(), at: today(), st: st, x: only || body(), t: it ? it.title : '', u: it ? it.url : '',
                       keep: !old || !!old.keep || agreed};
      opened[st.c] = true;
    } else if (opened[st.c]) delete d.cases[st.c];
    var ok = writeDrafts(d);
    if (draftMsg) draftMsg.textContent = ok && opened[st.c] && d.cases[st.c] ? u('draft_saved') : '';
    drawFound();
  }
  function flushDraft() { if (draftTimer) { clearTimeout(draftTimer); storeDraft(); } }
  function saveDraft() {
    if (!draftOn) return;
    clearTimeout(draftTimer);
    draftTimer = setTimeout(storeDraft, 500);
  }
  window.addEventListener('pagehide', flushDraft);
  function renderDraft() {
    var w = el('div', 'pcg-draft');
    w.appendChild(choice('checkbox', 'pcg-draft', u('draft_on'), draftOn, function (on) {
      draftOn = agreed = on;
      push.hidden = !on;
      if (on) {
        count('draft');
        // 何も書かずに選んだときは、前の下書きの続きを開く
        var s = st.order.length || opened[st.c] ? null : openDraft(st.c);
        if (s) { st = s; fitKeys(); render(); } else saveDraft();
      } else {
        clearTimeout(draftTimer); draftTimer = null;
        var d = readDrafts();
        if (d) { Object.keys(opened).forEach(function (id) { delete d.cases[id]; }); writeDrafts(d); }
        opened = {};
        draftMsg.textContent = '';
        drawFound();
      }
    }));
    draftMsg = el('span', 'pcg-note');
    draftMsg.setAttribute('aria-live', 'polite');
    w.appendChild(draftMsg);
    w.appendChild(el('p', 'pcg-note', u('draft_note')));
    var push = pushBox();
    push.hidden = !draftOn;
    w.appendChild(push);
    if (dropsData()) w.appendChild(el('p', 'pcg-note', u('mine_ios')));
    var it = caseById(st.c);
    if (it) {
      w.appendChild(tools(function () { return {id: it.id, end: it.end, t: it.title, u: it.url, x: body()}; }, true));
      w.appendChild(el('p', 'pcg-note', u('mine_ics_note')));
    }
    return w;
  }

  /* ---------- 募集が終わったあとの控え（#mine。2026-12-27） ---------- */
  // Safari と、iPhone・iPad のブラウザは、7日間使われないサイトの保存データを消す（ホーム画面のアプリは別）
  function dropsData() {
    var ua = navigator.userAgent || '';
    if (window.KomakiApp && window.KomakiApp.installed()) return false;
    return /iPad|iPhone|iPod/.test(ua) || (/^((?!chrome|chromium|android|edg|firefox).)*safari/i.test(ua));
  }
  // 「アプリの通知も受け取る」。使える端末にだけ中身を出す（仕組みは main.js の MY COMMENT と /sw.js）
  function pushBox() {
    var box = el('div', 'pcg-push'), M = window.KomakiMine;
    if (!M || !M.pushState) return box;
    M.pushState().then(function (state) {
      if (!state) return;
      if (state === 'app') {
        var p = el('p', 'pcg-note'), a = el('a', null, u('push_need'));
        a.href = 'site.html#app';
        p.appendChild(a);
        box.appendChild(p);
        return;
      }
      var msg = el('p', 'pcg-warn');
      msg.hidden = true;
      msg.setAttribute('role', 'status');
      var w = choice('checkbox', 'pcg-push', u('push_on'), M.pushOn(), function (on) {
        var i = w.querySelector('input');
        i.disabled = true; msg.hidden = true;
        if (on) { count('push'); flushDraft(); }
        M.pushSet(on).then(function (now) {
          i.disabled = false;
          // 書く所と #mine の両方に欄が出ていることがある
          document.querySelectorAll('input[name=pcg-push]').forEach(function (x) { x.checked = now; });
          if (on && !now) { msg.textContent = u('push_ng'); msg.hidden = false; }
        });
      });
      box.appendChild(w);
      box.appendChild(el('p', 'pcg-note', u('push_note')));
      box.appendChild(msg);
    });
    return box;
  }
  function mineText(c) {   // ファイル・共有・カレンダーに入れる控え。住所・氏名は入れない
    return [fill(JA.out.title, {case: shortTitle(c.t)}), c.u || '', '', c.x].join('\n');
  }
  function saveFile(name, text) {
    var a = el('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + text], {type: 'text/plain;charset=utf-8'}));
    a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }
  function mineIcs(c) {   // 終わった翌日の予定（朝9時に知らせる）
    var here = location.origin + '/pubcom.html#mine';
    window.KomakiHeadline.load().then(function (map) {
      var name = lang === 'ja' ? shortTitle(c.t) : window.KomakiHeadline.text(map, c.t);
      window.KomakiIcs.download(window.KomakiIcs.calendar(lang, window.KomakiIcs.str('calname'), [{
        uid: 'pubcom-mine-' + c.id + '-komaki-saihen@' + 'komaki-east-school-reorg.github.io',
        date: window.KomakiMine.plus(c.end, 1), alarm: 'same',
        summary: fill(u('mine_ics_sum'), {t: name}),
        description: u('mine_wait') + '\n' + here + '\n\n' + mineText(c),
        url: here
      }]), 'pubcom-' + c.id + '.ics');
    });
  }
  function tools(get, before) {
    var bar = el('div', 'pcg-bar pcg-mine-bar');
    if (before && window.KomakiIcs && window.KomakiMine) {
      bar.appendChild(button('btn btn-outline', '📅 ' + u('mine_ics'), function () { count('ics'); mineIcs(get()); }));
    }
    if (navigator.share) {
      bar.appendChild(button('btn btn-outline', u('mine_share'), function () {
        var c = get();
        count('share');
        navigator.share({title: shortTitle(c.t), text: mineText(c)}).catch(function () {});
      }));
    }
    bar.appendChild(button('btn btn-outline', u('mine_file'), function () {
      var c = get();
      count('file');
      saveFile('pubcom-' + c.id + '.txt', mineText(c));
    }));
    return bar;
  }
  // 前の形の控え（できあがった文を持たない）は、答えから組み立て直す
  function mineBody(c, w) {
    if (c.x) return Promise.resolve(c.x);
    return loadCase(c.id).then(function () {
      var keep = [st, who, _defs];
      try {
        st = Object.assign(fresh(c.id), c.st); st.c = c.id; _defs = null;
        who = {resid: w.resid || '', attrs: w.attrs || {}, attrOther: w.attrOther || '', addr: '', name: ''};
        fitKeys();
        return body();
      } finally { st = keep[0]; who = keep[1]; _defs = keep[2]; }
    });
  }
  function drawMine(jump) {
    var box = document.getElementById('mine'), M = window.KomakiMine;
    if (!box || !M) return;
    var list = M.closed(), w = (M.read() || {}).who || {};
    Promise.all(list.map(function (c) { return mineBody(c, w).catch(function () { return ''; }); })).then(function (texts) {
      box.innerHTML = '';
      box.hidden = !list.length;
      if (!list.length) return;
      box.appendChild(el('h3', 'pcg-mine-h', u('mine_h')));
      list.forEach(function (c, i) {
        var it = caseById(c.id), card = el('div', 'pcg-mine-card');
        c.x = texts[i]; c.t = c.t || (it ? it.title : ''); c.u = c.u || (it ? it.url : '');
        var t = el('p', 'pcg-mine-t', shortTitle(c.t));
        t.setAttribute('data-hl', c.t);
        card.appendChild(t);
        var done = !!(it && it.result);
        card.appendChild(el('p', null, fill(u('mine_end'), {d: fmtDate(c.end, true)}) + (done ? '' : ' ' + u('mine_wait'))));
        if (done) {
          var p = el('p', 'pcg-mine-res', u('mine_res') + ' '), a = caseLink(it);
          if (a) p.appendChild(a);
          card.appendChild(p);
          if (judged[c.id] && c.x) {   // 結果の要約がある案件：意見がどう扱われたかを見るページへ
            var j = el('a', 'btn pcg-mine-judge', u('mine_judge') + ' →');
            j.href = 'pubcom/' + c.id + '.html#pcm';
            card.appendChild(j);
          }
        }
        if (!c.keep) {   // 「終わると消えます」と約束していた下書き。黙って延ばさずに聞く
          card.appendChild(el('p', 'pcg-warn', fill(u('mine_ask'), {d: fmtDate(M.plus(c.ask || M.today(), M.ASK_DAYS), true)})));
        }
        if (c.x) {
          var d = el('details', 'pcg-mirror');
          d.appendChild(el('summary', null, u('mine_view')));
          var pre = el('pre', 'pcg-mirror-t', c.x);
          pre.setAttribute('lang', 'ja'); pre.setAttribute('dir', 'ltr');
          d.appendChild(pre);
          d.open = list.length === 1;
          card.appendChild(d);
        }
        var bar = c.x ? tools(function () { return c; }) : el('div', 'pcg-bar');
        if (c.x) bar.insertBefore(button('btn btn-outline', u('copy'), function (b) { copyText(c.x, b, u('copy')); }), bar.firstChild);
        if (!c.keep) {
          bar.insertBefore(button('btn', u('mine_keep'), function () {
            count('keep');
            M.change(c.id, function (x) { x.keep = true; delete x.ask; x.x = c.x; x.t = c.t; x.u = c.u; });
            drawMine();
          }), bar.firstChild);
        }
        bar.appendChild(button('pcg-reset', u('mine_del'), function () {
          if (!window.confirm(u('mine_del_q'))) return;
          M.change(c.id, function () { return false; });
          drawMine();
        }));
        card.appendChild(bar);
        box.appendChild(card);
        M.seen([c.id], 'end');
        if (done) M.seen([c.id], 'res');
      });
      box.appendChild(pushBox());
      if (window.KomakiHeadline) window.KomakiHeadline.apply(box);
      if (jump && location.hash === '#mine') box.scrollIntoView();
    });
  }
  var judged = {};   // 「あなたの意見は、どう扱われたか」がある案件（data/pubcom_summary_index.json の judge）
  var foundBox = null;
  function drawFound() {   // 前に残した下書きで、まだ開いていないもの
    if (!foundBox) return;
    var d = readDrafts();
    var ids = d ? openCases().map(function (c) { return c.id; }).filter(function (id) { return d.cases[id] && !opened[id]; }) : [];
    foundBox.innerHTML = '';
    foundBox.hidden = !ids.length;
    ids.forEach(function (id) {
      var p = el('p'), t = el('span', null, shortTitle(caseById(id).title));
      t.setAttribute('data-hl', caseById(id).title);
      p.appendChild(el('b', null, fill(u('draft_found'), {d: fmtDate(d.cases[id].at)}) + ' '));
      p.appendChild(t);
      foundBox.appendChild(p);
      var bar = el('div', 'pcg-bar');
      bar.appendChild(button('btn', u('draft_open'), function () {
        flushDraft();
        draftOn = true;
        delete stash[id];
        if (st && st.c === id) st = fresh('');
        choose(id);
      }));
      bar.appendChild(button('pcg-reset', u('draft_del'), function () {
        var now = readDrafts();
        if (now) { delete now.cases[id]; writeDrafts(now); }
        drawFound();
      }));
      foundBox.appendChild(bar);
    });
    if (ids.length && window.KomakiHeadline) window.KomakiHeadline.apply(foundBox);
  }

  /* ---------- AI（オプション） ---------- */
  var PLAN = {};   // 計画案の本文（1度読んだら使い回す）
  function squash(x) { return String(x || '').normalize('NFKC').replace(/\s/g, ''); }
  // 本文の行から、from の行〜 to の行の手前を取り出す（check_pubcom_gen.py の excerpt() と同じ比べ方）
  function excerpt(text, from, to) {
    var rows = text.split('\n'), a = squash(from), b = squash(to), i = 0, start = -1;
    for (; i < rows.length; i++) if (squash(rows[i]) === a) { start = i; break; }
    if (start < 0) return '';
    if (to == null) return rows.slice(start).join('\n');
    for (i = start + 1; i < rows.length; i++) if (squash(rows[i]) === b) return rows.slice(start, i).join('\n');
    return '';
  }
  // 選んだ箇所の計画案の本文。読めなければ空のまま進む（答えだけでも使えるように）
  function planText() {
    var seen = {}, list = [];
    st.order.forEach(function (oid) {
      var d = topicDef(oid);
      if (d && d.src && !seen[d.k]) { seen[d.k] = true; list.push(d); }
    });
    var each = Math.min(PLAN_EACH, Math.floor(PLAN_ALL / Math.max(1, list.length)));
    return Promise.all(list.map(function (d) {
      return planFile(d.src.f).then(function (t) {
        var x = excerpt(t, d.src.from, d.src.to);
        if (!x) return '';
        return '〔' + d.o + '（' + d.p + '）〕\n' + (x.length > each ? x.slice(0, each) + '\n（長いので、ここまで）' : x);
      });
    })).then(function (a) { return a.filter(Boolean).join('\n\n'); });
  }
  function aiSource(plan, qa) {
    var it = caseById(st.c);
    var out = ['案件：「' + shortTitle(it ? it.title : '') + '」', '', '＝＝ 住民の答え ＝＝', body()];
    if (qa) {
      var a = st.qa.filter(function (x) { return x.a.trim(); });
      if (a.length) out.push('', '＝＝ 質問と住民の答え ＝＝', a.map(function (x) { return '（意見' + x.n + '）問：' + x.q + '\n答：' + x.a.trim(); }).join('\n'));
    }
    if (plan) out.push('', '＝＝ 計画案の該当部分（市の資料。数字だけの行はページ番号） ＝＝', plan);
    return out.join('\n');
  }
  function prompt(k) { return fill(JA.out[k], {lang: LANG_JA[lang] || '日本語'}).trim(); }
  function numbers(t) { return (String(t || '').normalize('NFKC').replace(/(\d),(?=\d{3})/g, '$1').match(/\d+(?:\.\d+)?/g) || []); }

  var qsBox = null;
  function renderAi() {
    var d = el('details', 'pcg-ai');
    d.appendChild(el('summary', null, u('ai_h')));
    d.appendChild(el('p', 'pcg-ai-lead', u('ai_note')));
    var row = el('div', 'pcg-bar');
    row.appendChild(button('btn btn-outline pcg-ai-talk', u('ai_talk'), function (b) {
      planText().then(function (p) { copyText(prompt('p_talk') + '\n\n' + aiSource(p), b, u('ai_talk')); });
      count('ai-talk');
    }));
    row.appendChild(button('btn btn-outline pcg-ai-copy', u('ai_copy'), function (b) { copyText(prompt('ai_prompt') + '\n\n' + aiSource(''), b, u('ai_copy')); count('ai-copy'); }));
    d.appendChild(row);
    d.appendChild(el('p', 'pcg-note', u('ai_copy_note')));

    var adv = el('details', 'pcg-ai-adv');
    adv.appendChild(el('summary', null, u('ai_key_h')));
    var kb = keyBox();
    adv.appendChild(kb.box);
    adv.appendChild(el('p', 'pcg-note', u('ai_key_note')));
    aiMsg = el('p', 'pcg-note pcg-ai-msg');
    aiMsg.setAttribute('aria-live', 'polite');
    function withKey(run) { if (st.order.length) kb.use(run); }
    qsBox = el('div', 'pcg-ai-qs');
    qsBox.run = function (b) { withKey(function (key) { aiDraft(key, b); }); };
    var bar = el('div', 'pcg-bar');
    bar.appendChild(button('btn pcg-ai-ask', u('ai_ask'), function (b) { withKey(function (key) { aiAsk(key, b); }); }));
    bar.appendChild(button('btn btn-outline pcg-ai-run', u('ai_run'), function (b) { withKey(function (key) { aiTidy(key, b); }); }));
    bar.appendChild(kb.forget);
    adv.appendChild(bar);
    adv.appendChild(aiMsg);
    adv.appendChild(qsBox);
    renderQs();
    d.appendChild(adv);
    if (st.qa.length) { d.open = adv.open = true; }
    return d;
  }
  function renderQs() {   // AI からの質問と、読者の答え
    if (!qsBox) return;
    qsBox.innerHTML = '';
    if (!st.qa.length) return;
    qsBox.appendChild(el('p', 'pcg-info-h', u('ai_qs_h')));
    st.qa.forEach(function (x) {
      qsBox.appendChild(field(fill(u('op_h'), {n: x.n}) + '：' + x.q, x.a, function (v) { x.a = v; saveDraft(); }, {multi: true, rows: 2}));
    });
    qsBox.appendChild(button('btn pcg-ai-draft', u('ai_draft'), function (b) { qsBox.run(b); }));
  }
  function callApi(key, system, content, schema) {   // 返すのは文字列。住所・氏名は content に入れないこと
    count('ai-key');
    var conf = {effort: 'low'};
    if (schema) conf.format = {type: 'json_schema', schema: schema};
    return fetch(API_URL, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': key,
        'anthropic-version': '2026-10-21',
        'anthropic-dangerous-direct-browser-access': 'true',
        'anthropic-beta': 'server-side-fallback-2026-07-01'
      },
      body: JSON.stringify({
        model: API_MODEL,
        max_tokens: 16000,
        output_config: conf,
        fallbacks: 'default',
        system: system,
        messages: [{role: 'user', content: content}]
      })
    }).then(function (r) {
      return r.json().then(function (j) {
        if (!r.ok) throw new Error((j && j.error && j.error.message) || ('HTTP ' + r.status));
        return j;
      });
    }).then(function (j) {
      if (j.stop_reason === 'refusal' || j.stop_reason === 'max_tokens') throw new Error(j.stop_reason);
      var text = (j.content || []).filter(function (c) { return c.type === 'text'; }).map(function (c) { return c.text; }).join('').trim();
      if (!text) throw new Error('empty');
      return text;
    });
  }
  function aiEnd(p, btn) {
    aiBusy = true;
    btn.disabled = true;
    if (outArea) outArea.readOnly = true;   // 待っている間に直した文を、戻ってきた文で上書きしないように
    aiMsg.textContent = u('ai_running');
    p.then(function () { aiMsg.textContent = ''; }, function (e) {
      aiMsg.textContent = fill(u('ai_err'), {e: String(e && e.message || e).slice(0, 160)});
    }).then(function () {
      aiBusy = false;
      btn.disabled = false;
      if (outArea) outArea.readOnly = false;
    });
  }
  function putText(target, text, from, source) {   // AI の文を「できあがった意見文」に入れる。もとに無い数字を覚えておき、点検で知らせる
    var known = numbers(source);
    target.edited = text; target.by = 'ai'; target.from = from;
    // 見出しの番号（意見1…）は数えない
    target.stray = numbers(text.replace(/意見\s*\d+/g, '')).filter(function (n, i, a) { return known.indexOf(n) < 0 && a.indexOf(n) === i; });
    update();
  }
  function aiTidy(key, btn) {
    var target = st, from = compose(true), src = aiSource('');
    aiEnd(callApi(key, prompt('ai_prompt'), src).then(function (t) { putText(target, t, from, src); }), btn);
  }
  function aiAsk(key, btn) {
    var target = st, max = st.order.length;
    count('ai-ask');
    aiEnd(planText().then(function (p) {
      return callApi(key, prompt('p_ask'), aiSource(p), {
        type: 'object', additionalProperties: false, required: ['questions'],
        properties: {questions: {type: 'array', items: {
          type: 'object', additionalProperties: false, required: ['n', 'q'],
          properties: {n: {type: 'integer', description: '意見の番号'}, q: {type: 'string', description: '質問の文'}}
        }}}
      });
    }).then(function (t) {
      var list = (JSON.parse(t).questions || []).filter(function (x) { return x && x.q; }).slice(0, 6);
      if (!list.length) throw new Error('empty');
      // 前の質問への答えは残す
      var old = target.qa.filter(function (x) { return x.a.trim(); });
      target.qa = old.concat(list.map(function (x) { return {n: Math.min(Math.max(1, x.n | 0), max), q: String(x.q), a: ''}; }));
      if (target === st) { renderQs(); saveDraft(); var f = qsBox.querySelectorAll('textarea')[old.length]; if (f) f.focus(); }
    }), btn);
  }
  function aiDraft(key, btn) {
    var target = st, from = compose(true);
    count('ai-draft');
    aiEnd(planText().then(function (p) {
      var src = aiSource(p, true);
      return callApi(key, prompt('p_draft'), src).then(function (t) { putText(target, t, from, src); });
    }), btn);
  }

  /* ---------- コピー ---------- */
  function copyText(text, btn, label) {
    function done() {
      btn.textContent = u('copied');
      setTimeout(function () { btn.textContent = label; }, 1800);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text); done(); });
    } else { fallbackCopy(text); done(); }
  }
  function fallbackCopy(text) {
    var t = el('textarea');
    t.value = text;
    t.setAttribute('readonly', '');
    t.style.position = 'fixed'; t.style.opacity = '0';
    document.body.appendChild(t);
    t.select();
    try { document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(t);
  }

  /* ---------- 描き直し ---------- */
  function update(typing) {
    if (!outArea) return;
    var text = body();
    if (!typing) outArea.value = text;   // 手で直している最中は、カーソルが飛ばないように入れ直さない
    countEl.textContent = fill(u('count'), {n: text.replace(/\s/g, '').length});
    if (mirror) mirror.querySelector('.pcg-mirror-t').textContent = compose(false);
    renderState();
    renderChecks();
    renderTr();
    saveDraft();
  }
  function render() {
    root.innerHTML = '';
    outArea = checkBox = stateBar = topicBox = null;
    _defs = null;
    foundBox = el('div', 'pcg-found');
    root.appendChild(foundBox);
    drawFound();
    root.appendChild(renderCase());
    if (window.KomakiHeadline) window.KomakiHeadline.apply(root);
    if (!st || !st.c) return;
    root.appendChild(renderWho());
    root.appendChild(renderTopics());
    eachBox = el('div', 'pcg-step pcg-each');
    eachBox.id = 'pcg-each'; eachBox.tabIndex = -1;
    root.appendChild(eachBox);
    renderEach();
    root.appendChild(renderOut());
    update();
  }

  function loadLang() {
    return Promise.all([lang === 'ja' ? null : soft('./data/pubcom_gen/en.json'),
                        (lang === 'ja' || lang === 'en') ? null : soft('./data/pubcom_gen/' + lang + '.json')])
      .then(function (r) { EN = r[0]; LO = lang === 'en' ? r[0] : r[1]; merge(); });
  }
  function start() {
    Promise.all([getJSON('./data/pubcom.json'), getJSON('./data/pubcom_gen/ja.json'), soft('./data/pubcom_summary_index.json')]).then(function (r) {
      JA = r[1];
      ((r[2] && r[2].ids) || []).forEach(function (x) { SUMMARY[x] = true; });
      ((r[2] && r[2].judge) || []).forEach(function (x) { judged[x] = true; });
      EXMAP = (r[2] && r[2].ex) || {};
      cases = (r[0].gen || r[0].items || []).slice();   // gen＝絞り込みをしないすべての案件（2026-12-06）
      return loadLang();
    }).then(function () {
      var want = null;
      try { want = new URLSearchParams(location.search).get('id'); wantTopic = new URLSearchParams(location.search).get('t') || ''; } catch (e) {}
      if (!want) wantTopic = '';
      var open = openCases();
      var first = open.filter(function (c) { return c.id === want; })[0] || (open.length === 1 ? open[0] : null);
      st = fresh('');
      root.hidden = false;
      var stat = document.getElementById('pcg-static');   // JS なしで読む案件の一覧（build_tool_static.py）。同じものを選択肢で出すので隠す
      if (stat) stat.hidden = true;
      if (first) choose(first.id); else render();
      drawMine(true);
    }).catch(function () {
      var err = document.getElementById('pcg-error');
      if (err) err.hidden = false;
    });
  }
  // 言語を切り替えたら、答えは残したまま文言だけ読み直す（i18n.js は再読み込みせずに辞書を当て直す）
  document.addEventListener('komaki:i18n-applied', function () {
    var l = window.KomakiLang ? window.KomakiLang() : 'ja';
    if (l === lang || !JA) return;
    lang = l;
    trState = null;
    loadLang().then(render).then(function () { drawMine(); });
  });
  // すでに pubcom.html を開いている人が「控えを見る」や予定のリンクから来たとき
  window.addEventListener('hashchange', function () { if (location.hash === '#mine' && JA) drawMine(true); });
  start();
})();
