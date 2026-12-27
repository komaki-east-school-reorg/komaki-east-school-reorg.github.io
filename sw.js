/* =====================================================================
   ウェブアプリ化（ホーム画面に追加）の service worker（2026-10-17 追加）

   方針（ユーザー決定：オフラインでは「前に見たページだけ読める」）
   - いつもネットの最新を先に取る（network-first）。取れたらキャッシュを上書きする。
     キャッシュを返すのは、つながらないときだけ。古い内容を最新のように見せないため
     （ページ別辞書の「古いものは404より悪い」と同じ考え方）。
     stale-while-revalidate にしないこと — 古い JS と新しい辞書が噛み合わなくなる。
   - 扱うのは、このサイトと同じオリジンの GET だけ。はてなスターや共有先などの
     外部ドメインには一切触れない（外部への通信を増やさない・ほかのサイトを保存しない）。
   - オフラインのとき、ページが前に開いたものであることは、ページ側（js/main.js の
     INSTALL APP）が「オフライン表示中」のバーで断る。
   - 中身の鮮度は network-first が守るので、ふだんは CACHE の版を上げなくてよい。
     このファイルの仕組みを変えたときだけ上げる（activate で古い版を消す）。
   - ページ（navigate）は ?lang= や ?fbclid= などを外した URL で1枚だけ保存する（v2、2026-10-26）。
     URL ごとに保存していたので、共有リンクの付け足し（?fbclid= など）のたびにキャッシュが増え続けた。
     言語は localStorage でも決まり、i18n.js が辞書を当てるので、ページの HTML は1枚で足りる。
     「/」は「/index.html」と同じものとして保存する。
   - 通知（2026-12-27）は、パブコメジェネレータで「アプリの通知も受け取る」を選んだ人だけ。
     いちばん下の periodicsync を見ること。キャッシュの仕組みとは別なので、CACHE の版は上げていない。
   ===================================================================== */
var CACHE = 'komaki-v2';

// 最初に入れておく最小限（トップを一度も開かずにアプリを入れた人のため）
var PRECACHE = [
  '/index.html',
  '/css/style.css',
  '/js/i18n.js',
  '/js/main.js',
  '/favicon.svg',
  '/data/i18n/pages/index.ja.json'
];

// キャッシュに無いページをオフラインで開いたときの案内（新しいページは増やさない）
var OFFLINE_HTML =
  '<!DOCTYPE html><html lang="ja"><head><meta charset="UTF-8">' +
  '<meta name="viewport" content="width=device-width, initial-scale=1.0">' +
  '<meta name="robots" content="noindex"><title>オフライン – 学校再編ナビ</title>' +
  '<style>body{margin:0;font-family:sans-serif;background:#2e5c3a;color:#fff;display:flex;' +
  'min-height:100vh;align-items:center;justify-content:center;text-align:center;padding:1.5rem;box-sizing:border-box}' +
  'a{color:#d4aa30;font-weight:700}p{line-height:1.7;max-width:28rem}</style></head><body><div>' +
  '<p>インターネットにつながっていないため、このページを開けません。<br>' +
  '前に開いたことのあるページは、オフラインでも読めます。</p>' +
  '<p lang="en">You are offline. Pages you have opened before can still be read.</p>' +
  '<p><a href="/">トップページ / Top page</a></p></div></body></html>';

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE)
      .then(function (c) { return c.addAll(PRECACHE); })
      .catch(function () {})   // 先に入れられなくても、アプリ化そのものは止めない
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) {
        return k.indexOf('komaki-') === 0 && k !== CACHE;
      }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  // 同じオリジンだけ。外部ドメインはブラウザに任せる（保存もしない）。
  if (url.origin !== self.location.origin) return;
  // sw.js 自身はブラウザの更新確認に任せる
  if (url.pathname === '/sw.js') return;

  var isPage = req.mode === 'navigate';
  // ページの保存キー：検索語を外し、「/」は「/index.html」にそろえる
  var key = req;
  if (isPage) {
    var path = url.pathname.replace(/\/$/, '/index.html');
    key = new Request(url.origin + path);
  }
  e.respondWith(
    fetch(req).then(function (res) {
      // 正常な応答だけ保存する（404 や途中で切れた応答、リダイレクト後の応答は保存しない）
      if (res && res.ok && res.type === 'basic' && !res.redirected) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { return c.put(key, copy); }).catch(function () {});
      }
      return res;
    }).catch(function () {
      return caches.match(key).then(function (hit) {
        if (hit) return hit;
        if (isPage) {
          return new Response(OFFLINE_HTML, {
            status: 503,
            headers: { 'Content-Type': 'text/html; charset=utf-8' }
          });
        }
        return Response.error();
      });
    })
  );
});

/* ---- パブリックコメントの控えの通知（2026-12-27。js/main.js の MY COMMENT が準備する） ----
   ブラウザがときどき起こす（時刻は決められない）。知らせるのは、募集が終わった翌日以降と、市が結果を公表した
   あとの、1案件につき2回まで。IndexedDB の komaki-mine にあるのは案件の番号・題名・締め切り・知らせた印と
   決まり文句だけで、意見の文は無い。読みに行くのは、このサイトの data/pubcom.json だけ。 */
function mineDb(mode, fn) {
  return new Promise(function (ok, ng) {
    var r = indexedDB.open('komaki-mine', 1);
    r.onupgradeneeded = function () { r.result.createObjectStore('kv'); };
    r.onerror = function () { ng(r.error); };
    r.onsuccess = function () {
      var x = r.result, tx = x.transaction('kv', mode), g = tx.objectStore('kv').get('mine');
      g.onsuccess = function () { if (fn) fn(tx.objectStore('kv'), g.result); };
      tx.oncomplete = function () { x.close(); ok(g.result); };
      tx.onerror = tx.onabort = function () { x.close(); ng(tx.error); };
    };
  });
}
function mineCheck() {
  if (!self.Notification || Notification.permission !== 'granted') return Promise.resolve();
  var n = new Date();
  var today = n.getFullYear() + '-' + ('0' + (n.getMonth() + 1)).slice(-2) + '-' + ('0' + n.getDate()).slice(-2);
  return mineDb('readonly').then(function (d) {
    if (!d) return;
    var ids = Object.keys(d.cases).filter(function (id) {
      var c = d.cases[id];
      return c.end < today && c.last >= today && !c.told.res;
    });
    if (!ids.length) return;
    return fetch('/data/pubcom.json', {cache: 'no-store'}).then(function (r) { return r.ok ? r.json() : {}; })
      .catch(function () { return {}; }).then(function (p) {
        var out = {};
        (p.gen || []).forEach(function (c) { if (c.result) out[c.id] = true; });
        var res = ids.filter(function (id) { return out[id]; });
        var end = ids.filter(function (id) { return !out[id] && !d.cases[id].told.end; });
        function tell(list, what) {
          if (!list.length) return Promise.resolve();
          var name = d.cases[list[0]].name, one = list.length === 1 && name;
          var body = d.text[what + (one ? '1' : 'n')].split('{t}').join(name).replace('{n}', list.length);
          // 先に印を付ける。続けて起こされても、同じ知らせを二度出さないため
          return mineDb('readwrite', function (st, now) {
            if (!now) return;
            list.forEach(function (id) { if (now.cases[id]) { now.cases[id].told.end = 1; if (what === 'res') now.cases[id].told.res = 1; } });
            st.put(now, 'mine');
          }).then(function () {
            return self.registration.showNotification(d.title, {
              body: body, lang: d.lang, dir: d.dir, tag: 'komaki-mine-' + what, icon: '/img/icon-192.png', data: {mine: true}
            });
          });
        }
        return tell(end, 'end').then(function () { return tell(res, 'res'); });
      });
  });
}
self.addEventListener('periodicsync', function (e) {
  if (e.tag === 'komaki-mine') e.waitUntil(mineCheck());
});
self.addEventListener('notificationclick', function (e) {
  if (!e.notification.data || !e.notification.data.mine) return;
  e.notification.close();
  // 開いている画面は動かさない（書きかけの意見を失わないように）
  e.waitUntil(self.clients.openWindow('/pubcom.html#mine'));
});
