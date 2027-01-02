/* ===== MOVED ANCHORS：別のページへ移した節の古いアンカーを受ける（2026-10-30 ユーザー指示） =====
   review.html の深掘り7節は analysis.html へ（2026-10-31 に「読み取れないこと」「だれが決めるのか」
   「都市計画の動き」の3節も移した。「都市計画の動き」は 2026-11-07 に community.html#toshikeikaku へ移した）、index.html の「このサイトについて」5節は site.html へ移した。共有済みのリンク（review.html#rev-quality、index.html#app?lang=pt など）で開かれたら、
   ?lang= などを保ったまま移り先の同じ節へ送る。履歴は残さない（replace）。 */
(function () {
  var MOVES = {
    review: ['analysis.html', ['rev-gaps', 'rev-power', 'rev-quality', 'rev-skills', 'rev-history',
                               'rev-nation', 'rev-should', 'rev-ideas', 'rev-highschool']],
    analysis: ['review.html', ['rev-open']],   // 質問集は 2026-11-09 に review.html へ移した
    index: ['site.html', ['site-intro', 'app', 'spread', 'feedback', 'privacy']],
    // 2026-12-29：地域のレガシー（季節・カード・クイズの枠）を community.html から history.html へまるごと移した
    community: ['history.html', ['legacy', 'legacy-shinooka', 'legacy-hist', 'legacy-kama', 'legacy-peach', 'legacy-tkpark',
                'legacy-tower', 'legacy-sky', 'legacy-ryokudo', 'legacy-temples', 'legacy-bonote', 'legacy-matsuri',
                'legacy-fest', 'legacy-fukugonji', 'legacy-okusa', 'legacy-shoun', 'legacy-ondo', 'legacy-music',
                'legacy-momo', 'legacy-budou', 'legacy-cochin', 'legacy-winery', 'legacy-hotaru', 'legacy-mame',
                'legacy-chigorin', 'legacy-shiki', 'legacy-stadium', 'legacy-farm', 'legacy-karuta', 'east-quiz',
                'east-quiz-h', 'season-line']]
  };
  // 移り先で id が変わったもの：「ページ#古いid」→「新しいページ#新しいid」
  // （2026-11-07：都市計画の動き（東部地域）を analysis.html から community.html へ移した）
  var RENAMED = {
    'review#rev-toshikeikaku': 'community.html#toshikeikaku',
    'analysis#rev-toshikeikaku': 'community.html#toshikeikaku',
    // 2026-12-28：パブリックコメント（意見募集）の一覧を council.html から community.html へ移した
    'council#pubcom': 'community.html#pubcom',
    // 2026-11-14：「中高一貫という形」の見出しに id を付けた（それまでは目次が作る toc-… だった）
    'nationwide#toc-nationwide_s5b_h': 'nationwide.html#nw-chuko'
  };
  var id = (location.hash || '').slice(1);
  if (!id) return;
  var file = location.pathname.split('/').pop().replace(/\.html$/, '') || 'index';
  var r = RENAMED[file + '#' + id];
  if (r && !document.getElementById(id)) {
    location.replace(r.split('#')[0] + location.search + '#' + r.split('#')[1]);
    return;
  }
  var m = MOVES[file];
  if (m && m[1].indexOf(id) !== -1 && !document.getElementById(id)) {
    location.replace(m[0] + location.search + location.hash);
  }
})();

/* ===== 表示言語の解決（このファイル共通） =====
   URL の ?lang=xx を最優先し、次に localStorage、どちらも無ければ既定の ja。
   URL を先に見るのは、共有された「?lang=pt のリンク」を初めて開いた人でも、
   i18n.js が localStorage を書き終える前にこのファイルの各ブロック
   （公式ニュース・学校HP更新・更新履歴・カレンダー）が正しい言語で描けるようにするため。 */
window.KomakiLang = (function () {
  const LANGS = ['ja', 'en', 'pt', 'vi', 'tl', 'es', 'zh', 'id', 'ko', 'ne', 'tr', 'my', 'ur', 'th'];
  return function getLang() {
    try {
      const q = new URLSearchParams(location.search).get('lang');
      if (LANGS.indexOf(q) !== -1) return q;
    } catch (e) {}
    try {
      const v = localStorage.getItem('komaki_lang');
      return LANGS.indexOf(v) !== -1 ? v : 'ja';
    } catch (e) { return 'ja'; }
  };
})();

/* ===== 取得データの URL を href に入れる前の検査（このファイル共通） =====
   news.json・school_news.json などは外部のページから自動で取り込むので、javascript: や data: の
   URL が紛れても実行されないよう、http(s) とサイト内の相対 URL だけを通す。それ以外は '#'。 */
window.KomakiSafeUrl = function (u) {
  if (u == null || u === '') return '#';
  try {
    var p = new URL(String(u), location.href).protocol;
    return (p === 'https:' || p === 'http:') ? String(u) : '#';
  } catch (e) { return '#'; }
};

/* 自動取得の一覧の見出し（2026-11-27 ユーザー指示：見出しから元の公式ページへ直リンク）。
   url があれば別タブで開くリンク、無ければ今までどおりの文字だけ。data-hl は KomakiHeadline.apply が
   表示言語の訳に置き換える目印（a でも span でも同じく効く）。URL は自動生成の JSON の "url" だけで、
   許可範囲は .github/scripts/official_links.py と auto_gates.py check 6b が守る。 */
window.KomakiTitleLink = function (cls, title, url) {
  var e = function (x) { return String(x == null ? '' : x).replace(/[&<>"]/g, function (c) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); };
  var t = e(title);
  var safe = url ? window.KomakiSafeUrl(url) : '#';
  if (safe === '#') return '<span class="' + cls + '" data-hl="' + t + '">' + t + '</span>';
  var internal = !/^https?:/i.test(String(url));
  return '<a class="' + cls + ' title-link" href="' + e(safe) + '"' + (internal ? '' : ' target="_blank" rel="noopener"') +
         ' data-hl="' + t + '">' + t + '</a>';
};

/* ===== COUNTER：Cookie を使わない閲覧数の集計（2026-10-24 ユーザー指示） =====
   サイトがどう読まれているか（ページ・表示言語・参照元・機能の使われ方・紙の QR からの来訪）を
   運営者が確かめるため、GoatCounter（下の ENDPOINT）へ数を送る。
   ・外部スクリプトは読まない。送るのは画像1枚ぶんの GET だけ（GoatCounter の /count）。
   ・送るのは パス（＋表示言語・こどもむけ）／参照元のドメインだけ／機能の名前だけ。
     入力された文字・共有した URL・Mastodon のサーバー名・学年などは送らない。
   ・Cookie も localStorage の識別子も作らない。
   ・送らないとき：Do Not Track・Global Privacy Control、この端末で「数えない」を選んだとき
     （localStorage の komaki_nocount、site.html#privacy のボタン）、ロボット・自動ツール、
     手元のサーバー（localhost など）。
   ・機能の使われ方は、各ブロックを触らずに document のクリックを1か所で見て名前を付ける
     （EVENTS）。ボタンのクラス名を変えたらここも直すこと。
   集計先のドメインは auto_gates.py の PERMITTED_COUNTER でこのファイル限定にしてある。
   読者への説明は site.html#privacy（キー privacy_*）。数え方を変えたらそこも直す。 */
/* SNS で使ってもらうハッシュタグ（2026-10-24 ユーザー指示）。どの言語でも日本語のまま。
   共有ボタンの投稿文（SHARE BUTTONS の withTags）と、共有欄・site.html#spread の案内（HASHTAGS）が使う。
   変えるときは site.html#spread・check_reach.py の TAGS もそろえる。 */
window.KomakiTags = '#学校再編ナビ #桃花台 #小牧 #小牧市東部 #篠岡地区';

window.KomakiCount = (function () {
  var ENDPOINT = 'https://komaki-saihen.goatcounter.com/count';
  var NOCOUNT_KEY = 'komaki_nocount';
  function optedOut() {
    try { if (localStorage.getItem(NOCOUNT_KEY) === '1') return true; } catch (e) {}
    return false;
  }
  function blocked() {
    if (optedOut()) return true;
    if (navigator.doNotTrack === '1' || window.doNotTrack === '1' || navigator.globalPrivacyControl === true) return true;
    if (navigator.webdriver) return true;
    if (/bot|crawl|spider|slurp|lighthouse|headless|inspectiontool|facebookexternalhit|bingpreview|embedly|preview/i.test(navigator.userAgent || '')) return true;
    var h = location.hostname;
    if (location.protocol !== 'https:' || h === 'localhost' || /^(127\.|10\.|192\.168\.|\[?::1)/.test(h)) return true;
    return false;
  }
  function send(params) {
    if (blocked()) return;
    params.rnd = Math.random().toString(36).slice(2, 8);
    var q = Object.keys(params).map(function (k) {
      return encodeURIComponent(k) + '=' + encodeURIComponent(params[k]);
    }).join('&');
    try { var img = new Image(); img.src = ENDPOINT + '?' + q; } catch (e) {}
  }
  // 1件の機能の利用を数える。name は 'share/x' のような短い英字の名前だけ。
  function event(name) {
    if (!/^[a-z0-9][a-z0-9/_.-]{0,60}$/.test(name)) return;
    send({p: name, e: 'true'});
  }
  event.optedOut = optedOut;
  event.setOptOut = function (on) {
    try { if (on) localStorage.setItem(NOCOUNT_KEY, '1'); else localStorage.removeItem(NOCOUNT_KEY); } catch (e) {}
  };
  event.blocked = blocked;

  // --- ページの閲覧（1回の表示につき1件）---
  function pagePath() {
    var path = location.pathname.replace(/\/$/, '/index.html');
    if (document.documentElement.getAttribute('data-page') === '404') path = '/404.html';
    var lang = window.KomakiLang();
    var kids = false;
    try { kids = lang === 'ja' && localStorage.getItem('komaki_kids') === '1'; } catch (e) {}
    try { var uk = new URLSearchParams(location.search).get('kids'); if (lang === 'ja' && (uk === '1' || uk === '0')) kids = uk === '1'; } catch (e) {}
    return path + (lang !== 'ja' ? '?lang=' + lang : (kids ? '?kids=1' : ''));
  }
  function referrerHost() {
    try {
      if (!document.referrer) return '';
      var r = new URL(document.referrer);
      return r.origin === location.origin ? '' : r.origin;   // パスや検索語は送らない
    } catch (e) { return ''; }
  }
  function countPage() {
    send({p: pagePath(), r: referrerHost(), s: (screen.width || 0) + ',' + (screen.height || 0) + ',' + (window.devicePixelRatio || 1)});
    if (window.KomakiEntrySrc === 'qr') event('entry/qr');
    var standalone = false;
    try { standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; } catch (e) {}
    if (standalone) {
      try {
        if (!sessionStorage.getItem('komaki_app_counted')) { sessionStorage.setItem('komaki_app_counted', '1'); event('open/app'); }
      } catch (e) {}
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', countPage);
  else countPage();

  // --- 機能の使われ方 ---
  // [セレクタ, 名前（関数なら押された要素から作る）]。上から最初に当たったものだけを数える。
  var EVENTS = [
    ['.share-btn', function (el) {
      var m = /share-btn--([a-z0-9]+)/.exec(el.className) || [];
      if (!m[1]) return '';
      return (el.closest('.share-sticky') ? 'share-bar/' : 'share/') + m[1];
    }],
    ['.share-tags-copy', 'tags/copy'],
    ['.spread-copy', 'tags/example-copy'],
    ['.qr-save', 'qr/save'],
    ['a[data-lang-go]', function (el) { return 'lang-go/' + el.getAttribute('data-lang-go'); }],
    ['.ics-add, .grade-ics, #grade-ics', 'calendar/add'],
    ['#cal-today', 'calendar/today'],
    ['#cal-next-ev', 'calendar/next-ev'],
    ['.tts-btn:not(.tts-all-btn)', 'tts/play'],
    ['.kids-toggle', 'toggle/kids'],
    ['.orig-toggle', 'toggle/orig'],
    ['.fs-btn', function (el) { var m = /fs-btn--([a-z]+)/.exec(el.className) || []; return 'font/' + (m[1] || 'x'); }],
    ['.sec-link', 'link/section'],
    ['.faq-link', 'link/faq'],
    ['.xlink', 'xlink/go'],
    ['.event-permalink', 'link/event'],
    ['.upcoming-link', 'upcoming/go'],   // 2026-11-27 今後のスケジュールの各予定 → スケジュールのその予定
    ['.footer-feed a, .feed-box-link, .feed-section-link', 'feed/open'],
    ['.fb-open', 'feedback/open'],
    ['[data-fb="mail"]', 'feedback/mail'],
    ['.tr-open', 'translation/open'],      // 2026-11-08 翻訳の修正提案（site.html#translation）
    ['.footer-tr a', 'translation/footer'],
    // 2026-10-31 追加：10/24 以降に足した機能と、ページ内の案内・外部リンクの使われ方
    ['.app-install-btn, .footer-app, .nav-app, .app-install-cta', 'app/open'],
    ['.feature-cutin-more', 'cutin/more'],
    ['.feature-cutin-close', 'cutin/close'],
    ['.rev-tabs a', function (el) { return /analysis\.html/.test(el.getAttribute('href') || '') ? 'review/tab-analysis' : 'review/tab-review'; }],
    ['.page-recent a', 'page-recent/go'],
    ['.hero-quiz-link', 'quiz/jump'],
    ['.hero-pcg-link', 'pubcom-gen/jump'],
    ['.season-pick', 'season/pick'],
    ['.leg-season-links a', 'season/jump'],
    ['.rev-more a', 'review/more'],
    ['.rev-back a', 'review/back'],
    ['.rev-partnav a', 'review/partnav'],
    ['.page-toc a', 'toc/jump'],
    ['.ill-steps a, .rev-steps a', 'steps/jump'],
    ['.bus-map-zoom button', function (el) { return 'map/zoom-' + (el.getAttribute('data-zoom') || 'x').replace(/[^a-z]/g, ''); }],
    ['.faq-q', 'faq/toggle'],
    // 2026-11-05 追加：サイト内検索・上へ戻る・本文へ移動（入力した語は送らない）
    ['.search-open-btn, .nav-search-link, .search-inline-btn', 'search/open'],
    ['.search-result a', 'search/go'],
    ['.to-top', 'nav/top'],
    ['.skip-link', 'nav/skip'],
    ['.hero-count-method summary', 'child-est/method'],
    ['a[href^="tel:"]', 'contact/tel'],
    // 外部サイトへのリンク：送るのは行き先の種類だけ（アドレスやページ名は送らない）
    ['a[href^="http"]', function (el) {
      var h = '';
      try { var u = new URL(el.href); if (u.origin === location.origin) return ''; h = u.hostname; } catch (e) { return ''; }
      if (/(^|\.)city\.komaki\.aichi\.jp$/.test(h)) return 'out/city';
      if (/(^|\.)komaki-aic\.ed\.jp$/.test(h)) return 'out/school';
      if (/(^|\.)mext\.go\.jp$/.test(h)) return 'out/mext';
      if (/(^|\.)instagram\.com$/.test(h)) return 'out/instagram';
      if (/(^|\.)facebook\.com$/.test(h)) return 'out/facebook';
      return 'out/other';
    }]
  ];
  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target : null;
    if (!t) return;
    for (var i = 0; i < EVENTS.length; i++) {
      var el = t.closest(EVENTS[i][0]);
      if (!el) continue;
      var name = typeof EVENTS[i][1] === 'function' ? EVENTS[i][1](el) : EVENTS[i][1];
      if (name) event(name);
      return;
    }
  }, true);
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (!t) return;
    if (t.classList && t.classList.contains('lang-select')) event('lang/' + String(t.value).replace(/[^a-z]/g, ''));
    else if (t.id === 'grade-select' && t.value) event('grade/select');
    else if (t.getAttribute && t.getAttribute('data-layer') && t.closest && t.closest('.bus-map-layers')) event('map/layer');
  }, true);
  window.addEventListener('appinstalled', function () { event('app/installed'); });
  return event;
})();

/* ===== 市の原文の「日時」を表示言語に直す（このファイル共通） =====
   自動取得コーナーの日時欄は市の書いた日本語のまま届く（例:「9月23日 13時30分～16時00分」
   「令和8年11月15日(日曜日)14時から（開場13時）」）。見出しとちがい、日時は表記の問題で
   しかないので、読み取れた日付と時刻だけを表示言語の書式に組み直す。
   ・日本語表示では原文をそのまま返す。
   ・opts.timeOnly のときは時刻だけを返す（日付を別の欄で出しているコーナー用）。
     時刻が無く日付だけ読めたときは空文字（＝同じ日付を二度出さない）。
   ・日付も時刻も読めなければ原文を返す（欠測より原文のほうがまし）。 */
// 全角の数字を半角に、「午後1時」「正午」を24時間の「13時」「12時」にそろえる（2026-12-27）。終わりの時刻に午後が
// 付いていない「午後1時～4時」は、終わりも午後とみなす。build_calendar.py の hours24 と同じ規則（直すときは両方）。
window.KomakiHours24 = function (text) {
  return String(text).replace(/[０-９]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); })
    .replace(/正午/g, '12時')
    .replace(/午後\s*(\d{1,2})(時(?:\d{1,2}分)?\s*(?:から|[～〜~\-－ー])\s*)(\d{1,2})時/g, function (m, a, mid, b) { return '午後' + a + mid + (+b < 12 ? '午後' : '') + b + '時'; })
    .replace(/(午前|午後)\s*(\d{1,2})時/g, function (m, ap, h) { return (ap === '午後' && +h < 12 ? +h + 12 : ap === '午前' && +h === 12 ? 0 : +h) + '時'; });
};
window.KomakiJaWhen = (function () {
  var DOORS = {en: 'doors open', pt: 'abertura', vi: 'mở cửa', tl: 'bukas ang pinto', es: 'apertura de puertas',
               zh: '入场', id: 'pintu dibuka', ko: '개장', ne: 'ढोका खुल्ने', tr: 'kapılar açılır', my: 'တံခါးဖွင့်', ur: 'دروازے کھلنے کا وقت', th: 'ประตูเปิด'};
  var LOCALE = {tl: 'fil', th: 'th-TH-u-ca-gregory'};
  function hm(h, m) { return h + ':' + ('0' + (m || 0)).slice(-2); }
  return function (text, lang, opts) {
    opts = opts || {};
    if (!text || lang === 'ja') return text || '';
    var t = window.KomakiHours24(text);
    var date = '';
    var dm = /(?:令和(\d+)年)?(\d{1,2})月(\d{1,2})日/.exec(t);
    if (dm) {
      // 年の書いていない日付は、呼び出し側が知っている年（opts.iso＝その催しの YYYY-MM-DD）を使う。
      // 今年で決め打ちすると、12月に翌年1月の催しを読んだとき曜日がずれる。
      var isoY = /^(\d{4})-/.exec(opts.iso || '');
      var y = dm[1] ? 2018 + (+dm[1]) : (isoY ? +isoY[1] : new Date().getFullYear());
      var d = new Date(y, +dm[2] - 1, +dm[3]);
      var o = {month: 'short', day: 'numeric', weekday: 'short'};
      if (dm[1]) o.year = 'numeric';
      try { date = d.toLocaleDateString(LOCALE[lang] || lang, o); } catch (e) { date = ''; }
    }
    var doors = '';
    t = t.replace(/開場\s*(\d{1,2})時(?:(\d{1,2})分)?/, function (_, h, m) { doors = hm(h, m); return ''; });
    var time = '';
    var rm = /(\d{1,2})時(?:(\d{1,2})分)?\s*(?:から|[～〜~\-－ー])\s*(\d{1,2})時(?:(\d{1,2})分)?/.exec(t);
    if (rm) {
      time = hm(rm[1], rm[2]) + '–' + hm(rm[3], rm[4]);
    } else {
      var sm = /(\d{1,2})時(?:(\d{1,2})分)?(から)?/.exec(t);
      if (sm) time = hm(sm[1], sm[2]) + (sm[3] ? ' –' : '');
    }
    if (time && doors) time += ' (' + (DOORS[lang] || DOORS.en) + ' ' + doors + ')';
    if (opts.timeOnly) return time || (date ? '' : text);
    if (!date && !time) return text;
    return [date, time].filter(Boolean).join(' ');
  };
})();

// 日時の文字列から時刻だけを数値で取り出す（.ics 用、2026-10-13）。読み取りの規則は
// KomakiJaWhen と同じ。読めなければ null、終わりの時刻が無ければ eh / em は null。
window.KomakiJaWhen.times = function (text) {
  if (!text) return null;
  var t = window.KomakiHours24(text)
                      .replace(/開場\s*(\d{1,2})時(?:(\d{1,2})分)?/, '');
  var rm = /(\d{1,2})時(?:(\d{1,2})分)?\s*(?:から|[～〜~\-－ー])\s*(\d{1,2})時(?:(\d{1,2})分)?/.exec(t);
  if (rm) return {sh: +rm[1], sm: +(rm[2] || 0), eh: +rm[3], em: +(rm[4] || 0)};
  var sm = /(\d{1,2})時(?:(\d{1,2})分)?/.exec(t);
  if (sm) return {sh: +sm[1], sm: +(sm[2] || 0), eh: null, em: null};
  return null;
};

/* ===== .ics の書き出し（このファイル共通、2026-10-13 に GRADE VIEW から切り出した） =====
   使うのは3か所：schedule.html の一括書き出し（GRADE VIEW）と、カレンダーの日カード、
   community.html の地域協議会イベントの各行。
   ・RFC 5545 の折り返しは「75オクテット」。日本語は1文字3バイトなので文字数では数えない。
   ・schedule() が作る予定の UID は「日付[-n]-komaki-saihen@…」。n は同じ日の何件目か
     （1件目は付けない）。一括でも日ごとでも同じ UID になるので、両方を取り込んでも
     カレンダー側で二重にならない。この形を変えると、取り込み済みの予定が二重に増える。
   ・時刻つきの予定（timed）は日本時間を UTC に直して ...Z で書く（VTIMEZONE を持たずに済む）。 */
window.KomakiIcs = (function () {
  var HOST = 'komaki-east-school-reorg.github.io';
  function esc(v) {
    return String(v).replace(/\\/g, '\\\\').replace(/;/g, '\\;')
                    .replace(/,/g, '\\,').replace(/\r\n|\r|\n/g, '\\n');
  }
  // 1文字ずつ（サロゲートペアは1文字として）UTF-8 のバイト数を数える。line[i] で回すと
  // 絵文字の半分を encodeURIComponent に渡して URIError になり、書き出しごと止まっていた。
  var ENC = (typeof TextEncoder !== 'undefined') ? new TextEncoder() : null;
  function bytes(ch) {
    if (ENC) return ENC.encode(ch).length;
    var c = ch.codePointAt(0);
    return c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4;
  }
  function fold(line) {
    var out = '', len = 0, b;
    for (var ch of line) {
      b = bytes(ch);
      if (len + b > 73) { out += '\r\n '; len = 1; }
      out += ch; len += b;
    }
    return out;
  }
  function stamp() {
    return new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  }
  function ymd(d) { return d.replace(/-/g, ''); }
  function nextDay(d) {
    var t2 = new Date(d + 'T00:00:00Z');
    t2.setUTCDate(t2.getUTCDate() + 1);
    return t2.toISOString().slice(0, 10).replace(/-/g, '');
  }
  // 日本時間の日付と時・分 → UTC の YYYYMMDDTHHMMSSZ
  function jstUtc(d, h, m) {
    var t2 = new Date(d + 'T00:00:00Z');
    t2.setUTCMinutes(t2.getUTCMinutes() + h * 60 + m - 9 * 60);
    return t2.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  }
  // スケジュールの予定1件（events.json の d 日の idx 件目）
  function schedule(d, idx, summary, desc) {
    return {uid: d + (idx ? '-' + (idx + 1) : '') + '-komaki-saihen@' + HOST,
            date: d, summary: summary, description: desc,
            url: 'https://' + HOST + '/schedule.html'};
  }
  // ev: {uid, date, summary, description?, location?, url?, times?: {sh, sm, eh, em}}
  function calendar(lang, calname, evs) {
    var L = ['BEGIN:VCALENDAR', 'VERSION:2.0',
             'PRODID:-//komaki-east-school-reorg//schedule//' + lang.toUpperCase(),
             'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
             'X-WR-CALNAME:' + esc(calname)];
    evs.forEach(function (e) {
      L.push('BEGIN:VEVENT');
      L.push('UID:' + e.uid);
      L.push('DTSTAMP:' + stamp());
      if (e.times) {
        L.push('DTSTART:' + jstUtc(e.date, e.times.sh, e.times.sm));
        // 終わりの時刻が公表されていないときは書かない（推測で作らない）
        if (e.times.eh != null) {
          // 終わりが始まりより前（「19時～1時」）なら日をまたぐ予定として翌日の時刻にする
          var over = e.times.eh * 60 + e.times.em <= e.times.sh * 60 + e.times.sm;
          L.push('DTEND:' + jstUtc(over ? nextDay(e.date).replace(/^(\d{4})(\d{2})(\d{2})$/, '$1-$2-$3') : e.date,
                                   e.times.eh, e.times.em));
        }
      } else {
        // 終日。何日か続く予定・期間（e.end）は、DTEND に最終日の翌日を書く（RFC 5545 の終日の書き方）
        L.push('DTSTART;VALUE=DATE:' + ymd(e.date));
        L.push('DTEND;VALUE=DATE:' + nextDay(e.end || e.date));
      }
      L.push(fold('SUMMARY:' + esc(e.summary)));
      if (e.description) L.push(fold('DESCRIPTION:' + esc(e.description)));
      if (e.location) L.push(fold('LOCATION:' + esc(e.location)));
      if (e.url) L.push(fold('URL:' + String(e.url).replace(/[\r\n]/g, '')));
      // 前の日の午前9時に知らせる（終日の予定の始まり＝その日の0時の15時間前）。意見募集の締め切りだけ
      // e.alarm が 'same' なら、その日の午前9時（意見の控え。募集が終わった翌日の知らせ。2026-12-27）
      if (e.alarm) L.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:' + (e.alarm === 'same' ? 'PT9H' : '-PT15H'), fold('DESCRIPTION:' + esc(e.summary)), 'END:VALARM');
      L.push('END:VEVENT');
    });
    L.push('END:VCALENDAR');
    return L.join('\r\n') + '\r\n';
  }
  function download(text, filename) {
    var blob = new Blob([text], {type: 'text/calendar;charset=utf-8'});
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }
  // 地域協議会の催しの UID（community.html の各行と、スケジュールに自動で足した同じ催しで共通）。
  // 記事の URL から作るので、どちらから何度取り込んでも1件のまま。
  function councilUid(key, date) {
    var h = 0;
    for (var i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
    return 'council-' + h.toString(36) + '-' + date + '@' + HOST;
  }

  /* ---- 「📅 カレンダーに追加」（2026-10-23 ユーザー指示：カレンダーとスケジュールのすべての予定に） ----
     文言は辞書のキーを隠し要素で受け取る（RUNTIME_KEYS）。main.js は辞書を直接読めないため。 */
  var holder = document.createElement('div');
  holder.hidden = true;
  holder.id = 'ics-strings';
  [['add', 'ics_add', '📅 カレンダーに追加'],
   ['tbd', 'ics_tbd', '（日程未定・{p}）'],
   ['tbd_desc', 'ics_tbd_desc', '日付はまだ公表されていません。公表された時期（{p}）を期間として登録しています。日程が分かったら、この予定を直してください。'],
   ['calname', 'grade_ics_calname', '小牧市東部 学校再編の予定'],
   ['desc', 'grade_ics_desc', 'この予定は住民有志のサイトがまとめたものです。正式な案内は市から届く書類でご確認ください。'],
   ['fail', 'grade_ics_fail', 'カレンダーの書き出しに失敗しました']].forEach(function (x) {
    var s = document.createElement('span');
    s.setAttribute('data-ik', x[0]);
    s.setAttribute('data-i18n', x[1]);
    s.textContent = x[2];
    holder.appendChild(s);
  });
  document.body.appendChild(holder);
  function str(k) {
    var el = holder.querySelector('[data-ik="' + k + '"]');
    return el ? el.textContent.trim() : '';
  }

  function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function monthEnd(k) { var p = k.split('-'); return iso(new Date(+p[0], +p[1], 0)); }
  // 公表された時期の言い方（「2026年11月〜12月」「Nov – Dec 2026」）。月単位の予定にだけ使う。
  function period(a, b, lang) {
    var pa = a.split('-'), pb = b.split('-');
    var sameY = pa[0] === pb[0], sameM = sameY && pa[1] === pb[1];
    if (lang === 'ja' || lang === 'zh') {   // zh も「2026年11月〜12月」（Intl だと「2026/12」になる）
      return pa[0] + '年' + (+pa[1]) + '月' + (sameM ? '' : '〜' + (sameY ? '' : pb[0] + '年') + (+pb[1]) + '月');
    }
    var loc = {es: 'es-419', tl: 'fil', th: 'th-TH-u-ca-gregory'}[lang] || [lang, 'en-US'];
    function f(p, y) {
      // ko は long で「2026년 12월」（numeric だと「2026. 12.」になる）
      var o = {month: lang === 'ko' ? 'long' : 'short'};
      if (y) o.year = 'numeric';
      try { return new Intl.DateTimeFormat(loc, o).format(new Date(+p[0], +p[1] - 1, 1)); } catch (e) { return p[0] + '-' + p[1]; }
    }
    return sameM ? f(pa, true) : f(pa, !sameY) + ' – ' + f(pb, true);
  }

  var DEADLINE = {ja:'締め切り：', en:'Deadline: ', pt:'Prazo final: ', vi:'Hạn cuối: ', tl:'Huling araw: ', es:'Fecha límite: ', zh:'截止：', id:'Batas akhir: ', ko:'마감: ', ne:'अन्तिम मिति: ', tr:'Son gün: ', my:'နောက်ဆုံးရက် - ', ur:'آخری تاریخ: ', th:'วันสุดท้าย: '};
  // 予定1件（KomakiEvents() の key 日の idx 件目）→ .ics の1件。
  //   "day": true … その日の終日（"until" があればその日まで）。地域協議会の催しは時刻つき（ev.ics）
  //   "span": true … 始まりと終わりの日が決まった期間（都市計画の閲覧・意見募集）
  //   それ以外   … 月単位の予定。公表された時期を期間として入れ、名前と説明に「日程未定」と書く
  //               （2026-10-23 ユーザー決定。日付を作らずに済み、その期間中ずっとカレンダーに見える）
  function entry(key, idx, ev, lang, map) {
    var label = (ev && (ev[lang] || ev.en || ev.ja)) || '';
    var e = schedule(key, idx, label, str('desc'));
    if (ev.day === true) {
      if (ev.until) e.end = ev.until;
    } else {
      var start = ev.start || key.slice(0, 8) + '01';
      var end = ev.start ? key : monthEnd(key);
      e.date = start;
      e.end = end;
      if (ev.span !== true) {
        var p = period(start, end, lang);
        e.summary += str('tbd').replace('{p}', p);
        e.description = str('tbd_desc').replace('{p}', p) + '\n' + e.description;
      }
    }
    // 意見募集は、募集の期間ではなく締め切りの日を入れ、前の日に知らせる（2026-12-19、日次アイデア 12/07）。
    // 1か月の帯で入っていても締め切りに気づけないため
    if (ev._kind === 'pubcom' || ev.pubcom || (ev._kind === 'tobu' && ev.span)) {
      e.date = key;
      e.end = null;
      e.alarm = true;
      e.summary = (DEADLINE[lang] || DEADLINE.en) + label;
    }
    var x = ev.ics;   // 自動で足した催しの付帯情報（KomakiTokadaiEvents）
    if (x) {
      if (x.uid) e.uid = x.uid;
      if (x.times) e.times = x.times;
      if (x.when) e.description += '\n' + x.when;
      if (x.place) e.location = map ? window.KomakiHeadline.text(map, x.place) : x.place;
      if (x.url) e.url = x.url;
    }
    return e;
  }
  function lastDay(key, ev) {
    return ev.day === true ? (ev.until || key) : ev.start ? key : monthEnd(key);
  }

  // [data-ev="key|idx"] の要素に「📅 カレンダーに追加」を付ける。終わった予定には付けない。
  // 一覧を描き直すブロックは、描いたあとに attach(その箱) を呼ぶ。compact は帯（アイコンだけ）。
  var evP = null;
  function events() {
    // 失敗はキャッシュしない（つながり直したあとの描き直しでボタンが付くように）
    if (!evP) evP = window.KomakiEvents().then(function (d) { return d.events || {}; },
                                              function (e) { evP = null; throw e; });
    return evP;
  }
  function find(evs, key, idx) {
    var list = evs[key];
    list = Array.isArray(list) ? list : list ? [list] : [];
    return list[idx] || null;
  }
  function label(b) {
    var t = str('add');
    if (b.classList.contains('ics-add--compact')) {
      b.textContent = '📅';
      b.setAttribute('aria-label', t.replace(/^📅\s*/, ''));
      b.title = b.getAttribute('aria-label');
    } else {
      b.textContent = t;
    }
  }
  // n の末尾に「📅」ボタンを1つ付ける。make(lang, map) が .ics の1件を返す。
  function addButton(n, make, file) {
    if (n.querySelector(':scope > .ics-add')) return;
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'ics-add' + (n.classList.contains('upcoming-item') || n.hasAttribute('data-ics-compact') ? ' ics-add--compact' : '');
    label(b);
    b.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      var lang = window.KomakiLang();
      window.KomakiHeadline.load().then(function (map) {
        download(calendar(lang, str('calname'), [make(lang, map)]), file);
      }).catch(function () {
        b.textContent = str('fail');
        window.setTimeout(function () { label(b); }, 4000);
      });
    });
    n.appendChild(b);
  }
  // スケジュールの予定を題名で探す（地域の取組の各行用）。from〜to の日付にある予定のうち、
  // 名前（括弧書きと「」を除く）が題名と同じ・どちらかがもう一方を含むものの "key|idx"。無ければ ''。
  function findEv(evs, from, to, title) {
    function core(t) { return String(t || '').replace(/（[^）]*）|\([^)]*\)|[「」『』]/g, '').replace(/\s+/g, '').trim(); }
    var want = core(title), hit = '';
    if (!want) return '';
    Object.keys(evs).sort().some(function (k) {
      if (k < from || k > to) return false;
      var list = Array.isArray(evs[k]) ? evs[k] : [evs[k]];
      return list.some(function (ev, i) {
        var c = core(ev && ev.ja);
        if (c && (c === want || c.indexOf(want) !== -1 || want.indexOf(c) !== -1)) { hit = k + '|' + i; return true; }
        return false;
      });
    });
    return hit;
  }
  function attach(root) {
    var nodes = Array.prototype.slice.call((root || document).querySelectorAll('[data-ev]'));
    if (root && root.hasAttribute && root.hasAttribute('data-ev')) nodes.push(root);
    nodes = nodes.filter(function (n) { return !n.querySelector(':scope > .ics-add'); });
    if (!nodes.length) return;
    events().then(function (evs) {
      var today = iso(new Date());
      nodes.forEach(function (n) {
        if (n.querySelector(':scope > .ics-add')) return;
        var v = (n.getAttribute('data-ev') || '').split('|');
        var key = v[0], idx = +v[1] || 0;
        var ev = find(evs, key, idx);
        if (!ev || lastDay(key, ev) < today) return;
        addButton(n, function (lang, map) { return entry(key, idx, ev, lang, map); },
                  'komaki-saihen-' + key + (idx ? '-' + (idx + 1) : '') + '.ics');
      });
    }).catch(function () {});
  }
  document.addEventListener('komaki:i18n-applied', function () {
    document.querySelectorAll('.ics-add').forEach(label);
  });

  return {schedule: schedule, calendar: calendar, download: download,
          councilUid: councilUid, entry: entry, lastDay: lastDay, attach: attach, str: str,
          addButton: addButton, findEv: findEv, events: events};
})();

/* ===== 自動取得した見出しの訳（このファイル共通） =====
   2026-09-14 ユーザー指示：自動取得した見出しを原文のまま残さず、表示言語に訳す。
   訳は data/headline_i18n.json（.github/workflows/translate-headlines.yml が毎日更新）に
   「見出しの原文 → 9言語」で入っている。各コーナーは見出しの要素に data-hl="原文" を付けて
   描き、描き終えたら apply(container) を呼ぶ。日本語以外の表示なら、その要素の文字を訳に
   置き換える。
   ・訳がまだ無い見出し（取得された直後で、翻訳ジョブがまだ走っていないもの）だけは原文のまま。
     見出しごと隠すと、新着があったこと自体が伝わらなくなるため。
   ・日本語（こどもむけを含む）では何もしない。
   ・訳を取るのは text() でも同じ。帯（TOP CUT-IN）のように文字列で持つところが使う。 */
window.KomakiHeadline = (function () {
  var p = null;
  function load() {
    if (!p) {
      p = fetch('./data/headline_i18n.json')
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(function (d) { return (d && d.items) || {}; })
        .catch(function () { p = null; return {}; });
    }
    return p;
  }
  function pick(map, src, lang) {
    var e = map[src];
    return (e && e[lang]) || '';
  }
  function apply(root) {
    var lang = window.KomakiLang();
    if (lang === 'ja' || !root) return Promise.resolve();
    return load().then(function (map) {
      root.querySelectorAll('[data-hl]').forEach(function (el) {
        var tr = pick(map, el.getAttribute('data-hl'), lang);
        if (!tr) return;
        el.textContent = tr;
        el.setAttribute('lang', lang);
      });
      if (window.KomakiOrigHl) window.KomakiOrigHl(root);   // 差し替えで消えた原文を添え直す
    });
  }
  // 文字列の見出しを訳す（訳が無ければ原文）。呼ぶ前に load() を待つこと。
  function text(map, src) {
    var lang = window.KomakiLang();
    return lang === 'ja' ? src : (pick(map, src, lang) || src);
  }
  if (window.KomakiLang() !== 'ja') load();   // 各コーナーの描画より先に取りに行っておく
  return {load: load, apply: apply, text: text};
})();

/* ===== 自動でスケジュールに足す催し（このファイル共通） =====
   ①桃花台を考える会の催し（2026-09-26 ユーザー指示）と ②東部地域の地域協議会の催し
   （2026-10-05 ユーザー指示。data/community_events.json の shinooka かつ date 付き）。
   関数名は①だけだった頃のまま。以下は①の説明で、②も同じ扱い（タグが「（地域協議会）」）。
   2026-09-26 ユーザー指示：同会の新しい催しはスケジュールに自動で載せる。
   data/tobu_actions.json（毎日自動生成）のうち organizer 付きの催しを、events.json と
   同じ形（14言語のラベル＋ "day": true）に直して返す。ラベルは見出しの訳
   （data/headline_i18n.json、毎日自動更新）に「（住民有志）」を足したもの。
   KomakiEvents() は events.json にこれを足したもの。events.json にすでに同じ催しが
   あれば（ja のラベルが題名で始まるもの）足さない — 手で書いた項目が優先。
   カレンダー・.ics・「あと◯日」・スケジュール一覧・トップの件数がこれを使う。 */
window.KomakiTokadaiEvents = (function () {
  var TAG = {ja:'（住民有志）', en:' (resident-run)', pt:' (iniciativa de moradores)', vi:' (do người dân tổ chức)', tl:' (mga residente ang nagpapatakbo)', es:' (iniciativa vecinal)', zh:'（居民自发）', id:' (inisiatif warga)', ko:'(주민 주도)', ne:' (बासिन्दा पहल)', tr:' (bölge sakinleri girişimi)', my:' (ဒေသခံဦးဆောင်)', ur:' (مقامی رہائشیوں کے زیرِ انتظام)', th:' (จัดโดยผู้อยู่อาศัย)'};
  /* 地域協議会の催し（2026-10-05 ユーザー指示）。data/community_events.json（毎日自動生成）のうち
     東部地域（shinooka: true）で日付の読めたものも、同じ形でスケジュールへ足す。src.kind が 'council'。 */
  var TAG_COUNCIL = {ja:'（地域協議会）', en:' (community council)', pt:' (conselho comunitário)', vi:' (hội đồng cộng đồng)', tl:' (konseho ng komunidad)', es:' (consejo comunitario)', zh:'（地区协议会）', id:' (dewan komunitas)', ko:'(지역 협의회)', ne:' (सामुदायिक परिषद्)', tr:' (bölge konseyi)', my:' (ဒေသဆိုင်ရာ ကောင်စီ)', ur:' (کمیونٹی کونسل)', th:' (สภาชุมชน)'};
  /* 都市計画の動き（東部地域）の決まった日程（2026-10-18 ユーザー指示）。data/toshikeikaku_east.json の
     events（毎日自動生成）。src.kind が 'toshi'。role が day＝1日の予定（審議会・公聴会の開催日）、
     viewing＝案の閲覧・縦覧期間、pubcom＝意見募集期間、opinion＝意見書の締切（1日の予定。2026-12-28 ユーザー決定。
     notes に arrive＝必着・limited＝出せるのは利害関係のある人だけ、があれば schedule.html の一覧が添え書きを出す）。期間は events.json の月単位の予定と同じく
     キー＝終わりの日・start＝始まりの日で、"day" を付けない（.ics の日カード・「あと◯日」には入らない）。
     span: true は「始まりと終わりの日が決まった期間」の印で、帯と一覧が日付まで出すのに使う。 */
  var TAG_TOSHI = {
    day:     {ja:'（都市計画）', en:' (city planning)', pt:' (planejamento urbano)', vi:' (quy hoạch đô thị)', tl:' (pagpaplano ng lungsod)', es:' (planificación urbana)', zh:'（城市规划）', id:' (tata kota)', ko:'(도시계획)', ne:' (सहरी योजना)', tr:' (şehir planlaması)', my:' (မြို့ပြစီမံကိန်း)', ur:' (شہری منصوبہ بندی)', th:' (ผังเมือง)'},
    viewing: {ja:'（都市計画・案の閲覧）', en:' (city planning: draft open for viewing)', pt:' (planejamento urbano: consulta à proposta)', vi:' (quy hoạch đô thị: công khai dự thảo)', tl:' (pagpaplano ng lungsod: pagtingin sa draft)', es:' (planificación urbana: consulta del borrador)', zh:'（城市规划・草案公开查阅）', id:' (tata kota: draf dapat dilihat)', ko:'(도시계획・안 열람)', ne:' (सहरी योजना: मस्यौदा अवलोकन)', tr:' (şehir planlaması: taslak incelemeye açık)', my:' (မြို့ပြစီမံကိန်း: မူကြမ်း ကြည့်ရှုခြင်း)', ur:' (شہری منصوبہ بندی: مسودہ دیکھنے کے لیے دستیاب)', th:' (ผังเมือง: เปิดให้ดูร่าง)'},
    pubcom:  {ja:'（都市計画・意見募集）', en:' (city planning: public comments)', pt:' (planejamento urbano: consulta pública)', vi:' (quy hoạch đô thị: lấy ý kiến)', tl:' (pagpaplano ng lungsod: pagtanggap ng opinyon)', es:' (planificación urbana: consulta pública)', zh:'（城市规划・征求意见）', id:' (tata kota: konsultasi publik)', ko:'(도시계획・의견 모집)', ne:' (सहरी योजना: राय सङ्कलन)', tr:' (şehir planlaması: görüş toplama)', my:' (မြို့ပြစီမံကိန်း: အကြံပြုချက် ကောက်ခံခြင်း)', ur:' (شہری منصوبہ بندی: عوامی رائے)', th:' (ผังเมือง: รับฟังความคิดเห็น)'},
    opinion: {ja:'（都市計画・意見書の締切）', en:' (city planning: deadline for written opinions)', pt:' (planejamento urbano: prazo para opiniões por escrito)', vi:' (quy hoạch đô thị: hạn nộp ý kiến bằng văn bản)', tl:' (pagpaplano ng lungsod: huling araw ng nakasulat na opinyon)', es:' (planificación urbana: fecha límite para opiniones por escrito)', zh:'（城市规划・意见书提交截止）', id:' (tata kota: batas akhir pendapat tertulis)', ko:'(도시계획・의견서 마감)', ne:' (सहरी योजना: लिखित राय बुझाउने अन्तिम मिति)', tr:' (şehir planlaması: yazılı görüş için son gün)', my:' (မြို့ပြစီမံကိန်း: စာဖြင့် အကြံပြုချက် ပေးပို့ရန် နောက်ဆုံးရက်)', ur:' (شہری منصوبہ بندی: تحریری رائے کی آخری تاریخ)', th:' (ผังเมือง: กำหนดส่งความเห็นเป็นลายลักษณ์อักษร)'}
  };
  /* パブリックコメント（意見募集）のピックアップ（2026-12-02 ユーザー指示）。data/pubcom.json の events
     （毎日自動生成）。src.kind が 'pubcom'。募集期間を span: true の期間として足す。
     events.json に同じ案件の手書きの予定（"pubcom": "<ページID>"）があれば KomakiEvents() が足さない。 */
  var TAG_PUBCOM = {ja:'（意見募集）', en:' (public comments)', pt:' (consulta pública)', vi:' (lấy ý kiến)', tl:' (pagtanggap ng opinyon)', es:' (consulta pública)', zh:'（征求意见）', id:' (konsultasi publik)', ko:'(의견 모집)', ne:' (राय सङ्कलन)', tr:' (görüş toplama)', my:' (အကြံပြုချက် ကောက်ခံခြင်း)', ur:' (عوامی رائے)', th:' (รับฟังความคิดเห็น)'};
  /* 東部まちづくりの動き（市の東部まちづくり推進室）の決まった日程（2026-12-27 ユーザー指示）。data/tobu_actions.json の
     schedule（毎日自動生成）。src.kind が 'tobu'。role が day＝催し・会議の日（何日か続くときは until）、
     apply＝申込み・応募の受付期間（span: true）。桃花台を考える会の催しは上の①で足すので、ここには入らない。 */
  var TAG_TOBU = {
    day:   {ja:'（東部まちづくり）', en:' (eastern district development)', pt:' (desenvolvimento da zona leste)', vi:' (phát triển khu vực phía Đông)', tl:' (pagpapaunlad ng silangang distrito)', es:' (desarrollo de la zona este)', zh:'（东部城市建设）', id:' (pembangunan wilayah timur)', ko:'(동부 마을만들기)', ne:' (पूर्वी क्षेत्र विकास)', tr:' (doğu bölgesi kalkınması)', my:' (အရှေ့ပိုင်းဒေသ ဖွံ့ဖြိုးရေး)', ur:' (مشرقی علاقے کی ترقی)', th:' (การพัฒนาพื้นที่ฝั่งตะวันออก)'},
    apply: {ja:'（東部まちづくり・申込期間）', en:' (eastern district development: application period)', pt:' (desenvolvimento da zona leste: período de inscrição)', vi:' (phát triển khu vực phía Đông: thời gian đăng ký)', tl:' (pagpapaunlad ng silangang distrito: panahon ng aplikasyon)', es:' (desarrollo de la zona este: plazo de solicitud)', zh:'（东部城市建设・申请期间）', id:' (pembangunan wilayah timur: masa pendaftaran)', ko:'(동부 마을만들기・신청 기간)', ne:' (पूर्वी क्षेत्र विकास: आवेदन अवधि)', tr:' (doğu bölgesi kalkınması: başvuru süresi)', my:' (အရှေ့ပိုင်းဒေသ ဖွံ့ဖြိုးရေး - လျှောက်လွှာတင်ချိန်)', ur:' (مشرقی علاقے کی ترقی: درخواست کی مدت)', th:' (การพัฒนาพื้นที่ฝั่งตะวันออก: ช่วงรับสมัคร)'}
  };
  var PUBCOM_TAIL = /\s*(に係る意見募集について|に関するパブリックコメント|に係るパブリックコメント|に対する意見募集)$/;   // build_calendar.py と同じ
  var ISO = /^\d{4}-\d{2}-\d{2}$/;
  var p = null;
  function getJson(url) {
    return fetch(url).then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; });
  }
  function get() {
    if (!p) {
      p = Promise.all([
        getJson('./data/tobu_actions.json'),
        getJson('./data/community_events.json'),
        window.KomakiHeadline.load(),
        getJson('./data/toshikeikaku_east.json'),
        getJson('./data/pubcom.json')
      ]).then(function (res) {
        var map = res[2] || {};
        var tokadai = ((res[0] && res[0].items) || []).filter(function (t) {
          return t.organizer && t.kind === 'event' && ISO.test(t.date || '');
        }).map(function (t) {
          return {title: t.title, place: t.place || '', date_note: t.date_note || '', date: t.date, url: t.url || '', kind: 'tokadai'};
        });
        var council = ((res[1] && res[1].events) || []).filter(function (e) {
          return e.shinooka && ISO.test(e.date || '');
        }).map(function (e) {
          return {title: e.title, place: e.place || '', date_note: e.when || '', date: e.date, url: e.url || '', kind: 'council'};
        });
        var toshi = ((res[3] && res[3].events) || []).filter(function (e) {
          return TAG_TOSHI[e.role] && ISO.test(e.date || '') && (e.role === 'day' || e.role === 'opinion' || ISO.test(e.start || ''));
        }).map(function (e) {
          return {title: e.title, place: '', date_note: e.date_note || '', date: e.date, start: e.start || '', role: e.role, notes: e.notes || [], url: e.url || '', kind: 'toshi'};
        });
        var pubcom = ((res[4] && res[4].events) || []).filter(function (e) {
          return ISO.test(e.date || '') && ISO.test(e.start || '');
        }).map(function (e) {
          return {title: e.title, place: '', date_note: '', date: e.date, start: e.start, id: e.id, url: e.url || '', kind: 'pubcom'};
        });
        var tobu = ((res[0] && res[0].schedule) || []).filter(function (e) {
          return TAG_TOBU[e.role] && ISO.test(e.date || '') && (e.role === 'day' || ISO.test(e.start || ''));
        }).map(function (e) {
          return {title: e.title, place: e.place || '', date_note: e.date_note || '', date: e.date, start: e.start || '', until: e.until || '', role: e.role, url: e.url || '', kind: 'tobu'};
        });
        return tokadai.concat(council, toshi, pubcom, tobu).map(function (t) {
          var tags = t.kind === 'council' ? TAG_COUNCIL : t.kind === 'toshi' ? TAG_TOSHI[t.role] : t.kind === 'pubcom' ? TAG_PUBCOM : t.kind === 'tobu' ? TAG_TOBU[t.role] : TAG;
          var ev = ((t.kind === 'toshi' || t.kind === 'tobu') && t.role !== 'day' && t.role !== 'opinion') || t.kind === 'pubcom' ? {start: t.start, span: true} : {day: true};
          if (t.until) ev.until = t.until;
          // 「📅 カレンダーに追加」（KomakiIcs.entry）用の付帯情報。地域協議会の催しは community.html の
          // 各行と同じ UID にして、どちらから取り込んでも二重にならないようにする。時刻は読めたときだけ。
          if (t.kind !== 'toshi' && t.kind !== 'pubcom') {
            ev.ics = {times: ev.day && !t.until ? window.KomakiJaWhen.times(t.date_note) : null, when: t.date_note, place: t.place};
            if (t.kind === 'council') {
              ev.ics.uid = window.KomakiIcs.councilUid(t.url || t.title, t.date);
              ev.ics.url = t.url;
            }
          }
          Object.keys(tags).forEach(function (l) {
            var h = map[t.title];
            // 意見募集の題名は「〜に係る意見募集について」などで終わり、タグ「（意見募集）」と重なるので日本語では外す
            var ja = t.kind === 'pubcom' ? t.title.replace(PUBCOM_TAIL, '') : t.title;
            ev[l] = (l === 'ja' ? ja : ((h && h[l]) || t.title)) + tags[l];
          });
          // ジャンル（UPCOMING BAR の欄分け）に使う。列挙されない印にして、言語キーを回す処理に混ぜない
          try { Object.defineProperty(ev, '_kind', {value: t.kind}); } catch (e) {}
          return {key: t.date, ev: ev, src: t};
        });
      });
    }
    return p;
  }
  get.TAG = TAG;
  get.TAG_COUNCIL = TAG_COUNCIL;
  get.TAG_TOSHI = TAG_TOSHI;
  get.TAG_PUBCOM = TAG_PUBCOM;
  get.TAG_TOBU = TAG_TOBU;
  // 照合用の題名の候補：そのまま／先頭の「◯◯地域協議会 」を外したもの
  get.names = function (title) {
    var t = String(title || ''), short = t.replace(/^\S*地域協議会\s+/, '');
    return short && short !== t ? [t, short] : [t];
  };
  return get;
})();
window.KomakiEvents = function () {
  return Promise.all([
    fetch('./data/events.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }),
    window.KomakiTokadaiEvents().catch(function () { return []; })
  ]).then(function (res) {
    var events = {}, base = (res[0] && res[0].events) || {}, extra = [], handPubcom = {};
    Object.keys(base).forEach(function (k) {
      events[k] = base[k];
      (Array.isArray(base[k]) ? base[k] : [base[k]]).forEach(function (e) { if (e && e.pubcom) handPubcom[e.pubcom] = true; });
    });
    res[1].forEach(function (x) {
      // 手書きの予定に同じ意見募集（"pubcom": "<ページID>"）があれば、自動の分は足さない
      if (x.src.kind === 'pubcom' && handPubcom[x.src.id]) return;
      var list = events[x.key] ? (Array.isArray(events[x.key]) ? events[x.key].slice() : [events[x.key]]) : [];
      // 協議会の催しは、手書き側が協議会名の前置きを外した題名で書いていることがある
      // （「光ヶ丘小学校区地域協議会 新学校区交流 …」→「新学校区交流 …（地域協議会）」）ので両方で照らす
      var names = window.KomakiTokadaiEvents.names(x.src.title);
      // 都市計画どうしは、同じ題名でも種類が違えば別の予定（縦覧の最終日と意見書の締切が同じ日になる案件がある。2026-12-28）
      if (list.some(function (e) {
        if (!e || !e.ja) return false;
        if (e._kind === 'toshi' && x.src.kind === 'toshi') return e.ja === x.ev.ja;
        return names.some(function (n) { return e.ja.indexOf(n) === 0; });
      })) return;
      list.push(x.ev);
      events[x.key] = list.length === 1 ? list[0] : list;
      extra.push(x);
    });
    return {events: events, extra: extra};
  });
};

/* ===== 「📅 カレンダーに追加」を静的な予定に付ける（2026-10-23）=====
   schedule.html の手書きの予定と予定ページ（data-ev は build_event_pages.py が書く）、トップの帯の
   第1期再編。自動で描く一覧（TOKADAI SCHEDULE・UPCOMING BAR・カレンダーの日カード）は描いたあとに
   それぞれ KomakiIcs.attach を呼ぶ。 */
window.KomakiIcs.attach(document);

/* ===== 学年の解決（このファイル共通） =====
   URL の ?grade=xx を最優先し、次に localStorage。指定が無ければ空文字。
   ?lang= と同じ考え方で、共有されたリンクを開いた人にもその学年で見せる。
   値は「令和8年度（2026年度）に何年生か」で、y3=年少 y4=年中 y5=年長
   e1〜e6=小学1〜6年 j1〜j3=中学1〜3年。
   学年は日付から学年を計算するためだけに使う。市の計画に学年別の扱いが
   あるという意味ではない（その旨は grade_lead に明記してある）。 */
window.KomakiGrade = (function () {
  var CODES = ['y3', 'y4', 'y5', 'e1', 'e2', 'e3', 'e4', 'e5', 'e6', 'j1', 'j2', 'j3'];
  return function getGrade() {
    try {
      var q = new URLSearchParams(location.search).get('grade');
      if (CODES.indexOf(q) !== -1) return q;
    } catch (e) {}
    try {
      var v = localStorage.getItem('komaki_grade') || '';
      return CODES.indexOf(v) !== -1 ? v : '';
    } catch (e) { return ''; }
  };
})();

/* ===== TOP CUT-IN（全ページ、ヘッダの下）=====
   「このサイトで今何が新しいか」に気づいてもらうための、期間限定の帯。
   WINDOW_DAYS 日以内のものを、ヘッダの下にスライドインさせる。出すのは3種類:
   （2026-09-20 ユーザー指示で、トップページだけでなく全ページに出すようにした。
    最初に開いたページがどれであっても新着に気づけるようにするため。）
     ・新機能   … data/site-updates.json の type:"feature"
     ・更新     … data/site-updates.json の type:"content"（掲載内容の追加・修正）
     ・お知らせ … data/news.json（市公式サイトのお知らせ。日本語以外では見出しを訳して出す）
   type:"fix" は出さない。誤字直しや体裁の修正は、帯で知らせる話ではない。
   都市計画関連の行も出さない（2026-10-18 ユーザー指示）。ただし都市計画の日程が
   スケジュールに載ったときの自動の行（auto_key が toshikeikaku: 始まり）は出す。

   【新しい情報源を作らない】
   文面は更新履歴と市のお知らせ、どちらも既にサイトが持っているデータそのもの。
   カットイン専用のお知らせデータを別に持つと、元の一覧と食い違ったまま
   気づけなくなる。だから「更新履歴に1行足す」「市がページを更新する」だけで、
   ここは自動で出る。期間を過ぎれば自動で消えるので、消し忘れも起きない。

   【リンクは中に留める】
   市のお知らせでも、飛び先は本文の該当コーナー（#news）にする。帯から直接
   市の個別ページへ出すと、読者が説明を読まないまま外へ抜けてしまう。

   【出し方】
   ・今日を含む直近5日間の新着を、ページを開くたびに出す（2026-11-06 ユーザー指示。
     既読の記録はしない。以前の komaki_feature_seen は読み込み時に消す）。
   ・複数あるときは1本ずつ入れ替える（最大3件）。全件見せたら自動で閉じる
     （2026-11-04 ユーザー指示）。ページを開いた直後は
     読み込み中の視線を奪わないよう、少し置いてから出す。
   ・prefers-reduced-motion のときはスライドさせず、そのまま出す。 */
(function () {
  var host = document.getElementById('feature-cutin');
  if (!host) return;

  var WINDOW_DAYS = 5;       // 今日を含む何日間の新着を出すか（2026-11-06 ユーザー指示）
  var MAX_ITEMS = 3;         // 入れ替えで見せる最大件数
  var SLOTS = {news: 1, content: 1, feature: 1};  // 3件の内訳：市のお知らせ1・更新1・新機能1（2026-10-15 ユーザー指示）
  var ROTATE_MS = 7000;      // 入れ替えの間隔
  var APPEAR_MS = 900;       // 表示を始めるまでの間

  var _fl = window.KomakiLang();
  var strings = document.getElementById('feature-strings');
  function t(key, fallback) {
    var el = strings && strings.querySelector('[data-fk="' + key + '"]');
    var v = el && el.textContent;
    return (v && v.trim()) || fallback;
  }

  // 以前の「見た」記録（2026-11-05〜11-06）は使わなくなったので消しておく
  try { localStorage.removeItem('komaki_feature_seen'); } catch (e) {}

  function daysSince(d) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || '');
    if (!m) return Infinity;
    var then = Date.UTC(+m[1], +m[2] - 1, +m[3]);
    var now = new Date();
    var today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.floor((today - then) / 86400000);
  }

  // 市のお知らせの日付は「YYYY年MM月DD日」。帯では他の情報源と同じ物差しで
  // 並べたいので ISO に直す。読めないものは落とす（日付の分からない新着は出さない）。
  function isoOf(t) {
    var m = /^(\d{4})年(\d{1,2})月(\d{1,2})日/.exec(t || '');
    if (!m) return '';
    return m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2);
  }

  // 飛び先の #site-updates / #news はトップページにしかない。帯はどのページにも出るので、
  // トップ以外では index.html を前に付ける（2026-09-20 ユーザー指示で全ページ表示に変更）。
  // トップでは付けない — 同じページ内の移動をページ再読込にしないため。
  var ON_TOP = /(^|\/)(index\.html)?$/.test(location.pathname);
  function at(anchor) { return (ON_TOP ? '' : 'index.html') + anchor; }

  var KIND = {
    feature: {labelKey: 'label',        labelJa: '新機能',       href: at('#site-updates'), moreKey: 'more',      moreJa: '更新履歴を見る'},
    content: {labelKey: 'label_update', labelJa: '更新',         href: at('#site-updates'), moreKey: 'more',      moreJa: '更新履歴を見る'},
    news:    {labelKey: 'label_news',   labelJa: '市からのお知らせ', href: at('#news'),      moreKey: 'more_news', moreJa: 'お知らせを見る'}
  };

  function inWindow(d) {
    var age = daysSince(d);
    return age >= 0 && age < WINDOW_DAYS;   // 今日 = 0 … 4日前 = 4
  }

  /* ===== 並び順：新しいかつ重要度が高い順（2026-09-22 ユーザー指示）=====
     「新しい順」だけだと、締切や手続きのある市のお知らせが、同じ日に入れた
     体裁の直しに押し出される。逆に「重要度順」だけにすると、14日の窓の端に
     いる古い項目がいつまでも先頭に居座る。そこで**新しさと重要度を足した点**
     の高いものから出す。どちらか一方だけが高いものは中位に落ち、両方が高い
     ものが上に来る。

       重要度（importance）… ふだんの幅は 2〜10
         ① 種類      … 市のお知らせ > 新機能 > 掲載内容の更新
         ② 言葉      … 締切・申請・中止など、読者が「動かないと困る」語を含むか。
                        **市のお知らせにだけ効かせる** — 更新履歴の文面は
                        「説明会の質疑からQ&Aを追加」のように市の催しに言及する
                        だけのことが多く、読者に締切があるわけではないため。
                        更新履歴を上げ下げしたいときは ③ を使う。
         ③ 手の指定  … data/site-updates.json の任意の priority（"high" / "low"）
       新しさ（freshness）… 今日 = 1、WINDOW_DAYS 日前 = 0 の線形

     RECENCY_WEIGHT は重要度のふだんの幅とほぼ同じ 8。**どちらか片方を
     支配的にしないための値**なので、重要度側の点を動かしたらこの重みも
     見直すこと（たとえば種類の点を倍にすると、新しさは同点の並べ替え程度に
     しか効かなくなる）。

     語の判定は**日本語の原文**で行う（訳文は言語ごとに言い回しが変わるため、
     表示言語によって順番が入れ替わってはいけない）。語を足すときは、
     「読者が何かをする必要がある言葉」だけにすること — 「開始」「公開」のような
     ただの告知を入れると、全部が重要になって順位が意味を失う。 */
  var URGENT_RE = /締切|締め切り|期限|〆切|申請|申込|申し込み|受付|募集|中止|延期|変更|休校|臨時|説明会|意見募集|パブリックコメント|決定/;
  var KIND_SCORE = {news: 6, feature: 3, content: 2};
  var RECENCY_WEIGHT = 8;

  function importance(it) {
    var score = KIND_SCORE[it.kind] || 0;
    if (it.kind === 'news' && URGENT_RE.test(it.ja || '')) score += 4;
    if (it.priority === 'high') score += 6;
    if (it.priority === 'low') score -= 4;
    return score;
  }

  // 今日 = 1、WINDOW_DAYS 日前 = 0。先の日付（予告）は今日と同じ 1 として扱う。
  function freshness(it) {
    var age = Math.max(daysSince(it.date), 0);
    return (WINDOW_DAYS - Math.min(age, WINDOW_DAYS)) / WINDOW_DAYS;
  }

  function rank(it) {
    return importance(it) + RECENCY_WEIGHT * freshness(it);
  }

  // 点の高い順。点が同じなら新しいほうを先に（日付も同じなら元の順を保つ）。
  function byScore(a, b) {
    return (b.score - a.score) || ((a.date < b.date) - (a.date > b.date));
  }

  function get(url) {
    return fetch(url)
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; });
  }

  Promise.all([get('./data/site-updates.json'), get('./data/news.json'), window.KomakiHeadline.load()])
    .then(function (res) {
      var pool = [];

      // 更新履歴（新機能・掲載内容）。本文は 対象言語 → en → ja
      // （i18n.js のフォールバックと揃える）。
      ((res[0] && res[0].updates) || []).forEach(function (u) {
        if (u.type !== 'feature' && u.type !== 'content') return;
        if (!inWindow(u.date)) return;
        // 都市計画関連は帯に出さない（2026-10-18 ユーザー指示）。例外は、都市計画の日程が
        // スケジュールに載ったときに build_toshikeikaku.py が足す行（auto_key が toshikeikaku: 始まり）。
        if (/都市計画/.test(u.ja || '') && String(u.auto_key || '').indexOf('toshikeikaku:') !== 0) return;
        pool.push({
          kind: u.type,
          date: u.date,
          id: u.type + '|' + u.date + '|' + (u.ja || ''),
          ja: u.ja || '',                 // 重要度の判定は日本語の原文で行う
          priority: u.priority || '',     // 任意。'high' / 'low' で手で上げ下げできる
          text: u[_fl] || u.en || u.ja || ''
        });
      });

      // 市公式サイトのお知らせ。見出しは表示言語に訳す（訳がまだ無いものだけ原文）。
      // 閉じた記録（id）は原文で持つ — 言語を変えても同じ項目として扱うため。
      ((res[1] && res[1].items) || []).forEach(function (it) {
        var d = isoOf(it.updated_at);
        if (!d || !inWindow(d)) return;
        pool.push({
          kind: 'news',
          date: d,
          id: 'news|' + d + '|' + (it.title || ''),
          ja: it.title || '',
          priority: '',
          // 文にするのは show() で（下の news_fmt を参照）。ここでは訳した見出しだけを持つ。
          text: window.KomakiHeadline.text(res[2] || {}, it.title || '')
        });
      });

      var items = pool.filter(function (u) { return u.text; });
      if (!items.length) return;
      items.forEach(function (it) { it.score = rank(it); });
      // 同点のときは新しいほうを先に（日付まで同じなら元の順を保つ＝安定ソート）
      items.sort(byScore);
      // 閉じたときは「期間内の項目ぜんぶ」を見たことにする。表示した3件だけを
      // 記録すると、次に開いたときに少し前の項目が繰り上がって出てきてしまう。
      var all = items;

      /* 割合は「市からのお知らせ」1 : 「更新」1 : 「新機能」1（2026-10-15 ユーザー指示。
         それまでは お知らせ1 : 更新履歴2）。それぞれの枠の中では点の高いものから取る。
         ある種類に期間内の項目が無いときは、空いた枠を残りの点の高いもので埋める（帯を空けないため）。 */
      var picked = [];
      function take(test, n) {
        items.forEach(function (it) {
          if (n > 0 && picked.length < MAX_ITEMS && test(it) && picked.indexOf(it) === -1) {
            picked.push(it); n--;
          }
        });
      }
      Object.keys(SLOTS).forEach(function (k) {
        take(function (it) { return it.kind === k; }, SLOTS[k]);
      });
      take(function () { return true; }, MAX_ITEMS);
      items = picked.sort(byScore);

      // ラベルと飛び先は項目ごとに変わるので、data-i18n は付けない
      // （i18n.js に上書きされると、種類と食い違った札が出てしまう）。
      var label = document.createElement('span');
      label.className = 'feature-cutin-label';

      var text = document.createElement('span');
      text.className = 'feature-cutin-text';
      text.setAttribute('role', 'status');

      var more = document.createElement('a');
      more.className = 'feature-cutin-more';

      var close = document.createElement('button');
      close.type = 'button';
      close.className = 'feature-cutin-close';
      close.setAttribute('data-i18n-aria', 'feature_new_close');
      close.setAttribute('aria-label', t('close', '閉じる'));
      close.textContent = '×';

      host.appendChild(label);
      host.appendChild(text);
      host.appendChild(more);
      host.appendChild(close);

      var idx = 0, timer = null;
      function show(i) {
        idx = i;
        var k = KIND[items[i].kind] || KIND.feature;
        label.textContent = t(k.labelKey, k.labelJa);
        label.className = 'feature-cutin-label is-' + items[i].kind;
        more.href = k.href;
        more.textContent = t(k.moreKey, k.moreJa);
        // 市のお知らせは見出しだけを置かず、更新履歴と同じ「〜を更新」の一行にする
        // （2026-10-11 ユーザー指示）。型は辞書の feature_new_news_fmt。札と同じく
        // 表示のたびに読む — 帯を組み立てた時点では辞書がまだ当たっていないことがあるため。
        text.textContent = items[i].kind === 'news'
          ? t('news_fmt', '市が「{title}」のページを更新').replace('{title}', items[i].text)
          : items[i].text;
        host.classList.remove('is-swap');
        // 入れ替えを1回のリフローで確実に走らせる
        void host.offsetWidth;
        host.classList.add('is-swap');
      }
      /* 全件（最大3件）を1回ずつ見せたら自動で閉じる（2026-11-04 ユーザー指示）。
         最後の項目も ROTATE_MS は見せてから閉じる。次に開いたページではまた出る（2026-11-06）。 */
      var closed = false;
      function stop() {
        if (timer) { clearTimeout(timer); timer = null; }
      }
      function dismiss() {
        if (closed) return;
        closed = true;
        stop();
        host.classList.remove('is-open');
        window.setTimeout(function () { host.hidden = true; }, 400);
      }
      function tick() {
        stop();
        if (closed) return;
        timer = window.setTimeout(function () {
          timer = null;
          if (idx + 1 < items.length) { show(idx + 1); tick(); }
          else dismiss();
        }, ROTATE_MS);
      }
      close.addEventListener('click', dismiss);
      // 読んでいる最中に入れ替わったり閉じたりしないよう、マウスやフォーカスが乗ったら止め、
      // 離れたらその項目をもう一度 ROTATE_MS 見せてから先へ進む
      var held = {mouse: false, focus: false};
      function hold(k, on) {
        held[k] = on;
        if (held.mouse || held.focus) stop(); else tick();
      }
      host.addEventListener('mouseenter', function () { hold('mouse', true); });
      host.addEventListener('mouseleave', function () { hold('mouse', false); });
      host.addEventListener('focusin', function () { hold('focus', true); });
      host.addEventListener('focusout', function (e) {
        if (!host.contains(e.relatedTarget)) hold('focus', false);
      });

      host.hidden = false;
      window.setTimeout(function () {
        host.classList.add('is-open');
        show(0);
        if (!held.mouse && !held.focus) tick();
      }, APPEAR_MS);
    })
    .catch(function () { /* 出せなくても本文には影響しないので黙って諦める */ });
})();

/* ===== HAMBURGER NAV ===== */
(function () {
  const btn = document.querySelector('.hamburger');
  const menu = document.querySelector('nav ul');
  if (!btn || !menu) return;
  btn.addEventListener('click', () => {
    btn.classList.toggle('open');
    menu.classList.toggle('open');
  });
  document.addEventListener('click', (e) => {
    if (!btn.contains(e.target) && !menu.contains(e.target)) {
      btn.classList.remove('open');
      menu.classList.remove('open');
    }
  });
})();

/* ===== HEADER NAV FIT（PC のリンクメニュー）=====
   段数（必ず2段）は CSS のグリッドが保証しているので、ここでやるのは
   「横に溢れない範囲でいちばん大きい文字」を実測で選ぶことだけ。

   なぜ実測するのか: ラベルの合計幅は日本語 26em に対しビルマ語 57em と
   2倍以上ちがい、CSS の clamp() のように窓幅だけで決める式にすると、
   長い言語では溢れ、短い言語では無駄に小さくなる。溢れた場合、CSS 側は
   overflow:hidden なので黙って端が切れる（気づけない壊れ方をする）。

   走らせる契機は「読み込み直後」「i18n.js が文言を差し替えたとき」
   「言語・こどもモードの切替」「窓幅の変化」。文言の差し替えは
   MutationObserver で拾う（i18n.js は完了イベントを出さないため）。 */
(function () {
  var ul = document.querySelector('header nav ul');
  if (!ul) return;

  var MAX = 13.5, MIN = 8, STEP = 0.5;   // px
  var mq = window.matchMedia('(min-width: 769px)');
  var busy = false;

  // 余白は css のヘッダと同じ --hr（16px 固定）を基準にする。rem にすると、文字の大きさを
  // 「大」「小」にしたときナビの余白だけが変わり、詰め方の結果（＝ヘッダの見た目）がずれる。
  function pad(fs) { return 'calc(' + (fs >= 12 ? 0.42 : fs >= 10 ? 0.3 : 0.2) + ' * var(--hr))'; }

  /* 溢れているか。**ul 全体だけでなく、セル1つ1つの中も見ること。**
     グリッドの列は `auto` だが li に min-width:0 が効いているので、列が内容より
     狭くなることがある。そのとき ul 全体は収まったままリンクの文字だけが
     セルからはみ出し、**隣のリンクの文字に重なって描画される**（2026-09-22 に
     ja・id・tr など 189通り中46通りで発生。矩形は重ならないので、要素の
     当たり判定では見つからない）。ここを ul だけで判定していたのが原因だった。

     ul 側は端数の切り上げで 1px 溢れることがあるので余裕を見ない。
     セル側は丸めの誤差が出やすいので 1px だけ見る。 */
  function overflows() {
    if (ul.scrollWidth > ul.clientWidth) return true;
    var as = ul.getElementsByTagName('a');
    for (var i = 0; i < as.length; i++) {
      if (as[i].scrollWidth > as[i].clientWidth + 1) return true;
    }
    return false;
  }

  function fit() {
    // 768px 以下はハンバーガーの縦並び。ここで付けた値は邪魔になるので外す
    if (!mq.matches) {
      ul.style.fontSize = '';
      ul.style.removeProperty('--nav-pad');
      ul.classList.remove('nav-fit-tight');
      return;
    }
    ul.classList.remove('nav-fit-tight');
    for (var fs = MAX; fs >= MIN; fs -= STEP) {
      ul.style.fontSize = fs + 'px';
      ul.style.setProperty('--nav-pad', pad(fs));
      if (!overflows()) return;
    }
    // 最小でも1行に収まらないほど狭いとき（ビルマ語×狭い PC 窓など）。
    // セル内で折り返させる。行数は2行のままで、切れて読めなくなるよりよい
    ul.classList.add('nav-fit-tight');
  }

  function schedule() {
    if (busy) return;
    busy = true;
    requestAnimationFrame(function () { busy = false; fit(); });
  }

  fit();
  window.addEventListener('resize', schedule, {passive: true});
  window.addEventListener('load', schedule);
  // i18n.js による文言の差し替え（初回の適用・言語切替・こどもモード）
  if (window.MutationObserver) {
    new MutationObserver(schedule).observe(ul, {
      subtree: true, childList: true, characterData: true
    });
  } else {
    document.querySelectorAll('.lang-select').forEach(function (sel) {
      sel.addEventListener('change', function () { setTimeout(fit, 0); });
    });
    document.querySelectorAll('.kids-toggle').forEach(function (btn) {
      btn.addEventListener('click', function () { setTimeout(fit, 0); });
    });
  }
})();

/* ===== ACTIVE NAV LINK ===== */
(function () {
  const path = location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('nav a').forEach(a => {
    const href = a.getAttribute('href');
    if (href === path || (path === '' && href === 'index.html')) {
      a.classList.add('active');
    }
  });
})();

/* ===== AUTO DATE STATUS =====
   予定日を過ぎた項目に done を付け、ラベル／バッジを「完了」にする。

   【並び順は触らない】以前はここで完了項目を .current の前へ移動していたが、
   それをやると HTML 側で data-start（開始日）順に並べた年表が実行時に崩れる。
   実際、2026-05-18 と 2026-06-06 の項目が 2026-02-08 の前へ動いて逆転していた。
   並び順は HTML の記述順（＝data-start 昇順）が正であり、
   このブロックは状態表示だけを担当する。並べ替えを再び入れないこと。
   （CONTRIBUTING.txt ルール7 / auto_gates.py の「年表の並び」を参照） */
(function () {
  var d = new Date();
  d.setHours(0, 0, 0, 0);
  var todayStr = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');

  // index.html 「現在の状況」ステータス項目
  // 手書きで current（準備中）にした項目も、終わりの日を過ぎたら完了にする（schedule 側と同じ扱い）。
  // 以前は current を除外していたため、9/30 に終わった受付が10月になっても「準備中」のままだった。
  document.querySelectorAll('.status-item[data-event-date]').forEach(function (item) {
    // 終わりの日の当日はまだ完了にしない（2026-10-26 ユーザー決定：当日は「進行中」）
    if (item.dataset.eventDate < todayStr && !item.classList.contains('done')) {
      item.classList.remove('current');
      item.classList.add('done');
      var label = item.querySelector('.status-label');
      if (label) {
        label.setAttribute('data-i18n', 'status_done');
        label.textContent = '完了';
      }
    }
  });

  // schedule.html イベント一覧項目
  document.querySelectorAll('.event-item[data-event-date]').forEach(function (item) {
    if (item.dataset.eventDate < todayStr) {
      item.classList.remove('upcoming', 'current');
      item.classList.add('done');
    } else if (!item.classList.contains('done') && (item.dataset.start || item.dataset.eventDate) <= todayStr) {
      // 始まりの日から終わりの日の当日までは「進行中」
      item.classList.remove('upcoming', 'done');
      item.classList.add('current');
    }
  });

  // schedule.html: 各イベントに状態ラベル（完了/進行中/予定）を付与する。
  // 上の処理で done クラスが確定した後に実行。
  // 札は .event-date の中に入るが、.event-date には data-i18n があり、i18n.js が辞書を当てるたびに
  // textContent ごと書き換えて札を消してしまう（2026-09-26 まで札がどの項目にも出ていなかった原因）。
  // そこで、辞書が当たるたび（komaki:i18n-applied）に付け直す。
  // 札の文言。辞書（event_status_*）と同じ値。main.js からは辞書を読めないのでここに持つ —
  // 辞書を直したらここも直すこと。
  var ST = {ja:['完了','進行中','予定'], kids:['おわった','じゅんびちゅう','予定'], en:['Done','In progress','Planned'], pt:['Concluído','Em andamento','Previsto'], vi:['Hoàn thành','Đang tiến hành','Dự kiến'], tl:['Tapos','Isinasagawa','Nakatakda'], es:['Hecho','En curso','Previsto'], zh:['已完成','进行中','计划'], id:['Selesai','Berlangsung','Rencana'], ko:['완료','진행 중','예정'], ne:['सम्पन्न','चलिरहेको','योजनामा'], tr:['Tamamlandı','Devam ediyor','Planlanan'], my:['ပြီးစီး','ဆောင်ရွက်ဆဲ','စီစဉ်ထား'], ur:['مکمل','جاری','متوقع'], th:['เสร็จแล้ว','กำลังดำเนินการ','กำหนดการ']};
  window.KomakiEventStatus = function (state) {
    var lang = window.KomakiLang();
    var kids = lang === 'ja' && document.documentElement.classList.contains('kids-mode');
    var row = kids ? ST.kids : (ST[lang] || ST.en);
    return row[{done: 0, current: 1, upcoming: 2}[state]];
  };
  function badges() {
  document.querySelectorAll('.event-list .event-item').forEach(function (item) {
    var state = item.classList.contains('done') ? 'done'
      : item.classList.contains('current') ? 'current' : 'upcoming';
    var fallback = { done: '完了', current: '進行中', upcoming: '予定' };
    var badge = item.querySelector('.event-status');
    if (!badge) {
      badge = document.createElement('span');
      var dateEl = item.querySelector('.event-date');
      if (dateEl) dateEl.appendChild(badge);
      else item.insertBefore(badge, item.firstChild);
    }
    badge.className = 'event-status ' + state;
    badge.setAttribute('data-i18n', 'event_status_' + state);
    badge.textContent = window.KomakiEventStatus(state) || fallback[state];
  });
  }
  badges();
  document.addEventListener('komaki:i18n-applied', badges);
})();

/* ===== TOKADAI SCHEDULE（桃花台を考える会と東部の地域協議会の催しをスケジュールへ自動で足す） =====
   2026-09-26 ユーザー指示。KomakiEvents() が events.json に無い同会の催し（extra）を返すので、
   ・schedule.html：その年の「主要イベント」一覧に .event-item を data-start の順で差し込む
   ・index.html：「現在の状況」の注記（status_digest）の「全 N 件」に件数を足す
   手で書いた項目（events.json と schedule.html にあるもの）は extra に入らないので二重にならない。
   文言は表示言語で組み立て直すので、辞書が差し替わるたび（komaki:i18n-applied）描き直す。 */
(function () {
  // 予定ごとの固有ページ（events/*.html）の .event-list には1件だけを置く。ここで催しを足さない。
  if (document.documentElement.getAttribute('data-page') === 'event') return;
  var hasList = !!document.querySelector('.event-list');
  var digest = document.querySelector('[data-i18n-html="status_digest"]');
  if (!hasList && !digest) return;
  var LOCALE = {ja:'ja-JP', en:'en-US', pt:'pt-BR', vi:'vi-VN', tl:'fil-PH', es:'es-419', zh:'zh-Hans-CN', id:'id-ID', ko:'ko-KR', ne: ['ne-NP', 'en-US'], tr:'tr-TR', my: ['my-MM', 'en-US'], ur:'ur-PK', th:'th-TH-u-ca-gregory'};
  var BODY = {
    ja:'桃花台を考える会（市民活動団体）が、市の東部まちづくり推進室との協働提案事業として開く催しです。詳しくは{a}地域の取組{/a}をご覧ください。',
    en:'Run by 桃花台を考える会, a citizens’ group, as a joint proposal project with the city’s Eastern District Development Office. See {a}community efforts{/a}.',
    pt:'Organizado pelo grupo de cidadãos 桃花台を考える会, em projeto colaborativo com o Escritório de Desenvolvimento da Zona Leste da prefeitura. Ver {a}iniciativas locais{/a}.',
    vi:'Do nhóm công dân 桃花台を考える会 tổ chức, là dự án đề xuất hợp tác với Phòng Xúc tiến Phát triển khu vực phía Đông của thành phố. Xem {a}hoạt động của khu dân cư{/a}.',
    tl:'Isinasagawa ng grupo ng mamamayang 桃花台を考える会 bilang collaborative proposal project kasama ang Eastern District Development Office ng lungsod. Tingnan ang {a}mga gawain sa komunidad{/a}.',
    es:'Lo organiza el grupo ciudadano 桃花台を考える会 como proyecto de propuesta colaborativa con la Oficina de Desarrollo de la Zona Este de la ciudad. Véase {a}iniciativas vecinales{/a}.',
    zh:'由市民活动团体“桃花台を考える会”作为与市东部城市建设推进室的协作提案事业举办。详情请见{a}地区行动{/a}。',
    id:'Diselenggarakan kelompok warga 桃花台を考える会 sebagai proyek usulan kolaboratif bersama Kantor Pembangunan Wilayah Timur kota. Lihat {a}kegiatan warga{/a}.',
    ko:'시민 활동 단체 「桃花台を考える会」가 시의 동부 마을만들기 추진실과의 협동 제안 사업으로 여는 행사입니다. 자세한 내용은 {a}지역의 활동{/a}을 참고해 주세요.',
    ne:'नागरिक समूह “桃花台を考える会” ले नगरको पूर्वी क्षेत्र विकास कार्यालयसँगको सहकार्य प्रस्ताव परियोजनाका रूपमा गर्ने कार्यक्रम। हेर्नुहोस् {a}सामुदायिक गतिविधि{/a}।',
    tr:'Vatandaş grubu “桃花台を考える会” tarafından, belediyenin Doğu Bölgesi Kalkınma Ofisi ile ortak öneri projesi olarak düzenlenir. Bkz. {a}bölgedeki girişimler{/a}.',
    my:'ပြည်သူ့အဖွဲ့ “桃花台を考える会” က မြို့တော်၏ အရှေ့ပိုင်း မြို့ပြဖွံ့ဖြိုးရေးရုံးနှင့် ပူးပေါင်းအဆိုပြု စီမံကိန်းအဖြစ် ကျင်းပသည်။ {a}ဒေသတွင်း လှုပ်ရှားမှုများ{/a} ကြည့်ပါ။', ur:'یہ تقریب شہری گروپ 桃花台を考える会 شہر کے مشرقی علاقے کی ترقی کے دفتر کے ساتھ مشترکہ تجویزی منصوبے کے طور پر منعقد کرتا ہے۔ دیکھیں {a}علاقے کی سرگرمیاں{/a}۔', th:'จัดโดยกลุ่มพลเมือง 桃花台を考える会 ในฐานะโครงการเสนอความร่วมมือกับสำนักงานพัฒนาเขตตะวันออกของเมือง ดู {a}กิจกรรมในชุมชน{/a}'
  };
  // 地域協議会の催し（2026-10-05 追加）の本文。
  var BODY_COUNCIL = {
    ja:'地域協議会が開く催しです。市の地域協議会イベント案内に載っています。詳しくは{a}地域の取組{/a}をご覧ください。',
    en:'Held by a community council and listed in the city’s community council event guide. See {a}community efforts{/a}.',
    pt:'Organizado por um conselho comunitário e divulgado no guia de eventos dos conselhos comunitários da prefeitura. Ver {a}iniciativas locais{/a}.',
    vi:'Do hội đồng cộng đồng tổ chức, được đăng trong mục giới thiệu sự kiện của các hội đồng cộng đồng trên trang của thành phố. Xem {a}hoạt động của khu dân cư{/a}.',
    tl:'Isinasagawa ng isang konseho ng komunidad at nakalista sa gabay ng lungsod sa mga kaganapan ng mga konseho. Tingnan ang {a}mga gawain sa komunidad{/a}.',
    es:'Lo organiza un consejo comunitario y figura en la guía de eventos de los consejos comunitarios del municipio. Véase {a}iniciativas vecinales{/a}.',
    zh:'由地区协议会举办，刊登在市政府的地区协议会活动指南中。详情请见{a}地区行动{/a}。',
    id:'Diselenggarakan dewan komunitas dan tercantum di panduan acara dewan komunitas milik kota. Lihat {a}kegiatan warga{/a}.',
    ko:'지역 협의회가 여는 행사로, 시의 지역 협의회 행사 안내에 실려 있습니다. 자세한 내용은 {a}지역의 활동{/a}을 참고해 주세요.',
    ne:'सामुदायिक परिषद्ले गर्ने कार्यक्रम, नगरको सामुदायिक परिषद् कार्यक्रम सूचनामा राखिएको। हेर्नुहोस् {a}सामुदायिक गतिविधि{/a}।',
    tr:'Bir bölge konseyi tarafından düzenlenir ve belediyenin bölge konseyi etkinlik rehberinde yer alır. Bkz. {a}bölgedeki girişimler{/a}.',
    my:'ဒေသဆိုင်ရာ ကောင်စီက ကျင်းပပြီး မြို့တော်၏ ဒေသဆိုင်ရာ ကောင်စီ ပွဲလမ်းသတင်းတွင် ဖော်ပြထားသည်။ {a}ဒေသတွင်း လှုပ်ရှားမှုများ{/a} ကြည့်ပါ။', ur:'یہ تقریب ایک کمیونٹی کونسل منعقد کرتی ہے اور شہر کی کمیونٹی کونسل تقریبات کی رہنمائی میں درج ہے۔ دیکھیں {a}علاقے کی سرگرمیاں{/a}۔', th:'จัดโดยสภาชุมชน และอยู่ในรายการกิจกรรมของสภาชุมชนของเมือง ดู {a}กิจกรรมในชุมชน{/a}'
  };
  // 都市計画の動き（東部地域）の日程（2026-10-18 追加）の本文。
  var BODY_TOSHI = {
    ja:'市の都市計画課が公表している、東部地域に関係する日程です。詳しくは{a}都市計画の動き（東部地域）{/a}をご覧ください。',
    en:'A date published by the city’s Urban Planning Division for a matter concerning the eastern district. See {a}city planning updates (eastern district){/a}.',
    pt:'Data divulgada pela Divisão de Planejamento Urbano da prefeitura, sobre um assunto da zona leste. Ver {a}planejamento urbano (zona leste){/a}.',
    vi:'Lịch do Phòng Quy hoạch đô thị của thành phố công bố, liên quan đến khu vực phía Đông. Xem {a}động thái quy hoạch đô thị (khu vực phía Đông){/a}.',
    tl:'Petsang inilathala ng Urban Planning Division ng lungsod tungkol sa silangang distrito. Tingnan ang {a}pagpaplano ng lungsod (silangang distrito){/a}.',
    es:'Fecha publicada por la División de Planificación Urbana del municipio sobre un asunto de la zona este. Véase {a}planificación urbana (zona este){/a}.',
    zh:'市城市规划课公布的、与东部地区有关的日程。详情请见{a}城市规划动态（东部地区）{/a}。',
    id:'Jadwal yang diumumkan Divisi Tata Kota pemerintah kota, terkait wilayah timur. Lihat {a}perkembangan tata kota (wilayah timur){/a}.',
    ko:'시의 도시계획과가 공표한, 동부 지역과 관련된 일정입니다. 자세한 내용은 {a}도시계획 동향(동부 지역){/a}을 참고해 주세요.',
    ne:'नगरको सहरी योजना शाखाले सार्वजनिक गरेको, पूर्वी क्षेत्रसँग सम्बन्धित मिति। हेर्नुहोस् {a}सहरी योजनाका गतिविधि (पूर्वी क्षेत्र){/a}।',
    tr:'Belediyenin Şehir Planlama Bölümü’nün doğu bölgesiyle ilgili duyurduğu tarih. Bkz. {a}şehir planlaması gelişmeleri (doğu bölgesi){/a}.',
    my:'မြို့တော်၏ မြို့ပြစီမံကိန်းဌာနက ထုတ်ပြန်ထားသော အရှေ့ပိုင်းဒေသနှင့် သက်ဆိုင်သည့် ရက်စွဲ။ {a}မြို့ပြစီမံကိန်း လှုပ်ရှားမှုများ (အရှေ့ပိုင်း){/a} ကြည့်ပါ။', ur:'مشرقی علاقے سے متعلق معاملے کے لیے شہر کے شعبۂ شہری منصوبہ بندی کی شائع کردہ تاریخ۔ دیکھیں {a}شہری منصوبہ بندی کی تازہ معلومات (مشرقی علاقہ){/a}۔', th:'วันที่ที่ฝ่ายผังเมืองของเมืองประกาศสำหรับเรื่องที่เกี่ยวกับเขตตะวันออก ดู {a}ความเคลื่อนไหวด้านผังเมือง (เขตตะวันออก){/a}'
  };
  // 都市計画の意見書の締切に添える1行（events の notes。2026-12-28 ユーザー決定）
  var NOTE_TOSHI = {
    arrive:  {ja:'この日までに届いたものが受け付けられます（必着）。', en:'Opinions must arrive by this date.', pt:'As opiniões precisam chegar até esta data.', vi:'Ý kiến phải đến nơi chậm nhất vào ngày này.', tl:'Dapat makarating ang mga opinyon sa petsang ito o bago nito.', es:'Las opiniones deben llegar a más tardar en esta fecha.', zh:'意见书须在当天之前（含当天）送达。', id:'Pendapat harus sudah diterima paling lambat tanggal ini.', ko:'이날까지 도착한 것만 접수됩니다(필착).', ne:'राय यो मितिसम्म पुगिसक्नुपर्छ।', tr:'Görüşlerin en geç bu tarihte ulaşmış olması gerekir.', my:'အကြံပြုချက်များသည် ဤရက်နောက်ဆုံးထား၍ ရောက်ရှိရပါမည်။', ur:'رائے اس تاریخ تک پہنچ جانی چاہیے۔', th:'ความเห็นต้องส่งถึงภายในวันนี้'},
    limited: {ja:'意見書を出せるのは、区域内の土地の所有者など、利害関係のある人に限られます。', en:'Only landowners in the area and others with a legal interest may submit one.', pt:'Só podem enviar os proprietários de terrenos na área e outras pessoas com interesse legal.', vi:'Chỉ chủ đất trong khu vực và những người có quyền lợi liên quan theo luật mới được nộp.', tl:'Ang mga may-ari ng lupa sa lugar at iba pang may legal na interes lamang ang maaaring magsumite.', es:'Solo pueden presentarlas los propietarios de terrenos de la zona y otras personas con interés legal.', zh:'仅限区域内的土地所有者等利害关系人提交。', id:'Hanya pemilik tanah di kawasan itu dan pihak lain yang berkepentingan menurut hukum yang dapat mengajukannya.', ko:'의견서는 구역 안의 토지 소유자 등 이해관계가 있는 사람만 낼 수 있습니다.', ne:'क्षेत्रभित्रका जग्गाधनी र कानुनी सरोकार भएका अन्य व्यक्तिले मात्र बुझाउन सक्छन्।', tr:'Yalnızca bölgedeki arazi sahipleri ve yasal ilgisi bulunan diğer kişiler sunabilir.', my:'ဧရိယာအတွင်းရှိ မြေပိုင်ရှင်များနှင့် ဥပဒေအရ အကျိုးသက်ဆိုင်သူများသာ တင်သွင်းနိုင်ပါသည်။', ur:'صرف علاقے کے زمین مالکان اور قانونی مفاد رکھنے والے دیگر افراد ہی رائے جمع کرا سکتے ہیں۔', th:'ผู้ที่ส่งได้มีเฉพาะเจ้าของที่ดินในพื้นที่และผู้มีส่วนได้เสียตามกฎหมาย'}
  };
  // パブリックコメント（意見募集）の募集期間（2026-12-02 追加）の本文。
  var BODY_PUBCOM = {
    ja:'市が意見を募集している計画などです（東部・まちづくり・教育・子どもに関わるもの）。詳しくは{a}パブリックコメント（意見募集）{/a}をご覧ください。',
    en:'A city plan or similar open for public comments (related to the east, town planning, education or children). See {a}public comments{/a}.',
    pt:'Plano ou similar da prefeitura aberto a opiniões (ligado à zona leste, ao planejamento da cidade, à educação ou às crianças). Ver {a}consultas públicas{/a}.',
    vi:'Kế hoạch… mà thành phố đang lấy ý kiến (liên quan đến khu vực phía Đông, phát triển đô thị, giáo dục hoặc trẻ em). Xem {a}lấy ý kiến công chúng{/a}.',
    tl:'Plano ng lungsod na bukas sa mga opinyon (tungkol sa silangan, pagpaplano ng bayan, edukasyon o mga bata). Tingnan ang {a}public comment{/a}.',
    es:'Plan u otro documento municipal abierto a opiniones (relacionado con la zona este, el desarrollo de la ciudad, la educación o la niñez). Véase {a}consultas públicas{/a}.',
    zh:'市里正在征求意见的计划等（与东部、城市建设、教育、儿童有关）。详情请见{a}征求意见（公众意见征集）{/a}。',
    id:'Rencana kota yang sedang dibuka untuk pendapat publik (terkait wilayah timur, pembangunan kota, pendidikan, atau anak). Lihat {a}konsultasi publik{/a}.',
    ko:'시가 의견을 모집하고 있는 계획 등입니다(동부・마을 만들기・교육・어린이와 관련된 것). 자세한 내용은 {a}퍼블릭 코멘트(의견 모집){/a}를 참고해 주세요.',
    ne:'नगरले राय सङ्कलन गरिरहेको योजना आदि (पूर्वी क्षेत्र, सहर विकास, शिक्षा वा बालबालिकासँग सम्बन्धित)। हेर्नुहोस् {a}सार्वजनिक राय सङ्कलन{/a}।',
    tr:'Belediyenin görüş topladığı bir plan vb. (doğu bölgesi, şehir gelişimi, eğitim veya çocuklarla ilgili). Bkz. {a}kamuoyu görüşü{/a}.',
    my:'မြို့တော်က အကြံပြုချက် ကောက်ခံနေသော စီမံကိန်းစသည် (အရှေ့ပိုင်း၊ မြို့ပြဖွံ့ဖြိုးရေး၊ ပညာရေး သို့မဟုတ် ကလေးများနှင့် သက်ဆိုင်သည်)။ {a}အများပြည်သူ အကြံပြုချက်{/a} ကြည့်ပါ။', ur:'شہر کا کوئی منصوبہ وغیرہ جس پر عوامی رائے لی جا رہی ہے (مشرقی علاقہ، شہری ترقی، تعلیم یا بچوں سے متعلق)۔ دیکھیں {a}عوامی رائے{/a}۔', th:'แผนหรือเรื่องอื่นของเมืองที่เปิดรับฟังความคิดเห็น (เกี่ยวกับเขตตะวันออก การพัฒนาเมือง การศึกษา หรือเด็ก) ดู {a}การรับฟังความคิดเห็นสาธารณะ{/a}'
  };
  // 東部まちづくりの動き（市の東部まちづくり推進室）の日程（2026-12-27 追加）の本文。
  var BODY_TOBU = {
    ja:'市の東部まちづくり推進室が公表している日程です。詳しくは{a}東部まちづくりの動き{/a}と、市のページをご覧ください。',
    en:'A date published by the city’s Eastern District Development Office. See {a}eastern district development updates{/a} and the city’s page.',
    pt:'Data divulgada pelo Escritório de Desenvolvimento da Zona Leste da prefeitura. Ver {a}novidades da zona leste{/a} e a página da prefeitura.',
    vi:'Lịch do Phòng Xúc tiến Phát triển khu vực phía Đông của thành phố công bố. Xem {a}động thái phát triển khu vực phía Đông{/a} và trang của thành phố.',
    tl:'Petsang inilathala ng Eastern District Development Office ng lungsod. Tingnan ang {a}mga balita sa silangang distrito{/a} at ang pahina ng lungsod.',
    es:'Fecha publicada por la Oficina de Desarrollo de la Zona Este de la ciudad. Véanse {a}las novedades de la zona este{/a} y la página de la ciudad.',
    zh:'市东部城市建设推进室公布的日程。详情请见{a}东部城市建设动态{/a}和市政府页面。',
    id:'Jadwal yang diumumkan Kantor Pembangunan Wilayah Timur kota. Lihat {a}perkembangan wilayah timur{/a} dan halaman kota.',
    ko:'시의 동부 마을만들기 추진실이 공표한 일정입니다. 자세한 내용은 {a}동부 마을만들기 동향{/a}과 시 페이지를 참고해 주세요.',
    ne:'नगरको पूर्वी क्षेत्र विकास कार्यालयले सार्वजनिक गरेको मिति। हेर्नुहोस् {a}पूर्वी क्षेत्र विकासका गतिविधि{/a} र नगरको पृष्ठ।',
    tr:'Belediyenin Doğu Bölgesi Kalkınma Ofisi’nin duyurduğu tarih. Bkz. {a}doğu bölgesi gelişmeleri{/a} ve belediyenin sayfası.',
    my:'မြို့တော်၏ အရှေ့ပိုင်း မြို့ပြဖွံ့ဖြိုးရေးရုံးက ထုတ်ပြန်ထားသော ရက်စွဲဖြစ်သည်။ {a}အရှေ့ပိုင်းဒေသ ဖွံ့ဖြိုးရေး သတင်းများ{/a} နှင့် မြို့တော်စာမျက်နှာကို ကြည့်ပါ။',
    ur:'شہر کے مشرقی علاقے کے ترقیاتی دفتر کی شائع کردہ تاریخ۔ دیکھیں {a}مشرقی علاقے کی ترقی کی خبریں{/a} اور شہر کا صفحہ۔',
    th:'กำหนดการที่สำนักงานพัฒนาพื้นที่ฝั่งตะวันออกของเมืองเผยแพร่ ดู{a}ความเคลื่อนไหวของพื้นที่ฝั่งตะวันออก{/a}และหน้าเว็บของเมือง'
  };
  var MY_DIGITS = '၀၁၂၃၄၅၆၇၈၉';
  var extra = null;
  function fmtDay(k, lang) {
    var p = k.split('-');
    try { return new Intl.DateTimeFormat(LOCALE[lang] || 'en-US', {year:'numeric', month:'long', day:'numeric', weekday:'short'}).format(new Date(+p[0], +p[1] - 1, +p[2])); } catch (e) { return k; }
  }
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"]/g, function (c) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
  function todayIso() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }

  function listFor(year) {
    var h = document.querySelector('[data-i18n="schedule_' + (window.CSS && CSS.escape ? CSS.escape(String(year)) : String(year)) + '_h3"]');
    var el = h && h.nextElementSibling;
    while (el && !(el.classList && el.classList.contains('event-list'))) el = el.nextElementSibling;
    if (el) return el;
    var all = document.querySelectorAll('.event-list');
    return all.length ? all[all.length - 1] : null;
  }

  var gen = 0;
  function renderSchedule() {
    var my = ++gen;   // 描き直しが重なったら古いほうは捨てる（二重に差し込まない）
    if (!hasList || !extra || !extra.length) return;
    var lang = window.KomakiLang();
    var today = todayIso();
    window.KomakiHeadline.load().then(function (map) {
      if (my !== gen) return;
      document.querySelectorAll('.event-item[data-auto]').forEach(function (n) { n.remove(); });
      extra.forEach(function (x) {
        var t = x.src, key = x.key;
        // 終わった地域の取組（桃花台を考える会・地域協議会の催し）は一覧に出さない（2026-11-05 ユーザー指示）。
        // 都市計画・東部まちづくりの日程は市の動きなので、終わっても残す。
        if (t.kind !== 'toshi' && t.kind !== 'pubcom' && t.kind !== 'tobu' && key < today) return;
        var list = listFor(key.slice(0, 4));
        if (!list) return;
        var start = t.start || key;   // 期間（都市計画の閲覧・意見募集・申込み）は始まりの日から
        var last = t.until || key;    // 何日か続く催しは最終日まで
        var date = fmtDay(start, lang) + (start !== last ? (lang === 'ja' || lang === 'zh' ? ' 〜 ' : ' – ') + fmtDay(last, lang) : '');
        var state = last < today ? 'done' : start <= today ? 'current' : 'upcoming';
        var badge = window.KomakiEventStatus(state);
        var title = window.KomakiHeadline.text(map, t.title);
        var place = t.place ? window.KomakiHeadline.text(map, t.place) : '';
        var when = lang === 'ja' ? (t.date_note || '') : window.KomakiJaWhen(t.date_note || '', lang, {timeOnly: true});
        if (t.kind === 'tobu' && t.role === 'apply' && when && lang !== 'ja') when = '– ' + when;   // 受付は最終日のこの時刻まで
        var line = [place, when].filter(Boolean).join(lang === 'ja' || lang === 'zh' ? '　' : ' · ');
        var isCouncil = t.kind === 'council', isToshi = t.kind === 'toshi', isPubcom = t.kind === 'pubcom', isTobu = t.kind === 'tobu';
        var bodies = isCouncil ? BODY_COUNCIL : isToshi ? BODY_TOSHI : isPubcom ? BODY_PUBCOM : isTobu ? BODY_TOBU : BODY;
        var href = isToshi ? 'community.html#toshikeikaku' : isPubcom ? 'community.html#pubcom' : isTobu ? 'community.html#tobu-machi' : 'community.html#community-actions';
        var body = (bodies[lang] || bodies.en).replace('{a}', '<a href="' + href + '">').replace('{/a}', '</a>');
        var notes = (t.notes || []).map(function (n) { return NOTE_TOSHI[n] ? NOTE_TOSHI[n][lang] || NOTE_TOSHI[n].en : ''; }).filter(Boolean).join(lang === 'ja' || lang === 'zh' ? '' : ' ');
        var tags = isCouncil ? window.KomakiTokadaiEvents.TAG_COUNCIL : isToshi ? window.KomakiTokadaiEvents.TAG_TOSHI[t.role] : isPubcom ? window.KomakiTokadaiEvents.TAG_PUBCOM : isTobu ? window.KomakiTokadaiEvents.TAG_TOBU[t.role] : window.KomakiTokadaiEvents.TAG;
        var tag = tags[lang] || tags.en;
        var item = document.createElement('div');
        item.className = 'event-item ' + state;
        item.setAttribute('data-start', start);
        item.setAttribute('data-event-date', last);
        item.setAttribute('data-auto', isCouncil ? 'council' : isToshi ? 'toshi' : isPubcom ? 'pubcom' : isTobu ? 'tobu' : 'tokadai');
        // 「📅 カレンダーに追加」（KomakiIcs.attach）が読む印。何件目かはその日の予定の並びで決まる
        var same = allEvents[key];
        var at = (Array.isArray(same) ? same : [same]).indexOf(x.ev);
        if (at >= 0) item.setAttribute('data-ev', key + '|' + at);
        item.innerHTML = '<div class="event-date">' + esc(date) +
            '<span class="event-status ' + state + '" data-i18n="event_status_' + state + '">' + esc(badge) + '</span></div>' +
          '<div class="event-desc"><strong>' + (t.url && window.KomakiSafeUrl(t.url) !== '#'
              ? '<a class="title-link" href="' + esc(window.KomakiSafeUrl(t.url)) + '" target="_blank" rel="noopener">' + esc(title) + '</a>'
              : esc(title)) + esc(tag) + '</strong><br>' +
            (line ? esc(line) + '<br>' : '') + (notes ? esc(notes) + '<br>' : '') + body + '</div>';
        var before = null;
        list.querySelectorAll('.event-item').forEach(function (it) {
          if (!before && (it.getAttribute('data-start') || '') > start) before = it;
        });
        list.insertBefore(item, before);
      });
      document.querySelectorAll('.event-list').forEach(function (l) { window.KomakiIcs.attach(l); });
    });
  }

  function renderDigest() {
    if (!digest || !extra || !extra.length) return;
    if (digest.getAttribute('data-cd-done') === digest.innerHTML) return;   // すでに足してある
    var done = false;
    var html = digest.innerHTML.replace(/[0-9]+|[၀-၉]+/, function (m) {
      done = true;
      if (/^[0-9]+$/.test(m)) return String(+m + extra.length);
      var n = +m.split('').map(function (c) { return MY_DIGITS.indexOf(c); }).join('') + extra.length;
      return String(n).split('').map(function (c) { return MY_DIGITS[+c]; }).join('');
    });
    if (!done) return;
    digest.innerHTML = html;
    digest.setAttribute('data-cd-done', html);
  }

  var allEvents = {};
  window.KomakiEvents().then(function (r) {
    extra = r.extra || [];
    allEvents = r.events || {};
    renderSchedule();
    renderDigest();
  }).catch(function () {});
  document.addEventListener('komaki:i18n-applied', function () { renderSchedule(); renderDigest(); });
})();

/* ===== SCHEDULE JUMP（schedule.html。トップの「今後のスケジュール」から来たときの着地） =====
   2026-11-27 ユーザー指示：帯の各予定から、スケジュールの一覧のその予定へ飛ぶ。帯は予定を
   events.json のキー（終わりの日）と何件目か（data-ev="キー|n"）でしか知らないので、リンクは
   schedule.html#at-<キー>-<n> とし、ここで .event-item[data-ev] を探して着地する。自動で足す催し
   （TOKADAI SCHEDULE、data-auto）は後から描かれるので、見つかるまで最大6秒待つ。手書きの予定は
   本当の id（ev-…）があるので、ハッシュをそれに置き換える（そのまま共有できる URL にする）。
   見つからなければ主要イベント一覧の見出しへ。着地は1回だけ。 */
(function () {
  var m = /^#at-(\d{4}-\d{2}-\d{2})-(\d+)$/.exec(location.hash || '');
  if (!m || !document.querySelector('.event-list')) return;
  var sel = '.event-item[data-ev="' + m[1] + '|' + m[2] + '"]';
  var done = false, obs = null;
  function land(el) {
    if (done) return;
    done = true;
    if (obs) obs.disconnect();
    if (el.id) { try { history.replaceState(history.state, '', location.pathname + location.search + '#' + el.id); } catch (e) {} }
    // 辞書の適用や後から描く一覧で上の段の高さが変わるので、瞬時に合わせてから何度か合わせ直す
    // （なめらかなスクロールは途中のレイアウト変化で止まってしまう）。読者がスクロールしたらやめる。
    var moved = false, mine = false;
    // 自動の催しは辞書が当たるたびに描き直される（TOKADAI SCHEDULE）ので、毎回探し直す
    function cur() { return el.isConnected ? el : (document.querySelector(sel) || el); }
    function flash() {
      var x = cur();
      x.classList.add('just-landed');
      setTimeout(function () { x.classList.remove('just-landed'); }, 2400);
    }
    function align() {
      el = cur();
      if (moved || !el.isConnected) return;
      var r = el.getBoundingClientRect();
      mine = true;
      window.scrollTo(0, Math.max(0, window.scrollY + r.top - (window.innerHeight - r.height) / 2));
      setTimeout(function () { mine = false; }, 50);
    }
    ['wheel', 'touchstart', 'keydown'].forEach(function (t) {
      window.addEventListener(t, function () { if (!mine) moved = true; }, {passive: true, once: true});
    });
    setTimeout(function () { align(); flash(); }, 150);
    setTimeout(align, 700);
    setTimeout(function () { align(); if (!document.querySelector(sel + '.just-landed')) flash(); }, 1600);
  }
  function tryFind() { var el = document.querySelector(sel); if (el) land(el); return !!el; }
  if (tryFind()) return;
  if (window.MutationObserver) {
    obs = new MutationObserver(function () { tryFind(); });
    obs.observe(document.querySelector('main') || document.body, {childList: true, subtree: true});
  }
  setTimeout(function () {
    if (done) return;
    done = true;
    if (obs) obs.disconnect();
    var h = document.querySelector('[data-i18n-html="schedule_events_h2"]');
    if (h) h.scrollIntoView({block: 'start'});
  }, 6000);
})();

/* ===== PAST COMMUNITY EVENTS（schedule.html） =====
   2026-11-05 ユーザー指示：スケジュールの一覧では、すでに終わった「地域の取組」だけを隠す。
   対象は schedule.html で data-community を付けた手書きの予定（札が「住民有志」「地域協議会」のもの）。
   「終わった」は今日が最終日（data-event-date）より後のとき（当日は進行中として残す）。
   市の予定は終わっても残す。自動で足す催しは TOKADAI SCHEDULE が終わったものを差し込まない。
   地域の取組をスケジュールに足すときは、その .event-item に data-community を付けること。 */
(function () {
  var items = document.querySelectorAll('.event-item[data-community]');
  if (!items.length) return;
  var d = new Date();
  var today = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  items.forEach(function (it) {
    var end = it.getAttribute('data-event-date') || it.getAttribute('data-start') || '';
    if (end && end < today) it.hidden = true;
  });
})();

/* ===== HIDE PAST EVENTS（schedule.html） =====
   2026-11-07（日次アイデア 9/10 の案）：主要イベント一覧の「終わった予定を隠す」。
   ふだんは全部を見せる（年表として読む人がいるため）。押すと、最終日（data-event-date、無ければ data-start）が
   今日より前の予定を隠し、中身が全部隠れた h4・年の h3 も隠す。状態は localStorage の komaki_hide_done。
   隠すのは class（display:none）で、hidden は使わない — 地域の取組の過去分（PAST COMMUNITY EVENTS）の hidden と混ぜないため。
   自動で差し込まれる予定（TOKADAI SCHEDULE）や辞書の適用のあとも付け直す。 */
(function () {
  var box = document.getElementById('hide-done');
  if (!box) return;
  var wrap = box.closest('.hide-done-toggle');
  var sec = box.closest('section');
  var cnt = wrap.querySelector('.hide-done-n');
  var KEY = 'komaki_hide_done';
  var HID = 'is-past-hidden';
  try { box.checked = localStorage.getItem(KEY) === '1'; } catch (e) { /* 保存できない環境 */ }
  function today() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function apply() {
    var on = box.checked, t = today(), n = 0;
    sec.querySelectorAll('.event-item').forEach(function (it) {
      var end = it.getAttribute('data-event-date') || it.getAttribute('data-start') || '';
      var past = !!end && end < t;
      if (past && !it.hidden) n++;
      it.classList.toggle(HID, on && past);
    });
    sec.querySelectorAll('.event-list').forEach(function (list) {
      var vis = [].some.call(list.querySelectorAll('.event-item'), function (it) {
        return !it.hidden && !it.classList.contains(HID);
      });
      list.classList.toggle(HID, on && !vis);
      var h = list.previousElementSibling;
      if (h && h.tagName === 'H4') h.classList.toggle(HID, on && !vis);
    });
    sec.querySelectorAll('h3').forEach(function (h3) {
      var el = h3.nextElementSibling, any = false;
      while (el && el.tagName !== 'H3') {
        if (el.classList.contains('event-list') && !el.classList.contains(HID)) any = true;
        el = el.nextElementSibling;
      }
      h3.classList.toggle(HID, on && !any);
    });
    cnt.textContent = n ? ' (' + n + ')' : '';
    wrap.hidden = !n;
  }
  box.addEventListener('change', function () {
    try { localStorage.setItem(KEY, box.checked ? '1' : '0'); } catch (e) { /* 保存できない環境 */ }
    apply();
    if (window.KomakiCount) window.KomakiCount(box.checked ? 'schedule/hide-done' : 'schedule/show-done');
  });
  var raf = 0;
  function later() { if (!raf) raf = requestAnimationFrame(function () { raf = 0; apply(); }); }
  if (window.MutationObserver) new MutationObserver(later).observe(sec, { childList: true, subtree: true });
  document.addEventListener('komaki:i18n-applied', later);
  apply();
})();

/* ===== UPCOMING SCHEDULE EXPIRY ===== */
(function () {
  var bar = document.querySelector('.upcoming-bar');
  if (!bar) return;
  var d = new Date();
  var todayStr = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  var items = bar.querySelectorAll('.upcoming-item[data-expires]');
  var visible = 0;
  items.forEach(function (item) {
    if (item.dataset.expires < todayStr) {
      item.remove();
    } else {
      visible++;
    }
  });
  if (visible === 0) bar.style.display = 'none';
})();

/* ===== NEXT COUNTDOWN（index.html「今後のスケジュール」の帯） =====
   いちばん近い予定までの日数を「あと◯日」の札で出す。
   ・数えるのは data/events.json のうち "day": true の予定だけ。月単位・期間の予定は
     月末の日付で置いてあるので、印の無いものを数えると実在しない日を指してしまう。
   ・どれが大事な予定かはサイトが選ばない。日付が近い順にいちばん近いものを出すだけ
     （学年ビューで予定を選り分けないのと同じ理由）。同じ日に複数あれば全部並べる。
   ・同じ日付の .upcoming-item が帯にすでにあれば、行を増やさずその項目に札だけ付ける。
   ・文言は #countdown-strings の隠し要素（data-i18n）から読むので、辞書が差し替わる
     たびに（komaki:i18n-applied）描き直す。 */
(function () {
  var row = document.getElementById('next-countdown');
  var strings = document.getElementById('countdown-strings');
  if (!row || !strings) return;
  // 帯を UPCOMING BAR が予定データから描くときは、いちばん近い予定が必ず帯に入るので、この行は出さない
  if (document.querySelector('.upcoming-auto')) return;
  var bar = row.closest('.upcoming-bar');
  var LOCALE_MAP = { ja: 'ja-JP', en: 'en-US', pt: 'pt-BR', vi: 'vi-VN', tl: 'fil-PH', es: 'es-419', zh: 'zh-Hans-CN', id: 'id-ID', ko: 'ko-KR', ne: ['ne-NP', 'en-US'], tr: 'tr-TR', my: ['my-MM', 'en-US'], ur: 'ur-PK', th: 'th-TH-u-ca-gregory' };
  var next = null;   // { key: 'YYYY-MM-DD', days: n, list: [ev, …] }

  function str(k) {
    var n = strings.querySelector('[data-ck="' + k + '"]');
    return n ? n.textContent : '';
  }
  function chipText(days) {
    if (days === 0) return str('today');
    if (days === 1) return str('tomorrow');
    return str('days').replace('{n}', String(days));
  }

  function render() {
    document.querySelectorAll('.upcoming-countdown--on-item').forEach(function (n) { n.remove(); });
    row.hidden = true;
    if (!next) return;
    var lang = window.KomakiLang();
    var chip = chipText(next.days);
    var host = next.list.length === 1 &&
      bar.querySelector('.upcoming-item[data-expires="' + (window.CSS && CSS.escape ? CSS.escape(next.key) : next.key) + '"]:not(.upcoming-next)');
    if (host) {
      // 帯にその日の項目があれば、札は DATE COUNTDOWN（全ページ共通）が付けるのでここでは何もしない
    } else {
      var p = next.key.split('-');
      var d = new Date(+p[0], +p[1] - 1, +p[2]);
      var date = '';
      try {
        date = new Intl.DateTimeFormat(LOCALE_MAP[lang] || 'en-US', { month: 'short', day: 'numeric', weekday: 'short' }).format(d);
      } catch (e) { date = next.key; }
      row.querySelector('.upcoming-countdown').textContent = chip;
      row.querySelector('.upcoming-date').textContent = date;
      row.querySelector('.upcoming-name').textContent = next.list.map(function (ev) {
        return ev[lang] || ev.en || ev.ja || '';
      }).filter(Boolean).join(' ／ ');
      row.hidden = false;
    }
    if (bar) bar.style.display = '';
  }

  window.KomakiEvents()
    .then(function (data) {
      var events = data.events || {};
      var t = new Date(); t.setHours(0, 0, 0, 0);
      Object.keys(events).sort().some(function (key) {
        var p = key.split('-');
        var d = new Date(+p[0], +p[1] - 1, +p[2]);
        var days = Math.round((d - t) / 86400000);
        if (days < 0) return false;
        var list = (Array.isArray(events[key]) ? events[key] : [events[key]])
          .filter(function (ev) { return ev && ev.day === true; });
        if (!list.length) return false;
        next = { key: key, days: days, list: list };
        return true;
      });
      render();
    })
    .catch(function () {});
  document.addEventListener('komaki:i18n-applied', render);
})();

/* ===== UPCOMING BAR（index.html「今後のスケジュール」の帯を予定データから描く） =====
   2026-10-05 ユーザー指示：帯はスケジュールページ・カレンダーと正しく連動させ、随時更新されるようにする。
   元データはカレンダーと同じ KomakiEvents()（data/events.json＋自動で足す催し）。schedule.html の一覧と
   events.json の食い違いは auto_gates.py の check 9 が止める。
   ・終わっていない予定（キーの日付が今日以降。何日か続く予定は最終日 "until" が今日以降＝期間中は出し続ける）を、
     MAX（20）件まで。帯の枠は固定で、中身だけスクロール。
     並びは、開催日まで決まっている予定（"day": true と、始まりと終わりの日が決まった "span": true の期間）を先に、
     その日付の順で。月単位の予定（日が決まっていないもの）はその後ろに、始まる月の順で（2026-12-03 ユーザー指示
     「日付まで決まっているものは優先上位に」）。
     いちばん近い "day": true の予定は、MAX からはみ出しても必ず入れる（「あと◯日」の札が付く先）。
   ・日付は ja で「10月12日（月）」。他の言語は Intl で同じ情報（月・日・曜日）を出す。
     月単位・期間の予定（"day" の無いもの）は曜日を作らず「10月」「11月〜12月」と月だけを出す。
     今年でない日付には年を付ける。
   ・帯の最後の第1期再編（手書き。data-event-key）と同じ日の予定は描かない（二重になるため）。
   ・札「あと◯日」は日の決まった予定にだけ、DATE COUNTDOWN が data-countdown を見て付ける。
   ・2026-12-05 ユーザー指示：ジャンルごとに欄を分け、それぞれ上の並びで最大20件（欄ごとにスクロール）。
     ジャンルは3つ：学校再編（"reorg": true）／まちの計画・意見募集（都市計画・パブリックコメントの自動の催しと、
     events.json の "pubcom" の付いた予定）／地域の催し（それ以外：住民有志・地域協議会・神社仏閣・財団など）。
     いちばん近い "day": true の予定を必ず入れる決まりは欄ごとに守る。予定の無い欄は出さない。 */
(function () {
  // 日付の表記（ja「10月12日（月）」、他は Intl）を NOW AUTO（いまの状況の自動の行）と共有する
  window.KomakiDayLabel = function (k, lang) { return dayLabel(k, lang, new Date().getFullYear()); };
  window.KomakiMonthLabel = function (a, b, lang) { return monthLabel(a, b, lang, new Date().getFullYear()); };
  var boxes = {
    reorg: document.getElementById('upcoming-auto-reorg'),
    local: document.getElementById('upcoming-auto-local'),
    plan: document.getElementById('upcoming-auto-plan')
  };
  if (!boxes.reorg) return;
  function genre(ev) {
    if (ev.reorg === true) return 'reorg';
    if (ev._kind === 'toshi' || ev._kind === 'pubcom' || ev.pubcom || (ev._kind === 'tobu' && ev.span)) return 'plan';
    return 'local';
  }
  // 2026-12-02 ユーザー指示：最大20件。帯の枠の高さは固定で、中身（.upcoming-list）だけがスクロールする（css/style.css）
  var MAX = 20;
  var LOCALE = {ja:'ja-JP', en:'en-US', pt:'pt-BR', vi:'vi-VN', tl:'fil-PH', es:'es-419', zh:'zh-Hans-CN', id:'id-ID', ko:'ko-KR', ne: ['ne-NP', 'en-US'], tr:'tr-TR', my: ['my-MM', 'en-US'], ur:'ur-PK', th:'th-TH-u-ca-gregory'};
  var WD = '日月火水木金土';
  var skip = {};
  document.querySelectorAll('.upcoming-item[data-event-key]').forEach(function (n) { skip[n.getAttribute('data-event-key')] = true; });
  var items = null;

  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"]/g, function (c) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
  function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function toDate(k) { var p = k.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function fmt(d, lang, opt) {
    try { return new Intl.DateTimeFormat(LOCALE[lang] || 'en-US', opt).format(d); } catch (e) { return iso(d); }
  }
  function dayLabel(k, lang, thisYear) {
    var d = toDate(k), y = d.getFullYear() !== thisYear;
    if (lang === 'ja') return (y ? d.getFullYear() + '年' : '') + (d.getMonth() + 1) + '月' + d.getDate() + '日（' + WD[d.getDay()] + '）';
    var o = {month: 'short', day: 'numeric', weekday: 'short'};
    if (y) o.year = 'numeric';
    return fmt(d, lang, o);
  }
  function monthLabel(a, b, lang, thisYear) {
    var s = toDate(a), e = toDate(b);
    var same = s.getFullYear() === e.getFullYear() && s.getMonth() === e.getMonth();
    var ys = s.getFullYear() !== thisYear, ye = e.getFullYear() !== thisYear || s.getFullYear() !== e.getFullYear();
    if (lang === 'ja') {
      var one = function (d, y) { return (y ? d.getFullYear() + '年' : '') + (d.getMonth() + 1) + '月'; };
      return same ? one(e, ys) : one(s, ys) + '〜' + one(e, ye && e.getFullYear() !== s.getFullYear());
    }
    // 中国語・韓国語は 'long' だと「十月」になるので数字の月にする（日付の表記「10月12日」とそろえる）
    var opt = function (y) { var o = {month: (lang === 'zh' || lang === 'ko') ? 'numeric' : 'long'}; if (y) o.year = 'numeric'; return o; };
    return same ? fmt(e, lang, opt(ys)) : fmt(s, lang, opt(ys && s.getFullYear() !== e.getFullYear())) + ' – ' + fmt(e, lang, opt(ys || ye));
  }

  function render() {
    if (!items) return;
    Object.keys(boxes).forEach(function (g) {
      var box = boxes[g];
      if (!box) return;
      renderBox(box, items[g] || []);
      var group = box.closest('.upcoming-group');
      if (group && g !== 'reorg') group.hidden = !(items[g] || []).length;
    });
  }
  function renderBox(box, list) {
    var lang = window.KomakiLang();
    var kids = lang === 'ja' && document.documentElement.classList.contains('kids-mode');
    var thisYear = new Date().getFullYear();
    box.innerHTML = list.map(function (it) {
      var ev = it.ev;
      var name = kids ? ev.ja : (ev[lang] || ev.en || ev.ja || '');
      // span: true（都市計画の閲覧・意見募集の期間）は始まりと終わりの日が決まっているので日付まで出す
      // 何日か続く予定（"day": true ＋ "until"）は「11月13日（金）〜11月15日（日）」と最終日まで出す
      var multi = ev.day === true && ev.until && ev.until > it.key;
      var date = multi ? dayLabel(it.key, lang, thisYear) + (lang === 'ja' || lang === 'zh' ? '〜' : ' – ') + dayLabel(ev.until, lang, thisYear)
        : ev.day === true ? dayLabel(it.key, lang, thisYear)
        : ev.span === true ? dayLabel(ev.start, lang, thisYear) + (lang === 'ja' || lang === 'zh' ? '〜' : ' – ') + dayLabel(it.key, lang, thisYear)
        : monthLabel(ev.start || it.key, it.key, lang, thisYear);
      // 「あと◯日」は日の決まった予定だけ（data-countdown）。月単位の予定に data-expires を付けると、
      // 同じ日付キーに "day": true の予定があるとき DATE COUNTDOWN が札を付けてしまう。
      // 始まっている予定（期間中）には「あと◯日」を付けない
      return '<div class="upcoming-item"' + (ev.day === true && it.key >= it.today ? ' data-countdown="' + esc(it.key) + '"' : ' data-key="' + esc(it.key) + '"') +
               ' data-ev="' + esc(it.key + '|' + it.idx) + '">' +
               '<span class="upcoming-date">' + esc(date) + '</span>' +
               // 押すとスケジュールページのその予定へ（2026-11-27 ユーザー指示。着地は SCHEDULE JUMP）
               '<a class="upcoming-name upcoming-link" href="schedule.html#at-' + esc(it.key + '-' + it.idx) + '">' + esc(name) + '</a>' +
             '</div>';
    }).join('');
    var bar = box.closest('.upcoming-bar');
    if (bar && list.length) bar.style.display = '';
    window.KomakiIcs.attach(box);   // 「📅」（帯ではアイコンだけ）
  }

  window.KomakiEvents().then(function (data) {
    var events = data.events || {};
    var today = iso(new Date());
    var all = [];
    Object.keys(events).forEach(function (k) {
      if (skip[k]) return;
      (Array.isArray(events[k]) ? events[k] : [events[k]]).forEach(function (ev) {
        if (!ev) return;
        // 何日か続く予定は最終日（"until"）まで帯に出し続ける（2026-11-15 ユーザー指示）
        var last = ev.day === true && ev.until && ev.until > k ? ev.until : k;
        if (last < today) return;
        // 開催日まで決まっている予定（dated）を先に並べる（2026-12-03 ユーザー指示）
        var dated = ev.day === true || ev.span === true;
        all.push({key: k, ev: ev, today: today, idx: (Array.isArray(events[k]) ? events[k].indexOf(ev) : 0), dated: dated, sort: (ev.day === true ? k : (ev.start || k))});
      });
    });
    all.sort(function (a, b) {
      if (a.dated !== b.dated) return a.dated ? -1 : 1;
      return a.sort < b.sort ? -1 : a.sort > b.sort ? 1 : (a.key < b.key ? -1 : a.key > b.key ? 1 : 0);
    });
    items = {};
    Object.keys(boxes).forEach(function (g) {
      var mine = all.filter(function (x) { return genre(x.ev) === g; });
      var pick = mine.slice(0, MAX);
      var nextDay = mine.filter(function (x) { return x.ev.day === true && x.key >= today; })[0];
      if (nextDay && pick.indexOf(nextDay) === -1) pick.push(nextDay);
      items[g] = pick;
    });
    render();
  }).catch(function () {});
  document.addEventListener('komaki:i18n-applied', render);
})();

/* ===== NOW BAR（index.html「いまの状況」） =====
   2026-10-05 ユーザー指示：過ぎた日付の内容を「これから」のように残さない。now_text の中で
   これからの予定・続いていることは <span data-until="YYYY-MM-DD"> で囲んであり、その日を過ぎたら
   ここで画面から外す。済んだこと（data-past、過去形で書く）も、2日過ぎたら外す（2026-12-19 ユーザー指示）。
   辞書が当たるたびに中身ごと書き換わるので、komaki:i18n-applied のたびに外し直す。
   文面そのものは手書きで随時更新する欄（外すのは書き直しが間に合わなかったときの保険）。 */
(function () {
  var el = document.querySelector('.now-text');
  if (!el) return;
  function prune() {
    var d = new Date();
    var today = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    el.querySelectorAll('[data-until]').forEach(function (n) {
      if ((n.getAttribute('data-until') || '') < today) n.remove();
    });
    var y = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1);
    var yesterday = y.getFullYear() + '-' + String(y.getMonth() + 1).padStart(2, '0') + '-' + String(y.getDate()).padStart(2, '0');
    el.querySelectorAll('[data-past]').forEach(function (n) {
      if ((n.getAttribute('data-past') || '') < yesterday) n.remove();
    });
  }
  prune();
  document.addEventListener('komaki:i18n-applied', prune);
})();

/* ===== NOW AUTO（index.html「いまの状況」の自動の文。2026-12-02 ユーザー指示、12-03 に作り直し） =====
   12-02「いまの状況は常に最新の情報で。前日とまったく同じ内容は載せない」
   12-03「学校再編に関する話題だけ1パラグラフでまとめて毎日文面が変わるように」
   手書きの now_text（いまどんな段階かの核）の直後に、同じ段落の続きとして文をつなげる。
   使う予定は events.json の "reorg": true（学校再編・閉校・新しい学校区に直接かかわるもの。お別れの催しを含む）だけ。
   自動で足される催し・都市計画・パブリックコメントは印が無いので出ない。
     ① 開校までのカウントダウン：帯の手書きの第1期再編（.upcoming-item[data-event-key]）の日まで。過ぎたら出さない
     ② 最近済んだこと：きのう終わった日の決まった予定だけを最大2件、過去の書き方で。2日過ぎたら出さない
        （2026-12-19 ユーザー指示。それまでは7日間出していた。何日か続く予定は最終日から数える）
     ③ いまの時期のこと：今日がその日の予定（最大2件）と、月単位の予定（"start"〜キーの月）で今日がその間にあるもの
        1件（同じ月の予定が並ぶと「12月には…。12月には…。」と続くので、1日1件にして日ごとに入れ替える）
     ④ 次の予定：いちばん近い "day": true の予定と「あと◯日」
   文型は辞書の now_auto_*（各2通り）を日付の偶奇で交互に使い、同じ種類の件が多いときは日ごとに順番をずらす。
   カウントダウンの日数と時点（now_asof_day）が毎日変わるので、前日と同じ文面にはならない。AI は使わない。
   辞書の文型は index.html の隠し要素 #now-auto-strings にある（main.js は辞書を直接読めないため）。 */
(function () {
  var body = document.querySelector('.now-body');
  var text = body && body.querySelector('.now-text');
  var strings = document.getElementById('now-auto-strings');
  if (!body || !text || !strings || !window.KomakiEvents) return;
  var line = document.createElement('span');
  line.className = 'now-auto';
  text.parentNode.insertBefore(line, text.nextSibling);
  var events = null;
  var openEl = document.querySelector('.upcoming-item[data-event-key]');
  var openKey = openEl ? openEl.getAttribute('data-event-key') : '';

  function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function toDate(k) { var p = k.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function str(k) { var n = strings.querySelector('[data-nk="' + k + '"]'); return n ? n.textContent : ''; }
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"]/g, function (c) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
  function left(days) {
    if (days === 0) return str('today');
    if (days === 1) return str('tomorrow');
    return str('days').replace('{n}', String(days));
  }
  function fill(tpl, o) {
    return tpl.replace(/\{(\w+)\}/g, function (m, k) { return o[k] != null ? '<b>' + esc(o[k]) + '</b>' : m; });
  }
  // 同じ種類の件が多いときは、日ごとに先頭をずらす（毎日同じ件だけが出ないように）
  function rotate(arr, n) { if (!arr.length) return arr; var r = n % arr.length; return arr.slice(r).concat(arr.slice(0, r)); }
  function monthStart(k) { return k.slice(0, 8) + '01'; }

  function render() {
    if (!events) return;
    var lang = window.KomakiLang();
    var kids = lang === 'ja' && document.documentElement.classList.contains('kids-mode');
    var t = new Date(); t.setHours(0, 0, 0, 0);
    var today = iso(t), day = Math.round(t.getTime() / 864e5), v = day % 2 === 0 ? 'a' : 'b';
    var yesterday = iso(new Date(t.getFullYear(), t.getMonth(), t.getDate() - 1));
    var label = function (ev) { return kids ? ev.ja : (ev[lang] || ev.en || ev.ja || ''); };
    var fmt = function (k) { return window.KomakiDayLabel ? window.KomakiDayLabel(k, lang) : k; };
    var fmtMonth = function (a, b) { return window.KomakiMonthLabel ? window.KomakiMonthLabel(a, b, lang) : b; };
    var done = [], now = [], next = null;
    Object.keys(events).forEach(function (k) {
      (Array.isArray(events[k]) ? events[k] : [events[k]]).forEach(function (ev) {
        if (!ev || ev.reorg !== true || k === openKey) return;
        if (ev.day === true) {
          var end = ev.until && ev.until > k ? ev.until : k;
          if (end === yesterday) done.push({ev: ev, end: end});
          else if (k <= today && end >= today) now.push({ev: ev, today: true});
          else if (k > today && (!next || k < next.start)) next = {ev: ev, start: k};
        } else if (k >= today && monthStart(ev.start || k) <= today) {
          // 月単位の予定：始まる月の1日からキーの日（月末）までを「いまの時期」とする
          // すでに始まった月は出さず、今月から書く（12月に「11月〜12月には」と出さないため）
          var from = ev.start || k;
          if (monthStart(from) < monthStart(today)) from = monthStart(today);
          now.push({ev: ev, from: from, to: k});
        }
      });
    });
    done.sort(function (a, b) { return a.end < b.end ? 1 : -1; });
    now.sort(function (a, b) { return (a.to || today) < (b.to || today) ? -1 : 1; });
    var parts = [];
    if (openKey && openKey > today) {
      var dc = Math.round((toDate(openKey) - t) / 864e5);
      parts.push(fill(str('count_' + v), {n: String(dc)}));
    }
    rotate(done, day).slice(0, 2).forEach(function (x) {
      parts.push(fill(str('done_' + v), {name: label(x.ev), date: fmt(x.end)}));
    });
    now.filter(function (x) { return x.today; }).slice(0, 2).forEach(function (x) {
      parts.push(fill(str('today_ev'), {name: label(x.ev)}));
    });
    rotate(now.filter(function (x) { return !x.today; }), day).slice(0, 1).forEach(function (x) {
      parts.push(fill(str('month_' + v), {name: label(x.ev), date: fmtMonth(x.from, x.to)}));
    });
    if (next) {
      var dn = Math.round((toDate(next.start) - t) / 864e5);
      parts.push(fill(str('next_' + v), {name: label(next.ev), date: fmt(next.start), left: left(dn)}));
    }
    var sep = lang === 'ja' || lang === 'zh' ? '' : ' ';
    line.innerHTML = parts.length ? sep + parts.join(sep) : '';
    line.hidden = !parts.length;
    // 時点も今日の日付まで（JavaScript が動かないときは辞書の now_asof＝月だけのまま）
    var asof = body.querySelector('[data-i18n="now_asof"]');
    if (asof && str('asof')) asof.textContent = str('asof').replace('{date}', fmt(today));
  }
  window.KomakiEvents().then(function (r) { events = r.events || {}; render(); }).catch(function () {});
  document.addEventListener('komaki:i18n-applied', render);
})();

/* ===== DATED TEXT（日付を過ぎた文・カードを外す。2026-11-07、日次アイデア 11/3） =====
   いまの状況（NOW BAR）と同じ考え方を本文全体に広げたもの。
   ・<span data-until="YYYY-MM-DD"> … その日を過ぎたら外す（辞書の文の中で使う。例：PR カードの音楽まつりの1文）
   ・data-expires="YYYY-MM-DD" の要素 … その日を過ぎたら隠す（例：aside.pr-card。ポスターに日付が入っているため）
   「今後のスケジュール」の帯の .upcoming-item は UPCOMING SCHEDULE EXPIRY が受け持つので触らない。
   辞書が当たるたびに中身が書き換わるので、komaki:i18n-applied のたびに外し直す。 */
(function () {
  var main = document.querySelector('main');
  if (!main) return;
  function today() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function prune() {
    var t = today();
    main.querySelectorAll('[data-until]').forEach(function (n) {
      if ((n.getAttribute('data-until') || '') < t) n.remove();
    });
    main.querySelectorAll('[data-expires]:not(.upcoming-item)').forEach(function (n) {
      if ((n.getAttribute('data-expires') || '9999') < t) n.style.display = 'none';
    });
  }
  prune();
  document.addEventListener('komaki:i18n-applied', prune);
})();

/* ===== PLAN STEPS（schedule.html の段階の図と「いまの時期」。2026-11-21、日次アイデア 9/17・11/15） =====
   図の中身は下の縦の年表（.tl-item）から作る。段階の名前と状態（完了・進行中・予定・未定）を2か所に書かないため。
   読み上げ・原文併記・検索の索引からは外してある（同じ文が年表にあるので）。 */
(function () {
  var box = document.getElementById('plan-steps');
  if (!box) return;
  var items = Array.prototype.slice.call(document.querySelectorAll('.timeline .tl-item'));
  items.forEach(function (it, i) { if (!it.id) it.id = 'tl-phase-' + (i + 1); });
  function jst() {
    return new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
  }
  function draw() {
    box.textContent = '';
    items.forEach(function (it, i) {
      var dot = it.querySelector('.tl-dot'), title = it.querySelector('.tl-title');
      if (!dot || !title) return;
      var st = ['done', 'current', 'tbd'].filter(function (c) { return dot.classList.contains(c); })[0] || 'next';
      var li = document.createElement('li'), a = document.createElement('a'), n = document.createElement('span'), t = document.createElement('span');
      li.className = 'plan-step is-' + st;
      a.href = '#' + it.id;
      if (st === 'current') a.setAttribute('aria-current', 'step');
      n.className = 'plan-step-n'; n.textContent = i + 1;
      t.className = 'plan-step-t'; t.textContent = title.textContent;
      a.appendChild(n); a.appendChild(t); li.appendChild(a); box.appendChild(li);
    });
    box.hidden = false;
    var cur = box.querySelector('.is-current');
    if (cur && box.scrollWidth > box.clientWidth) box.scrollLeft = cur.offsetLeft - (box.clientWidth - cur.offsetWidth) / 2;
    var t = jst();
    document.querySelectorAll('.prep-item').forEach(function (li) {
      var on = li.getAttribute('data-start') <= t && t <= li.getAttribute('data-until');
      li.classList.toggle('is-now', on);
      var mark = li.querySelector('.prep-now');
      if (mark) mark.hidden = !on;
    });
  }
  draw();
  document.addEventListener('komaki:i18n-applied', draw);
})();

/* ===== CHILD ESTIMATE（index.html のヒーロー、東部地域の0〜17歳・当サイトの推定） =====
   2026-10-22 ユーザー指示（ヒーローに大きく）。data/child_estimate.json（build_child_estimate.py が市の人口統計から生成）の
   base_value × exp(daily_rate × 経過日数) を、日本時間の今日の日付で計算する。ワークフローが止まっても
   日付が変われば数字は変わる。小数第1位まで出すのは毎日必ず数字が切り替わるようにするため（一の位だと
   1日の動きが1人未満で変わらない日が出る）。増減は出さない（同日ユーザー指示）。
   文言は辞書の child_est_num / child_est_asof / child_est_official（隠し要素 [data-ce] から読む）。
   読み込みに失敗したら枠ごと出さない。 */
(function () {
  var box = document.getElementById('child-estimate');
  if (!box) return;
  var LOCALE = {ja:'ja-JP', en:'en-US', pt:'pt-BR', vi:'vi-VN', tl:'fil-PH', es:'es-419', zh:'zh-Hans-CN', id:'id-ID', ko:'ko-KR', ne: ['ne-NP', 'en-US'], tr:'tr-TR', my: ['my-MM', 'en-US'], ur:'ur-PK', th:'th-TH-u-ca-gregory'};
  var data = null;
  function tpl(k) {
    var n = box.querySelector('[data-ce="' + k + '"]');
    return n ? n.textContent : '';
  }
  function utc(iso) {
    var p = iso.split('-');
    return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]));
  }
  function todayJst() {
    // 'en-CA' は YYYY-MM-DD で出る
    try { return new Intl.DateTimeFormat('en-CA', {timeZone: 'Asia/Tokyo'}).format(new Date()); }
    catch (e) { var d = new Date(Date.now() + 9 * 3600e3); return d.toISOString().slice(0, 10); }
  }
  function render() {
    if (!data) return;
    var lang = window.KomakiLang();
    var loc = LOCALE[lang] || 'ja-JP';
    var today = todayJst();
    var days = Math.round((utc(today) - utc(data.base_date)) / 864e5);
    var v = data.base_value * Math.exp(data.daily_rate * days);
    function num(x, digits) {
      return new Intl.NumberFormat(loc, {minimumFractionDigits: digits, maximumFractionDigits: digits}).format(x);
    }
    function day(iso) {
      return utc(iso).toLocaleDateString(loc, {year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC'});
    }
    // 数字だけを大きく出すため、雛形の {n} の前後（「人」など）は別の文字として置く
    var parts = tpl('num').split('{n}'), out = document.getElementById('child-est-num');
    var big = document.createElement('span');
    big.className = 'n';
    big.textContent = num(v, 1);
    out.textContent = '';
    out.appendChild(document.createTextNode(parts[0] || ''));
    out.appendChild(big);
    out.appendChild(document.createTextNode(parts.slice(1).join('') || ''));
    document.getElementById('child-est-asof').textContent = tpl('asof').replace('{date}', day(today));
    document.getElementById('child-est-official').textContent =
      tpl('official').replace('{date}', day(data.official.date)).replace('{n}', num(data.official.children, 0));
    drawAges(num, day);
    box.hidden = false;
  }
  // 年齢別の人数（市の公表値を東部で合算）。文字の読める表のまま棒を添える。増減は出さない
  function drawAges(num, day) {
    var wrap = document.getElementById('child-est-ages'), ages = data.official.by_age;
    if (!wrap || !Array.isArray(ages) || ages.length !== 18) return;
    var max = Math.max.apply(null, ages);
    if (!(max > 0)) return;
    var table = document.createElement('table');
    var cap = document.createElement('caption');
    cap.textContent = tpl('age_h');
    table.appendChild(cap);
    var body = document.createElement('tbody');
    ages.forEach(function (n, i) {
      var tr = document.createElement('tr');
      var th = document.createElement('th');
      th.scope = 'row';
      th.textContent = tpl('age_unit').replace('{n}', num(i, 0));
      var bar = document.createElement('td');
      bar.className = 'child-age-bar';
      bar.setAttribute('aria-hidden', 'true');
      var fill = document.createElement('span');
      fill.style.width = (n / max * 100).toFixed(1) + '%';
      bar.appendChild(fill);
      var val = document.createElement('td');
      val.className = 'child-age-n';
      val.textContent = num(n, 0);
      tr.appendChild(th); tr.appendChild(bar); tr.appendChild(val);
      body.appendChild(tr);
    });
    table.appendChild(body);
    var note = document.createElement('p');
    note.className = 'child-ages-note';
    note.textContent = tpl('age_note').replace('{date}', day(data.official.date));
    wrap.textContent = '';
    wrap.appendChild(table);
    wrap.appendChild(note);
    wrap.hidden = false;
  }
  fetch('data/child_estimate.json', {cache: 'no-cache'}).then(function (r) {
    if (!r.ok) throw new Error(r.status);
    return r.json();
  }).then(function (d) {
    if (typeof d.base_value !== 'number' || typeof d.daily_rate !== 'number' || !d.base_date || !d.official ||
        !d.official.date || typeof d.official.children !== 'number') return;
    data = d;
    render();
  }).catch(function () {});
  document.addEventListener('komaki:i18n-applied', render);
})();

/* ===== DATE COUNTDOWN（全ページ）=====
   2026-09-28 ユーザー指示。「あと◯日」をトップだけでなく、全ページの「日付の決まっているもの」
   すべてに付ける。対象は次の2種類：
   ・スケジュールの項目（.event-item / .status-item / .upcoming-item）。data-start（と data-event-date）が
     data/events.json（と桃花台を考える会の催し）の "day": true の日に当たるものだけ。月単位の予定は月末などの仮の日付で置いてあるので、
     印の無いものを数えると実在しない日を指してしまう（NEXT COUNTDOWN と同じ考え方）。
     .upcoming-item は data-expires をその日とみなす。
   ・自動で描かれる一覧のうち、描画側が data-countdown="YYYY-MM-DD" を付けたもの
     （地域の取組・東部まちづくりの「これからの催し」・地域協議会のイベント案内）。
   今日より前の日には付けない。文字は CSS の ::after（attr(data-cd)）で出す — 読み上げ・
   原文併記は textContent を拾うので、文字で入れると「あと◯日」が混ざってしまう。
   文言は辞書の cd_days / cd_today / cd_tomorrow と同じ値。main.js は辞書を読めないのでここに持つ —
   辞書を直したらここも直すこと。 */
(function () {
  var CD = {
    ja: ['あと{n}日', '今日', '明日'], kids: ['あと{n}日', 'きょう', 'あした'],
    en: ['in {n} days', 'today', 'tomorrow'], pt: ['em {n} dias', 'hoje', 'amanhã'],
    vi: ['còn {n} ngày', 'hôm nay', 'ngày mai'], tl: ['{n} araw na lang', 'ngayon', 'bukas'],
    es: ['en {n} días', 'hoy', 'mañana'], zh: ['还有{n}天', '今天', '明天'],
    id: ['{n} hari lagi', 'hari ini', 'besok'], ko: ['{n}일 남음', '오늘', '내일'],
    ne: ['{n} दिन बाँकी', 'आज', 'भोलि'], tr: ['{n} gün kaldı', 'bugün', 'yarın'],
    my: ['နောက် {n} ရက်', 'ယနေ့', 'မနက်ဖြန်'],
    ur: ['{n} دن باقی', 'آج', 'کل'], th: ['อีก {n} วัน', 'วันนี้', 'พรุ่งนี้']
  };
  // 札を入れる場所。.event-date / .status-content は辞書が当たるたびに中身ごと書き換わるので、
  // komaki:i18n-applied のたびに付け直す。
  var HOSTS = [
    ['.event-item', '.event-date'], ['.status-item', '.status-content'], ['.upcoming-item', null],
    ['.action-item', '.action-head'], ['.tobu-item', '.tobu-head'], ['.ce-item', '.ce-head']
  ];
  var dayset = null;

  function text(days) {
    var lang = window.KomakiLang();
    var kids = lang === 'ja' && document.documentElement.classList.contains('kids-mode');
    var row = kids ? CD.kids : (CD[lang] || CD.en);
    if (days === 0) return row[1];
    if (days === 1) return row[2];
    return row[0].replace('{n}', String(days));
  }
  function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  // 期間の予定（開始日・終了日とも "day": true のもの。例：申請書類の提出期間、11/13〜15 の催し）は、
  // 始まる前は開始日まで、期間中は終了日まで（締切まで）を数える。月単位の予定は開始日に
  // "day": true が無いので、ここで拾われることはない。
  function dateOf(el, today) {
    var c = el.getAttribute('data-countdown');
    if (c) return c;
    if (!dayset) return '';
    if (el.classList.contains('upcoming-item')) {
      var x = el.getAttribute('data-expires') || '';
      return x && dayset[x] ? x : '';
    }
    var s = el.getAttribute('data-start') || '', e = el.getAttribute('data-event-date') || s;
    if (!s || !dayset[s] || !dayset[e]) return '';
    return s >= today ? s : e;
  }

  var busy = false;
  function render() {
    if (busy) return;
    busy = true;
    try {
      var t = new Date(); t.setHours(0, 0, 0, 0);
      var today = iso(t);
      HOSTS.forEach(function (h) {
        document.querySelectorAll(h[0]).forEach(function (el) {
          var d = dateOf(el, today);
          var old = el.querySelector(':scope > .countdown-chip, :scope ' + (h[1] || '') + ' > .countdown-chip');
          if (!d || d < today) { if (old) old.remove(); return; }
          var p = d.split('-');
          var days = Math.round((new Date(+p[0], +p[1] - 1, +p[2]) - t) / 86400000);
          var label = text(days);
          if (old && old.getAttribute('data-cd') === label) return;
          if (old) old.remove();
          var host = (h[1] && el.querySelector(h[1])) || el;
          var chip = document.createElement('span');
          chip.className = 'countdown-chip';
          chip.setAttribute('data-cd', label);
          if (host === el) host.insertBefore(chip, host.firstChild); else host.appendChild(chip);
        });
      });
    } finally { busy = false; }
  }

  var timer = null;
  function soon() { clearTimeout(timer); timer = setTimeout(render, 60); }
  window.KomakiEvents()
    .then(function (data) {
      dayset = {};
      var ev = data.events || {};
      Object.keys(ev).forEach(function (k) {
        var list = Array.isArray(ev[k]) ? ev[k] : [ev[k]];
        if (list.some(function (x) { return x && x.day === true; })) dayset[k] = true;
      });
      render();
    })
    .catch(function () { dayset = {}; render(); });
  document.addEventListener('komaki:i18n-applied', soon);
  // 自動取得の一覧はあとから描かれるので、main の中身が増えたら付け直す
  var main = document.querySelector('main');
  if (main && window.MutationObserver) {
    new MutationObserver(function (ms) {
      if (busy) return;
      for (var i = 0; i < ms.length; i++) {
        for (var j = 0; j < ms[i].addedNodes.length; j++) {
          var n = ms[i].addedNodes[j];
          if (n.nodeType === 1 && !(n.classList && n.classList.contains('countdown-chip'))) { soon(); return; }
        }
      }
    }).observe(main, {childList: true, subtree: true});
  }
  render();
})();

/* ===== SECTION LAST UPDATED (auto) ===== */
(function () {
  var els = document.querySelectorAll('.section-updated');
  if (!els.length) return;

  // セクション（「現在の状況」「主要イベント一覧」など）の最終更新日を自動表示する。
  // document.lastModified（配信ファイルの Last-Modified）を使うので、
  // 内容を更新して再デプロイするたびに自動で日付が変わる（手動更新不要）。
  var lm = new Date(document.lastModified);
  // 取得できない/不正な場合（一部サーバーは 0 を返す）は表示しない
  if (isNaN(lm.getTime()) || lm.getFullYear() < 2020) {
    els.forEach(function (el) { el.style.display = 'none'; });
    return;
  }

  var LOCALE_MAP = { ja: 'ja-JP', en: 'en-US', pt: 'pt-BR', vi: 'vi-VN', tl: 'fil-PH', es: 'es-419', zh: 'zh-Hans-CN', id: 'id-ID', ko: 'ko-KR', ne: ['ne-NP', 'en-US'], tr: 'tr-TR', my: ['my-MM', 'en-US'], ur: 'ur-PK', th: 'th-TH-u-ca-gregory' };
  // 「最終更新: {date}」のラベル（main.js 内で言語管理：既存カレンダーと同じ方式）
  var LABEL = {
    ja: '最終更新: {d}', en: 'Last updated: {d}', pt: 'Última atualização: {d}', vi: 'Cập nhật lần cuối: {d}',
    tl: 'Huling na-update: {d}', es: 'Última actualización: {d}', zh: '最后更新：{d}', id: 'Terakhir diperbarui: {d}',
    ko: '최종 업데이트: {d}', ne: 'अन्तिम अद्यावधिक: {d}', tr: 'Son güncelleme: {d}', my: 'နောက်ဆုံး ပြင်ဆင်သည့်ရက်- {d}', ur: 'آخری تازہ کاری: {d}', th: 'อัปเดตล่าสุด: {d}'
  };
  var KIDS_LABEL_JA = 'さいごに 直した日: {d}';

  function getLang() { return window.KomakiLang(); }
  function isKids() { try { return localStorage.getItem('komaki_kids') === '1'; } catch (e) { return false; } }

  function render() {
    var lang = getLang();
    var locale = LOCALE_MAP[lang] || 'ja-JP';
    var dateStr;
    try {
      dateStr = new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'long', day: 'numeric' }).format(lm);
    } catch (e) {
      dateStr = lm.getFullYear() + '-' + String(lm.getMonth() + 1).padStart(2, '0') + '-' + String(lm.getDate()).padStart(2, '0');
    }
    var tpl = (lang === 'ja' && isKids()) ? KIDS_LABEL_JA : (LABEL[lang] || LABEL.en || LABEL.ja);
    var text = tpl.replace('{d}', dateStr);
    els.forEach(function (el) { el.textContent = text; });
  }

  render();
  // 言語切替・こどもモード切替に追従
  document.querySelectorAll('.lang-select').forEach(function (sel) { sel.addEventListener('change', render); });
  document.querySelectorAll('.kids-toggle').forEach(function (btn) { btn.addEventListener('click', function () { setTimeout(render, 0); }); });
})();

/* ===== FAQ ACCORDION ===== */
(function () {
  document.querySelectorAll('.faq-q').forEach(btn => {
    btn.addEventListener('click', () => {
      const isOpen = btn.classList.contains('open');
      // 「すべて開く」のあいだ（FAQ FILTER）は、押した1問だけを開け閉めする
      if (document.documentElement.classList.contains('faq-all-open')) {
        btn.classList.toggle('open', !isOpen);
        btn.nextElementSibling.classList.toggle('open', !isOpen);
        return;
      }
      document.querySelectorAll('.faq-q').forEach(b => {
        b.classList.remove('open');
        b.nextElementSibling.classList.remove('open');
      });
      if (!isOpen) {
        btn.classList.add('open');
        btn.nextElementSibling.classList.add('open');
      }
    });
  });
})();

/* ===== FAQ FILTER（faq.html の Q&A の絞り込みと、faq.html・bus.html の「すべて開く」。2026-11-11） =====
   日次アイデアの FAQ まわりの案（絞り込み・すべて開く・0件の案内・ほかのページの Q&A）を1つにまとめた。
   ・絞り込みは faq.html だけ（[data-faq-filter]）。画面の文字（質問＋答え）を SITE SEARCH と同じ
     norm()（NFKC・カタカナ→ひらがな・空白無視）で比べ、空白区切りの語をすべて含む問いだけ残す。
     隠すのは .is-filtered（display:none）。hidden 属性は使わない（読み上げの SKIP と混ぜない）。
   ・一覧の下に、bus.html・community.html の Q&A で当てはまるもの（検索の索引 data/search/<言語>.json から。
     最初の入力のときだけ読む）。0件なら検索と同じ問い合わせ先の案内。
   ・「すべて開く」のあいだは <html> に faq-all-open が付き、FAQ ACCORDION は押した1問だけを開け閉めする。
   ・入力した語は集計に送らない（faq/filter は最初の入力の1回、faq/open-all）。
   ・欄（.faq-tools）は読み上げ（SKIP）・原文併記（ORIG_SKIP）・検索の索引（SKIP_CLASSES）から外してある。 */
(function () {
  var toolsAll = document.querySelectorAll('.faq-tools');
  if (!toolsAll.length) return;
  var root = document.documentElement;

  // --- すべて開く／閉じる
  function visibleQs() {
    return Array.prototype.filter.call(document.querySelectorAll('.faq-item'), function (it) {
      return !it.classList.contains('is-filtered');
    }).map(function (it) { return it.querySelector('.faq-q'); }).filter(Boolean);
  }
  function setAll(on) {
    root.classList.toggle('faq-all-open', on);
    document.querySelectorAll('.faq-q').forEach(function (q) {
      q.classList.remove('open');
      if (q.nextElementSibling) q.nextElementSibling.classList.remove('open');
    });
    if (on) visibleQs().forEach(function (q) { q.classList.add('open'); q.nextElementSibling.classList.add('open'); });
    document.querySelectorAll('.faq-all-btn').forEach(function (b) {
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.children[0].hidden = on;
      b.children[1].hidden = !on;
    });
  }
  document.querySelectorAll('.faq-all-btn').forEach(function (b) {
    b.addEventListener('click', function () {
      var on = !root.classList.contains('faq-all-open');
      setAll(on);
      if (on && window.KomakiCount) window.KomakiCount('faq/open-all');
    });
  });

  // --- 絞り込み（faq.html）
  var tools = document.querySelector('.faq-tools[data-faq-filter]');
  if (!tools) return;
  function s(k) { var el = tools.querySelector('[data-faq-s="' + k + '"]'); return el ? el.textContent : ''; }
  function esc(v) { return String(v).replace(/[&<>"]/g, function (c) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }

  var input = document.createElement('input');
  input.type = 'search';
  input.className = 'faq-filter-input';
  input.autocomplete = 'off';
  input.setAttribute('enterkeyhint', 'search');
  tools.insertBefore(input, tools.firstChild);
  var status = document.createElement('p');
  status.className = 'faq-filter-status';
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  status.hidden = true;
  var other = document.createElement('div');
  other.className = 'faq-filter-other';
  other.hidden = true;
  tools.insertAdjacentElement('afterend', status);

  function texts() {
    input.placeholder = s('ph');
    input.setAttribute('aria-label', s('ph'));
  }
  texts();

  var items = Array.prototype.slice.call(document.querySelectorAll('#qa .faq-item'));
  var lists = Array.prototype.slice.call(document.querySelectorAll('#qa .faq-list'));
  // ほかのページの Q&A は、このページの結果の下（一覧のあと）に出す
  if (lists.length) lists[lists.length - 1].insertAdjacentElement('afterend', other); else status.insertAdjacentElement('afterend', other);
  var cache = null;       // 各問いの比べる用の文字（言語が変わったら作り直す）
  var counted = false;

  function apply() {
    var K = window.KomakiSearch;
    var q = input.value.trim();
    if (!K || !q) {
      items.forEach(function (it) { it.classList.remove('is-filtered'); });
      root.classList.remove('faq-filtering');
      lists.forEach(function (l) { groupOf(l).forEach(function (el) { el.classList.remove('is-filtered'); }); });
      status.hidden = true; other.hidden = true; other.innerHTML = '';
      return;
    }
    if (!counted) { counted = true; if (window.KomakiCount) window.KomakiCount('faq/filter'); }
    var l = K.lang(), cjk = K.isCjk(l);
    if (!cache) cache = items.map(function (it) { return K.norm(it.textContent, cjk); });
    var terms = q.split(/[\s　]+/).map(function (w) { return K.norm(w, cjk); }).filter(Boolean);
    var n = 0;
    items.forEach(function (it, i) {
      var ok = terms.every(function (w) { return cache[i].indexOf(w) >= 0; });
      it.classList.toggle('is-filtered', !ok);
      if (ok) n++;
    });
    root.classList.add('faq-filtering');
    // 中身が全部消えたカテゴリは、見出し（と読み上げの行）ごと隠す
    lists.forEach(function (list) {
      var empty = !list.querySelector('.faq-item:not(.is-filtered)');
      groupOf(list).forEach(function (el) { el.classList.toggle('is-filtered', empty); });
    });
    status.hidden = false;
    status.textContent = s('count').replace('{n}', n);
    // ほかのページの Q&A（検索の索引から）
    K.load(l).then(function (d) {
      if (input.value.trim() !== q) return;
      var hits = d.items.filter(function (it) {
        if (!((it[0] === 'bus' && /^bus-faq-q\d+$/.test(it[1] || '')) || (it[0] === 'community' && it[1] === 'qa'))) return false;
        var hay = it.n + ' ' + it.m;
        return terms.every(function (w) { return hay.indexOf(w) >= 0; });
      }).slice(0, 8);
      other.innerHTML = '';
      other.hidden = !hits.length;
      if (hits.length) {
        var h = document.createElement('p');
        h.className = 'faq-filter-other-h';
        h.textContent = s('other');
        other.appendChild(h);
        var ul = document.createElement('ul');
        hits.forEach(function (it) {
          var li = document.createElement('li');
          li.innerHTML = '<a href="' + K.hrefFor(l, it[0], it[1]) + '"><span class="search-page">' +
            esc(d.pages[it[0]] || it[0]) + '</span> ' + esc(it[2]) + '</a>';
          ul.appendChild(li);
        });
        other.appendChild(ul);
      } else if (!n) {
        status.innerHTML = esc(K.t('search_none')) + ' <a href="' + K.hrefFor(l, 'about', 'contact') + '">' + esc(K.t('search_contact')) + '</a>';
      }
    }).catch(function () {});
  }
  // 一覧（.faq-list）と、その上のカテゴリ見出し・読み上げの行
  function groupOf(list) {
    var out = [list], el = list.previousElementSibling;
    while (el && !el.classList.contains('faq-list') && !el.classList.contains('faq-tools') &&
           !el.classList.contains('faq-filter-status') && !el.classList.contains('faq-filter-other')) {
      if (el.classList.contains('faq-cat') || el.classList.contains('tts-row')) out.push(el);
      if (el.classList.contains('faq-cat')) break;
      el = el.previousElementSibling;
    }
    return out;
  }
  var timer = null;
  input.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(apply, 150); });
  input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); apply(); } });
  document.addEventListener('komaki:i18n-applied', function () { cache = null; texts(); if (input.value.trim()) apply(); });
  // #faq-q3 のように1問を指して来たとき・移ったときは、その問いが隠れないよう絞り込みを解く
  window.addEventListener('hashchange', function () {
    var t = null;
    try { t = document.getElementById(decodeURIComponent(location.hash.slice(1))); } catch (e) {}
    if (t && t.classList.contains('is-filtered')) { input.value = ''; apply(); }
  });
})();

/* ===== VOICE FILTER ===== */
(function () {
  const btns = document.querySelectorAll('.filter-btn');
  const cards = document.querySelectorAll('.voice-card');
  if (!btns.length) return;
  btns.forEach(btn => {
    btn.addEventListener('click', () => {
      btns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const filter = btn.dataset.filter;
      cards.forEach(card => {
        if (filter === 'all' || card.dataset.type === filter) {
          card.classList.remove('hidden');
        } else {
          card.classList.add('hidden');
        }
      });
    });
  });
})();

/* ===== BUS CHECKLIST（bus.html#checklist。2026-11-13、日次アイデア 9/4 の案） =====
   スクールバスに乗り始めるまでのチェックリスト。項目は HTML に書いてあり（文字は辞書の bus_chk_*）、
   ここは「印を覚える」だけ。
   ・印は localStorage の komaki_bus_check（印の付いた data-chk の配列）。この端末の中だけで、どこにも送らない。
   ・集計は checklist/check（最初の1回）と checklist/reset。どの項目に印を付けたかは送らない。
   ・進み具合の書式は隠し要素 [data-chk-fmt]（辞書の bus_chk_progress）から読む。
   ・.chk-tools は読み上げ（SKIP）・原文併記（ORIG_SKIP）・検索の索引（SKIP_CLASSES）から外してある。 */
(function () {
  var box = document.getElementById('bus-checklist');
  if (!box) return;
  var KEY = 'komaki_bus_check';
  var inputs = [].slice.call(box.querySelectorAll('input[data-chk]'));
  var tools = box.querySelector('.chk-tools');
  var prog = box.querySelector('.chk-progress');
  var fmt = box.querySelector('[data-chk-fmt]');
  var reset = box.querySelector('.chk-reset');
  if (!inputs.length || !tools || !prog || !reset) return;
  var counted = false;
  function load() {
    try { var a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a : []; }
    catch (e) { return []; }
  }
  function save() {
    var a = inputs.filter(function (i) { return i.checked; }).map(function (i) { return i.getAttribute('data-chk'); });
    try { if (a.length) localStorage.setItem(KEY, JSON.stringify(a)); else localStorage.removeItem(KEY); }
    catch (e) { /* 保存できない環境では、開いているあいだだけ印が残る */ }
  }
  function draw() {
    var done = inputs.filter(function (i) { return i.checked; }).length;
    var t = (fmt && fmt.textContent) || '{done}/{total}';
    prog.textContent = t.replace('{done}', done).replace('{total}', inputs.length);
    reset.hidden = !done;
  }
  function restore() {
    var saved = load();
    inputs.forEach(function (i) { i.checked = saved.indexOf(i.getAttribute('data-chk')) !== -1; });
    draw();
  }
  restore();
  tools.hidden = false;
  box.addEventListener('change', function (e) {
    var t = e.target;
    if (!t || !t.getAttribute || !t.getAttribute('data-chk')) return;
    save(); draw();
    if (!counted && window.KomakiCount) { counted = true; window.KomakiCount('checklist/check'); }
  });
  reset.addEventListener('click', function () {
    inputs.forEach(function (i) { i.checked = false; });
    save(); draw();
    if (window.KomakiCount) window.KomakiCount('checklist/reset');
  });
  // 「戻る」で開き直したとき、ブラウザが覚えていた印ではなく保存した印に合わせる
  window.addEventListener('pageshow', function (e) { if (e.persisted) restore(); });
  document.addEventListener('komaki:i18n-applied', draw);
})();

/* ===== CLUB FILTER（clubs.html の「種目でしぼる」。2026-11-13、日次アイデア 9/25 の案） =====
   ・ボタンはページにある種目の札（.club-sport、キー clubs_sp_<種目>）から作る。クラブを足せばボタンも増える。
     ボタンの文字は札の表示中の文字を写すので、言語を切り替えるたびに付け直す（原文併記の .orig-ja は除く）。
   ・学校の部活動の行は札を持たないので、HTML の data-sports="baseball soccer" で種目を教える
     （部名が既存の種目に当たるものだけ。新しい種目は作らない）。
   ・隠すのは .is-filtered（display:none）。hidden は使わない（読み上げの SKIP と混ぜない）。
     中身が全部隠れた .club-group・.club-school も隠す。印刷では全部出す。
   ・集計は clubs/filter（最初の1回）。選んだ種目は送らない。 */
(function () {
  var wrap = document.querySelector('.club-filter');
  var main = document.querySelector('main');
  if (!wrap || !main) return;
  var btnBox = wrap.querySelector('.club-filter-btns');
  var status = wrap.querySelector('.club-filter-status');
  var fmt = wrap.querySelector('[data-club-fmt]');
  var allTpl = wrap.querySelector('[data-club-all]');
  var items = [].slice.call(main.querySelectorAll('.club-item'));
  if (!btnBox || !items.length) return;

  function keyOf(sp) {
    var k = sp.getAttribute('data-i18n') || '';
    return k.indexOf('clubs_sp_') === 0 ? k.slice(9) : '';
  }
  function sportsOf(it) {
    var sp = it.querySelector('.club-sport');
    var a = sp ? [keyOf(sp)] : (it.getAttribute('data-sports') || '').split(/\s+/);
    return a.filter(Boolean);
  }
  function labelOf(sp) {
    var c = sp.cloneNode(true);
    c.querySelectorAll('.orig-ja').forEach(function (n) { n.remove(); });
    return (c.textContent || '').replace(/\s+/g, ' ').trim();
  }

  var order = [], count = {}, sample = {};
  items.forEach(function (it) {
    var sp = it.querySelector('.club-sport');
    if (sp) { var k = keyOf(sp); if (k && !sample[k]) { sample[k] = sp; order.push(k); } }
  });
  items.forEach(function (it) {
    sportsOf(it).forEach(function (k) { if (sample[k]) count[k] = (count[k] || 0) + 1; });
  });
  if (order.length < 2) return;

  var cur = '', counted = false;
  function mk(key) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'club-filter-btn';
    b.setAttribute('data-sport', key);
    b.setAttribute('aria-pressed', key === cur ? 'true' : 'false');
    var t = document.createElement('span');
    t.className = 'club-filter-t';
    b.appendChild(t);
    if (key) {
      var n = document.createElement('span');
      n.className = 'club-filter-n';
      n.textContent = ' ' + count[key];
      b.appendChild(n);
    }
    return b;
  }
  btnBox.appendChild(mk(''));
  order.forEach(function (k) { btnBox.appendChild(mk(k)); });

  function relabel() {
    btnBox.querySelectorAll('.club-filter-btn').forEach(function (b) {
      var k = b.getAttribute('data-sport');
      b.querySelector('.club-filter-t').textContent = k ? labelOf(sample[k]) : ((allTpl && allTpl.textContent) || 'All');
    });
    drawStatus();
  }
  function drawStatus() {
    if (!status) return;
    if (!cur) { status.textContent = ''; return; }
    var n = items.filter(function (it) { return !it.classList.contains('is-filtered'); }).length;
    status.textContent = ((fmt && fmt.textContent) || '{n}').replace('{n}', n);
  }
  function apply() {
    items.forEach(function (it) {
      it.classList.toggle('is-filtered', !!cur && sportsOf(it).indexOf(cur) === -1);
    });
    main.querySelectorAll('.club-group').forEach(function (g) {
      g.classList.toggle('is-filtered', !!cur && !g.querySelector('.club-item:not(.is-filtered)'));
    });
    main.querySelectorAll('.club-school').forEach(function (s) {
      s.classList.toggle('is-filtered', !!cur && !s.querySelector('.club-group:not(.is-filtered)'));
    });
    btnBox.querySelectorAll('.club-filter-btn').forEach(function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-sport') === cur ? 'true' : 'false');
    });
    drawStatus();
  }
  btnBox.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.club-filter-btn');
    if (!b) return;
    var k = b.getAttribute('data-sport');
    cur = (k === cur) ? '' : k;      // 同じ種目をもう一度押すと「すべて」に戻る
    apply();
    if (cur && !counted && window.KomakiCount) { counted = true; window.KomakiCount('clubs/filter'); }
  });
  relabel();
  wrap.hidden = false;
  document.addEventListener('komaki:i18n-applied', relabel);
})();

/* ===== VOICES COLLAPSE（賛否の声・スマートフォンのみ）=====
   2026-09-22 のユーザー指示。voices.html を faq.html に統合した結果、Q&A 20問は
   アコーディオンで畳まれているのに声のカードは18枚が開いたままで、狭い画面では
   声が本文の大半を占めてしまう。そこで **スマートフォン幅のときだけ** 列ごとに
   畳み、見出しを押すと開くようにする。PC 幅では属性ごと外すので従来と同じ。

   ・畳みは CSS の display:none（.voices-col.is-collapsed .voice-card）で行う。
     hidden 属性や aria-hidden にしないこと — READ ALOUD がその2つを読み飛ばすため、
     畳んだ声が読み上げから丸ごと落ちてしまう（閉じた Q&A の答えは読む、と同じ扱い）。
   ・見出しに足すのは件数と ＋/− の記号だけで、文字を増やさない。だから辞書に
     キーを足さずに済む（13言語ぶんの訳を増やさないための選択）。
   ・PC 幅では件数も記号も外す。指示は「スマートフォンだけ畳む」であって、
     PC の見た目を変える話ではない。 */
(function () {
  var cols = [].slice.call(document.querySelectorAll('.voices-col'))
    .filter(function (c) { return c.querySelector('.voices-col-header'); });
  if (!cols.length || !window.matchMedia) return;
  var mq = window.matchMedia('(max-width: 768px)');

  function setOpen(col, open) {
    col.classList.toggle('is-collapsed', !open);
    col._head.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (col._mark) col._mark.textContent = open ? '\u2212' : '\uff0b';
  }

  /* 見出しの中身は i18n.js が textContent ごと書き換える（col_for など）ので、
     ここで足した件数と ＋/− は辞書の適用やこどもむけ切り替えのたびに消える。
     だから付け足しは関数にして、komaki:i18n-applied のたびにやり直す。 */
  function undecorate(col) {
    var old = col._head.querySelectorAll('.voices-col-count, .voices-col-toggle');
    [].forEach.call(old, function (e) { e.remove(); });
    col._mark = null;
  }

  function decorate(col) {
    var head = col._head;
    undecorate(col);
    var count = document.createElement('span');
    count.className = 'voices-col-count';
    count.textContent = '(' + col.querySelectorAll('.voice-card').length + ')';
    var mark = document.createElement('span');
    mark.className = 'voices-col-toggle';
    mark.setAttribute('aria-hidden', 'true');
    head.appendChild(count);
    head.appendChild(mark);
    col._mark = mark;
  }

  cols.forEach(function (col) {
    col._head = col.querySelector('.voices-col-header');
    var head = col._head;

    function toggle() {
      if (!mq.matches) return;                       // PC 幅では押しても何も起きない
      setOpen(col, col.classList.contains('is-collapsed'));
    }
    head.addEventListener('click', toggle);
    head.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') { e.preventDefault(); toggle(); }
    });
  });

  function apply() {
    cols.forEach(function (col) {
      if (mq.matches) {
        decorate(col);
        col._head.classList.add('is-collapsible');
        col._head.setAttribute('role', 'button');
        col._head.setAttribute('tabindex', '0');
        // スマートフォンでは既定で畳む。辞書の当て直しのたびに畳み直すと、読者が開いた列が
        // こどもむけの切り替えなどで閉じてしまうので、最初の1回（と PC 幅から戻ったとき）だけ。
        if (!col._collapsedOnce) { setOpen(col, false); col._collapsedOnce = true; }
        else setOpen(col, !col.classList.contains('is-collapsed'));
      } else {
        col._head.classList.remove('is-collapsible');
        col._head.removeAttribute('role');
        col._head.removeAttribute('tabindex');
        col._head.removeAttribute('aria-expanded');
        undecorate(col);
        col.classList.remove('is-collapsed');
        col._collapsedOnce = false;
      }
    });
  }
  apply();
  if (mq.addEventListener) mq.addEventListener('change', apply);
  else if (mq.addListener) mq.addListener(apply);
  // 辞書の適用・こどもむけ切り替えで見出しが作り直されたら、開閉の状態ごと付け直す
  document.addEventListener('komaki:i18n-applied', apply);
})();

/* ===== OFFICIAL NEWS ===== */
(function () {
  const container = document.getElementById('official-news-container');
  if (!container) return;

  var _nl = window.KomakiLang();
  var _nt = {
    no_items: {ja:'直近{d}日以内に更新された情報はありません。', en:'No updates found in the past {d} days.', pt:'Nenhuma atualização nos últimos {d} dias.', vi:'Không có cập nhật trong {d} ngày qua.', tl:'Walang mga update sa nakalipas na {d} araw.', es:'No hay actualizaciones en los últimos {d} días.', zh:'近{d}天内暂无更新。', id:'Tidak ada pembaruan dalam {d} hari terakhir.', ko:'최근 {d}일 이내에 갱신된 정보가 없습니다.', ne:'पछिल्लो {d} दिनमा कुनै अद्यावधिक छैन।', tr:'Son {d} günde güncelleme yok.', my:'ပြီးခဲ့သည့် {d} ရက်အတွင်း အပ်ဒိတ် မရှိပါ။', ur:'پچھلے {d} دنوں میں کوئی تازہ معلومات نہیں ملی۔', th:'ไม่มีข้อมูลที่อัปเดตในช่วง {d} วันที่ผ่านมา'},
    see_all:  {ja:'公式サイトで全ての情報を確認する →', en:'View all on the official site →', pt:'Ver tudo no site oficial →', vi:'Xem tất cả trên trang chính thức →', tl:'Tingnan ang lahat sa opisyal na site →', es:'Ver todo en el sitio oficial →', zh:'在官方网站查看全部信息 →', id:'Lihat semua di situs resmi →', ko:'공식 사이트에서 모든 정보 보기 →', ne:'आधिकारिक साइटमा सबै जानकारी हेर्नुहोस् →', tr:'Tümünü resmî sitede görün →', my:'တရားဝင်ဆိုက်တွင် အားလုံး ကြည့်ရန် →', ur:'سرکاری ویب سائٹ پر سب دیکھیں ←', th:'ดูทั้งหมดในเว็บไซต์ทางการ →'},
    showing:  {ja:'直近{d}日以内に更新されたページを表示しています', en:'Showing pages updated in the past {d} days', pt:'Exibindo páginas atualizadas nos últimos {d} dias', vi:'Hiển thị các trang cập nhật trong {d} ngày qua', tl:'Ipinapakita ang mga pahinang na-update sa nakalipas na {d} araw', es:'Mostrando páginas actualizadas en los últimos {d} días', zh:'显示近{d}天内更新的页面', id:'Menampilkan halaman yang diperbarui dalam {d} hari terakhir', ko:'최근 {d}일 이내에 갱신된 페이지를 표시하고 있습니다', ne:'पछिल्लो {d} दिनमा अद्यावधिक भएका पृष्ठहरू देखाइँदै छ', tr:'Son {d} günde güncellenen sayfalar', my:'ပြီးခဲ့သည့် {d} ရက်အတွင်း အပ်ဒိတ်လုပ်ထားသော စာမျက်နှာများ', ur:'پچھلے {d} دنوں میں تازہ کیے گئے صفحات دکھائے جا رہے ہیں', th:'แสดงหน้าที่อัปเดตในช่วง {d} วันที่ผ่านมา'},
    updated:  {ja:' 更新', en:' updated', pt:' atualizado', vi:' cập nhật', tl:' na-update', es:' actualizado', zh:' 更新', id:' diperbarui', ko:' 갱신', ne:' अद्यावधिक', tr:' güncellendi', my:' အပ်ဒိတ်', ur:' تازہ کاری', th:' อัปเดต'},
    error:    {ja:'情報の取得に失敗しました。', en:'Failed to load information.', pt:'Falha ao carregar as informações.', vi:'Không tải được thông tin.', tl:'Nabigo ang pag-load ng impormasyon.', es:'Error al cargar la información.', zh:'信息加载失败。', id:'Gagal memuat informasi.', ko:'정보를 불러오지 못했습니다.', ne:'जानकारी लोड गर्न सकिएन।', tr:'Bilgiler yüklenemedi.', my:'အချက်အလက် မဖွင့်နိုင်ပါ။', ur:'معلومات لوڈ نہیں ہو سکیں۔', th:'โหลดข้อมูลไม่สำเร็จ โปรดดู'},
    official: {ja:'公式サイト', en:'official website', pt:'site oficial', vi:'trang chính thức', tl:'opisyal na site', es:'sitio oficial', zh:'官方网站', id:'situs resmi', ko:'공식 사이트', ne:'आधिकारिक साइट', tr:'resmî site', my:'တရားဝင်ဆိုက်', ur:'سرکاری ویب سائٹ', th:'เว็บไซต์ทางการ'},
    check:    {ja:'をご確認ください。', en:'.', pt:'.', vi:'.', tl:'.', es:'.', zh:'。', id:'.', ko:'를 확인해 주세요.', ne:' हेर्नुहोस्।', tr:'.', my:'။', ur:' دیکھیں۔', th:' '},
  };
  function nEsc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c];
    });
  }
  function ntr(key, d) {
    var s = (_nt[key][_nl] || _nt[key]['en'] || _nt[key]['ja']);
    return d !== undefined ? s.replace('{d}', d) : s;
  }
  // 市の updated_at は「YYYY年MM月DD日」という日本語表記のまま届く。見出し（市の原文）
  // とちがって日付は表記の問題でしかないので、他のコーナー（学校HP・更新履歴）と
  // 同じく表示言語の書式に直す。読めない文字列はそのまま出す（欠測より原文のほうがまし）。
  function nIso(t) {
    var m = /^(\d{4})年(\d{1,2})月(\d{1,2})日/.exec(t || '');
    return m ? m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2) : '';
  }
  function nFmtDate(t) {
    var iso = nIso(t);
    if (!iso) return nEsc(t || '');
    var d = new Date(iso + 'T00:00:00');
    if (isNaN(d)) return nEsc(t || '');
    return d.toLocaleDateString(_nl === 'ja' ? 'ja-JP' : _nl === 'th' ? 'th-TH-u-ca-gregory' : [_nl, 'en-US'],
      {year: 'numeric', month: _nl === 'ja' ? 'long' : 'short', day: 'numeric'});
  }

  fetch('./data/news.json')
    .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(data => {
      // 更新日の古い順（昇順）に並べる。news.json の items は市のインデックスに
      // 載っている順序（＝更新日順とはかぎらない）なので、ここで必ず並べ替える。
      // 日付は「YYYY年MM月DD日」。読めないものは末尾へ送る（Infinity で最後尾）。
      const dnum = (t) => {
        const m = /^(\d{4})年(\d{1,2})月(\d{1,2})日/.exec(t || '');
        return m ? (+m[1]) * 10000 + (+m[2]) * 100 + (+m[3]) : Infinity;
      };
      const items = (data.items || []).slice()
        .map((it, i) => [it, i])
        .sort((a, b) => (dnum(a[0].updated_at) - dnum(b[0].updated_at)) || (a[1] - b[1]))
        .map(x => x[0]);
      const days = data.window_days || 30;

      if (items.length === 0) {
        container.innerHTML =
          `<p class="official-news-loading">${ntr('no_items', days)}</p>` +
          `<a href="${nEsc(window.KomakiSafeUrl(data.source_url))}" target="_blank" rel="noopener" class="card-link">${ntr('see_all')}</a>`;
        return;
      }

      const listHtml = items.map(item => {
        const date = item.updated_at
          ? `<span class="official-news-date">${nFmtDate(item.updated_at)}${ntr('updated')}</span>`
          : '';
        // 機械可読な日付（data-date）を持たせておく
        const iso = nIso(item.updated_at);
        return `<li class="official-news-item" data-date="${iso}">` +
                 `<div class="official-news-item-inner">` +
                   `<a href="${nEsc(window.KomakiSafeUrl(item.url))}" target="_blank" rel="noopener" data-hl="${nEsc(item.title)}">${nEsc(item.title)}</a>` +
                   date +
                 `</div>` +
               `</li>`;
      }).join('');

      container.innerHTML =
        `<div class="official-news-meta">${ntr('showing', days)}</div>` +
        `<ul class="official-news-list">${listHtml}</ul>` +
        `<a href="${nEsc(window.KomakiSafeUrl(data.source_url))}" target="_blank" rel="noopener" class="card-link">${ntr('see_all')}</a>`;
      window.KomakiHeadline.apply(container);   // 見出しを表示言語に
    })
    .catch(() => {
      container.innerHTML =
        `<p class="official-news-error">` +
          `${ntr('error')}` +
          `<a href="https://www.city.komaki.aichi.jp/admin/soshiki/kyoiku/kyouikusoumu/303/index.html"` +
          ` target="_blank" rel="noopener">${ntr('official')}</a>${ntr('check')}` +
        `</p>`;
    });
})();

/* ===== SCHOOL WEBSITE UPDATES ===== */
/* 再編対象8校のホームページ新着記事。data/school_news.json は
   .github/scripts/fetch_schools.py が毎日更新する（手編集しない）。 */
(function () {
  const container = document.getElementById('school-news-container');
  if (!container) return;

  var _sl = window.KomakiLang(), _sk = false;
  try { _sk = localStorage.getItem('komaki_kids') === '1'; } catch (e) {}

  var _st = {
    elem:    {ja:'小学校', en:'Elementary', pt:'Primária', vi:'Tiểu học', tl:'Elementarya', es:'Primaria', zh:'小学', id:'SD', ko:'초등학교', ne:'प्राथमिक विद्यालय', tr:'İlkokul', my:'မူလတန်း', ur:'پرائمری', th:'ประถม'},
    jhs:     {ja:'中学校', en:'Junior High', pt:'Ginásio', vi:'THCS', tl:'Junior High', es:'Secundaria', zh:'中学', id:'SMP', ko:'중학교', ne:'निम्न माध्यमिक विद्यालय', tr:'Ortaokul', my:'အလယ်တန်း', ur:'مڈل اسکول', th:'มัธยมต้น'},
    is_new:  {ja:'新着',   en:'NEW', pt:'NOVO', vi:'MỚI', tl:'BAGO', es:'NUEVO', zh:'最新', id:'BARU', ko:'새 글', ne:'नयाँ', tr:'YENİ', my:'အသစ်', ur:'نیا', th:'ใหม่'},
    updated: {ja:'最終更新 ', en:'Updated ', pt:'Atualizado ', vi:'Cập nhật ', tl:'Na-update ', es:'Actualizado ', zh:'最后更新 ', id:'Diperbarui ', ko:'최종 업데이트 ', ne:'अन्तिम अद्यावधिक ', tr:'Güncellendi ', my:'အပ်ဒိတ် ', ur:'تازہ کاری ', th:'อัปเดต '},
    visit:   {ja:'学校ホームページを見る →', en:'Visit school website →', pt:'Ver site da escola →', vi:'Xem trang trường →', tl:'Bisitahin ang website →', es:'Ver sitio de la escuela →', zh:'访问学校网站 →', id:'Kunjungi situs sekolah →', ko:'학교 홈페이지 보기 →', ne:'विद्यालयको वेबसाइट हेर्नुहोस् →', tr:'Okul web sitesini ziyaret et →', my:'ကျောင်းဝဘ်ဆိုက်သို့ →', ur:'اسکول کی ویب سائٹ دیکھیں ←', th:'ดูเว็บไซต์โรงเรียน →'},
    empty:   {ja:'新着記事を取得できませんでした。', en:'No articles could be retrieved.', pt:'Não foi possível obter artigos.', vi:'Không lấy được bài viết.', tl:'Walang nakuhang artikulo.', es:'No se pudieron obtener artículos.', zh:'未能获取文章。', id:'Tidak ada artikel yang diperoleh.', ko:'새 글을 가져오지 못했습니다.', ne:'नयाँ लेख प्राप्त गर्न सकिएन।', tr:'Yazı alınamadı.', my:'ဆောင်းပါး မရရှိပါ။', ur:'کوئی مضمون حاصل نہیں ہو سکا۔', th:'ดึงบทความไม่ได้'},
    error:   {ja:'学校ホームページの情報を取得できませんでした。', en:'Could not load school website updates.', pt:'Não foi possível carregar as atualizações.', vi:'Không tải được cập nhật từ trang trường.', tl:'Hindi ma-load ang mga update.', es:'No se pudieron cargar las actualizaciones.', zh:'无法加载学校网站更新。', id:'Gagal memuat pembaruan situs sekolah.', ko:'학교 홈페이지 정보를 가져오지 못했습니다.', ne:'विद्यालयको वेबसाइटको जानकारी लोड गर्न सकिएन।', tr:'Okul sitesi güncellemeleri yüklenemedi.', my:'ကျောင်းဝဘ်ဆိုက် အပ်ဒိတ်များ မဖွင့်နိုင်ပါ။', ur:'اسکول کی ویب سائٹ کی تازہ معلومات لوڈ نہیں ہو سکیں۔', th:'โหลดข้อมูลอัปเดตจากเว็บไซต์โรงเรียนไม่สำเร็จ'}
  };
  function str(key) { return _st[key][_sl] || _st[key]['en'] || _st[key]['ja']; }

  function schoolName(names) {
    if (_sl === 'ja') return (_sk && names.ja_kids) ? names.ja_kids : names.ja;
    return names[_sl] || names.en || names.ja;
  }

  // ISO 日付 → 閲覧者の言語の表記に。失敗したら元の文字列のまま。
  function fmtDate(iso) {
    var p = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    if (!p) return iso || '';
    var d = new Date(+p[1], +p[2] - 1, +p[3]);
    try {
      return d.toLocaleDateString(_sl === 'ja' ? 'ja-JP' : _sl === 'th' ? 'th-TH-u-ca-gregory' : [_sl, 'en-US'], {year: 'numeric', month: 'short', day: 'numeric'});
    } catch (e) { return iso; }
  }

  function daysSince(iso) {
    var p = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    if (!p) return Infinity;
    var then = new Date(+p[1], +p[2] - 1, +p[3]);
    var now = new Date(); now.setHours(0, 0, 0, 0);
    return Math.floor((now - then) / 86400000);
  }

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c];
    });
  }

  fetch('./data/school_news.json')
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (data) {
      var schools = (data.schools || []).slice();
      if (!schools.length) { container.innerHTML = '<p class="school-empty">' + str('empty') + '</p>'; return; }

      // 更新の新しい順（データ側でも整列済みだが表示側でも保証する）
      schools.sort(function (a, b) { return (b.latest_date || '').localeCompare(a.latest_date || ''); });

      container.innerHTML = '<div class="school-grid">' + schools.map(function (s) {
        var fresh = daysSince(s.latest_date) <= 7;
        // 各校とも最新1件だけ出す。日付はカード見出しの「最終更新」と同じになるので添えない。
        var items = (s.items || []).slice(0, 1).map(function (it) {
          return '<li data-date="' + esc(it.date || '') + '"><a href="' + esc(window.KomakiSafeUrl(it.url)) + '" target="_blank" rel="noopener" data-hl="' + esc(it.title) + '">' +
                   esc(it.title) +
                 '</a></li>';
        }).join('');

        // 「最終更新」は校名やバッジと横幅を取り合うと折り返してしまうので、
        // 見出し行ではなくカード末尾の行に置き、リンクと左右に振り分ける。
        var date = s.latest_date
          ? '<span class="school-date">' + str('updated') + esc(fmtDate(s.latest_date)) + '</span>' : '';

        return '<div class="school-card' + (fresh ? ' school-card--fresh' : '') + '">' +
                 '<div class="school-card-head">' +
                   '<a class="school-name" href="' + esc(window.KomakiSafeUrl(s.url)) + '" target="_blank" rel="noopener">' +
                     esc(schoolName(s.names)) +
                   '</a>' +
                   '<span class="school-badge">' + str(s.level === 'jhs' ? 'jhs' : 'elem') + '</span>' +
                   (fresh ? '<span class="school-badge school-badge--new">' + str('is_new') + '</span>' : '') +
                 '</div>' +
                 (items ? '<ul class="school-items">' + items + '</ul>'
                        : '<p class="school-empty">' + str('empty') + '</p>') +
                 '<div class="school-card-foot">' + date +
                   '<a class="school-card-link" href="' + esc(window.KomakiSafeUrl(s.url)) + '" target="_blank" rel="noopener">' + str('visit') + '</a>' +
                 '</div>' +
               '</div>';
      }).join('') + '</div>';
      window.KomakiHeadline.apply(container);   // 記事の見出しを表示言語に
    })
    .catch(function () {
      container.innerHTML = '<p class="official-news-error">' + str('error') + '</p>';
    });
})();

/* ===== SITE UPDATE LOG ===== */
/* このサイト自身の更新履歴。data/site-updates.json は手動管理（自動生成ではない）。
   描く場所は2つ（2026-11-10）：トップの #site-updates-container（直近 MAX_ITEMS 件）と、
   site.html#changelog の #site-updates-all（全件を月ごとに。種類で絞り込める）。 */
(function () {
  const container = document.getElementById('site-updates-container');
  const all = document.getElementById('site-updates-all');
  if (!container && !all) return;

  var MAX_ITEMS = 6;   // トップの表示件数。data/site-updates.json 側は全履歴を保持する

  var _ul = window.KomakiLang();
  var _loc = _ul === 'ja' ? 'ja-JP' : (_ul === 'es' ? 'es-419' : _ul === 'th' ? 'th-TH-u-ca-gregory' : [_ul, 'en-US']);

  var _ut = {
    open_all:  {ja:'すべての月を開く', en:'Expand all months', pt:'Abrir todos os meses', vi:'Mở tất cả các tháng', tl:'Buksan ang lahat ng buwan', es:'Abrir todos los meses', zh:'展开全部月份', id:'Buka semua bulan', ko:'모든 달 펼치기', ne:'सबै महिना खोल्नुहोस्', tr:'Tüm ayları aç', my:'လအားလုံး ဖွင့်ရန်', ur:'تمام مہینے کھولیں', th:'เปิดทุกเดือน'},
    close_all: {ja:'すべての月を閉じる', en:'Collapse all months', pt:'Fechar todos os meses', vi:'Thu gọn tất cả các tháng', tl:'Isara ang lahat ng buwan', es:'Cerrar todos los meses', zh:'收起全部月份', id:'Tutup semua bulan', ko:'모든 달 접기', ne:'सबै महिना बन्द गर्नुहोस्', tr:'Tüm ayları kapat', my:'လအားလုံး ပိတ်ရန်', ur:'تمام مہینے بند کریں', th:'ปิดทุกเดือน'},
    count:     {ja:'{n}件', en:'{n}', pt:'{n}', vi:'{n} mục', tl:'{n}', es:'{n}', zh:'{n}条', id:'{n}', ko:'{n}건', ne:'{n}', tr:'{n}', my:'{n} ခု', ur:'{n}', th:'{n} รายการ'},
    all:     {ja:'すべて', en:'All', pt:'Todas', vi:'Tất cả', tl:'Lahat', es:'Todas', zh:'全部', id:'Semua', ko:'전체', ne:'सबै', tr:'Tümü', my:'အားလုံး', ur:'سب', th:'ทั้งหมด'},
    content: {ja:'掲載内容', en:'Content', pt:'Conteúdo', vi:'Nội dung', tl:'Nilalaman', es:'Contenido', zh:'内容', id:'Konten', ko:'내용', ne:'सामग्री', tr:'İçerik', my:'အကြောင်းအရာ', ur:'مواد', th:'เนื้อหา'},
    feature: {ja:'機能',     en:'Feature', pt:'Recurso',  vi:'Tính năng', tl:'Tampok', es:'Función',   zh:'功能', id:'Fitur',  ko:'기능', ne:'सुविधा', tr:'Özellik', my:'လုပ်ဆောင်ချက်', ur:'سہولت', th:'ฟีเจอร์'},
    fix:     {ja:'修正',     en:'Fix',     pt:'Correção', vi:'Sửa lỗi',   tl:'Ayos',   es:'Corrección',zh:'修正', id:'Perbaikan', ko:'수정', ne:'सुधार', tr:'Düzeltme', my:'ပြင်ဆင်မှု', ur:'درستی', th:'แก้ไข'},
    empty:   {ja:'更新履歴はまだありません。', en:'No updates recorded yet.', pt:'Ainda não há atualizações.', vi:'Chưa có cập nhật nào.', tl:'Wala pang naitalang update.', es:'Aún no hay actualizaciones.', zh:'尚无更新记录。', id:'Belum ada pembaruan.', ko:'업데이트 내역이 아직 없습니다.', ne:'अद्यावधिकको विवरण अझै छैन।', tr:'Henüz kayıtlı güncelleme yok.', my:'အပ်ဒိတ် မှတ်တမ်း မရှိသေးပါ။', ur:'ابھی تک کوئی تبدیلی درج نہیں۔', th:'ยังไม่มีประวัติการอัปเดต'},
    error:   {ja:'更新履歴を取得できませんでした。', en:'Could not load the update log.', pt:'Não foi possível carregar o histórico.', vi:'Không tải được nhật ký cập nhật.', tl:'Hindi ma-load ang update log.', es:'No se pudo cargar el historial.', zh:'无法加载更新记录。', id:'Gagal memuat log pembaruan.', ko:'업데이트 내역을 가져오지 못했습니다.', ne:'अद्यावधिकको विवरण लोड गर्न सकिएन।', tr:'Güncelleme kaydı yüklenemedi.', my:'အပ်ဒိတ် မှတ်တမ်း မဖွင့်နိုင်ပါ။', ur:'تبدیلیوں کا ریکارڈ لوڈ نہیں ہو سکا۔', th:'โหลดประวัติการอัปเดตไม่สำเร็จ'}
  };
  function str(key) { return _ut[key][_ul] || _ut[key]['en'] || _ut[key]['ja']; }

  function fmtDate(iso) {
    var p = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    if (!p) return iso || '';
    try {
      return new Date(+p[1], +p[2] - 1, +p[3])
        .toLocaleDateString(_loc, {year: 'numeric', month: 'short', day: 'numeric'});
    } catch (e) { return iso; }
  }

  function fmtMonth(ym) {
    var p = /^(\d{4})-(\d{2})$/.exec(ym || '');
    if (!p) return ym || '';
    try {
      return new Date(+p[1], +p[2] - 1, 1).toLocaleDateString(_loc, {year: 'numeric', month: 'long'});
    } catch (e) { return ym; }
  }

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c];
    });
  }

  function typeOf(it) { return (it.type === 'feature' || it.type === 'fix') ? it.type : 'content'; }

  // withKey：トップの一覧にだけ data-key を付ける（SINCE LAST VISIT が「前回見たか」を言語に関係なく照合する目印）
  function row(it, withKey) {
    // 本文は 対象言語 → en → ja の順（i18n.js のフォールバックと揃える）
    var text = it[_ul] || it.en || it.ja || '';
    var type = typeOf(it);
    // link（任意、2026-11-10）：その行に関係するコーナー。サイト内の「ページ.html(#id)」だけを通す
    var link = /^[a-z0-9-]+\.html(#[A-Za-z0-9_-]+)?$/.test(it.link || '') ? it.link : '';
    return '<li class="update-item" data-date="' + esc(it.date || '') + '" data-type="' + type + '"' +
             (withKey ? ' data-key="' + esc((it.date || '') + '|' + (it.ja || '')) + '"' : '') + '>' +
             '<div class="update-meta">' +
               '<time class="update-date" datetime="' + esc(it.date || '') + '">' + esc(fmtDate(it.date)) + '</time>' +
               '<span class="update-tag update-tag--' + type + '">' + str(type) + '</span>' +
             '</div>' +
             '<div class="update-text">' + (link
               ? '<a class="update-link" href="' + esc(link) + '">' + esc(text) + '</a>'
               : esc(text)) + '</div>' +
           '</li>';
  }

  function renderAll(items) {
    // 月ごとのまとまり（新しい月から）
    var groups = [], cur = null;
    items.forEach(function (it) {
      var ym = (it.date || '').slice(0, 7);
      if (!cur || cur.ym !== ym) { cur = {ym: ym, items: []}; groups.push(cur); }
      cur.items.push(it);
    });
    var counts = {all: items.length, content: 0, feature: 0, fix: 0};
    items.forEach(function (it) { counts[typeOf(it)]++; });
    var html = '<div class="update-tools"><div class="update-filter" role="group">' + ['all', 'content', 'feature', 'fix'].filter(function (k) {
      return k === 'all' || counts[k] > 0;
    }).map(function (k) {
      return '<button type="button" class="update-filter-btn" data-filter="' + k + '" aria-pressed="' + (k === 'all') + '">' +
               esc(str(k)) + ' <span class="update-filter-n">' + counts[k] + '</span></button>';
    }).join('') + '</div>' +
      '<button type="button" class="update-fold-all" aria-expanded="false">' + esc(str('open_all')) + '</button></div>';
    // 月ごとに <details> で畳む（2026-11-10 ユーザー指示「月単位で表示を閉じることができるなど、長く見えないように」）。
    // 最新の月だけ開いておく。summary の件数は絞り込みに合わせて数え直す。
    html += groups.map(function (g, i) {
      return '<details class="update-month-group"' + (i === 0 ? ' open' : '') + '>' +
               '<summary class="update-month">' + esc(fmtMonth(g.ym)) +
                 ' <span class="update-month-n">' + esc(str('count').replace('{n}', g.items.length)) + '</span></summary>' +
               '<ol class="update-list">' + g.items.map(function (it) { return row(it, false); }).join('') + '</ol>' +
             '</details>';
    }).join('');
    all.innerHTML = html;
    var foldBtn = all.querySelector('.update-fold-all');
    function syncFold() {
      var gs = [].slice.call(all.querySelectorAll('.update-month-group:not([hidden])'));
      var allOpen = gs.length && gs.every(function (g) { return g.open; });
      foldBtn.textContent = str(allOpen ? 'close_all' : 'open_all');
      foldBtn.setAttribute('aria-expanded', String(!!allOpen));
    }
    all.addEventListener('toggle', syncFold, true);
    foldBtn.addEventListener('click', function () {
      var open = foldBtn.getAttribute('aria-expanded') !== 'true';
      all.querySelectorAll('.update-month-group').forEach(function (g) { g.open = open; });
      syncFold();
    });
    all.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('.update-filter-btn');
      if (!b) return;
      var f = b.getAttribute('data-filter');
      all.querySelectorAll('.update-filter-btn').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      all.querySelectorAll('.update-month-group').forEach(function (g) {
        var shown = 0;
        g.querySelectorAll('.update-item').forEach(function (li) {
          var on = f === 'all' || li.getAttribute('data-type') === f;
          li.hidden = !on;
          if (on) shown++;
        });
        g.hidden = shown === 0;
        var n = g.querySelector('.update-month-n');
        if (n) n.textContent = str('count').replace('{n}', shown);
      });
      syncFold();
    });
    syncFold();
  }

  fetch('./data/site-updates.json')
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (data) {
      var items = (data.updates || []).slice();
      var empty = '<p class="school-empty">' + str('empty') + '</p>';
      if (!items.length) { [container, all].forEach(function (c) { if (c) c.innerHTML = empty; }); return; }

      // 新しい順に並べる（同じ日付はファイルの並びのまま）。JSON には履歴を残したままにして、トップは表示だけを絞る。
      items.sort(function (a, b) { return (b.date || '').localeCompare(a.date || ''); });

      if (container) {
        container.innerHTML = '<ol class="update-list">' +
          items.slice(0, MAX_ITEMS).map(function (it) { return row(it, true); }).join('') + '</ol>';
      }
      if (all) renderAll(items);
    })
    .catch(function () {
      var err = '<p class="official-news-error">' + str('error') + '</p>';
      [container, all].forEach(function (c) { if (c) c.innerHTML = err; });
    });
})();

/* ===== TRANSLATION HELP ===== */
/* 外国語表示のときだけ、全ページのフッタに「翻訳の確認にご協力ください」の一行を足す（2026-11-08）。
   行き先は site.html#translation。文言は辞書の tr_footer（RUNTIME_KEYS）。日本語・こどもむけでは出さない。 */
(function () {
  if (window.KomakiLang() === 'ja') return;
  var foot = document.querySelector('footer .footer-feed');
  if (!foot) return;
  var p = document.createElement('p');
  p.className = 'footer-tr';
  var a = document.createElement('a');
  a.href = 'site.html#translation';
  a.setAttribute('data-i18n', 'tr_footer');
  a.textContent = '🌐 翻訳の確認にご協力ください';
  p.appendChild(a);
  foot.parentNode.insertBefore(p, foot);
})();

/* ===== COMMUNITY COUNCIL EVENTS ===== */
/* 地域協議会イベント案内（community.html）。data/community_events.json は
   .github/scripts/build_community_events.py が毎日組み立てる（手編集しない）。
   イベント名は日本語以外の表示で data/headline_i18n.json の訳に置き換え、日時も表示言語の
   書式に直す（2026-09-14 ユーザー指示：見出しを原文のまま残さない）。 */
(function () {
  const container = document.getElementById('community-events-container');
  if (!container) return;

  var _cl = window.KomakiLang();
  var _cet = {
    badge:   {ja:'篠岡地区', en:'Shinooka area', pt:'Área de Shinooka', vi:'Khu vực Shinooka', tl:'Lugar ng Shinooka', es:'Zona de Shinooka', zh:'篠冈地区', id:'Wilayah Shinooka', ko:'시노오카 지구', ne:'सिनोओका क्षेत्र', tr:'Shinooka bölgesi', my:'Shinooka ဒေသ', ur:'شینوؤکا علاقہ', th:'เขตชิโนโอกะ'},
    when:    {ja:'日時', en:'Date', pt:'Data', vi:'Thời gian', tl:'Petsa', es:'Fecha', zh:'日期', id:'Waktu', ko:'일시', ne:'मिति', tr:'Tarih', my:'ရက်စွဲ', ur:'تاریخ', th:'วันเวลา'},
    none:    {ja:'現在、掲載されているイベントはありません。', en:'No events are listed at the moment.', pt:'No momento não há eventos publicados.', vi:'Hiện chưa có sự kiện nào được đăng.', tl:'Wala pang nakalistang kaganapan sa ngayon.', es:'Por ahora no hay eventos publicados.', zh:'目前没有刊登的活动。', id:'Saat ini belum ada acara yang ditampilkan.', ko:'현재 게시된 행사가 없습니다.', ne:'हाल कुनै कार्यक्रम राखिएको छैन।', tr:'Şu anda yayımlanmış etkinlik yok.', my:'လက်ရှိတွင် ဖော်ပြထားသော ပွဲများ မရှိပါ။', ur:'اس وقت کوئی تقریب درج نہیں۔', th:'ขณะนี้ไม่มีกิจกรรมในรายการ'},
    error:   {ja:'イベント案内を取得できませんでした。', en:'Could not load the event listings.', pt:'Não foi possível carregar os eventos.', vi:'Không tải được danh sách sự kiện.', tl:'Hindi ma-load ang listahan ng kaganapan.', es:'No se pudieron cargar los eventos.', zh:'无法加载活动信息。', id:'Gagal memuat daftar acara.', ko:'행사 안내를 가져오지 못했습니다.', ne:'कार्यक्रमको सूचना लोड गर्न सकिएन।', tr:'Etkinlik listesi yüklenemedi.', my:'ပွဲစာရင်း မဖွင့်နိုင်ပါ။', ur:'تقریبات کی فہرست لوڈ نہیں ہو سکی۔', th:'โหลดรายการกิจกรรมไม่สำเร็จ'},
    // 各行の「カレンダーに追加」（2026-10-13）。文字はボタン内に持つ（このブロックは辞書より先に描くため埋め込み辞書）
    ics:     {ja:'📅 カレンダーに追加', en:'📅 Add to calendar', pt:'📅 Adicionar à agenda', vi:'📅 Thêm vào lịch', tl:'📅 Idagdag sa kalendaryo', es:'📅 Agregar al calendario', zh:'📅 加入日历', id:'📅 Tambah ke kalender', ko:'📅 캘린더에 추가', ne:'📅 क्यालेन्डरमा थप्नुहोस्', tr:'📅 Takvime ekle', my:'📅 ပြက္ခဒိန်သို့ ထည့်ရန်', ur:'📅 کیلنڈر میں شامل کریں', th:'📅 เพิ่มลงปฏิทิน'},
    calname: {ja:'小牧市 地域協議会の催し', en:'Komaki community council events', pt:'Eventos dos conselhos comunitários de Komaki', vi:'Sự kiện hội đồng khu vực Komaki', tl:'Mga kaganapan ng community council ng Komaki', es:'Eventos de los consejos comunitarios de Komaki', zh:'小牧市地区协议会活动', id:'Acara dewan komunitas Komaki', ko:'고마키시 지역협의회 행사', ne:'कोमाकी सामुदायिक परिषद्का कार्यक्रम', tr:'Komaki mahalle konseyi etkinlikleri', my:'Komaki ရပ်ရွာကောင်စီ ပွဲများ', ur:'کوماکی کمیونٹی کونسل کی تقریبات', th:'กิจกรรมสภาชุมชนโคมากิ'},
    icsdesc: {ja:'市の公式ページの案内を、住民有志のサイトがカレンダー用にまとめたものです。内容・変更は記事でご確認ください。', en:'Compiled for calendars by a resident-run site from the city\'s official listing. Check the article for details and changes.', pt:'Organizado para agendas por um site de moradores a partir do aviso oficial da prefeitura. Confira detalhes e mudanças no artigo.', vi:'Trang do người dân vận hành tổng hợp từ thông báo chính thức của thành phố để đưa vào lịch. Hãy xem bài viết để biết chi tiết và thay đổi.', tl:'Tinipon para sa kalendaryo ng site na pinapatakbo ng mamamayan mula sa opisyal na abiso ng lungsod. Tingnan ang artikulo para sa detalye at pagbabago.', es:'Preparado para calendarios por un sitio vecinal a partir del aviso oficial del municipio. Consulte el artículo para detalles y cambios.', zh:'由居民自发运营的网站根据市官方公告整理成日历用信息。详情和变更请查看原文。', id:'Disusun untuk kalender oleh situs warga dari pengumuman resmi kota. Periksa artikelnya untuk detail dan perubahan.', ko:'시민이 운영하는 사이트가 시 공식 안내를 캘린더용으로 정리한 것입니다. 자세한 내용과 변경은 기사에서 확인하세요.', ne:'नागरिकले चलाएको साइटले नगरको आधिकारिक सूचनाबाट क्यालेन्डरका लागि तयार पारेको। विवरण र परिवर्तन लेखमा हेर्नुहोस्।', tr:'Vatandaşların yürüttüğü bir site, belediyenin resmî duyurusundan takvim için derledi. Ayrıntılar ve değişiklikler için habere bakın.', my:'ဒေသခံများ လုပ်ဆောင်သော ဝဘ်ဆိုက်က မြို့တော်၏ တရားဝင်ကြေညာချက်မှ ပြက္ခဒိန်အတွက် စုစည်းထားသည်။ အသေးစိတ်နှင့် ပြောင်းလဲမှုများကို ဆောင်းပါးတွင် ကြည့်ပါ။', ur:'مقامی رہائشیوں کی ایک ویب سائٹ نے شہر کی سرکاری فہرست سے کیلنڈر کے لیے مرتب کیا ہے۔ تفصیل اور تبدیلیوں کے لیے مضمون دیکھیں۔', th:'เว็บไซต์ที่ผู้อยู่อาศัยจัดทำ รวบรวมจากรายการทางการของเมืองสำหรับใส่ในปฏิทิน โปรดดูรายละเอียดและการเปลี่ยนแปลงในบทความ'},
    see_all: {ja:'市の公式ページで確認する →', en:'Check on the official city page →', pt:'Ver na página oficial da cidade →', vi:'Xem trên trang chính thức của thành phố →', tl:'Tingnan sa opisyal na pahina ng lungsod →', es:'Ver en la página oficial del municipio →', zh:'在市政府官方页面确认 →', id:'Lihat di halaman resmi kota →', ko:'시 공식 페이지에서 확인하기 →', ne:'नगरको आधिकारिक पृष्ठमा हेर्नुहोस् →', tr:'Belediyenin resmî sayfasında görün →', my:'မြို့တော် တရားဝင်စာမျက်နှာတွင် ကြည့်ရန် →', ur:'شہر کے سرکاری صفحے پر دیکھیں ←', th:'ตรวจสอบในหน้าทางการของเมือง →'}
  };
  function cet(key) { return _cet[key][_cl] || _cet[key]['en'] || _cet[key]['ja']; }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
  // 許可された所管課インデックス。JSON が読めなかったときの案内先にも使う。
  var FALLBACK_SRC = 'https://www.city.komaki.aichi.jp/admin/soshiki/kenkouikigai/sasaeai/3/3_2/index.html';

  fetch('./data/community_events.json')
    .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(data => {
      const events = data.events || [];
      const src = data.source_url || FALLBACK_SRC;
      const seeAll = `<a href="${esc(window.KomakiSafeUrl(src))}" target="_blank" rel="noopener" class="card-link">${cet('see_all')}</a>`;

      if (!events.length) {
        container.innerHTML = `<p class="official-news-loading">${cet('none')}</p>` + seeAll;
        return;
      }

      // 「市公式サイト お知らせ」と同じ見た目にそろえる：見出しのリンク＋日時の1行だけ。
      // 会場・更新日は記事側にあるので、ここでは出さない。
      const icsEvs = {};
      const _t = new Date();
      const todayKey = _t.getFullYear() + '-' + String(_t.getMonth() + 1).padStart(2, '0') + '-' + String(_t.getDate()).padStart(2, '0');
      const rows = events.map((ev, idx) => {
        const badge = ev.shinooka
          ? `<span class="ce-badge">${cet('badge')}</span>` : '';
        // 日時は表示言語の書式に組み直す（イベント名は下の apply で訳に置き換える）
        const when = ev.when
          ? `<span class="ce-when">${cet('when')} ${esc(window.KomakiJaWhen(ev.when, _cl, {iso: ev.date}))}</span>` : '';
        // 「あと◯日」用の日付。when は「10月10日 11時…」と年が無いので、掲載ページの
        // 更新日（updated_at）の年に置き、それより2か月以上前になるなら翌年とみなす。
        // data/community_events.json の date（build_community_events.py が同じ規則で付ける）を優先する。
        const cd = ev.date || (function () {
          const m = /(\d{1,2})月(\d{1,2})日/.exec(ev.when || '');
          const u = /(\d{4})年(\d{1,2})月(\d{1,2})日/.exec(ev.updated_at || '');
          if (!m || !u) return '';
          let y = +u[1];
          const upd = new Date(y, +u[2] - 1, +u[3]);
          if (new Date(y, +m[1] - 1, +m[2]) < new Date(upd.getTime() - 60 * 86400000)) y += 1;
          return y + '-' + String(+m[1]).padStart(2, '0') + '-' + String(+m[2]).padStart(2, '0');
        })();
        // これから開かれる催しには「カレンダーに追加」（2026-10-13）。時刻が読めれば時刻つき、
        // 読めなければ終日。終わった催しには付けない。
        const ics = (cd && cd >= todayKey)
          ? `<button type="button" class="ce-ics" data-ce="${idx}">${cet('ics')}</button>` : '';
        if (ics) icsEvs[idx] = {ev: ev, date: cd};
        return `<li class="ce-item${ev.shinooka ? ' ce-item--shinooka' : ''}"${cd ? ` data-countdown="${esc(cd)}"` : ''}>` +
                 `<div class="ce-head">${badge}` +
                   `<a href="${esc(window.KomakiSafeUrl(ev.url))}" target="_blank" rel="noopener" data-hl="${esc(ev.title)}">${esc(ev.title)}</a>` +
                 `</div>` +
                 when + ics +
               `</li>`;
      }).join('');

      container.innerHTML = `<ul class="ce-list">${rows}</ul>` + seeAll;
      window.KomakiHeadline.apply(container);   // イベント名を表示言語に

      container.addEventListener('click', function (e) {
        const b = e.target.closest('.ce-ics');
        if (!b) return;
        const x = icsEvs[+b.getAttribute('data-ce')];
        if (!x) return;
        window.KomakiHeadline.load().then(function (map) {
          const lang = window.KomakiLang();
          // UID は記事の URL から作る（同じ催しを何度取り込んでも1件のまま。スケジュールに自動で
          // 足した同じ催しの「📅 カレンダーに追加」とも同じ UID — KomakiIcs.councilUid）
          window.KomakiIcs.download(window.KomakiIcs.calendar(lang, cet('calname'), [{
            uid: window.KomakiIcs.councilUid(x.ev.url || x.ev.title, x.date),
            date: x.date,
            times: window.KomakiJaWhen.times(x.ev.when),
            summary: window.KomakiHeadline.text(map, x.ev.title),
            description: cet('icsdesc') + (x.ev.when ? '\n' + x.ev.when : ''),
            location: x.ev.place ? window.KomakiHeadline.text(map, x.ev.place) : '',
            url: x.ev.url || ''
          }]), 'komaki-council-' + x.date + '.ics');
        }).catch(function (err) { if (window.console) console.error(err); });
      });
    })
    .catch(() => {
      container.innerHTML =
        `<p class="official-news-error">${cet('error')}` +
        `<a href="${FALLBACK_SRC}" target="_blank" rel="noopener">${cet('see_all')}</a></p>`;
    });
})();

/* ===== CALENDAR ===== */
(function () {
  const calContainer = document.getElementById('calendar-view');
  if (!calContainer) return;

  // カレンダーイベントは data/events.json で管理する（編集・自動更新の対象はそちら）
  window.KomakiEvents()
    .then(function (data) { initCalendar(data.events || {}); })
    .catch(function () { calContainer.style.display = 'none'; });

  function initCalendar(events) {
    if (!Object.keys(events).length) { calContainer.style.display = 'none'; return; }

    /* 1日に複数の予定が入ることがある（10/31 の就学時健診と地域の催しなど）。
       値は「1件ならオブジェクト、複数なら配列」のどちらでも受ける。
       全部を配列に統一しないのは、既存の日付を書き換えずに済ませるため。 */
    function eventsAt(key) {
      var ev = events[key];
      if (!ev) return [];
      return Array.isArray(ev) ? ev : [ev];
    }
    function getEventLabels(key) {
      var l = window.KomakiLang();
      return eventsAt(key).map(function (ev) {
        return (ev && (ev[l] || ev.en || ev.ja)) || '';
      }).filter(Boolean);
    }

    const CAL_LOCALE_MAP = {ja:'ja-JP', en:'en-US', pt:'pt-BR', vi:'vi-VN', tl:'fil-PH', es:'es-419', zh:'zh-Hans-CN', id:'id-ID', ko:'ko-KR', ne: ['ne-NP', 'en-US'], tr:'tr-TR', my: ['my-MM', 'en-US'], ur:'ur-PK', th:'th-TH-u-ca-gregory'};
    // 未知の言語は英語に落とす。ja に落としてはいけない
    // （サイト全体が「日本語より英語のほうが読める閲覧者が多い」前提で作られている）。
    function getCalLocale() {
      return CAL_LOCALE_MAP[window.KomakiLang()] || 'en-US';
    }

    var _ct = {
      done_marker: {ja:'済', en:'✓', pt:'✓', vi:'✓', tl:'✓', es:'✓', zh:'✓', id:'✓', ko:'✓', ne:'✓', tr:'✓', my:'✓', ur:'✓', th:'✓'},
      done_prefix: {ja:'[済] ', en:'[Done] ', pt:'[Concluído] ', vi:'[Xong] ', tl:'[Tapos] ', es:'[Hecho] ', zh:'[已完成] ', id:'[Selesai] ', ko:'[완료] ', ne:'[सम्पन्न] ', tr:'[Tamamlandı] ', my:'[ပြီးစီး] ', ur:'[مکمل] ', th:'[เสร็จแล้ว] '},
      plan_prefix: {ja:'[予定] ', en:'[Planned] ', pt:'[Previsto] ', vi:'[KH] ', tl:'[Nakatakda] ', es:'[Previsto] ', zh:'[计划] ', id:'[Rencana] ', ko:'[예정] ', ne:'[योजना] ', tr:'[Planlanan] ', my:'[စီစဉ်ထားသည်] ', ur:'[متوقع] ', th:'[กำหนดการ] '},
    };
    // 未知の言語は ja ではなく en に落とすこと
    // （日本語より英語のほうが読める閲覧者が多い、というサイト全体の方針）。
    function ctr(key) {
      var l = window.KomakiLang();
      return _ct[key][l] || _ct[key]['en'];
    }

    const today = new Date();
    today.setHours(0,0,0,0);

    function pad(n) { return String(n).padStart(2, '0'); }
    const todayKey = `${today.getFullYear()}-${pad(today.getMonth()+1)}-${pad(today.getDate())}`;

    // 初期表示は常に「今月」。
    // 予定のある月へ自動で飛ばす案もあるが、カレンダーを開いた人がまず知りたいのは
    // 「今がどこか」なので、今月に予定が無くても今月から始める。
    // 予定のある月へは ◀ ▶ で移動する。
    let currentYear = today.getFullYear();
    let currentMonth = today.getMonth();

    function renderCalendar(year, month) {
      const monthLabel = document.getElementById('cal-month-label');
      try {
        monthLabel.textContent = new Intl.DateTimeFormat(getCalLocale(), {year:'numeric', month:'long'}).format(new Date(year, month, 1));
      } catch(e) {
        monthLabel.textContent = year + '年' + (month + 1) + '月';
      }

      const firstDay = new Date(year, month, 1).getDay();
      const daysInMonth = new Date(year, month + 1, 0).getDate();

      const grid = document.getElementById('cal-grid');
      while (grid.children.length > 7) grid.removeChild(grid.lastChild);

      for (let i = 0; i < firstDay; i++) {
        const empty = document.createElement('div');
        empty.className = 'cal-day empty';
        grid.appendChild(empty);
      }

      for (let d = 1; d <= daysInMonth; d++) {
        const key = `${year}-${pad(month + 1)}-${pad(d)}`;
        const dateObj = new Date(year, month, d);
        const dow = dateObj.getDay();

        const cell = document.createElement('div');
        cell.className = 'cal-day';
        if (dow === 0) cell.classList.add('sun');
        if (dow === 6) cell.classList.add('sat');
        if (dateObj.getTime() === today.getTime()) cell.classList.add('today');

        const numEl = document.createElement('div');
        numEl.className = 'cal-day-num';
        numEl.textContent = d;
        cell.appendChild(numEl);

        const labels = getEventLabels(key);
        if (labels.length) {
          cell.classList.add('has-event');
          const isPast = key < todayKey;
          labels.forEach(function (lb) {
            const dot = document.createElement('span');
            dot.className = 'cal-event-dot' + (isPast ? ' past' : '');
            dot.textContent = (isPast ? ctr('done_marker') + ' ' : '★ ') + lb;
            cell.appendChild(dot);
          });
          cell.title = (isPast ? ctr('done_prefix') : ctr('plan_prefix')) + labels.join(' / ');
          // 押すとその日の予定を下のカードに出す（キーボードでも開けるよう button の役割を持たせる）
          cell.setAttribute('data-date', key);
          cell.setAttribute('role', 'button');
          cell.setAttribute('tabindex', '0');
          cell.setAttribute('aria-label', fmtDay(key) + ' ' + cell.title);
          cell.setAttribute('aria-controls', 'cal-day-card');
          if (key === openKey) cell.classList.add('selected');
        }

        grid.appendChild(cell);
      }
      renderMonthList(year, month);
      updateJump();
    }

    /* ---- 日カード（2026-10-13） ----
       予定のある日を押すと、その日の予定を一覧にして、予定ごとの「📅 カレンダーに追加」と
       「この日の予定をカレンダーに追加」を出す（2026-10-23 からは月単位・期間の予定も入る。
       組み立ては KomakiIcs.entry で、月単位の予定は公表された時期を期間として「日程未定」と添える）。
       UID は一括書き出しと同じ。終わった予定には付けない。 */
    const card = document.getElementById('cal-day-card');
    const strings = document.getElementById('cal-strings');
    const gradeStr = document.getElementById('grade-strings');

    /* その月の予定を文字で並べる（2026-11-11。日次アイデア「月の予定のテキスト一覧」）。
       升目の小さな字が読めなくても予定が分かるように。押すと日カードが開く。
       日付を出すのは「その日に決まっている予定」（"day": true）と期間の決まった予定（span）だけ。
       月単位の予定は月末の日付で置いてあるだけなので、日付を付けない（日付を作らない）。 */
    function renderMonthList(year, month) {
      const box = document.getElementById('cal-month-list');
      if (!box) return;
      const ul = box.querySelector('.cal-month-items');
      const none = box.querySelector('.cal-month-none');
      ul.innerHTML = '';
      const prefix = `${year}-${pad(month + 1)}-`;
      const keys = Object.keys(events).filter(function (k) { return k.indexOf(prefix) === 0; }).sort();
      let n = 0;
      keys.forEach(function (key) {
        const labels = getEventLabels(key);
        eventsAt(key).forEach(function (ev, idx) {
          const lb = labels[idx];
          if (!lb) return;
          const li = document.createElement('li');
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'cal-month-item' + (key < todayKey ? ' past' : '');
          const d = document.createElement('span');
          d.className = 'cal-month-date';
          if (ev && (ev.day || ev.span)) {
            try {
              d.textContent = new Intl.DateTimeFormat(getCalLocale(), {month: 'short', day: 'numeric', weekday: 'short'})
                .format(new Date(year, month, +key.slice(8)));
            } catch (e) { d.textContent = key.slice(5); }
          }
          const t = document.createElement('span');
          t.className = 'cal-month-name';
          t.textContent = lb;
          if (d.textContent) b.appendChild(d);
          b.appendChild(t);
          b.addEventListener('click', function () {
            openCard(key);
            const c = document.getElementById('cal-day-card');
            if (c && c.scrollIntoView) { try { c.scrollIntoView({block: 'nearest'}); } catch (e) {} }
          });
          li.appendChild(b);
          ul.appendChild(li);
          n++;
        });
      });
      none.hidden = n > 0;
      ul.hidden = n === 0;
    }
    // 表示中の月より後で、まだ終わっていない予定がある最初の月
    function nextEventMonth() {
      const end = `${currentYear}-${pad(currentMonth + 1)}-31`;
      const k = Object.keys(events).filter(function (x) { return x > end && x >= todayKey; }).sort()[0];
      return k ? [+k.slice(0, 4), +k.slice(5, 7) - 1] : null;
    }
    function updateJump() {
      const t = document.getElementById('cal-today'), nx = document.getElementById('cal-next-ev');
      if (t) t.hidden = currentYear === today.getFullYear() && currentMonth === today.getMonth();
      if (nx) nx.hidden = !nextEventMonth();
    }
    function goMonth(y, m) {
      closeCard();
      currentYear = y; currentMonth = m;
      renderCalendar(currentYear, currentMonth);
    }

    let openKey = null;
    function cs(k, fb) {
      const el = strings && strings.querySelector('[data-ck="' + k + '"]');
      return (el && el.textContent.trim()) || fb;
    }
    function gs(k, fb) {
      const el = gradeStr && gradeStr.querySelector('[data-gk="' + k + '"]');
      return (el && el.textContent.trim()) || fb;
    }
    function fmtDay(key) {
      const p = key.split('-');
      try {
        return new Intl.DateTimeFormat(getCalLocale(), {year: 'numeric', month: 'long', day: 'numeric', weekday: 'short'})
          .format(new Date(+p[0], +p[1] - 1, +p[2]));
      } catch (e) { return key; }
    }
    function closeCard() {
      openKey = null;
      if (card) { card.hidden = true; card.innerHTML = ''; }
      document.querySelectorAll('#cal-grid .cal-day.selected').forEach(function (c) { c.classList.remove('selected'); });
    }
    function openCard(key) {
      if (!card) return;
      openKey = key;
      document.querySelectorAll('#cal-grid .cal-day').forEach(function (c) {
        c.classList.toggle('selected', c.getAttribute('data-date') === key);
      });
      const l = window.KomakiLang();
      const list = eventsAt(key);
      const isPast = key < todayKey;
      card.innerHTML = '';
      const head = document.createElement('div');
      head.className = 'cal-day-card-head';
      const h = document.createElement('strong');
      h.textContent = cs('h', '{date}の予定').replace('{date}', fmtDay(key));
      const x = document.createElement('button');
      x.type = 'button';
      x.className = 'cal-day-card-close';
      x.textContent = cs('close', '閉じる');
      x.addEventListener('click', function () {
        const cell = document.querySelector('#cal-grid .cal-day[data-date="' + (window.CSS && CSS.escape ? CSS.escape(key) : key) + '"]');
        closeCard();
        if (cell) cell.focus();
      });
      head.appendChild(h);
      head.appendChild(x);
      card.appendChild(head);
      const ul = document.createElement('ul');
      ul.className = 'cal-day-card-list';
      const dayEvs = [];
      list.forEach(function (ev, idx) {
        const label = (ev && (ev[l] || ev.en || ev.ja)) || '';
        if (!label) return;
        const li = document.createElement('li');
        if (isPast) li.className = 'past';
        const tx = document.createElement('span');
        tx.textContent = (isPast ? ctr('done_prefix') : ctr('plan_prefix')) + label;
        li.appendChild(tx);
        li.setAttribute('data-ev', key + '|' + idx);
        li.setAttribute('data-ics-compact', '');
        ul.appendChild(li);
        if (window.KomakiIcs.lastDay(key, ev) >= todayKey) dayEvs.push(window.KomakiIcs.entry(key, idx, ev, l));
      });
      card.appendChild(ul);
      window.KomakiIcs.attach(ul);
      if (dayEvs.length > 1) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'grade-ics cal-day-ics';
        b.textContent = cs('ics', 'この日の予定をカレンダーに追加（.ics）');
        b.addEventListener('click', function () {
          try {
            window.KomakiIcs.download(
              window.KomakiIcs.calendar(l, gs('calname', '小牧市東部 学校再編の予定'), dayEvs),
              'komaki-saihen-' + key + '.ics');
          } catch (e) {
            const keep = b.textContent;
            b.textContent = gs('icsfail', 'カレンダーの書き出しに失敗しました');
            window.setTimeout(function () { b.textContent = keep; }, 4000);
          }
        });
        card.appendChild(b);
      }
      card.hidden = false;
    }
    const grid = document.getElementById('cal-grid');
    grid.addEventListener('click', function (e) {
      const cell = e.target.closest('.cal-day[data-date]');
      if (!cell) return;
      const key = cell.getAttribute('data-date');
      if (key === openKey) closeCard(); else openCard(key);
    });
    grid.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const cell = e.target.closest('.cal-day[data-date]');
      if (!cell) return;
      e.preventDefault();
      cell.click();
    });
    // 言語を切り替えたら、開いているカードを新しい言語で組み直す（辞書は非同期に入るので文言の到着を待つ）
    if (strings && window.MutationObserver) {
      new MutationObserver(function () { if (openKey) openCard(openKey); })
        .observe(strings, {childList: true, subtree: true, characterData: true});
    }

    document.getElementById('cal-prev').addEventListener('click', () => {
      closeCard();
      currentMonth--;
      if (currentMonth < 0) { currentMonth = 11; currentYear--; }
      renderCalendar(currentYear, currentMonth);
    });
    document.getElementById('cal-next').addEventListener('click', () => {
      closeCard();
      currentMonth++;
      if (currentMonth > 11) { currentMonth = 0; currentYear++; }
      renderCalendar(currentYear, currentMonth);
    });

    // 今月に戻る・次の予定のある月へ（2026-11-11）
    const jumpToday = document.getElementById('cal-today'), jumpNext = document.getElementById('cal-next-ev');
    if (jumpToday) jumpToday.addEventListener('click', function () { goMonth(today.getFullYear(), today.getMonth()); });
    if (jumpNext) jumpNext.addEventListener('click', function () { const m = nextEventMonth(); if (m) goMonth(m[0], m[1]); });
    // 左右にはらって月送り（横に50px以上で、縦の動きより十分大きいときだけ。縦のスクロールは妨げない）
    let sx = null, sy = null;
    grid.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1) { sx = null; return; }
      sx = e.touches[0].clientX; sy = e.touches[0].clientY;
    }, {passive: true});
    grid.addEventListener('touchend', function (e) {
      if (sx === null) return;
      const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
      sx = null;
      if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
      document.getElementById(dx < 0 ? 'cal-next' : 'cal-prev').click();
      if (window.KomakiCount) window.KomakiCount('calendar/swipe');
    }, {passive: true});

    renderCalendar(currentYear, currentMonth);

    document.querySelectorAll('.lang-select').forEach(function(sel) {
      sel.addEventListener('change', function() {
        renderCalendar(currentYear, currentMonth);
        if (openKey) openCard(openKey);
      });
    });
  }
})();

/* ===== GRADE VIEW（schedule.html）=====
   「お子さんの学年」を1つ選ぶと、ページ内の各予定に「そのときお子さんは何年生か」を
   添える。あわせて、data/events.json の予定を .ics で書き出してカレンダーアプリに
   取り込めるようにする。

   【この機能が言っていないこと】
   市の計画に学年別の扱いがあるわけではない。ここでやっているのは
   「公表されている日付」と「選んだ学年」からの単純な学年計算だけで、
   どの学校に通うことになるか（＝住所で決まる）には一切触れない。
   その旨は grade_lead に書いてあるので、消さないこと。

   学年の数え方: 令和8年度（2026年度）を基準に n を振る。
   年少 -2 / 年中 -1 / 年長 0 / 小1〜小6 = 1〜6 / 中1〜中3 = 7〜9。
   ある日付 D の年度は「4月始まり」なので、D が1〜3月なら年-1。
   その年度の学年 = 基準 n + (年度 - 2026)。

   .ics をサーバに置いた購読用ファイルにしていないのは、events.json が
   自動更新パイプラインの編集対象で、静的な .ics を置くと更新のたびに
   古くなるため。読み込み時に events.json から組み立てれば必ず最新になる。 */
(function () {
  var sel = document.getElementById('grade-select');
  if (!sel) return;

  var BASE_FY = 2026;                 // 令和8年度。学年コードはこの年度の学年。
  var REORG = '2027-04-01';           // 第1期再編（令和9年4月）
  var OFFSET = {y3: -2, y4: -1, y5: 0, e1: 1, e2: 2, e3: 3, e4: 4, e5: 5, e6: 6,
                j1: 7, j2: 8, j3: 9};

  var summary = document.getElementById('grade-summary');
  var icsBtn = document.getElementById('grade-ics');
  var dict = document.getElementById('grade-strings');   // 訳文の置き場（data-i18n）

  // 辞書は i18n.js が非同期に流し込むので、使う直前に隠し要素から読む。
  function t(key, fallback) {
    var el = dict && dict.querySelector('[data-gk="' + key + '"]');
    var v = el && el.textContent;
    return (v && v.trim()) || fallback;
  }

  function fy(dateStr) {
    var m = /^(\d{4})-(\d{2})/.exec(dateStr || '');
    if (!m) return null;
    return (+m[2]) >= 4 ? +m[1] : (+m[1]) - 1;
  }

  // その日付のときの学年ラベル。範囲外は「就学前」「中学校卒業後」でまとめる。
  function labelAt(dateStr, code) {
    var f = fy(dateStr);
    if (f === null || !OFFSET.hasOwnProperty(code)) return '';
    var n = OFFSET[code] + (f - BASE_FY);
    if (n <= 0) return t('pre', '就学前');
    if (n <= 6) return t('elem', '小学{n}年生').replace('{n}', n);
    if (n <= 9) return t('jhs', '中学{n}年生').replace('{n}', n - 6);
    return t('post', '中学校卒業後');
  }

  function apply() {
    var code = sel.value;
    document.querySelectorAll('.event-item').forEach(function (item) {
      var old = item.querySelector('.grade-badge');
      if (old) old.remove();
      if (!code) return;
      var lab = labelAt(item.getAttribute('data-start'), code);
      if (!lab) return;
      var b = document.createElement('span');
      b.className = 'grade-badge';
      b.textContent = t('badge', '{grade}のとき').replace('{grade}', lab);
      var head = item.querySelector('.event-date') || item;
      head.appendChild(b);
    });
    if (summary) {
      if (!code) {
        summary.textContent = '';
        summary.hidden = true;
      } else {
        summary.textContent = t('at_reorg', '第1期再編（2027年4月）のとき、お子さんは{grade}です')
          .replace('{grade}', labelAt(REORG, code));
        summary.hidden = false;
      }
    }
  }

  // 選んだ学年を URL にも残す（同じ学年の保護者にそのまま渡せるようにする）。
  // 履歴は増やさない。?lang= と同じ扱い。
  function syncUrl(code) {
    try {
      var u = new URL(window.location.href);
      if (code) u.searchParams.set('grade', code);
      else u.searchParams.delete('grade');
      if (u.href !== window.location.href) window.history.replaceState(null, '', u.href);
    } catch (e) {}
  }

  sel.addEventListener('change', function () {
    try { localStorage.setItem('komaki_grade', sel.value); } catch (e) {}
    syncUrl(sel.value);
    apply();
  });

  var initial = window.KomakiGrade();
  if (initial) sel.value = initial;
  apply();
  // 辞書の適用は非同期（i18n.js は完了イベントを出さない）。訳文が
  // #grade-strings に流し込まれた瞬間を見て、ラベルを組み直す。
  if (dict && window.MutationObserver) {
    new MutationObserver(apply).observe(dict, {childList: true, subtree: true, characterData: true});
  }

  /* ---- .ics の書き出し（組み立ては共通の window.KomakiIcs） ---- */
  function buildIcs(events, lang, code) {
    var evs = [];
    Object.keys(events).sort().forEach(function (d) {
      // 1日に複数件のことがある（カレンダーと同じく、オブジェクトと配列の両方を受ける）
      var list = Array.isArray(events[d]) ? events[d] : [events[d]];
      list.forEach(function (e, idx) {
        var title = (e && (e[lang] || e.en || e.ja)) || '';
        if (!title) return;
        // 組み立ては予定ごとの「📅 カレンダーに追加」と同じ（月単位の予定は期間として「日程未定」と添える）
        var x = window.KomakiIcs.entry(d, idx, e, lang);
        var lab = code ? labelAt(d, code) : '';
        if (lab) x.summary += '（' + lab + '）';
        evs.push(x);
      });
    });
    return window.KomakiIcs.calendar(lang, t('calname', '小牧市東部 学校再編の予定'), evs);
  }

  if (icsBtn) {
    icsBtn.addEventListener('click', function () {
      var lang = window.KomakiLang(), code = sel.value;
      icsBtn.disabled = true;
      window.KomakiEvents()
        .then(function (data) {
          window.KomakiIcs.download(buildIcs(data.events || {}, lang, code),
                                    'komaki-saihen' + (code ? '-' + code : '') + '.ics');
        })
        .catch(function () {
          // ラベルは data-i18n 管理なので、書き換えたら必ず戻す。
          // 戻さないと、そのあと言語を切り替えても失敗文言が残る。
          var keep = icsBtn.textContent;
          icsBtn.textContent = t('icsfail', 'カレンダーの書き出しに失敗しました');
          window.setTimeout(function () { icsBtn.textContent = keep; }, 4000);
        })
        .then(function () { icsBtn.disabled = false; });
    });
  }
})();

/* ===== INSTALL APP（ウェブアプリ化。2026-10-17 ユーザー指示「ボタン一つで、本サイトをウェブアプリ化」） =====
   ホーム画面に置けるアプリにする。仕組みは3つ：
   - マニフェスト（manifest.<言語>.webmanifest。build_manifest.py が書き出し、i18n.js が表示言語に差し替える）
   - service worker（/sw.js。いつもネットの最新を先に取り、つながらないときだけ前に開いた内容を出す）
   - 「アプリにする」📲 ボタン（ヘッダの言語切替の横と、共有欄・固定バー。共有欄の分は SHARE BUTTONS が
     window.KomakiApp.button() で作る）
   ボタンの動き：
   - Android・PC の Chrome / Edge … ブラウザの「インストール」画面をそのまま出す（beforeinstallprompt）
   - iPhone・iPad … その API が無いので、「共有 → ホーム画面に追加」の手順を小窓で案内する
   - それ以外・条件がそろわないとき … ブラウザのメニューから追加する手順を案内する
   すでにアプリとして開いているとき（display-mode: standalone）と、インストールし終えたときは出さない。
   オフラインで開いたときは、ヘッダの下に「前に開いたときの内容」である旨を1行出す（古い内容を
   最新に見せないため。外さないこと）。追跡はしない。通知は、パブコメジェネレータで選んだ人だけ（MY COMMENT）。 */
(function () {
  var APP_ICON = '📲';
  var buttons = [];
  var deferred = null;

  function isStandalone() {
    try {
      if (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) return true;
    } catch (e) {}
    return window.navigator.standalone === true;
  }
  var installed = isStandalone();

  // service worker はアプリとして入れる前から登録しておく（インストールの条件の1つで、
  // 前に開いたページをオフラインで読めるようにするため）。https か localhost のときだけ。
  if ('serviceWorker' in navigator &&
      (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('/sw.js').catch(function () {});
    });
  }

  // 文言は辞書が流し込むので、隠したテンプレートを最初から DOM に置いておく（SHARE BUTTONS と同じ）。
  var tpl = document.createElement('div');
  tpl.hidden = true;
  document.body.appendChild(tpl);
  function tplSpan(key, ja) {
    var el = document.createElement('span');
    el.setAttribute('data-i18n', key);
    el.textContent = ja;
    tpl.appendChild(el);
    return el;
  }
  var hTpl = tplSpan('app_install_h', 'ホーム画面に追加して、アプリとして使う');
  var iosTpl = tplSpan('app_ios_steps', '画面下（iPad は右上）の共有ボタン（四角から上向きの矢印）を押し、「ホーム画面に追加」を選んでください。');
  var otherTpl = tplSpan('app_other_steps', 'ブラウザのメニュー（︙ や …）から「アプリをインストール」または「ホーム画面に追加」を選んでください。');
  var noteTpl = tplSpan('app_note', 'アイコンから全画面で開けます。前に開いたページは、電波のない所でも読めます。通知は、パブコメジェネレータで選んだときだけ届きます。閲覧数は個人を特定しない形で数えます。');
  var closeTpl = tplSpan('share_qr_close', '閉じる');

  function isIos() {
    var ua = navigator.userAgent || '';
    return /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  }

  var dlg = null;
  function openGuide() {
    if (!dlg) {
      dlg = document.createElement('dialog');
      dlg.className = 'qr-dialog app-dialog';
      dlg.innerHTML = '<img class="app-dialog-icon" src="img/icon-192.png" alt="" width="64" height="64">' +
        '<p class="app-dialog-h"></p><p class="app-dialog-steps"></p><p class="app-dialog-note"></p>' +
        '<div class="qr-actions"><button type="button" class="qr-close"></button></div>';
      dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
      dlg.querySelector('.qr-close').addEventListener('click', function () { dlg.close(); });
      document.body.appendChild(dlg);
    }
    dlg.querySelector('.app-dialog-h').textContent = hTpl.textContent;
    dlg.querySelector('.app-dialog-steps').textContent = (isIos() ? iosTpl : otherTpl).textContent;
    dlg.querySelector('.app-dialog-note').textContent = noteTpl.textContent;
    dlg.querySelector('.qr-close').textContent = closeTpl.textContent;
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
  }

  function onPress(e) {
    if (e && e.preventDefault) e.preventDefault();   // フッタ・メニューのリンク（site.html#app）は飛ばずにここで扱う
    if (deferred) {
      var p = deferred;
      deferred = null;   // prompt() は1回しか使えない
      p.prompt();
      if (p.userChoice) {
        p.userChoice.then(function (c) { if (c && c.outcome === 'accepted') markInstalled(); }).catch(function () {});
      }
      return;
    }
    openGuide();
  }

  function markInstalled() {
    installed = true;
    buttons.forEach(function (b) { b.hidden = true; });
  }

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();   // ブラウザ任せの表示は出さず、📲 を押したときに出す
    deferred = e;
  });
  window.addEventListener('appinstalled', markInstalled);

  // 共有欄・固定バーのボタンは SHARE BUTTONS がこれで作る（見た目はほかの共有ボタンと同じ）。
  window.KomakiApp = {
    installed: function () { return installed; },
    track: function (btn) {
      btn.addEventListener('click', onPress);
      if (installed) btn.hidden = true;
      buttons.push(btn);
      return btn;
    }
  };

  // ヘッダ：言語切替の 🌐＋セレクトの行の右端に小さく置く（行を増やさない。寸法は --hr）。
  if (!installed) {
    document.querySelectorAll('header .lang-pick').forEach(function (row) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'app-install-btn';
      b.setAttribute('data-i18n-aria', 'share_app');
      b.setAttribute('aria-label', 'アプリにする（ホーム画面に追加）');
      b.textContent = APP_ICON;
      // title は辞書が入れた aria-label を使う直前に写す
      ['pointerenter', 'focus'].forEach(function (ev) {
        b.addEventListener(ev, function () { b.title = b.getAttribute('aria-label') || ''; });
      });
      row.appendChild(window.KomakiApp.track(b));
    });
  }

  // フッタ（フィードの行の下）とモバイルのハンバーガーメニュー（2026-10-17 ユーザー指示）。
  // どちらも site.html#app へのリンクの形にしておき、押したらここで扱う。メニューの項目は
  // CSS でモバイル幅だけ出す（PC のナビは2段に収めてあり、項目を増やすと折り返すため）。
  function appLink(cls) {
    var a = document.createElement('a');
    a.href = 'site.html#app';
    a.className = cls;
    a.setAttribute('data-i18n', 'app_cta');
    a.textContent = '📲 アプリにする';
    return window.KomakiApp.track(a);
  }
  if (!installed) {
    var feed = document.querySelector('footer .footer-feed');
    if (feed) {
      var fp = document.createElement('p');
      fp.className = 'footer-app';
      fp.appendChild(appLink('footer-app-link'));
      feed.parentNode.insertBefore(fp, feed.nextSibling);
    }
    var navUl = document.querySelector('header nav ul');
    if (navUl) {
      var li = document.createElement('li');
      li.className = 'nav-app';
      li.appendChild(appLink('nav-app-link'));
      navUl.appendChild(li);
    }
  }

  // site.html#app の大きなボタン（JS が無効だと動かないので HTML では hidden。ここで出す）
  var cta = document.getElementById('app-install-cta');
  if (cta && !installed) { cta.hidden = false; window.KomakiApp.track(cta); }

  // オフラインの断り書き（ヘッダの直下）
  var header = document.querySelector('header');
  if (header) {
    var bar = document.createElement('div');
    bar.className = 'partial-notice app-offline-notice';
    bar.setAttribute('role', 'status');
    var msg = document.createElement('span');
    msg.setAttribute('data-i18n', 'app_offline');
    msg.textContent = 'インターネットにつながっていないため、前に開いたときの内容を表示しています。';
    bar.appendChild(msg);
    bar.hidden = true;
    header.parentNode.insertBefore(bar, header.nextSibling);
    var sync = function () { bar.hidden = navigator.onLine !== false; };
    sync();
    window.addEventListener('online', sync);
    window.addEventListener('offline', sync);
  }
})();

/* ===== MY COMMENT（パブコメジェネレータで作った意見の控えと、全ページの知らせ。2026-12-27 ユーザー指示） =====
   募集が終わった翌日から、控えのある人にだけ、ヘッダの下に1行「終わりました。控えがあります」と出す。
   市が結果を公表したら（data/pubcom.json の result）、もう1度だけ知らせる。× か「控えを見る」で、同じ知らせは出さない。
   ・控えは pubcom.js が「この端末に残す」を選んだ人の分だけ localStorage（komaki_pcg_draft）に残したもの。
     住所・氏名は入っていない。どこにも送らない。控えの無い人には、何も読み込まず何も出さない。
   ・終わった控えの扱い（clean）：keep のあるものは終わりから1年で消す。keep の無いもの（「募集が終わると消えます」と
     約束していた 2026-12-27 より前の下書き）は、終わったあと初めて開いた日から7日間だけ残し、
     その間に pubcom.html#mine で「残す・消す」を選んでもらう。黙って延ばさない。
   ・pubcom.html では帯を出さない（#mine に控えそのものが出る）。 */
window.KomakiMine = (function () {
  var STORE = 'komaki_pcg_draft', KEEP_DAYS = 365, ASK_DAYS = 7;
  function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function today() { return iso(new Date()); }
  function plus(day, n) { var p = String(day).split('-'); return iso(new Date(+p[0], +p[1] - 1, +p[2] + n)); }
  function read() {
    try {
      var d = JSON.parse(localStorage.getItem(STORE) || 'null');
      return d && d.v === 2 && d.cases ? d : null;
    } catch (e) { return null; }
  }
  function write(d) {
    try {
      if (d && Object.keys(d.cases).length) localStorage.setItem(STORE, JSON.stringify(d));
      else localStorage.removeItem(STORE);
      sync();
      return true;
    } catch (e) { return false; }
  }
  function clean() {
    var d = read(), t = today(), touched = false;
    if (!d) return null;
    Object.keys(d.cases).forEach(function (id) {
      var c = d.cases[id];
      if (!/^\d+$/.test(id) || !c || !/^\d{4}-\d{2}-\d{2}$/.test(c.end || '')) { delete d.cases[id]; touched = true; return; }
      if (c.end >= t) return;
      if (!c.keep && !c.ask) { c.ask = t; touched = true; }
      if (t > (c.keep ? plus(c.end, KEEP_DAYS) : plus(c.ask, ASK_DAYS))) { delete d.cases[id]; touched = true; }
    });
    if (touched) write(d);
    return Object.keys(d.cases).length ? d : null;
  }
  // 終わった案件の控え（終わりが新しい順）
  function closed() {
    var d = clean(), t = today();
    if (!d) return [];
    return Object.keys(d.cases).filter(function (id) { return d.cases[id].end < t; })
      .sort(function (a, b) { return d.cases[a].end < d.cases[b].end ? 1 : -1; })
      .map(function (id) { return Object.assign({id: id}, d.cases[id]); });
  }
  function change(id, fn) {
    var d = read();
    if (!d || !d.cases[id]) return;
    if (fn(d.cases[id]) === false) delete d.cases[id];
    write(d);
  }
  function seen(ids, what) {
    ids.forEach(function (id) { change(id, function (c) { c.seen = c.seen || {}; c.seen[what] = 1; }); });
  }
  // {t}＝案件の題名、{n}＝件数
  var T = {
    end1: {ja: '「{t}」の意見募集が終わりました。あなたの意見の控えがあります。', kids: '「{t}」の いけんの ぼしゅうが おわりました。あなたの いけんの ひかえが あります。',
           en: 'The public comment period for “{t}” has ended. Your copy of your comment is here.', pt: 'A consulta “{t}” terminou. A cópia da sua opinião está guardada.', vi: 'Đợt lấy ý kiến “{t}” đã kết thúc. Bản lưu ý kiến của bạn vẫn còn đây.',
           tl: 'Tapos na ang pagkuha ng komento para sa “{t}”. Nandito ang kopya ng iyong komento.', es: 'La consulta «{t}» ha terminado. Aquí está la copia de tu opinión.', zh: '“{t}”的意见征集已结束。您的意见留有副本。',
           id: 'Masa pengumpulan pendapat “{t}” sudah berakhir. Salinan pendapat Anda tersimpan.', ko: '「{t}」의 의견 모집이 끝났습니다. 작성하신 의견의 사본이 있습니다.', ne: '“{t}” को राय सङ्कलन सकियो। तपाईंको रायको प्रतिलिपि यहाँ छ।',
           tr: '“{t}” için görüş toplama sona erdi. Görüşünüzün kopyası burada.', my: '“{t}” အတွက် အကြံပြုချက်ကောက်ခံမှု ပြီးဆုံးပါပြီ။ သင့်အကြံပြုချက် မိတ္တူ ရှိပါသည်။',
           ur: '“{t}” پر رائے لینے کی مدت ختم ہو گئی۔ آپ کی رائے کی نقل محفوظ ہے۔', th: 'การรับฟังความคิดเห็นเรื่อง “{t}” สิ้นสุดแล้ว สำเนาความคิดเห็นของคุณยังเก็บไว้'},
    endn: {ja: '{n}件の意見募集が終わりました。あなたの意見の控えがあります。', kids: '{n}この いけんの ぼしゅうが おわりました。あなたの いけんの ひかえが あります。',
           en: '{n} public comment periods have ended. Your copies of your comments are here.', pt: '{n} consultas terminaram. As cópias das suas opiniões estão guardadas.', vi: '{n} đợt lấy ý kiến đã kết thúc. Bản lưu ý kiến của bạn vẫn còn đây.',
           tl: 'Tapos na ang {n} pagkuha ng komento. Nandito ang kopya ng iyong mga komento.', es: 'Han terminado {n} consultas. Aquí están las copias de tus opiniones.', zh: '{n}项意见征集已结束。您的意见留有副本。',
           id: '{n} masa pengumpulan pendapat sudah berakhir. Salinan pendapat Anda tersimpan.', ko: '의견 모집 {n}건이 끝났습니다. 작성하신 의견의 사본이 있습니다.', ne: '{n} वटा राय सङ्कलन सकिए। तपाईंका रायका प्रतिलिपि यहाँ छन्।',
           tr: '{n} görüş toplama süreci sona erdi. Görüşlerinizin kopyaları burada.', my: 'အကြံပြုချက်ကောက်ခံမှု {n} ခု ပြီးဆုံးပါပြီ။ သင့်အကြံပြုချက် မိတ္တူများ ရှိပါသည်။',
           ur: 'رائے لینے کی {n} مدتیں ختم ہو گئیں۔ آپ کی آراء کی نقول محفوظ ہیں۔', th: 'การรับฟังความคิดเห็น {n} เรื่องสิ้นสุดแล้ว สำเนาความคิดเห็นของคุณยังเก็บไว้'},
    res1: {ja: '市が「{t}」の意見募集の結果を公表しました。', kids: '市が「{t}」の いけんの けっかを はっぴょうしました。',
           en: 'The city has published the results of the public comments on “{t}”.', pt: 'A prefeitura publicou o resultado da consulta “{t}”.', vi: 'Thành phố đã công bố kết quả lấy ý kiến “{t}”.',
           tl: 'Inilabas na ng lungsod ang resulta ng mga komento sa “{t}”.', es: 'El municipio publicó los resultados de la consulta «{t}».', zh: '市政府已公布“{t}”意见征集的结果。',
           id: 'Pemerintah kota mengumumkan hasil pengumpulan pendapat “{t}”.', ko: '시가 「{t}」 의견 모집 결과를 공표했습니다.', ne: 'सहरले “{t}” को राय सङ्कलनको नतिजा सार्वजनिक गर्‍यो।',
           tr: 'Belediye “{t}” için toplanan görüşlerin sonucunu açıkladı.', my: 'မြို့တော်က “{t}” အကြံပြုချက်ကောက်ခံမှု ရလဒ်ကို ထုတ်ပြန်ပါပြီ။',
           ur: 'شہر نے “{t}” پر لی گئی رائے کے نتائج شائع کر دیے۔', th: 'เทศบาลประกาศผลการรับฟังความคิดเห็นเรื่อง “{t}” แล้ว'},
    resn: {ja: '市が{n}件の意見募集の結果を公表しました。', kids: '市が {n}この いけんの けっかを はっぴょうしました。',
           en: 'The city has published the results of {n} public comment periods.', pt: 'A prefeitura publicou o resultado de {n} consultas.', vi: 'Thành phố đã công bố kết quả của {n} đợt lấy ý kiến.',
           tl: 'Inilabas na ng lungsod ang resulta ng {n} pagkuha ng komento.', es: 'El municipio publicó los resultados de {n} consultas.', zh: '市政府已公布{n}项意见征集的结果。',
           id: 'Pemerintah kota mengumumkan hasil {n} pengumpulan pendapat.', ko: '시가 의견 모집 {n}건의 결과를 공표했습니다.', ne: 'सहरले {n} वटा राय सङ्कलनको नतिजा सार्वजनिक गर्‍यो।',
           tr: 'Belediye {n} görüş toplama sürecinin sonucunu açıkladı.', my: 'မြို့တော်က အကြံပြုချက်ကောက်ခံမှု {n} ခု၏ ရလဒ်ကို ထုတ်ပြန်ပါပြီ။',
           ur: 'شہر نے رائے لینے کی {n} مدتوں کے نتائج شائع کر دیے۔', th: 'เทศบาลประกาศผลการรับฟังความคิดเห็น {n} เรื่องแล้ว'},
    open: {ja: '控えを見る →', kids: 'ひかえを 見る →', en: 'View your copy →', pt: 'Ver a cópia →', vi: 'Xem bản lưu →', tl: 'Tingnan ang kopya →', es: 'Ver la copia →', zh: '查看副本 →', id: 'Lihat salinan →', ko: '사본 보기 →', ne: 'प्रतिलिपि हेर्नुहोस् →', tr: 'Kopyayı gör →', my: 'မိတ္တူ ကြည့်ရန် →', ur: 'نقل دیکھیں ←', th: 'ดูสำเนา →'},
    close: {ja: '閉じる', kids: 'とじる', en: 'Close', pt: 'Fechar', vi: 'Đóng', tl: 'Isara', es: 'Cerrar', zh: '关闭', id: 'Tutup', ko: '닫기', ne: 'बन्द गर्नुहोस्', tr: 'Kapat', my: 'ပိတ်ရန်', ur: 'بند کریں', th: 'ปิด'}
  };
  function text(k) {
    var lang = window.KomakiLang(), kids = false;
    try { kids = lang === 'ja' && localStorage.getItem('komaki_kids') === '1'; } catch (e) {}
    return T[k][kids ? 'kids' : lang] || T[k].en;
  }
  function short(title) { return String(title || '').replace(/\s*(に係る意見募集について|に関するパブリックコメント|に係るパブリックコメント|に対する意見募集)$/, ''); }

  /* ---- アプリの通知（2026-12-27。選んだ人だけ） ----
     Chrome 系でアプリにした端末だけで使える（Periodic Background Sync）。/sw.js がときどき動いて、
     募集が終わった翌日以降と、結果が公表されたあとの2回だけ知らせる。いつ動くかはブラウザが決める。
     sw.js は localStorage を読めないので、IndexedDB（komaki-mine）に写しを置く。写すのは案件の番号・題名・
     締め切り・知らせたかどうかと、通知の決まり文句だけ。**意見の文は写さない。** 控えを消すと写しも消える。 */
  var PUSH = 'komaki_push', TAG = 'komaki-mine', queue = Promise.resolve();
  function pushOn() {
    try { return localStorage.getItem(PUSH) === '1' && Notification.permission === 'granted'; } catch (e) { return false; }
  }
  // 'yes'＝使える、'app'＝アプリにすれば使える、''＝この端末では使えない
  function pushState() {
    if (!('serviceWorker' in navigator) || !window.isSecureContext || !window.Notification || !window.indexedDB || !window.PeriodicSyncManager ||
        !navigator.permissions) return Promise.resolve('');
    return navigator.permissions.query({name: 'periodic-background-sync'}).then(function (r) {
      return r.state === 'granted' ? 'yes' : 'app';
    }).catch(function () { return ''; });
  }
  function db() {
    return new Promise(function (ok, ng) {
      var r = indexedDB.open('komaki-mine', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('kv'); };
      r.onsuccess = function () { ok(r.result); };
      r.onerror = function () { ng(r.error); };
    });
  }
  function copyToApp(on, map) {   // 控えの今の状態を写す。知らせた印（told）は消さずに引き継ぐ
    var d = on ? read() : null, cases = {}, lang = window.KomakiLang();
    Object.keys((d && d.cases) || {}).forEach(function (id) {
      var c = d.cases[id];
      cases[id] = {end: c.end, keep: !!c.keep, last: c.keep ? plus(c.end, KEEP_DAYS) : plus(c.end, ASK_DAYS),
                   name: lang === 'ja' ? short(c.t) : window.KomakiHeadline.text(map, c.t || ''), told: Object.assign({}, c.seen)};
    });
    var any = Object.keys(cases).length > 0, logo = document.querySelector('.logo-mn');
    return db().then(function (x) {
      return new Promise(function (ok, ng) {
        var tx = x.transaction('kv', 'readwrite'), st = tx.objectStore('kv'), g = st.get('mine');
        g.onsuccess = function () {
          var old = (g.result && g.result.cases) || {};
          Object.keys(cases).forEach(function (id) { if (old[id]) Object.assign(cases[id].told, old[id].told); });
          if (!any) { st.delete('mine'); return; }
          st.put({cases: cases, lang: lang, dir: document.documentElement.dir || 'ltr', title: (logo && logo.textContent.trim()) || '学校再編ナビ',
                  text: {end1: text('end1'), endn: text('endn'), res1: text('res1'), resn: text('resn')}}, 'mine');
        };
        tx.oncomplete = function () { x.close(); ok(); };
        tx.onerror = tx.onabort = function () { x.close(); ng(tx.error); };
      });
    }).then(function () { return navigator.serviceWorker.ready; }).then(function (r) {
      if (!r.periodicSync) return;
      return any ? r.periodicSync.register(TAG, {minInterval: 12 * 3600 * 1000}) : r.periodicSync.unregister(TAG);
    });
  }
  function put(on) {   // 順番に1つずつ（続けて書いたときに古い内容で上書きしないように）
    queue = queue.catch(function () {}).then(function () {
      return on && window.KomakiLang() !== 'ja' ? window.KomakiHeadline.load() : {};
    }).then(function (map) { return copyToApp(on, map); });
    return queue;
  }
  function sync() { if (pushOn()) put(true).catch(function () {}); }
  // 許可は、欄を選んだときにだけ求める。使えるようになったら true
  function pushSet(on) {
    if (!on) {
      try { localStorage.removeItem(PUSH); } catch (e) {}
      return put(false).then(function () { return false; }, function () { return false; });
    }
    return Notification.requestPermission().then(function (p) {
      if (p !== 'granted') return false;
      localStorage.setItem(PUSH, '1');
      return put(true).then(function () { return true; });
    }).catch(function () {
      try { localStorage.removeItem(PUSH); } catch (e) {}
      return false;
    });
  }
  // 言語を替えたときと、ページを開いたとき（期限の切れた控えを写しからも除く）
  document.addEventListener('komaki:i18n-applied', function () { if (pushOn()) { clean(); sync(); } });

  return {text: text, short: short, pushState: pushState, pushOn: pushOn, pushSet: pushSet, sync: sync,
          read: read, write: write, clean: clean, closed: closed, change: change, seen: seen, today: today, plus: plus, ASK_DAYS: ASK_DAYS};
})();
(function () {
  if (document.getElementById('mine')) return;   // pubcom.html には控えそのものが出る
  var header = document.querySelector('header'), list = window.KomakiMine.closed();
  if (!header || !list.length) return;
  var lang = window.KomakiLang(), t = window.KomakiMine.text;
  function show(items, what, titles) {
    var bar = document.createElement('div');
    bar.className = 'partial-notice mine-notice';
    bar.setAttribute('role', 'status');
    var msg = document.createElement('span');
    var title = items[0].t || titles[items[0].id] || '';   // 前の形の控えは題名を持たない
    var parts = t(what + (items.length > 1 || !title ? 'n' : '1')).replace('{n}', items.length).split('{t}');
    msg.appendChild(document.createTextNode(parts[0]));
    if (parts.length > 1) {
      var name = document.createElement('span');
      name.setAttribute('data-hl', title);
      name.textContent = window.KomakiMine.short(title);
      msg.appendChild(name);
      msg.appendChild(document.createTextNode(parts[1]));
    }
    bar.appendChild(msg);
    bar.appendChild(document.createTextNode(' '));
    var a = document.createElement('a');
    a.href = 'pubcom.html#mine';
    a.textContent = t('open');
    bar.appendChild(a);
    var x = document.createElement('button');
    x.type = 'button';
    x.className = 'auto-lang-close';
    x.textContent = '×';
    x.setAttribute('aria-label', t('close'));
    x.addEventListener('click', function () {
      window.KomakiMine.seen(items.map(function (i) { return i.id; }), what === 'res' ? 'res' : 'end');
      bar.remove();
    });
    bar.appendChild(x);
    header.parentNode.insertBefore(bar, header.nextSibling);
    if (lang !== 'ja' && parts.length > 1) window.KomakiHeadline.apply(bar);
  }
  function has(c, k) { return !!(c.seen && c.seen[k]); }
  var fresh = list.filter(function (c) { return !has(c, 'res'); });
  if (!fresh.length) return;
  fetch('./data/pubcom.json').then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; }).then(function (d) {
    var out = {}, titles = {};
    ((d && d.gen) || []).forEach(function (c) { titles[c.id] = c.title; if (c.result) out[c.id] = true; });
    var res = fresh.filter(function (c) { return out[c.id]; });
    var end = fresh.filter(function (c) { return !out[c.id] && !has(c, 'end'); });
    if (end.length) show(end, 'end', titles);
    if (res.length) show(res, 'res', titles);
  });
})();
/* ===== SHARE BUTTONS ===== */
/* 全ページ共通の「このページを共有する」欄。HTML 側には見出しと空の入れ物だけがあり、
   ボタンはここで組み立てる（共有先URLに表示中の言語を載せるため、静的に書けない）。

   ラベルは data-i18n を付けて i18n.js に任せる。公式ニュース等のブロックが
   インライン辞書を持っているのは JSON 取得より先に描くためだが、こちらは
   applyDict より前に DOM を作れるので、辞書に一本化したほうが10言語を揃えやすい。
   HTML に現れないキーなので build_page_dicts.py の RUNTIME_KEYS に入れてある。

   2026-09 に、画面下部に常時追従する固定バー（.share-sticky）を追加した。
   中身は本文最後の共有欄とまったく同じボタン一式で、
   ボタンの生成・href の組み直し・タイトル同期はすべて2つの入れ物（boxes）に対して
   まとめて行う。2026-09-15 にユーザー指示で固定バーにも「はてなスター」を置いた。
   ただし固定バーは常に画面内にあるので、IntersectionObserver では読み込みの合図に
   ならない。固定バーの ☆ は、読者がそこに触れた（マウスを載せた・押した・フォーカスした）
   ときに初めて HatenaStar.js を読む。「読者が自分で星の欄に近づかないかぎり、
   はてなへ通信しない」という設計（下の ===== はてなスター ===== 参照）は保たれる。

   固定バーの先頭には「共有」の一語（share_sticky_label）を必ず添える。アイコンだけの
   丸ボタンが横に並ぶだけでは、初見の読者にはこの帯が何のためのものか伝わらない。
   本文側の共有欄には見出し（share_heading・全文）が別にあるので重複を避け、
   固定バー側は横幅の限られる帯にふさわしい短い単語だけにしてある。 */
(function () {
  var mainBox = document.getElementById('share-buttons');
  if (!mainBox) return;

  var stickyBar = document.createElement('div');
  stickyBar.className = 'share-sticky';
  stickyBar.setAttribute('role', 'region');
  stickyBar.setAttribute('aria-labelledby', 'share-sticky-label');
  var stickyLabel = document.createElement('span');
  stickyLabel.className = 'share-sticky-label';
  stickyLabel.id = 'share-sticky-label';
  stickyLabel.setAttribute('data-i18n', 'share_sticky_label');
  stickyLabel.textContent = '共有';
  stickyBar.appendChild(stickyLabel);
  var stickyBox = document.createElement('div');
  stickyBox.className = 'share-buttons share-buttons--sticky';
  stickyBox.id = 'share-buttons-sticky';
  stickyBar.appendChild(stickyBox);
  /* 「›」送りボタン（2026-10-31 ユーザー指摘）：ホーム画面に追加して開くとブラウザの下のツールバーが無くなり、
     帯が画面の最下部（OS のジェスチャー操作の領域のすぐ上）に来るため、横スワイプが OS に取られて右のボタンへ
     進めないことがある。スワイプに頼らず、押せば続きへ送れるようにする。列がはみ出しているときだけ出し、
     右端まで来たら「‹」で先頭へ戻す。キーボードでは Tab で各ボタンへ進めるので、この送りボタン自体は
     ポインタ用の補助（tabindex=-1・aria-hidden）。 */
  var moreBtn = document.createElement('button');
  moreBtn.type = 'button';
  moreBtn.className = 'share-sticky-more';
  moreBtn.tabIndex = -1;
  moreBtn.setAttribute('aria-hidden', 'true');
  moreBtn.hidden = true;
  stickyBar.appendChild(moreBtn);
  function syncMore() {
    var over = stickyBox.scrollWidth - stickyBox.clientWidth;
    moreBtn.hidden = over <= 2;
    var atEnd = stickyBox.scrollLeft >= over - 2;
    moreBtn.classList.toggle('is-back', atEnd);
  }
  moreBtn.addEventListener('click', function () {
    var over = stickyBox.scrollWidth - stickyBox.clientWidth;
    var to = stickyBox.scrollLeft >= over - 2 ? 0 : Math.min(over, stickyBox.scrollLeft + stickyBox.clientWidth * 0.9);
    try { stickyBox.scrollTo({ left: to, behavior: 'smooth' }); } catch (e) { stickyBox.scrollLeft = to; }
  });
  stickyBox.addEventListener('scroll', syncMore, { passive: true });
  window.addEventListener('resize', syncMore);
  if (window.ResizeObserver) { new ResizeObserver(syncMore).observe(stickyBox); }
  if (window.MutationObserver) { new MutationObserver(syncMore).observe(stickyBox, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] }); }
  setTimeout(syncMore, 0);
  document.body.appendChild(stickyBar);
  document.documentElement.classList.add('has-share-sticky');

  var boxes = [mainBox, stickyBox];

  var LANGS = ['ja', 'en', 'pt', 'vi', 'tl', 'es', 'zh', 'id', 'ko', 'ne', 'tr', 'my', 'ur', 'th'];

  /* 共有する URL は「アドレスバーの URL」ではなく canonical から組み立てる。
     i18n.js が ?lang= を replaceState で書き足すのは辞書取得のあとなので、
     読み込み直後や言語切替の直後に location.href を読むと 1 手遅れた URL になる。
     canonical を読むのもこの時点だけ（i18n.js があとで言語別 URL に書き換えるため）。 */
  var CANON = (function () {
    var el = document.querySelector('link[rel="canonical"]');
    var href = (el && el.getAttribute('href')) || location.href;
    return href.split('#')[0].split('?')[0];
  })();

  // 言語切替の直後は、まだ URL にも localStorage にも新しい言語が入っていない
  // （i18n.js が書くのは辞書取得のあと）。切替イベントで受け取った値を一時的に優先する。
  var _selectedLang = null;
  function currentLang() { return _selectedLang || window.KomakiLang(); }

  // 共有される URL。日本語は素の URL（正規形）、他言語は ?lang= 付き。
  // schedule.html で学年が選ばれているときは ?grade= も足す。同じ学年の保護者に
  // 渡したときに、相手も同じ見え方（各予定に「○年生のとき」が付いた状態）で開ける。
  function shareUrl() {
    var lang = currentLang();
    var u = lang === 'ja' ? CANON : CANON + '?lang=' + lang;
    // こどもむけで見ているときは、そのままこどもむけで開くリンクにする（?kids=1。2026-11-07）
    var kids = false;
    try { kids = lang === 'ja' && localStorage.getItem('komaki_kids') === '1'; } catch (e) {}
    if (kids) u += '?kids=1';
    var g = document.getElementById('grade-select');
    var code = g && g.value;
    if (code) u += (u.indexOf('?') === -1 ? '?' : '&') + 'grade=' + code;
    // 町名早見で町を選んでいるときは、その結果が開くリンクに（map.html。2026-12-19）
    var tl = document.getElementById('town-lookup'), town = tl && tl.getAttribute('data-town');
    if (town) u += (u.indexOf('?') === -1 ? '?' : '&') + 'town=' + town;
    return u;
  }

  function shareTitle() { return document.title || CANON; }

  /* 投稿文にハッシュタグを添える（2026-10-24 ユーザー指示で「案内とコピーだけ」から変更）。
     本文を渡せるサービス（LINE・X・Threads・Bluesky・Mastodon・端末の共有）だけ。
     Facebook・note は URL しか受け取らず、はてなブックマークと Reddit は「題名」欄なので付けない。
     Instagram・TikTok はリンクを貼る使い方（プロフィール・リンクスタンプ）なので URL だけをコピーする。 */
  function withTags(t) { return t + ' ' + window.KomakiTags; }

  function enc(v) { return encodeURIComponent(v); }

  /* url() は生の URL と題名を受け取る（エスケープは各自）。Threads・Bluesky は
     本文欄しか受け取らないので、題名と URL を1つのテキストにまとめて渡す。
     Instagram・TikTok は、リンクを渡せる共有 URL を公開していないためここには
     並べられない（下のコピー方式のボタンと、端末標準の共有が受け皿）。

     【アプリが入っていればアプリで開く】（2026-09-15 ユーザー指示）
     ・Android: intent:// の形にして package（アプリ）を名指しし、
       S.browser_fallback_url に従来の Web の共有 URL を入れる。アプリが無い・その URL を
       受け付けないときは Chrome が黙って Web 版を開くので、壊れた状態にはならない。
       android.url はアプリに渡す URL（https のアプリリンク、または X の twitter:// ）。
     ・iPhone/iPad: 独自スキーム（twitter:// など）はアプリが無いと「アドレスが無効」の
       警告が出るので使わない。https のユニバーサルリンクだけを使う — X・Facebook・
       Threads・Bluesky・Reddit は従来の URL のままでアプリが引き受ける。LINE だけは
       従来の social-plugins.line.me がアプリの受け皿にならないので、スマートフォンでは
       LINE 公式の line.me/R/share に切り替える（mobile）。
     ・はてなブックマークと Mastodon は、アプリを確実に名指しできないので Web のまま。 */
  var SERVICES = [
    {cls: 'line',    icon: 'L',  key: 'share_line',     ja: 'LINEで送る', tags: true,
     url: function (u, t) { return 'https://social-plugins.line.me/lineit/share?url=' + enc(u) + '&text=' + enc(t); },
     mobile: function (u, t) { return 'https://line.me/R/share?text=' + enc(t + ' ' + u); },
     android: {pkg: 'jp.naver.line.android',
               url: function (u, t) { return 'https://line.me/R/share?text=' + enc(t + ' ' + u); }}},
    {cls: 'x',       icon: 'X',  key: 'share_x',        ja: 'Xでポスト', tags: true,
     url: function (u, t) { return 'https://x.com/intent/post?url=' + enc(u) + '&text=' + enc(t); },
     android: {pkg: 'com.twitter.android',
               url: function (u, t) { return 'twitter://post?message=' + enc(t + ' ' + u); }}},
    {cls: 'fb',      icon: 'f',  key: 'share_facebook', ja: 'Facebookでシェア',
     url: function (u)    { return 'https://www.facebook.com/sharer/sharer.php?u=' + enc(u); },
     android: {pkg: 'com.facebook.katana',
               url: function (u) { return 'https://www.facebook.com/sharer/sharer.php?u=' + enc(u); }}},
    {cls: 'hatena',  icon: 'B!', key: 'share_hatena',   ja: 'はてなブックマーク',
     url: function (u, t) { return 'https://b.hatena.ne.jp/entry/panel/?url=' + enc(u) + '&btitle=' + enc(t); }},
    // note（2026-10-06 ユーザー指示）。note が公表しているカスタムボタン用の URL を使う
    // （https://note.com/intent/post?url=…）。公式ボタンの外部スクリプト（cdn.st-note.com）は
    // 読み込まない — 自動で読む第三者スクリプトははてなスターだけ、という方針のため。
    // アプリを名指しできる仕組みは公表されていないので、はてなと同じく web の URL だけ。
    {cls: 'note',    icon: 'n',  key: 'share_notecom',  ja: 'noteで紹介',
     url: function (u)    { return 'https://note.com/intent/post?url=' + enc(u); }},
    {cls: 'threads', icon: '@',  key: 'share_threads',  ja: 'Threadsで投稿', tags: true,
     url: function (u, t) { return 'https://www.threads.net/intent/post?text=' + enc(t + ' ' + u); },
     android: {pkg: 'com.instagram.barcelona',
               url: function (u, t) { return 'https://www.threads.net/intent/post?text=' + enc(t + ' ' + u); }}},
    {cls: 'bluesky', icon: '🦋', key: 'share_bluesky',  ja: 'Blueskyで投稿', tags: true,
     url: function (u, t) { return 'https://bsky.app/intent/compose?text=' + enc(t + ' ' + u); },
     android: {pkg: 'xyz.blueskyweb.app',
               url: function (u, t) { return 'https://bsky.app/intent/compose?text=' + enc(t + ' ' + u); }}},
    {cls: 'reddit',  icon: 'r',  key: 'share_reddit',   ja: 'Redditに投稿',
     url: function (u, t) { return 'https://www.reddit.com/submit?url=' + enc(u) + '&title=' + enc(t); },
     android: {pkg: 'com.reddit.frontpage',
               url: function (u, t) { return 'https://www.reddit.com/submit?url=' + enc(u) + '&title=' + enc(t); }}}
  ];

  var UA = navigator.userAgent || '';
  var IS_ANDROID = /Android/i.test(UA);
  var IS_IOS = /iPhone|iPad|iPod/i.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1);

  // scheme://rest を intent://rest#Intent;scheme=…;package=…;S.browser_fallback_url=…;end にする。
  // rest に生の # は入らない（題名・URL は encodeURIComponent 済み）。
  function androidIntent(appUrl, pkg, fallback) {
    var m = /^([a-z][a-z0-9+.-]*):\/\/(.*)$/i.exec(appUrl);
    if (!m) return fallback;
    return 'intent://' + m[2] + '#Intent;scheme=' + m[1] + ';package=' + pkg +
           ';S.browser_fallback_url=' + enc(fallback) + ';end';
  }

  function serviceHref(s) {
    var u = shareUrl(), t = s.tags ? withTags(shareTitle()) : shareTitle(), web = s.url(u, t);
    if (IS_ANDROID && s.android) return androidIntent(s.android.url(u, t), s.android.pkg, web);
    if ((IS_IOS || IS_ANDROID) && s.mobile) return s.mobile(u, t);
    return web;
  }

  /* ボタンはアイコンだけ。サービス名は aria-label（＝辞書）に持たせ、
     マウスを載せたときだけ title として見せる。10個以上並ぶ列で
     1つずつ文字ラベルを付けると、共有欄がページで一番大きな塊になってしまうため。 */
  function makeBtn(tag, cls, icon, key, ja) {
    var el = document.createElement(tag);
    el.className = 'share-btn share-btn--' + cls;
    if (tag === 'button') el.type = 'button';
    el.setAttribute('data-i18n-aria', key);
    el.setAttribute('aria-label', ja);
    var ic = document.createElement('span');
    ic.className = 'share-icon';
    ic.setAttribute('aria-hidden', 'true');
    ic.textContent = icon;
    el.appendChild(ic);
    return el;
  }

  // aria-label（辞書が入れた訳文）をそのまま title に写す。辞書の取得は非同期なので、
  // 描画時ではなく「使う直前」に写す。両方の入れ物ぶんをまとめて拾う。
  function syncTitles() {
    document.querySelectorAll('.share-btn').forEach(function (el) {
      var t = el.getAttribute('aria-label');
      if (t && el.title !== t) el.title = t;
    });
  }

  var links = [];

  // 同じサービス一式を、共有欄と固定バーの両方に作る。href の組み直しは
  // 入れ物を区別せず、links に集めた <a> をまとめて refresh() するだけでよい。
  boxes.forEach(function (box) {
    SERVICES.forEach(function (s) {
      var a = makeBtn('a', s.cls, s.icon, s.key, s.ja);
      a.target = '_blank';
      a.rel = 'noopener';
      a._build = function () { a.href = serviceHref(s); };
      a._build();
      links.push(a);
      box.appendChild(a);
    });
  });

  // href は「使われる直前」に組み直す。ページ題名は i18n.js が辞書取得後に
  // 差し替えるので、描画時の値のままだと日本語の題名で共有されてしまう。
  function refresh() {
    links.forEach(function (a) { a._build(); });
    syncTitles();
    starPermalinks.forEach(function (a) { a.textContent = shareTitle(); });
    if (previewTitle) previewTitle.textContent = shareTitle();
  }
  var previewTitle = null;   // 「共有するとこう見える」カードの題名（下で作る）
  var starPermalinks = [];   // はてなスターの題名リンク（共有欄と固定バーに1つずつ。下で作る）
  boxes.forEach(function (box) {
    ['pointerdown', 'focusin', 'touchstart', 'mouseover'].forEach(function (ev) {
      box.addEventListener(ev, refresh, {passive: true});
    });
  });
  document.querySelectorAll('.lang-select').forEach(function (sel) {
    sel.addEventListener('change', function () {
      _selectedLang = LANGS.indexOf(sel.value) !== -1 ? sel.value : null;
      refresh();
    });
  });

  /* --- コピー結果などの案内文言 ---
     文言そのもの（辞書からの訳文）は1組のテンプレートだけ持てばよいが、
     表示する場所（トースト）は入れ物ごとに要る。押されたあとに作ると、
     そのとき i18n.js の適用は終わっているので日本語のまま出てしまうため、
     テンプレートは最初から DOM に置いて出し入れするだけにする。 */
  var tpl = document.createElement('div');
  tpl.hidden = true;
  document.body.appendChild(tpl);

  function tplSpan(key, ja) {
    var el = document.createElement('span');
    el.setAttribute('data-i18n', key);
    el.textContent = ja;
    tpl.appendChild(el);
    return el;
  }
  var msgOkTpl = tplSpan('share_copied', 'コピーしました');
  var msgNgTpl = tplSpan('share_copy_failed', 'コピーできませんでした');
  var msgHostNgTpl = tplSpan('share_mastodon_invalid', 'サーバーのドメインが正しくないようです');
  // アプリ名を差し込んで組み立てる文言（Instagram 等）もここに置く。
  var pasteTpl = tplSpan('share_copied_paste', 'リンクをコピーしました。{app} に貼り付けてください');
  var hostPromptTpl = tplSpan('share_mastodon_prompt', '使っている Mastodon サーバーのドメインを入力してください（例：mstdn.jp）');

  var qrNoteTpl = tplSpan('share_qr_note', '読み取ると、このページを表示中の言語で開きます。チラシや掲示にお使いください。');
  var qrSaveTpl = tplSpan('share_qr_save', '画像を保存');
  var qrCloseTpl = tplSpan('share_qr_close', '閉じる');
  var QR_PAGES = ['index', 'about', 'schedule', 'faq', 'bus', 'clubs', 'council', 'community', 'map', 'nationwide', 'review', 'analysis', 'naze', 'site', 'quiz', 'shinooka', 'history', 'shops', 'pubcom'];
  var PAGE_ID_SB = document.documentElement.getAttribute('data-page') ||
    (location.pathname.match(/([^/]+)\.html$/) || ['', 'index'])[1] || 'index';
  var qrDlg = null;
  function openQr() {
    var lang = window.KomakiLang();
    var src = 'qr/' + PAGE_ID_SB + '.' + lang + '.svg';
    if (!qrDlg) {
      qrDlg = document.createElement('dialog');
      qrDlg.className = 'qr-dialog';
      qrDlg.innerHTML = '<img class="qr-img" alt="" width="240" height="240">' +
        '<p class="qr-url"></p><p class="qr-note"></p>' +
        '<div class="qr-actions"><a class="qr-save" download></a><button type="button" class="qr-close"></button></div>';
      qrDlg.addEventListener('click', function (e) { if (e.target === qrDlg) qrDlg.close(); });
      qrDlg.querySelector('.qr-close').addEventListener('click', function () { qrDlg.close(); });
      document.body.appendChild(qrDlg);
    }
    // QR に入っているのは canonical（表示言語の ?lang= 付き）。学年などの付加パラメータは入らない。
    var c = document.querySelector('link[rel="canonical"]');
    var qrUrl = (c && c.getAttribute('href')) || shareUrl();
    var img = qrDlg.querySelector('.qr-img');
    img.src = src;
    img.alt = 'QR: ' + qrUrl;
    qrDlg.querySelector('.qr-url').textContent = qrUrl;
    qrDlg.querySelector('.qr-note').textContent = qrNoteTpl.textContent;
    var save = qrDlg.querySelector('.qr-save');
    save.href = src;
    save.setAttribute('download', 'qr-' + PAGE_ID_SB + '-' + lang + '.svg');
    save.textContent = qrSaveTpl.textContent;
    qrDlg.querySelector('.qr-close').textContent = qrCloseTpl.textContent;
    if (qrDlg.showModal) qrDlg.showModal(); else qrDlg.setAttribute('open', '');
  }

  // トースト本体は入れ物ごとに1つ。結果表示はボタンの行の外（下）に置く。
  // 行の中に空の要素を混ぜると flex の gap ぶんだけ最後のボタンの右に隙間が残るため。
  function makeToast(box) {
    var el = document.createElement('span');
    el.className = 'share-copy-msg';
    el.setAttribute('role', 'status');
    box.parentNode.insertBefore(el, box.nextSibling);
    return el;
  }
  function showMsg(toast, text) {
    toast.textContent = text;
    toast.classList.add('is-visible');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { toast.classList.remove('is-visible'); }, 3000);
  }

  // クリップボードへのコピー。成否を cb(true/false) で返す。
  function copyLink(text, cb) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        function () { cb(true); },
        function () { cb(fallbackCopy(text)); });
    } else {
      cb(fallbackCopy(text));
    }
  }

  function fallbackCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:absolute;left:-9999px;top:0;';
      document.body.appendChild(ta);
      ta.select();
      var okFlag = document.execCommand('copy');
      document.body.removeChild(ta);
      return okFlag;
    } catch (e) { return false; }
  }

  /* --- Mastodon ---
     分散型なので共有先のサーバーが1つに決まらない。利用者のサーバーのドメインを
     一度だけ聞いて localStorage（komaki_mastodon）に覚える。第三者のリダイレクト
     サービスを挟む方法もあるが、このサイトの外部通信先を増やしたくないので採らない。 */
  var MASTODON_KEY = 'komaki_mastodon';

  function mastodonHost() {
    try { return normalizeHost(localStorage.getItem(MASTODON_KEY)); } catch (e) { return ''; }
  }

  function normalizeHost(v) {
    var h = String(v == null ? '' : v).trim().toLowerCase();
    h = h.replace(/^https?:\/\//, '').replace(/\/.*$/, '');
    if (h.indexOf('@') !== -1) h = h.split('@').pop();   // @user@example.social 形式
    return /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(h) ? h : '';
  }

  var hasNative = !!navigator.share;

  // Mastodon・Instagram・TikTok・コピー・端末共有は、両方の入れ物にそれぞれ
  // 独立したボタンとトーストを持たせる（ボタン自体は複製できないため）。
  boxes.forEach(function (box) {
    var toast = makeToast(box);

    // <a> ではなく <button>：サーバーが未登録のうちは行き先が決まらず、
    // href の無い <a> はキーボードで到達できなくなるため。
    var mastodonBtn = makeBtn('button', 'mastodon', 'm', 'share_mastodon', 'Mastodonで共有');
    mastodonBtn.addEventListener('click', function () {
      // 覚えたサーバーは入力欄の既定値に入れて毎回確かめる（打ち間違えたサーバーを直せるように）
      var raw = window.prompt(hostPromptTpl.textContent, mastodonHost());
      if (raw === null) return;                   // 取り消し
      var host = normalizeHost(raw);
      if (!host) { showMsg(toast, msgHostNgTpl.textContent); return; }
      try { localStorage.setItem(MASTODON_KEY, host); } catch (e) {}
      window.open('https://' + host + '/share?text=' + enc(withTags(shareTitle()) + ' ' + shareUrl()),
                  '_blank', 'noopener');
    });
    box.appendChild(mastodonBtn);

    /* --- Instagram・TikTok ---
       この2つは「リンクを渡して投稿画面を開く」共有URLを公開していないので、
       ボタンとしては作れない。押したらリンクをコピーして、アプリに貼り付けて
       もらう案内を出す（ストーリーズやプロフィール欄に貼る使い方に合わせている）。
       ラベルに「（リンクをコピー）」と書いてあるのは、押しても投稿画面が
       開かないことを押す前に分かるようにするため。 */
    [{cls: 'instagram', icon: 'IG', key: 'share_instagram', ja: 'Instagram（リンクをコピー）', app: 'Instagram'},
     {cls: 'tiktok',    icon: '♪',  key: 'share_tiktok',    ja: 'TikTok（リンクをコピー）',    app: 'TikTok'}
    ].forEach(function (s) {
      var b = makeBtn('button', s.cls, s.icon, s.key, s.ja);
      b.addEventListener('click', function () {
        copyLink(shareUrl(), function (okFlag) {
          if (!okFlag) { showMsg(toast, msgNgTpl.textContent); return; }
          showMsg(toast, pasteTpl.textContent.replace('{app}', s.app));
        });
      });
      box.appendChild(b);
    });

    var copyBtn = makeBtn('button', 'copy', '🔗', 'share_copy', 'リンクをコピー');
    copyBtn.addEventListener('click', function () {
      copyLink(shareUrl(), function (okFlag) { showMsg(toast, okFlag ? msgOkTpl.textContent : msgNgTpl.textContent); });
    });
    box.appendChild(copyBtn);

    /* --- このページの QR コード（2026-10-11 追加）---
       チラシ・掲示・発表スライドに貼って、紙から表示中の言語のこのページへ来てもらうため。
       QR は自前で作らず、.github/scripts/build_qr.py（segno）が書き出した qr/<ページ>.<言語>.svg を
       表示するだけ（自動で読む外部スクリプトを増やさない・壊れた QR を出さないため）。
       QR を作ってあるページ（QR_PAGES）でだけボタンを出す。 */
    /* --- アプリにする（2026-10-17 追加）--- 動きは INSTALL APP ブロック。アプリとして開いているときは隠れる。 */
    if (window.KomakiApp) {
      box.appendChild(window.KomakiApp.track(makeBtn('button', 'app', '📲', 'share_app', 'アプリにする（ホーム画面に追加）')));
    }

    if (QR_PAGES.indexOf(PAGE_ID_SB) !== -1) {
      var qrBtn = makeBtn('button', 'qr', '▣', 'share_qr', 'QRコードを表示');
      qrBtn.addEventListener('click', openQr);
      box.appendChild(qrBtn);
    }

    /* --- 端末標準の共有（スマートフォン）---
       WhatsApp・Zalo・Messenger など、ここに並べきれない共有先の受け皿。
       Instagram・TikTok も、スマートフォンならこの共有シートから直接開ける
       （上の2ボタンはコピーまでしかできないPC向けの経路）。 */
    if (hasNative) {
      var nativeBtn = makeBtn('button', 'native', '↗', 'share_native', 'ほかのアプリで共有');
      nativeBtn.addEventListener('click', function () {
        navigator.share({title: shareTitle(), text: withTags(shareTitle()), url: shareUrl()}).catch(function () {});
      });
      box.appendChild(nativeBtn);
    }
  });

  /* ===== 共有するとこう見える（2026-10-13 ユーザー指示：OGP 画像をページ内にも出す） =====
     LINE・X などに送ったときに相手に届くカードの見本。画像は og:image と同じファイル
     （差し替えたら ?v= を og:image と一緒に上げる）。題名は共有される題名そのもの
     （shareTitle）で、言語切替・辞書の適用のたびに refresh() が直す。画像は飾りなので
     alt は空（題名の文字がすぐ下にある）。固定バーには出さない。 */
  (function () {
    var fig = document.createElement('figure');
    fig.className = 'share-preview';
    var card = document.createElement('div');
    card.className = 'share-preview-card';
    var img = document.createElement('img');
    // 専用のカード画像を持つページ（pubcom・quiz、2026-12-15）もあるので、そのページの og:image を読む
    var ogImg = document.querySelector('meta[property="og:image"]');
    img.src = (ogImg && ogImg.getAttribute('content') || '').replace(/^https?:\/\/[^\/]+\//, '') || 'img/og-image.png?v=20261230';
    img.width = 1200; img.height = 630;
    img.alt = '';
    img.loading = 'lazy';
    img.decoding = 'async';
    var meta = document.createElement('div');
    meta.className = 'share-preview-meta';
    var host = document.createElement('span');
    host.className = 'share-preview-host';
    host.textContent = location.host || 'komaki-east-school-reorg.github.io';
    previewTitle = document.createElement('span');
    previewTitle.className = 'share-preview-title';
    previewTitle.textContent = shareTitle();
    meta.appendChild(host);
    meta.appendChild(previewTitle);
    card.appendChild(img);
    card.appendChild(meta);
    var cap = document.createElement('figcaption');
    cap.setAttribute('data-i18n', 'share_preview_note');
    cap.textContent = 'LINE や X などで送ると、相手にはこのようなカードが表示されます。';
    fig.appendChild(card);
    fig.appendChild(cap);
    var after = document.getElementById('share-star') || mainBox;
    after.parentNode.insertBefore(fig, after.nextSibling);
    document.addEventListener('komaki:i18n-applied', refresh);
  })();

  /* ===== はてなスター ===== */
  /* 星は「共有」ではなくページへの反応なので、URL は言語を付けない canonical に
     固定する。?lang= 付きにすると同じページの星が10か所に散ってしまう。 */
  var starBox = document.getElementById('share-star');
  if (!starBox) return;

  /* 並びは「ラベル → ページ題名のリンク → 星」。題名リンクを実体にするのは
     はてなスターの標準の貼り方で、押しても同じページに戻るだけの空リンクを
     作らずに済むため（スターの登録先 URL と題名は、この a から読まれる）。 */
  var entry = document.createElement('div');
  entry.className = 'hatena-star-entry';

  var starLabel = document.createElement('span');
  starLabel.className = 'share-star-label';
  starLabel.setAttribute('data-i18n', 'share_star_label');
  starLabel.textContent = 'このページに星をつける';

  var permalink = document.createElement('a');
  permalink.className = 'hatena-star-permalink';
  permalink.href = CANON;
  permalink.textContent = shareTitle();
  starPermalinks.push(permalink);

  var holder = document.createElement('span');
  holder.className = 'hatena-star-holder';

  entry.appendChild(starLabel);
  entry.appendChild(permalink);
  entry.appendChild(holder);
  starBox.appendChild(entry);

  /* 固定バーの星（2026-09-15 追加）。共有欄と同じ形の entry（題名リンク＋holder）を作る
     — はてな側は div.hatena-star-entry をすべて拾うので、設定は1つで両方に効く。
     題名リンクは星の登録先 URL と題名を読ませるためだけのもので、帯の中では見せない
     （visually-hidden。innerText は読める）。スクリプトを読むまでは holder が空で
     帯に何も出ないので、代わりに ☆ のボタンを置き、触れられたら読み込む。
     星が描かれたらボタンは引っ込める。 */
  var stickyStar = document.createElement('div');
  stickyStar.className = 'hatena-star-entry share-sticky-star';
  var stickyPermalink = document.createElement('a');
  stickyPermalink.className = 'hatena-star-permalink visually-hidden';
  stickyPermalink.href = CANON;
  stickyPermalink.tabIndex = -1;
  stickyPermalink.textContent = shareTitle();
  starPermalinks.push(stickyPermalink);
  var stickyHolder = document.createElement('span');
  stickyHolder.className = 'hatena-star-holder';
  var stickyStarBtn = makeBtn('button', 'star', '☆', 'share_star_label', 'このページに星をつける');
  stickyStar.appendChild(stickyPermalink);
  stickyStar.appendChild(stickyStarBtn);
  stickyStar.appendChild(stickyHolder);
  stickyBar.appendChild(stickyStar);

  var note = document.createElement('p');
  note.className = 'share-star-note';
  note.setAttribute('data-i18n', 'share_star_note');
  note.textContent = '★は「はてなスター」。はてなのアカウントで「読んだよ」の印を残せます。';
  /* ★の説明は、共有欄の末尾の注記（.share-note）と並べて1つの注記にする（2026-10-15 ユーザー指示）。
     .share-notes は折り返しのある flex で、2文が1行に収まる幅なら1行、収まらなければ1文ずつの2行になる。
     はてなスターが出なかったときは★の説明だけ隠す（hideStar）。 */
  var shareNote = starBox.closest('section') && starBox.closest('section').querySelector('.share-note');
  if (shareNote) {
    var notes = document.createElement('div');
    notes.className = 'share-notes';
    shareNote.parentNode.insertBefore(notes, shareNote);
    notes.appendChild(note);
    notes.appendChild(shareNote);
  } else {
    starBox.appendChild(note);
  }
  function hideStar() { starBox.hidden = true; note.hidden = true; }

  /* セレクタは entryNode（div.hatena-star-entry）の中を querySelector する。
     ★ 現行の HatenaStar.js は登録先 URL も表示題名も uri のノードから読む
     （題名は title ではなく uri のノードの innerText。はてな側の実装がそうなっている）。
     題名リンクを実体にしているので、どちらの読み方でも正しい値になる。 */
  var STAR_CONFIG = {
    entryNodes: {
      'div.hatena-star-entry': {
        uri: 'a.hatena-star-permalink',
        title: 'a.hatena-star-permalink',
        container: 'span.hatena-star-holder'
      }
    }
  };

  /* スクリプトは共有欄が画面に入るまで読み込まない。このサイトは外部の
     スクリプトをほかに1つも読んでいないので、最下部まで来なかった閲覧者に
     はてなへの通信を発生させたくない。IntersectionObserver が無い環境では
     星の欄をクリックしたときに読み込む。 */
  var starLoaded = false;
  function loadHatenaStar() {
    if (starLoaded) return;
    starLoaded = true;
    starPermalinks.forEach(function (a) { a.textContent = shareTitle(); });   // i18n 適用後の題名で登録する

    var s = document.createElement('script');
    s.src = 'https://s.hatena.ne.jp/js/HatenaStar.js';
    s.async = true;
    s.onerror = function () { hideStar(); stickyStar.hidden = true; };
    s.onload = function () {
      /* ★ SiteConfig は「読み込んだあと」に入れること。
         HatenaStar.js は  void 0 === window.Hatena.Star && (window.Hatena.Star = {...})
         という書き方なので、先回りして window.Hatena.Star を作っておくと
         本体側の代入がまるごとスキップされ、初期化に必要な中身が入らない。 */
      if (!window.Hatena || !window.Hatena.Star) { hideStar(); stickyStar.hidden = true; return; }
      window.Hatena.Star.SiteConfig = STAR_CONFIG;

      /* ★ 本体の初期化は window の DOMContentLoaded に紐づいている。この欄は
         画面に入ってから読み込むので本物の DOMContentLoaded はとうに過ぎており、
         そのままでは初期化関数が一度も走らない。同じイベントを window に投げて
         走らせる。二重に走っても、はてな側が [data-hatena-star] の有無で弾く。
         （EntryLoader.loadEntries() という入口は現行ビルドには無い。） */
      try { window.dispatchEvent(new Event('DOMContentLoaded')); } catch (e) {}

      // 描画されなかったとき（読み込み失敗・仕様変更）は、星の出ないラベルだけが
      // 残るのを避けて欄ごと畳む。はてな側は setTimeout(0) で差し込むので4秒あれば足りる。
      setTimeout(function () {
        if (!holder.querySelector('[data-hatena-star]')) hideStar();
        if (!stickyHolder.querySelector('[data-hatena-star]')) stickyStar.hidden = true;
      }, 4000);
    };
    document.body.appendChild(s);
  }

  if (window.IntersectionObserver) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { io.disconnect(); loadHatenaStar(); }
      });
    }, {rootMargin: '200px'});
    io.observe(starBox);
  } else {
    starBox.addEventListener('click', loadHatenaStar, {once: true});
  }

  // 固定バーの ☆：触れたら読み込む。描かれたら ☆ のボタンを引っ込める
  // （はてな側が holder に差し込むのは setTimeout(0) のあとなので、子の追加を見張る）。
  ['pointerenter', 'focusin', 'touchstart'].forEach(function (ev) {
    stickyStar.addEventListener(ev, loadHatenaStar, {once: true, passive: true});
  });
  stickyStarBtn.addEventListener('click', loadHatenaStar);
  if (window.MutationObserver) {
    new MutationObserver(function (_, mo) {
      if (stickyHolder.querySelector('[data-hatena-star]')) {
        stickyStarBtn.hidden = true;
        mo.disconnect();
      }
    }).observe(stickyHolder, {childList: true, subtree: true});
  }
})();

/* ===== PAGE TOC（全ページの「このページの目次」）=====
   2026-09-14 に長いページだけで始め、2026-09-15 にユーザー指示で全11ページに広げた。
   ヒーローの直下（index.html は「いまの状況」と直近の予定の帯の下）に、節
   （main の h2.section-title）へのジャンプリンクを置く。review.html の手書きの目次
   （rev_nav*）はこれに置き換えて廃止した — 目次が2つ並ぶため。
   ・目次は見出しから自動で組むので、節を足しても消しても直す場所は無い。
   ・飛び先は、見出しが属する section の id → 見出しの id → 無ければ見出しの
     data-i18n(-html) のキーを id として付ける。既存のアンカー（#contact など、
     他ページからリンクされているもの）は変えない。
   ・文言は見出しの文字をそのまま使い、<small> の副題は落とす。見出しは i18n.js が
     辞書で書き換えるので、MutationObserver で追いかけて目次の文字も直す。
   ・スマートフォンでは閉じた状態（details）で出す。10項目を開いたまま置くと本文が
     画面の外へ押し出されるため。 */
(function () {
  // 目次を差し込む位置。index.html は「いまの状況」を最初に読んでもらいたいので、その帯の下。
  // 検証と提案の2ページは、ヒーローの下の切り替えタブ（.rev-tabs）のさらに下。
  var anchor = document.querySelector('main > .upcoming-bar') || document.querySelector('main > .now-bar') ||
               document.querySelector('main > .rev-tabs') ||
               document.querySelector('main > .page-hero') || document.querySelector('main > .hero');
  var heads = [].slice.call(document.querySelectorAll('main h2.section-title'));
  if (!anchor || heads.length < 2) return;

  function label(h) {
    var c = h.cloneNode(true);
    c.querySelectorAll('small, .orig-ja').forEach(function (s) { s.remove(); });
    return (c.textContent || '').replace(/\s+/g, ' ').trim();
  }
  function targetId(h) {
    var sec = h.closest('section');
    if (sec && sec.id && sec.querySelector('h2.section-title') === h) return sec.id;
    if (h.id) return h.id;
    var key = h.getAttribute('data-i18n-html') || h.getAttribute('data-i18n') || '';
    var id = key ? 'toc-' + key : '';
    if (!id || document.getElementById(id)) id = 'toc-' + (heads.indexOf(h) + 1);
    h.id = id;
    return id;
  }

  // <nav> にするとヘッダ用の nav / nav a のスタイル（白文字・横並び）がかかるので、
  // div に role="navigation" を付ける。
  var nav = document.createElement('div');
  nav.setAttribute('role', 'navigation');
  nav.className = 'page-toc';
  var wrap = document.createElement('div');
  wrap.className = 'container';
  var det = document.createElement('details');
  var sum = document.createElement('summary');
  sum.className = 'page-toc-h';
  sum.setAttribute('data-i18n', 'page_toc_h');
  sum.textContent = 'このページの目次';
  var ol = document.createElement('ol');
  ol.className = 'page-toc-list';

  heads.forEach(function (h) {
    var li = document.createElement('li');
    var a = document.createElement('a');
    // 404.html と予定ページは <base href="/"> を持つので、'#id' だけだとトップへ飛ぶ。いまのページの URL を前に付ける。
    a.href = location.pathname + location.search + '#' + targetId(h);
    a.textContent = label(h);
    li.appendChild(a);
    ol.appendChild(li);
    if (window.MutationObserver) {
      new MutationObserver(function () { a.textContent = label(h); })
        .observe(h, {childList: true, subtree: true, characterData: true});
    }
  });

  det.appendChild(sum);
  det.appendChild(ol);
  try { det.open = !window.matchMedia('(max-width: 700px)').matches; } catch (e) { det.open = true; }
  nav.setAttribute('aria-label', sum.textContent);
  new MutationObserver(function () { nav.setAttribute('aria-label', sum.textContent); })
    .observe(sum, {childList: true, characterData: true, subtree: true});
  wrap.appendChild(det);

  /* 文字の大きさ（小・中・大、2026-10-13 ユーザー指示で目次の横に置いた）。
     <details> の外に置くのは、スマートフォンで目次が閉じていても押せるようにするため。
     状態は localStorage の komaki_fs（s / l、無し＝中）で、i18n.js が読み込み時に <html> へ
     fs-s / fs-l を付ける。ボタンは文字を持たず「A」の大きさの違いだけで示し、意味は
     aria-label（辞書）で伝える。ヘッダは css の --hr で固定してあるので大きくならない。 */
  var fs = document.createElement('div');
  fs.className = 'fs-ctrl';
  fs.setAttribute('role', 'group');
  var fsLabel = document.createElement('span');
  fsLabel.className = 'fs-label';
  fsLabel.id = 'fs-label';
  fsLabel.setAttribute('data-i18n', 'fs_label');
  fsLabel.textContent = '文字の大きさ';
  fs.setAttribute('aria-labelledby', 'fs-label');
  fs.appendChild(fsLabel);
  var FS_ARIA = {s: ['aria_fs_s', '文字を小さくする'], m: ['aria_fs_m', '文字を標準の大きさにする'], l: ['aria_fs_l', '文字を大きくする']};
  var fsBtns = [];
  function fsNow() {
    var c = document.documentElement.classList;
    return c.contains('fs-s') ? 's' : c.contains('fs-l') ? 'l' : 'm';
  }
  function fsSync() {
    var now = fsNow();
    fsBtns.forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-fs') === now ? 'true' : 'false'); });
  }
  ['s', 'm', 'l'].forEach(function (k) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'fs-btn fs-btn--' + k;
    b.setAttribute('data-fs', k);
    b.setAttribute('data-i18n-aria', FS_ARIA[k][0]);
    b.setAttribute('aria-label', FS_ARIA[k][1]);
    b.textContent = 'A';
    b.addEventListener('click', function () {
      var c = document.documentElement.classList;
      c.remove('fs-s', 'fs-l');
      if (k !== 'm') c.add('fs-' + k);
      try {
        if (k === 'm') localStorage.removeItem('komaki_fs');
        else localStorage.setItem('komaki_fs', k);
      } catch (e) {}
      fsSync();
    });
    fsBtns.push(b);
    fs.appendChild(b);
  });
  fsSync();
  wrap.appendChild(fs);

  nav.appendChild(wrap);
  anchor.parentNode.insertBefore(nav, anchor.nextSibling);
})();

/* ===== REVIEW LINKS（検証と提案の2ページを行き来する札、2026-10-31 ユーザー指示）=====
   review.html（要点）の核心25項目（検証10・提案15）と、analysis.html（深掘り）の根拠のカードを結ぶ対応表。
   ・左＝review.html の核心のカード（rev-cv1〜10＝検証、rev-cp1〜10＝提案）、右＝その根拠になる
     analysis.html のカードの id。右の先頭が review の「くわしく →」の飛び先（静的リンク）と一致すること。
   ・analysis.html では、根拠のカードの見出しの下に「要点で使っている項目：🔎 検証7 ・ 💡 提案2」の
     札を付け、review.html の該当カードへ戻す。対応表はこの1か所だけ（auto_gates.py check 21 が
     review.html・analysis.html との食い違いを止める）。
   ・review の「くわしく」から来て同じ項目の札を押したときは、履歴を戻る（読んでいた位置に戻るため）。
   ・札の文字は analysis.html の隠し要素 #rev-back-strings（data-i18n）から読む。辞書を当て直すたびに
     描き直す。札は読み上げ（SKIP の .rev-back）と原文併記（data-i18n を持たない）に混ざらない。 */
(function () {
  var LINKS = {"cv1": ["rev-i1"], "cv2": ["rev-i4"], "cv3": ["rev-i3"], "cv4": ["rev-i6"], "cv5": ["rev-i5"],
    "cv6": ["rev-k1", "rev-k2", "rev-k3"], "cv7": ["rev-k4", "rev-k6", "rev-n4"], "cv8": ["rev-k5", "rev-k7"],
    "cv9": ["rev-e1", "rev-e2", "rev-e3", "rev-e4"], "cv10": ["rev-r1", "rev-i2", "rev-r3"],
    "cp1": ["rev-m-p1"], "cp2": ["rev-m-p2"], "cp3": ["rev-m-p3", "rev-m-p4", "rev-m-p5", "rev-m-p6"],
    "cp4": ["rev-m-p7", "rev-m-p8"], "cp5": ["rev-m-p9"], "cp6": ["rev-p1", "rev-p6", "rev-q7"],
    "cp7": ["rev-q1", "rev-p2", "rev-q9"], "cp8": ["rev-p3", "rev-q2"], "cp9": ["rev-p5", "rev-p7", "rev-h6", "rev-h7", "rev-h8"],
    "cp10": ["rev-q4", "rev-q5", "rev-q6"],
    "cp11": ["rev-l-p1", "rev-l-p2"], "cp12": ["rev-l-p3"], "cp13": ["rev-l-p4", "rev-l-f5"],
    "cp14": ["rev-l-p6", "rev-l-p5", "rev-l-f6"], "cp15": ["rev-l-p7", "rev-l-p8", "rev-l-p9", "rev-l-p10", "rev-l-p11", "rev-l-p12", "rev-l-f7", "rev-l-f8", "rev-l-f9", "rev-l-f10", "rev-l-f11", "rev-l-f12", "rev-l-f13", "rev-l-f14"]};
  var KEY = 'komaki_rev_from';
  var page = location.pathname.split('/').pop().replace(/\.html$/, '');

  if (page === 'review') {
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[data-rev-from]');
      if (!a) return;
      try { sessionStorage.setItem(KEY, a.getAttribute('data-rev-from')); } catch (err) {}
    });
    return;
  }
  if (page !== 'analysis') return;
  var strings = document.getElementById('rev-back-strings');
  if (!strings) return;

  // 根拠の id → それを使っている核心の一覧
  var back = {};
  Object.keys(LINKS).forEach(function (core) {
    LINKS[core].forEach(function (id) { (back[id] = back[id] || []).push(core); });
  });
  function str(k) {
    var n = strings.querySelector('[data-rb="' + k + '"]');
    return n ? n.textContent : '';
  }
  function draw() {
    document.querySelectorAll('.rev-back').forEach(function (n) { n.remove(); });
    Object.keys(back).forEach(function (id) {
      var card = document.getElementById(id);
      if (!card) return;
      var head = card.querySelector('.rev-card-h, .rev-idea-h');
      var p = document.createElement('p');
      p.className = 'rev-back';
      var lead = document.createElement('span');
      lead.className = 'rev-back-lead';
      lead.textContent = str('lead');
      p.appendChild(lead);
      back[id].forEach(function (core) {
        var a = document.createElement('a');
        a.href = 'review.html#rev-' + core;
        a.setAttribute('data-core', core);
        a.textContent = str(core.charAt(1) === 'v' ? 'v' : 'p').replace('{n}', core.slice(2));
        p.appendChild(a);
      });
      if (head) head.insertAdjacentElement('afterend', p); else card.insertBefore(p, card.firstChild);
    });
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('.rev-back a[data-core]');
    if (!a) return;
    var from = null;
    try { from = sessionStorage.getItem(KEY); } catch (err) {}
    if (from === a.getAttribute('data-core') && /\/review\.html/.test(document.referrer || '') && history.length > 1) {
      e.preventDefault();
      try { sessionStorage.removeItem(KEY); } catch (err) {}
      history.back();
    }
  });
  draw();
  document.addEventListener('komaki:i18n-applied', draw);
})();

/* ===== SECTION LINKS（節・質問への直リンク、全ページ）=====
   2026-10-11 ユーザー採用（「桃花台」の名前で外から引用・共有されやすくするための案の1つ）。
   SNS やブログに貼られるのは「この質問の答え」「この節」への直リンクなので、
   ・main の h2.section-title の右に「#」を置き、押すとその節への URL をコピーする。
     飛び先の id は PAGE TOC が決めたもの（section の id → 見出しの id → toc-<キー>）を使う。
     PAGE TOC より後に置くこと。
   ・Q&A（.faq-item）には、質問のキーから id（faq_q3 → faq-q3、bus_faq_q2 → bus-faq-q2）を付け、
     開いた答えの下に「この質問へのリンクをコピー」を置く。その id で開かれたら答えを開いて着地する。
   ・URL は canonical（i18n.js が表示言語の ?lang= 付きに書き換え済み）＋ #id。
   ・見出しは i18n.js が辞書で中身ごと書き換えるので、komaki:i18n-applied のたびに付け直す。
     ボタン自体は文字を持たない（記号は CSS の ::before）— 目次・読み上げ・原文併記は
     見出しの textContent を拾うので、文字を入れると混ざる。文言は aria-label と title だけ。
   ・文言は下の隠し要素（data-i18n）から読む。キーは build_page_dicts.py の RUNTIME_KEYS。 */
(function () {
  var main = document.querySelector('main');
  if (!main) return;
  var tpl = document.createElement('div');
  tpl.hidden = true;
  tpl.innerHTML = '<span data-k="sec" data-i18n="sec_link_copy">この節へのリンクをコピー</span>' +
                  '<span data-k="faq" data-i18n="faq_link_copy">この質問へのリンクをコピー</span>' +
                  '<span data-k="done" data-i18n="sec_link_copied">リンクをコピーしました</span>';
  document.body.appendChild(tpl);
  function t(k) { var e = tpl.querySelector('[data-k="' + k + '"]'); return e ? e.textContent.trim() : ''; }

  function urlFor(id) {
    var c = document.querySelector('link[rel="canonical"]');
    var base = (c && c.getAttribute('href')) || location.href.split('#')[0];
    return base.split('#')[0] + '#' + id;
  }
  function copy(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    return new Promise(function (ok, ng) {
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;left:-9999px;';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy') ? ok() : ng(); } catch (e) { ng(e); }
      document.body.removeChild(ta);
    });
  }
  // Q&A は1問ずつのページ（qa/…）の URL を渡す。SNS のカードにその質問が出るため（2026-11-22、日次アイデア 11/21）
  function shareUrlFor(id, kind) {
    if (kind !== 'faq' || !/^(faq|bus-faq)-q\d+$/.test(id)) return urlFor(id);
    var c = document.querySelector('link[rel="canonical"]');
    try {
      var u = new URL((c && c.getAttribute('href')) || location.href);
      return u.origin + '/qa/' + id + '.html' + u.search;
    } catch (e) { return urlFor(id); }
  }
  function onCopy(btn, id, kind) {
    copy(shareUrlFor(id, kind)).then(function () {
      try { history.replaceState(null, '', location.pathname + location.search + '#' + id); } catch (e) {}
      btn.classList.add('is-copied');
      btn.setAttribute('aria-label', t('done'));
      btn.title = t('done');
      setTimeout(function () {
        btn.classList.remove('is-copied');
        btn.setAttribute('aria-label', t(kind)); btn.title = t(kind);
      }, 1800);
    }).catch(function () {});
  }
  function makeBtn(id, kind, cls) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = cls;
    b.setAttribute('aria-label', t(kind));
    b.title = t(kind);
    b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); onCopy(b, id, kind); });
    return b;
  }

  function headId(h) {
    var sec = h.closest('section');
    if (sec && sec.id && sec.querySelector('h2.section-title') === h) return sec.id;
    return h.id || '';
  }
  function decorateHeads() {
    main.querySelectorAll('h2.section-title').forEach(function (h) {
      if (h.closest('.share')) return;
      var id = headId(h);
      if (!id || h.querySelector('.sec-link')) return;
      var b = makeBtn(id, 'sec', 'sec-link');
      var small = h.querySelector(':scope > small');
      h.insertBefore(b, small || null);
    });
  }

  var faqItems = [].slice.call(document.querySelectorAll('.faq-item'));
  faqItems.forEach(function (it) {
    var k = it.querySelector('.faq-q [data-i18n-html], .faq-q [data-i18n]');
    var key = k && (k.getAttribute('data-i18n-html') || k.getAttribute('data-i18n'));
    if (!key || it.id) return;
    var id = key.replace(/_/g, '-');
    if (!document.getElementById(id)) it.id = id;
  });
  function decorateFaq() {
    faqItems.forEach(function (it) {
      if (!it.id || it.querySelector(':scope > .faq-link')) return;
      it.appendChild(makeBtn(it.id, 'faq', 'faq-link'));
    });
  }
  function relabel() {
    document.querySelectorAll('.sec-link').forEach(function (b) { if (!b.classList.contains('is-copied')) { b.setAttribute('aria-label', t('sec')); b.title = t('sec'); } });
    document.querySelectorAll('.faq-link').forEach(function (b) { if (!b.classList.contains('is-copied')) { b.setAttribute('aria-label', t('faq')); b.title = t('faq'); } });
  }

  // #faq-q3 のように質問を指して開かれたら、その答えを開いて着地する
  var landed = false;
  function land() {
    if (landed) return;
    var id; try { id = decodeURIComponent((location.hash || '').slice(1)); } catch (e) { landed = true; return; }
    var it = id && document.getElementById(id);
    if (!it || !it.classList.contains('faq-item')) { landed = true; return; }
    var q = it.querySelector('.faq-q');
    if (q && !q.classList.contains('open')) q.click();
    landed = true;
    setTimeout(function () { it.scrollIntoView({block: 'start'}); }, 60);
  }

  decorateHeads(); decorateFaq();
  document.addEventListener('komaki:i18n-applied', function () {
    decorateHeads(); decorateFaq(); relabel(); land();
  });
  window.addEventListener('hashchange', function () { landed = false; land(); });
})();

/* ===== CROSS LINKS（あわせて読みたい、全ページ）=====
   2026-11-10 ユーザー指示「サイトの回遊性を高めるため、サイト内で必要と考えられる箇所すべて計算してたくさんリンクを作成」。
   どこからどこへ張るかは .github/scripts/build_crosslinks.py が検索の索引の本文の近さから計算し、
   data/crosslinks/<ページ>.json に書いてある（手編集不可。手でリンクを書き足さない）。ここはそのページの1枚だけを読んで描く。
   ・h2 の節 → その内容の終わり（次の h2 の手前）、Q&A の1問 → 開いた答えの下に aside.xlinks を置く。カード・予定は自分の枠を持たない。
   ・リンクの文字は「ページ名 › 見出し」で、表示言語（こどもむけを含む）の見出しを使う。言語が変わるたびに描き直す。
   ・読み上げ（READ ALOUD の SKIP）・原文併記（ORIG_SKIP）・検索の索引（SKIP_CLASSES）からは外してある。印刷では隠す。
   ・SECTION LINKS（Q&A の id）と PAGE TOC（toc-… の id）より後に置くこと。 */
(function () {
  var main = document.querySelector('main');
  if (!main) return;
  var page = document.documentElement.getAttribute('data-page') ||
    (location.pathname.match(/([^/]+)\.html$/) || ['', 'index'])[1] || 'index';
  if (page === 'event' || page === 'qa' || page === 'pcs' || page === '404') return;   // 生成ページには回遊リンクの JSON が無い
  var tpl = document.createElement('div');
  tpl.hidden = true;
  tpl.innerHTML = '<span data-i18n="xlinks_label">あわせて読みたい</span>';
  document.body.appendChild(tpl);
  var data = null;

  function lang() {
    var l = window.KomakiLang();
    if (l === 'ja') { try { if (localStorage.getItem('komaki_kids') === '1') return 'ja-kids'; } catch (e) {} }
    return l;
  }
  function pick(m) { var l = lang(); return (m && (m[l] || m.en || m.ja)) || ''; }

  // その見出しの内容の終わり＝同じ区画の、次の h2 の手前。1つの区画に h2 がいくつもあるページ（全国の動き・議会など）で、
  // 全部の枠が区画の終わりに積み重ならないように（2027-01-02 ユーザー指示）
  function endOf(head, box) {
    var top = head;
    while (top.parentNode && top.parentNode !== box) top = top.parentNode;
    if (top.parentNode !== box) return {box: box};
    for (var n = top.nextElementSibling; n; n = n.nextElementSibling) {
      if (n.tagName === 'H2' || n.querySelector('h2')) return {before: n};
    }
    return {box: box};
  }

  function placeFor(id) {
    var el = document.getElementById(id);
    if (!el || !main.contains(el)) return null;
    if (el.classList.contains('faq-item')) return {box: el, faq: true};
    if (el.tagName === 'SECTION') {
      var c = el.querySelector(':scope > .container') || el, h2 = c.querySelector('h2');
      return h2 ? endOf(h2, c) : {box: c};
    }
    if (/^H[1-6]$/.test(el.tagName)) {
      var sec = el.closest('section');
      return sec ? endOf(el, sec.querySelector(':scope > .container') || sec) : null;
    }
    if (el.hasAttribute('data-i18n') || el.hasAttribute('data-i18n-html')) return {after: el};
    return {box: el};
  }

  function render() {
    if (!data) return;
    main.querySelectorAll('.xlinks').forEach(function (x) { x.remove(); });
    var label = tpl.textContent.trim();
    Object.keys(data.links).forEach(function (id) {
      var at = placeFor(id);
      if (!at) return;
      var aside = document.createElement('aside');
      aside.className = 'xlinks' + (at.faq ? ' xlinks--faq' : '');
      var h = document.createElement('span');
      h.className = 'xlinks-h';
      h.textContent = label;
      aside.appendChild(h);
      var ul = document.createElement('ul');
      data.links[id].forEach(function (t) {
        var key = t[0] + '#' + t[1];
        var title = pick(data.t[key]);
        if (!title) return;
        var li = document.createElement('li');
        var a = document.createElement('a');
        a.className = 'xlink';
        a.href = t[0] + '.html#' + t[1];
        var pg = document.createElement('span');
        pg.className = 'xlink-page';
        pg.textContent = pick(data.p[t[0]]);
        a.appendChild(pg);
        a.appendChild(document.createTextNode(title));
        li.appendChild(a);
        ul.appendChild(li);
      });
      if (!ul.children.length) return;
      aside.appendChild(ul);
      if (at.before) at.before.parentNode.insertBefore(aside, at.before);
      else if (at.after) at.after.parentNode.insertBefore(aside, at.after.nextSibling);
      else at.box.appendChild(aside);
    });
  }

  fetch('./data/crosslinks/' + page + '.json')
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (d) { data = d; render(); })
    .catch(function () {});
  document.addEventListener('komaki:i18n-applied', render);
})();

/* ===== EVENT PAGE（予定ごとの固有ページ、events/*.html）=====
   2026-10-11 ユーザー指示。ページは .github/scripts/build_event_pages.py が schedule.html から作る。
   静的な <title>・og・大見出し（h1.event-h1）は日本語なので、表示言語に合わせて書き換える
   （title は「予定名（日時） – サイト名」、大見出しは予定名）。
   予定名は本文（sched_desc<N>）の <strong>、無ければ本文の頭。サイト名はフッタの footer_title。 */
(function () {
  if (document.documentElement.getAttribute('data-page') !== 'event') return;
  function txt(el) { return el ? (el.textContent || '').replace(/\s+/g, ' ').trim() : ''; }
  function apply() {
    var desc = document.querySelector('.event-single .event-desc');
    var dateEl = document.querySelector('.event-single .event-date');
    var strong = desc && desc.querySelector('strong');
    var name = txt(strong) || txt(desc).slice(0, 40);
    var dc = dateEl && dateEl.cloneNode(true);
    if (dc) dc.querySelectorAll('.event-status').forEach(function (b) { b.remove(); });
    var date = txt(dc);
    var site = txt(document.querySelector('.footer-title[data-i18n="footer_title"]'));
    if (!name) return;
    // 大見出しは辞書キーを持たない（予定名は本文の <strong> の中にしか無い）ので、ここで訳に合わせる
    var h1 = document.querySelector('h1.event-h1');
    if (h1) h1.textContent = name;
    var t = name + (date ? '（' + date + '）' : '') + (site ? ' – ' + site : '');
    if (!/^(ja|zh)$/.test(window.KomakiLang())) t = name + (date ? ' (' + date + ')' : '') + (site ? ' – ' + site : '');
    document.title = t;
    ['meta[property="og:title"]', 'meta[name="twitter:title"]'].forEach(function (sel) {
      var m = document.querySelector(sel);
      if (m) m.setAttribute('content', t);
    });
  }
  document.addEventListener('komaki:i18n-applied', apply);
  /* 終わった地域の催し（2026-12-14 ユーザー指示：ページは消さずに残す）。スケジュールの一覧では隠れている
     （PAST COMMUNITY EVENTS）ので、記録だと断り、戻り先を community.html#past-events に変える。 */
  var over = document.querySelector('.event-page-over');
  var d = new Date();
  var today = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  if (over && over.getAttribute('data-over') < today) {
    document.querySelectorAll('.event-page-over, .event-back-past').forEach(function (el) { el.hidden = false; });
    document.querySelectorAll('.event-page-note, .event-back').forEach(function (el) { el.hidden = true; });
  }
})();

/* ===== QA PAGE（Q&A の1問ずつのページ、qa/*.html）=====
   2026-11-14。ページは .github/scripts/build_qa_pages.py が辞書と faq.html / bus.html から作る。
   静的な <title>・description・og は日本語なので、表示言語の質問と答えに書き換える
   （title は「質問 – サイト名」、description は答えの頭）。質問の頭の札（.faq-tag）は題名に入れない。 */
(function () {
  if (document.documentElement.getAttribute('data-page') !== 'qa') return;
  function txt(el) { return el ? (el.textContent || '').replace(/\s+/g, ' ').trim() : ''; }
  function apply() {
    var h1 = document.querySelector('h1.qa-h1');
    var qc = h1 && h1.cloneNode(true);
    if (qc) qc.querySelectorAll('.faq-tag').forEach(function (b) { b.remove(); });
    var q = txt(qc);
    if (!q) return;
    var a = txt(document.querySelector('.qa-single-a'));
    var site = txt(document.querySelector('.footer-title[data-i18n="footer_title"]'));
    var t = q + (site ? ' – ' + site : '');
    document.title = t;
    ['meta[property="og:title"]', 'meta[name="twitter:title"]'].forEach(function (sel) {
      var m = document.querySelector(sel);
      if (m) m.setAttribute('content', t);
    });
    if (a) {
      var d = a.length > 150 ? a.slice(0, 150) : a;
      ['meta[name="description"]', 'meta[property="og:description"]', 'meta[name="twitter:description"]'].forEach(function (sel) {
        var m = document.querySelector(sel);
        if (m) m.setAttribute('content', d);
      });
    }
  }
  document.addEventListener('komaki:i18n-applied', apply);
})();

/* ===== PERIOD BAR（意見募集の期間の進み具合の帯。2026-12-29 ユーザー指示「グラフ化」）=====
   要約ページの冒頭（PUBCOM SUMMARY）と community.html#pubcom の募集中の案件（PUBCOM）で使う。今日の日付で変わるので、
   HTML には書かず、ここで組み立てる。帯は読み上げず（aria-hidden）、同じことを上の1行に文で書く。
   ・募集中：何日間のうちの何日目か　・これから：始まるまでの日数
   ・終わって結果待ち（要約ページだけ。past を渡したとき）：終わってからの日数と、これまでの案件でかかった日数 */
window.KomakiPeriodBar = function (start, end, past) {
  var lang = window.KomakiLang(), loc = {ja: 'ja-JP', en: 'en-US', pt: 'pt-BR', es: 'es-419', tl: 'fil', zh: 'zh-CN', th: 'th-TH-u-ca-gregory'}[lang] || [lang, 'en-US'];
  var T = {
    open: {ja:'{n}日間の募集の{d}日目', en:'Day {d} of {n}', pt:'Dia {d} de {n}', vi:'Ngày thứ {d} trong {n} ngày', tl:'Ika-{d} araw sa {n} araw', es:'Día {d} de {n}', zh:'共{n}天，第{d}天', id:'Hari ke-{d} dari {n} hari', ko:'{n}일 중 {d}일째', ne:'{n} दिनमध्ये {d}औँ दिन', tr:'{n} günün {d}. günü', my:'{n} ရက်အနက် {d} ရက်မြောက်', ur:'{n} دنوں میں سے دن {d}', th:'วันที่ {d} จาก {n} วัน'},
    soon: {ja:'募集が始まるまで、あと{d}日', en:'Opens in {d} days', pt:'Começa em {d} dias', vi:'Còn {d} ngày nữa sẽ bắt đầu', tl:'Magsisimula sa loob ng {d} araw', es:'Empieza en {d} días', zh:'距离开始还有{d}天', id:'Dimulai {d} hari lagi', ko:'모집 시작까지 {d}일', ne:'सुरु हुन {d} दिन बाँकी', tr:'Başlamasına {d} gün var', my:'စတင်ရန် {d} ရက် လိုသည်', ur:'شروع ہونے میں {d} دن باقی', th:'อีก {d} วันจะเริ่ม'},
    wait: {ja:'募集が終わってから{d}日。結果の公表を待っています。', en:'{d} days since it closed. Waiting for the results.', pt:'{d} dias desde o encerramento. Aguardando o resultado.', vi:'Đã {d} ngày kể từ khi kết thúc. Đang chờ công bố kết quả.', tl:'{d} araw na mula nang magsara. Hinihintay ang resulta.', es:'{d} días desde el cierre. A la espera de los resultados.', zh:'征集结束已{d}天，正在等待公布结果。', id:'Sudah {d} hari sejak ditutup. Menunggu hasil.', ko:'모집이 끝난 지 {d}일. 결과 공표를 기다리고 있습니다.', ne:'सकिएको {d} दिन भयो। नतिजाको प्रतीक्षा गर्दै।', tr:'Kapanalı {d} gün oldu. Sonuçlar bekleniyor.', my:'ပိတ်ပြီး {d} ရက် ရှိပြီ။ ရလဒ်ကို စောင့်ဆိုင်းနေသည်။', ur:'بند ہوئے {d} دن ہو گئے۔ نتائج کا انتظار ہے۔', th:'ปิดรับมาแล้ว {d} วัน กำลังรอประกาศผล'},
    past: {ja:'これまでの{n}件では、終わってから{a}〜{b}日（真ん中の値は{m}日）で公表されました。', en:'In the {n} earlier cases with a known date, results came out {a} to {b} days after closing (median {m} days).', pt:'Nas {n} consultas anteriores, o resultado saiu de {a} a {b} dias após o encerramento (mediana: {m} dias).', vi:'Ở {n} đợt trước, kết quả được công bố sau {a} đến {b} ngày kể từ khi kết thúc (trung vị {m} ngày).', tl:'Sa {n} naunang kaso, lumabas ang resulta {a} hanggang {b} araw matapos magsara (median: {m} araw).', es:'En las {n} consultas anteriores, los resultados salieron entre {a} y {b} días después del cierre (mediana: {m} días).', zh:'以往{n}项在结束后{a}至{b}天公布结果（中位数为{m}天）。', id:'Pada {n} kasus sebelumnya, hasil diumumkan {a} sampai {b} hari setelah ditutup (median {m} hari).', ko:'지금까지 {n}건은 끝난 뒤 {a}~{b}일(중앙값 {m}일) 만에 공표되었습니다.', ne:'अघिल्ला {n} वटामा सकिएको {a} देखि {b} दिनमा (मध्यिका {m} दिन) नतिजा सार्वजनिक भयो।', tr:'Önceki {n} konuda sonuçlar kapanıştan {a} ila {b} gün sonra açıklandı (ortanca {m} gün).', my:'ယခင် {n} ခုတွင် ပိတ်ပြီး {a} ရက်မှ {b} ရက်အတွင်း (အလယ်ကိန်း {m} ရက်) ရလဒ် ထုတ်ပြန်ခဲ့သည်။', ur:'پچھلی {n} مہمات میں نتائج بند ہونے کے {a} سے {b} دن بعد آئے (وسطانیہ {m} دن)۔', th:'ใน {n} เรื่องที่ผ่านมา ประกาศผลหลังปิดรับ {a} ถึง {b} วัน (ค่ามัธยฐาน {m} วัน)'}
  };
  function t(k, m) { return (T[k][lang] || T[k].en).replace(/\{(\w)\}/g, function (_, x) { return m[x]; }); }
  function at(iso) { var p = iso.split('-'); return Date.UTC(+p[0], +p[1] - 1, +p[2]) / 864e5; }
  function md(iso) { var p = iso.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]).toLocaleDateString(loc, {month: lang === 'ja' ? 'long' : 'short', day: 'numeric'}); }
  function bar(v, text, a, b, cls) {
    return '<div class="gf-pg' + (cls || '') + '"><span class="gf-pg-t">' + text + '</span>' +
      '<span class="gf-pg-b" aria-hidden="true"><i style="--v:' + Math.max(0, Math.min(100, v)).toFixed(1) + '"></i></span>' +
      '<span class="gf-pg-d" aria-hidden="true"><span>' + a + '</span><span>' + b + '</span></span></div>';
  }
  if (!/^\d{4}-\d\d-\d\d$/.test(start || '') || !/^\d{4}-\d\d-\d\d$/.test(end || '')) return '';
  var s = at(start), e = at(end), now = at(new Date().toLocaleDateString('sv-SE'));
  if (now < s) return bar(0, t('soon', {d: s - now}), md(start), md(end));
  if (now <= e) return bar((now - s + 1) / (e - s + 1) * 100, t('open', {n: e - s + 1, d: now - s + 1}), md(start), md(end));
  if (!past || !past.length) return '';
  var w = past.slice().sort(function (x, y) { return x - y; }), h = w.length >> 1, last = w[w.length - 1];
  return bar((now - e) / last * 100, t('wait', {d: now - e}) + (lang === 'ja' || lang === 'zh' ? '' : ' ') +
    t('past', {n: w.length, a: w[0], b: last, m: w.length % 2 ? w[h] : (w[h - 1] + w[h]) / 2}), md(end), new Intl.NumberFormat(loc, {style: 'unit', unit: 'day', unitDisplay: 'long'}).format(last), ' gf-pg--wait');
};

/* ===== PUBCOM CASE CARDS（パブコメジェネレータ冒頭の案件カード）=====
   2027-01-03 ユーザー指示。カードは build_tool_static.py が毎朝書く（日本語）。ここでは、締め切りが過ぎた案件の
   「意見文をつくる」を外して札を替え、日付を表示言語に、題名を見出しの訳（data-hl）にする。 */
(function () {
  var items = document.querySelectorAll('.pcc-item');
  if (!items.length) return;
  var lang = window.KomakiLang();
  var d = new Date();
  var now = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  function fmt(iso) {
    var loc = lang === 'es' ? 'es-419' : lang === 'th' ? 'th-TH-u-ca-gregory' : lang === 'pt' ? 'pt-BR' : lang === 'zh' ? 'zh-Hans' : [lang, 'en-US'];
    return new Date(iso + 'T00:00:00').toLocaleDateString(loc, {year: 'numeric', month: 'long', day: 'numeric'});
  }
  items.forEach(function (li) {
    var st = li.getAttribute('data-start'), en = li.getAttribute('data-end');
    var gen = li.querySelector('.pcc-gen');
    if (en < now && gen) {
      gen.remove();
      li.querySelectorAll('.pcs-state').forEach(function (b) { b.hidden = !b.classList.contains('pcs-state--closed'); });
    }
    if (lang !== 'ja') li.querySelector('.pcc-when').textContent = fmt(st) + (lang === 'zh' ? '〜' : ' – ') + fmt(en);
  });
  if (lang !== 'ja' && window.KomakiHeadline) window.KomakiHeadline.apply(document.querySelector('.pcc'));
})();

/* ===== PUBCOM SUMMARY（パブリックコメント案件の要約ページ、pubcom/<ID>.html）=====
   2026-12-06 ユーザー指示。ページは .github/scripts/build_pubcom_pages.py が data/pubcom_summary/<ID>.json から
   作り、静的な本文は日本語。日本語以外では同じ JSON の表示言語の文で [data-pcs] を描き直す
   （訳が無いときは en で出し、lang="en" を付けて .pcs-fallback を見せる）。こどもむけは日本語のまま。
   題名は data-hl（data/headline_i18n.json の訳）。期間は表示言語の日付にし、募集の前・中・後の札、
   募集中だけのジェネレータへのリンク、終わったあとの一文を今日の日付で切り替える。
   【事実】と 🔎 の札は辞書キー（pcs_fact_label / pcs_view_label）なので、ここでは文だけを差し替える。 */
(function () {
  if (document.documentElement.getAttribute('data-page') !== 'pcs') return;
  var id = document.documentElement.getAttribute('data-pcs-id') || '';
  if (!/^\d+$/.test(id)) return;
  var lang = window.KomakiLang();
  function today() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function fmtDate(iso) {
    var d = new Date(iso + 'T00:00:00');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || '') || isNaN(d)) return iso || '';
    var loc = lang === 'ja' ? 'ja-JP' : lang === 'es' ? 'es-419' : lang === 'th' ? 'th-TH-u-ca-gregory' : lang === 'pt' ? 'pt-BR' : lang === 'zh' ? 'zh-Hans' : [lang, 'en-US'];
    return d.toLocaleDateString(loc, {year: 'numeric', month: 'long', day: 'numeric'});
  }
  function get(obj, path) {
    return path.split('.').reduce(function (o, k) { return o == null ? o : o[k]; }, obj);
  }

  // 募集の前・中・後（日付で決まるので、言語によらず毎回）
  var per = document.querySelector('.pcs-period');
  if (per) {
    var st = per.getAttribute('data-start'), en = per.getAttribute('data-end'), now = today();
    var state = en < now ? 'closed' : st > now ? 'soon' : 'open';
    document.querySelectorAll('.pcs-state').forEach(function (b) { b.hidden = !b.classList.contains('pcs-state--' + state); });
    document.querySelectorAll('.pcs-gen').forEach(function (g) { if (state === 'closed') g.remove(); });
    document.querySelectorAll('.pcs-send-closed').forEach(function (p) { p.hidden = state !== 'closed'; });
    if (lang !== 'ja') {
      per.textContent = fmtDate(st) + (lang === 'zh' ? '〜' : ' – ') + fmtDate(en);
    }
    // 期間の進み具合の帯（2026-12-29）。結果待ちの間は、これまでの案件が何日で公表されたかも添える
    var meta = document.querySelector('.pcs-meta'), res = document.querySelector('section#result');
    var put = function (past) { var h = window.KomakiPeriodBar(st, en, past); if (h && meta) meta.insertAdjacentHTML('afterend', h); };
    if (state !== 'closed') put();
    else if (!res) {
      fetch('./data/pubcom_history.json').then(function (r) { return r.json(); }).then(function (d) {
        put((d.items || []).filter(function (x) { return x.result_date && x.end; }).map(function (x) { return Math.round((Date.parse(x.result_date) - Date.parse(x.end)) / 864e5); }));
      }).catch(function () {});
    }
  }

  function setMeta() {
    var h1 = document.querySelector('h1.pcs-h1');
    var t = h1 ? (h1.textContent || '').replace(/\s+/g, ' ').trim() : '';
    if (!t) return;
    // 「計画案の要約: 題名」。外国語の題名は正式な題の訳で長いので、サイト名は付けない
    var kicker = document.querySelector('.pcs-kicker');
    var full = (kicker ? kicker.textContent.trim() + ': ' : '') + t;
    document.title = full;
    ['meta[property="og:title"]', 'meta[name="twitter:title"]'].forEach(function (sel) {
      var m = document.querySelector(sel);
      if (m) m.setAttribute('content', full);
    });
    var lead = document.querySelector('[data-pcs="lead"]');
    if (lead) {
      var d = lead.textContent.replace(/\s+/g, ' ').trim().slice(0, 150);
      ['meta[name="description"]', 'meta[property="og:description"]', 'meta[name="twitter:description"]'].forEach(function (sel) {
        var m = document.querySelector(sel);
        if (m) m.setAttribute('content', d);
      });
    }
  }

  if (lang === 'ja') return;   // 日本語（こどもむけを含む）は静的な本文・静的な題名のまま
  var main = document.querySelector('main');
  Promise.all([
    fetch('./data/pubcom_summary/' + id + '.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }),
    window.KomakiHeadline.apply(main),
    // 東部のいま・ほかの市の実例（どの案件でも使い回す一覧。使っているページだけ）
    document.querySelector('[data-pcx]') ? fetch('./data/pubcom_examples.json').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }) : null,
    // 意見募集の結果の要約（#result。結果の文があるページだけ。2026-12-27）
    document.querySelector('#result[data-res]') ? fetch('./data/pubcom_result/' + id + '.json').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }) : null
  ]).then(function (res) {
    var rl = (res[3] && res[3].lang) || null;
    if (rl) document.querySelectorAll('[data-pcr]').forEach(function (el) {
      var key = el.getAttribute('data-pcr'), own = rl[lang] && get(rl[lang], key), v = own || (rl.en && get(rl.en, key));
      if (typeof v !== 'string' || !v) return;
      el.textContent = v;
      if (own) el.removeAttribute('lang'); else { el.setAttribute('lang', 'en'); el.setAttribute('dir', 'ltr'); }
    });
    var langs = (res[0] && res[0].lang) || {};
    var d = langs[lang] || langs.en;
    if (!d) return;
    var shown = langs[lang] ? lang : 'en';
    document.querySelectorAll('[data-pcs]').forEach(function (el) {
      var v = get(d, el.getAttribute('data-pcs')), late = false;
      if ((typeof v !== 'string' || !v) && langs.en) { v = get(langs.en, el.getAttribute('data-pcs')); late = true; }   // 場面のカードの訳がまだの言語は英語で
      if (typeof v !== 'string' || !v) return;
      el.textContent = v;
      if (late && shown === lang) el.setAttribute('dir', 'ltr');
      if (shown !== lang || late) el.setAttribute('lang', 'en'); else el.removeAttribute('lang');
    });
    var lib = res[2];
    if (lib) document.querySelectorAll('[data-pcx]').forEach(function (el) {
      var a = el.getAttribute('data-pcx').split('.');   // now.<id>.t ／ ex.<id>.h|t|diff
      var x = (lib[a[0]] || []).filter(function (y) { return y.id === a[1]; })[0];
      var own = x && x.lang[lang] && x.lang[lang][a[2]] ? x.lang[lang] : null, v = own || (x && x.lang.en);
      if (!v || !v[a[2]]) return;
      el.textContent = v[a[2]];
      if (own) el.removeAttribute('lang'); else { el.setAttribute('lang', 'en'); el.setAttribute('dir', 'ltr'); }
    });
    if (shown !== lang) {
      var fb = document.querySelector('.pcs-fallback');
      if (fb) fb.hidden = false;
      // 右から左（ur）のページに英語の文が入るので、文を含む段落ごと左から右にする（札とかっこの順が崩れないように）
      if (document.documentElement.getAttribute('dir') === 'rtl') {
        document.querySelectorAll('[data-pcs]').forEach(function (el) {
          var blk = el.closest('p, li, h3') || el;
          blk.setAttribute('dir', 'ltr');
          if (blk.tagName !== 'H3') blk.style.textAlign = 'left';
        });
      }
    }
    setMeta();
    document.dispatchEvent(new CustomEvent('komaki:pcs-rendered'));
  }).catch(function () {});
  document.addEventListener('komaki:i18n-applied', setMeta);
})();

/* ===== HEADER HEIGHT（全ページ）=====
   ヘッダは position: sticky で、幅によってナビが1段にも2段にもなる（1000px 前後で2段、約122px）。
   目次などのアンカーへ飛んだとき見出しがヘッダの下に隠れないよう、実際の高さを
   --header-h に入れて scroll-margin-top の計算に使う（css/style.css）。 */
(function () {
  var header = document.querySelector('body > header, header');
  if (!header) return;
  function sync() {
    document.documentElement.style.setProperty('--header-h', Math.ceil(header.getBoundingClientRect().height) + 'px');
  }
  sync();
  if (window.ResizeObserver) new ResizeObserver(sync).observe(header);
  else window.addEventListener('resize', sync);
})();

/* ===== DEADLINE BOX EXPIRY =====
   「提出期限」のように、その日を過ぎたら出しっぱなしにしたくない告知を自動で消す。
   .upcoming-item の data-expires と同じ考え方だが、あちらはトップの予定バー専用なので分けてある。
   期限当日は残す（data-expires の日付を含む）。 */
(function () {
  var boxes = document.querySelectorAll('.deadline-box[data-expires]');
  if (!boxes.length) return;
  var d = new Date();
  var today = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  boxes.forEach(function (box) {
    if (box.dataset.expires < today) box.remove();
  });
})();

/* ===== MAP MOVE（地図を手でつかんで動かす。2026-12-30 ユーザー指示「Google マップのように」） =====
   サイトの地図は全部この1組で動かす：対象エリアの地図（gestures だけ使う）・各ページの略図 .sm-pic・全国ページの .nm-svg・
   空中写真 .mh-img（box を使う）・お店の略図（js/shops.js から box を使う）。
   ・マウス：つかんで動かす。全体が見えているときは動かす先が無いので、つかんだ所を少し大きくしてから動かす
   ・タッチ：2本指で拡大と移動。1本指は、拡大しているあいだだけ地図を動かし、ふだんはページのスクロールに残す
   ・Ctrl（⌘）＋ホイール・ダブルクリック・ボタンで拡大。ボタンにいるときは矢印キーでも動く
   図の座標や色には触れない。開いたときの見た目も変えない */
window.KomakiMapMove = (function () {
  var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)');
  // v = {z(): 今の倍率, by(dx, dy): 中身を画面の px だけ動かす, at(x, y, f): 画面のその点を中心に f 倍}
  function gestures(host, v) {
    var d = null, t = null, moved = false, run = 0, sp = {x: 0, y: 0, t: 0};
    function speed(dx, dy, now) {
      var dt = Math.max(1, now - sp.t);
      sp = {x: sp.x * .4 + dx / dt * .6, y: sp.y * .4 + dy / dt * .6, t: now};
    }
    function rest() { cancelAnimationFrame(run); sp = {x: 0, y: 0, t: 0}; }
    // はなしたあと、少しすべって止まる
    function slide(now) {
      if (now - sp.t > 60 || (still && still.matches) || Math.hypot(sp.x, sp.y) < .15) return;
      var last = performance.now();
      (function step() {
        run = requestAnimationFrame(function (n) {
          var dt = Math.min(40, Math.max(0, n - last)), k = Math.pow(.994, dt);
          last = n;
          v.by(sp.x * dt, sp.y * dt);
          sp.x *= k; sp.y *= k;
          if (Math.hypot(sp.x, sp.y) > .03) step();
        });
      })();
    }
    host.addEventListener('dragstart', function (e) { e.preventDefault(); });   // 画像やリンクそのものを引っぱらせない
    host.addEventListener('pointerdown', function (e) {
      rest(); moved = false;
      d = e.pointerType !== 'touch' && e.button === 0 ? {id: e.pointerId, x: e.clientX, y: e.clientY, on: false} : null;
    });
    host.addEventListener('pointermove', function (e) {
      if (!d || e.pointerId !== d.id) return;
      if (!e.buttons) { d = null; return; }
      if (!d.on) {
        if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5) return;   // 押しただけのときは、印や場所の案内に残す
        d.on = moved = true;
        try { host.setPointerCapture(d.id); } catch (err) {}
        host.classList.add('is-dragging');
        if (v.z() < 1.01) v.at(d.x, d.y, 1.6);
      }
      var dx = e.clientX - d.x, dy = e.clientY - d.y;
      v.by(dx, dy); speed(dx, dy, e.timeStamp);
      d.x = e.clientX; d.y = e.clientY;
    });
    function end(e) {
      if (!d || e.pointerId !== d.id) return;
      if (d.on) { host.classList.remove('is-dragging'); if (e.type === 'pointerup') slide(e.timeStamp); }
      d = null;
    }
    host.addEventListener('pointerup', end);
    host.addEventListener('pointercancel', end);
    host.addEventListener('click', function (e) { if (moved) { moved = false; e.preventDefault(); e.stopPropagation(); } }, true);
    host.addEventListener('dblclick', function (e) { v.at(e.clientX, e.clientY, e.shiftKey ? .5 : 2); });
    host.addEventListener('wheel', function (e) {
      if (!(e.ctrlKey || e.metaKey)) return;   // ふつうのホイールはページのスクロールに残す
      e.preventDefault();
      v.at(e.clientX, e.clientY, Math.exp(Math.max(-1, Math.min(1, -e.deltaY * (e.deltaMode ? .05 : .002)))));
    }, {passive: false});
    function touch(e) {
      var a = e.touches[0], b = e.touches[1];
      if (b) t = {n: 2, x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2, s: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1};
      else t = a && v.z() > 1.001 ? {n: 1, x: a.clientX, y: a.clientY} : null;
    }
    host.addEventListener('touchstart', function (e) { rest(); touch(e); if (t && t.n === 2) e.preventDefault(); }, {passive: false});
    host.addEventListener('touchmove', function (e) {
      if (!t) return;
      if (e.cancelable) e.preventDefault();
      var q = t;
      if (e.touches.length !== (q.n === 2 ? 2 : 1)) return;
      touch(e);
      if (!t) t = {n: 1, x: e.touches[0].clientX, y: e.touches[0].clientY};
      if (q.n === 2) v.at(q.x, q.y, t.s / q.s);
      v.by(t.x - q.x, t.y - q.y);
      if (q.n === 1) speed(t.x - q.x, t.y - q.y, e.timeStamp); else rest();
    }, {passive: false});
    host.addEventListener('touchend', function (e) { var q = t; if (e.touches.length) touch(e); else { t = null; if (q && q.n === 1) slide(e.timeStamp); } });
    host.addEventListener('touchcancel', function () { t = null; });
  }
  // ボタンの組にいるときの矢印キー
  function arrows(el, v) {
    el.addEventListener('keydown', function (e) {
      var m = {ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60]}[e.key];
      if (m && v.z() > 1.001) { e.preventDefault(); v.by(m[0], m[1]); }
    });
  }
  function buttons() {
    var z = document.createElement('div');
    z.className = 'bus-map-zoom mv-z';
    [['in', '拡大', '＋'], ['out', '縮小', '−'], ['reset', '元の範囲に戻す', '⟲']].forEach(function (x) {
      var b = document.createElement('button');
      b.type = 'button'; b.setAttribute('data-zoom', x[0]); b.setAttribute('aria-label', x[1]); b.setAttribute('data-i18n-aria', 'bus_map_zoom_' + x[0]);
      b.textContent = x[2];
      z.appendChild(b);
    });
    ['pointerdown', 'pointerup', 'click', 'dblclick'].forEach(function (n) { z.addEventListener(n, function (e) { e.stopPropagation(); }); });   // 下の地図を押したことにしない
    return z;
  }
  // outer の中身（または o.inner）を箱に入れ、中身の幅を変えて拡大する。o: {max, inner, bare（ボタンなし）, corner, on（動いたとき）}
  function box(outer, o) {
    o = o || {};
    var host = document.createElement('div'), inner = o.inner || document.createElement('div'), z = 1, x = 0, y = 0, max = o.max || 5, bar = null;
    host.className = 'mv'; inner.classList.add('mv-in');
    if (!o.inner) while (outer.firstChild) inner.appendChild(outer.firstChild);
    outer.insertBefore(host, outer.firstChild);
    host.appendChild(inner);
    function put() {
      x = Math.max(0, Math.min(inner.offsetWidth - host.clientWidth, x)); y = Math.max(0, Math.min(inner.offsetHeight - host.clientHeight, y));
      host.scrollLeft = x; host.scrollTop = y;
      if (o.on) o.on();
    }
    function size(n) {
      n = Math.max(1, Math.min(max, n));
      if (n < 1.02) n = 1;
      if (z === 1 && n > 1) host.style.aspectRatio = host.offsetWidth + ' / ' + host.offsetHeight;
      z = n;
      host.classList.toggle('is-zoomed', z > 1);
      inner.style.width = z > 1 ? z * 100 + '%' : '';
      if (z > 1) inner.style.setProperty('--mk', (1 / Math.pow(z, .7)).toFixed(3)); else { host.style.aspectRatio = ''; inner.style.removeProperty('--mk'); }
      if (bar) ['in', 'out', 'reset'].forEach(function (k) { bar.querySelector('[data-zoom="' + k + '"]').disabled = k === 'in' ? z >= max : z === 1; });
    }
    var v = {
      z: function () { return z; },
      max: max,
      by: function (dx, dy) {
        if (Math.abs(host.scrollLeft - x) > 1.5) x = host.scrollLeft;
        if (Math.abs(host.scrollTop - y) > 1.5) y = host.scrollTop;
        x -= dx; y -= dy; put();
      },
      at: function (cx, cy, f) {
        var r = host.getBoundingClientRect(), px = cx - r.left, py = cy - r.top, u = (host.scrollLeft + px) / inner.offsetWidth, w = (host.scrollTop + py) / inner.offsetHeight;
        size(z * f);
        x = u * inner.offsetWidth - px; y = w * inner.offsetHeight - py; put();
      },
      mid: function () { return {x: (host.scrollLeft + host.clientWidth / 2) / inner.offsetWidth, y: (host.scrollTop + host.clientHeight / 2) / inner.offsetHeight, z: z}; },
      // 中身の (fx, fy)（0〜1）をまん中に、倍率 n で見せる
      show: function (fx, fy, n) {
        if (!host.offsetWidth) return;
        size(n || z);
        x = fx * inner.offsetWidth - host.clientWidth / 2; y = fy * inner.offsetHeight - host.clientHeight / 2; put();
      },
      step: function (f) { var m = v.mid(); v.show(m.x, m.y, z * f); }
    };
    gestures(host, v);
    if (!o.bare) {
      bar = buttons();
      bar.addEventListener('click', function (e) {
        var b = e.target.closest('[data-zoom]'), k = b && b.getAttribute('data-zoom');
        if (k) v.step(k === 'in' ? 1.6 : k === 'out' ? 1 / 1.6 : .001);
      });
      arrows(bar, v);
      outer.appendChild(bar);
      size(1);
      corner(outer, bar, o.corner);
    }
    return v;
  }
  // ボタンが印や文字にかぶらない角をえらぶ
  function corner(outer, bar, want) {
    var C = want ? [want] : ['tl', 'tr', 'bl', 'br'], marks = [].slice.call(outer.querySelectorAll('.sm-pin, .sm-dot, .sm-scale, .nm-pin, .nm-star, .nm-inset, .nm-hi')).map(function (m) { return m.getBoundingClientRect(); }), best = null;
    C.forEach(function (c) {
      bar.setAttribute('data-c', c);
      var r = bar.getBoundingClientRect(), n = marks.filter(function (m) { return m.width && r.left < m.right && r.right > m.left && r.top < m.bottom && r.bottom > m.top; }).length;
      if (!best || n < best.n) best = {c: c, n: n};
    });
    bar.setAttribute('data-c', best.c);
  }
  document.querySelectorAll('.sm-pic').forEach(function (p) { box(p); });
  document.querySelectorAll('.nm-svg').forEach(function (s) {
    var w = document.createElement('div');
    w.className = 'mv-w';
    s.parentNode.insertBefore(w, s);
    w.appendChild(s);
    box(w);
  });
  // 空中写真：年代を切り替えても、見ている場所と大きさを引きつぐ
  var photos = [].map.call(document.querySelectorAll('.mh-img'), function (p) {
    var v = box(p, {max: 4, corner: 'bl', on: function () { if (p.offsetWidth) seen = v.mid(); }});
    return v;
  }), seen = null, mh = document.querySelector('fieldset.mh');
  if (mh) mh.addEventListener('change', function (e) { var s = seen; if (s && e.target.name === 'mh') photos.forEach(function (v) { v.show(s.x, s.y, s.z); }); });
  return {gestures: gestures, box: box, arrows: arrows};
})();

/* ===== MAP SPOT（地図を押した場所の案内。map.html・bus.html、2026-12-30 ユーザー指示） =====
   対象エリアの地図と「空から見た移り変わり」の写真を押すと、その場所の町名・通学区域・学校までの直線の長さ・
   近くの施設・緯度経度を #map-spot に出す。文は HTML の data-i18n で流し、ここでは名前と数字だけを入れる。
   ・調べるのは端末の中だけ。押した場所は外へ送らない（計測も「使われたか」だけ）。番地は出ない。
     データは data/map_towns.json（町の境界・読み・郵便番号）と data/bus_map.geojson。最初に押したときだけ読む。
   ・押すまでは図に何も足さない（対象エリアの地図の、開いたときの描画はこれまでと同じ）。
   ・ドラッグ・2本指・ダブルクリックの操作とぶつからないよう、動かさずに離したときだけ「押した」とみなす。 */
window.KomakiSpot = (function () {
  var card = document.getElementById('map-spot');
  if (!card) return null;
  var KX = 90954, KY = 110946;   // 北緯35.3度での、経度・緯度1度の長さ（m）
  var NEAR = 50;                 // 境からこの長さ（m）より近ければ「境のすぐ近く」と出す
  // 2027年4月からの校舎の位置（小学校・中学校）。校舎は動かないので、地図の点の名前が変わっても使える
  var SCHOOLS = {east: [[136.99248, 35.30317], [136.99394, 35.30182]], west: [[136.97746, 35.29784], [136.97911, 35.29678]]};
  // 空中写真（1002×800、ウェブメルカトル）の範囲
  var PHOTO = {n: 35.3165, s: 35.2885, w: 136.9565, e: 136.9995, W: 1002, H: 800};
  var painters = [], now = null, geo = null, towns = null, seq = 0, kb = false, counted = false;
  var home = card.nextElementSibling, mh = document.querySelector('.mh');
  function f(k) { return card.querySelector('[data-f="' + k + '"]'); }
  function merc(lat) { return Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)); }
  function inPhoto(lon, lat) { return !!mh && lon > PHOTO.w && lon < PHOTO.e && lat > PHOTO.s && lat < PHOTO.n; }
  function photoXY(lon, lat) {
    return [(lon - PHOTO.w) / (PHOTO.e - PHOTO.w) * PHOTO.W, (merc(PHOTO.n) - merc(lat)) / (merc(PHOTO.n) - merc(PHOTO.s)) * PHOTO.H];
  }
  function dist(a, b) { return Math.hypot((a[0] - b[0]) * KX, (a[1] - b[1]) * KY); }
  function inRing(p, r) {
    var c = false;
    for (var i = 0, j = r.length - 1; i < r.length; j = i++) {
      if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c;
    }
    return c;
  }
  function len(m) { return m < 995 ? Math.max(10, Math.round(m / 10) * 10) + ' m' : (m / 1000).toFixed(1) + ' km'; }
  // 輪の線までの、いちばん短い長さ（m）。box を渡すと、図の枠で切れた所の線は数えない
  function edge(p, r, box) {
    var m = Infinity;
    for (var i = 1; i < r.length; i++) {
      var a = r[i - 1], b = r[i];
      if (box && [0, 1, 2, 3].some(function (k) { return Math.abs(a[k % 2] - box[k]) < 1e-4 && Math.abs(b[k % 2] - box[k]) < 1e-4; })) continue;
      var x = (b[0] - a[0]) * KX, y = (b[1] - a[1]) * KY, u = (p[0] - a[0]) * KX, v = (p[1] - a[1]) * KY;
      var t = Math.max(0, Math.min(1, (u * x + v * y) / (x * x + y * y || 1)));
      m = Math.min(m, Math.hypot(u - t * x, v - t * y));
    }
    return m;
  }
  function json(u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }
  function load() {
    geo = geo || json('./data/bus_map.geojson').then(function (g) {
      var o = {dist: {}, bus: [], fac: [], box: g.view_bbox};
      g.features.forEach(function (x) {
        var q = x.properties, c = x.geometry.coordinates;
        if (q.layer === 'district') o.dist[q.key] = c[0];
        else if (q.layer === 'facility') o.fac.push({ja: q.name, en: q.name_en, pos: c});
        else if (x.geometry.type === 'Polygon') o.bus.push(c);
      });
      return o;
    });
    towns = towns || json('./data/map_towns.json').then(function (d) {
      d.towns.forEach(function (t) {
        t.r = t.r.map(function (a) { var o = []; for (var i = 0; i < a.length; i += 2) o.push([a[i], a[i + 1]]); return o; });
      });
      return d.towns;
    });
    return Promise.all([geo, towns]).catch(function (e) { geo = towns = null; throw e; });
  }
  function look(p, g, ts) {
    var o = {lon: p[0], lat: p[1], on: {}, near: []};
    o.town = ts.filter(function (t) { return t.r.some(function (r) { return inRing(p, r); }); })[0] || null;
    o.side = inRing(p, g.dist.east) ? 'east' : inRing(p, g.dist.west) ? 'west' : '';
    var bus = g.bus.some(function (poly) { return inRing(p, poly[0]) && !poly.slice(1).some(function (h) { return inRing(p, h); }); });
    var e = Math.min(edge(p, g.dist.east), edge(p, g.dist.west));
    if (o.side) g.bus.forEach(function (poly) { poly.forEach(function (r) { e = Math.min(e, edge(p, r, g.box)); }); });
    g.fac.forEach(function (x) { var m = dist(p, x.pos); if (m < 700) o.near.push({ja: x.ja, en: x.en, m: m}); });
    o.near.sort(function (a, b) { return a.m - b.m; });
    o.near = o.near.filter(function (x, i, l) { return l.findIndex(function (y) { return y.ja === x.ja; }) === i; }).slice(0, 3);
    o.on[o.town ? 'town' : 'none'] = o.on[o.side || 'out'] = 1;
    if (o.side) o.on['in'] = o.on[bus ? 'busin' : 'busout'] = 1;
    if (e < NEAR) o.on.edge = 1;
    if (o.near.length) o.on.fac = 1;
    return o;
  }
  function fill() {
    if (!now) return;
    var l = window.KomakiLang(), kids = false, t = now.town, on = now.on;
    try { kids = l === 'ja' && localStorage.getItem('komaki_kids') === '1'; } catch (e) {}
    on.photo = now.from !== 'photo' && inPhoto(now.lon, now.lat) ? 1 : 0;
    on.area = now.from === 'photo' ? 1 : 0;
    on.yomi = t && /^[上下]末$/.test(t.n) ? 1 : 0;   // 読みが二通りある町（sn_yomi、2026-12-30 ユーザー指示）
    card.querySelectorAll('[data-on]').forEach(function (x) {
      x.hidden = !x.getAttribute('data-on').split(' ').some(function (k) { return on[k]; });
    });
    if (t) {
      var han = l === 'ja' || l === 'zh', b = f('town');
      b.textContent = kids ? t.k : han ? t.n : t.e + ', ' + (t.c ? 'Kasugai' : 'Komaki');
      b.lang = han ? 'ja' : 'en';
      b.setAttribute('translate', 'no');
      f('addr').textContent = '〒' + t.z + ' 愛知県' + (t.c ? '春日井市' : '小牧市') + t.n;
    }
    if (now.side) card.querySelectorAll('[data-on="' + now.side + '"]').forEach(function (li, i) {
      li.querySelector('b').textContent = len(dist([now.lon, now.lat], SCHOOLS[now.side][i]));
    });
    var ul = f('fac');
    ul.textContent = '';
    now.near.forEach(function (x) {
      var li = document.createElement('li'), n = document.createElement('span'), m = document.createElement('b');
      n.textContent = l !== 'ja' && x.en ? x.en : x.ja;
      n.lang = l !== 'ja' && x.en ? 'en' : 'ja';
      m.textContent = len(x.m);
      m.dir = 'ltr';
      li.appendChild(n); li.appendChild(document.createTextNode(' ')); li.appendChild(m); ul.appendChild(li);
    });
    var at = now.lat.toFixed(5) + ',' + now.lon.toFixed(5);
    f('pos').textContent = at.replace(',', ', ');
    f('gsi').href = 'https://maps.gsi.go.jp/#17/' + at.replace(',', '/') + '/';
    f('gmap').href = 'https://maps.google.co.jp/maps?q=' + at;
  }
  // 案内を置く場所：対象エリアの地図の下か、いま見えている年代の写真の下（PC では地図・写真に重ねる）
  function place() {
    var fig = now && now.from === 'photo' && mh ? [].filter.call(mh.querySelectorAll('.mh-f'), function (x) { return x.offsetParent; })[0] : null;
    if (fig) fig.insertBefore(card, fig.querySelector('.mh-img').nextSibling); else home.parentNode.insertBefore(card, home);
  }
  function paintPhoto(s) {
    if (!mh) return;
    mh.querySelectorAll('.spot-ov').forEach(function (x) { x.parentNode.removeChild(x); });
    if (!s || !inPhoto(s.lon, s.lat)) return;
    var NS = 'http://www.w3.org/2000/svg';
    function el(n, a) { var e = document.createElementNS(NS, n); for (var k in a) e.setAttribute(k, a[k]); return e; }
    mh.querySelectorAll('.mh-img').forEach(function (box) {
      var v = el('svg', {'class': 'spot-ov', viewBox: '0 0 ' + PHOTO.W + ' ' + PHOTO.H, 'aria-hidden': 'true'}), c = photoXY(s.lon, s.lat);
      if (s.town) v.appendChild(el('path', {'class': 'spot-line', d: s.town.r.map(function (r) {
        return 'M' + r.map(function (q) { return photoXY(q[0], q[1]).map(function (n) { return n.toFixed(1); }).join(' '); }).join('L') + 'Z'; }).join('')}));
      v.appendChild(el('circle', {'class': 'spot-pin', cx: c[0], cy: c[1], r: 12}));
      box.querySelector('.mv-in').appendChild(v);
    });
  }
  function open(lon, lat, from) {
    var id = ++seq;
    return load().then(function (d) {
      if (id !== seq) return;
      now = look([lon, lat], d[0], d[1]);
      now.from = from;
      var a = from === 'photo' ? [PHOTO.w, PHOTO.e] : [d[0].box[0], d[0].box[2]];
      card.classList.toggle('spot--end', (lon - a[0]) / (a[1] - a[0]) < .5);   // 押した所にかぶらない側へ
      fill(); place();
      card.hidden = false;
      painters.forEach(function (fn) { fn(now); });
      if (getComputedStyle(card).position === 'static' && card.getBoundingClientRect().bottom > window.innerHeight) card.scrollIntoView({block: 'nearest'});
      if (!counted) { counted = true; if (window.KomakiCount) window.KomakiCount('map/spot'); }
    }).catch(function () {});
  }
  function close() {
    seq++;
    if (!now) return;
    now = null; card.hidden = true;
    painters.forEach(function (fn) { fn(null); });
  }
  // node の上で、動かさずに押して離したときだけ at(x, y, 押した要素) → {lon, lat} の場所を開く
  function tap(node, at, from) {
    var d = null, wait = 0;
    node.addEventListener('pointerdown', function (e) {
      kb = false;
      d = e.isPrimary && !e.button ? {id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, el: e.target} : null;
    });
    node.addEventListener('pointercancel', function () { d = null; });
    node.addEventListener('pointerup', function (e) {
      var q = d;
      d = null;
      if (!q || q.id !== e.pointerId || Math.hypot(e.clientX - q.x, e.clientY - q.y) > 8 || e.timeStamp - q.t > 700) return;
      var p = at(q.x, q.y, q.el);
      clearTimeout(wait);
      if (p) wait = setTimeout(function () { open(p.lon, p.lat, from); }, 250);   // ダブルクリック（拡大）なら開かない
    });
    node.addEventListener('dblclick', function () { clearTimeout(wait); });
  }
  // キーボード：Enter でまん中（または前に選んだ所）を開き、矢印で動かす。矢印は Enter のあとだけ使い、ふだんはページのスクロールに残す
  function keys(node, mid, from, hint) {
    node.tabIndex = 0;
    node.setAttribute('role', 'group');
    if (hint) node.setAttribute(node.hasAttribute('aria-label') ? 'aria-describedby' : 'aria-labelledby', hint);
    node.addEventListener('keydown', function (e) {
      var mv = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1]}[e.key];
      if (e.target !== node) return;
      if (e.key === 'Enter' || e.key === ' ') {
        var p = now || mid();
        kb = true; e.preventDefault(); open(p.lon, p.lat, from);
      } else if (mv && kb && now) {
        e.preventDefault(); open(now.lon + mv[0] * 60 / KX, now.lat + mv[1] * 60 / KY, from);
      }
    });
  }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && now) close(); });
  card.querySelector('.spot-x').addEventListener('click', close);
  card.addEventListener('click', function (e) {
    var b = e.target.closest('[data-go]');
    if (!b || !now) return;
    var to = b.getAttribute('data-go');
    open(now.lon, now.lat, to).then(function () {
      (to === 'photo' ? mh : document.getElementById('bus-area-map')).scrollIntoView({block: 'start'});
    });
  });
  document.addEventListener('komaki:i18n-applied', fill);
  document.querySelectorAll('.spot-hint').forEach(function (x) { x.hidden = false; });
  if (mh) {
    painters.push(paintPhoto);
    mh.addEventListener('change', function () { if (now && now.from === 'photo') place(); });
    mh.querySelectorAll('.mh-img').forEach(function (box) {
      tap(box, function (x, y) {
        var r = box.querySelector('.mv-in').getBoundingClientRect(), m = merc(PHOTO.n) - (y - r.top) / r.height * (merc(PHOTO.n) - merc(PHOTO.s));
        return {lon: PHOTO.w + (x - r.left) / r.width * (PHOTO.e - PHOTO.w), lat: Math.atan(Math.exp(m)) * 360 / Math.PI - 90};
      }, 'photo');
      keys(box, function () { return {lon: (PHOTO.w + PHOTO.e) / 2, lat: (PHOTO.s + PHOTO.n) / 2}; }, 'photo', 'spot-hint2');
    });
  }
  return {open: open, close: close, tap: tap, keys: keys, paint: function (fn) { painters.push(fn); }};
})();

/* ===== BUS SERVICE AREA MAP（bus.html）=====
   data/bus_map.geojson を読んで、スクールバスの対象エリアと周辺の地図を SVG で描く。

   【出典が3系統あり、精度が違うことに注意】
   ・通学区域（赤線・layer='district'）… 国土数値情報「小学校区」（国土交通省 A27-21）の
     現行5校区を、『学校再編だより』が示す統合の組合せどおりに合成したもの。大城小学校区の
     分割は e-Stat 国勢調査小地域境界（総務省統計局）の町丁境で行い、大草・城山三丁目を東、
     城山二・四・五丁目を西とした。得られた面積は東 20.31 km²・西 6.89 km² で、だより vol.3 の
     公表値 20.3・6.9 と小数第1位まで一致する。【トレースではない。目視で引き直さないこと】
     表示範囲は geojson の view_bbox で決めており、桃花台東はその北東の枠外へさらに広がる。
     この枠は市の公表図（48603.html の R9sinooka_busarea.png、1639×1179px）と同じ範囲で、
     枠の大きさ・縮尺も原図に合わせてある。原図も桃花台東の北東側は切れている。
   ・対象エリア（紫・busarea）… 市が公表している対象エリア図の着色部分を色で抽出し、
     原図の学校区線に上の通学区域データを重ねて位置合わせしたもの（約3.785 m/px、
     誤差はおおむね1画素）。【目視トレースではない。引き直すなら同じ手順で原図から】
     公表バスエリア 18.5 km² のうち、原図の枠に写っている 12.28 km² が入っている。
     内側に穴（バス対象外の一画）があるので Polygon の2本目以降のリングも描くこと
     （fill-rule="evenodd"）。HTML の注記（bus_map_caveat）と必ずセットで出す。
   ・道路・地区名・施設… OpenStreetMap（ODbL）。出典表示（bus_map_osm）には OSM に加えて
     国土数値情報・e-Stat も並べてある。どれも消さないこと。
     cls='local' は桃花台の主要生活道路（OSM の tertiary）と桃花台鳥居松線
     （OSM 上の名称は「桃花台・春日井線」）。localroad レイヤで表示を切り替える。

   投影は簡易正距円筒。ただし縮尺を原図に厳密に合わせるため、1度あたりの長さは
   経度・緯度それぞれの実長を使う（cos(緯度) だけの近似だと縦が約0.5%伸びる）。
   地物が多いので層ごとに <g data-layer> を作り、チェックボックスで表示を切り替える。

   【拡大縮小（2026-09-15 ユーザー指示で追加）】
   図形の座標には触れず、SVG の viewBox（表示範囲）だけを動かす。倍率1では従来の表示と同一。
   ・範囲は原図の枠の中だけ（枠の外へは動かせない）、倍率は 1〜MAX_ZOOM 倍。
   ・文字・印・線をそのまま拡大すると大きくなりすぎるので、倍率 z のとき 1/√z 倍に縮めて
     描き直す（見た目は √z 倍）。SCALE_ITEMS（位置を中心に縮める）と STROKES（線の太さ）。
   ・縮尺バーと方位記号は画面に対して固定し、縮尺バーの距離は倍率に応じて 1km→500m→200m→100m。
   ・操作: ＋／−／元に戻すボタン、Ctrl（Mac は ⌘）＋ホイール（トラックパッドのピンチを含む）、
     ダブルクリック、拡大中のドラッグ。スマートフォンは2本指で拡大縮小し、拡大中は1本指で動かす。
     倍率1のあいだは1本指の操作をページのスクロールに残す（地図が画面を塞いでも先へ読めるように）。
   ・動かさずに押すと、その場所の案内（上の MAP SPOT）。押すまでは図に何も足さない。

   【喫茶店・飲食店（2026-12-19 ユーザー指示で追加）】
   ・データは data/shops_map.json（build_shops.py が data/shops.json とクイズのデータから作る）。
     「喫茶店・飲食店」を最初に選んだときだけ読み、<g data-layer="food"> を1つ足す。それまでは図に何も足さないので、
     開いたときの描画はこれまでと1画素も変わらない。
   ・同じ建物・同じ番地の店は印を1つにまとめる。地図の下に店の名前の一覧を出し、押すとその店まで拡大する。
   ・クイズとつながる：map.html?spot=<店のid> で開くとその店を見せ、店の案内からその店のクイズ（quiz.html?quiz=）へ行ける。 */
(function () {
  var host = document.getElementById('bus-area-map');
  if (!host) return;

  var _bl = window.KomakiLang();
  var NS = 'http://www.w3.org/2000/svg';
  // 枠は市の公表図（R9sinooka_busarea.png）と同じ 1639×1179px、同じ縮尺。
  // 1ユニット＝原図の1px＝約3.785m。原図に余白は無いので地図は枠いっぱいに描き、
  // スケールバーと方位記号だけ UI_PAD ぶん内側に置く。
  var VIEW_W = 1639;
  var UI_PAD = 40;
  var MAX_ZOOM = 6;
  var SCALE_ITEMS = [];   // [要素, 中心x, 中心y]
  var STROKES = [];       // [要素, 倍率1での線の太さ]
  function scalable(g, x, y) { SCALE_ITEMS.push([g, x, y]); return g; }
  function stroked(e, w) { STROKES.push([e, w]); return e; }

  function el(n, a) {
    var e = document.createElementNS(NS, n);
    for (var k in a) if (a.hasOwnProperty(k)) e.setAttribute(k, a[k]);
    return e;
  }
  // 下の図形の上でも読めるよう、白フチを敷いてから文字を重ねる
  function label(x, y, text, size, weight, fill) {
    var g = el('g', {});
    [1, 0].forEach(function (halo) {
      var t = el('text', {x: x, y: y, 'text-anchor': 'middle', 'font-size': size,
                          'font-weight': weight, fill: halo ? 'var(--white)' : fill});
      if (halo) { t.setAttribute('stroke', 'var(--white)'); t.setAttribute('stroke-width', Math.max(3, size / 4)); t.setAttribute('stroke-linejoin', 'round'); }
      t.textContent = text;
      g.appendChild(t);
    });
    return g;
  }

  var MARK = {
    school:   {r: 8,   fill: 'var(--primary)',  icon: '\u5b66'},
    kinder:   {r: 6,   fill: '#2f8f7a',         icon: '\u5712'},
    facility: {r: 6,   fill: '#587595',         icon: '\u516c'},
    shop:     {r: 6.5, fill: '#b8722a',         icon: '\u5e97'},
    conveni:  {r: 5,   fill: '#8a7f2a',         icon: 'C'},
    worship:  {r: 5.5, fill: '#8a5a8a',         icon: '\u795e'},
    park:     {r: 4.5, fill: '#4a8a4a',         icon: ''},
    use:      {r: 7,   fill: '#a8376a',         icon: '\u52d5'}   // 活動・練習に使える場所（2026-12-29。初めは消してある）
  };

  fetch('./data/bus_map.geojson')
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (gj) {
      var feats = gj.features || [];
      var busPolys = [], districts = [], roads = [], places = [], facs = [], newSchools = [];
      feats.forEach(function (f) {
        var p = f.properties || {}, g = f.geometry || {};
        if (p.layer === 'district') districts.push(f);
        else if (p.layer === 'road') roads.push(f);
        else if (p.layer === 'place') places.push(f);
        else if (p.layer === 'facility') facs.push(f);
        else if (g.type === 'Polygon') busPolys.push(g.coordinates);
        else if (g.type === 'Point') newSchools.push(f);
      });
      if (!busPolys.length) throw new Error('no bus area');

      // --- 範囲
      // view_bbox がある場合はそれに従う。これは市の公表図と同じ範囲で、桃花台東の
      // 通学区域は原図と同じく枠の北東へさらに広がる。枠からはみ出す線は viewBox が
      // 切るので、ここで座標を加工する必要はない。
      var lo0 = Infinity, lo1 = -Infinity, la0 = Infinity, la1 = -Infinity;
      function grow(lon, lat) {
        if (lon < lo0) lo0 = lon; if (lon > lo1) lo1 = lon;
        if (lat < la0) la0 = lat; if (lat > la1) la1 = lat;
      }
      var vb = gj.view_bbox;
      if (vb && vb.length === 4) {
        grow(vb[0], vb[1]); grow(vb[2], vb[3]);
      } else {
        // 指定が無ければ全データが収まるように取る
        busPolys.forEach(function (poly) { poly.forEach(function (ring) { ring.forEach(function (c) { grow(c[0], c[1]); }); }); });
        districts.forEach(function (f) { f.geometry.coordinates[0].forEach(function (c) { grow(c[0], c[1]); }); });
        places.forEach(function (f) { grow(f.geometry.coordinates[0], f.geometry.coordinates[1]); });
      }

      // 1度あたりのメートル数は経度と緯度で違うので、両方の実長を使う。
      var rad = (la0 + la1) / 2 * Math.PI / 180;
      var MPD_LON = 111412.84 * Math.cos(rad) - 93.5 * Math.cos(3 * rad);
      var MPD_LAT = 111132.92 - 559.82 * Math.cos(2 * rad) + 1.175 * Math.cos(4 * rad);
      var S = VIEW_W / ((lo1 - lo0) * MPD_LON);   // 1メートルあたりのSVGユニット
      var VIEW_H = (la1 - la0) * MPD_LAT * S;
      function px(lon) { return (lon - lo0) * MPD_LON * S; }
      function py(lat) { return (la1 - lat) * MPD_LAT * S; }
      function inView(lon, lat) { return lon >= lo0 && lon <= lo1 && lat >= la0 && lat <= la1; }

      var svg = el('svg', {viewBox: '0 0 ' + VIEW_W + ' ' + Math.round(VIEW_H),
                           role: 'presentation', 'aria-hidden': 'true'});
      svg.appendChild(el('rect', {x: 0, y: 0, width: VIEW_W, height: VIEW_H, fill: 'var(--white)'}));

      var layers = {};
      function layer(name) {
        if (!layers[name]) {
          layers[name] = el('g', {'data-layer': name});
          svg.appendChild(layers[name]);
        }
        return layers[name];
      }
      function path(coords) {
        return coords.map(function (c, i) {
          return (i ? 'L' : 'M') + px(c[0]).toFixed(1) + ' ' + py(c[1]).toFixed(1);
        }).join(' ');
      }

      // --- 道路（いちばん下）
      // cls='local' は桃花台の主要生活道路と桃花台鳥居松線。別レイヤに分け、
      // チェックボックスで消せるようにしてある（本数が多く、消さないと地区名が読みにくい）。
      var ROAD_W = {motorway: 5.5, trunk: 3.6, secondary: 2.2, local: 1.3};
      var ROAD_C = {motorway: '#9aa7ad', trunk: '#b0a58f', secondary: '#c3c9cc', local: '#dde1e4'};
      var gLocal = layer('localroad');   // 生活道路は幹線の下
      var gRoad = layer('road');
      var nameSeen = {};
      roads.forEach(function (f) {
        var cls = f.properties.cls;
        var g = (cls === 'local') ? gLocal : gRoad;
        g.appendChild(stroked(el('path', {d: path(f.geometry.coordinates), fill: 'none',
          stroke: ROAD_C[cls] || '#ccc', 'stroke-width': ROAD_W[cls] || 2,
          'stroke-linecap': 'round', 'stroke-linejoin': 'round'}), ROAD_W[cls] || 2));
        // 名前ごとに1回だけラベルを出す。県道まで出すのは、通学区域界が
        // どの県道に沿っているかを読者が自分で確かめられるようにするため。
        // 無名の生活道路は出さない（本数が多く、地図が読めなくなる）。
        var nm = f.properties.name;
        var named = (cls === 'motorway' || cls === 'trunk' || cls === 'secondary' || cls === 'local');
        if (nm && named && !nameSeen[nm]) {
          var cs = f.geometry.coordinates;
          if (cs.length >= 2) {
            var m = cs[Math.floor(cs.length / 2)];
            if (inView(m[0], m[1])) {
              nameSeen[nm] = 1;
              var small = (cls === 'secondary' || cls === 'local');
              g.appendChild(scalable(label(px(m[0]), py(m[1]) - 6, nm, small ? 15 : 17, 400,
                                  small ? '#77878e' : '#5a6a70'), px(m[0]), py(m[1]) - 6));
            }
          }
        }
      });

      // --- 通学区域（赤線＝新通学区域界）
      var DFILL = {east: 'rgba(212,170,48,.16)', west: 'rgba(88,117,149,.16)'};
      var gDist = layer('district');
      districts.forEach(function (f) {
        gDist.appendChild(stroked(el('path', {d: path(f.geometry.coordinates[0]) + ' Z',
          fill: DFILL[f.properties.key] || 'rgba(0,0,0,.05)',
          stroke: '#d32f2f', 'stroke-width': 3, 'stroke-linejoin': 'round'}), 3));
      });

      // --- 対象エリア
      // 外周のほかに穴（対象外の一画）を持つので、リングを全部つないで evenodd で塗る。
      // coordinates[0] だけを描く形に戻さないこと。
      busPolys.forEach(function (poly) {
        layer('busarea').appendChild(stroked(el('path', {
          d: poly.map(function (ring) { return path(ring) + ' Z'; }).join(' '),
          'fill-rule': 'evenodd',
          fill: 'rgba(126,110,196,.40)', stroke: '#5b48a8',
          'stroke-width': 2.5, 'stroke-linejoin': 'round'}), 2.5));
      });

      // --- 施設（種類ごとの層）
      facs.forEach(function (f) {
        var cat = f.properties.cat, m = MARK[cat];
        if (!m) return;
        var c = f.geometry.coordinates;
        if (!inView(c[0], c[1])) return;
        var x = px(c[0]), y = py(c[1]);
        var g = scalable(el('g', {}), x, y);   // 印と名前をひとまとめにして、拡大時に一緒に縮める
        layer(cat).appendChild(g);
        g.appendChild(el('circle', {cx: x, cy: y, r: m.r, fill: m.fill,
          stroke: 'var(--white)', 'stroke-width': 2}));
        if (m.icon) {
          var t = el('text', {x: x, y: y + m.r * 0.55, 'text-anchor': 'middle',
            'font-size': m.r * 1.15, 'font-weight': 700, fill: '#fff'});
          t.textContent = m.icon;
          g.appendChild(t);
        }
        if (cat !== 'park' && cat !== 'conveni') {
          // 会館は名前を印の下に（公園の野球場などと名前が重なるため。2026-12-30）
          g.appendChild(label(x, cat === 'use' && /会館$|集会場$/.test(f.properties.name) ? y + m.r + 15 : y - m.r - 5, f.properties.name, cat === 'school' ? 17 : 14, 700,
            cat === 'school' ? 'var(--primary)' : 'var(--text)'));
        }
      });

      // --- 新設校（対象エリアの主役なので施設より上）
      var gNew = layer('school');
      newSchools.forEach(function (f) {
        var c = f.geometry.coordinates, x = px(c[0]), y = py(c[1]);
        var g = scalable(el('g', {}), x, y);
        gNew.appendChild(g);
        g.appendChild(el('circle', {cx: x, cy: y, r: 11, fill: 'var(--primary)',
          stroke: 'var(--accent)', 'stroke-width': 3.5}));
        var nm = (_bl === 'ja' ? f.properties.name : (f.properties.name_en || f.properties.name)) || '';
        g.appendChild(label(x, y - 18, nm, 20, 700, 'var(--text)'));
      });

      // --- 地区名（いちばん上・大きめ）
      var gPlace = layer('place');
      places.forEach(function (f) {
        var c = f.geometry.coordinates;
        gPlace.appendChild(scalable(label(px(c[0]), py(c[1]), f.properties.name, 24, 700, '#3b4a55'), px(c[0]), py(c[1])));
      });
      if (layers.use) svg.appendChild(layers.use);   // 選ぶと出る「活動・練習に使える場所」は、地区名の文字に隠れないよう上に
      // 通学区域の名前
      districts.forEach(function (f) {
        var p = f.properties;
        if (p.label_lon == null) return;
        var nm = (_bl === 'ja' ? p.name : (p.name_en || p.name));
        gDist.appendChild(scalable(label(px(p.label_lon), py(p.label_lat), nm, 27, 700, '#8a5a00'), px(p.label_lon), py(p.label_lat)));
      });

      // --- スケールバーと方位（白い下地つき）
      function plate(x, y, w, h) {
        return el('rect', {x: x, y: y, width: w, height: h, rx: 6, fill: 'var(--white)', 'fill-opacity': .82});
      }
      var barLen = 1000 * S, bx = UI_PAD, by = VIEW_H - UI_PAD * 0.5;
      var gUi = el('g', {});
      var barPlate = plate(bx - 8, by - 36, barLen + 16, 44);
      gUi.appendChild(barPlate);
      var barPath = el('path', {d: 'M' + bx + ' ' + (by - 8) + ' V' + by + ' H' + (bx + barLen) + ' V' + (by - 8),
        fill: 'none', stroke: 'var(--text)', 'stroke-width': 2.5});
      gUi.appendChild(barPath);
      var lt = el('text', {x: bx, y: by - 13, 'font-size': 20, fill: 'var(--text)'});
      lt.textContent = '1 km';
      gUi.appendChild(lt);
      var nx = VIEW_W - UI_PAD - 12, ny = UI_PAD;
      gUi.appendChild(plate(nx - 19, ny - 8, 38, 64));
      gUi.appendChild(el('path', {d: 'M' + nx + ' ' + (ny + 28) + ' L' + nx + ' ' + ny,
        stroke: 'var(--text)', 'stroke-width': 2.5, fill: 'none'}));
      gUi.appendChild(el('path', {d: 'M' + (nx - 6) + ' ' + (ny + 9) + ' L' + nx + ' ' + ny + ' L' + (nx + 6) + ' ' + (ny + 9) + ' Z',
        fill: 'var(--text)'}));
      var nl = el('text', {x: nx, y: ny + 46, 'text-anchor': 'middle', 'font-size': 20, 'font-weight': 700, fill: 'var(--text)'});
      nl.textContent = 'N';
      gUi.appendChild(nl);
      svg.appendChild(gUi);

      host.appendChild(svg);

      // --- 拡大縮小（viewBox を動かすだけ。図形の座標は変えない）
      var view = {x: 0, y: 0, w: VIEW_W, h: VIEW_H};
      var raf = 0;
      function zoomOf() { return VIEW_W / view.w; }
      function clampView() {
        view.w = Math.min(VIEW_W, Math.max(VIEW_W / MAX_ZOOM, view.w));
        view.h = view.w * VIEW_H / VIEW_W;
        view.x = Math.min(VIEW_W - view.w, Math.max(0, view.x));
        view.y = Math.min(VIEW_H - view.h, Math.max(0, view.y));
      }
      function render() {
        raf = 0;
        var z = zoomOf(), one = z < 1.0001;
        svg.setAttribute('viewBox', one ? '0 0 ' + VIEW_W + ' ' + Math.round(VIEW_H)
                                        : [view.x, view.y, view.w, view.h].map(function (v) { return v.toFixed(2); }).join(' '));
        var k = 1 / Math.sqrt(z);
        SCALE_ITEMS.forEach(function (it) {
          if (one) it[0].removeAttribute('transform');
          else it[0].setAttribute('transform', 'translate(' + it[1] + ' ' + it[2] + ') scale(' + k.toFixed(4) + ') translate(' + (-it[1]) + ' ' + (-it[2]) + ')');
        });
        STROKES.forEach(function (it) { it[0].setAttribute('stroke-width', one ? it[1] : (it[1] * k).toFixed(3)); });
        // 縮尺バーと方位記号は画面に固定する
        if (one) gUi.removeAttribute('transform');
        else gUi.setAttribute('transform', 'translate(' + view.x.toFixed(2) + ' ' + view.y.toFixed(2) + ') scale(' + (1 / z).toFixed(5) + ')');
        var D = [1000, 500, 200, 100].filter(function (d) { return d * z <= 1050; })[0] || 100;
        var len = D * S * z;
        barPlate.setAttribute('width', len + 16);
        barPath.setAttribute('d', 'M' + bx + ' ' + (by - 8) + ' V' + by + ' H' + (bx + len) + ' V' + (by - 8));
        lt.textContent = D >= 1000 ? (D / 1000) + ' km' : D + ' m';
        host.classList.toggle('is-zoomed', !one);
        if (zoomBox) {
          zoomBox.querySelector('[data-zoom="in"]').disabled = z >= MAX_ZOOM - 0.001;
          zoomBox.querySelector('[data-zoom="out"]').disabled = one;
          zoomBox.querySelector('[data-zoom="reset"]').disabled = one;
        }
      }
      function schedule() { if (!raf) raf = requestAnimationFrame(render); }
      // 画面上の点 → 地図の座標
      function toMap(clientX, clientY) {
        var r = svg.getBoundingClientRect();
        return {x: view.x + (clientX - r.left) / r.width * view.w,
                y: view.y + (clientY - r.top) / r.height * view.h, r: r};
      }
      function zoomAt(mx, my, factor) {
        var nw = Math.min(VIEW_W, Math.max(VIEW_W / MAX_ZOOM, view.w / factor));
        var f = nw / view.w;
        view.x = mx - (mx - view.x) * f;
        view.y = my - (my - view.y) * f;
        view.w = nw;
        clampView();
        schedule();
      }
      function zoomCenter(factor) { zoomAt(view.x + view.w / 2, view.y + view.h / 2, factor); }

      var fig = host.closest('.bus-map-figure');
      var zoomBox = fig && fig.querySelector('.bus-map-zoom');
      if (zoomBox) {
        zoomBox.hidden = false;
        zoomBox.addEventListener('click', function (e) {
          var b = e.target.closest('button[data-zoom]');
          if (!b) return;
          var act = b.getAttribute('data-zoom');
          if (act === 'in') zoomCenter(1.6);
          else if (act === 'out') zoomCenter(1 / 1.6);
          else { view = {x: 0, y: 0, w: VIEW_W, h: VIEW_H}; schedule(); }
        });
      }

      // つかんで動かす・2本指・Ctrl＋ホイール・ダブルクリックは、サイトの地図で共通の部品（MAP MOVE）
      var mover = {
        z: zoomOf,
        by: function (dx, dy) {
          var r = svg.getBoundingClientRect();
          view.x -= dx / r.width * view.w; view.y -= dy / r.height * view.h;
          clampView(); schedule();
        },
        at: function (cx, cy, f) { var p = toMap(cx, cy); zoomAt(p.x, p.y, f); }
      };
      window.KomakiMapMove.gestures(host, mover);
      if (zoomBox) window.KomakiMapMove.arrows(zoomBox, mover);
      render();

      // --- 押した場所の案内（MAP SPOT。2026-12-30 ユーザー指示）。押すまでは図に何も足さない
      var spot = window.KomakiSpot, spotG = null;
      if (spot) {
        spot.paint(function (s) {
          if (spotG) {
            SCALE_ITEMS = SCALE_ITEMS.filter(function (it) { return !spotG.contains(it[0]); });
            STROKES = STROKES.filter(function (it) { return !spotG.contains(it[0]); });
            svg.removeChild(spotG);
            spotG = null;
          }
          if (s && inView(s.lon, s.lat)) {
            var x = px(s.lon), y = py(s.lat), fi = document.getElementById('bus-map-food-info');
            spotG = el('g', {'class': 'spot-g'});
            if (s.town) spotG.appendChild(stroked(el('path', {'class': 'spot-line', 'stroke-width': 4,
              d: s.town.r.map(function (r) { return path(r) + ' Z'; }).join(' ')}), 4));
            spotG.appendChild(scalable(el('circle', {'class': 'spot-pin', cx: x, cy: y, r: 15}), x, y));
            svg.insertBefore(spotG, gUi);
            if (fi) fi.hidden = true;
          }
          schedule();
        });
        var lonLat = function (p) { return {lon: lo0 + p.x / (MPD_LON * S), lat: la1 - p.y / (MPD_LAT * S)}; };
        spot.tap(host, function (cx, cy, node) {
          var mark = node.closest && node.closest('.bmf-mark');
          return mark ? null : lonLat(toMap(cx, cy));   // 店の印は店の案内（click）を出す
        }, 'bus');
        spot.keys(host, function () { return lonLat({x: view.x + view.w / 2, y: view.y + view.h / 2}); }, 'bus', 'spot-hint');
      }

      // --- 層の表示切り替え
      var box = document.getElementById('bus-map-layers');
      if (box) {
        var inputs = box.querySelectorAll('input[data-layer]');
        // 地域クラブの「場所を地図で見る」から（map.html?show=use#bus-area）
        var show = null;
        try { show = new URLSearchParams(location.search).get('show'); } catch (e) {}
        if (show && show !== 'food') inputs.forEach(function (inp) { if (inp.dataset.layer === show) inp.checked = true; });
        function sync() {
          inputs.forEach(function (inp) {
            var g = layers[inp.dataset.layer];
            if (g) g.style.display = inp.checked ? '' : 'none';
          });
        }
        inputs.forEach(function (inp) { inp.addEventListener('change', sync); });
        sync();
      }
      setupFood();

      // --- 喫茶店・飲食店
      function setupFood() {
        var inp = box && box.querySelector('input[data-layer="food"]');
        var panel = document.getElementById('bus-map-food');
        if (!inp || !panel) return;
        var KIND = {cafe: {icon: '\u55ab', fill: '#7a4f2a'}, food: {icon: '\u98df', fill: '#b0413e'}, bakery: {icon: '\u83d3', fill: '#a8497f'}};
        var ORDER = ['cafe', 'food', 'bakery'];
        var lists = panel.querySelector('.bmf-lists'), info = document.getElementById('bus-map-food-info');
        var data = null, loading = null, ring = null, chosen = null;
        function kids() { return document.documentElement.classList.contains('kids-mode'); }
        function pick(o) {
          var l = window.KomakiLang();
          return (l === 'ja' && kids() && o['ja-kids']) || o[l] || o.en || o.ja;
        }
        function text(k) { var n = panel.querySelector('[data-bmf="' + k + '"]'); return n ? n.textContent : ''; }
        function load() {
          if (!loading) loading = fetch('./data/shops_map.json')
            .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
            .then(function (d) { data = d; drawMarks(); drawList(); render(); })
            .catch(function (e) { loading = null; if (window.console && console.error) console.error('shops:', e); throw e; });
          return loading;
        }
        function groups() {
          var by = {}, out = [];
          data.shops.forEach(function (s) {
            var k = s.pos.join(',');
            if (!by[k]) out.push(by[k] = {pos: s.pos, place: s.place, shops: []});
            by[k].shops.push(s);
          });
          return out;
        }
        function drawMarks() {
          var g0 = el('g', {'data-layer': 'food'});
          svg.insertBefore(g0, gUi);   // 縮尺バーと方位記号より下に
          layers.food = g0;
          // 店名の重なりをさける：印の上 → 下の順に空いているほうへ。どちらも埋まっていれば、全体表示のあいだは名前を出さない
          var taken = [];
          function room(x, y, t) {
            var w = 0, i;
            for (i = 0; i < t.length; i++) w += t.charCodeAt(i) > 0x2e7f ? 13 : 7.2;
            var b = [x - w / 2 - 3, y - 12, x + w / 2 + 3, y + 4];
            for (i = 0; i < taken.length; i++) if (b[0] < taken[i][2] && b[2] > taken[i][0] && b[1] < taken[i][3] && b[3] > taken[i][1]) return false;
            taken.push(b);
            return true;
          }
          var gs = groups();
          gs.forEach(function (gr) { var x = px(gr.pos[0]), y = py(gr.pos[1]); taken.push([x - 8, y - 8, x + 8, y + 8]); });
          gs.forEach(function (gr) {
            var x = px(gr.pos[0]), y = py(gr.pos[1]), m = KIND[gr.shops[0].kind], n = gr.shops.length;
            var g = scalable(el('g', {'class': 'bmf-mark'}), x, y);
            g0.appendChild(g);
            g.appendChild(el('circle', {cx: x, cy: y, r: 14, fill: 'transparent'}));   // 押しやすいように広めに
            g.appendChild(el('circle', {cx: x, cy: y, r: n > 1 ? 8 : 6.5, fill: m.fill, stroke: 'var(--white)', 'stroke-width': 2}));
            var t = el('text', {x: x, y: y + 3.7, 'text-anchor': 'middle', 'font-size': n > 1 ? 9 : 7.5, 'font-weight': 700, fill: '#fff'});
            t.textContent = n > 1 ? String(n) : m.icon;
            g.appendChild(t);
            var nm = gr.place ? pick(data.places[gr.place]) : pick(gr.shops[0].name) + (n > 1 ? ' +' + (n - 1) : '');
            var ly = room(x, y - 12, nm) ? y - 12 : room(x, y + 22, nm) ? y + 22 : 0;
            var lb = label(x, ly || y - 12, nm, 13, 700, 'var(--text)');
            if (!ly) lb.setAttribute('class', 'bmf-tight');
            g.appendChild(lb);
            g.addEventListener('click', function () { choose(gr.shops[0].id, false, gr); });
          });
        }
        function drawList() {
          lists.textContent = '';
          ORDER.forEach(function (k) {
            var h = document.createElement('p'), ul = document.createElement('ul'), i = document.createElement('span');
            h.className = 'bmf-kind'; ul.className = 'bmf-list';
            i.className = 'bus-map-sym'; i.setAttribute('aria-hidden', 'true'); i.style.setProperty('--c', KIND[k].fill); i.textContent = KIND[k].icon;
            h.appendChild(i); h.appendChild(document.createTextNode(text(k)));
            data.shops.forEach(function (s) {
              if (s.kind !== k) return;
              var li = document.createElement('li'), b = document.createElement('button');
              b.type = 'button'; b.className = 'bmf-shop'; b.textContent = pick(s.name);
              b.setAttribute('aria-pressed', chosen === s.id ? 'true' : 'false');
              b.setAttribute('data-shop', s.id);
              b.addEventListener('click', function () { choose(s.id, true); });
              li.appendChild(b); ul.appendChild(li);
            });
            lists.appendChild(h); lists.appendChild(ul);
          });
        }
        // 店の案内：名前・町・クイズへのリンク。同じ印に何店かあるときは全部並べる
        function card(s) {
          var d = document.createElement('div'), b = document.createElement('b'), t = document.createElement('span');
          d.className = 'bmf-card';
          b.textContent = pick(s.name);
          d.appendChild(b);
          if (window.KomakiLang() !== 'ja' && s.name.ja !== b.textContent) {   // 看板と照らせるように日本語の名前も
            var j = document.createElement('span');
            j.lang = 'ja'; j.setAttribute('translate', 'no'); j.textContent = s.name.ja;
            d.appendChild(j);
          }
          t.className = 'bmf-town';
          t.textContent = pick(data.towns[s.town]) + (s.place ? '\u30fb' + pick(data.places[s.place]) : '');
          d.appendChild(t);
          if (s.quiz) {
            var a = document.createElement('a'), l = window.KomakiLang();
            a.href = 'quiz.html?' + (l === 'ja' ? '' : 'lang=' + encodeURIComponent(l) + '&') + 'quiz=' + s.quiz;
            a.textContent = text('quiz');
            a.addEventListener('click', function () { if (window.KomakiCount) window.KomakiCount('map/spot-quiz'); });
            d.appendChild(a);
          }
          return d;
        }
        function choose(id, zoom, gr) {
          var s = data.shops.filter(function (x) { return x.id === id; })[0];
          if (!s) return;
          chosen = id;
          if (window.KomakiSpot) window.KomakiSpot.close();
          var x = px(s.pos[0]), y = py(s.pos[1]);
          if (ring) {
            SCALE_ITEMS.splice(SCALE_ITEMS.map(function (it) { return it[0]; }).indexOf(ring), 1);
            ring.parentNode.removeChild(ring);
          }
          ring = scalable(el('g', {'class': 'bmf-ring'}), x, y);
          ring.appendChild(el('circle', {cx: x, cy: y, r: 13, fill: 'none', stroke: 'var(--accent)', 'stroke-width': 4}));
          layers.food.insertBefore(ring, layers.food.firstChild);
          info.textContent = '';
          (gr ? gr.shops : [s]).forEach(function (q) { info.appendChild(card(q)); });
          info.hidden = false;
          lists.querySelectorAll('.bmf-shop').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-shop') === id ? 'true' : 'false'); });
          if (zoom) {
            view.w = VIEW_W / 4; view.h = view.w * VIEW_H / VIEW_W;
            view.x = x - view.w / 2; view.y = y - view.h / 2;
            clampView();
            var r = host.getBoundingClientRect(), head = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) || 80;
            if (r.top < head || r.bottom > window.innerHeight) host.scrollIntoView({block: 'start'});
          }
          schedule();
        }
        function toggle() {
          panel.hidden = !inp.checked;
          info.hidden = !inp.checked || !chosen;
          if (!inp.checked) return Promise.resolve();
          return load().then(function () { layers.food.style.display = ''; });
        }
        inp.addEventListener('change', function () { toggle().catch(function () { panel.hidden = true; }); });
        // 言語・こどもむけが変わったら、名前を描き直す
        document.addEventListener('komaki:i18n-applied', function () {
          if (!data) return;
          SCALE_ITEMS = SCALE_ITEMS.filter(function (it) { return !layers.food.contains(it[0]); });
          layers.food.parentNode.removeChild(layers.food);
          ring = null;
          drawMarks(); drawList();
          layers.food.style.display = inp.checked ? '' : 'none';
          if (chosen) choose(chosen, false); else render();
        });
        // クイズの「地図で見る」から（?spot=<店のid>）
        var want = null;
        try { want = new URLSearchParams(location.search).get('spot'); } catch (e) {}
        if (want && /^[a-z]+$/.test(want)) {
          inp.checked = true;
          toggle().then(function () {
            if (window.KomakiCount) window.KomakiCount('map/spot');
            var go = function () { choose(want, true); };
            if (document.documentElement.classList.contains('i18n-ready')) setTimeout(go, 120);
            else document.addEventListener('komaki:i18n-applied', function f() { document.removeEventListener('komaki:i18n-applied', f); setTimeout(go, 120); });
          }).catch(function () { panel.hidden = true; });
        }
      }
    })
    .catch(function () {
      var fig = host.closest('.bus-map-figure');
      (fig || host).hidden = true;
      var box = document.getElementById('bus-map-layers');
      if (box) box.hidden = true;
    });
})();

/* 東部まちづくりの許可された索引ページ（出典リンク）。COMMUNITY ACTIONS と TOBU ACTIONS の両方が使う。
   増やすときは CLAUDE.md・CONTRIBUTING.txt 規則1・README.md・auto_gates.py の PERMITTED_LINKS を同時に直すこと。 */
window.KomakiTobuSourceUrl = 'https://www.city.komaki.aichi.jp/admin/soshiki/toshiseisakubu/toubumachidukuri/tobumachidukurisingikai/index.html';

/* ===== COMMUNITY ACTIONS（community.html「地域の取組」）=====
   地域で行われている取組。data/community_actions.json は手動管理。

   【このコーナーだけ出典の性格が違う】市の公式情報でも報道でもなく、
   主催者自身の発信（Instagram や紙の回覧板）。報道と同じく、
   計画の内容・数値の根拠には決して使わない。発信元の表示が
   「誰の発信か」を示す唯一の手がかりなので、外さないこと。

   バッジは主催者の別で切り替える（data 側の badge）。住民有志の催しと
   地域協議会の催しは主催が違うので、まとめて「住民有志」と書いてはいけない
   ——主催者を偽ることになる。協議会の催しでも、市が公式サイトで案内した
   ものはすぐ上の自動取得コーナーに出る。こちらは紙の回覧など、
   自動取得では拾えない経路で知った分を手で載せる場所。

   取組の名称は日本語以外の表示で data/headline_i18n.json の訳に、学校名は school_<言語> に
   置き換える（2026-09-14 ユーザー指示：見出しを原文のまま残さない）。 */
(function () {
  var container = document.getElementById('community-actions-container');
  if (!container) return;

  var _al = window.KomakiLang();
  var _at = {
    when:   {ja:'日時', en:'Date', pt:'Data', vi:'Thời gian', tl:'Petsa', es:'Fecha', zh:'日期', id:'Waktu', ko:'일시', ne:'मिति', tr:'Tarih', my:'ရက်စွဲ', ur:'تاریخ', th:'วันเวลา'},
    place:  {ja:'場所', en:'Place', pt:'Local', vi:'Địa điểm', tl:'Lugar', es:'Lugar', zh:'地点', id:'Tempat', ko:'장소', ne:'स्थान', tr:'Yer', my:'နေရာ', ur:'جگہ', th:'สถานที่'},
    source: {ja:'発信元', en:'Posted by', pt:'Divulgado por', vi:'Nguồn tin', tl:'Mula sa', es:'Publicado por', zh:'发布方', id:'Diposting oleh', ko:'게시 주체', ne:'प्रकाशक', tr:'Paylaşan', my:'တင်သူ', ur:'جاری کنندہ', th:'ผู้เผยแพร่'},
    venue:  {ja:'会場の案内', en:'Venue notice', pt:'Aviso do local', vi:'Thông báo của địa điểm', tl:'Anunsyo ng venue', es:'Aviso del lugar', zh:'场地公告', id:'Info tempat acara', ko:'행사장 안내', ne:'स्थलको सूचना', tr:'Mekân duyurusu', my:'ပွဲနေရာ၏ ကြေညာချက်', ur:'مقام کی اطلاع', th:'ประกาศของสถานที่'},
    ref:    {ja:'参考', en:'Reference', pt:'Referência', vi:'Tham khảo', tl:'Sanggunian', es:'Referencia', zh:'参考', id:'Rujukan', ko:'참고', ne:'सन्दर्भ', tr:'Referans', my:'ကိုးကား', ur:'حوالہ', th:'อ้างอิง'},
    citizen:{ja:'住民有志', en:'Resident-run', pt:'Iniciativa de moradores', vi:'Do người dân tổ chức', tl:'Mga residente ang nagpapatakbo', es:'Iniciativa vecinal', zh:'居民自发', id:'Inisiatif warga', ko:'주민 주도', ne:'बासिन्दा पहल', tr:'Bölge sakinleri girişimi', my:'ဒေသခံဦးဆောင်', ur:'مقامی رہائشیوں کے زیرِ انتظام', th:'จัดโดยผู้อยู่อาศัย'},
    facility:{ja:'児童館', en:'Children\'s centre', pt:'Centro infantil', vi:'Nhà thiếu nhi', tl:'Children\'s center', es:'Centro infantil', zh:'儿童馆', id:'Pusat anak', ko:'아동관', ne:'बाल केन्द्र', tr:'Çocuk merkezi', my:'ကလေးစင်တာ', ur:'بچوں کا مرکز', th:'ศูนย์เด็ก'},
    // こまき市民文化財団（プラネタリウム・公民館など）が案内する催し（2026-11-16 ユーザー指示。星を見る会）
    temple:{ja:'神社・仏閣', en:'Shrines & Temples', pt:'Santuários e templos', vi:'Đền chùa', tl:'Dambana at templo', es:'Santuarios y templos', zh:'神社・寺院', id:'Kuil', ko:'신사·사찰', ne:'मन्दिर तथा देवालय', tr:'Tapınaklar', my:'နတ်ကွန်းနှင့် ဘုရားကျောင်း', ur:'مزارات و مندر', th:'ศาลเจ้าและวัด'},
    foundation:{ja:'市民文化財団', en:'Citizens Cultural Foundation', pt:'Fundação Cultural dos Cidadãos', vi:'Quỹ Văn hóa Thị dân', tl:'Citizens Cultural Foundation', es:'Fundación Cultural Ciudadana', zh:'市民文化财团', id:'Yayasan Budaya Warga', ko:'시민문화재단', ne:'नागरिक सांस्कृतिक प्रतिष्ठान', tr:'Halk Kültür Vakfı', my:'ပြည်သူ့ယဉ်ကျေးမှုဖောင်ဒေးရှင်း', ur:'شہری ثقافتی فاؤنڈیشن', th:'มูลนิธิวัฒนธรรมพลเมือง'},
    council:{ja:'地域協議会', en:'Community council', pt:'Conselho comunitário', vi:'Hội đồng cộng đồng', tl:'Konseho ng komunidad', es:'Consejo comunitario', zh:'地区协议会', id:'Dewan komunitas', ko:'지역 협의회', ne:'सामुदायिक परिषद्', tr:'Bölge konseyi', my:'ဒေသဆိုင်ရာ ကောင်စီ', ur:'کمیونٹی کونسل', th:'สภาชุมชน'},
    tokadai_body:{ja:'桃花台を考える会（市民活動団体）が、市の東部まちづくり推進室との協働提案事業として開く催しです。',
             en:'Run by “桃花台を考える会”, a citizens’ group, as a joint proposal project with the city’s Eastern District Development Office.',
             pt:'Organizado pelo “桃花台を考える会”, um grupo de cidadãos, como projeto de proposta colaborativa com o Escritório de Desenvolvimento da Zona Leste da prefeitura.',
             vi:'Do nhóm công dân “桃花台を考える会” tổ chức, trong khuôn khổ dự án đề xuất hợp tác với Phòng Xúc tiến Phát triển khu vực phía Đông của thành phố.',
             tl:'Isinasagawa ng “桃花台を考える会”, isang grupo ng mamamayan, bilang collaborative proposal project kasama ang Eastern District Development Office ng lungsod.',
             es:'Lo organiza “桃花台を考える会”, un grupo ciudadano, como proyecto de propuesta colaborativa con la Oficina de Desarrollo de la Zona Este de la ciudad.',
             zh:'由市民活动团体“桃花台を考える会”作为与市东部城市建设推进室的协作提案事业举办的活动。',
             id:'Diselenggarakan oleh “桃花台を考える会”, kelompok warga, sebagai proyek usulan kolaboratif bersama Kantor Pembangunan Wilayah Timur kota.',
             ko:'시민 활동 단체 「桃花台を考える会」가 시의 동부 마을만들기 추진실과의 협동 제안 사업으로 여는 행사입니다.',
             ne:'नागरिक समूह “桃花台を考える会” ले नगरको पूर्वी क्षेत्र विकास कार्यालयसँगको सहकार्य प्रस्ताव परियोजनाका रूपमा गर्ने कार्यक्रम।',
             tr:'Bir vatandaş grubu olan “桃花台を考える会” tarafından, belediyenin Doğu Bölgesi Kalkınma Ofisi ile ortak öneri projesi olarak düzenlenir.',
             my:'ပြည်သူ့အဖွဲ့ “桃花台を考える会” က မြို့တော်၏ အရှေ့ပိုင်း မြို့ပြဖွံ့ဖြိုးရေးရုံးနှင့် ပူးပေါင်းအဆိုပြု စီမံကိန်းအဖြစ် ကျင်းပသည့် ပွဲ။', ur:'یہ تقریب شہری گروپ “桃花台を考える会” شہر کے مشرقی علاقے کی ترقی کے دفتر کے ساتھ مشترکہ تجویزی منصوبے کے طور پر منعقد کرتا ہے۔', th:'จัดโดยกลุ่มพลเมือง “桃花台を考える会” ในฐานะโครงการเสนอความร่วมมือกับสำนักงานพัฒนาเขตตะวันออกของเมือง'},
    tokadai_src:{ja:'小牧市 東部まちづくり推進室（協働提案事業）', en:'Komaki City Eastern District Development Office (joint proposal project)'},
    council_body:{ja:'地域協議会が開く催しです。市の地域協議会イベント案内に載っています。',
             en:'Held by a community council and listed in the city’s community council event guide.',
             pt:'Organizado por um conselho comunitário e divulgado no guia de eventos dos conselhos comunitários da prefeitura.',
             vi:'Do hội đồng cộng đồng tổ chức, được đăng trong mục giới thiệu sự kiện của các hội đồng cộng đồng trên trang của thành phố.',
             tl:'Isinasagawa ng isang konseho ng komunidad at nakalista sa gabay ng lungsod sa mga kaganapan ng mga konseho.',
             es:'Lo organiza un consejo comunitario y figura en la guía de eventos de los consejos comunitarios del municipio.',
             zh:'由地区协议会举办，刊登在市政府的地区协议会活动指南中。',
             id:'Diselenggarakan dewan komunitas dan tercantum di panduan acara dewan komunitas milik kota.',
             ko:'지역 협의회가 여는 행사로, 시의 지역 협의회 행사 안내에 실려 있습니다.',
             ne:'सामुदायिक परिषद्ले गर्ने कार्यक्रम, नगरको सामुदायिक परिषद् कार्यक्रम सूचनामा राखिएको।',
             tr:'Bir bölge konseyi tarafından düzenlenir ve belediyenin bölge konseyi etkinlik rehberinde yer alır.',
             my:'ဒေသဆိုင်ရာ ကောင်စီက ကျင်းပပြီး မြို့တော်၏ ဒေသဆိုင်ရာ ကောင်စီ ပွဲလမ်းသတင်းတွင် ဖော်ပြထားသည်။', ur:'یہ تقریب ایک کمیونٹی کونسل منعقد کرتی ہے اور شہر کی کمیونٹی کونسل تقریبات کی رہنمائی میں درج ہے۔', th:'จัดโดยสภาชุมชน และอยู่ในรายการกิจกรรมของสภาชุมชนของเมือง'},
    council_src:{ja:'小牧市 地域協議会イベント案内', en:'Komaki City community council event guide', pt:'Guia de eventos dos conselhos comunitários (prefeitura de Komaki)', vi:'Thông tin sự kiện hội đồng cộng đồng (TP Komaki)', tl:'Gabay sa kaganapan ng mga konseho (Lungsod ng Komaki)', es:'Guía de eventos de los consejos comunitarios (municipio de Komaki)', zh:'小牧市 地区协议会活动指南', id:'Panduan acara dewan komunitas (Kota Komaki)', ko:'고마키시 지역 협의회 행사 안내', ne:'कोमाकी नगर सामुदायिक परिषद् कार्यक्रम सूचना', tr:'Komaki Belediyesi bölge konseyi etkinlik rehberi', my:'Komaki မြို့ ဒေသဆိုင်ရာ ကောင်စီ ပွဲလမ်းသတင်း', ur:'کوماکی شہر، کمیونٹی کونسل تقریبات کی رہنمائی', th:'รายการกิจกรรมสภาชุมชน เมืองโคมากิ'},
    empty:  {ja:'現在、掲載されている取組はありません。', en:'Nothing is listed at the moment.', pt:'No momento não há nada publicado.', vi:'Hiện chưa có nội dung nào.', tl:'Wala pang nakalista sa ngayon.', es:'Por ahora no hay nada publicado.', zh:'目前没有刊登的活动。', id:'Saat ini belum ada yang ditampilkan.', ko:'현재 게시된 활동이 없습니다.', ne:'हाल कुनै गतिविधि राखिएको छैन।', tr:'Şu anda listelenen bir şey yok.', my:'လက်ရှိတွင် ဖော်ပြထားသည် မရှိပါ။', ur:'اس وقت کچھ درج نہیں۔', th:'ขณะนี้ยังไม่มีรายการ'},
    error:  {ja:'地域の取組を取得できませんでした。', en:'Could not load community efforts.', pt:'Não foi possível carregar.', vi:'Không tải được nội dung.', tl:'Hindi ma-load ang listahan.', es:'No se pudo cargar.', zh:'无法加载地区行动。', id:'Gagal memuat.', ko:'지역의 활동을 가져오지 못했습니다.', ne:'सामुदायिक गतिविधि लोड गर्न सकिएन।', tr:'Yüklenemedi.', my:'မဖွင့်နိုင်ပါ။', ur:'علاقے کی سرگرمیاں لوڈ نہیں ہو سکیں۔', th:'โหลดกิจกรรมในชุมชนไม่สำเร็จ'}
  };
  function at(k) { return _at[k][_al] || _at[k]['en'] || _at[k]['ja']; }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c];
    });
  }
  function pick(it, base) { return it[base + '_' + _al] || it[base + '_en'] || it[base + '_ja'] || ''; }

  // 終わった取組は落とす（当日は残す）
  function notPast(it) {
    if (!it.date) return true;
    var d = new Date();
    var today = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    return it.date >= today;
  }

  /* 桃花台を考える会の催し（2026-09-26 ユーザー指示）。data/tobu_actions.json（自動生成）のうち
     organizer 付きの催しをここに足す。市の欄からは TOBU ACTIONS が外している。
     発信元は市の東部まちづくりの索引（その催しを載せているのは市のページのため）。 */
  function fromTobu(t) {
    var it = {title_ja: t.title, date: t.date, badge: 'citizen', _placeHl: true,
              place_ja: t.place || '', date_note_ja: t.date_note || '',
              source_label: pick({x_ja: _at.tokadai_src.ja, x_en: _at.tokadai_src.en}, 'x'),
              source_url: t.url || window.KomakiTobuSourceUrl, title_url: t.url || ''};
    it['body_' + _al] = at('tokadai_body');
    if (_al !== 'ja' && t.date_note) it['date_note_' + _al] = window.KomakiJaWhen(t.date_note, _al, {iso: t.date});
    return it;
  }
  /* 東部地域の地域協議会の催し（2026-10-05 ユーザー指示）。data/community_events.json（自動生成）の
     shinooka かつ日付の読めたもの。発信元は市の地域協議会イベント案内だが、その索引ページへの
     リンクは community.html 限定の規則なので、この欄（index.html にも出る）からはサイト内の
     community.html#council-events（市の案内を並べた欄）へ張る。 */
  function fromCouncil(t) {
    var it = {title_ja: t.title, date: t.date, badge: 'council', _placeHl: true,
              place_ja: t.place || '', date_note_ja: t.date_note || '',
              source_label: at('council_src'),
              source_url: 'community.html#council-events', _internal: true, title_url: t.url || ''};
    it['body_' + _al] = at('council_body');
    if (_al !== 'ja' && t.date_note) it['date_note_' + _al] = window.KomakiJaWhen(t.date_note, _al, {iso: t.date});
    return it;
  }
  // 自動で足す催しは KomakiTokadaiEvents()（スケジュールと同じ元）から取る。終わったものは notPast が落とす。
  var tobuP = window.KomakiTokadaiEvents()
    .then(function (list) {
      // この欄に出すのは、協議会の催し（council）と桃花台を考える会の催し（tokadai）だけ。市の日程（都市計画・意見募集・
      // 東部まちづくり）は住民の取組ではないので、それぞれの節に任せる。種類が増えても混ざらないよう、出すものを名指しする
      return list.filter(function (x) { return x.src.kind === 'council' || x.src.kind === 'tokadai'; })
        .map(function (x) { return x.src.kind === 'council' ? fromCouncil(x.src) : fromTobu(x.src); });
    })
    .catch(function () { return []; });

  fetch('./data/community_actions.json')
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (data) {
      return tobuP.then(function (extra) {
        // 手で書いた項目と同じ催し（題名が一致）は足さない — 手書きが優先
        var mine = (data.actions || []).map(function (a) { return a.title_ja || ''; });
        extra = extra.filter(function (e) {
          return !window.KomakiTokadaiEvents.names(e.title_ja).some(function (n) { return mine.indexOf(n) !== -1; });
        });
        return {actions: (data.actions || []).concat(extra)};
      });
    })
    .then(function (data) {
      var items = (data.actions || []).filter(notPast);
      if (!items.length) { container.innerHTML = '<p class="school-empty">' + at('empty') + '</p>'; return; }
      return window.KomakiIcs.events().catch(function () { return {}; }).then(function (evs) {
      // 「📅 カレンダーに追加」（2026-10-24 ユーザー指示）。取組はすべてスケジュールにも載せる決まりなので、
      // スケジュールの同じ予定（期間 date_start〜date の中で名前が一致するもの）に結びつけ、UID をそろえる。
      // 見つからない取組（常設の取組など）には付けない。
      items.forEach(function (it) {
        if (it.date) it._ev = window.KomakiIcs.findEv(evs, it.date_start || it.date, it.date, it.title_ja);
      });
      // 日付のある催しを日付順に先へ、日付の無い常設の取組（児童館など）はそのあとに元の順で
      items.sort(function (a, b) {
        if (!a.date !== !b.date) return a.date ? -1 : 1;
        return (a.date || '').localeCompare(b.date || '');
      });

      container.innerHTML = '<ul class="action-list">' + items.map(function (it) {
        // 取組名は data/headline_i18n.json の訳に、学校名は school_<言語>（無ければ英語）に置き換える
        var rows = '';
        var when = pick(it, 'date_note');
        var place = pick(it, 'place');
        if (when)  rows += '<div class="action-row"><span class="action-label">' + at('when') + '</span>' + esc(when) + '</div>';
        // 自動取得の会場名（桃花台を考える会の催し）は見出しと同じく訳に置き換える
        if (place) rows += '<div class="action-row"><span class="action-label">' + at('place') + '</span>' +
                           (it._placeHl ? '<span data-hl="' + esc(place) + '">' + esc(place) + '</span>' : esc(place)) + '</div>';
        var body = pick(it, 'body');
        var src = it.source_url
          ? (it._internal
              ? '<a href="' + esc(window.KomakiSafeUrl(it.source_url)) + '">' + esc(it.source_label || it.source_url) + '</a>'
              : '<a href="' + esc(window.KomakiSafeUrl(it.source_url)) + '" target="_blank" rel="noopener">' + esc(it.source_label || it.source_url) + '</a>')
          : esc(it.source_label || '');
        // 任意の「参考」行。発信元（主催者自身の発信）とは別に、
        // 本文で触れた事実の出どころを1本だけ示す枠（2026-09-24 ユーザー指示で追加）。
        // 発信元の行とまとめないこと — 主催者の発信と第三者の公表は別物。
        var ref = it.ref_url
          ? '<div class="action-source">' + at('ref') + '：<a href="' + esc(window.KomakiSafeUrl(it.ref_url)) + '" target="_blank" rel="noopener">' +
            esc(pick(it, 'ref_label') || it.ref_url) + '</a></div>'
          : '';
        // 任意の「会場の案内」行。会場になる施設自身の告知ページ（2026-09-27 追加）。
        // 主催者でも事実の出どころでもないので、発信元・参考とは別の行にする。
        var venue = it.venue_url
          ? '<div class="action-source">' + at('venue') + '：<a href="' + esc(window.KomakiSafeUrl(it.venue_url)) + '" target="_blank" rel="noopener">' +
            esc(pick(it, 'venue_label') || it.venue_url) + '</a></div>'
          : '';
        // data-countdown は DATE COUNTDOWN が「あと◯日」の札を付ける日。複数日の催しは
        // date が最終日（掲載期限）なので、始まる日 date_start があればそちらまでを数える。
        return '<li class="action-item"' + (it.date ? ' data-countdown="' + esc(it.date_start || it.date) + '"' : ' data-standing="1"') +
                 (it._ev ? ' data-ev="' + esc(it._ev) + '"' : '') + '>' +
                 '<div class="action-head">' +
                   window.KomakiTitleLink('action-title', it.title_ja || '', it.title_url || (it._internal ? '' : it.source_url)) +
                   '<span class="action-badge">' + at(it.badge === 'council' || it.badge === 'facility' || it.badge === 'foundation' || it.badge === 'temple' ? it.badge : 'citizen') + '</span>' +
                 '</div>' +
                 '<div class="action-school">' + esc(pick(it, 'school')) + '</div>' +
                 rows +
                 (body ? '<p class="action-body">' + esc(body) + '</p>' : '') +
                 '<div class="action-source">' + at('source') + '：' + src + '</div>' +
                 venue +
                 ref +
               '</li>';
      }).join('') + '</ul>';
      window.KomakiHeadline.apply(container);   // 取組名を表示言語に
      window.KomakiIcs.attach(container);
      });
    })
    .catch(function () {
      container.innerHTML = '<p class="official-news-error">' + at('error') + '</p>';
    });

  /* これまでの地域の催し（community.html#past-events、2026-12-14 ユーザー指示）。終わった催しの記録を
     新しい順に出す。data/community_history.json は .github/scripts/build_community_history.py の生成物で、
     一度載せたものは消さない。個別ページ（events/*.html）のある催しは名前からそこへ。自動で載った
     地域協議会の催しは市のページが消えるので、リンクを張らず日時と会場だけを残す。 */
  var past = document.getElementById('past-events');
  if (!past) return;
  // 記録なので年から出す（KomakiDayLabel はトップの帯のもので、今年の年を省く）
  function pastDay(iso) {
    var q = iso.split('-'), d = new Date(+q[0], +q[1] - 1, +q[2]);
    if (_al === 'ja') return +q[0] + '年' + +q[1] + '月' + +q[2] + '日（' + '日月火水木金土'.charAt(d.getDay()) + '）';
    try {
      return new Intl.DateTimeFormat({en: 'en-US', pt: 'pt-BR', es: 'es-419', tl: 'fil', zh: 'zh-CN', th: 'th-TH-u-ca-gregory'}[_al] || [_al, 'en-US'],
        {year: 'numeric', month: 'short', day: 'numeric', weekday: 'short'}).format(d);
    } catch (e) { return iso; }
  }
  fetch('./data/community_history.json')
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (data) {
      var items = (data.items || []).filter(function (it) { return it.date && !notPast(it); });
      if (!items.length) return;
      items.sort(function (a, b) { return b.start.localeCompare(a.start) || b.date.localeCompare(a.date); });
      past.querySelector('.past-ev-list').innerHTML = items.map(function (it) {
        var name = (it.names && (it.names[_al] || it.names.en)) || it.title;
        var page = /^events\/[\d-]+\.html$/.test(it.page || '') ? it.page : '';
        var hl = it.page ? '' : ' data-hl="' + esc(it.title) + '"';   // 自動で載った催しの名前は見出しの訳で
        var when = pastDay(it.start) + (it.date !== it.start ? (_al === 'ja' ? '〜' : ' – ') + pastDay(it.date) : '');
        var time = it.when ? window.KomakiJaWhen(it.when, _al, {timeOnly: true, iso: it.date}) : '';
        if (time && _al === 'ja') time = time.replace(/^.*?日\s*(?:[（(][^）)]*[）)])?\s*/, '');   // 日付は左に出ている
        return '<li class="past-ev">' +
                 '<time class="past-ev-date" datetime="' + esc(it.start) + '">' + esc(when) + '</time>' +
                 '<span class="past-ev-body">' +
                   (page ? '<a class="past-ev-name" href="' + page + '">' + esc(name) + '</a>'
                         : '<span class="past-ev-name"' + hl + '>' + esc(name) + '</span>') +
                   ' <span class="action-badge">' + at(_at[it.badge] ? it.badge : 'citizen') + '</span>' +
                   (it.place || time ? '<span class="past-ev-place">' + esc(time) + (time && it.place ? ' ・ ' : '') +
                     (it.place ? '<span data-hl="' + esc(it.place) + '">' + esc(it.place) + '</span>' : '') + '</span>' : '') +
                 '</span></li>';
      }).join('');
      past.querySelector('.update-month-n').textContent = items.length;
      past.hidden = false;
      window.KomakiHeadline.apply(past);
      // 終わった催しのページの「これまでの地域の催しを見る」から来たとき：開いてから、上の一覧が描き終わるのを待って合わせる
      function land() {
        if (location.hash !== '#past-events') return;
        past.open = true;
        [0, 500, 1500].forEach(function (ms) { setTimeout(function () { past.scrollIntoView({block: 'start'}); }, ms); });
      }
      land();
      window.addEventListener('hashchange', land);
    })
    .catch(function () { /* 読めなければ欄ごと出さない */ });
})();

/* ===== TOBU ACTIONS（「地域の取組」欄の中の「東部まちづくりの動き」）=====
   2026-09-13 追加（ユーザー指示）。市の東部まちづくり推進室が公表している
   東部地域の取組を、住民有志の取組のすぐ下に出す。data/tobu_actions.json は
   .github/scripts/build_tobu_actions.py が毎日の取得結果から組み立てる生成物で、
   手編集しない（自動更新パイプラインの ALLOWED にも入れない）。

   【住民有志の取組とは見出しを分ける】上は住民自身が始めたもの、ここは市の部署が
   公表したもの。同じ一覧に混ぜると「誰が出している情報か」が消えるので、見出しは分ける。
   ただし**行の形は住民有志の取組（.action-item）と同じカードにそろえてある**
   （2026-09-20 ユーザー指示。欄が続いて見えるようにするため）。出どころの違いは
   「市公式」の札・カード左帯の色（市公式は緑、住民有志は黄）・最後の出典行で示す。
   この3つは外さないこと。

   【これからの催しを先に出す】参加できるものが先、済んだ動きが後。載せるのは
   直近2か月ぶん（絞り込みは build_tobu_actions.py 側。これからの催しは日付が
   未来なので必ず残る）。

   【出典だけリンクする】市サイトへのリンクは許可された索引ページのみ
   （CLAUDE.md／auto_gates.py check 6）。2026-09-13 に東部まちづくりの索引が
   許可されたので、出典の行だけそこへリンクする。URL をこのファイルに置いてあるのは、
   ゲートの検査対象（js/*.js）に入れて機械で守らせるため — JSON 側に持たせると
   検査をすり抜ける。個々の記事ページは許可されていないので項目にリンクは張らない。

   取組の名称・会場名は日本語以外の表示で data/headline_i18n.json の訳に置き換える
   （2026-09-14 ユーザー指示：見出しを原文のまま残さない）。 */
(function () {
  var container = document.getElementById('tobu-actions-container');
  if (!container) return;

  var SOURCE_URL = window.KomakiTobuSourceUrl;

  var _tl = window.KomakiLang();
  var _tt = {
    badge:   {ja:'市公式', en:'City official', pt:'Oficial da cidade', vi:'Chính quyền thành phố', tl:'Opisyal ng lungsod', es:'Oficial municipal', zh:'市官方', id:'Resmi kota', ko:'시 공식', ne:'नगर आधिकारिक', tr:'Belediye resmî', my:'မြို့တော် တရားဝင်', ur:'شہر کی سرکاری', th:'ทางการของเมือง'},
    source:  {ja:'出典', en:'Source', pt:'Fonte', vi:'Nguồn', tl:'Pinagkunan', es:'Fuente', zh:'出处', id:'Sumber', ko:'출처', ne:'स्रोत', tr:'Kaynak', my:'ရင်းမြစ်', ur:'ماخذ', th:'แหล่งที่มา'},
    upcoming:{ja:'これからの催し', en:'Coming up', pt:'Próximos eventos', vi:'Sắp diễn ra', tl:'Nalalapit na kaganapan', es:'Próximos actos', zh:'即将举办', ko:'다가오는 행사', ne:'आउँदा कार्यक्रम', tr:'Yaklaşan etkinlikler', id:'Akan datang', my:'လာမည့် ပွဲများ', ur:'آنے والی', th:'เร็ว ๆ นี้'},
    recent:  {ja:'最近の動き', en:'Recently', pt:'Recentemente', vi:'Gần đây', tl:'Kamakailan', es:'Recientemente', zh:'最近的动态', id:'Belakangan ini', ko:'최근 소식', ne:'पछिल्ला गतिविधि', tr:'Son gelişmeler', my:'မကြာသေးမီက', ur:'حال ہی میں', th:'ล่าสุด'},
    when:    {ja:'日時', en:'Date', pt:'Data', vi:'Thời gian', tl:'Petsa', es:'Fecha', zh:'日期', id:'Waktu', ko:'일시', ne:'मिति', tr:'Tarih', my:'ရက်စွဲ', ur:'تاریخ', th:'วันเวลา'},
    place:   {ja:'場所', en:'Place', pt:'Local', vi:'Địa điểm', tl:'Lugar', es:'Lugar', zh:'地点', id:'Tempat', ko:'장소', ne:'स्थान', tr:'Yer', my:'နေရာ', ur:'جگہ', th:'สถานที่'},
    empty:   {ja:'この2か月に新しい動きはありませんでした。', en:'Nothing new in the last two months.', pt:'Nada novo nos últimos dois meses.', vi:'Không có gì mới trong hai tháng qua.', tl:'Walang bago sa nakalipas na dalawang buwan.', es:'Nada nuevo en los últimos dos meses.', zh:'最近两个月没有新的动态。', id:'Tidak ada yang baru dalam dua bulan terakhir.', ko:'최근 두 달 사이에 새로운 소식은 없었습니다.', ne:'पछिल्लो दुई महिनामा नयाँ केही भएन।', tr:'Son iki ayda yeni bir şey yok.', my:'လွန်ခဲ့သော နှစ်လအတွင်း အသစ်မရှိပါ။', ur:'پچھلے دو مہینوں میں کچھ نیا نہیں۔', th:'ไม่มีอะไรใหม่ในช่วงสองเดือนที่ผ่านมา'},
    error:   {ja:'東部まちづくりの動きを取得できませんでした。', en:'Could not load the eastern district updates.', pt:'Não foi possível carregar.', vi:'Không tải được nội dung.', tl:'Hindi ma-load ang listahan.', es:'No se pudo cargar.', zh:'无法加载东部城市建设的动态。', id:'Gagal memuat.', ko:'동부 마을만들기 소식을 가져오지 못했습니다.', ne:'पूर्वी क्षेत्र विकासको जानकारी लोड गर्न सकिएन।', tr:'Yüklenemedi.', my:'မဖွင့်နိုင်ပါ။', ur:'مشرقی علاقے کی تازہ معلومات لوڈ نہیں ہو سکیں۔', th:'โหลดข้อมูลอัปเดตของเขตตะวันออกไม่สำเร็จ'}
  };
  function tt(k) { return _tt[k][_tl] || _tt[k]['en'] || _tt[k]['ja']; }

  // 「どのページから拾ったか」の分類名。市のページ群の名前で、数が限られた固定の語なので、
  // 表示言語に直す。知らない分類名（市がページ群を増やしたとき）だけは、ここに足すまで原文で出る。
  var _from = {
    '協働提案事業': {en:'Collaborative proposal project', pt:'Projeto de proposta colaborativa', vi:'Dự án đề xuất hợp tác', tl:'Collaborative proposal project', es:'Proyecto de propuesta colaborativa', zh:'协作提案事业', id:'Proyek usulan kolaboratif', ko:'협동 제안 사업', ne:'सहकार्य प्रस्ताव परियोजना', tr:'Ortak öneri projesi', my:'ပူးပေါင်းအဆိုပြု စီမံကိန်း', ur:'مشترکہ تجویزی منصوبہ', th:'โครงการเสนอความร่วมมือ'},
    '東部地域トライアル活動': {en:'Eastern district trial activity', pt:'Atividade-piloto da zona leste', vi:'Hoạt động thử nghiệm khu vực phía đông', tl:'Trial na aktibidad sa silangang distrito', es:'Actividad piloto de la zona este', zh:'东部地区试行活动', id:'Kegiatan uji coba wilayah timur', ko:'동부 지역 시범 활동', ne:'पूर्वी क्षेत्र परीक्षण गतिविधि', tr:'Doğu bölgesi deneme etkinliği', my:'အရှေ့ပိုင်းဒေသ စမ်းသပ်လှုပ်ရှားမှု', ur:'مشرقی علاقے کی آزمائشی سرگرمی', th:'กิจกรรมทดลองเขตตะวันออก'},
    'オープンファクトリー': {en:'Open factory', pt:'Fábrica aberta', vi:'Nhà máy mở cửa', tl:'Open factory', es:'Fábrica abierta', zh:'开放工厂', id:'Pabrik terbuka', ko:'오픈 팩토리', ne:'खुला कारखाना', tr:'Açık fabrika', my:'စက်ရုံ ဖွင့်လှစ်ပြသပွဲ', ur:'کھلی فیکٹری', th:'โรงงานเปิดบ้าน'},
    '東部まちづくり': {en:'Eastern district development', pt:'Desenvolvimento da zona leste', vi:'Phát triển khu vực phía đông', tl:'Pagpapaunlad ng silangang distrito', es:'Desarrollo de la zona este', zh:'东部城市建设', id:'Pembangunan wilayah timur', ko:'동부 마을만들기', ne:'पूर्वी क्षेत्रको विकास', tr:'Doğu bölgesi kalkınması', my:'အရှေ့ပိုင်း မြို့ပြဖွံ့ဖြိုးရေး', ur:'مشرقی علاقے کی ترقی', th:'การพัฒนาเขตตะวันออก'},
    '東部まちづくりニュース': {en:'Eastern District Development News', pt:'Notícias do desenvolvimento da zona leste', vi:'Bản tin phát triển khu vực phía đông', tl:'Balita sa pagpapaunlad ng silangang distrito', es:'Noticias del desarrollo de la zona este', zh:'东部城市建设新闻', id:'Berita pembangunan wilayah timur', ko:'동부 마을만들기 소식', ne:'पूर्वी क्षेत्र विकास समाचार', tr:'Doğu bölgesi kalkınma haberleri', my:'အရှေ့ပိုင်း မြို့ပြဖွံ့ဖြိုးရေး သတင်း', ur:'مشرقی علاقے کی ترقی کی خبریں', th:'ข่าวการพัฒนาเขตตะวันออก'},
    '東部まちづくり審議会': {en:'Eastern District Development Council', pt:'Conselho de desenvolvimento da zona leste', vi:'Hội đồng thẩm định phát triển khu vực phía đông', tl:'Konseho sa pagpapaunlad ng silangang distrito', es:'Consejo de desarrollo de la zona este', zh:'东部城市建设审议会', id:'Dewan pembangunan wilayah timur', ko:'동부 마을만들기 심의회', ne:'पूर्वी क्षेत्र विकास परिषद्', tr:'Doğu bölgesi kalkınma kurulu', my:'အရှေ့ပိုင်း မြို့ပြဖွံ့ဖြိုးရေး ကောင်စီ', ur:'مشرقی علاقے کی ترقیاتی کونسل', th:'สภาการพัฒนาเขตตะวันออก'}
  };
  var _fy = {en:'FY', pt:'ano fiscal ', vi:'năm tài chính ', tl:'FY', es:'ejercicio ', zh:'', id:'TA ', ko:'', ne:'आ.व. ', tr:'mali yıl ', my:'ဘဏ္ဍာနှစ် ', ur:'مالی سال ', th:'ปีงบประมาณ '};
  function fromLabel(s) {
    if (!s || _tl === 'ja') return s || '';
    var fy = '', base = s;
    var m = /^令和(\d+)年度\s*(.+)$/.exec(s);
    if (m) { fy = String(2018 + (+m[1])); base = m[2]; }
    var tr = _from[base] && (_from[base][_tl] || _from[base].en);
    if (!tr) return s;
    if (fy) tr += _tl === 'zh' ? '（' + fy + '年度）'
                : _tl === 'ko' ? ' (' + fy + '년도)'
                : ' (' + (_fy[_tl] || 'FY') + fy + ')';
    return tr;
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c];
    });
  }
  // 日付は表示言語の書式に直す（見出しは apply で訳に置き換える）
  function fmtDate(iso) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || '')) return iso || '';
    var d = new Date(iso + 'T00:00:00');
    if (isNaN(d)) return iso;
    return d.toLocaleDateString(_tl === 'ja' ? 'ja-JP' : _tl === 'th' ? 'th-TH-u-ca-gregory' : [_tl, 'en-US'],
      {year: 'numeric', month: _tl === 'ja' ? 'long' : 'short', day: 'numeric'});
  }
  function todayIso() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  var MAX_UPCOMING = 3;
  var MAX_RECENT = 3;   // 最近の動きは3件まで（2026-10-05 ユーザー指示）

  function row(it) {
    // 開催日が分かる催しは「日時」欄に市の原文（例: 令和8年11月15日(日曜日)14時から）を添える。
    var extra = '';
    // 日本語以外では日付を左の欄で出しているので、ここは時刻だけに組み直す（読めなければ原文）。
    var note = it.date_note ? window.KomakiJaWhen(it.date_note, _tl, {timeOnly: true}) : '';
    // 行の形は住民有志の取組（.action-row＋.action-label）にそろえてある（2026-09-20 ユーザー指示）。
    // 出どころの違いは、札（市公式）と左帯の色、そして最後の出典行で示す。
    if (note)         extra += '<span class="tobu-from"><span class="tobu-label">' + tt('when') + '</span>' + esc(note) + '</span>';
    if (it.place)     extra += '<span class="tobu-from"><span class="tobu-label">' + tt('place') + '</span><span data-hl="' + esc(it.place) + '">' + esc(it.place) + '</span></span>';
    // 分類名（協働提案事業など）にはラベルが無いので、値の位置だけラベル幅ぶん下げてそろえる
    if (it.from)      extra += '<span class="tobu-from tobu-from--tag">' + esc(fromLabel(it.from)) + '</span>';
    return '<li class="tobu-item" data-date="' + esc(it.date || '') + '"' +
           (it.kind === 'event' && it.date ? ' data-countdown="' + esc(it.date) + '"' : '') + '>' +
             '<div class="tobu-head">' +
               '<span class="tobu-date">' + esc(fmtDate(it.date)) + '</span>' +
               window.KomakiTitleLink('tobu-title', it.title || '', it.url) +
               '<span class="ce-badge">' + tt('badge') + '</span>' +
             '</div>' + extra +
           '</li>';
  }

  fetch('./data/tobu_actions.json')
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (data) {
      // 桃花台を考える会の催し（organizer 付き）は住民側の「地域の取組」に出すので、ここでは外す
      var all = (data.items || []).filter(function (it) { return !it.organizer; });
      var today = todayIso();
      var up = all.filter(function (it) { return it.kind === 'event' && (it.date || '') >= today; }).slice(0, MAX_UPCOMING);
      var rest = all.filter(function (it) { return up.indexOf(it) === -1; }).slice(0, MAX_RECENT);
      if (!up.length && !rest.length) { container.innerHTML = '<p class="school-empty">' + tt('empty') + '</p>'; return; }

      var html = '';
      if (up.length) {
        html += '<div class="tobu-group-h">' + tt('upcoming') + '</div>' +
                '<ul class="tobu-list">' + up.map(row).join('') + '</ul>';
      }
      if (rest.length) {
        html += '<div class="tobu-group-h">' + tt('recent') + '</div>' +
                '<ul class="tobu-list">' + rest.map(row).join('') + '</ul>';
      }
      html += '<div class="tobu-source">' + tt('source') + ((_tl === 'ja' || _tl === 'zh') ? '：' : ': ') +
              '<a href="' + SOURCE_URL + '" target="_blank" rel="noopener">' +
              esc(data.source_label || '') + '</a></div>';
      container.innerHTML = html;
      window.KomakiHeadline.apply(container);   // 取組の名称・会場名を表示言語に
      // これからの催しに「📅 カレンダーに追加」（2026-10-24 ユーザー指示）。市の東部まちづくりの催しは
      // スケジュールに載らないので、単独の予定として書き出す（UID は題名と日付から作る）。
      container.querySelectorAll('.tobu-list:first-of-type .tobu-item').forEach(function (li, i) {
        var it = up[i];
        if (!it || !it.date) return;
        window.KomakiIcs.addButton(li, function (lang, map) {
          return {uid: window.KomakiIcs.councilUid(it.title || '', it.date).replace(/^council-/, 'tobu-'),
                  date: it.date,
                  times: window.KomakiJaWhen.times(it.date_note || ''),
                  summary: window.KomakiHeadline.text(map, it.title || ''),
                  description: window.KomakiIcs.str('desc') + (it.date_note ? '\n' + it.date_note : ''),
                  location: it.place ? window.KomakiHeadline.text(map, it.place) : '',
                  url: SOURCE_URL};
        }, 'komaki-tobu-' + it.date + '.ics');
      });
    })
    .catch(function () {
      container.innerHTML = '<p class="official-news-error">' + tt('error') + '</p>';
    });
})();

/* ===== TOSHIKEIKAKU EAST（community.html#toshikeikaku「都市計画の動き（東部地域）」。2026-11-07 に analysis.html から移した）=====
   2026-10-17 追加（ユーザー指示）。市の都市計画課の配下（審議会・地区計画・公聴会・告示など）
   のうち、題名か本文に東部の地名があるページを、更新日の新しい順に5件出す。
   data/toshikeikaku_east.json は .github/scripts/build_toshikeikaku.py が毎日の取得結果から
   組み立てる生成物で、手編集しない（自動更新パイプラインの ALLOWED にも入れない）。

   【事実の欄】並べるのは市が掲載したページの題名と
   更新日だけで、当サイトの見方（🔎・💡）は書かない。札（市公式）・左帯の色・出典行は
   東部まちづくりの動き（TOBU ACTIONS）と同じ形で、外さないこと。

   【出典だけリンクする】市サイトへのリンクは許可された索引ページのみ
   （CLAUDE.md／auto_gates.py check 6）。2026-10-17 に都市計画課の索引が許可されたので、
   出典の行だけそこへリンクする。URL をこのファイルに置くのはゲートの検査対象に入れるため。
   増やすときは CLAUDE.md・CONTRIBUTING.txt 規則1・README.md・auto_gates.py を同時に直すこと。

   題名と「該当した地名」は日本語以外の表示で data/headline_i18n.json の訳に置き換える。 */
(function () {
  var container = document.getElementById('toshikeikaku-container');
  if (!container) return;

  var SOURCE_URL = 'https://www.city.komaki.aichi.jp/admin/soshiki/toshiseisakubu/toshikeikaku/1/index.html';
  var NEW_DAYS = 14;   // この日数以内に更新されたものに「新着」

  var _tl = window.KomakiLang();
  var _tt = {
    badge:  {ja:'市公式', en:'City official', pt:'Oficial da cidade', vi:'Chính quyền thành phố', tl:'Opisyal ng lungsod', es:'Oficial municipal', zh:'市官方', id:'Resmi kota', ko:'시 공식', ne:'नगर आधिकारिक', tr:'Belediye resmî', my:'မြို့တော် တရားဝင်', ur:'شہر کی سرکاری', th:'ทางการของเมือง'},
    fresh:  {ja:'新着', en:'NEW', pt:'NOVO', vi:'MỚI', tl:'BAGO', es:'NUEVO', zh:'最新', id:'BARU', ko:'새 글', ne:'नयाँ', tr:'YENİ', my:'အသစ်', ur:'نیا', th:'ใหม่'},
    updated:{ja:'更新', en:'Updated', pt:'Atualizado', vi:'Cập nhật', tl:'Na-update', es:'Actualizado', zh:'更新', id:'Diperbarui', ko:'갱신', ne:'अद्यावधिक', tr:'Güncellendi', my:'အပ်ဒိတ်', ur:'تازہ کاری', th:'อัปเดต'},
    hits:   {ja:'地名', en:'Places', pt:'Locais', vi:'Địa danh', tl:'Lugar', es:'Lugares', zh:'地名', id:'Tempat', ko:'지명', ne:'स्थान', tr:'Yerler', my:'နေရာ', ur:'مقامات', th:'พื้นที่'},
    source: {ja:'出典', en:'Source', pt:'Fonte', vi:'Nguồn', tl:'Pinagkunan', es:'Fuente', zh:'来源', id:'Sumber', ko:'출처', ne:'स्रोत', tr:'Kaynak', my:'ရင်းမြစ်', ur:'ماخذ', th:'แหล่งที่มา'},
    empty:  {ja:'いま、東部地域に関係する掲載は見つかっていません。', en:'No pages related to the eastern district are listed at the moment.', pt:'No momento, não há páginas relacionadas à zona leste.', vi:'Hiện chưa có trang nào liên quan đến khu vực phía đông.', tl:'Wala pang pahinang may kinalaman sa silangang distrito sa ngayon.', es:'Por ahora no hay páginas relacionadas con la zona este.', zh:'目前没有与东部地区相关的内容。', id:'Saat ini belum ada halaman terkait wilayah timur.', ko:'지금은 동부 지역과 관련된 게시물이 없습니다.', ne:'अहिले पूर्वी क्षेत्रसँग सम्बन्धित कुनै पृष्ठ छैन।', tr:'Şu anda doğu bölgesiyle ilgili bir sayfa yok.', my:'ယခု အရှေ့ပိုင်းဒေသနှင့် သက်ဆိုင်သော စာမျက်နှာ မရှိသေးပါ။', ur:'اس وقت مشرقی علاقے سے متعلق کوئی صفحہ درج نہیں۔', th:'ขณะนี้ไม่มีหน้าที่เกี่ยวกับเขตตะวันออกในรายการ'},
    error:  {ja:'都市計画の動きを取得できませんでした。', en:'Could not load the city planning updates.', pt:'Não foi possível carregar.', vi:'Không tải được nội dung.', tl:'Hindi ma-load ang listahan.', es:'No se pudo cargar.', zh:'无法加载城市规划的动态。', id:'Gagal memuat.', ko:'도시계획 소식을 가져오지 못했습니다.', ne:'सहरी योजनाको जानकारी लोड गर्न सकिएन।', tr:'Yüklenemedi.', my:'မဖွင့်နိုင်ပါ။', ur:'شہری منصوبہ بندی کی تازہ معلومات لوڈ نہیں ہو سکیں۔', th:'โหลดข้อมูลอัปเดตด้านผังเมืองไม่สำเร็จ'}
  };
  // 種類（build_toshikeikaku.py の KINDS が所属の索引から決める）
  var _kind = {
    notice:   {ja:'告示', en:'Public notice', pt:'Aviso público', vi:'Công bố', tl:'Pampublikong abiso', es:'Aviso público', zh:'公告', id:'Pengumuman resmi', ko:'고시', ne:'सार्वजनिक सूचना', tr:'Resmî ilan', my:'ကြေညာချက်', ur:'سرکاری اعلان', th:'ประกาศ'},
    hearing:  {ja:'公聴会', en:'Public hearing', pt:'Audiência pública', vi:'Phiên điều trần công khai', tl:'Pampublikong pagdinig', es:'Audiencia pública', zh:'听证会', id:'Dengar pendapat publik', ko:'공청회', ne:'सार्वजनिक सुनुवाइ', tr:'Kamu dinlemesi', my:'အများပြည်သူ ကြားနာပွဲ', ur:'عوامی سماعت', th:'การรับฟังความคิดเห็นสาธารณะ'},
    pubcom:   {ja:'パブリックコメント', en:'Public comment', pt:'Consulta pública', vi:'Lấy ý kiến công chúng', tl:'Pampublikong komento', es:'Consulta pública', zh:'公众意见征集', id:'Konsultasi publik', ko:'퍼블릭 코멘트', ne:'सार्वजनिक टिप्पणी', tr:'Kamuoyu görüşü', my:'အများပြည်သူ အကြံပြုချက်', ur:'عوامی رائے', th:'การรับฟังความคิดเห็น'},
    meeting:  {ja:'審議会・会議', en:'Councils and meetings', pt:'Conselhos e reuniões', vi:'Hội đồng và cuộc họp', tl:'Konseho at pulong', es:'Consejos y reuniones', zh:'审议会・会议', id:'Dewan dan rapat', ko:'심의회・회의', ne:'परिषद् र बैठक', tr:'Kurullar ve toplantılar', my:'ကောင်စီနှင့် အစည်းအဝေး', ur:'کونسلیں اور اجلاس', th:'คณะกรรมการและการประชุม'},
    landuse:  {ja:'土地利用・地区計画', en:'Land use and district plans', pt:'Uso do solo e planos distritais', vi:'Sử dụng đất và quy hoạch khu vực', tl:'Paggamit ng lupa at plano ng distrito', es:'Uso del suelo y planes de distrito', zh:'土地利用・地区规划', id:'Tata guna lahan dan rencana kawasan', ko:'토지이용・지구계획', ne:'भू-उपयोग र क्षेत्र योजना', tr:'Arazi kullanımı ve bölge planları', my:'မြေအသုံးချမှုနှင့် ဒေသစီမံကိန်း', ur:'زمین کا استعمال اور ضلعی منصوبے', th:'การใช้ที่ดินและแผนระดับย่าน'},
    plan:     {ja:'都市計画の方針', en:'City planning policy', pt:'Política de planejamento urbano', vi:'Định hướng quy hoạch đô thị', tl:'Patakaran sa pagpaplano ng lungsod', es:'Política de planificación urbana', zh:'城市规划方针', id:'Kebijakan perencanaan kota', ko:'도시계획 방침', ne:'सहरी योजना नीति', tr:'Kent planlama politikası', my:'မြို့ပြစီမံကိန်း မူဝါဒ', ur:'شہری منصوبہ بندی کی پالیسی', th:'นโยบายผังเมือง'},
    landscape:{ja:'景観・屋外広告物', en:'Townscape and outdoor ads', pt:'Paisagem urbana e anúncios', vi:'Cảnh quan và quảng cáo ngoài trời', tl:'Tanawin at panlabas na anunsiyo', es:'Paisaje urbano y anuncios', zh:'景观・户外广告', id:'Lanskap dan iklan luar ruang', ko:'경관・옥외광고물', ne:'सहरी दृश्य र बाहिरी विज्ञापन', tr:'Kent görünümü ve açık hava reklamları', my:'မြို့ရှုခင်းနှင့် ပြင်ပကြော်ငြာ', ur:'شہری منظر اور بیرونی اشتہارات', th:'ภูมิทัศน์เมืองและป้ายโฆษณา'},
    other:    {ja:'都市計画', en:'City planning', pt:'Planejamento urbano', vi:'Quy hoạch đô thị', tl:'Pagpaplano ng lungsod', es:'Planificación urbana', zh:'城市规划', id:'Perencanaan kota', ko:'도시계획', ne:'सहरी योजना', tr:'Kent planlaması', my:'မြို့ပြစီမံကိန်း', ur:'شہری منصوبہ بندی', th:'ผังเมือง'}
  };
  function pick(d) { return d[_tl] || d.en || d.ja; }
  function tt(k) { return pick(_tt[k]); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c];
    });
  }
  function fmtDate(iso) {
    var d = new Date(iso + 'T00:00:00');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || '') || isNaN(d)) return iso || '';
    return d.toLocaleDateString(_tl === 'ja' ? 'ja-JP' : (_tl === 'es' ? 'es-419' : _tl === 'th' ? 'th-TH-u-ca-gregory' : [_tl, 'en-US']),
      {year: 'numeric', month: _tl === 'ja' ? 'long' : 'short', day: 'numeric'});
  }
  function isFresh(iso) {
    var d = new Date(iso + 'T00:00:00');
    return !isNaN(d) && (Date.now() - d.getTime()) / 864e5 <= NEW_DAYS;
  }
  var sep = (_tl === 'ja' || _tl === 'zh') ? '、' : ', ';

  function row(it) {
    var hits = (it.hits || []).map(function (h) {
      return '<span data-hl="' + esc(h) + '">' + esc(h) + '</span>';
    }).join(sep);
    return '<li class="tobu-item" data-date="' + esc(it.updated_at || '') + '">' +
             '<div class="tobu-head">' +
               '<span class="tobu-date">' + tt('updated') + ' ' + esc(fmtDate(it.updated_at)) + '</span>' +
               window.KomakiTitleLink('tobu-title', it.title || '', it.url) +
               '<span class="ce-badge">' + tt('badge') + '</span>' +
               (isFresh(it.updated_at) ? '<span class="school-badge school-badge--new">' + tt('fresh') + '</span>' : '') +
             '</div>' +
             (hits ? '<span class="tobu-from"><span class="tobu-label">' + tt('hits') + '</span>' + hits + '</span>' : '') +
             '<span class="tobu-from tobu-from--tag">' + esc(pick(_kind[it.kind] || _kind.other)) + '</span>' +
           '</li>';
  }

  fetch('./data/toshikeikaku_east.json')
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (data) {
      var items = data.items || [];
      var html = items.length
        ? '<ul class="tobu-list">' + items.map(row).join('') + '</ul>'
        : '<p class="school-empty">' + tt('empty') + '</p>';
      html += '<div class="tobu-source">' + tt('source') + ((_tl === 'ja' || _tl === 'zh') ? '：' : ': ') +
              '<a href="' + SOURCE_URL + '" target="_blank" rel="noopener">' +
              esc(data.source_label || '') + '</a></div>';
      container.innerHTML = html;
      window.KomakiHeadline.apply(container);   // 題名・地名を表示言語に
    })
    .catch(function () {
      container.innerHTML = '<p class="official-news-error">' + tt('error') + '</p>';
    });
})();

/* ===== PUBCOM（community.html#pubcom「パブリックコメント（意見募集）」。2026-12-02 ユーザー指示。
   2026-12-28 に council.html から移した）=====
   市のパブリックコメント（admin/shisei/shisei/2/ 配下）のうち、東部・市全体の計画・教育・子どもと、
   家族・暮らし（男女共同参画・福祉・健康・住まいなど。2026-12-06 ユーザー指示）に関わる案件を並べる。data/pubcom.json は .github/scripts/build_pubcom.py が毎日の取得結果から
   組み立てる生成物で、手編集しない。募集中か終わったかは、期間と今日の日付からここで決める。
   【事実の欄】案件の題名・期間・担当課だけで、当サイトの見方（🔎・💡）は書かない。
   見出しは元の公式ページへ直リンク（url は official_links.py の範囲だけ）。出典の行は許可URLの索引。
   題名は日本語以外で data/headline_i18n.json の訳に置き換える。担当課は日本語のまま（部署名の決まり）。 */
(function () {
  var container = document.getElementById('pubcom-container');
  if (!container) return;
  var SOURCE_URL = 'https://www.city.komaki.aichi.jp/admin/shisei/shisei/2/index.html';
  var _l = window.KomakiLang();
  var T = {
    open:   {ja:'募集中', en:'Open now', pt:'Aberta', vi:'Đang lấy ý kiến', tl:'Bukas ngayon', es:'Abierta', zh:'征集中', id:'Sedang dibuka', ko:'모집 중', ne:'खुला छ', tr:'Açık', my:'ကောက်ခံနေဆဲ', ur:'ابھی جاری', th:'เปิดรับอยู่'},
    soon:   {ja:'これから', en:'Coming up', pt:'Em breve', vi:'Sắp tới', tl:'Paparating', es:'Próximamente', zh:'即将开始', id:'Segera', ko:'예정', ne:'आउँदै', tr:'Yakında', my:'လာမည်', ur:'آنے والی', th:'เร็ว ๆ นี้'},
    closed: {ja:'終了', en:'Closed', pt:'Encerrada', vi:'Đã kết thúc', tl:'Sarado na', es:'Cerrada', zh:'已结束', id:'Selesai', ko:'종료', ne:'सकियो', tr:'Kapandı', my:'ပြီးဆုံး', ur:'بند', th:'ปิดรับแล้ว'},
    result: {ja:'結果を公表', en:'Results published', pt:'Resultado publicado', vi:'Đã công bố kết quả', tl:'May resulta na', es:'Resultados publicados', zh:'已公布结果', id:'Hasil diumumkan', ko:'결과 공표', ne:'नतिजा सार्वजनिक', tr:'Sonuç açıklandı', my:'ရလဒ် ထုတ်ပြန်ပြီး', ur:'نتائج شائع', th:'ประกาศผลแล้ว'},
    period: {ja:'募集期間', en:'Period', pt:'Período', vi:'Thời gian', tl:'Panahon', es:'Plazo', zh:'征集期间', id:'Periode', ko:'모집 기간', ne:'अवधि', tr:'Süre', my:'ကာလ', ur:'مدت', th:'ช่วงเวลา'},
    dept:   {ja:'担当', en:'Office', pt:'Setor', vi:'Bộ phận', tl:'Tanggapan', es:'Oficina', zh:'负责部门', id:'Bagian', ko:'담당', ne:'शाखा', tr:'Birim', my:'တာဝန်ခံ', ur:'دفتر', th:'หน่วยงาน'},
    east:   {ja:'東部', en:'East', pt:'Zona leste', vi:'Phía Đông', tl:'Silangan', es:'Zona este', zh:'东部', id:'Timur', ko:'동부', ne:'पूर्व', tr:'Doğu', my:'အရှေ့ပိုင်း', ur:'مشرق', th:'ตะวันออก'},
    city:   {ja:'まちづくり', en:'Town planning', pt:'Cidade', vi:'Phát triển đô thị', tl:'Pagpaplano ng bayan', es:'Ciudad', zh:'城市建设', id:'Pembangunan kota', ko:'마을 만들기', ne:'सहर विकास', tr:'Şehir', my:'မြို့ပြ', ur:'شہری ترقی', th:'การพัฒนาเมือง'},
    edu:    {ja:'教育・子ども', en:'Education & children', pt:'Educação e crianças', vi:'Giáo dục & trẻ em', tl:'Edukasyon at bata', es:'Educación y niñez', zh:'教育・儿童', id:'Pendidikan & anak', ko:'교육・어린이', ne:'शिक्षा र बालबालिका', tr:'Eğitim ve çocuklar', my:'ပညာရေးနှင့် ကလေး', ur:'تعلیم اور بچے', th:'การศึกษาและเด็ก'},
    life:   {ja:'家族・暮らし', en:'Family & community', pt:'Família e comunidade', vi:'Gia đình & cộng đồng', tl:'Pamilya at komunidad', es:'Familia y comunidad', zh:'家庭・社会', id:'Keluarga & masyarakat', ko:'가족・생활', ne:'परिवार र समाज', tr:'Aile ve toplum', my:'မိသားစုနှင့် လူမှုအသိုင်းအဝိုင်း', ur:'خاندان اور معاشرہ', th:'ครอบครัวและสังคม'},
    source: {ja:'出典', en:'Source', pt:'Fonte', vi:'Nguồn', tl:'Pinagkunan', es:'Fuente', zh:'来源', id:'Sumber', ko:'출처', ne:'स्रोत', tr:'Kaynak', my:'ရင်းမြစ်', ur:'ماخذ', th:'แหล่งที่มา'},
    srcname:{ja:'小牧市「パブリックコメント」', en:'Komaki City “Public Comments” (Japanese)', pt:'Prefeitura de Komaki “Public Comments” (em japonês)', vi:'Thành phố Komaki “Public Comments” (tiếng Nhật)', tl:'Lungsod ng Komaki “Public Comments” (Hapon)', es:'Municipio de Komaki “Public Comments” (en japonés)', zh:'小牧市“公众意见征集”（日文）', id:'Kota Komaki “Public Comments” (bahasa Jepang)', ko:'고마키시 「퍼블릭 코멘트」(일본어)', ne:'कोमाकी नगर “Public Comments” (जापानी)', tr:'Komaki Belediyesi “Public Comments” (Japonca)', my:'Komaki မြို့ “Public Comments” (ဂျပန်)', ur:'کوماکی شہر “عوامی رائے” (جاپانی)', th:'เมืองโคมากิ “การรับฟังความคิดเห็นสาธารณะ” (ภาษาญี่ปุ่น)'},
    empty:  {ja:'いま、該当する意見募集は見つかっていません。', en:'No matching public comment periods at the moment.', pt:'No momento, não há consultas correspondentes.', vi:'Hiện chưa có đợt lấy ý kiến phù hợp.', tl:'Wala pang katugmang public comment sa ngayon.', es:'Por ahora no hay consultas que correspondan.', zh:'目前没有相关的意见征集。', id:'Saat ini belum ada konsultasi yang sesuai.', ko:'지금은 해당하는 의견 모집이 없습니다.', ne:'अहिले मिल्ने राय सङ्कलन छैन।', tr:'Şu anda uygun bir görüş toplama yok.', my:'ယခု ကိုက်ညီသော အကြံပြုချက် ကောက်ခံမှု မရှိပါ။', ur:'اس وقت عوامی رائے کی کوئی متعلقہ مدت نہیں۔', th:'ขณะนี้ไม่มีการรับฟังความคิดเห็นที่เกี่ยวข้อง'},
    write:  {ja:'この案件で意見を書く（パブコメジェネレータ）→', en:'Write a comment on this (comment generator) →', pt:'Escrever uma opinião sobre esta consulta (gerador) →', vi:'Viết góp ý cho đợt này (công cụ soạn) →', tl:'Sumulat ng komento dito (generator) →', es:'Escribir una opinión sobre esta consulta (generador) →', zh:'就此项目撰写意见（意见生成器）→', id:'Tulis pendapat untuk konsultasi ini (pembuat pendapat) →', ko:'이 안건에 의견 쓰기(의견문 만들기) →', ne:'यस विषयमा राय लेख्नुहोस् (राय बनाउने साधन) →', tr:'Bu konuya görüş yaz (görüş oluşturucu) →', my:'ဤကိစ္စအတွက် အကြံရေးရန် (အကြံပြုစာ ဖန်တီးကိရိယာ) →', ur:'اس پر رائے لکھیں (رائے ساز) ←', th:'เขียนความเห็นในเรื่องนี้ (ตัวช่วยเขียนความเห็น) →'},
    ressum: {ja:'意見募集の結果の要約を読む →', en:'Read a summary of the results →', pt:'Ler o resumo dos resultados →', vi:'Đọc bản tóm tắt kết quả →', tl:'Basahin ang buod ng resulta →', es:'Leer el resumen de los resultados →', zh:'阅读意见征集结果的摘要 →', id:'Baca ringkasan hasilnya →', ko:'의견 모집 결과 요약 읽기 →', ne:'नतिजाको सारांश पढ्नुहोस् →', tr:'Sonuçların özetini okuyun →', my:'ရလဒ်အကျဉ်းချုပ်ကို ဖတ်ရန် →', ur:'نتائج کا خلاصہ پڑھیں ←', th:'อ่านสรุปผล →'},
    summary:{ja:'この計画案の要約を読む →', en:'Read a plain-language summary of this draft →', pt:'Ler o resumo desta proposta →', vi:'Đọc bản tóm tắt dự thảo này →', tl:'Basahin ang buod ng draft na ito →', es:'Leer el resumen de este borrador →', zh:'阅读这份草案的摘要 →', id:'Baca ringkasan rancangan ini →', ko:'이 계획안의 요약 읽기 →', ne:'यो मस्यौदाको सारांश पढ्नुहोस् →', tr:'Bu taslağın özetini okuyun →', my:'ဤမူကြမ်း၏ အနှစ်ချုပ်ကို ဖတ်ရန် →', ur:'اس مسودے کا خلاصہ پڑھیں ←', th:'อ่านสรุปร่างแผนนี้ →'},
    error:  {ja:'意見募集の一覧を取得できませんでした。', en:'Could not load the public comment list.', pt:'Não foi possível carregar a lista.', vi:'Không tải được danh sách.', tl:'Hindi ma-load ang listahan.', es:'No se pudo cargar la lista.', zh:'无法加载意见征集列表。', id:'Gagal memuat daftar.', ko:'의견 모집 목록을 가져오지 못했습니다.', ne:'सूची लोड गर्न सकिएन।', tr:'Liste yüklenemedi.', my:'စာရင်းကို မဖွင့်နိုင်ပါ။', ur:'عوامی رائے کی فہرست لوڈ نہیں ہو سکی۔', th:'โหลดรายการรับฟังความคิดเห็นไม่สำเร็จ'}
  };
  function tt(k) { return T[k][_l] || T[k].en; }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c];
    });
  }
  function fmtDate(iso) {
    var d = new Date(iso + 'T00:00:00');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || '') || isNaN(d)) return iso || '';
    return d.toLocaleDateString(_l === 'ja' ? 'ja-JP' : (_l === 'es' ? 'es-419' : _l === 'th' ? 'th-TH-u-ca-gregory' : [_l, 'en-US']),
      {year: 'numeric', month: _l === 'ja' ? 'long' : 'short', day: 'numeric'});
  }
  function today() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  var dash = (_l === 'ja' || _l === 'zh') ? '〜' : ' – ', colon = (_l === 'ja' || _l === 'zh') ? '：' : ': ';

  // 要約ページへのボタンとパブコメジェネレータへのリンクを1行にそろえる（2026-12-06）
  function actions(it, st) {
    var a = (RESULT[it.id] ? '<a class="pc-summary" href="pubcom/' + esc(it.id) + '.html#result">' + esc(tt('ressum')) + '</a>' : '') + (SUMMARY[it.id] ? '<a class="pc-summary" href="pubcom/' + esc(it.id) + '.html">' + esc(tt('summary')) + '</a>' : '') +
            (st === 'open' && /^\d+$/.test(it.id || '') ? '<a class="pc-write" href="pubcom.html?id=' + esc(it.id) + '">' + esc(tt('write')) + '</a>' : '');
    return a ? '<div class="pc-actions">' + a + '</div>' : '';
  }
  function row(it, now) {
    var st = it.end < now ? 'closed' : it.start > now ? 'soon' : 'open';
    var marks = (it.reasons || []).map(function (r) { return T[r] ? '<span class="pc-tag pc-tag--' + r + '">' + esc(tt(r)) + '</span>' : ''; }).join('');
    return '<li class="tobu-item pc-item pc-item--' + st + '"' + (st !== 'closed' ? ' data-countdown="' + esc(it.end) + '"' : '') + '>' +
             '<div class="tobu-head">' +
               '<span class="pc-state pc-state--' + st + '">' + esc(tt(st)) + '</span>' +
               window.KomakiTitleLink('tobu-title', it.title || '', it.url) +
               (it.result ? '<span class="school-badge">' + esc(tt('result')) + '</span>' : '') +
             '</div>' +
             '<span class="tobu-from"><span class="tobu-label">' + esc(tt('period')) + '</span>' + esc(fmtDate(it.start) + dash + fmtDate(it.end)) + '</span>' +
             (st !== 'closed' ? window.KomakiPeriodBar(it.start, it.end) : '') +   // 期間の進み具合の帯（2026-12-29）
             (it.dept ? '<span class="tobu-from"><span class="tobu-label">' + esc(tt('dept')) + '</span><span lang="ja" translate="no">' + esc(it.dept) + '</span></span>' : '') +
             (marks ? '<span class="pc-tags">' + marks + '</span>' : '') +
             // 募集中の案件だけ、パブコメジェネレータ（pubcom.html、2026-12-05）へ
             // 要約ページ（pubcom/<ID>.html、2026-12-06）がある案件だけ
             actions(it, st) +
           '</li>';
  }

  var SUMMARY = {}, RESULT = {};
  Promise.all([
    fetch('./data/pubcom.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }),
    fetch('./data/pubcom_summary_index.json').then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; })
  ])
    .then(function (res) {
      var data = res[0];
      ((res[1] && res[1].ids) || []).forEach(function (x) { if (/^\d+$/.test(x)) SUMMARY[x] = true; });
      ((res[1] && res[1].results) || []).forEach(function (x) { if (/^\d+$/.test(x)) RESULT[x] = true; });   // 結果の要約がある案件（2026-12-27）
      var now = today();
      // 募集中・これからを上に、その下に終わったもの（どちらも募集の終わりが遅い順＝JSON の並び）
      var items = (data.items || []).slice();
      // 市の一覧から外れた案件も、要約ページがあればここに残す（2026-12-13 ユーザー指示「終了後も要約の各ページは残す」）
      var kept = (res[1] && res[1].cases) || {};
      Object.keys(kept).forEach(function (id) {
        if (SUMMARY[id] && !items.some(function (x) { return x.id === id; })) items.push(kept[id]);
      });
      items.sort(function (a, b) {
        var ca = a.end < now ? 1 : 0, cb = b.end < now ? 1 : 0;
        return ca - cb || (a.end < b.end ? 1 : a.end > b.end ? -1 : 0);
      });
      var html = items.length
        ? '<ul class="tobu-list">' + items.map(function (it) { return row(it, now); }).join('') + '</ul>'
        : '<p class="school-empty">' + tt('empty') + '</p>';
      html += '<div class="tobu-source">' + tt('source') + colon +
              '<a href="' + SOURCE_URL + '" target="_blank" rel="noopener">' + esc(tt('srcname')) + '</a></div>';
      container.innerHTML = html;
      window.KomakiHeadline.apply(container);   // 題名を表示言語に
    })
    .catch(function () {
      container.innerHTML = '<p class="official-news-error">' + tt('error') + '</p>';
    });
})();

/* ===== PUBCOM HISTORY（pubcom.html#cases と要約ページ pubcom/<ID>.html「これまでの意見募集」。2026-12-29 ユーザー指示）=====
   平成19年度からの全案件を、高さの決まった枠の中に新しい順で並べる。data/pubcom_history.json は
   .github/scripts/build_pubcom_history.py の生成物で、一度載せた案件は消さない。
   ・案件名：日本語以外は data/pubcom_history_i18n/<言語>.json（短い案件名の訳）、無ければ data/headline_i18n.json（自動で載った案件の見出しの訳）。
     訳のファイルがまだ無い言語は英語。担当課は日本語のまま
   ・人数の棒は、一覧でいちばん多い案件を 100% とした長さ。数字を必ず添え、棒は読み上げない（aria-hidden）
   ・要約ページでは、いま読んでいる案件に印を付け、枠の中でそこまで送る（ページは動かさない）
   ・「経過とくわしく」を開くと、募集・期間の変更・締め切り・結果・決まった時期を日付の順に、出し方と市の回答の分かれ方も添えて出す */
(function () {
  var box = document.getElementById('pch');
  if (!box) return;
  var list = document.getElementById('pch-scroll'), q = document.getElementById('pch-q');
  var cur = document.documentElement.getAttribute('data-pcs-id') || '';
  var lang = window.KomakiLang(), loc = {ja: 'ja-JP', en: 'en-US', pt: 'pt-BR', es: 'es-419', tl: 'fil', zh: 'zh-CN', th: 'th-TH-u-ca-gregory'}[lang] || [lang, 'en-US'];
  function s(k) { var e = box.querySelector('[data-p="' + k + '"]'); return e ? e.textContent.trim() : ''; }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]; }); }
  function norm(t) { t = String(t || ''); return (t.normalize ? t.normalize('NFKC') : t).toLowerCase().replace(/\s+/g, ''); }
  function json(u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }
  function day(iso) {
    var p = iso.split('-');
    return new Date(+p[0], +p[1] - 1, +p[2]).toLocaleDateString(loc, {year: 'numeric', month: lang === 'ja' ? 'long' : 'short', day: 'numeric'});
  }
  function fy(iso) { var y = +iso.slice(0, 4); return iso.length === 4 || +iso.slice(5, 7) >= 4 ? y : y - 1; }
  function era(y) { return y < 2019 ? '平成' + (y - 1988) : '令和' + (y === 2019 ? '元' : y - 2018); }
  function fyLabel(y) { var t = s('fy').replace('{y}', y); return lang === 'ja' ? era(y) + '年度（' + t + '）' : t; }
  var num = new Intl.NumberFormat(loc), items = [], sums = {}, res = {}, max = 1, today = new Date().toLocaleDateString('sv-SE');

  function when(iso) {           // 日まで・月まで・年度まで、わかっている細かさで
    if (iso.length === 10) return day(iso);
    var p = iso.split('-');
    return p.length === 2 ? new Date(+p[0], +p[1] - 1, 1).toLocaleDateString(loc, {year: 'numeric', month: lang === 'ja' ? 'long' : 'short'}) : fyLabel(+iso);
  }
  function more(it) {
    var tl = [], x = '', a = it.answers || {}, sum = 0;
    function step(d, t, c) { tl.push('<li' + (c ? ' class="' + c + '"' : '') + '><time' + (d.length === 10 ? ' datetime="' + d + '"' : '') + '>' + esc(d ? when(d) : '') + '</time><span>' + esc(t) + '</span></li>'); }
    step(it.start, s('l_start'));
    (it.chg || []).forEach(function (c) {
      var f = c.k === 'start' || c.k === 'end' ? day : function (v) { return num.format(v); };
      step(c.on || '', s('c_' + c.k).replace('{from}', f(c.from)).replace('{to}', f(c.to)));
    });
    if (it.end) step(it.end, s(today > it.end ? 'l_end' : 'l_until'), today > it.end ? '' : 'pch-yet');
    if (it.result_date) step(it.result_date, s('l_res'));
    else if (it.full && it.end && today > it.end && it.people == null) step('', s('l_wait').replace('{n}', num.format(Math.round((Date.parse(today) - Date.parse(it.end)) / 864e5))), 'pch-yet');
    if (it.final) step(it.final === 'yes' ? '' : it.final, s(it.final_by === 'council' ? 'l_council' : it.final === 'yes' ? 'l_final0' : 'l_final'));
    if (it.by && it.people) {
      x += '<p class="pch-by"><b>' + esc(s('by')) + '</b> ' + ['mail', 'fax', 'post', 'hand'].filter(function (k) { return it.by[k]; }).map(function (k) { return '<span>' + esc(s('w_' + k)) + ' ' + num.format(it.by[k]) + '</span>'; }).join('') + '</p>';
    }
    var ks = ['fix', 'in', 'later', 'explain', 'out'].filter(function (k) { sum += a[k] || 0; return a[k]; });
    if (ks.length) {
      x += '<p class="pch-by"><b>' + esc(s('ans')) + '</b></p><span class="gf-s" aria-hidden="true">' + ks.map(function (k) { return '<i class="gf-k-' + k + '" style="--v:' + (a[k] / sum * 100).toFixed(1) + '"></i>'; }).join('') + '</span>' +
        '<p class="gf-n">' + ks.map(function (k) { return '<span><i class="gf-k-' + k + '" aria-hidden="true"></i>' + esc(s('k_' + k)) + ' ' + num.format(a[k]) + '</span>'; }).join('') + '</p>';
    }
    if (it.changed) x += '<p class="pch-by"><a href="' + (res[it.id] ? 'pubcom/' + esc(it.id) + '.html#result' : 'pubcom-trends.html#g-chg') + '">' + esc(s('chg').replace('{n}', num.format(it.changed))) + '</a></p>';
    return '<details class="pch-more"><summary>' + esc(s('more')) + '</summary><ol class="pch-tl">' + tl.join('') + '</ol>' + x + '</details>';
  }
  function row(it) {
    var open = !!it.end && it.start <= today && today <= it.end, wait = !open && it.people == null && it.full && it.start <= today;
    var name = it.url && /^https:\/\/www\.city\.komaki\.aichi\.jp\/admin\/shisei\/shisei\/2\/[\w\/]+\.html$/.test(it.url)
      ? '<a class="pch-name" href="' + esc(it.url) + '" target="_blank" rel="noopener">' : '<span class="pch-name">';
    // 訳した名前には data-hl で日本語の原題を持たせる（原文の併記を選んだ人に添えるため）
    name += '<span' + (it.tr ? ' lang="' + it.trLang + '" data-hl="' + esc(it.title) + '"' : ' lang="ja"') + '>' + esc(it.tr || it.title) + '</span>' + (it.url ? '</a>' : '</span>');
    var n = it.people == null
      ? '<span class="pch-none">' + esc(open ? '' : s(wait ? 'wait' : 'none')) + '</span>'
      : '<span class="pch-bar" aria-hidden="true"><i style="inline-size:' + (it.people / max * 100).toFixed(1) + '%"></i></span>' +
        '<span class="pch-n"><b>' + esc(s('p').replace('{p}', num.format(it.people))) + '</b>' +
        (it.opinions ? ' <span>' + esc(s('o').replace('{o}', num.format(it.opinions))) + '</span>' : '') + '</span>';
    return '<li class="pch-item' + (it.id === cur ? ' pch-item--now" aria-current="true' : '') + '">' +
             '<div class="pch-main">' + name +
               (open ? ' <span class="pc-state pc-state--open">' + esc(s('open')) + '</span>' : '') +
               (it.id === cur ? ' <span class="pch-now">' + esc(s('now')) + '</span>' : '') +
               '<span class="pch-meta">' + esc(it.end ? day(it.start) + (lang === 'ja' || lang === 'zh' ? '〜' : ' – ') + day(it.end) : s('nodate')) +
                 (it.dept ? ' ・ <span lang="ja" translate="no">' + esc(it.dept) + '</span>' : '') + '</span>' +
               (sums[it.id] && it.id !== cur ? '<a class="pch-sum" href="pubcom/' + esc(it.id) + '.html">' + esc(s('sum')) + '</a>' : '') +
             '</div><div class="pch-num">' + n + '</div>' + more(it) + '</li>';
  }
  function draw() {
    var w = norm(q.value), last = null, n = 0, html = '';
    items.forEach(function (it) {
      if (w && it.key.indexOf(w) === -1) return;
      var y = fy(it.start);
      if (y !== last) {
        if (last !== null) html += '</ul>';
        // 案件が見つからない年度は、飛ばさずに「見つかっていない」と書く（0件とは言いきれないため）
        for (var g = last - 1; last !== null && !w && g > y; g--) html += '<h3 class="pch-fy">' + esc(fyLabel(g)) + '</h3><p class="pch-gap">' + esc(s('gap')) + '</p>';
        html += '<h3 class="pch-fy">' + esc(fyLabel(y)) + '</h3><ul class="pch-list">'; last = y;
      }
      html += row(it); n++;
    });
    list.innerHTML = n ? html + '</ul>' : '<p class="school-empty">' + esc(s('empty')) + '</p>';
    document.getElementById('pch-count').textContent = s('count').replace('{all}', num.format(items.length)).replace('{n}', num.format(n));
    list.scrollTop = 0;
    if (window.KomakiOrigHl) window.KomakiOrigHl(list);
  }
  // 要約ページだけ：同じ計画の、前回までの意見募集を横棒で（2026-12-29）。同じ計画かどうかは一覧の theme で決まる
  function prev() {
    var me = items.filter(function (x) { return x.id === cur; })[0];
    if (!me || !me.theme) return;
    var old = items.filter(function (x) { return x.theme === me.theme && x.start < me.start && x.people != null; }).reverse();
    if (!old.length) return;
    var top = Math.max.apply(null, old.map(function (x) { return x.people; })) || 1;
    box.insertAdjacentHTML('beforebegin', '<figure class="gf" id="pch-prev"><figcaption><h3>' + esc(s('prevh')) + '</h3><p class="gf-sub">' + esc(s('prevs')) + '</p></figcaption><ul class="gf-h gf-h--case">' +
      old.map(function (x) {
        return '<li><span class="gf-l"><span' + (x.tr ? ' lang="' + x.trLang + '" data-hl="' + esc(x.title) + '"' : ' lang="ja"') + ' dir="auto">' + esc(x.tr || x.title) + '</span> <small>' + esc(x.start.slice(0, 4)) +
          (x.opinions ? '・' + esc(s('o').replace('{o}', num.format(x.opinions))) : '') + '</small></span>' +
          '<span class="gf-t">' + (x.people ? '<i style="--v:' + (x.people / top * 100).toFixed(1) + '" aria-hidden="true"></i>' : '') + '<b>' + num.format(x.people) + '</b></span></li>';
      }).join('') + '</ul></figure>');
    if (window.KomakiOrigHl) window.KomakiOrigHl(document.getElementById('pch-prev'));
  }
  Promise.all([
    json('./data/pubcom_history.json'),
    json('./data/pubcom_summary_index.json').catch(function () { return {}; }),
    lang === 'ja' ? {} : window.KomakiHeadline.load()
  ]).then(function (r) {
    var tl = (r[0].langs || []).indexOf(lang) !== -1 ? lang : 'en';
    (r[1].ids || []).forEach(function (x) { sums[x] = true; });
    (r[1].results || []).forEach(function (x) { res[x] = true; });
    return (lang === 'ja' ? Promise.resolve({}) : json('./data/pubcom_history_i18n/' + tl + '.json').catch(function () { return {}; })).then(function (t) {
      items = (r[0].items || []).filter(function (x) { return x.title && x.start; });
      items.forEach(function (it) {
        var h = it.full && r[2][it.full], own = t.titles && t.titles[it.title];
        if (h && h[lang] && !(own && tl === lang)) { it.tr = h[lang]; it.trLang = lang; }
        else if (own) { it.tr = own; it.trLang = tl; }
        if (it.people > max) max = it.people;
        it.key = norm([it.title, it.tr, it.dept, fyLabel(fy(it.start)), it.start.slice(0, 4)].join(' '));
      });
      q.placeholder = s('ph');
      draw();
      document.getElementById('pch-tools').hidden = false;
      q.addEventListener('input', draw);
      // こどもむけの文はあとから流し込まれるので、そのときに書き直す（開いてあるものは開いたまま）
      document.addEventListener('komaki:i18n-applied', function () {
        var y = list.scrollTop, on = [].map.call(list.querySelectorAll('.pch-more'), function (d) { return d.open; });
        q.placeholder = s('ph'); draw();
        list.querySelectorAll('.pch-more').forEach(function (d, i) { d.open = !!on[i]; });
        list.scrollTop = y;
      });
      var me = list.querySelector('.pch-item--now');
      if (me) list.scrollTop = Math.max(0, me.offsetTop - list.offsetTop - 60);
      if (cur) prev();
    });
  }).catch(function () {
    // 読めなければ、JS なしの日本語の一覧（pubcom.html）をそのまま残す
    if (!list.querySelector('.pch-item')) list.innerHTML = '<p class="official-news-error">' + esc(s('error')) + '</p>';
  });
})();

/* ===== CHART TEXT（グラフの文と案件名。pubcom-trends.html ほか .gf-* のあるページ。2026-12-29）=====
   グラフの数と日本語の文は build_pubcom_trends.py などが HTML に書いてあり、JavaScript なしでも読める。ここでは言語に合わせて
   ・data-fill="n=30|p=40"：辞書の文の中の {n} {p} に数を入れる（辞書を流し込むたびに。@2015-10-04 は日付として書く）
   ・time.gf-d：日付を表示言語の書き方に
   ・data-ct（日本語の案件名）：訳した案件名に。訳は「これまでの意見募集」の一覧と同じ data/pubcom_history_i18n/<言語>.json。
     自動で載った案件（data-full＝市の題名）で短い訳が無いものは data/headline_i18n.json。無ければ日本語のまま */
(function () {
  // data-gantt="始まり|終わり"：期間の図に今日の線を引く（範囲の外なら引かない）
  document.querySelectorAll('[data-gantt]').forEach(function (el) {
    var r = el.getAttribute('data-gantt').split('|').map(Date.parse), v = (Date.now() - r[0]) / (r[1] - r[0]) * 100;
    if (v >= 0 && v <= 100) { el.style.setProperty('--now', v.toFixed(1)); el.classList.add('has-now'); }
  });
  var fills = document.querySelectorAll('[data-fill]'), days = document.querySelectorAll('time.gf-d'), names = document.querySelectorAll('[data-ct]');
  if (!fills.length && !days.length && !names.length) return;
  var lang = window.KomakiLang(), loc = {ja: 'ja-JP', en: 'en-US', pt: 'pt-BR', es: 'es-419', tl: 'fil', zh: 'zh-CN', th: 'th-TH-u-ca-gregory'}[lang] || [lang, 'en-US'];
  function day(iso) {
    var p = iso.split('-');
    var o = {year: 'numeric', month: lang === 'ja' ? 'long' : 'short'};
    if (p[2]) o.day = 'numeric';
    return new Date(+p[0], +p[1] - 1, +(p[2] || 1)).toLocaleDateString(loc, o);
  }
  function fill() {
    fills.forEach(function (el) {
      var map = {}, w = document.createTreeWalker(el, 4), n;
      el.getAttribute('data-fill').split('|').forEach(function (x) { var i = x.indexOf('='), v = x.slice(i + 1); map[x.slice(0, i)] = v.charAt(0) === '@' ? day(v.slice(1)) : v; });
      while ((n = w.nextNode())) {
        if (n.nodeValue.indexOf('{') !== -1) n.nodeValue = n.nodeValue.replace(/\{(\w+)\}/g, function (m, k) { return k in map ? map[k] : m; });
      }
    });
  }
  fill();
  document.addEventListener('komaki:i18n-applied', fill);
  if (lang === 'ja') return;
  days.forEach(function (t) { t.textContent = day(t.getAttribute('datetime')); });
  if (!names.length) return;
  function json(u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }
  json('./data/pubcom_history_i18n/' + lang + '.json').then(function (t) { return [t, lang]; }, function () {
    return json('./data/pubcom_history_i18n/en.json').then(function (t) { return [t, 'en']; });
  }).then(function (r) {
    return window.KomakiHeadline.load().then(function (hl) {
      names.forEach(function (el) {
        var ja = el.getAttribute('data-ct'), h = (hl || {})[el.getAttribute('data-full')], own = (r[0].titles || {})[ja], tr, tl = r[1];
        if (h && h[lang] && !(own && tl === lang)) { tr = h[lang]; tl = lang; } else tr = own;
        if (!tr) return;
        el.textContent = tr; el.lang = tl; el.setAttribute('data-hl', ja);
      });
      if (window.KomakiOrigHl) window.KomakiOrigHl(document.querySelector('main'));
    });
  }).catch(function () {});
})();

/* ===== NEARBY KOMAKI（about.html#nearby「ほかの地区や、となりのまちでは？」の小牧市のほかの地区の一覧）=====
   2026-11-07 追加（ユーザー指示「随時更新されるように」）。data/nearby_komaki.json は
   .github/scripts/build_nearby_komaki.py が fetch_news.py のスナップショット（303-719-<地区>-*）から
   毎日作る生成物で、手編集しない。市が新しい地区の会議のページを作れば自動でここに出る。
   リンクは出典の学校再編の索引1本だけ（許可URL）。題名は日本語以外で headline_i18n.json の訳。 */
(function () {
  var container = document.getElementById('nearby-komaki-container');
  if (!container) return;
  var SOURCE_URL = 'https://www.city.komaki.aichi.jp/admin/soshiki/kyoiku/kyouikusoumu/303/index.html';
  var MAX_ITEMS = 5, NEW_DAYS = 14;
  var _l = window.KomakiLang();
  var T = {
    badge:  {ja:'市公式', en:'City official', pt:'Oficial da cidade', vi:'Chính quyền thành phố', tl:'Opisyal ng lungsod', es:'Oficial municipal', zh:'市官方', id:'Resmi kota', ko:'시 공식', ne:'नगर आधिकारिक', tr:'Belediye resmî', my:'မြို့တော် တရားဝင်', ur:'شہر کی سرکاری', th:'ทางการของเมือง'},
    fresh:  {ja:'新着', en:'NEW', pt:'NOVO', vi:'MỚI', tl:'BAGO', es:'NUEVO', zh:'最新', id:'BARU', ko:'새 글', ne:'नयाँ', tr:'YENİ', my:'အသစ်', ur:'نیا', th:'ใหม่'},
    updated:{ja:'更新', en:'Updated', pt:'Atualizado', vi:'Cập nhật', tl:'Na-update', es:'Actualizado', zh:'更新', id:'Diperbarui', ko:'갱신', ne:'अद्यावधिक', tr:'Güncellendi', my:'အပ်ဒိတ်', ur:'تازہ کاری', th:'อัปเดต'},
    source: {ja:'出典', en:'Source', pt:'Fonte', vi:'Nguồn', tl:'Pinagkunan', es:'Fuente', zh:'来源', id:'Sumber', ko:'출처', ne:'स्रोत', tr:'Kaynak', my:'ရင်းမြစ်', ur:'ماخذ', th:'แหล่งที่มา'},
    label:  {ja:'小牧市「学校再編」のページ', en:'Komaki City, school reorganization pages (Japanese)', pt:'Komaki: páginas da reorganização escolar (em japonês)', vi:'TP Komaki: trang tái tổ chức trường học (tiếng Nhật)', tl:'Komaki: mga pahina ng pagsasaayos ng paaralan (Japanese)', es:'Komaki: páginas de la reorganización escolar (en japonés)', zh:'小牧市“学校重组”页面（日文）', id:'Kota Komaki: halaman penataan ulang sekolah (bahasa Jepang)', ko:'고마키시 「학교 재편」 페이지(일본어)', ne:'कोमाकी नगर: विद्यालय पुनर्गठनका पृष्ठ (जापानी)', tr:'Komaki: okul yeniden yapılandırma sayfaları (Japonca)', my:'Komaki မြို့ ကျောင်းပြန်လည်ဖွဲ့စည်းရေး စာမျက်နှာများ (ဂျပန်)', ur:'کوماکی شہر، اسکولوں کی تنظیمِ نو کے صفحات (جاپانی)', th:'เมืองโคมากิ หน้าการปรับโครงสร้างโรงเรียน (ภาษาญี่ปุ่น)'},
    empty:  {ja:'いま、一覧に出せる掲載はありません。', en:'Nothing to list at the moment.', pt:'Nada a listar no momento.', vi:'Hiện chưa có mục nào.', tl:'Wala pang maililista sa ngayon.', es:'Por ahora no hay nada que mostrar.', zh:'目前没有可列出的内容。', id:'Saat ini belum ada yang dapat ditampilkan.', ko:'지금은 표시할 게시물이 없습니다.', ne:'अहिले देखाउन मिल्ने केही छैन।', tr:'Şu anda listelenecek bir şey yok.', my:'ယခု ပြစရာ မရှိသေးပါ။', ur:'اس وقت درج کرنے کو کچھ نہیں۔', th:'ขณะนี้ยังไม่มีรายการ'},
    error:  {ja:'一覧を取得できませんでした。', en:'Could not load the list.', pt:'Não foi possível carregar.', vi:'Không tải được danh sách.', tl:'Hindi ma-load ang listahan.', es:'No se pudo cargar.', zh:'无法加载列表。', id:'Gagal memuat.', ko:'목록을 가져오지 못했습니다.', ne:'सूची लोड गर्न सकिएन।', tr:'Yüklenemedi.', my:'မဖွင့်နိုင်ပါ။', ur:'فہرست لوڈ نہیں ہو سکی۔', th:'โหลดรายการไม่สำเร็จ'}
  };
  var DIST = {
    kitazato:  {ja:'北里地区', en:'Kitazato district', pt:'Distrito de Kitazato', vi:'Khu Kitazato', tl:'Distrito ng Kitazato', es:'Distrito de Kitazato', zh:'北里地区', id:'Distrik Kitazato', ko:'기타자토 지구', ne:'कितासातो क्षेत्र', tr:'Kitazato bölgesi', my:'Kitazato ဒေသ', ur:'کیتازاتو علاقہ', th:'เขตคิตาซาโตะ'},
    habashita: {ja:'巾下地区', en:'Habashita (巾下) district', pt:'Distrito de Habashita (巾下)', vi:'Khu Habashita (巾下)', tl:'Distrito ng Habashita (巾下)', es:'Distrito de Habashita (巾下)', zh:'巾下地区', id:'Distrik Habashita (巾下)', ko:'하바시타(巾下) 지구', ne:'हाबाशिता (巾下) क्षेत्र', tr:'Habashita (巾下) bölgesi', my:'Habashita (巾下) ဒေသ', ur:'ہاباشیتا (巾下) علاقہ', th:'เขตฮาบาชิตะ (巾下)'},
    other:     {ja:'その他の地区', en:'Other districts', pt:'Outros distritos', vi:'Khu khác', tl:'Ibang distrito', es:'Otros distritos', zh:'其他地区', id:'Distrik lain', ko:'기타 지구', ne:'अन्य क्षेत्र', tr:'Diğer bölgeler', my:'အခြားဒေသ', ur:'دیگر علاقے', th:'เขตอื่น ๆ'}
  };
  function pick(d) { return d[_l] || d.en || d.ja; }
  function esc(x) { return String(x == null ? '' : x).replace(/[&<>"]/g, function (c) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
  function fmtDate(iso) {
    var d = new Date(iso + 'T00:00:00');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || '') || isNaN(d)) return '';
    return d.toLocaleDateString(_l === 'ja' ? 'ja-JP' : (_l === 'es' ? 'es-419' : _l === 'th' ? 'th-TH-u-ca-gregory' : [_l, 'en-US']), {year: 'numeric', month: _l === 'ja' ? 'long' : 'short', day: 'numeric'});
  }
  function isFresh(iso) { var d = new Date(iso + 'T00:00:00'); return !isNaN(d) && (Date.now() - d.getTime()) / 864e5 <= NEW_DAYS; }
  function row(it) {
    return '<li class="tobu-item" data-date="' + esc(it.updated || '') + '"><div class="tobu-head">' +
      (it.updated ? '<span class="tobu-date">' + pick(T.updated) + ' ' + esc(fmtDate(it.updated)) + '</span>' : '') +
      window.KomakiTitleLink('tobu-title', it.title || '', it.url) +
      '<span class="ce-badge">' + pick(T.badge) + '</span>' +
      (isFresh(it.updated) ? '<span class="school-badge school-badge--new">' + pick(T.fresh) + '</span>' : '') +
      '</div><span class="tobu-from tobu-from--tag">' + esc(pick(DIST[it.district] || DIST.other)) + '</span></li>';
  }
  fetch('./data/nearby_komaki.json')
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (data) {
      var items = (data.items || []).slice(0, MAX_ITEMS);
      var html = items.length ? '<ul class="tobu-list">' + items.map(row).join('') + '</ul>' : '<p class="school-empty">' + pick(T.empty) + '</p>';
      html += '<div class="tobu-source">' + pick(T.source) + ((_l === 'ja' || _l === 'zh') ? '：' : ': ') +
              '<a href="' + SOURCE_URL + '" target="_blank" rel="noopener">' + esc(pick(T.label)) + '</a></div>';
      container.innerHTML = html;
      window.KomakiHeadline.apply(container);
    })
    .catch(function () { container.innerHTML = '<p class="official-news-error">' + pick(T.error) + '</p>'; });
})();

/* ===== CALENDAR SUBSCRIBE（schedule.html「🔔 カレンダーアプリで購読する」。2026-11-07）=====
   calendar.<言語>.ics は .github/scripts/build_calendar.py が毎日作る（UID は「📅 カレンダーに追加」と同じ）。
   ここは表示言語に合わせて webcal:// の href と、コピーする https:// の URL を決めるだけ。 */
(function () {
  var box = document.getElementById('cal-sub');
  if (!box) return;
  var btn = document.getElementById('cal-sub-webcal');
  var copy = document.getElementById('cal-sub-copy');
  var done = document.getElementById('cal-sub-copied');
  var HOSTPATH = 'komaki-east-school-reorg.github.io/';
  function file() { return 'calendar.' + (window.KomakiLang ? window.KomakiLang() : 'ja') + '.ics'; }
  function sync() { btn.href = 'webcal://' + HOSTPATH + file(); }
  sync();
  document.addEventListener('komaki:i18n-applied', sync);
  btn.addEventListener('click', function () { if (window.KomakiCount) window.KomakiCount('calendar/subscribe'); });
  copy.addEventListener('click', function () {
    var u = 'https://' + HOSTPATH + file();
    var label = copy.textContent;
    var ok = function () { copy.textContent = done.textContent; setTimeout(function () { copy.textContent = label; }, 2500); };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(u).then(ok, function () { window.prompt('', u); });
    else window.prompt('', u);
    if (window.KomakiCount) window.KomakiCount('calendar/sub-copy');
  });
})();

/* ===== KASUGAI WATCH（about.html#nearby「ほかの地区や、となりのまちでは？」の春日井市の一覧）=====
   2026-11-07 追加（ユーザー指示）。春日井市「小中学校の適正規模等について」の配下ページを、
   更新日の新しい順に5件出す。data/kasugai_reorg.json は .github/scripts/fetch_kasugai.py が
   毎日作る生成物で、手編集しない。並べるのは春日井市が掲載した題名・更新日・地区だけ（【事実】）。
   リンクは出典の索引1本だけ（許可URL。about.html と js/main.js に限る — auto_gates.py）。
   題名は日本語以外の表示で data/headline_i18n.json の訳に置き換える。 */
(function () {
  var container = document.getElementById('kasugai-container');
  if (!container) return;

  var SOURCE_URL = 'https://www.city.kasugai.lg.jp/kosodate/kyouiku/school/1009208/index.html';
  var MAX_ITEMS = 5;
  var NEW_DAYS = 14;

  var _l = window.KomakiLang();
  var T = {
    badge:  {ja:'春日井市公式', en:'Kasugai City official', pt:'Oficial de Kasugai', vi:'TP Kasugai chính thức', tl:'Opisyal ng Kasugai', es:'Oficial de Kasugai', zh:'春日井市官方', id:'Resmi Kota Kasugai', ko:'가스가이시 공식', ne:'कासुगाइ नगर आधिकारिक', tr:'Kasugai resmî', my:'Kasugai မြို့ တရားဝင်', ur:'کاسوگائی شہر کی سرکاری', th:'ทางการของเมืองคาสึงาอิ'},
    fresh:  {ja:'新着', en:'NEW', pt:'NOVO', vi:'MỚI', tl:'BAGO', es:'NUEVO', zh:'最新', id:'BARU', ko:'새 글', ne:'नयाँ', tr:'YENİ', my:'အသစ်', ur:'نیا', th:'ใหม่'},
    updated:{ja:'更新', en:'Updated', pt:'Atualizado', vi:'Cập nhật', tl:'Na-update', es:'Actualizado', zh:'更新', id:'Diperbarui', ko:'갱신', ne:'अद्यावधिक', tr:'Güncellendi', my:'အပ်ဒိတ်', ur:'تازہ کاری', th:'อัปเดต'},
    source: {ja:'出典', en:'Source', pt:'Fonte', vi:'Nguồn', tl:'Pinagkunan', es:'Fuente', zh:'来源', id:'Sumber', ko:'출처', ne:'स्रोत', tr:'Kaynak', my:'ရင်းမြစ်', ur:'ماخذ', th:'แหล่งที่มา'},
    label:  {ja:'春日井市「小中学校の適正規模等について」', en:'Kasugai City, “Appropriate size of elementary and junior high schools” (Japanese)', pt:'Kasugai: “Porte adequado das escolas” (em japonês)', vi:'TP Kasugai: “Quy mô phù hợp của trường tiểu học và THCS” (tiếng Nhật)', tl:'Kasugai: “Angkop na laki ng mga paaralan” (Japanese)', es:'Kasugai: “Tamaño adecuado de las escuelas” (en japonés)', zh:'春日井市“关于中小学的适当规模等”（日文）', id:'Kota Kasugai: “Ukuran sekolah yang sesuai” (bahasa Jepang)', ko:'가스가이시 「초중학교의 적정 규모 등에 대하여」(일본어)', ne:'कासुगाइ नगर: “प्राथमिक र निम्न माध्यमिक विद्यालयको उपयुक्त आकार” (जापानी)', tr:'Kasugai: “Okulların uygun büyüklüğü” (Japonca)', my:'Kasugai မြို့ “ကျောင်းများ၏ သင့်တော်သော အရွယ်အစား” (ဂျပန်)', ur:'کاسوگائی شہر، “پرائمری اور مڈل اسکولوں کا مناسب حجم” (جاپانی)', th:'เมืองคาสึงาอิ “ขนาดที่เหมาะสมของโรงเรียนประถมและมัธยมต้น” (ภาษาญี่ปุ่น)'},
    empty:  {ja:'いま、一覧に出せる掲載はありません。', en:'Nothing to list at the moment.', pt:'Nada a listar no momento.', vi:'Hiện chưa có mục nào.', tl:'Wala pang maililista sa ngayon.', es:'Por ahora no hay nada que mostrar.', zh:'目前没有可列出的内容。', id:'Saat ini belum ada yang dapat ditampilkan.', ko:'지금은 표시할 게시물이 없습니다.', ne:'अहिले देखाउन मिल्ने केही छैन।', tr:'Şu anda listelenecek bir şey yok.', my:'ယခု ပြစရာ မရှိသေးပါ။', ur:'اس وقت درج کرنے کو کچھ نہیں۔', th:'ขณะนี้ยังไม่มีรายการ'},
    error:  {ja:'春日井市の掲載を取得できませんでした。', en:'Could not load the Kasugai City list.', pt:'Não foi possível carregar.', vi:'Không tải được danh sách.', tl:'Hindi ma-load ang listahan.', es:'No se pudo cargar.', zh:'无法加载春日井市的内容。', id:'Gagal memuat.', ko:'가스가이시 게시물을 가져오지 못했습니다.', ne:'कासुगाइ नगरको सूची लोड गर्न सकिएन।', tr:'Yüklenemedi.', my:'မဖွင့်နိုင်ပါ။', ur:'کاسوگائی شہر کی فہرست لوڈ نہیں ہو سکی۔', th:'โหลดรายการของเมืองคาสึงาอิไม่สำเร็จ'}
  };
  var AREA = {
    sakashita: {ja:'坂下中学校区', en:'Sakashita JHS district', pt:'Distrito da EF Sakashita', vi:'Khu THCS Sakashita', tl:'Distrito ng Sakashita JHS', es:'Distrito de la secundaria Sakashita', zh:'坂下中学学区', id:'Wilayah SMP Sakashita', ko:'사카시타 중학교구', ne:'साकाशिता निम्न माध्यमिक क्षेत्र', tr:'Sakashita ortaokul bölgesi', my:'Sakashita အလယ်တန်း ဒေသ', ur:'ساکاشیتا مڈل اسکول کا حلقہ', th:'เขตโรงเรียนมัธยมต้นซากาชิตะ'},
    kozoji:    {ja:'高蔵寺ニュータウン地区', en:'Kozoji New Town area', pt:'Área de Kozoji New Town', vi:'Khu Kozoji New Town', tl:'Lugar ng Kozoji New Town', es:'Zona de Kozoji New Town', zh:'高藏寺新城地区', id:'Kawasan Kozoji New Town', ko:'고조지 뉴타운 지구', ne:'कोजोजी न्यु टाउन क्षेत्र', tr:'Kozoji New Town bölgesi', my:'Kozoji New Town ဒေသ', ur:'کوزوجی نیو ٹاؤن کا علاقہ', th:'พื้นที่โคโซจินิวทาวน์'},
    both:      {ja:'両地区', en:'Both areas', pt:'Ambas as áreas', vi:'Cả hai khu', tl:'Parehong lugar', es:'Ambas zonas', zh:'两个地区', id:'Kedua kawasan', ko:'두 지구', ne:'दुवै क्षेत्र', tr:'Her iki bölge', my:'ဒေသ နှစ်ခုလုံး', ur:'دونوں علاقے', th:'ทั้งสองพื้นที่'},
    general:   {ja:'市全体', en:'Citywide', pt:'Toda a cidade', vi:'Toàn thành phố', tl:'Buong lungsod', es:'Todo el municipio', zh:'全市', id:'Seluruh kota', ko:'시 전체', ne:'नगरभर', tr:'Şehir geneli', my:'မြို့တစ်ခုလုံး', ur:'پورا شہر', th:'ทั้งเมือง'}
  };
  function pick(d) { return d[_l] || d.en || d.ja; }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c];
    });
  }
  function fmtDate(iso) {
    var d = new Date(iso + 'T00:00:00');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || '') || isNaN(d)) return '';
    return d.toLocaleDateString(_l === 'ja' ? 'ja-JP' : (_l === 'es' ? 'es-419' : _l === 'th' ? 'th-TH-u-ca-gregory' : [_l, 'en-US']),
      {year: 'numeric', month: _l === 'ja' ? 'long' : 'short', day: 'numeric'});
  }
  function isFresh(iso) {
    var d = new Date(iso + 'T00:00:00');
    return !isNaN(d) && (Date.now() - d.getTime()) / 864e5 <= NEW_DAYS;
  }
  function row(it) {
    return '<li class="tobu-item" data-date="' + esc(it.updated || '') + '">' +
             '<div class="tobu-head">' +
               (it.updated ? '<span class="tobu-date">' + pick(T.updated) + ' ' + esc(fmtDate(it.updated)) + '</span>' : '') +
               window.KomakiTitleLink('tobu-title', it.title || '', it.url) +
               '<span class="ce-badge">' + pick(T.badge) + '</span>' +
               (isFresh(it.updated) ? '<span class="school-badge school-badge--new">' + pick(T.fresh) + '</span>' : '') +
             '</div>' +
             '<span class="tobu-from tobu-from--tag">' + esc(pick(AREA[it.area] || AREA.general)) + '</span>' +
           '</li>';
  }
  fetch('./data/kasugai_reorg.json')
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (data) {
      var items = (data.items || []).slice(0, MAX_ITEMS);
      var html = items.length
        ? '<ul class="tobu-list">' + items.map(row).join('') + '</ul>'
        : '<p class="school-empty">' + pick(T.empty) + '</p>';
      html += '<div class="tobu-source">' + pick(T.source) + ((_l === 'ja' || _l === 'zh') ? '：' : ': ') +
              '<a href="' + SOURCE_URL + '" target="_blank" rel="noopener">' + esc(pick(T.label)) + '</a></div>';
      container.innerHTML = html;
      window.KomakiHeadline.apply(container);
    })
    .catch(function () {
      container.innerHTML = '<p class="official-news-error">' + pick(T.error) + '</p>';
    });
})();

/* ===== FETCH STATUS（自動取得の各コーナーの「最後に確かめた日時」）=====
   2026-10-23 ユーザー指示。data/fetch_status.json は毎日の巡回の最後に
   record_fetch_status.py が成否にかかわらず書く（news.json などの fetched_at は変化の無い日に
   コミットされないので使えない）。取れなかった日・巡回が止まった日（36時間以上確かめていない）は、
   一覧が古いことをそのまま書く。各コーナーは innerHTML ごと描き直すので、行はその箱のすぐ後ろに置く。 */
(function () {
  var MAP = {
    'official-news-container': 'city',
    'community-events-container': 'city',
    'tobu-actions-container': 'city',
    'toshikeikaku-container': 'city',
    'pubcom-container': 'city',
    'kasugai-container': 'kasugai',
    'nearby-komaki-container': 'city',
    'school-news-container': 'schools'
  };
  var boxes = Object.keys(MAP).map(function (id) { return document.getElementById(id); }).filter(Boolean);
  if (!boxes.length) return;

  var STALE_MS = 36 * 3600 * 1000;
  var _fl = window.KomakiLang();
  var _ft = {
    city:    {ja:'市の公式ページ', en:'city’s official pages', pt:'páginas oficiais da prefeitura', vi:'trang chính thức của thành phố', tl:'opisyal na mga pahina ng lungsod', es:'páginas oficiales de la ciudad', zh:'市政府官方网页', id:'halaman resmi kota', ko:'시 공식 페이지', ne:'नगरका आधिकारिक पृष्ठहरू', tr:'belediyenin resmî sayfaları', my:'မြို့တော် တရားဝင် စာမျက်နှာများ', ur:'شہر کے سرکاری صفحات', th:'หน้าทางการของเมือง'},
    kasugai: {ja:'春日井市の公式ページ', en:'Kasugai City’s official pages', pt:'páginas oficiais de Kasugai', vi:'trang chính thức của TP Kasugai', tl:'opisyal na mga pahina ng Kasugai', es:'páginas oficiales de Kasugai', zh:'春日井市官方网页', id:'halaman resmi Kota Kasugai', ko:'가스가이시 공식 페이지', ne:'कासुगाइ नगरका आधिकारिक पृष्ठहरू', tr:'Kasugai belediyesinin resmî sayfaları', my:'Kasugai မြို့ တရားဝင် စာမျက်နှာများ', ur:'کاسوگائی شہر کے سرکاری صفحات', th:'หน้าทางการของเมืองคาสึงาอิ'},
    schools: {ja:'各校のホームページ', en:'school websites', pt:'sites das escolas', vi:'trang web của các trường', tl:'website ng mga paaralan', es:'sitios web de las escuelas', zh:'各校网站', id:'situs web sekolah', ko:'각 학교 홈페이지', ne:'विद्यालयका वेबसाइटहरू', tr:'okul web siteleri', my:'ကျောင်းဝဘ်ဆိုက်များ', ur:'اسکولوں کی ویب سائٹس', th:'เว็บไซต์โรงเรียน'},
    ok:      {ja:'{src}を最後に確かめた日時：{t}', en:'Last checked ({src}): {t}', pt:'Última verificação ({src}): {t}', vi:'Kiểm tra lần cuối ({src}): {t}', tl:'Huling sinuri ({src}): {t}', es:'Última verificación ({src}): {t}', zh:'最后确认时间（{src}）：{t}', id:'Terakhir diperiksa ({src}): {t}', ko:'마지막 확인({src}): {t}', ne:'अन्तिम जाँच ({src}): {t}', tr:'Son kontrol ({src}): {t}', my:'နောက်ဆုံး စစ်ဆေးချိန် ({src}): {t}', ur:'آخری جانچ ({src}): {t}', th:'ตรวจสอบล่าสุด ({src}): {t}'},
    fail:    {ja:'{t1}に{src}を確かめに行きましたが、取得できませんでした。この一覧は{t2}に確かめた時点の内容です。', en:'The check at {t1} failed ({src}). This list is as of {t2}.', pt:'A verificação de {t1} falhou ({src}). Esta lista corresponde a {t2}.', vi:'Lần kiểm tra lúc {t1} không thành công ({src}). Danh sách này là nội dung tại {t2}.', tl:'Hindi nagtagumpay ang pagsuri noong {t1} ({src}). Ang listahang ito ay mula sa {t2}.', es:'La verificación de {t1} falló ({src}). Esta lista corresponde a {t2}.', zh:'{t1}的确认未能获取内容（{src}）。此列表为{t2}确认时的内容。', id:'Pemeriksaan pada {t1} gagal ({src}). Daftar ini sesuai keadaan {t2}.', ko:'{t1} 확인에 실패했습니다({src}). 이 목록은 {t2} 기준입니다.', ne:'{t1} को जाँच असफल भयो ({src})। यो सूची {t2} को अवस्थाअनुसार हो।', tr:'{t1} tarihindeki kontrol başarısız oldu ({src}). Bu liste {t2} itibarıyladır.', my:'{t1} တွင် စစ်ဆေးမှု မအောင်မြင်ပါ ({src})။ ဤစာရင်းသည် {t2} အချိန်က အကြောင်းအရာ ဖြစ်သည်။', ur:'{t1} کی جانچ ناکام رہی ({src})۔ یہ فہرست {t2} کے مطابق ہے۔', th:'การตรวจสอบเมื่อ {t1} ล้มเหลว ({src}) รายการนี้เป็นข้อมูล ณ {t2}'},
    // 相手が前もって知らせた休止（data/fetch_pauses.json）。故障ではないので赤字にしない
    pause:   {ja:'{src}は、年末年始などの予定された休止のため見られません（{t1}ごろまでの予定）。この一覧は{t2}に確かめた時点の内容です。', en:'The {src} are temporarily offline for a planned pause (expected until around {t1}). This list is as of {t2}.', pt:'Pausa programada: {src} fora do ar (previsão até cerca de {t1}). Esta lista corresponde a {t2}.', vi:'Tạm ngừng theo kế hoạch: {src} (dự kiến đến khoảng {t1}). Danh sách này là nội dung tại {t2}.', tl:'Nakaplanong pansamantalang pagsasara: {src} (inaasahang hanggang bandang {t1}). Ang listahang ito ay mula sa {t2}.', es:'Pausa programada: {src} (prevista hasta alrededor de {t1}). Esta lista corresponde a {t2}.', zh:'{src}因计划内的暂停而无法访问（预计到{t1}左右）。此列表为{t2}确认时的内容。', id:'Jeda terencana: {src} (diperkirakan sampai sekitar {t1}). Daftar ini sesuai keadaan {t2}.', ko:'예정된 일시 중지로 볼 수 없습니다: {src} ({t1}경까지 예정). 이 목록은 {t2} 기준입니다.', ne:'योजनाबद्ध अस्थायी बन्द: {src} (लगभग {t1} सम्म हुने अनुमान)। यो सूची {t2} को अवस्थाअनुसार हो।', tr:'Planlı ara: {src} (yaklaşık {t1} tarihine kadar sürmesi bekleniyor). Bu liste {t2} itibarıyladır.', my:'ကြိုတင်စီစဉ်ထားသော ယာယီရပ်နားမှု- {src} ({t1} ခန့်အထိ ခန့်မှန်း)။ ဤစာရင်းသည် {t2} အချိန်က အကြောင်းအရာ ဖြစ်သည်။', ur:'طے شدہ عارضی بندش: {src} (اندازاً {t1} تک)۔ یہ فہرست {t2} کے مطابق ہے۔', th:'หยุดให้บริการชั่วคราวตามแผน: {src} (คาดว่าถึงประมาณ {t1}) รายการนี้เป็นข้อมูล ณ {t2}'},
    // 一度も取得できていない取得元（last_ok_at が無い）。以前は「最後に確かめた日時」と成功の文を出していた
    failnone:{ja:'{t}に{src}を確かめに行きましたが、取得できませんでした。', en:'The check at {t} failed ({src}).', pt:'A verificação de {t} falhou ({src}).', vi:'Lần kiểm tra lúc {t} không thành công ({src}).', tl:'Hindi nagtagumpay ang pagsuri noong {t} ({src}).', es:'La verificación de {t} falló ({src}).', zh:'{t}的确认未能获取内容（{src}）。', id:'Pemeriksaan pada {t} gagal ({src}).', ko:'{t} 확인에 실패했습니다({src}).', ne:'{t} को जाँच असफल भयो ({src})।', tr:'{t} tarihindeki kontrol başarısız oldu ({src}).', my:'{t} တွင် စစ်ဆေးမှု မအောင်မြင်ပါ ({src})။', ur:'{t} کی جانچ ناکام رہی ({src})۔', th:'การตรวจสอบเมื่อ {t} ล้มเหลว ({src})'},
    stale:   {ja:'{src}を{t}から確かめられていません。この一覧はその時点の内容です。', en:'Not checked since {t} ({src}). This list is as of then.', pt:'Sem verificação desde {t} ({src}). Esta lista corresponde àquele momento.', vi:'Chưa kiểm tra từ {t} ({src}). Danh sách này là nội dung tại thời điểm đó.', tl:'Hindi pa nasusuri mula {t} ({src}). Ang listahang ito ay mula sa panahong iyon.', es:'Sin verificar desde {t} ({src}). Esta lista corresponde a ese momento.', zh:'自{t}起未能确认（{src}）。此列表为当时的内容。', id:'Belum diperiksa sejak {t} ({src}). Daftar ini sesuai keadaan saat itu.', ko:'{t} 이후 확인하지 못했습니다({src}). 이 목록은 그 시점 기준입니다.', ne:'{t} देखि जाँच हुन सकेको छैन ({src})। यो सूची त्यस बेलाको अवस्थाअनुसार हो।', tr:'{t} tarihinden beri kontrol edilemedi ({src}). Bu liste o tarih itibarıyladır.', my:'{t} ကတည်းက မစစ်ဆေးနိုင်ပါ ({src})။ ဤစာရင်းသည် ထိုအချိန်က အကြောင်းအရာ ဖြစ်သည်။', ur:'{t} کے بعد سے جانچ نہیں ہوئی ({src})۔ یہ فہرست اسی وقت کے مطابق ہے۔', th:'ไม่ได้ตรวจสอบตั้งแต่ {t} ({src}) รายการนี้เป็นข้อมูล ณ เวลานั้น'}
  };
  function ft(k) { return _ft[k][_fl] || _ft[k].en; }
  var LOCALE = {es: 'es-419', tl: 'fil', th: 'th-TH-u-ca-gregory'};

  // 日時は日本時間で出す（市・学校のページも日本時間で動くため）。日本語以外は (JST) を添える。
  function when(iso) {
    var d = new Date(iso);
    if (isNaN(d)) return '';
    if (_fl === 'ja') {
      var p = {};
      new Intl.DateTimeFormat('en-US', {timeZone: 'Asia/Tokyo', month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit', hourCycle: 'h23'})
        .formatToParts(d).forEach(function (x) { p[x.type] = x.value; });
      return p.month + '月' + p.day + '日 ' + (+p.hour) + '時' + p.minute + '分';
    }
    try {
      return d.toLocaleString(LOCALE[_fl] || _fl, {timeZone: 'Asia/Tokyo', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'}) + ' (JST)';
    } catch (e) { return iso; }
  }

  fetch('./data/fetch_status.json')
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (data) {
      var sources = data.sources || {};
      boxes.forEach(function (box) {
        var s = sources[MAP[box.id]];
        if (!s || !s.checked_at) return;
        var text, warn = false, pause = false;
        if (!s.ok && s.last_ok_at && s.pause_until && Date.now() < new Date(s.pause_until).getTime()) {
          text = ft('pause').replace('{t1}', when(s.pause_until)).replace('{t2}', when(s.last_ok_at));
          pause = true;
        } else if (!s.ok && s.last_ok_at) {
          text = ft('fail').replace('{t1}', when(s.checked_at)).replace('{t2}', when(s.last_ok_at));
          warn = true;
        } else if (!s.ok) {
          text = ft('failnone').replace('{t}', when(s.checked_at));
          warn = true;
        } else if (Date.now() - new Date(s.checked_at).getTime() > STALE_MS) {
          text = ft('stale').replace('{t}', when(s.last_ok_at || s.checked_at));
          warn = true;
        } else {
          text = ft('ok').replace('{t}', when(s.checked_at));
        }
        var p = document.createElement('p');
        p.className = 'fetch-checked' + (warn ? ' fetch-checked--warn' : '');
        p.textContent = (warn ? '⚠️ ' : pause ? '⏸ ' : '') + text.replace('{src}', ft(MAP[box.id]));
        box.parentNode.insertBefore(p, box.nextSibling);
      });
    })
    .catch(function () { /* 記録が読めなければ何も出さない（推測の日時は出さない） */ });
})();

/* ===== READ ALOUD（全ページ）=====
   2026-09-15 ユーザー採用。節の見出しの下に「🔊 読み上げる」を置き、その節の本文を
   ブラウザに内蔵された音声合成（speechSynthesis）で、表示中の言語のまま読み上げる。
   日本語の読み書きが難しい住民・高齢者・目の不自由な人に、耳で届けるため。

   ・ボタンはページ全体ではなく節ごと。review.html などは全文を一気に読むと長すぎて使えない。
     対象は main 内の h2.section-title と、index の「最新の動き」の各コーナー（h3.section-title.sub）、
     その「地域の取組」の下半分「東部まちづくりの動き」（h4.section-title.sub）。
     見出しの無い小さなコーナー（トップの「いまの状況」「今後のスケジュール」）は、そのラベル
     （.now-label / .upcoming-label）を見出しの代わりにする（2026-10-05 ユーザー指示）。
   ・表示中の言語の声が端末に無ければ、ボタン自体を出さない（押しても無音、がいちばんまずい）。
     ビルマ語の声はほとんどの端末に無く、タガログ語も端末しだい。声の一覧は非同期に届くので
     voiceschanged と数回の再確認で待つ。
   ・声は端末内のもの（localService）を優先する。ブラウザによっては端末外の音声サービスに
     本文を送って読む声しか無いが（Linux の Chrome など）、読むのは公開中の本文だけで、
     読者がボタンを押したときにしか動かない。新しい外部ドメインをページが読みにいくことはない。
   ・1文ずつ区切って順に渡す。Chrome は長い発話を途中で黙って止めることがある。
   ・読まないもの: 表示されていない要素（閉じた Q&A の答えは読む）、見出しの <small> 副題
     （英語表示では日本語の副題なので、英語の声で日本語を読むことになる）、地図と層の切り替え、
     ボタン類、目次、絵文字（声によっては「虫眼鏡」などと名前を読んでしまう）。表は行ごとに読む。
   ・日本語の地名の読み: 声が読み違えやすい地名は YOMI でかなに置き換えて渡す。
     【読みは事実なので、公表資料で確かめられたものだけを足すこと】（しのおか学園・おおくさ）。
   ・ボタンの文言は data-i18n（tts_play / tts_stop）。HTML に現れないので
     build_page_dicts.py の RUNTIME_KEYS に入れてある。
   ・こどもむけの切り替えで本文が作り直されたら（komaki:i18n-applied）、読み上げを止める。 */
(function () {
  var synth = window.speechSynthesis;
  if (!synth || typeof window.SpeechSynthesisUtterance !== 'function') return;
  var main = document.querySelector('main');
  if (!main) return;

  var lang = window.KomakiLang();
  var VOICE_LANGS = {ja: ['ja'], en: ['en'], pt: ['pt-br', 'pt'], vi: ['vi'], tl: ['fil', 'tl'],
                     es: ['es'], zh: ['zh-cn', 'cmn-hans-cn', 'zh-hans', 'zh'], id: ['id', 'in'],
                     ko: ['ko'], ne: ['ne'], tr: ['tr'], my: ['my'], ur: ['ur'], th: ['th']};
  /* 読みの分かっている名前だけ。推測で足さないこと（読みは事実）。出どころ：
     篠岡・大草＝市の公表資料、光ヶ丘・桃ヶ丘・陶・大城・桃陵＝各校が自分のホームページで使っているローマ字
     （fetch_schools.py の SCHOOLS の slug）、桃花台東・西＝新校名の表記（data/term_rules.json）。
     長い名前を先に置く（「桃花台東」を「桃花台」より先に）。「陶」は学校名のときだけ（陶業・陶器は変えない）。 */
  var YOMI = {ja: [['篠岡', 'しのおか'], ['大草', 'おおくさ'],
                   ['桃花台東', 'とうかだいひがし'], ['桃花台西', 'とうかだいにし'], ['桃花台', 'とうかだい'],
                   ['光ヶ丘', 'ひかりがおか'], ['桃ヶ丘', 'ももがおか'], ['桃陵', 'とうりょう'], ['大城', 'おおしろ'],
                   ['陶小学校', 'すえしょうがっこう'], ['陶小', 'すえしょう']]};
  var IS_JA = lang === 'ja';
  var CJKL = IS_JA || lang === 'zh';
  // 1回に渡す長さ。日本語・中国語・韓国語は1文字あたりの読み時間が長いので短めに切る。
  var MAX = CJKL ? 70 : lang === 'ko' ? 80 : lang === 'ne' ? 120 : 180;
  var COMMA = CJKL ? '、' : ', ';
  /* 速さ（2026-11-11）。目次の横の「読み上げの速さ」で選ぶ。localStorage の komaki_tts_rate（slow / fast、無し＝ふつう）。 */
  var RATES = {slow: 0.8, normal: 1, fast: 1.25};
  var rateKey = 'normal';
  try { var rk = localStorage.getItem('komaki_tts_rate'); if (rk === 'slow' || rk === 'fast') rateKey = rk; } catch (e) {}
  // 段落・項目・改行をまたぐときに置く間（ミリ秒。速さで割る）。続けて読むと別々の欄が1文に聞こえる
  var GAP = 380;

  var SKIP = 'script,style,noscript,svg,rt,select,input,textarea,button:not(.faq-q),' +
             '.tts-row,.page-toc,.page-recent,.leg-season-box,.east-quiz,.season-line,.hero-quiz-link,.hero-pcg-link,.leg-src,.plan-steps,.ask-tools,.ask-copy-hint,.ask-pick,.faq-q-icon,.section-updated,.bus-map-layers,.bus-area-map,' +
             '[hidden],[aria-hidden="true"],.section-title small,.orig-ja,.mc-ja,' +   // .mc-ja＝窓口で見せる日本語（外国語の声で日本語を読まない）
             '.now-more,.upcoming-more,' +  // 「くわしく見る →」などの案内リンクは読まない
             '.rev-more,.rev-back,.rev-partnav,.rev-num,' +
             '.xlinks,.faq-tools,.faq-filter-status,.faq-filter-other,.club-filter,.chk-tools';   // あわせて読みたい（CROSS LINKS）は案内なので読まない   // 検証と提案の2ページの行き来の札（REVIEW LINKS）
  var BLOCK = 'h2,h3,h4,h5,p,li,dt,dd,tr,caption,figcaption,blockquote,summary,.faq-q,div';
  // 札（「概要」などの分類ラベル）は直後の文とつなげて読むと意味が崩れるので、あとに読点を挟む
  var TAGLIKE = '[class*="tag"],[class*="badge"],[class*="label"],[class*="date"],[class*="cite"],time';
  var EMOJI = null, LETTER = null;
  try { EMOJI = new RegExp('[\\p{Extended_Pictographic}\\uFE0F\\u200D\\u20E3]', 'gu'); } catch (e) {}
  try { LETTER = new RegExp('[\\p{L}\\p{N}]', 'u'); } catch (e) {}

  var heads = Array.prototype.filter.call(
    // h4 はトップの「地域の取組」の下半分（東部まちづくりの動き）だけ。見出しが別なので
    // 読み上げも別にする（2026-09-27 ユーザー指示）。含めないと上の取組と続けて読んでしまう。
    main.querySelectorAll('h2.section-title, h3.section-title.sub, h4.section-title.sub, .now-label, .upcoming-label'),
    function (h) { return !h.closest('.group-head, .share, .related'); });
  if (!heads.length) return;

  function pickVoice() {
    var vs = [];
    try { vs = synth.getVoices() || []; } catch (e) {}
    var want = VOICE_LANGS[lang] || [lang];
    for (var i = 0; i < want.length; i++) {
      var hit = vs.filter(function (v) {
        var l = String(v.lang || '').toLowerCase().replace(/_/g, '-');
        return l === want[i] || l.indexOf(want[i] + '-') === 0;
      });
      if (hit.length) {
        hit.sort(function (a, b) {
          return ((b.localService ? 1 : 0) - (a.localService ? 1 : 0)) || ((b['default'] ? 1 : 0) - (a['default'] ? 1 : 0));
        });
        return hit[0];
      }
    }
    return null;
  }

  // 見出し h の節にある文字を、ブロック（段落・項目・表の行など）ごとに集める
  function blocksOf(h) {
    var root = h.closest('section') || h.parentNode;
    var i = heads.indexOf(h);
    var stop = (i + 1 < heads.length && root.contains(heads[i + 1])) ? heads[i + 1] : null;
    var FOLLOW = Node.DOCUMENT_POSITION_FOLLOWING;
    var out = [], cur = null, prevTag = null, n;
    /* 区切りや改行のある所は続けて読まない（2026-11-11 ユーザー指示）。
       ・ひとまとまり（unit）は「inline でないいちばん近い祖先」。横に並んだ札・日付・名前（flex の子）や
         段落・項目が別々のまとまりになり、あいだに間（GAP）が入る。表だけは行ごと（セルの間は読点）。
       ・<br>・<hr> をまたいだら、同じ要素の中でも新しいまとまりにする。 */
    var unitCache = new Map();
    function unitOf(pe) {
      if (unitCache.has(pe)) return unitCache.get(pe);
      var u = null, row = pe.closest('tr');
      if (row && root.contains(row)) u = row;
      for (var el = pe; !u && el && el !== root; el = el.parentElement) {
        var d = '';
        try { d = window.getComputedStyle(el).display || ''; } catch (e) {}
        if (d && d.indexOf('inline') !== 0 && d !== 'contents') u = el;
      }
      u = u || pe.closest(BLOCK) || pe;
      unitCache.set(pe, u);
      return u;
    }
    var brk = false;
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, null);
    while ((n = w.nextNode())) {
      if (n.nodeType === 1) { if (n.tagName === 'BR' || n.tagName === 'HR') brk = true; continue; }
      var pe = n.parentElement;
      if (!pe) continue;
      if (!(h.compareDocumentPosition(n) & FOLLOW)) continue;          // 見出しより前
      if (stop && (stop.compareDocumentPosition(n) & FOLLOW)) break;   // 次の見出しから先
      if (pe.closest(SKIP)) continue;
      // 表示されていないものは読まない。ただし畳まれている Q&A の答え（.faq-a）と、
      // スマートフォンで列ごと畳んだ賛否の声（.voice-card）は読む — 読み上げは
      // 画面の狭い端末でこそ使われるので、畳んだせいで声が丸ごと落ちては困る。
      if (!pe.closest('.faq-a, .voice-card') && !pe.getClientRects().length) continue;
      var t = n.nodeValue.replace(/\s+/g, ' ');
      var b = unitOf(pe);
      if (!t.trim()) {
        // 空白だけの文字（<span>文。</span> <span>文。</span> の間など）も1つの空白として残す。
        // 捨てると英語などで「grades.School」とつながり、文の区切り（". "）が見つからない。
        if (cur && cur.el === b && !/\s$/.test(cur.text)) { cur.text += ' '; cur.map.push({node: n, off: 0}); }
        continue;
      }
      var cell = pe.closest('td,th');
      var tag = pe.closest(TAGLIKE);
      function padMap(k) { while (cur.map.length < cur.text.length) cur.map.push(k); }
      if (!cur || cur.el !== b || brk) { cur = {el: b, text: '', cell: cell, map: []}; out.push(cur); }
      else if (cell && cell !== cur.cell) { cur.text += COMMA; padMap(null); cur.cell = cell; }
      else if (prevTag && prevTag !== tag) { cur.text += COMMA; padMap(null); }
      brk = false;
      prevTag = tag;
      // 連結後の1文字ずつに「どのテキストノードの何文字目か」を控える。
      // 文単位のハイライト（下の rangeOf）がこの対応表を使う。空白の潰し方が
      // ここと食い違うと範囲がずれるので、正規化はこのループの中だけで行う。
      var prevSpace = /\s$/.test(cur.text);
      for (var x = 0; x < n.nodeValue.length; x++) {
        var ch = n.nodeValue[x];
        if (/\s/.test(ch)) {
          if (prevSpace) continue;
          cur.text += ' '; cur.map.push({node: n, off: x}); prevSpace = true;
        } else {
          cur.text += ch; cur.map.push({node: n, off: x}); prevSpace = false;
        }
      }
    }
    return out;
  }

  /* 文に切る。**切るのは元のテキストのままの位置**で、読み上げ用の加工（絵文字を外す・
     地名の読みを置き換える）は切ったあとに1文ずつ行う。こうしておくと、文の範囲が
     元の文字位置のままなので、その範囲をそのまま画面のハイライトに使える
     （2026-09-22 に文単位のハイライトを入れたときにこの形へ変えた）。
     戻り値は [開始, 終了] の配列。 */
  // ピリオドで文を切らない略語（No. 7、Shinooka Elem. School、p. ej. など）
  var ABBR = /(?:^|[\s(（"“'‘·,])(?:No|Nos|Art|Arts|Vol|vol|Fig|Sec|Elem|Jr|Sr|St|Mr|Mrs|Ms|Dr|Prof|Dept|Div|Co|Inc|Ltd|vs|approx|est|ca|cf|e\.g|i\.e|ej|p|pp|ex|núm|pág|aprox|Sra?|Dra?|Av|örn|vb|mis|dll|dsb|hal|atbp|tel|Tel|nov|dez|dic|out|oct|set|sep|ago|jul|jun|abr|mar|fev|feb|jan|ene|seg|ter|qua|qui|sex|sáb|dom|lun|mié|jue|vie|[A-Z]|\d{1,2}|[①-⑳])$/;
  function sentenceRanges(text) {
    var out = [], re = /([。！？!?။।۔؟]|\.(?=\s))\s*/g, m, last = 0;
    while ((m = re.exec(text))) {
      if (m[1] === '.') {
        // 略語・番号（「1. 」）のあと、小文字や数字で続くときは切らない
        var before = text.slice(Math.max(last, m.index - 8), m.index);
        var after = text.charAt(re.lastIndex);
        if (ABBR.test(before) || /[a-zà-ÿ0-9]/.test(after)) continue;
      }
      out.push([last, m.index + m[1].length]);
      last = re.lastIndex;
    }
    if (last < text.length) out.push([last, text.length]);
    // 長すぎる文は読点・空白でさらに分ける（Chrome は長い発話を黙って止めることがある）。
    // 読点が無ければ、かぎ括弧の終わりか、助詞のあと（次がかな以外）で切る。語の途中では切らない。
    function cutIn(seg, min) {
      var cut = Math.max(seg.lastIndexOf('、'), seg.lastIndexOf('，'), seg.lastIndexOf(','), seg.lastIndexOf(' '),
                         seg.lastIndexOf('；'), seg.lastIndexOf(';'));
      if (cut >= min) return cut;
      var r2 = /[」』）)]|[はがをにでともへ](?=[^぀-ゟ])/g, mm, best = -1;
      while ((mm = r2.exec(seg))) best = mm.index;
      return best >= min ? best : -1;
    }
    var fine = [];
    out.forEach(function (r) {
      var a = r[0], b = r[1];
      while (b - a > MAX * 1.25) {   // 少しはみ出すだけなら切らない（短い切れ端だけが残るのを防ぐ）
        var cut = cutIn(text.slice(a, a + MAX), MAX / 3);
        if (cut < 0) cut = cutIn(text.slice(a, a + Math.round(MAX * 1.6)), MAX / 3);   // 少し長めに渡してでも切れ目を探す
        if (cut < 0) cut = MAX - 1;
        if (a + cut + 1 >= b) break;
        fine.push([a, a + cut + 1]);
        a = a + cut + 1;
      }
      if (b > a) fine.push([a, b]);
    });
    return fine;
  }

  /* 読み上げる文字列にする（声に渡す文字だけを直す。画面の文字とハイライトの範囲は変えない）。
     2026-11-11 に、全ページの「声に渡す文」を書き出して不自然だった所を直した：
     ・記号：文頭・文末の矢印（「くわしく →」）、※・■・★・#、Instagram の @アカウント名は渡さない。
       文中の「→」は、日本語では数字のそばなら「から」、ほかは読点。
     ・電話番号は1桁ずつ（「0568-73-9951」を引き算や大きな数に読ませない）。
     ・日本語：曜日の括弧（（月）→ 月曜日）、「〜」→「から」（頭に付く「〜11/15」は「まで」）、
       「11/15」→「11月15日」、番地の「2-4」→「2の4」、H21・R8 → 平成21年・令和8年、
       km²・㎡・ha、区切りの「／」「｜」「＝」と名前を並べる「・」は読点。
     ・日本語・中国語以外：日本語のまま出している部署名・資料名（かな・漢字）は渡さない
       （外国語の声がでたらめに読むため）。中国語は、かなを含む部分だけ渡さない。
     ・読みの分かっている名前を置き換える（YOMI）。 */
  var JP_RUN = /[぀-ヿ㐀-鿿々〆ー（）「」『』【】、。・･〜～：][぀-ヿ㐀-鿿々〆ー（）「」『』【】、。・･〜～：0-9０-９\s]*/g;
  var WEEK = {'月': 'げつ', '火': 'か', '水': 'すい', '木': 'もく', '金': 'きん', '土': 'ど', '日': 'にち'};
  function speakable(t) {
    if (EMOJI) t = t.replace(EMOJI, '');
    t = t.replace(/@[A-Za-z0-9_.]{3,}/g, ' ');
    t = t.replace(/[※＊■□◆◇★☆▶◀▲▼#＃]/g, ' ');
    t = t.replace(/^[\s→←↑↓↗↘⇒»›]+|[\s→←↑↓↗↘⇒»›]+$/g, '');
    t = t.replace(/0\d{1,4}-\d{1,4}-\d{3,4}/g, function (m) {
      return m.split('-').map(function (p) { return p.split('').join(' '); }).join(COMMA);
    });
    if (IS_JA) {
      t = t.replace(/[（(]([月火水木金土日])(?:曜日?)?(・祝)?[）)]/g, function (m, d, h) { return '、' + WEEK[d] + 'よう' + (h ? '、祝日' : ''); });
      t = t.replace(/(^|[^\d\/.])(\d{1,2})\/(\d{1,2})(?![\d\/])/g, function (m, pre, a, b) {
        return (+a >= 1 && +a <= 12 && +b >= 1 && +b <= 31) ? pre + a + '月' + b + '日' : m;
      });
      t = t.replace(/(^|[（(、])[〜～]\s*(\d+月\d+日|\d+月|\d+日)/g, '$1$2まで');
      t = t.replace(/\s*[〜～]\s*/g, 'から');
      t = t.replace(/(\d)\s*-\s*(?=\d)/g, '$1の');
      t = t.replace(/(^|[^A-Za-z0-9])([HR])(\d{1,2})(?![\dA-Za-z])年?/g, function (m, pre, e, n) { return pre + (e === 'H' ? '平成' : '令和') + n + '年'; });
      t = t.replace(/km²|㎢/g, '平方キロメートル').replace(/㎡|m²/g, '平方メートル').replace(/(\d)\s*ha(?![a-z])/g, '$1ヘクタール');
      t = t.replace(/\s*[→⇒]\s*/g, function (m, off, str) {
        return /\d/.test(str.slice(Math.max(0, off - 6), off)) || /^\s*[→⇒]\s*\d/.test(str.slice(off, off + 4)) ? 'から' : '、';
      });
      t = t.replace(/\s*[／｜|＝←]\s*/g, '、');
      t = t.replace(/[（(]\s*[）)]/g, ' ');   // 中身が無くなった括弧（@アカウント名を外したあとなど）
      // 「市・県・国」のように名前を並べる中点は読点に。カタカナ語の中の中点（ニュー・タウン）はそのまま
      t = t.replace(/・/g, function (m, off, str) {
        var a = str.charAt(off - 1), b = str.charAt(off + 1), k = /[ァ-ヶー]/;
        return (k.test(a) && k.test(b)) ? m : '、';
      });
    } else {
      t = t.replace(/\s*[→⇒←]\s*/g, COMMA);
      t = t.replace(/\s*[〜～]\s*$/, '').replace(/\s*[〜～]\s*/g, '–');
      if (lang === 'zh') {
        t = t.replace(/[぀-ヿ㐀-鿿々ー]+/g, function (m) { return /[ぁ-ゖァ-ヺ]/.test(m) ? ' ' : m; });
      } else {
        t = t.replace(JP_RUN, function (m) { return /[぀-ヿ㐀-鿿]/.test(m) ? ' ' : m; });
        t = t.replace(/[（(\[“"‘'「]\s*[）)\]”"’'」]/g, ' ');           // 中身が無くなった括弧
        t = t.replace(/\s+([,.;:)])/g, '$1').replace(/(?:[,:;]\s*){2,}/g, ', ').replace(/^[\s,.;:：]+|[\s,:;：]+$/g, '');
      }
    }
    (YOMI[lang] || []).forEach(function (p) { t = t.split(p[0]).join(p[1]); });
    t = t.replace(/\s+/g, ' ').replace(/、{2,}/g, '、').replace(/^[・、\s]+|[・、\s]+$/g, '');   // 区切りだけが端に残ることがある
    if (!t || (LETTER && !LETTER.test(t))) return '';
    return t;
  }

  /* 文の範囲（連結テキスト上の位置）から DOM の Range を作る。
     CSS Custom Highlight API があれば DOM を書き換えずに色を付けられるので、
     i18n.js の textContent 差し替えともぶつからない。非対応のブラウザでは
     null を返し、従来どおり段落ごとのハイライトだけが残る。 */
  function rangeOf(b, from, to) {
    if (!b.map || !b.map.length) return null;
    var a = null, z = null;
    for (var i = from; i < to && i < b.map.length; i++) { if (b.map[i]) { a = b.map[i]; break; } }
    for (var j = Math.min(to, b.map.length) - 1; j >= from; j--) { if (b.map[j]) { z = b.map[j]; break; } }
    if (!a || !z) return null;
    try {
      var r = document.createRange();
      r.setStart(a.node, a.off);
      r.setEnd(z.node, z.off + 1);
      return r;
    } catch (e) { return null; }
  }

  // --- 再生
  var token = 0, current = null, activeBtn = null, lit = null;

  /* いま読んでいる文だけを濃く光らせる（2026-09-22 追加）。音だけでは文章のどこを
     読んでいるか分からず、漢字が読めない子や日本語を学んでいる読者が文字を目で
     追えない。CSS Custom Highlight API を使うので **DOM は一切書き換えない** —
     span で包む実装にすると i18n.js の textContent 差し替えと毎回ぶつかる。
     非対応のブラウザでは段落ごとの .tts-reading だけが残り、従来と同じ見え方になる。 */
  var SENT_HL = (window.CSS && window.CSS.highlights && window.Highlight) ? new window.Highlight() : null;
  if (SENT_HL) { try { window.CSS.highlights.set('tts-sentence', SENT_HL); } catch (e) { SENT_HL = null; } }

  /* 畳まれている所を読むときは開く。閉じたままだと、光らせても読者には見えない。
     ⚠️ 関数名に reveal は使わないこと — 同じブロックの下に、読み上げボタン自体の
     表示を切り替える reveal() が既にある（同名だと後の定義が勝って無効化される）。 */
  function openIfFolded(el) {
    if (!el || !el.closest) return;
    var a = el.closest('.faq-a');
    if (a && !a.classList.contains('open')) {
      var q = a.previousElementSibling;
      if (q && q.classList.contains('faq-q')) q.click();   // 既存のアコーディオン処理に任せる
    }
    var col = el.closest('.voices-col.is-collapsed');
    if (col) {
      var head = col.querySelector('.voices-col-header');
      if (head) head.click();
    }
  }

  function highlight(item) {
    var el = item && item.el;
    if (lit !== el) {
      if (lit) lit.classList.remove('tts-reading');
      lit = el;
      if (el) {
        openIfFolded(el);
        el.classList.add('tts-reading');
        try {
          el.scrollIntoView({
            block: item.near ? 'nearest' : 'center',
            behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
          });
        } catch (e) { }
      }
    }
    if (!SENT_HL) return;
    SENT_HL.clear();
    if (!item || !item.b) return;
    var r = rangeOf(item.b, item.from, item.to);
    if (r) SENT_HL.add(r);
  }
  function setActive(btn) {
    if (activeBtn) {
      activeBtn.setAttribute('aria-pressed', 'false');
      activeBtn.children[0].hidden = false;
      activeBtn.children[1].hidden = true;
    }
    activeBtn = btn;
    if (btn) {
      btn.setAttribute('aria-pressed', 'true');
      btn.children[0].hidden = true;
      btn.children[1].hidden = false;
    }
  }
  function stop() {
    token++;
    current = null;
    try { synth.cancel(); } catch (e) {}
    setActive(null);
    highlight(null);
  }
  // h は見出し1つ、または見出しの配列（「このページを通して読む」）。見出しの文字は blocksOf が先頭に拾う
  function play(h, btn) {
    var voice = pickVoice();
    stop();
    if (!voice) return;
    var queue = [];
    var list = Array.isArray(h) ? h : [h];
    list.forEach(function (hd) {
      blocksOf(hd).forEach(function (b) {
        sentenceRanges(b.text).forEach(function (r) {
          var say = speakable(b.text.slice(r[0], r[1]));
          if (say) queue.push({el: b.el, s: say, b: b, from: r[0], to: r[1]});
        });
      });
    });
    run(queue, btn, voice);
  }
  function run(queue, btn, voice) {
    if (!queue.length) return;
    var my = token;
    setActive(btn);
    var prev = null;
    function speak(item) {
      if (my !== token) return;
      highlight(item);
      var u = new SpeechSynthesisUtterance(item.s);
      u.voice = voice;
      u.lang = voice.lang;
      u.rate = RATES[rateKey] || 1;   // 途中で速さを変えたら、次の文から効く
      u.onend = next;
      u.onerror = function () { if (my === token) next(); };
      current = u;   // 参照を持っておかないと、Chrome では読み終わりの合図が来ないことがある
      synth.speak(u);
    }
    function next() {
      if (my !== token) return;
      var item = queue.shift();
      if (!item) { stop(); return; }
      // まとまり（段落・項目・改行）が変わるときは間を置く。同じまとまりの中の文は続けて読む
      var gap = (prev && prev.b !== item.b) ? Math.round(GAP / (RATES[rateKey] || 1)) : 0;
      prev = item;
      if (gap) setTimeout(function () { speak(item); }, gap); else speak(item);
    }
    // cancel() の直後に speak() すると、読み始めずに捨てられるブラウザがある
    setTimeout(next, 80);
  }

  // --- ボタン
  var rows = [];
  /* 節の本文ではない所（東部たんけんクイズ）を、同じ声・同じ速さで読む（2026-12-27、日次アイデア 12/12）。
     js/quiz.js が問題ごとに button() を呼ぶ。lines() は押したときに読む [{el, text}] を返す
     （答える前は問題と選択肢だけ。正解は答えたあとにしか渡さない — quiz.js 側の決まり）。 */
  var extra = null;
  window.KomakiSpeak = {
    button: function (lines) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'tts-btn';
      b.setAttribute('aria-pressed', 'false');
      b.innerHTML = '<span data-i18n="tts_play">🔊 読み上げる</span><span data-i18n="tts_stop" hidden>■ 止める</span>';
      var ref = rows[0] && rows[0].querySelector('.tts-btn');   // 辞書が入ったあとに作るので、訳は節のボタンから写す
      if (ref) { b.children[0].textContent = ref.children[0].textContent; b.children[1].textContent = ref.children[1].textContent; }
      b.hidden = !pickVoice();
      extra = b;
      b.addEventListener('click', function () {
        if (activeBtn === b) { stop(); return; }
        var voice = pickVoice(), queue = [];
        stop();
        if (!voice) return;
        lines().forEach(function (x) {
          var unit = {el: x.el};   // 問題・選択肢ごとに間を置くための目印
          sentenceRanges(x.text).forEach(function (r) {
            var say = speakable(x.text.slice(r[0], r[1]));
            if (say) queue.push({el: x.el, s: say, b: unit, near: true});
          });
        });
        run(queue, b, voice);
        if (window.KomakiCount) window.KomakiCount('tts/quiz');
      });
      return b;
    },
    stop: function (b) { if (b && activeBtn === b) stop(); }
  };
  heads.forEach(function (h) {
    var row = document.createElement('div');
    row.className = 'tts-row';
    row.hidden = true;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tts-btn';
    btn.setAttribute('aria-pressed', 'false');
    btn.innerHTML = '<span data-i18n="tts_play">🔊 読み上げる</span><span data-i18n="tts_stop" hidden>■ 止める</span>';
    btn.addEventListener('click', function () {
      if (activeBtn === btn) stop(); else play(h, btn);
    });
    row.appendChild(btn);
    // 小さなコーナー：「いまの状況」は本文の下、「今後のスケジュール」はラベルのすぐ後（横並びの帯の中）
    var nowBody = h.classList.contains('now-label') && h.parentNode.querySelector('.now-body');
    if (nowBody) { row.classList.add('tts-row--corner'); nowBody.appendChild(row); }
    else if (h.classList.contains('upcoming-label')) { row.classList.add('tts-row--corner'); h.insertAdjacentElement('afterend', row); }
    else {
      var after = h.nextElementSibling;
      (after && after.classList.contains('section-updated') ? after : h).insertAdjacentElement('afterend', row);
    }
    rows.push(row);
  });

  /* 目次の横（「文字の大きさ」の隣）に「このページを通して読む」と速さ（2026-11-11）。
     目次の無いページ（予定ページ・404）には出さない。声が無い言語では節ごとのボタンと同じく隠す。 */
  var fsCtrl = document.querySelector('.page-toc .fs-ctrl');
  if (fsCtrl) {
    var ctrl = document.createElement('div');
    ctrl.className = 'tts-ctrl';
    ctrl.hidden = true;
    var allBtn = document.createElement('button');
    allBtn.type = 'button';
    allBtn.className = 'tts-btn tts-all-btn';
    allBtn.setAttribute('aria-pressed', 'false');
    allBtn.innerHTML = '<span data-i18n="tts_all">🔊 通して読む</span><span data-i18n="tts_stop" hidden>■ 止める</span>';
    allBtn.addEventListener('click', function () {
      if (activeBtn === allBtn) { stop(); return; }
      play(heads.filter(function (h) { return h.getClientRects().length; }), allBtn);
      if (window.KomakiCount) window.KomakiCount('tts/all');
    });
    ctrl.appendChild(allBtn);
    var grp = document.createElement('span');
    grp.className = 'tts-rate';
    grp.setAttribute('role', 'group');
    grp.setAttribute('aria-labelledby', 'tts-rate-label');
    grp.innerHTML = '<span class="fs-label" id="tts-rate-label" data-i18n="tts_rate_label">速さ</span>';
    var rateBtns = [];
    [['slow', 'tts_rate_slow', 'ゆっくり'], ['normal', 'tts_rate_normal', 'ふつう'], ['fast', 'tts_rate_fast', 'はやい']].forEach(function (r) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'tts-rate-btn';
      b.setAttribute('data-i18n', r[1]);
      b.textContent = r[2];
      b.setAttribute('aria-pressed', r[0] === rateKey ? 'true' : 'false');
      b.addEventListener('click', function () {
        rateKey = r[0];
        try { if (rateKey === 'normal') localStorage.removeItem('komaki_tts_rate'); else localStorage.setItem('komaki_tts_rate', rateKey); } catch (e) {}
        rateBtns.forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        if (window.KomakiCount && rateKey !== 'normal') window.KomakiCount('tts/rate-' + rateKey);
      });
      rateBtns.push(b);
      grp.appendChild(b);
    });
    ctrl.appendChild(grp);
    fsCtrl.insertAdjacentElement('afterend', ctrl);
    rows.push(ctrl);
  }

  function reveal() {
    var ok = !!pickVoice();
    rows.forEach(function (r) { r.hidden = !ok; });
    if (extra) extra.hidden = !ok;
    if (!ok && activeBtn) stop();
  }
  reveal();
  try { synth.addEventListener('voiceschanged', reveal); } catch (e) { synth.onvoiceschanged = reveal; }
  [400, 1500, 4000].forEach(function (ms) { setTimeout(reveal, ms); });

  try { synth.cancel(); } catch (e) {}   // 前のページで読みかけていたものを残さない
  document.addEventListener('komaki:i18n-applied', function () { if (activeBtn) stop(); });
  window.addEventListener('pagehide', function () { try { synth.cancel(); } catch (e) {} });
})();

/* ===== GLOSSARY POP（全ページ・日本語／こどもむけ／英語）=====
   2026-12-27（日次アイデア 12/9）。本文の中の「ことばメモ」の言葉（about.html#glossary の10語）に点線を付け、
   ふれる・押す・Tab で止まると、その場で意味を出す。むずかしい言葉のたびにページを移らなくて済むように。
   ・意味の文は about のページ別辞書（gloss_t_* / gloss_d_*）を、最初にふれたときに1回だけ読みに行く（ふだんは読まない）。
   ・付けるのは辞書から流した本文（p・li・td・dd）だけ。見出し・リンク・ボタン・Q&A の問い・原文併記・自動の見出しには付けない。
   ・1つの言葉につき、節ごとに最初の1か所。「学校再編」「学区」は何度も出るので、ページで最初の1か所だけ
     （Q&A の答えでは付けない）。Q&A の答えは、それぞれを1つの節と同じに数える。
   ・日本語は前後が漢字・カタカナのとき付けない（「篠岡地区学校再編計画」「通学区域審議会」のような名前の一部を避ける）。
   ・ほかの言語は語形が変わるので付けていない。足すときは当たり方を数えてから TERMS に足す。
   ・文字は変えずに span で包むだけなので、読み上げ・検索・原文併記の文は変わらない。
     辞書が入れ直されると包みは消えるので、komaki:i18n-applied のたびに付け直す。 */
(function () {
  var main = document.querySelector('main');
  if (!main) return;
  var lang = window.KomakiLang();
  // [辞書のキーの後ろ, 言葉, ページで1か所だけか]
  var TERMS = {
    ja: [['kangaeru', /学校を考える会/g], ['saihen', /学校再編(?!だより)/g, 1], ['tekisei', /適正規模/g], ['ikkan', /小中一貫(?:教育|校)?/g],
         ['gimu', /義務教育学校/g], ['gakku', /通学区域|学区/g, 1], ['tsugakudan', /通学団/g],
         ['pubcom', /パブリックコメント|パブコメ(?! ?ジェネレータ)/g], ['kyougikai', /地域協議会/g], ['chiikiikou', /部活動の地域移行|地域移行/g]],
    en: [['saihen', /\bschool reorgani[sz]ation\b/gi, 1], ['tekisei', /\bappropriate (?:school )?size\b/gi],
         ['ikkan', /\bintegrated elementary[–-](?:and[ -])?junior high(?: school)?(?: education)?\b/gi],
         ['gimu', /\bcompulsory education schools?\b/gi], ['gakku', /\bschool districts?\b/gi, 1],
         ['tsugakudan', /\bwalking groups?\b/gi], ['pubcom', /\bpublic comments?\b(?! (?:generator|cases))/gi],
         ['kyougikai', /\bcommunity councils?\b/gi]]
  }[lang];
  if (!TERMS) return;
  var SKIP = 'a,button,summary,label,h1,h2,h3,h4,h5,h6,[role="button"],[data-hl],[aria-hidden="true"],.faq-q,.orig-ja,.breadcrumb,' +
             '.page-toc,.tts-row,.share,.related,.xlinks,.east-quiz,.gloss-list,.gloss-pointer,.now-bar,.upcoming-bar,.bus-map-card,.leg-src,.pf-src,.contact-box,.mc-card,.ask-tools,.ask-pick';
  var KANJI = /[一-鿿々ァ-ヶー]/;
  var defs = null, pop = null, cur = null, pinned = false, timer = null, counted = false;

  function load() {
    var name = lang === 'ja' && isKids() ? 'ja-kids' : lang;
    if (defs && defs.name === name) return defs.p;
    var s = document.querySelector('script[src*="js/main.js"]');
    var url = (s ? s.src.replace(/js\/main\.js.*$/, '') : './') + 'data/i18n/pages/about.' + name + '.json';
    defs = {name: name, p: fetch(url).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })};
    defs.p.catch(function () { defs = null; });
    return defs.p;
  }
  function isKids() { try { return localStorage.getItem('komaki_kids') === '1'; } catch (e) { return false; } }

  function hide() {
    clearTimeout(timer);
    if (cur) { cur.setAttribute('aria-expanded', 'false'); cur.removeAttribute('aria-describedby'); }
    cur = null; pinned = false;
    if (pop) pop.hidden = true;
  }
  function place(w) {
    var r = w.getClientRects()[0] || w.getBoundingClientRect();
    var dw = document.documentElement.clientWidth, gap = 8;
    pop.style.left = Math.max(12, Math.min(r.left, dw - pop.offsetWidth - 12)) + window.pageXOffset + 'px';
    var last = w.getClientRects(); last = last[last.length - 1] || r;
    var bar = document.querySelector('.share-sticky'), foot = window.innerHeight - (bar ? bar.offsetHeight : 0);
    var below = last.bottom + gap, above = r.top - gap - pop.offsetHeight;
    pop.style.top = (below + pop.offsetHeight > foot && above > 0 ? above : below) + window.pageYOffset + 'px';
  }
  function show(w, pin) {
    clearTimeout(timer);
    if (cur && cur !== w) hide();
    cur = w; pinned = pin || pinned;
    load().then(function (d) {
      if (cur !== w) return;
      var k = w.getAttribute('data-gloss'), t = d['gloss_t_' + k], x = d['gloss_d_' + k];
      if (!t || !x) { hide(); return; }
      if (!pop) {
        pop = document.createElement('div');
        pop.className = 'gloss-pop'; pop.id = 'gloss-pop'; pop.setAttribute('role', 'tooltip');
        pop.appendChild(document.createElement('strong')); pop.appendChild(document.createElement('span'));
        pop.addEventListener('mouseenter', function () { clearTimeout(timer); });
        pop.addEventListener('mouseleave', later);
        document.body.appendChild(pop);
      }
      pop.children[0].textContent = t; pop.children[1].textContent = x;
      pop.hidden = false;
      w.setAttribute('aria-expanded', 'true'); w.setAttribute('aria-describedby', 'gloss-pop');
      place(w);
      if (!counted && window.KomakiCount) { counted = true; window.KomakiCount('gloss/open'); }
    }).catch(function () { hide(); });
  }
  function later() { clearTimeout(timer); if (!pinned) timer = setTimeout(hide, 250); }

  function wrap(node, from, to, key) {
    var mid = node.splitText(from), rest = mid.splitText(to - from);
    var w = document.createElement('span');
    w.className = 'gloss-w'; w.tabIndex = 0;
    w.setAttribute('role', 'button'); w.setAttribute('aria-expanded', 'false'); w.setAttribute('data-gloss', key);
    mid.parentNode.insertBefore(w, mid); w.appendChild(mid);
    w.addEventListener('mouseenter', function () { clearTimeout(timer); timer = setTimeout(function () { show(w, false); }, 120); });
    w.addEventListener('mouseleave', later);
    w.addEventListener('focus', function () { show(w, false); });
    w.addEventListener('blur', function () { if (cur === w) hide(); });
    w.addEventListener('click', function (e) { e.stopPropagation(); if (cur === w && pinned) hide(); else show(w, true); });
    w.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); w.click(); } });
    return rest;
  }
  function mark() {
    hide();
    main.querySelectorAll('.gloss-w').forEach(function (w) {
      var p = w.parentNode;
      while (w.firstChild) p.insertBefore(w.firstChild, w);
      p.removeChild(w); p.normalize();
    });
    var page = {}, bySec = new Map();
    main.querySelectorAll('[data-i18n],[data-i18n-html]').forEach(function (el) {
      if (!el.closest('p,li,td,dd') || el.closest(SKIP)) return;
      // Q&A の答えは1問ずつ開いて読むので、それぞれを1つの節と同じに数える
      var fold = el.closest('.faq-a'), sec = fold || el.closest('section') || main, done = bySec.get(sec);
      if (!done) bySec.set(sec, done = {});
      var nodes = [], tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), n;
      while ((n = tw.nextNode())) nodes.push(n);
      nodes.forEach(function (node) {
        while (node) {
          if (!node.parentElement || node.parentElement.closest(SKIP)) return;
          var text = node.nodeValue, hit = null;
          TERMS.forEach(function (t) {
            if (done[t[0]] || (t[2] && (fold || page[t[0]]))) return;
            var m; t[1].lastIndex = 0;
            while ((m = t[1].exec(text))) {
              var a = m.index, b = a + m[0].length;
              if (lang === 'ja' && ((a && KANJI.test(text.charAt(a - 1))) || KANJI.test(text.charAt(b)))) continue;
              if (!hit || a < hit[0]) hit = [a, b, t[0]];
              break;
            }
          });
          if (!hit) return;
          done[hit[2]] = page[hit[2]] = 1;
          node = wrap(node, hit[0], hit[1], hit[2]);
        }
      });
    });
  }
  document.addEventListener('komaki:i18n-applied', mark);
  if (document.documentElement.classList.contains('i18n-ready')) mark();
  document.addEventListener('click', function (e) { if (cur && !(pop && pop.contains(e.target))) hide(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && cur) hide(); });
  window.addEventListener('resize', function () { if (cur) hide(); });
})();

/* ===== SINCE LAST VISIT（index.html「最新の動き」）=====
   2026-09-15 ユーザー採用。前回このページを見たときに無かった項目に「前回から」の印を付ける。
   毎日のぞきに来る保護者が、30日ぶん並んだ一覧から「何が増えたか」を目で探さずに済むように。
   読者は何も操作しない（チェックを入れる方式ではない）。

   ・比べるのは日付ではなく「前回表示した項目の目印」の集合。日付だと、同じ日に2回来たとき
     その日の項目を見たかどうかが分からない。目印は表示言語に左右されないもの
     （リンク先 URL、見出しの原文 data-hl、更新履歴は data-key）。
   ・初めて来た人（記録が無い人）には印を付けない。全部に印が付くと意味が無い。
   ・「前回」の記録はタブを開いている間 sessionStorage に持ち続ける（SNAP_MS まで）。開いた瞬間に
     「見た」と上書きするので、そうしないと再読み込みで印が消えてしまう。
   ・印の文字は CSS の ::after { content: attr(data-unseen) } で出す。読み上げ・原文併記は
     textContent を拾うので、普通の文字で入れると「前回から」が混ざる。
   ・学校HPのカードの「新着」（7日以内）とは別物。混同しないよう、言葉も色も変えてある。
   ・記録は端末の localStorage（komaki_seen_items）だけ。どこにも送らない。KEEP_DAYS を過ぎた目印は捨てる。
   ・各コーナーは非同期に描かれ、見出しの訳でも書き換わるので、MutationObserver で追いかける。
     コーナーの描画クラス名を変えたら、下の CORNERS も直すこと。 */
(function () {
  var latest = document.getElementById('latest');
  if (!latest) return;

  var STORE = 'komaki_seen_items', SNAP = 'komaki_seen_prev';
  var SNAP_MS = 60 * 60 * 1000, KEEP_DAYS = 120;
  var lang = window.KomakiLang();
  var kids = false;
  try { kids = lang === 'ja' && localStorage.getItem('komaki_kids') === '1'; } catch (e) {}
  var LABEL = {ja: '前回から', kids: 'まえに 見たあと', en: 'Since last visit', pt: 'Desde a última visita',
               vi: 'Mới từ lần trước', tl: 'Bago mula sa huling bisita', es: 'Desde tu última visita',
               zh: '上次访问后新增', id: 'Baru sejak kunjungan terakhir', ko: '지난 방문 이후', ne: 'अघिल्लो पटकदेखि', tr: 'Son ziyaretten beri',
               my: 'နောက်ဆုံးလာပြီးနောက် အသစ်', ur: 'پچھلی آمد کے بعد سے', th: 'ใหม่ตั้งแต่ครั้งก่อน'};
  var SUMMARY = {
    ja: function (n) { return n ? '前回ご覧になったあとに増えた項目が ' + n + ' 件あります（「前回から」の印）。' : '前回ご覧になったあとに増えた項目はありません。'; },
    kids: function (n) { return n ? 'まえに 見たあと ふえた ものが ' + n + 'こ あります。' : 'まえに 見たあと ふえた ものは ありません。'; },
    en: function (n) { return n ? n + (n === 1 ? ' item has' : ' items have') + ' appeared since your last visit (marked "Since last visit").' : 'Nothing new since your last visit.'; },
    pt: function (n) { return n ? n + (n === 1 ? ' item novo' : ' itens novos') + ' desde a sua última visita (marcados “Desde a última visita”).' : 'Nada de novo desde a sua última visita.'; },
    vi: function (n) { return n ? 'Có ' + n + ' mục mới kể từ lần bạn xem trước (đánh dấu “Mới từ lần trước”).' : 'Không có gì mới kể từ lần bạn xem trước.'; },
    tl: function (n) { return n ? n + ' bagong item mula sa iyong huling bisita (may markang “Bago mula sa huling bisita”).' : 'Walang bago mula sa iyong huling bisita.'; },
    es: function (n) { return n ? n + (n === 1 ? ' elemento nuevo' : ' elementos nuevos') + ' desde tu última visita (marcados «Desde tu última visita»).' : 'Nada nuevo desde tu última visita.'; },
    zh: function (n) { return n ? '自您上次访问以来新增了 ' + n + ' 项（标有“上次访问后新增”）。' : '自您上次访问以来没有新增内容。'; },
    id: function (n) { return n ? 'Ada ' + n + ' item baru sejak kunjungan terakhir Anda (bertanda “Baru sejak kunjungan terakhir”).' : 'Tidak ada yang baru sejak kunjungan terakhir Anda.'; },
    ko: function (n) { return n ? '지난 방문 이후 ' + n + '건이 새로 올라왔습니다(“지난 방문 이후” 표시).' : '지난 방문 이후 새로 올라온 항목은 없습니다.'; },
    ne: function (n) { return n ? 'अघिल्लो पटक हेर्नुभएयता ' + n + ' वटा नयाँ कुरा थपिएका छन् (“अघिल्लो पटकदेखि” चिन्ह लगाइएको)।' : 'अघिल्लो पटक हेर्नुभएयता नयाँ केही छैन।'; },
    tr: function (n) { return n ? 'Son ziyaretinizden beri ' + n + ' yeni öğe var (“Son ziyaretten beri” işaretli).' : 'Son ziyaretinizden beri yeni bir şey yok.'; },
    my: function (n) { return n ? 'သင် နောက်ဆုံးလာပြီးနောက် အသစ် ' + n + ' ခု ရှိသည်။' : 'သင် နောက်ဆုံးလာပြီးနောက် အသစ် မရှိပါ။'; },
    ur: function (n) { return n ? 'آپ کی پچھلی آمد کے بعد ' + n + ' نئی چیزیں شامل ہوئیں (“پچھلی آمد کے بعد سے” کے نشان کے ساتھ)۔' : 'آپ کی پچھلی آمد کے بعد کچھ نیا نہیں۔'; },
    th: function (n) { return n ? 'มีรายการใหม่ ' + n + ' รายการตั้งแต่ที่คุณเข้าชมครั้งก่อน (มีเครื่องหมาย “ใหม่ตั้งแต่ครั้งก่อน”)' : 'ไม่มีอะไรใหม่ตั้งแต่ที่คุณเข้าชมครั้งก่อน'; }
  };
  var which = kids ? 'kids' : lang;
  var label = LABEL[which] || LABEL.en;
  var summaryFn = SUMMARY[which] || SUMMARY.en;

  // [コンテナ, 項目, 目印の取り方, 印を付ける要素（null なら項目そのもの）]
  // 印はリンク（<a>）には付けない。外部リンクの「↗」が同じ ::after を使っていて、印の文字が消える。
  var CORNERS = [
    ['official-news-container', '.official-news-item', function (li) { var a = li.querySelector('a[href]'); return a && 'n|' + a.getAttribute('href'); }, '.official-news-item-inner'],
    ['school-news-container', '.school-items li', function (li) { var a = li.querySelector('a[href]'); return a && 's|' + a.getAttribute('href'); }, null],
    ['community-actions-container', '.action-item', function (li) { var t = li.querySelector('.action-title'); return t && 'a|' + t.getAttribute('data-hl'); }, '.action-head'],
    ['tobu-actions-container', '.tobu-item', function (li) { var t = li.querySelector('.tobu-title'); return t && 't|' + (li.getAttribute('data-date') || '') + '|' + t.getAttribute('data-hl'); }, '.tobu-head'],
    ['site-updates-container', '.update-item', function (li) { var k = li.getAttribute('data-key'); return k && 'u|' + k; }, '.update-meta']
  ];

  function today() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  // localStorage / sessionStorage は参照するだけで例外になる環境がある（保存を禁止したブラウザなど）
  function readJson(name, key) {
    try { var v = window[name].getItem(key); return v ? JSON.parse(v) : null; } catch (e) { return null; }
  }
  function writeJson(name, key, val) {
    try { window[name].setItem(key, JSON.stringify(val)); } catch (e) {}
  }

  // 前回の記録。タブを開いている間は最初に読んだものを使い続ける。
  var stored = readJson('localStorage', STORE);          // {目印: 最後に見た日}
  var snap = readJson('sessionStorage', SNAP);           // {at: ms, seen: {…} | null}
  if (!snap || typeof snap.at !== 'number' || Date.now() - snap.at > SNAP_MS) {
    snap = {at: Date.now(), seen: (stored && typeof stored === 'object') ? stored : null};
    writeJson('sessionStorage', SNAP, snap);
  }
  var prev = snap.seen;   // null なら初めての訪問

  var summary = document.createElement('p');
  summary.className = 'since-last-summary';
  summary.hidden = true;
  summary.setAttribute('aria-live', 'polite');
  var lead = latest.querySelector('.school-lead');
  (lead || latest.querySelector('h2')).insertAdjacentElement('afterend', summary);

  var timer = null;
  function run() {
    timer = null;
    var cur = stored && typeof stored === 'object' ? stored : {};
    var t = today(), count = 0, any = false;
    CORNERS.forEach(function (c) {
      var box = document.getElementById(c[0]);
      if (!box) return;
      box.querySelectorAll(c[1]).forEach(function (li) {
        var key = c[2](li);
        if (!key) return;
        any = true;
        var unseen = !!prev && !Object.prototype.hasOwnProperty.call(prev, key);
        var target = c[3] ? li.querySelector(c[3]) : li;
        li.classList.toggle('unseen-item', unseen);
        if (target) {
          if (unseen) target.setAttribute('data-unseen', label);
          else target.removeAttribute('data-unseen');
        }
        if (unseen) count++;
        cur[key] = t;
      });
    });
    // 古い目印を捨てて保存
    var limit = new Date(Date.now() - KEEP_DAYS * 864e5);
    var lim = limit.getFullYear() + '-' + String(limit.getMonth() + 1).padStart(2, '0') + '-' + String(limit.getDate()).padStart(2, '0');
    Object.keys(cur).forEach(function (k) { if (!(cur[k] >= lim)) delete cur[k]; });
    stored = cur;
    writeJson('localStorage', STORE, cur);
    if (prev && any) {
      summary.textContent = summaryFn(count);
      summary.classList.toggle('since-last-summary--none', !count);
      summary.hidden = false;
    }
  }
  function schedule() { if (!timer) timer = setTimeout(run, 120); }

  if (window.MutationObserver) {
    var mo = new MutationObserver(schedule);
    CORNERS.forEach(function (c) {
      var box = document.getElementById(c[0]);
      if (box) mo.observe(box, {childList: true, subtree: true});
    });
  }
  schedule();
})();

/* ===== HASHTAGS / PRIVACY TOGGLE（2026-10-24 ユーザー指示） =====
   ・SNS で触れてもらうときのハッシュタグ5つを、全ページの共有欄（#share）の説明文の下に出し、
     まとめてコピーできるようにする。共有ボタンの投稿文にも SHARE BUTTONS（withTags）が添える。
     タグは固有名なので、どの言語でも日本語のまま（site.html#spread の各言語の説明にもそう書いてある）。
   ・site.html#spread の投稿の例文（.spread-ex）にも「コピー」ボタンを付ける。
   ・site.html#privacy の「この端末では数えない」ボタン（#nocount-btn）。COUNTER（ファイル冒頭）が読む
     localStorage の komaki_nocount を出し入れする。
   文言は辞書（share_tags_* / spread_copy / privacy_*、RUNTIME_KEYS）を隠し要素で受け取る。
   タグを変えるときは TAGS と、site.html#spread を一緒に直すこと。 */
(function () {
  var TAGS = window.KomakiTags;

  var tpl = document.createElement('div');
  tpl.hidden = true;
  document.body.appendChild(tpl);
  function tplSpan(key, ja) {
    var el = document.createElement('span');
    el.setAttribute('data-i18n', key);
    el.textContent = ja;
    tpl.appendChild(el);
    return el;
  }
  var okTpl = tplSpan('share_tags_copied', 'コピーしました。投稿に貼り付けてください');
  var ngTpl = tplSpan('share_copy_failed', 'コピーできませんでした');
  var onTpl = tplSpan('privacy_state_off', 'この端末では、閲覧数を数えていません。');
  var offTpl = tplSpan('privacy_state_on', 'この端末の閲覧も、数に入っています。');
  var btnOnTpl = tplSpan('privacy_btn_stop', 'この端末では数えない');
  var btnOffTpl = tplSpan('privacy_btn_resume', 'この端末でも数える');
  var blockedTpl = tplSpan('privacy_state_dnt', 'このブラウザは「追跡しない」設定なので、閲覧数を数えていません。');

  function copyText(text, cb) {
    function fallback() {
      try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.cssText = 'position:absolute;left:-9999px;top:0;';
        document.body.appendChild(ta);
        ta.select();
        var r = document.execCommand('copy');
        document.body.removeChild(ta);
        return r;
      } catch (e) { return false; }
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { cb(true); }, function () { cb(fallback()); });
    } else cb(fallback());
  }
  function flash(msg, okFlag) {
    msg.textContent = okFlag ? okTpl.textContent : ngTpl.textContent;
    msg.classList.add('is-visible');
    clearTimeout(msg._t);
    msg._t = setTimeout(function () { msg.classList.remove('is-visible'); msg.textContent = ''; }, 3000);
  }

  // --- 共有欄のタグ（本文の共有欄だけ。固定バーは狭いので入れない）---
  var shareSec = document.getElementById('share');
  var lead = shareSec && shareSec.querySelector('.share-lead');
  if (lead) {
    var row = document.createElement('p');
    row.className = 'share-tags';
    var l = document.createElement('span');
    l.className = 'share-tags-lead';
    l.setAttribute('data-i18n', 'share_tags_lead');
    l.textContent = 'SNSで触れるときは';
    var list = document.createElement('span');
    list.className = 'share-tags-list';
    list.setAttribute('lang', 'ja');
    // タグごとに折り返さない単位にする（「#」と語の間や語の途中で改行させない）
    TAGS.split(' ').forEach(function (tg, i) {
      if (i) list.appendChild(document.createTextNode(' '));
      var one = document.createElement('span');
      one.className = 'tag-one';
      one.textContent = tg;
      list.appendChild(one);
    });
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'share-tags-copy';
    b.setAttribute('data-i18n', 'share_tags_copy');
    b.textContent = 'タグをコピー';
    var msg = document.createElement('span');
    msg.className = 'share-tags-msg';
    msg.setAttribute('role', 'status');
    b.addEventListener('click', function () { copyText(TAGS, function (r) { flash(msg, r); }); });
    row.appendChild(l); row.appendChild(document.createTextNode(' '));
    row.appendChild(list); row.appendChild(document.createTextNode(' '));
    row.appendChild(b); row.appendChild(msg);
    lead.parentNode.insertBefore(row, lead.nextSibling);
  }

  // --- site.html#spread：タグと例文のコピー ---
  document.querySelectorAll('.spread-copy').forEach(function (btn) {
    var msg = document.createElement('span');
    msg.className = 'share-tags-msg';
    msg.setAttribute('role', 'status');
    btn.parentNode.insertBefore(msg, btn.nextSibling);
    btn.hidden = false;
    btn.addEventListener('click', function () {
      var src = btn.getAttribute('data-copy') === 'tags' ? null : btn.closest('.spread-ex');
      var text = src ? (src.querySelector('.spread-ex-text') || src).textContent.trim() : TAGS;
      copyText(text, function (r) { flash(msg, r); });
    });
  });

  // --- site.html#privacy：この端末では数えない ---
  var nc = document.getElementById('nocount-btn');
  var state = document.getElementById('nocount-state');
  if (nc && state && window.KomakiCount) {
    var render = function () {
      var out = window.KomakiCount.optedOut();
      nc.textContent = out ? btnOffTpl.textContent : btnOnTpl.textContent;
      nc.setAttribute('aria-pressed', out ? 'true' : 'false');
      if (!out && window.KomakiCount.blocked()) {
        // DNT・GPC・手元のサーバーなど、もともと数えていない場合
        var dnt = navigator.doNotTrack === '1' || window.doNotTrack === '1' || navigator.globalPrivacyControl === true;
        state.textContent = dnt ? blockedTpl.textContent : onTpl.textContent;
      } else {
        state.textContent = out ? onTpl.textContent : offTpl.textContent;
      }
    };
    nc.hidden = false;
    nc.addEventListener('click', function () {
      window.KomakiCount.setOptOut(!window.KomakiCount.optedOut());
      render();
    });
    render();
    document.addEventListener('komaki:i18n-applied', render);
  }
})();

/* ===== TABLE SCROLL HINT（横長の表の合図。2026-11-07、日次アイデア 10/04） =====
   スマートフォンで右が切れて見える表（.table-wrap の中だけ横にスクロールする）の上に
   「← 横にスクロールできます →」（辞書の table_scroll_hint、RUNTIME_KEYS）を出す。
   はみ出しているときだけ出し、その表を一度横に動かしたら消す。幅は言語や文字の大きさで変わるので、
   辞書が当たったとき・画面の幅が変わったとき・<details> を開いたときに測り直す。
   aria-hidden なので読み上げには入らない（表そのものは読める）。原文併記は i18n.js の ORIG_SKIP で外してある。 */
(function () {
  var wraps = Array.prototype.slice.call(document.querySelectorAll('main .table-wrap'));
  if (!wraps.length) return;
  var hints = wraps.map(function (w) {
    var p = document.createElement('p');
    p.className = 'scroll-hint';
    p.setAttribute('aria-hidden', 'true');
    p.hidden = true;
    var s = document.createElement('span');
    s.setAttribute('data-i18n', 'table_scroll_hint');
    s.textContent = '← 横にスクロールできます →';
    p.appendChild(s);
    w.parentNode.insertBefore(p, w);
    w.addEventListener('scroll', function () {
      if (w.scrollLeft > 8) { w.setAttribute('data-scrolled', '1'); p.hidden = true; }
    }, { passive: true });
    return p;
  });
  var timer = 0;
  function measure() {
    wraps.forEach(function (w, i) {
      var over = w.clientWidth > 0 && w.scrollWidth > w.clientWidth + 2;
      hints[i].hidden = !over || w.getAttribute('data-scrolled') === '1';
    });
  }
  function later() { clearTimeout(timer); timer = setTimeout(measure, 150); }
  document.addEventListener('komaki:i18n-applied', later);
  document.addEventListener('toggle', later, true);
  window.addEventListener('resize', later);
  window.addEventListener('load', later);
})();

/* ===== SKIP LINK / TO TOP（全ページ。2026-11-05 ユーザー指示：過去の提案「上へ戻る↑と本文への移動」） =====
   ・本文へ移動：<body> の先頭に、Tab で最初に止まるリンクを差し込む（ふだんは見えず、フォーカスで出る）。
     飛び先は <main>（id が無ければ main-content を付け、tabindex=-1 で読み上げの位置も移す）。
   ・上へ戻る：1.5画面ぶん下へ進むと右下に「↑」を出す。画面下の共有バーと重ならない高さ（CSS）。
     prefers-reduced-motion のときは瞬時に移動。印刷では隠す（CSS）。
   文言は辞書の skip_to_main / to_top（RUNTIME_KEYS）。 */
(function () {
  var main = document.querySelector('main');
  if (!main) return;
  if (!main.id) main.id = 'main-content';
  if (!main.hasAttribute('tabindex')) main.setAttribute('tabindex', '-1');
  var skip = document.createElement('a');
  skip.className = 'skip-link';
  skip.href = '#' + main.id;
  skip.setAttribute('data-i18n', 'skip_to_main');
  skip.textContent = '本文へ移動';
  skip.addEventListener('click', function (e) {
    e.preventDefault();
    main.focus({ preventScroll: true });
    main.scrollIntoView();
  });
  document.body.insertBefore(skip, document.body.firstChild);

  var btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'to-top';
  btn.hidden = true;
  btn.setAttribute('data-i18n-aria', 'to_top');
  btn.setAttribute('aria-label', 'ページの上へ');
  btn.innerHTML = '<span aria-hidden="true">↑</span>';
  ['pointerenter', 'focus'].forEach(function (ev) {
    btn.addEventListener(ev, function () { btn.title = btn.getAttribute('aria-label') || ''; });
  });
  btn.addEventListener('click', function () {
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    try { window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' }); } catch (e) { window.scrollTo(0, 0); }
    var first = document.querySelector('header a, header button');
    if (first) { try { first.focus({ preventScroll: true }); } catch (e) {} }
  });
  document.body.appendChild(btn);
  var ticking = false;
  function sync() {
    ticking = false;
    btn.hidden = window.scrollY < window.innerHeight * 1.5;
    // 画面下の共有バーの実際の高さ（言語や幅で変わる）を測って、その上に浮かせる
    var bar = document.querySelector('.share-sticky');
    if (bar && bar.offsetHeight) document.documentElement.style.setProperty('--share-sticky-h', bar.offsetHeight + 'px');
  }
  window.addEventListener('resize', sync);
  window.addEventListener('scroll', function () {
    if (!ticking) { ticking = true; window.requestAnimationFrame(sync); }
  }, { passive: true });
  sync();
})();

/* ===== SITE SEARCH（全ページ。2026-11-05 ユーザー指示：過去の提案「サイト内検索」） =====
   索引は .github/scripts/build_search_index.py が作る data/search/<言語>.json（14言語＋ja-kids）。
   検索の窓を初めて開いたときに、表示言語（こどもむけなら ja-kids）の索引だけを読み込む。
   ・置き場所：PC はヘッダの言語切替の行（📲 の右。寸法は --hr）、モバイルはハンバーガーメニューの最後
     （モバイルのヘッダには置かない — 📲 と同じく言語のセレクトが狭まるため）。トップ（「いまの状況」の下）と
     404 はページ内の欄（[data-site-search]。結果は欄の下にそのまま出る）。
   ・空白で区切った語をすべて含む所を、見出しに一致したものを先に最大30件。日本語は NFKC・
     カタカナ→ひらがなでそろえ、空白を無視して比べる。
   ・結果はページ名・見出し・一致した語を <mark> で囲んだ抜粋。飛び先は「ページ?lang=…#節」。
   ・0件なら問い合わせ先（about.html#contact）へ案内。
   ・集計（COUNTER）は search/open と search/go だけで、入力した語は送らない。
   文言は辞書の search_*（RUNTIME_KEYS）を隠しテンプレートで受け取る（SHARE BUTTONS と同じ）。 */
(function () {
  var MAX = 30;
  var tpl = document.createElement('div');
  tpl.hidden = true;
  document.body.appendChild(tpl);
  var T = {};
  [['search_h', 'サイト内を検索'], ['search_ph', '調べたい言葉（例：スクールバス 申請）'],
   ['search_hint', '空白で区切ると、すべての言葉を含む所を探します。'],
   ['search_count', '{n}件あります'], ['search_more', '（上から{n}件を表示）'],
   ['search_none', '当てはまる所はありませんでした。言葉を変えて探すか、問い合わせ先にたずねてください。'],
   ['search_contact', '問い合わせ先 →'], ['search_loading', '読み込んでいます…'],
   ['search_fail', '検索の準備ができませんでした。通信の状態を確かめて、もう一度開いてください。'],
   ['search_menu', '🔍 サイト内を検索'], ['search_btn', 'サイト内を検索'], ['share_qr_close', '閉じる'],
   ['search_link_copy', '🔗 この検索のリンクをコピー'], ['search_link_copied', 'リンクをコピーしました'],
   ['search_hints', 'スクールバス|制服|通学区域|説明会|閉校式|問い合わせ'],
   ['search_sug_pop', 'おすすめの言葉'], ['search_sug_guess', 'もしかして']
  ].forEach(function (p) {
    var el = document.createElement('span');
    el.setAttribute('data-i18n', p[0]);
    el.textContent = p[1];
    tpl.appendChild(el);
    T[p[0]] = el;
  });
  function t(k) { return T[k] ? T[k].textContent : ''; }

  function lang() {
    var l = window.KomakiLang ? window.KomakiLang() : 'ja';
    var kids = false;
    try { kids = l === 'ja' && localStorage.getItem('komaki_kids') === '1'; } catch (e) {}
    return kids ? 'ja-kids' : l;
  }
  var CJK = /^(ja|ja-kids|zh)$/;
  function norm(s, cjk) {
    s = String(s || '');
    try { s = s.normalize('NFKC'); } catch (e) {}
    s = s.toLowerCase().replace(/[ァ-ヶ]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0x60); });
    return cjk ? s.replace(/\s+/g, '') : s.replace(/\s+/g, ' ');
  }
  function esc(v) { return String(v).replace(/[&<>"]/g, function (c) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }

  var cache = {};
  function load(l) {
    if (!cache[l]) {
      // 言い換え語（data/search_aliases.json、2026-11-21）は読めなくても検索は動かす
      var al = fetch('data/search_aliases.json').then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; });
      cache[l] = fetch('data/search/' + l + '.json').then(function (r) {
        if (!r.ok) throw new Error('http ' + r.status);
        return r.json();
      }).then(function (d) {
        return al.then(function (a) { d.aliases = a[l === 'ja-kids' ? 'ja' : l] || {}; return d; });
      }).then(function (d) {
        var cjk = CJK.test(l);
        d.items.forEach(function (it) { it.n = norm(it[2], cjk); it.m = norm(it[3], cjk); });
        return d;
      });
      cache[l].catch(function () { delete cache[l]; });
    }
    return cache[l];
  }

  function marked(text, terms) {
    var h = esc(text);
    terms.forEach(function (w) {
      if (!w) return;
      var re = new RegExp(esc(w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
      h = h.replace(re, function (m) { return '<mark>' + m + '</mark>'; });
    });
    return h;
  }
  function snippet(text, terms) {
    var low = text.toLowerCase().replace(/[ァ-ヶ]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0x60); });
    var at = -1;
    terms.forEach(function (w) { var i = low.indexOf(w); if (i >= 0 && (at < 0 || i < at)) at = i; });
    var start = Math.max(0, at - 30);
    var s = (start > 0 ? '…' : '') + text.slice(start, start + 110) + (text.length > start + 110 ? '…' : '');
    return marked(s, terms);
  }

  function hrefFor(l, page, anchor) {
    var q = (l !== 'ja' && l !== 'ja-kids') ? '?lang=' + encodeURIComponent(l) : '';
    return page + '.html' + q + (anchor ? '#' + encodeURIComponent(anchor) : '');
  }

  function search(box) {
    var input = box.querySelector('.search-input');
    var out = box.querySelector('.search-results');
    var status = box.querySelector('.search-status');
    var q = input.value.trim();
    var l = lang();
    var cjk = CJK.test(l);
    box.classList.toggle('has-q', !!q);
    if (!q) { out.innerHTML = ''; status.textContent = t('search_hint'); box.classList.remove('is-empty'); return; }
    status.textContent = t('search_loading');
    load(l).then(function (d) {
      if (input.value.trim() !== q) return;   // 打っている途中で次の検索が始まった
      var words = q.split(/[\s　]+/).filter(Boolean);
      // 語ごとに「その語か、言い換え語のどれか」を含めば当たり。本人が打った語を少し重くする
      var aliasMap = {};
      Object.keys(d.aliases || {}).forEach(function (k) { aliasMap[norm(k, cjk)] = d.aliases[k]; });
      var groups = words.map(function (w) {
        var n = norm(w, cjk);
        return [n].concat((aliasMap[n] || []).map(function (a) { return norm(a, cjk); }));
      }).filter(function (g) { return g[0]; });
      var hits = [];
      d.items.forEach(function (it) {
        var hay = it.n + ' ' + it.m;
        for (var i = 0; i < groups.length; i++) {
          if (!groups[i].some(function (w) { return hay.indexOf(w) >= 0; })) return;
        }
        var score = 0;
        var pg = norm(d.pages[it[0]] || '', cjk);
        groups.forEach(function (g) {
          var best = 0;
          g.forEach(function (w, wi) {
            var s = 0;
            if (it.n.indexOf(w) >= 0) s += 10;       // 見出しに出てくる語をいちばん重く
            if (pg.indexOf(w) >= 0) s += 4;           // そのページの名前に出てくる語（スクールバス → スクールバスのページ）
            s += Math.min(5, it.m.split(w).length - 1);
            if (wi === 0 && s) s += 1;
            if (s > best) best = s;
          });
          score += best;
        });
        hits.push([score, it]);
      });
      hits.sort(function (a, b) { return b[0] - a[0]; });
      out.innerHTML = '';
      box.classList.toggle('is-empty', !hits.length);
      if (!hits.length) {
        status.innerHTML = esc(t('search_none')) + ' <a href="' + hrefFor(l, 'about', 'contact') + '">' + esc(t('search_contact')) + '</a>';
        return;
      }
      status.textContent = t('search_count').replace('{n}', hits.length) + (hits.length > MAX ? ' ' + t('search_more').replace('{n}', MAX) : '');
      // この検索をリンクで渡せるように（?q=。2026-11-07）。リンク先はトップの検索欄
      var lk = document.createElement('button');
      lk.type = 'button';
      lk.className = 'search-link-copy';
      lk.textContent = t('search_link_copy');
      lk.addEventListener('click', function () {
        var u = location.origin + location.pathname.replace(/[^/]*$/, '') + 'index.html?q=' + encodeURIComponent(q) +
                (l !== 'ja' && l !== 'ja-kids' ? '&lang=' + encodeURIComponent(l) : '');
        var done = function () { lk.textContent = t('search_link_copied'); setTimeout(function () { lk.textContent = t('search_link_copy'); }, 2500); };
        if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(u).then(done, function () { window.prompt('', u); });
        else window.prompt('', u);
        if (window.KomakiCount) window.KomakiCount('search/link-copy');
      });
      status.appendChild(document.createTextNode(' '));
      status.appendChild(lk);
      var rawTerms = [];
      words.forEach(function (w) {
        rawTerms.push(w.toLowerCase());
        (aliasMap[norm(w, cjk)] || []).forEach(function (a) { rawTerms.push(a.toLowerCase()); });
      });
      hits.slice(0, MAX).forEach(function (h) {
        var it = h[1];
        var li = document.createElement('li');
        li.className = 'search-result';
        li.innerHTML = '<a href="' + hrefFor(l, it[0], it[1]) + '">' +
          '<span class="search-page">' + esc(d.pages[it[0]] || it[0]) + '</span>' +
          '<span class="search-title">' + marked(it[2], rawTerms) + '</span>' +
          (it[3] ? '<span class="search-snip">' + snippet(it[3], rawTerms) + '</span>' : '') + '</a>';
        li.firstChild.addEventListener('click', function () {
          if (window.KomakiLand) window.KomakiLand(this.href, rawTerms);   // 語は端末内だけ（URL にも集計にも載せない）
        });
        out.appendChild(li);
      });
    }).catch(function () { status.textContent = t('search_fail'); });
  }

  /* 候補（SEARCH SUGGEST、2026-11-28 ユーザー指示：検索窓を押したら推測やおすすめの言葉を出す）
     ・空のとき：おすすめの言葉（search_hints）。打ち始めたら：索引の見出し・言い換え語・おすすめの言葉のうち、
       打った文字を含むものを最大8件（先頭が一致するもの・短いものを先に）。
     ・選ぶと入力欄に入れて検索する。上下キー・Enter・Esc で操作できる（combobox / listbox）。
     ・打った語は保存も送信もしない（集計は search/suggest の機能名だけ）。 */
  var sugSeq = 0;
  function suggestions(q, d, l) {
    var cjk = CJK.test(l), nq = norm(q, cjk), seen = {}, out = [];
    function add(w, kind) {
      w = String(w || '').trim();
      if (!w || w.length > 40) return;
      var n = norm(w, cjk);
      if (!n || seen[n] || n === nq) return;
      var at = n.indexOf(nq);
      if (nq && at < 0) return;
      seen[n] = 1;
      out.push({ w: w, at: at, kind: kind, len: w.length });
    }
    t('search_hints').split('|').forEach(function (w) { add(w, 0); });
    if (!nq) return out;
    Object.keys((d && d.aliases) || {}).forEach(function (w) { add(w, 1); });
    ((d && d.items) || []).forEach(function (it) { add(it[2], 2); });
    out.sort(function (a, b) { return (a.kind < 2 ? 0 : 1) - (b.kind < 2 ? 0 : 1) || (a.at === 0 ? 0 : 1) - (b.at === 0 ? 0 : 1) || a.len - b.len; });   // おすすめ・言い換え語を先に
    return out.slice(0, 8);
  }

  function makeBox(cls) {
    var box = document.createElement('div');
    box.className = 'search-box ' + (cls || '');
    box.innerHTML = '<form class="search-form" role="search"><input class="search-input" type="search" enterkeyhint="search" autocomplete="off"></form>' +
      '<p class="search-status" role="status" aria-live="polite"></p>' +
      (cls === 'in-dialog' ? '<div class="search-hints"></div>' : '') +   // トップの欄は入力欄1本のまま
      '<img class="search-empty-ill" src="img/illust/magnifier.svg" alt="" width="160" height="120" loading="lazy" decoding="async">' +
      '<ul class="search-results"></ul>';
    var input = box.querySelector('.search-input');
    var timer = null;
    // 候補の一覧（入力欄のすぐ下に重ねて出す）
    var sugId = 'search-sug-' + (++sugSeq);
    var sug = document.createElement('ul');
    sug.className = 'search-sug';
    sug.id = sugId;
    sug.setAttribute('role', 'listbox');
    sug.hidden = true;
    box.querySelector('.search-form').appendChild(sug);
    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-autocomplete', 'list');
    input.setAttribute('aria-controls', sugId);
    input.setAttribute('aria-expanded', 'false');
    var active = -1, counted = false;
    function closeSug() {
      sug.hidden = true; sug.textContent = ''; active = -1;
      input.setAttribute('aria-expanded', 'false');
      input.removeAttribute('aria-activedescendant');
    }
    function pick(w) {
      input.value = w;
      closeSug();
      search(box);
      if (!counted && window.KomakiCount) { counted = true; window.KomakiCount('search/suggest'); }   // どの語かは送らない
    }
    function setActive(i) {
      var opts = sug.querySelectorAll('[role="option"]');
      if (!opts.length) return;
      active = (i + opts.length) % opts.length;
      opts.forEach(function (o, k) { o.setAttribute('aria-selected', k === active ? 'true' : 'false'); });
      input.setAttribute('aria-activedescendant', opts[active].id);
      opts[active].scrollIntoView({ block: 'nearest' });
    }
    function showSug() {
      var q = input.value.trim(), l = lang();
      var render = function (d) {
        if (document.activeElement !== input || input.value.trim() !== q) return;
        var list = suggestions(q, d, l);
        sug.textContent = ''; active = -1;
        if (!list.length) { closeSug(); return; }
        var h = document.createElement('li');
        h.className = 'search-sug-h';
        h.setAttribute('role', 'presentation');
        h.textContent = q ? t('search_sug_guess') : t('search_sug_pop');
        sug.appendChild(h);
        list.forEach(function (s, i) {
          var li = document.createElement('li');
          li.id = sugId + '-' + i;
          li.className = 'search-sug-opt';
          li.setAttribute('role', 'option');
          li.setAttribute('aria-selected', 'false');
          li.innerHTML = q ? marked(s.w, [q.toLowerCase()]) : esc(s.w);
          // pointerdown：入力欄のフォーカスが外れる前に選ぶ
          li.addEventListener('pointerdown', function (e) { e.preventDefault(); pick(s.w); });
          sug.appendChild(li);
        });
        sug.hidden = false;
        input.setAttribute('aria-expanded', 'true');
      };
      if (!q) { render(null); return; }
      load(l).then(render, function () { render(null); });
    }
    input.addEventListener('focus', showSug);
    input.addEventListener('click', function () { if (sug.hidden) showSug(); });
    input.addEventListener('blur', function () { setTimeout(closeSug, 120); });
    input.addEventListener('keydown', function (e) {
      if (sug.hidden) { if (e.key === 'ArrowDown') { showSug(); e.preventDefault(); } return; }
      if (e.key === 'ArrowDown') { setActive(active + 1); e.preventDefault(); }
      else if (e.key === 'ArrowUp') { setActive(active - 1); e.preventDefault(); }
      else if (e.key === 'Escape') { closeSug(); e.preventDefault(); e.stopPropagation(); }   // 窓（dialog）は閉じない
      else if (e.key === 'Enter' && active >= 0) {
        var o = sug.querySelectorAll('[role="option"]')[active];
        if (o) { e.preventDefault(); pick(o.textContent); }
      }
    });
    input.addEventListener('input', function () {
      clearTimeout(timer);
      timer = setTimeout(function () { search(box); showSug(); }, 180);
    });
    box.querySelector('.search-form').addEventListener('submit', function (e) { e.preventDefault(); closeSug(); search(box); });
    function texts() {
      input.placeholder = t('search_ph');
      input.setAttribute('aria-label', t('search_h'));
      if (!input.value.trim()) box.querySelector('.search-status').textContent = t('search_hint');
      var hints = box.querySelector('.search-hints');
      if (hints) {
        hints.textContent = '';
        t('search_hints').split('|').forEach(function (w) {
          var b = document.createElement('button');
          b.type = 'button';
          b.textContent = w;
          b.addEventListener('click', function () {
            input.value = w;
            search(box);
            if (window.KomakiCount) window.KomakiCount('search/hint');   // どの語かは送らない
          });
          hints.appendChild(b);
        });
      }
    }
    texts();
    document.addEventListener('komaki:i18n-applied', function () { texts(); if (input.value.trim()) search(box); });
    return box;
  }

  var dlg = null;
  function open(e) {
    if (e && e.preventDefault) e.preventDefault();
    if (!dlg) {
      dlg = document.createElement('dialog');
      dlg.className = 'search-dialog';
      dlg.innerHTML = '<div class="search-dialog-head"><p class="search-dialog-h"></p><button type="button" class="search-close"></button></div>';
      dlg.appendChild(makeBox('in-dialog'));
      dlg.addEventListener('click', function (ev) { if (ev.target === dlg) dlg.close(); });
      dlg.querySelector('.search-close').addEventListener('click', function () { dlg.close(); });
      dlg.addEventListener('click', function (ev) {
        var a = ev.target.closest && ev.target.closest('.search-result a');
        if (a) dlg.close();
      });
      document.body.appendChild(dlg);
    }
    dlg.querySelector('.search-dialog-h').textContent = t('search_h');
    dlg.querySelector('.search-close').textContent = t('share_qr_close');
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
    var input = dlg.querySelector('.search-input');
    setTimeout(function () { input.focus(); input.select(); }, 30);
    load(lang()).catch(function () {});   // 先に読み込み始めておく
  }

  // ヘッダ（PC）：言語切替の行の右端（📲 の右）
  document.querySelectorAll('header .lang-pick').forEach(function (row) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'search-open-btn';
    b.setAttribute('data-i18n-aria', 'search_btn');
    b.setAttribute('aria-label', 'サイト内を検索');
    b.innerHTML = '<span aria-hidden="true">🔍</span>';
    ['pointerenter', 'focus'].forEach(function (ev) {
      b.addEventListener(ev, function () { b.title = b.getAttribute('aria-label') || ''; });
    });
    b.addEventListener('click', open);
    row.appendChild(b);
  });
  // モバイル：ハンバーガーメニューの最後（CSS でモバイル幅だけ出す）
  var navUl = document.querySelector('header nav ul');
  if (navUl) {
    var li = document.createElement('li');
    li.className = 'nav-search';
    var a = document.createElement('a');
    a.href = '#';
    a.className = 'nav-search-link';
    a.setAttribute('data-i18n', 'search_menu');
    a.textContent = '🔍 サイト内を検索';
    a.addEventListener('click', function (e) {
      open(e);
      var ul = a.closest('ul');
      if (ul) ul.classList.remove('open');
      var hb = document.querySelector('.hamburger');
      if (hb) hb.classList.remove('open');
    });
    li.appendChild(a);
    navUl.appendChild(li);
  }
  // ページ内の欄：トップ（「いまの状況」の下。2026-11-06）と 404。[data-site-search] を付けた要素に作る
  document.querySelectorAll('[data-site-search]').forEach(function (el) { el.appendChild(makeBox('inline')); });
  // ?q=語 で開かれたら、その語で検索した状態にする（2026-11-07）。トップと404はページ内の欄、
  // ほかのページは検索の窓を開く。語は集計（COUNTER）には送らない（パスにも入れていない）。
  try {
    var q0 = (new URLSearchParams(location.search).get('q') || '').trim().slice(0, 100);
    if (q0) {
      var inBox = document.querySelector('[data-site-search] .search-box');
      if (inBox) {
        inBox.querySelector('.search-input').value = q0;
        search(inBox);
        setTimeout(function () { inBox.scrollIntoView({block: 'start'}); }, 400);
      } else {
        open();
        dlg.querySelector('.search-input').value = q0;
        search(dlg.querySelector('.search-box'));
      }
    }
  } catch (e) {}
  // norm・load などは FAQ FILTER（faq.html の Q&A の絞り込み）も使う
  window.KomakiSearch = { open: open, norm: norm, load: load, lang: lang, hrefFor: hrefFor, t: t,
                         isCjk: function (l) { return CJK.test(l); } };
})();

/* ===== PAGE RECENT（このページの最近の更新。2026-11-22、日次アイデア 11/11） =====
   data/site-updates.json のうち link がこのページを指す行を、新しい順に3件。目次の下に畳んで置く。
   トップと site.html は更新履歴そのものがあるので出さない。同じ日付を WebPage の dateModified にも入れる。 */
(function () {
  var m = /([^/]+)\.html$/.exec(location.pathname);
  var page = m ? m[1] : 'index';
  if (page === 'index' || page === 'site' || !document.querySelector('main')) return;
  if (['event', 'qa', '404'].indexOf(document.documentElement.getAttribute('data-page')) >= 0) return;
  var tpl = document.createElement('span');
  tpl.hidden = true;
  tpl.setAttribute('data-i18n', 'page_recent_h');
  tpl.textContent = 'このページの最近の更新';
  document.body.appendChild(tpl);
  var rows = null, box = null;
  function lang() { return window.KomakiLang ? window.KomakiLang() : 'ja'; }
  function when(iso) {
    var l = lang(), p = iso.split('-');
    try {
      return new Intl.DateTimeFormat(l === 'ja' ? 'ja-JP' : l === 'es' ? 'es-419' : l === 'tl' ? 'fil-PH' : l === 'th' ? 'th-TH-u-ca-gregory' : [l, 'en-US'],
        { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])));
    } catch (e) { return iso; }
  }
  function draw() {
    if (!rows || !rows.length) return;
    var toc = document.querySelector('main .page-toc');
    if (!toc) return;
    if (!box) { box = document.createElement('details'); box.className = 'page-recent'; }
    if (toc.nextElementSibling !== box) toc.insertAdjacentElement('afterend', box);
    var open = box.open, l = lang();
    box.textContent = '';
    var sum = document.createElement('summary');
    sum.textContent = tpl.textContent + (l === 'ja' || l === 'zh' ? '（' + when(rows[0].date) + '）' : ' (' + when(rows[0].date) + ')');
    var ul = document.createElement('ul');
    rows.forEach(function (x) {
      var li = document.createElement('li'), d = document.createElement('span');
      var text = l === 'ja' ? x.ja : (x[l] || x.en || x.ja);
      var hash = (x.link.split('#')[1] || '');
      d.className = 'page-recent-date';
      d.textContent = when(x.date);
      li.appendChild(d);
      if (hash) { var a = document.createElement('a'); a.href = '#' + hash; a.textContent = text; li.appendChild(a); }
      else { var s = document.createElement('span'); s.textContent = text; li.appendChild(s); }
      ul.appendChild(li);
    });
    box.appendChild(sum); box.appendChild(ul);
    box.open = open;
    var ld = document.getElementById('webpage-jsonld');
    if (ld) {
      try { var o = JSON.parse(ld.textContent); o.dateModified = rows[0].date; ld.textContent = JSON.stringify(o); } catch (e) {}
    }
  }
  fetch('data/site-updates.json').then(function (r) { return r.ok ? r.json() : { updates: [] }; }).then(function (d) {
    rows = (d.updates || []).filter(function (x) { return x.link && x.link.split('#')[0] === page + '.html'; })
      .sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; }).slice(0, 3);
    draw();
  }).catch(function () {});
  document.addEventListener('komaki:i18n-applied', function () { setTimeout(draw, 0); });
})();

/* ===== SEASON（季節めぐりと、トップの「いまの季節の東部」。2026-11-22、日次アイデア 11/13・11/14） =====
   日本時間の月で季節を決める（3〜5月＝春、6〜8月＝夏、9〜11月＝秋、12〜2月＝冬）。「いまの季節の東部」は、その季節の項目から開くたびにランダムで1つ選ぶ。 */
(function () {
  var mon = new Date(Date.now() + 9 * 3600000).getUTCMonth() + 1;
  var now = mon >= 3 && mon <= 5 ? 'spring' : mon >= 6 && mon <= 8 ? 'summer' : mon >= 9 && mon <= 11 ? 'autumn' : 'winter';
  var col = document.querySelector('.leg-season-col[data-season="' + now + '"]');
  if (col) col.classList.add('is-now');
  var line = document.getElementById('season-line');
  if (!line) return;
  var picks = Array.prototype.filter.call(line.querySelectorAll('.season-pick'), function (a) {
    return a.getAttribute('data-season').split(' ').indexOf(now) >= 0;
  });
  if (!picks.length) return;
  picks[Math.floor(Math.random() * picks.length)].hidden = false;  // 開くたびに今の季節の項目からランダムに1つ
  line.hidden = false;
})();

/* ===== TOWN LOOKUP（map.html #town-lookup、町名から再編後の学校を調べる。2026-11-23、日次アイデア 10/01） =====
   文字はすべて下の表（辞書で訳される）から読む。JS が無いときは表のまま読める。
   選んだ町名は保存も送信もしない（集計は town/lookup の1回だけで、町名は送らない）。
   2026-12-19（日次アイデア 11/24・12/11）：選ぶとアドレスが map.html?town=<番号> になり、そのリンクを開くと同じ町の結果が出る。
   番号は表の行のキー map_tl_t<番号>。共有ボタンのリンクにも付く（shareUrl が data-town を読む）。 */
(function () {
  var box = document.getElementById('town-lookup');
  if (!box) return;
  var ui = box.querySelector('.tl-ui'), towns = box.querySelector('.tl-towns'), out = box.querySelector('.tl-result');
  var rows = Array.prototype.slice.call(box.querySelectorAll('tbody tr'));
  var at = 2, counted = false;
  function code(tr) { return ((tr.cells[0].getAttribute('data-i18n') || '').match(/^map_tl_t(\d+)$/) || [])[1] || ''; }
  var fromLink = (function () {
    try {
      var v = new URLSearchParams(location.search).get('town');
      for (var i = 0; v && i < rows.length; i++) if (code(rows[i]) === v) { at = i; box.setAttribute('data-town', v); return true; }
    } catch (e) {}
    return false;
  })();
  function putUrl() {
    var c = code(rows[at]);
    box.setAttribute('data-town', c);
    try { var u = new URL(location.href); u.searchParams.set('town', c); history.replaceState(null, '', u.href); } catch (e) {}
  }
  function school(cell, label, cls) {
    var d = document.createElement('div'), l = document.createElement('span'), n = document.createElement('strong'), f = document.createElement('em');
    d.className = 'tl-school ' + cls;
    l.textContent = label;
    n.textContent = cell.querySelector('span').textContent;
    f.textContent = cell.querySelector('small').textContent;
    d.appendChild(l); d.appendChild(n); d.appendChild(f);
    return d;
  }
  function draw() {
    towns.textContent = '';
    rows.forEach(function (tr, i) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'tl-town';
      b.textContent = tr.cells[0].textContent;
      b.setAttribute('aria-pressed', i === at ? 'true' : 'false');
      b.addEventListener('click', function () {
        at = i; putUrl(); draw();
        var again = towns.querySelector('[aria-pressed="true"]');
        if (again) again.focus();
        if (!counted && window.KomakiCount) { counted = true; window.KomakiCount('town/lookup'); }
      });
      towns.appendChild(b);
    });
    var tr = rows[at], cls = tr.getAttribute('data-side'), heads = box.querySelectorAll('thead th');
    var parts = box.querySelector('.tl-tpl').textContent.split('{town}');
    var h = document.createElement('h4'), t = document.createElement('b');
    t.textContent = tr.cells[0].textContent;
    h.appendChild(document.createTextNode(parts[0] || '')); h.appendChild(t); h.appendChild(document.createTextNode(parts.slice(1).join('') || ''));
    var grid = document.createElement('div');
    grid.className = 'tl-schools';
    grid.appendChild(school(tr.cells[1], heads[1].textContent, cls));
    grid.appendChild(school(tr.cells[2], heads[2].textContent, cls));
    out.textContent = '';
    out.appendChild(h); out.appendChild(grid);
    var note = tr.cells[3].textContent.trim();
    if (note) { var p = document.createElement('p'); p.className = 'tl-change'; p.textContent = note; out.appendChild(p); }
  }
  ui.hidden = false;
  box.classList.add('tl-has-ui');
  draw();
  document.addEventListener('komaki:i18n-applied', draw);
  if (fromLink && !location.hash) {   // リンクで来た人は、結果のところから見せる
    var land = function () { document.removeEventListener('komaki:i18n-applied', land); setTimeout(function () { box.scrollIntoView({ block: 'start' }); }, 60); };
    if (document.documentElement.classList.contains('i18n-ready')) land();
    else document.addEventListener('komaki:i18n-applied', land);
  }
})();

/* QUIZ（東部たんけんクイズ）は js/quiz.js（index・community・quiz の3ページだけで読む）。 */

/* ===== ASK COPY（review.html の質問集を宛先ごとにコピー。2026-11-21、日次アイデア 11/10） =====
   当サイトは質問を送らない。読者が自分で窓口へ持っていくための文面を作るだけ。選択は保存せず、問いの中身も集計に送らない。
   コピーする文は、断り書き＋宛先（日本語）＋問いの日本語。外国語表示では訳も添える。 */
(function () {
  var tools = document.getElementById('ask-tools');
  if (!tools) return;
  var sec = document.getElementById('rev-open');
  var hint = sec.querySelector('.ask-copy-hint');
  var btn = tools.querySelector('.ask-copy-btn');
  function s(k) { var n = tools.querySelector('[data-ask="' + k + '"]'); return n ? n.textContent : ''; }
  var items = Array.prototype.slice.call(sec.querySelectorAll('.ask-item'));
  var boxes = items.map(function (it) {
    var c = document.createElement('input');
    c.type = 'checkbox';
    c.className = 'ask-pick';
    c.autocomplete = 'off';
    it.insertBefore(c, it.firstChild);
    it.classList.add('has-pick');
    c.addEventListener('change', sync);
    return c;
  });
  function chosen() { return items.filter(function (_, i) { return boxes[i].checked; }); }
  function label() { btn.textContent = s('copy').replace('{n}', chosen().length); }
  function sync() {
    tools.hidden = !chosen().length;
    label();
    items.forEach(function (it, i) { it.classList.toggle('is-picked', boxes[i].checked); });
  }
  function texts() { boxes.forEach(function (c) { c.setAttribute('aria-label', s('sel')); }); label(); }
  hint.hidden = false;
  texts();
  document.addEventListener('komaki:i18n-applied', texts);
  tools.querySelector('.ask-clear-btn').addEventListener('click', function () {
    boxes.forEach(function (c) { c.checked = false; });
    sync();
  });
  function questionKey(it) { return it.querySelector('.ask-q').getAttribute('data-i18n'); }
  function plain(el) {
    var c = el.cloneNode(true);
    c.querySelectorAll('.orig-ja').forEach(function (n) { n.remove(); });
    return c.textContent.replace(/\s+/g, ' ').trim();
  }
  btn.addEventListener('click', function () {
    var lang = window.KomakiLang ? window.KomakiLang() : 'ja';
    var ready = window.KomakiJaDict ? window.KomakiJaDict() : Promise.resolve({});
    ready.catch(function () { return {}; }).then(function (ja) {
      var groups = [], at = {};
      chosen().forEach(function (it) {
        var to = plain(it.querySelector('.ask-to-d'));
        if (!(to in at)) { at[to] = groups.length; groups.push({ to: to, qs: [] }); }
        groups[at[to]].qs.push(it);
      });
      var out = [ja.ask_copy_note || s('note')];
      if (lang !== 'ja') out.push(s('note'));
      groups.forEach(function (g) {
        out.push('', '【宛先】' + g.to);
        g.qs.forEach(function (it, i) {
          var shown = plain(it.querySelector('.ask-q'));
          out.push((i + 1) + '. ' + (ja[questionKey(it)] || shown));
          if (lang !== 'ja') out.push('   (' + shown + ')');
        });
      });
      var text = out.join('\n');
      function done() {
        btn.textContent = s('done');
        setTimeout(label, 2200);
      }
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, function () { window.prompt('', text); });
      else window.prompt('', text);
      if (window.KomakiCount) window.KomakiCount('ask/copy');
    });
  });
})();

/* ===== LANDING SETTLE（直リンクの着地と、読み直したときの位置を合わせ直す。2026-12-28） =====
   上にある自動の一覧などがあとから描かれると、その高さの分だけ見ている所がずれる。開いてから6秒のあいだ、
   ページの高さが変わるたびに合わせ直す。読者が自分で動かしたらやめる。
   ・community.html#pubcom のような直リンク：行き先の先頭へ。#at-… のようにページに無い id は対象外。
   ・再読み込みと「戻る」「進む」：ページを離れるときに画面の上端に近い要素を目印に残し（sessionStorage の
     komaki_pos。URL ごと、20件まで。送信しない）、同じ要素へ戻す。ブラウザの復元は低いページに縦位置を当てはめて
     ずれるので、その間だけ止める。言語の切り替えは i18n.js の restoreReadingPos が受け持つ。 */
(function () {
  var KEY = 'komaki_pos', settling = false;
  // 記録の名前。lang・kids は i18n.js があとから URL に書き足すので外す。ほか（町名・ハッシュ）は離れるときの URL で
  function key() {
    var q = location.search.replace(/^\?/, '').split('&').filter(function (x) { return x && !/^(lang|kids)=/.test(x); }).join('&');
    return location.pathname + (q ? '?' + q : '') + location.hash;
  }
  function read() { try { return JSON.parse(sessionStorage.getItem(KEY) || '[]') || []; } catch (e) { return []; } }
  function line() { var h = document.querySelector('header'); return h ? Math.max(0, h.getBoundingClientRect().bottom) : 0; }
  function shown(el) { return !!el && el.isConnected && el.getClientRects().length > 0; }

  // place() は合わせられたら true を返す
  function settle(place, end) {
    var EVENTS = ['wheel', 'touchstart', 'pointerdown', 'keydown'], y = null, h = 0, queued = false, over = false, root = document.documentElement;
    function stop() {
      if (over) return;
      over = true; settling = false;
      root.style.overflowAnchor = '';
      ro.disconnect();
      clearTimeout(timer);
      clearInterval(tick);
      EVENTS.forEach(function (t) { window.removeEventListener(t, stop); });
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('hashchange', stop);
      if (end) end();
    }
    function align() {
      queued = false;
      if (over || !place()) return;
      y = window.scrollY; h = document.documentElement.scrollHeight;
    }
    // 高さが変わっていないのに位置だけ動いた＝読者が動かした（スクロールバーなど）。
    // 開いてすぐの1秒は、遅れて来るブラウザの復元のことがあるので、やめずに合わせ直す
    var t0 = Date.now();
    function onScroll() {
      if (y === null || document.documentElement.scrollHeight !== h || Math.abs(window.scrollY - y) <= 4) return;
      if (Date.now() - t0 > 1000) stop(); else ask();
    }
    function ask() { if (!queued) { queued = true; requestAnimationFrame(align); } }
    settling = true;
    root.style.overflowAnchor = 'none';   // ブラウザの自動の補正と取り合いにしない
    var ro = new ResizeObserver(ask);
    var timer = setTimeout(stop, 6000);
    var tick = setInterval(ask, 250);   // 上が増えて下が減ると高さが変わらないので、ときどき確かめる
    EVENTS.forEach(function (t) { window.addEventListener(t, stop, {passive: true}); });
    window.addEventListener('scroll', onScroll, {passive: true});
    window.addEventListener('hashchange', stop);
    ro.observe(document.body);
  }

  // 目印：id・辞書のキー・自動の一覧の見出しのどれかを持つ要素。同じものが並ぶときは何番目かも残す
  var ATTRS = ['id', 'data-i18n', 'data-i18n-html', 'data-hl'];
  function same(attr, val) {
    return Array.prototype.filter.call(document.querySelectorAll('main [' + attr + ']'), function (e) { return e.getAttribute(attr) === val; });
  }
  function mark(el, top) {
    var a = ATTRS.filter(function (x) { return el.getAttribute(x); })[0], v = el.getAttribute(a);
    return {a: a, v: v, n: same(a, v).indexOf(el), off: Math.round(el.getBoundingClientRect().top - top)};
  }
  function save() {
    if (settling) return;   // 合わせている途中の位置は残さない（前の目印がそのまま生きる）
    try {
      var url = key(), list = read().filter(function (r) { return r.u !== url; });
      if (window.scrollY >= 40) {
        var top = line(), near = null, d = Infinity, up = null, upTop = -Infinity;
        document.querySelectorAll('main [id], main [data-i18n], main [data-i18n-html], main [data-hl]').forEach(function (el) {
          if (!shown(el)) return;
          var y = el.getBoundingClientRect().top - top;
          if (Math.abs(y) < d) { d = Math.abs(y); near = el; }
          if (el.id && y <= 0 && y > upTop) { upTop = y; up = el; }   // 折りたたみが閉じて near が消えたときの控え
        });
        var m = [near, up].filter(Boolean).map(function (el) { return mark(el, top); });
        if (m.length) list.push({u: url, m: m});
      }
      sessionStorage.setItem(KEY, JSON.stringify(list.slice(-20)));
      // 目印を残せたときだけ、戻って来たときのブラウザの復元を切っておく
      if (list.length && list[list.length - 1].u === url && window.ResizeObserver) history.scrollRestoration = 'manual';
    } catch (e) {}
  }
  window.addEventListener('pagehide', save);
  window.addEventListener('pageshow', function (e) { if (e.persisted && !settling) history.scrollRestoration = 'auto'; });

  if (!window.ResizeObserver) return;
  var nav = window.performance && performance.getEntriesByType ? performance.getEntriesByType('navigation')[0] : null;
  if (nav && (nav.type === 'reload' || nav.type === 'back_forward')) {
    var url = key(), rec = read().filter(function (r) { return r.u === url; })[0];
    try { if (sessionStorage.getItem('komaki_lang_pos')) rec = null; } catch (e) {}
    if (!rec) { try { history.scrollRestoration = 'auto'; } catch (e) {} return; }
    history.scrollRestoration = 'manual';
    settle(function () {
      for (var i = 0; i < rec.m.length; i++) {
        var m = rec.m[i], el = same(m.a, m.v)[m.n];
        if (!shown(el)) continue;
        window.scrollTo(0, Math.max(0, window.scrollY + el.getBoundingClientRect().top - line() - m.off));
        return true;
      }
      return false;
    }, function () { history.scrollRestoration = 'auto'; });
    return;
  }
  var id = '';
  try { id = decodeURIComponent((location.hash || '').slice(1)); } catch (e) {}
  var el = id && document.getElementById(id);
  if (!el) return;
  settle(function () {
    if (!shown(el)) return false;   // まだ出ていない（クイズの欄など）
    el.scrollIntoView({block: 'start'});
    return true;
  });
})();

/* ===== LANDING（検索・関連リンクから着いた所を示す。2026-11-21、日次アイデア 9/21・11/21） =====
   ふつうのアンカー移動では何もしない。検索の結果か「あわせて読みたい」を押したときだけ、着いた見出しを少し強調する。
   検索から来たときは、その節の中の語を CSS Custom Highlight API で示す（DOM を変えないので読み上げ・原文併記に影響しない。
   未対応のブラウザでは強調だけ）。語は sessionStorage に15秒だけ置き、URL・集計には載せない。 */
(function () {
  var KEY = 'komaki_land', TTL = 15000, SHOW = 15000;
  var SKIP = 'script,style,noscript,.orig-ja,.share,.xlinks,.tts-row,.page-toc,[hidden],[aria-hidden="true"]';
  window.KomakiLand = function (href, terms) {
    try {
      var u = new URL(href, location.href);
      sessionStorage.setItem(KEY, JSON.stringify({ t: Date.now(), p: u.pathname, h: u.hash, w: terms || [] }));
    } catch (e) {}
  };
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('.xlinks a');
    if (a) window.KomakiLand(a.href, []);
  });
  function take() {
    var v = null;
    try { v = JSON.parse(sessionStorage.getItem(KEY) || 'null'); sessionStorage.removeItem(KEY); } catch (e) {}
    if (!v || Date.now() - v.t > TTL || v.p !== location.pathname || v.h !== location.hash) return null;
    return v;
  }
  function fold(s) {
    return s.replace(/[\s\S]/g, function (c) {
      var x = c.charCodeAt(0);
      if (x >= 0xFF01 && x <= 0xFF5E) c = String.fromCharCode(x - 0xFEE0);
      else if (x >= 0x30A1 && x <= 0x30F6) c = String.fromCharCode(x - 0x60);
      var l = c.toLowerCase();
      return l.length === 1 ? l : c;
    });
  }
  function clear() { if (window.CSS && CSS.highlights) CSS.highlights.delete('site-q'); }
  var cur = null, timer = null;
  function apply() {
    if (!cur) return;
    var id = '';
    try { id = decodeURIComponent(cur.h.slice(1)); } catch (e) {}
    var el = id && document.getElementById(id);
    if (!el) return;
    var mark = el.matches('section') ? (el.querySelector('h2,h3') || el) : el;
    if (!cur.flashed) {
      cur.flashed = true;
      mark.classList.add('just-landed');
      setTimeout(function () { mark.classList.remove('just-landed'); }, 2400);
    }
    if (!cur.w.length || !window.CSS || !CSS.highlights || typeof Highlight === 'undefined') return;
    var terms = cur.w.map(function (w) { try { w = w.normalize('NFKC'); } catch (e) {} return fold(w); }).filter(Boolean);
    var ranges = [], walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), n;
    while ((n = walker.nextNode()) && ranges.length < 200) {
      if (!n.nodeValue.trim() || (n.parentElement && n.parentElement.closest(SKIP))) continue;
      var text = fold(n.nodeValue);
      terms.forEach(function (w) {
        for (var i = text.indexOf(w); i >= 0 && ranges.length < 200; i = text.indexOf(w, i + w.length)) {
          var r = document.createRange();
          r.setStart(n, i); r.setEnd(n, i + w.length);
          ranges.push(r);
        }
      });
    }
    if (!ranges.length) return;
    CSS.highlights.set('site-q', (function () { var h = new Highlight(); ranges.forEach(function (r) { h.add(r); }); return h; })());
    if (!cur.scrolled) {
      cur.scrolled = true;
      var first = ranges.filter(function (r) { return r.getClientRects().length; })
                        .sort(function (a, b) { return a.getBoundingClientRect().top - b.getBoundingClientRect().top; })[0];
      if (first) {
        var b = first.getBoundingClientRect();
        if (b.bottom > innerHeight - 90) {
          var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
          scrollBy({ top: b.top - innerHeight * 0.4, behavior: calm ? 'auto' : 'smooth' });
        }
      }
    }
  }
  function start() {
    var v = take();
    if (!v) return;
    cur = v;
    clearTimeout(timer);
    apply();
    setTimeout(apply, 600);
    timer = setTimeout(function () { cur = null; clear(); }, SHOW);
  }
  start();
  window.addEventListener('hashchange', start);
  document.addEventListener('komaki:i18n-applied', apply);
  ['pointerdown', 'keydown'].forEach(function (ev) {
    document.addEventListener(ev, function () { if (cur && cur.scrolled) { cur = null; clear(); } }, true);
  });
})();

/* ===== NAZE TREE =====
   なぜなぜ分析（naze.html）の枝をまとめて開く・閉じる。印刷のときはすべて開き、終わったら元に戻す。 */
(function () {
  var btn = document.getElementById('nz-all');
  if (!btn) return;
  var all = [].slice.call(document.querySelectorAll('.nz-tree details')), was = null;
  btn.hidden = false;
  function sync() { btn.setAttribute('aria-pressed', all.every(function (d) { return d.open; }) ? 'true' : 'false'); }
  btn.addEventListener('click', function () {
    var open = btn.getAttribute('aria-pressed') !== 'true';
    all.forEach(function (d) { d.open = open; });
    sync();
  });
  all.forEach(function (d) { d.addEventListener('toggle', sync); });
  window.addEventListener('beforeprint', function () {
    was = all.map(function (d) { return d.open; });
    all.forEach(function (d) { d.open = true; });
  });
  window.addEventListener('afterprint', function () {
    if (was) all.forEach(function (d, i) { d.open = was[i]; });
    was = null;
  });
})();

/* ===== LISTING REQUEST（clubs.html・community.html の #request「掲載を要望する」。2026-12-29 ユーザー指示） =====
   ・入力から文を組み立てるだけ。送るのは読者自身で、メール（宛先は運営者が公開した1つ）か GitHub の Issue フォーム。
     送るまで入力は端末の外に出ない（保存もしない）。
   ・文の見出し（「名前 / Name」など）はどの言語でも同じ。.github/scripts/club_request.py が読み取る形なので、変えるときは両方。
   ・メールの本文が長いと開けない Windows のソフトがあるため、文はいつもコピーもする。
   ・[data-copy="id"] のコピーボタンは #spread のひな形でも使う。集計は request/mail・request/github（内容は送らない）。 */
(function () {
  function copy(text, done) {
    function old() {
      var a = document.createElement('textarea');
      a.value = text; a.style.position = 'fixed'; a.style.opacity = '0';
      document.body.appendChild(a); a.select();
      try { if (document.execCommand('copy') && done) done(); } catch (e) {}
      a.remove();
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done || function () {}, old);
    else old();
  }
  document.querySelectorAll('[data-copy]').forEach(function (b) {
    b.hidden = false;
    b.addEventListener('click', function () {
      var src = document.getElementById(b.getAttribute('data-copy'));
      var label = b.querySelector('[data-i18n]');
      var c = src.cloneNode(true);
      c.querySelectorAll('.orig-ja').forEach(function (n) { n.remove(); });
      c.querySelectorAll('br').forEach(function (n) { n.replaceWith('\n'); });
      copy(c.textContent.trim(), function () {
        if (label.getAttribute('data-was')) return;
        var ok = document.querySelector('[data-msg="copied"]');
        label.setAttribute('data-was', label.textContent);
        label.textContent = '✓ ' + (ok ? ok.textContent : '');
        setTimeout(function () { label.textContent = label.getAttribute('data-was'); label.removeAttribute('data-was'); }, 1800);
      });
    });
  });

  var form = document.getElementById('req-form');
  if (!form) return;
  form.hidden = false;
  var out = document.getElementById('req-out'), msg = form.querySelector('.req-msg');
  var mail = form.querySelector('[data-req="mail"]'), gh = form.querySelector('[data-req="gh"]');
  var MAIL = mail.getAttribute('href'), GH = gh.getAttribute('href');
  function say(k) { msg.textContent = k ? form.querySelector('[data-msg="' + k + '"]').textContent : ''; }
  function val(n) { return (form.elements[n].value || '').replace(/[\r\n]+/g, ' ').trim(); }
  function build() {
    var kind = val('kind');
    form.elements.club.hidden = kind !== 'club';
    form.elements.group.hidden = kind === 'club';
    var L = [
      ['要望 / Request', {'new': '新しく載せる', change: '内容を変える', stop: '載せるのをやめる'}[val('do')] + ' [' + val('do') + ']'],
      ['種類 / Type', {club: 'クラブ・習い事', group: 'まちづくりの団体'}[kind] + ' [' + kind + ']'],
      ['名前 / Name', val('name')], ['活動 / Activity', form.elements[kind].selectedOptions[0].textContent.trim() + ' [' + val(kind) + ']'], ['対象 / For', val('who')],
      ['場所 / Place', val('place')], ['曜日・時間 / When', val('day')], ['費用 / Fees', val('fee')], ['案内のURL / URL', val('url')],
      ['送る人 / Sender', {rep: '代表者・関係者', other: 'それ以外'}[val('role')]], ['伝えたいこと / Note', val('note')]
    ];
    return L.filter(function (x) { return x[1]; }).map(function (x) { return x[0] + ': ' + x[1]; }).join('\n');
  }
  function update() {
    var t = build(), title = '【掲載の要望】' + val('name');
    out.textContent = t;
    var full = MAIL + '?subject=' + encodeURIComponent(title) + '&body=' + encodeURIComponent(t.replace(/\n/g, '\r\n'));
    var win = /Windows/.test(navigator.userAgent) && full.length > 1900;
    mail.href = win ? MAIL + '?subject=' + encodeURIComponent(title) : full;
    gh.href = GH + '&title=' + encodeURIComponent(title) + '&request=' + encodeURIComponent(t);
  }
  function check(e) {
    // 案内のURLは任意（2026-12-30 ユーザー指示）。書いてあるときだけ形を確かめる
    var bad = !val('name') ? 'need' : val('url') && !/^https?:\/\/[^\s.]+\.\S+$/i.test(val('url')) ? 'bad' : '';
    say(bad);
    if (bad) { e.preventDefault(); form.elements[bad === 'bad' ? 'url' : 'name'].focus(); return false; }
    return true;
  }
  form.addEventListener('input', function () { say(''); update(); });
  form.addEventListener('change', update);
  form.addEventListener('submit', function (e) { e.preventDefault(); });
  mail.addEventListener('click', function (e) {
    if (!check(e)) return;
    copy(out.textContent);
    if (window.KomakiCount) window.KomakiCount('request/mail');
  });
  gh.addEventListener('click', function (e) { if (check(e) && window.KomakiCount) window.KomakiCount('request/github'); });
  update();
})();

/* ===== NATION MAP（nationwide.html #g-pref。都道府県を押すと、その数を横の欄に出す。2026-12-29 ユーザー指示） =====
   数と都道府県名は下の表（#nm-table、build_nation_map.py が書く）から読む。キーボードと読み上げでは表が同じ中身を伝える */
(function () {
  var out = document.getElementById('nm-out'), table = document.getElementById('nm-table');
  if (!out || !table) return;
  var on = null;
  document.querySelectorAll('.nm-jp path[data-pref]').forEach(function (p) {
    p.addEventListener('click', function () {
      var th = document.getElementById('pref-' + p.getAttribute('data-pref'));
      if (!th) return;
      if (on) on.classList.remove('is-on');
      (on = p).classList.add('is-on');
      p.parentNode.appendChild(p);   // 選んだ県の線が、となりの県に隠れないように前へ
      p.parentNode.appendChild(p.parentNode.querySelector('.nm-home'));
      var name = out.querySelector('[data-nm="name"]'), cells = th.parentNode.querySelectorAll('td');
      name.setAttribute('data-i18n', th.getAttribute('data-i18n'));   // 言語を切り替えても選んだ県の名前のまま
      name.textContent = th.textContent;
      cells.forEach(function (td, i) { out.querySelector('[data-nm="' + i + '"]').textContent = td.textContent; });
    });
  });
})();


/* ===== SITE MAPS（各ページの略図 .sm。印と一覧の行を、触れた・選んだときに両方光らせる。2026-12-29 ユーザー指示） =====
   図は data/site_maps.json → build_site_maps.py が書く。一覧だけで同じ中身が読めるので、印は読み上げの対象にしない */
(function () {
  document.querySelectorAll('.sm').forEach(function (fig) {
    var stay = null;
    function show(n) {
      fig.querySelectorAll('[data-sm]').forEach(function (e) { e.classList.toggle('is-on', !!n && e.getAttribute('data-sm') === n); });
    }
    function at(ev) { var e = ev.target.closest && ev.target.closest('[data-sm]'); return e ? e.getAttribute('data-sm') : null; }
    fig.addEventListener('pointerover', function (ev) { if (ev.pointerType !== 'touch') show(at(ev) || stay); });
    fig.addEventListener('pointerleave', function () { show(stay); });
    fig.addEventListener('focusin', function (ev) { show(at(ev)); });
    fig.addEventListener('click', function (ev) { var n = at(ev); if (n) { stay = stay === n ? null : n; show(stay); } });
  });
})();

/* ===== TREND FILTER（「最近の動き」を話題の印で絞り込む。2026-12-30） =====
   中身は build_trends.py が書いた HTML。ボタンは JavaScript が動くときだけ出す。
   たたんだ「これまでの動き」にあるカードも対象で、絞り込んだときは開く。 */
(function () {
  document.querySelectorAll('.td-filter').forEach(function (box) {
    var root = box.parentNode, old = root.querySelector('.td-old'), btns = box.querySelectorAll('button');
    box.hidden = false;
    btns.forEach(function (b) {
      b.addEventListener('click', function () {
        var tag = b.getAttribute('data-tag');
        btns.forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        root.querySelectorAll('.td-list > li').forEach(function (li) { li.hidden = !!tag && li.getAttribute('data-tag') !== tag; });
        if (old) { if (tag) old.open = true; old.hidden = !!tag && !old.querySelector('.td-list > li:not([hidden])'); }
      });
    });
  });
  // #td-…（言葉のメモは #word-…・#words-…）で来たとき、たたんだ中にあれば開いて見せる
  function open() {
    var el = /^#(?:td|words?)-[\w-]+$/.test(location.hash) && document.getElementById(location.hash.slice(1)), d = el && el.closest('details');
    if (d && !d.open) { d.open = true; el.scrollIntoView(); }
  }
  open();
  window.addEventListener('hashchange', open);
})();
