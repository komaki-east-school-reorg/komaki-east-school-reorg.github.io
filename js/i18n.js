/* ===== i18n: Multi-language support ===== */
(function () {
  'use strict';

  var LANGS = ['ja', 'en', 'pt', 'vi', 'tl', 'es', 'zh', 'id', 'ko', 'ne', 'tr', 'my', 'ur', 'th'];
  var DEFAULT = 'ja';
  var BRIDGE = 'en';   // 未翻訳キーの中継言語。ja へ直接落とさず英語を挟む
  // 全キーが揃っていない言語。ページ上部に「一部は英語表示」の断りを出す。
  // 2026-08-13 に tr / my、2026-09-18 に ko / ne が全キー揃ったため空にした。
  // 新しく部分翻訳の言語を足したときだけ、ここにコードを入れる。
  // 2026-12-04 にウルドゥー語（ur）・タイ語（th）を追加。全キーが揃うまでここに置く。
  var PARTIAL = [];   // 2026-12-10 ur / th の全キーが揃った
  // 右から左へ書く言語（2026-12-04 ウルドゥー語の追加で導入。画面全体を左右反転する）。
  // <html dir="rtl"> は辞書を待たずにここで同期的に付ける（body が見える前に向きを確定させるため）。
  // 向きの規則は css/style.css の「右から左（RTL）」のブロック。
  var RTL = ['ur'];
  function applyDir(lang) {
    document.documentElement.dir = RTL.indexOf(lang) !== -1 ? 'rtl' : 'ltr';
  }
  var BASE = './data/i18n/';
  var PAGE_BASE = BASE + 'pages/';
  var SAFETY_MS = 1000;

  // ===== 文字の大きさ（2026-10-13） =====
  // 本文の字は rem 指定なので、<html> のクラスで :root の font-size を 14px / 18px に
  // 替えるだけで一律に効く（css/style.css の html.fs-s / html.fs-l）。ボタンは main.js の
  // PAGE TOC が「このページの目次」の横に置く。ここで同期的に付けるのは、body が
  // .i18n-ready まで見えないうちに大きさを確定させ、読者に字の大きさの切り替わりを
  // 見せないため。目次の無いページ（予定ページ・404）にも設定は引き継がれる。
  try {
    var _fs = localStorage.getItem('komaki_fs');
    if (_fs === 's' || _fs === 'l') document.documentElement.classList.add('fs-' + _fs);
  } catch (e) {}

  // ページID（ファイル名から .html を除いたもの）。meta_title_<ページID> の組み立てと、
  // ページ別辞書の取得の両方で使う。
  // 404.html は「見つからなかった URL」のまま表示されるので、パスからは決められない。
  // <html data-page="404"> で名指しする（2026-10-11）。
  var PAGE_ID = document.documentElement.getAttribute('data-page') ||
    (window.location.pathname.match(/([^/]+)\.html$/) || ['', 'index'])[1] || 'index';

  // ===== 第1期再編の実施後への文面切替 =====
  // 「<キー>__after」を用意しておくと、このフラグが true のときだけ
  // そのキーの値が採用される。実施後に「これから開校します」と言い続ける
  // 状態を防ぐための仕組み。__after が無いキーは何も起きない。
  //
  // ★ 日付では切り替えない。第1期再編の実施日は未確定であり、勝手に
  //   日付で切り替えると「実施予定日が過ぎただけで未実施」の期間に
  //   誤った既成事実を掲載してしまうため。
  //   市の公式発表で実施が確認でき、サイト管理者の指示があったときに
  //   だけ、この定数を true にする（切替はこの1行だけ）。
  //   自動更新パイプラインは js/ を編集できないので誤って倒すことはない。
  var PHASE1_DONE = false;
  var AFTER_SUFFIX = '__after';

  function applyTemporal(dict) {
    if (!PHASE1_DONE) return dict;
    Object.keys(dict).forEach(function (k) {
      if (k.slice(-AFTER_SUFFIX.length) !== AFTER_SUFFIX) return;
      var base = k.slice(0, -AFTER_SUFFIX.length);
      if (dict[base] != null) dict[base] = dict[k];
    });
    return dict;
  }

  var _safetyTimer = null;
  var _currentLang = DEFAULT;
  var _kidsMode = false;
  var KIDS_PARAM = 'kids';
  var EASY = 'ja-easy';   // 言語の一覧の「やさしい日本語」（こどもむけ表示を開く）
  var _origMode = false;   // 日本語の原文を並べて出すか（日本語表示では使わない）
  var _jaDictPromise = null;

  // ===== 言語つき URL（?lang=xx） =====
  // 言語の選択を localStorage だけに持たせていたため、どの言語で読んでも URL が
  // 同じという状態だった。そのため
  //   (1) 「ポルトガル語で読めるページ」を保護者同士で共有できない
  //   (2) hreflang が 11 言語すべて同一 URL を指す（検索エンジンにとっては誤り）
  // の 2 つが起きていた。既定言語 ja は素の URL、それ以外は ?lang=xx を正規 URL とする。
  var LANG_PARAM = 'lang';

  // 静的 HTML に書かれた canonical を言語別 URL の土台にする。
  // window.location から作ると「/」と「/index.html」で正規 URL が割れるため。
  var _canonicalBase = (function () {
    var el = document.querySelector('link[rel="canonical"]');
    var href = el && el.getAttribute('href');
    return href || window.location.href.split('?')[0].split('#')[0];
  })();

  // ===== 初めて開いた人の言語をブラウザ設定から選ぶ（2026-09-14） =====
  // 検索などから直接来た日本語以外の読者は、これまで必ず日本語表示から始まり、
  // 言語の切り替えに気づかないと訳を一度も見ないまま帰っていた。
  // URL に ?lang= が無く、この端末で一度も言語を選んでいない（localStorage が空の）
  // ときだけ、navigator.languages を上から見て、対応10言語に当たった最初のものを使う。
  //   ・日本語が先に当たれば何もしない（既定の日本語のまま）。
  //   ・判定した言語は、ここで同期的に URL の ?lang= に書き込む（履歴は増やさない）。
  //     js/main.js は window.KomakiLang() で「?lang= → localStorage」の順に言語を読んで
  //     すぐ描画を始めるので、URL に載せておかないと本文とコーナーの言語が食い違う。
  //   ・検索ロボットや自動ツールでは判定しない。ロボットのブラウザ言語はたいてい英語で、
  //     判定に通すと日本語ページが英語として登録されてしまうため。
  //   ・自動で切り替えたときだけ、ヘッダ直下に「日本語で見る」を添えた1行の案内を出す
  //     （英語設定のスマホを使う日本語話者が、ワンタップで戻れるように）。
  // ===== 入口の印（?src=qr、2026-10-24） =====
  // 紙（回覧板・チラシ・掲示）の QR から来た人を数えるため、build_qr.py は QR の URL に
  // src=qr を足している。ここで同期的に読み取って window.KomakiEntrySrc に退避し、
  // アドレスバーからは消す（共有 URL・canonical・ブックマークに残さないため）。
  // 数えるのは main.js の COUNTER。main.js はこのファイルのあとに読まれる。
  (function takeEntrySrc() {
    try {
      var u = new URL(window.location.href);
      var s = u.searchParams.get('src');
      if (s == null) return;
      if (s === 'qr') window.KomakiEntrySrc = s;
      u.searchParams.delete('src');
      window.history.replaceState(null, '', u.href);
    } catch (e) {}
  })();

  var _autoLang = null;
  (function detectFirstVisitLang() {
    try {
      var q = new URLSearchParams(window.location.search).get(LANG_PARAM);
      if (q) return;
      if (localStorage.getItem('komaki_lang')) return;
      if (navigator.webdriver) return;
      if (/bot|crawl|spider|slurp|lighthouse|headless|inspectiontool|facebookexternalhit|bingpreview|embedly|preview/i.test(navigator.userAgent || '')) return;
      var prefs = (navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language || ''];
      var hit = null;
      for (var i = 0; i < prefs.length && !hit; i++) {
        var base = String(prefs[i] || '').toLowerCase().split('-')[0];
        if (base === 'fil') base = 'tl';
        if (LANGS.indexOf(base) !== -1) hit = base;
      }
      if (!hit || hit === DEFAULT) return;
      var u = new URL(window.location.href);
      u.searchParams.set(LANG_PARAM, hit);
      window.history.replaceState(null, '', u.href);
      _autoLang = hit;
    } catch (e) {}
  })();

  // 右から左の言語なら、辞書を待たずに向きを確定させる（body が見える前に）。
  (function earlyDir() {
    try {
      var saved = localStorage.getItem('komaki_lang');
      applyDir(langFromUrl() || (LANGS.indexOf(saved) !== -1 ? saved : DEFAULT));
    } catch (e) {}
  })();

  var AUTO_MSG = {
    en: 'Showing this page in English, based on your browser settings.',
    pt: 'Esta página está em português, conforme as configurações do seu navegador.',
    vi: 'Trang này đang hiển thị bằng tiếng Việt theo cài đặt trình duyệt của bạn.',
    tl: 'Ipinapakita ang pahinang ito sa Filipino, ayon sa setting ng iyong browser.',
    es: 'Esta página se muestra en español según la configuración de su navegador.',
    zh: '已根据您的浏览器设置，以中文显示本页。',
    id: 'Halaman ini ditampilkan dalam bahasa Indonesia sesuai pengaturan browser Anda.',
    ko: '브라우저 설정에 따라 이 페이지를 한국어로 표시하고 있습니다.',
    ne: 'तपाईंको ब्राउजर सेटिङअनुसार यो पृष्ठ नेपालीमा देखाइएको छ।',
    tr: 'Bu sayfa, tarayıcı ayarlarınıza göre Türkçe gösteriliyor.',
    my: 'သင့်ဘရောက်ဇာ ဆက်တင်အရ ဤစာမျက်နှာကို မြန်မာဘာသာဖြင့် ပြသထားသည်။', ur: 'یہ صفحہ آپ کے براؤزر کی ترتیبات کے مطابق اردو میں دکھایا جا رہا ہے۔', th: 'หน้านี้แสดงเป็นภาษาไทยตามการตั้งค่าเบราว์เซอร์ของคุณ'
  };
  var AUTO_CLOSE = {en: 'Close', pt: 'Fechar', vi: 'Đóng', tl: 'Isara', es: 'Cerrar', zh: '关闭', id: 'Tutup', ko: '닫기', ne: 'बन्द गर्नुहोस्', tr: 'Kapat', my: 'ပိတ်ရန်', ur: 'بند کریں', th: 'ปิด'};

  function showAutoLangNotice(lang) {
    if (!_autoLang || lang !== _autoLang || document.getElementById('i18n-auto-notice')) return;
    var el = document.createElement('div');
    el.id = 'i18n-auto-notice';
    el.className = 'partial-notice auto-lang-notice';
    el.setAttribute('role', 'status');
    var msg = document.createElement('span');
    msg.textContent = '🌐 ' + (AUTO_MSG[lang] || AUTO_MSG.en) + ' ';
    msg.setAttribute('lang', lang);
    var ja = document.createElement('a');
    ja.href = seoUrlForLang(DEFAULT).split('#')[0];
    ja.lang = 'ja';
    ja.textContent = '日本語で見る';
    ja.addEventListener('click', function (ev) {
      ev.preventDefault();
      try { localStorage.setItem('komaki_lang', DEFAULT); } catch (e) {}
      try {
        var u = new URL(window.location.href);
        u.searchParams.delete(LANG_PARAM);
        window.location.replace(u.href);
      } catch (e) { loadAndApply(DEFAULT); }
    });
    var close = document.createElement('button');
    close.type = 'button';
    close.className = 'auto-lang-close';
    close.setAttribute('aria-label', AUTO_CLOSE[lang] || AUTO_CLOSE.en);
    close.textContent = '×';
    close.addEventListener('click', function () { el.remove(); });
    el.appendChild(msg);
    el.appendChild(ja);
    el.appendChild(close);
    var header = document.querySelector('header');
    if (header && header.parentNode) header.parentNode.insertBefore(el, header.nextSibling);
    else document.body.insertBefore(el, document.body.firstChild);
  }

  function langFromUrl() {
    try {
      var v = new URLSearchParams(window.location.search).get(LANG_PARAM);
      return LANGS.indexOf(v) !== -1 ? v : null;
    } catch (e) { return null; }
  }

  function seoUrlForLang(lang) {
    if (lang === DEFAULT) return _canonicalBase;
    return _canonicalBase + (_canonicalBase.indexOf('?') === -1 ? '?' : '&') + LANG_PARAM + '=' + lang;
  }

  // アドレスバーの URL を選択中の言語に合わせる。履歴は増やさない
  // （戻るボタンで言語だけが巻き戻るのは分かりにくいため replaceState）。
  // こどもむけ表示を URL で共有する（?kids=1。2026-11-07、日次アイデア 10/03）。
  // 日本語のときだけ意味を持つ。URL の値は localStorage より優先し、そのまま保存もする。
  function kidsFromUrl() {
    try {
      var v = new URLSearchParams(window.location.search).get(KIDS_PARAM);
      return v === '1' ? true : (v === '0' ? false : null);
    } catch (e) { return null; }
  }

  function syncUrl(lang) {
    try {
      var u = new URL(window.location.href);
      if (lang === DEFAULT) u.searchParams.delete(LANG_PARAM);
      else u.searchParams.set(LANG_PARAM, lang);
      // こどもむけはアドレスにも出す（そのまま共有・ブックマークできるように）。日本語以外では付けない
      if (lang === DEFAULT && _kidsMode) u.searchParams.set(KIDS_PARAM, '1');
      else u.searchParams.delete(KIDS_PARAM);
      if (u.href !== window.location.href) window.history.replaceState(null, '', u.href);
    } catch (e) {}
  }

  function updateSeoUrls(lang) {
    var href = seoUrlForLang(lang);
    var canonical = document.querySelector('link[rel="canonical"]');
    if (canonical) canonical.setAttribute('href', href);
    var ogUrl = document.querySelector('meta[property="og:url"]');
    if (ogUrl) ogUrl.setAttribute('content', href);
  }

  // ウェブアプリ化（2026-10-17）：ホーム画面に追加したときのアプリ名を表示言語にする。
  // マニフェストは言語ごとに1枚（.github/scripts/build_manifest.py が書き出す）。
  // iPhone はマニフェストより apple-mobile-web-app-title を見るので、そちらも直す。
  function updateAppMeta(dict, lang) {
    var m = document.querySelector('link[rel="manifest"]');
    if (m) m.setAttribute('href', 'manifest.' + lang + '.webmanifest');
    var t = document.querySelector('meta[name="apple-mobile-web-app-title"]');
    if (t && dict.logo_main) t.setAttribute('content', String(dict.logo_main).replace(/<[^>]+>/g, '').trim());
  }

  function showPage() {
    clearTimeout(_safetyTimer);
    document.documentElement.classList.add('i18n-ready');
  }

  /* ===== 原文（日本語）併記 =====
     2026-09-24 追加。このサイトの外国語表示は「市の資料を当サイトの言葉に書き直した
     日本語」をさらに訳したものなので、窓口や市の資料と突き合わせたい読者のために、
     押したときだけ日本語の原文を並べる。

     ・日本語（こどもむけを含む）では出さない。原文そのものを読んでいるため。
     ・ja の辞書は押されたときに初めて取る。ふだんは取らない方針（約23KB・
       本文が隠れたままになる経路）を崩さないための opt-in。
     ・付けるのは <main> の中だけ。ヘッダ・フッタ・目次・共有欄に足しても照合の役に立たない。
     ・翻訳が無くて日本語のまま出ている要素には付けない（同じ文が二度出るため）。
     ・READ ALOUD は .orig-ja を読まない（SKIP に入れてある）。回覧板シートと
       ページ目次も .orig-ja を外してから文字を取る。表示を変えたらその3か所も見ること。 */
  var ORIG_SKIP = '.page-hero-quiz, .page-toc,.tts-row,.share,.notice-banner,.lang-switcher,.breadcrumb,.mc-card,.scroll-hint,.xlinks,.faq-tools,.faq-filter-status,.faq-filter-other,.club-filter,.chk-tools,.plan-steps,.prep-now,.ask-tools,.ask-copy-hint,.page-recent,.leg-season-box,.east-quiz,.season-line,.hero-quiz-link,.hero-pcg-link,.leg-src';   // .mc-card は日本語がすでに太字で出ている（窓口で見せる日本語）

  function jaDict() {
    if (!_jaDictPromise) _jaDictPromise = fetchDict(DEFAULT).then(applyTemporal);
    return _jaDictPromise;
  }

  function clearOrig() {
    document.querySelectorAll('.orig-ja').forEach(function (n) { n.remove(); });
  }

  function applyOrig(ja) {
    var main = document.querySelector('main');
    if (!main) return;
    main.querySelectorAll('[data-i18n], [data-i18n-html]').forEach(function (el) {
      if (el.closest(ORIG_SKIP)) return;
      var key = el.getAttribute('data-i18n') || el.getAttribute('data-i18n-html');
      var src = ja[key];
      if (src == null) return;
      // 見出しの <small> 副題は落とす。副題の言語は表示言語で決まっており
      //（en は日本語・他は英語）、原文として並べるのは見出し本文だけでよい。
      var txt = stripTags(String(src).replace(/<small\b[\s\S]*?<\/small>/gi, '')).replace(/\s+/g, ' ').trim();
      if (!txt) return;
      var cur = (el.textContent || '').replace(/\s+/g, ' ').trim();
      // 訳が無くて日本語のまま出ている要素と、すでに同じ日本語が見えている要素
      //（en の見出しは <small> が日本語なので、ここで落ちる）には付けない。
      if (!cur || cur.indexOf(txt) !== -1) return;
      var sp = document.createElement('span');
      sp.className = 'orig-ja';
      sp.lang = 'ja';
      sp.textContent = txt;
      el.appendChild(sp);
    });
    applyOrigHl(main);
  }

  // 自動取得の見出し（data-hl＝見出しの原文）にも原文を添える（2026-11-21、日次アイデア 9/26）。
  // 各コーナーは辞書より後に描かれ、KomakiHeadline.apply が textContent を差し替えるので、そのあとにも呼ばれる。
  function applyOrigHl(root) {
    if (!_origMode || _currentLang === DEFAULT || !root) return;
    root.querySelectorAll('[data-hl]').forEach(function (el) {
      if (el.closest(ORIG_SKIP) || el.querySelector('.orig-ja')) return;
      var txt = (el.getAttribute('data-hl') || '').trim();
      var cur = (el.textContent || '').replace(/\s+/g, ' ').trim();
      if (!txt || !cur || cur.indexOf(txt) !== -1) return;   // 訳がまだ無く原文のまま出ているものには付けない
      var sp = document.createElement('span');
      sp.className = 'orig-ja';
      sp.lang = 'ja';
      sp.textContent = txt;
      el.appendChild(sp);
    });
  }
  window.KomakiOrigHl = applyOrigHl;
  window.KomakiJaDict = jaDict;

  function renderOrig() {
    clearOrig();
    if (!_origMode || _currentLang === DEFAULT) return;
    jaDict().then(applyOrig).catch(function () {});
  }

  function updateOrigToggleUI() {
    var show = _currentLang !== DEFAULT;
    document.querySelectorAll('.orig-toggle').forEach(function (btn) {
      btn.style.display = show ? '' : 'none';
      var active = _origMode && show;
      btn.classList.toggle('orig-toggle--active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  }

  function setOrigMode(on) {
    _origMode = on;
    try { localStorage.setItem('komaki_orig', on ? '1' : '0'); } catch (e) {}
    updateOrigToggleUI();
    renderOrig();
  }

  var _fallbackKeys = {};
  function markFallback(el, key, lang) {
    if (_fallbackKeys[key] && lang !== DEFAULT) {
      el.setAttribute('lang', 'en');
      if (RTL.indexOf(lang) !== -1) el.setAttribute('dir', 'ltr');
      el.setAttribute('data-i18n-fb', '');
    } else if (el.hasAttribute('data-i18n-fb')) {
      el.removeAttribute('lang'); el.removeAttribute('dir'); el.removeAttribute('data-i18n-fb');
    }
  }

  function applyDict(dict, lang) {
    if (lang === DEFAULT) _fallbackKeys = {};
    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      var key = el.dataset.i18n;
      if (dict[key] != null) { el.textContent = dict[key]; markFallback(el, key, lang); }
    });
    document.querySelectorAll('[data-i18n-html]').forEach(function (el) {
      var key = el.dataset.i18nHtml;
      if (dict[key] != null) { el.innerHTML = dict[key]; markFallback(el, key, lang); }
    });
    document.querySelectorAll('[data-i18n-aria]').forEach(function (el) {
      var key = el.dataset.i18nAria;
      if (dict[key] != null) el.setAttribute('aria-label', dict[key]);
    });
    // 画像の代替テキスト（about.html の紹介画像・404.html の看板画像。2026-10-13）
    document.querySelectorAll('[data-i18n-alt]').forEach(function (el) {
      var key = el.dataset.i18nAlt;
      if (dict[key] != null) el.setAttribute('alt', dict[key]);
    });
    document.querySelectorAll('.lang-select').forEach(function (sel) {
      sel.value = lang === DEFAULT && _kidsMode ? EASY : lang;
    });

    var langAttr = { ja: 'ja', en: 'en', pt: 'pt-BR', vi: 'vi', tl: 'tl', es: 'es-419', zh: 'zh-Hans', id: 'id', ko: 'ko', ne: 'ne', tr: 'tr', my: 'my', ur: 'ur', th: 'th' };
    document.documentElement.lang = langAttr[lang] || lang;
    applyDir(lang);

    var pageId = PAGE_ID;
    var titleKey = 'meta_title_' + pageId;
    var descKey  = 'meta_desc_'  + pageId;
    if (dict[titleKey]) {
      document.title = dict[titleKey];
      ['meta[property="og:title"]', 'meta[name="twitter:title"]'].forEach(function (sel) {
        var el = document.querySelector(sel);
        if (el) el.setAttribute('content', dict[titleKey]);
      });
    }
    if (dict[descKey]) {
      ['meta[name="description"]', 'meta[property="og:description"]', 'meta[name="twitter:description"]'].forEach(function (sel) {
        var el = document.querySelector(sel);
        if (el) el.setAttribute('content', dict[descKey]);
      });
    }

    updatePartialNotice(lang);
    showAutoLangNotice(lang);
    applyFaqJsonLd(dict, pageId, lang);
    syncUrl(lang);
    updateSeoUrls(lang);
    updateAppMeta(dict, lang);
    applyBreadcrumbJsonLd(lang);
    applyPageMeta(dict, lang);

    try { localStorage.setItem('komaki_lang', lang); } catch (e) {}
    showPage();

    updateOrigToggleUI();
    renderOrig();   // applyDict は textContent/innerHTML ごと差し替えるので、毎回貼り直す

    // 辞書を流し込み終えた合図。data-i18n-html の要素は中身ごと作り直されるので、
    // 本文の DOM を掴んでいる処理（js/main.js の READ ALOUD など）はこれを見て手を離す。
    // 言語の切り替えはページの読み直しになるが、こどもむけの切り替えはここを通る。
    try { document.dispatchEvent(new CustomEvent('komaki:i18n-applied', { detail: { lang: lang } })); } catch (e) {}
  }

  // ===== ページの構造化データ（schema.org WebPage）と共有カードの言語（2026-11-11） =====
  // 日次アイデアの SEO まわりの案（WebPage・og:locale・og:image:alt）をまとめた。
  // ・WebPage：表示中の言語の題名・説明・URL（canonical と同じ）・inLanguage を書く。publisher は書かない
  //   （運営者を組織として名乗ると公式に見えるため。index.html の WebSite と同じ考え方）。
  //   こどもむけ（noindex）、noindex のページ（404・voices）、予定ページ（Event を持つ）には書かない。
  // ・og:locale は Facebook の書式（es は中南米の es_LA）。og:image:alt / twitter:image:alt は辞書の og_image_alt。
  // FAQPage・パンくずと同じく静的に書かない（辞書と黙って食い違うため）。静的な head には日本語の値がある。
  var OG_LOCALE = { ja: 'ja_JP', en: 'en_US', pt: 'pt_BR', vi: 'vi_VN', tl: 'tl_PH', es: 'es_LA', zh: 'zh_CN',
                    id: 'id_ID', ko: 'ko_KR', ne: 'ne_NP', tr: 'tr_TR', my: 'my_MM', ur: 'ur_PK', th: 'th_TH' };
  function applyPageMeta(dict, lang) {
    var loc = document.querySelector('meta[property="og:locale"]');
    if (loc && OG_LOCALE[lang]) loc.setAttribute('content', OG_LOCALE[lang]);
    // 専用のカード画像を持つページ（pubcom・quiz、2026-12-15）は og_image_alt_<ページID> を使う
    var ogAlt = dict['og_image_alt_' + PAGE_ID] || dict.og_image_alt;
    if (ogAlt) {
      ['meta[property="og:image:alt"]', 'meta[name="twitter:image:alt"]'].forEach(function (sel) {
        var el = document.querySelector(sel);
        if (el) el.setAttribute('content', ogAlt);
      });
    }
    var existing = document.getElementById('webpage-jsonld');
    var noindex = document.querySelector('meta[name="robots"][content*="noindex"]');
    var desc = document.querySelector('meta[name="description"]');
    if (_kidsMode || noindex || PAGE_ID === 'event' || PAGE_ID === '404' || !dict['meta_title_' + PAGE_ID]) {
      if (existing) existing.remove();
      return;
    }
    var origin;
    try { origin = new URL(_canonicalBase).origin + '/'; } catch (e) { return; }
    var langAttrMap = { ja: 'ja', en: 'en', pt: 'pt-BR', vi: 'vi', tl: 'tl', es: 'es-419', zh: 'zh-Hans', id: 'id', ko: 'ko', ne: 'ne', tr: 'tr', my: 'my', ur: 'ur', th: 'th' };
    var payload = {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: dict['meta_title_' + PAGE_ID],
      description: desc ? desc.getAttribute('content') : undefined,
      url: seoUrlForLang(lang),
      inLanguage: langAttrMap[lang] || lang,
      isPartOf: { '@type': 'WebSite', url: origin }
    };
    var el = existing;
    if (!el) {
      el = document.createElement('script');
      el.id = 'webpage-jsonld';
      el.type = 'application/ld+json';
      document.head.appendChild(el);
    }
    el.textContent = JSON.stringify(payload);
  }

  // ===== パンくずの構造化データ（schema.org BreadcrumbList） =====
  // 2026-10-11 追加。検索結果にパンくず（サイト名 › ページ名）を出してもらうため。
  // FAQPage と同じく静的に書かず、辞書を流し込んだあとの .breadcrumb の文字から
  // 表示中の言語のまま組み立てる（手書きすると辞書と黙って食い違うため）。
  // URL は canonical と同じ規則（日本語は素の URL、他は ?lang=）。
  function applyBreadcrumbJsonLd(lang) {
    var existing = document.getElementById('breadcrumb-jsonld');
    var bc = document.querySelector('.breadcrumb');
    var links = bc ? bc.querySelectorAll('a[href]') : [];
    var last = bc ? bc.querySelector(':scope > span:last-child') : null;
    if (!bc || !links.length || !last) { if (existing) existing.remove(); return; }
    var origin;
    try { origin = new URL(_canonicalBase).origin + '/'; } catch (e) { return; }
    var q = lang === DEFAULT ? '' : '?' + LANG_PARAM + '=' + lang;
    var items = [];
    [].forEach.call(links, function (a) {
      var href = a.getAttribute('href') || '';
      var url = origin + (href === 'index.html' ? '' : href.replace(/^\.?\//, '')) + q;
      items.push({ name: a.textContent.replace(/\s+/g, ' ').trim(), item: url });
    });
    items.push({ name: last.textContent.replace(/\s+/g, ' ').trim(), item: seoUrlForLang(lang) });
    var payload = {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: items.map(function (it, i) {
        return { '@type': 'ListItem', position: i + 1, name: it.name, item: it.item };
      })
    };
    var el = existing;
    if (!el) {
      el = document.createElement('script');
      el.id = 'breadcrumb-jsonld';
      el.type = 'application/ld+json';
      document.head.appendChild(el);
    }
    el.textContent = JSON.stringify(payload);
  }

  // ===== FAQ ページの構造化データ（schema.org FAQPage） =====
  // faq.html に静的に書き写すと data/i18n/*.json との二重管理になり、
  // 片方だけ直したときに黙って食い違う。表示中の辞書からその場で組み立てて、
  // 情報源を data/i18n/ 一本に保つ。表示している言語のまま出力する。
  // DOMParser で読む：文書に属する div の innerHTML に入れると、切り離したままでも
  // <img onerror> などが動いてしまうため（DOMParser の文書ではスクリプトも画像の読み込みも動かない）。
  function stripTags(html) {
    var doc = new DOMParser().parseFromString(String(html), 'text/html');
    return (doc.body.textContent || '').replace(/\s+/g, ' ').trim();
  }

  function applyFaqJsonLd(dict, pageId, lang) {
    var existing = document.getElementById('faq-jsonld');
    if (pageId !== 'faq') { if (existing) existing.remove(); return; }

    var items = [];
    for (var i = 1; dict['faq_q' + i] != null && dict['faq_a' + i] != null; i++) {
      var q = stripTags(dict['faq_q' + i]);
      var a = stripTags(dict['faq_a' + i]);
      if (!q || !a) continue;
      items.push({
        '@type': 'Question',
        name: q,
        acceptedAnswer: { '@type': 'Answer', text: a }
      });
    }
    if (!items.length) { if (existing) existing.remove(); return; }

    var langAttrMap = { ja: 'ja', en: 'en', pt: 'pt-BR', vi: 'vi', tl: 'tl', es: 'es-419', zh: 'zh-Hans', id: 'id', ko: 'ko', ne: 'ne', tr: 'tr', my: 'my', ur: 'ur', th: 'th' };
    var payload = {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      inLanguage: langAttrMap[lang] || lang,
      mainEntity: items
    };

    var el = existing;
    if (!el) {
      el = document.createElement('script');
      el.id = 'faq-jsonld';
      el.type = 'application/ld+json';
      document.head.appendChild(el);
    }
    el.textContent = JSON.stringify(payload);
  }

  function applyKidsSeoMeta(isKids) {
    var existing = document.getElementById('kids-robots-meta');
    if (isKids) {
      if (!existing) {
        var meta = document.createElement('meta');
        meta.id = 'kids-robots-meta';
        meta.name = 'robots';
        meta.content = 'noindex, follow';
        document.head.appendChild(meta);
      }
      document.documentElement.classList.add('kids-mode');
    } else {
      if (existing) existing.remove();
      document.documentElement.classList.remove('kids-mode');
    }
  }

  // 翻訳が部分的な言語のとき、「一部は英語表示」であることを断る帯を出す。
  // 黙って英語が混ざるより、理由が分かるほうが親切なため。
  var PARTIAL_MSG = {
    ko: '이 페이지의 번역은 아직 진행 중입니다. 번역되지 않은 부분은 영어로 표시됩니다.',
    ne: 'यस पृष्ठको अनुवाद अझै चलिरहेको छ। अनुवाद नभएका भाग अङ्ग्रेजीमा देखिन्छन्।',
    tr: 'Bu sayfanın çevirisi henüz tamamlanmadı. Çevrilmemiş bölümler İngilizce olarak gösterilir.',
    my: 'ဤစာမျက်နှာ၏ ဘာသာပြန်ဆိုမှု မပြီးမြောက်သေးပါ။ ဘာသာမပြန်ရသေးသော အပိုင်းများကို အင်္ဂလိပ်ဘာသာဖြင့် ဖော်ပြထားပါသည်။', ur: 'اس صفحے کا ترجمہ ابھی جاری ہے۔ جن حصوں کا ترجمہ نہیں ہوا وہ انگریزی میں دکھائے جاتے ہیں۔', th: 'การแปลหน้านี้ยังไม่เสร็จสมบูรณ์ ส่วนที่ยังไม่ได้แปลจะแสดงเป็นภาษาอังกฤษ',
    _: 'Translation of this page is still in progress. Untranslated parts are shown in English.'
  };

  function updatePartialNotice(lang) {
    var el = document.getElementById('i18n-partial-notice');
    if (PARTIAL.indexOf(lang) === -1) {
      if (el) el.remove();
      return;
    }
    if (!el) {
      el = document.createElement('div');
      el.id = 'i18n-partial-notice';
      el.className = 'partial-notice';
      var header = document.querySelector('header');
      if (header && header.parentNode) {
        header.parentNode.insertBefore(el, header.nextSibling);
      } else {
        document.body.insertBefore(el, document.body.firstChild);
      }
    }
    el.textContent = '🌐 ' + (PARTIAL_MSG[lang] || PARTIAL_MSG._);
  }

  function updateKidsToggleUI() {
    var isJa = _currentLang === DEFAULT;
    document.querySelectorAll('.kids-toggle').forEach(function (btn) {
      btn.style.display = isJa ? '' : 'none';
      var active = _kidsMode && isJa;
      btn.classList.toggle('kids-toggle--active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  }

  function fetchJson(lang) {
    return fetch(BASE + lang + '.json').then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.json();
    });
  }

  // 辞書は「ページ別に切り出したもの」を優先して取りに行く。
  // 各ページが実際に使うキーは全体の 1〜2 割しかないのに全キーを配っていたため、
  // 1ページ表示あたり gzip 45KB を使っていた（body は .i18n-ready まで非表示なので、
  // この転送がそのまま描画の律速になる）。切り出すと 4〜10KB で済む。
  //
  // ページ別辞書は .github/scripts/build_page_dicts.py が生成してコミットする生成物。
  // 生成し忘れ・新規ページなどで 404 になったときは全体辞書に自動で落ちるので、
  // 表示が壊れることはない（遅くなるだけ）。
  function fetchDict(lang) {
    return fetch(PAGE_BASE + PAGE_ID + '.' + lang + '.json')
      .then(function (r) {
        if (!r.ok) throw new Error(r.status);
        return r.json();
      })
      .catch(function () { return fetchJson(lang); });
  }

  // こどもむけを素早く切り替えたとき、先に始めた取得が後から終わって上書きしないよう、
  // いちばん新しい呼び出しの結果だけを当てる。
  var _loadGen = 0;
  function loadAndApply(lang) {
    if (!LANGS.includes(lang)) lang = DEFAULT;
    _currentLang = lang;
    var gen = ++_loadGen;
    function applyNow(dict, l) { if (gen === _loadGen) applyDict(dict, l); }

    clearTimeout(_safetyTimer);
    _safetyTimer = setTimeout(showPage, SAFETY_MS);

    var useKids = _kidsMode && lang === DEFAULT;
    applyKidsSeoMeta(useKids);
    updateKidsToggleUI();

    if (lang === DEFAULT && useKids) {
      Promise.all([fetchDict(DEFAULT), fetchDict('ja-kids')])
        .then(function (results) {
          applyNow(applyTemporal(Object.assign({}, results[0], results[1])), DEFAULT);
        })
        .catch(function () {
          fetchDict(DEFAULT)
            .then(function (dict) { applyNow(applyTemporal(dict), DEFAULT); })
            .catch(showPage);
        });
    } else if (lang === DEFAULT) {
      fetchDict(DEFAULT)
        .then(function (dict) { applyNow(applyTemporal(dict), DEFAULT); })
        .catch(showPage);
    } else {
      // en → 対象言語 の順に重ねる。対象言語に無いキーは英語で出る。
      // 英語を挟むのは、翻訳が部分的な言語で日本語が露出するのを避けるため
      // （日本語より英語のほうが読める閲覧者が多い）。
      //
      // ★ ja は取得しない。en は ja と同一のキー集合を持つ規約なので
      //   （auto_gates.py のチェック3「ja / en のキー集合一致」が機械的に保証している）、
      //   ja 層は最終辞書に 1 キーも寄与せず、gzip 約 23KB を捨てているだけだった。
      //   万一 en に欠けたキーがあっても、HTML には日本語の既定文が
      //   そのまま書かれているので、表示は従来と同じ日本語に落ちる。
      Promise.all([fetchDict(BRIDGE), fetchDict(lang)])
        .then(function (results) {
          // 部分翻訳の言語で英語に落ちたキー。その要素には lang="en"（右から左の言語では dir="ltr" も）を
          // 付けて、読み上げ・字の選び方・文の向きを英語として扱わせる（2026-12-04 ur / th の追加で導入）。
          _fallbackKeys = {};
          if (PARTIAL.indexOf(lang) !== -1) {
            Object.keys(results[0]).forEach(function (k) { if (!(k in results[1])) _fallbackKeys[k] = 1; });
          }
          applyNow(applyTemporal(Object.assign({}, results[0], results[1])), lang);
        })
        .catch(function () {
          // 対象言語が取れない場合は en だけ、それも駄目なら ja で表示
          fetchDict(BRIDGE)
            .then(function (dict) { applyNow(applyTemporal(dict), lang); })
            .catch(function () {
              fetchDict(DEFAULT)
                .then(function (dict) { applyNow(applyTemporal(dict), DEFAULT); })
                .catch(showPage);
            });
        });
    }
  }

  // 言語を切り替えても読んでいた位置を保つ（2026-11-07、日次アイデア 9/30）。
  // 切り替えはページの読み直しなので、移る前に「画面の上端にいちばん近い id つきの要素」と
  // そこからのずれを sessionStorage に残し、読み直したページで同じ要素へ戻す。
  // 文の長さは言語で変わるので、縦位置そのものではなく要素で合わせる（id が無ければ割合で）。
  var POS_KEY = 'komaki_lang_pos';
  function headerBottom() {
    var h = document.querySelector('header');
    return h ? Math.max(0, h.getBoundingClientRect().bottom) : 0;
  }
  function saveReadingPos() {
    try {
      if (window.scrollY < 40) return;
      var top = headerBottom(), best = null, bestTop = -Infinity;
      var main = document.querySelector('main');
      if (main) {
        main.querySelectorAll('[id]').forEach(function (el) {
          if (!el.offsetParent) return;
          var r = el.getBoundingClientRect();
          if (r.top <= top + 24 && r.bottom > top && r.top > bestTop) { best = el; bestTop = r.top; }
        });
      }
      var docH = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      sessionStorage.setItem(POS_KEY, JSON.stringify({
        path: location.pathname, id: best ? best.id : null, off: best ? bestTop - top : 0,
        ratio: window.scrollY / docH, t: Date.now()
      }));
    } catch (e) {}
  }
  function restoreReadingPos() {
    var rec;
    try { rec = JSON.parse(sessionStorage.getItem(POS_KEY) || 'null'); } catch (e) { rec = null; }
    if (!rec || rec.path !== location.pathname || Date.now() - rec.t > 30000) return;
    function go() {
      var el = rec.id && document.getElementById(rec.id);
      if (el && el.offsetParent) {
        var y = el.getBoundingClientRect().top + window.scrollY - headerBottom() - rec.off;
        window.scrollTo(0, Math.max(0, y));
      } else {
        window.scrollTo(0, rec.ratio * Math.max(0, document.documentElement.scrollHeight - window.innerHeight));
      }
    }
    // 自動で描く一覧が後から伸びるので、少しあとにもう一度合わせる。読者が動かしたらやめる。
    var moved = false;
    function stop() { moved = true; }
    ['wheel', 'touchstart', 'keydown'].forEach(function (ev) { window.addEventListener(ev, stop, { once: true, passive: true }); });
    requestAnimationFrame(go);
    setTimeout(function () { if (!moved) go(); }, 600);
    setTimeout(function () { if (!moved) go(); try { sessionStorage.removeItem(POS_KEY); } catch (e) {} }, 1500);
  }
  var _posRestored = false;
  document.addEventListener('komaki:i18n-applied', function () {
    if (_posRestored) return;
    _posRestored = true;
    restoreReadingPos();
  });

  function setKidsMode(kids) {
    _kidsMode = kids;
    try { localStorage.setItem('komaki_kids', kids ? '1' : '0'); } catch (e) {}
    loadAndApply(_currentLang);
  }

  function init() {
    var savedLang;
    try { savedLang = localStorage.getItem('komaki_lang'); } catch (e) {}
    // URL の ?lang= が最優先。共有されたリンクを開いた人には、その言語で見せる。
    var lang = langFromUrl() || (LANGS.includes(savedLang) ? savedLang : DEFAULT);

    var savedKids;
    try { savedKids = localStorage.getItem('komaki_kids'); } catch (e) {}
    _kidsMode = savedKids === '1';
    var urlKids = kidsFromUrl();
    if (urlKids !== null && lang === DEFAULT) {
      _kidsMode = urlKids;
      try { localStorage.setItem('komaki_kids', urlKids ? '1' : '0'); } catch (e) {}
    }

    var savedOrig;
    try { savedOrig = localStorage.getItem('komaki_orig'); } catch (e) {}
    _origMode = savedOrig === '1';

    // 言語を変えたら、その言語の URL で読み直す（2026-09-14）。
    // 辞書で差し替わるのは data-i18n の付いた要素だけで、js/main.js が読み込み時の言語で
    // 組み立てる部分（自動取得コーナーの見出しの訳・日付・ラベル、カレンダー、帯など）は
    // 追従しない。以前はそのまま前の言語で残っていた。?lang= は localStorage より優先されるので、
    // 読み直した先で確実にその言語になる。履歴は増やさない（syncUrl と同じ考え方）。
    // 言語の一覧（index.html の .lang-band・site.html#languages）のリンクも、選んだ言語を覚える（2026-12-12）。
    // ?lang= の URL で開くだけだと、次のページで前の言語に戻ってしまうため。いま表示中の言語には印を付ける。
    document.querySelectorAll('a[data-lang-go]').forEach(function (a) {
      var v = a.getAttribute('data-lang-go');
      if (LANGS.indexOf(v) === -1) return;
      if (v === lang) a.setAttribute('aria-current', 'true');
      a.addEventListener('click', function () { try { localStorage.setItem('komaki_lang', v); } catch (e) {} });
    });
    document.querySelectorAll('.lang-select').forEach(function (sel) {
      // 「やさしい日本語」＝こどもむけ表示（2026-12-27、日次アイデア 12/20）。日本語を学んでいる人は「こどもむけ」が
      // 自分に役立つと気づきにくいので、言語の一覧からも選べるようにする。選択肢は JS が無いと使えないため、ここで足す
      var easy = document.createElement('option');
      easy.value = EASY;
      easy.lang = 'ja';
      easy.textContent = '🇯🇵 やさしい日本語';
      sel.insertBefore(easy, sel.options[1] || null);
      sel.addEventListener('change', function () {
        var kids = sel.value === EASY;
        var v = LANGS.indexOf(sel.value) !== -1 ? sel.value : DEFAULT;
        if (v === DEFAULT && _currentLang === DEFAULT) { setKidsMode(kids); return; }   // 日本語どうしは読み直さない
        if (v === DEFAULT) { try { localStorage.setItem('komaki_kids', kids ? '1' : '0'); } catch (e) {} }
        try { localStorage.setItem('komaki_lang', v); } catch (e) {}
        saveReadingPos();
        try {
          var u = new URL(window.location.href);
          if (v === DEFAULT) u.searchParams.delete(LANG_PARAM);
          else u.searchParams.set(LANG_PARAM, v);
          window.location.replace(u.href);
          return;
        } catch (e) {}
        loadAndApply(v);
      });
    });

    document.querySelectorAll('.kids-toggle').forEach(function (btn) {
      btn.addEventListener('click', function () { setKidsMode(!_kidsMode); });
    });

    document.querySelectorAll('.orig-toggle').forEach(function (btn) {
      btn.addEventListener('click', function () { setOrigMode(!_origMode); });
    });

    loadAndApply(lang);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
