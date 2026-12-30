/* お店のページ（shops.html。2026-12-30 ユーザー指示）
   一覧（li.sh）と略図の印（.sh-pin）は build_shops.py が HTML に書いてあり、JavaScript が無くても読める。ここでは
   ・名前や住所の言葉・町・種類・商品券でしぼる（一覧と印の両方）
   ・印を押すと、その場所にある所の名前を出す。一覧の「地図で見る」で印を示す
   ・#shop-<id> の直リンク（閉じた分類を開いて、その店を目立たせる）
   入力した言葉は端末の外に出ない。 */
(function () {
  var tool = document.getElementById('sh-tool'), pic = document.getElementById('sh-pic');
  if (!tool || !pic) return;
  var inner = pic.querySelector('.sh-in'), q = document.getElementById('sh-q'), t = document.getElementById('sh-t');
  var pop = document.getElementById('sh-pop'), reset = document.getElementById('sh-reset'), none = document.getElementById('sh-none');
  var num = document.querySelector('.sh-num'), groups = [].slice.call(document.querySelectorAll('.sh-g'));
  var items = [].map.call(document.querySelectorAll('li.sh'), function (li) { return {li: li, id: li.id, g: li.closest('.sh-g').getAttribute('data-g')}; });
  var pins = [].map.call(document.querySelectorAll('.sh-pin'), function (a) { return {a: a, n: a.querySelector('i'), ids: a.getAttribute('data-s').split(' ').map(function (x) { return 'shop-' + x; })}; });
  var byId = {}, on = {g: '', pay: false}, ZOOM = [1, 1.7, 2.7, 4], z = 0, was = false;
  items.forEach(function (x) { byId[x.id] = x; });

  // 全角・半角、カタカナ・ひらがな、大文字・小文字のちがいを気にしない
  function fold(s) {
    s = s.toLowerCase();
    if (s.normalize) s = s.normalize('NFKC');
    return s.replace(/[\u30a1-\u30f6]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 96); }).replace(/[\s・－-]+/g, '');
  }
  function index() {
    items.forEach(function (x) {
      x.s = fold([].map.call(x.li.querySelectorAll('.sh-n, .sh-a, a[href^="tel:"]'), function (n) { return n.textContent; }).join(' '));
    });
    q.placeholder = document.getElementById('sh-ph').textContent;
  }

  function apply() {
    var words = q.value.trim().split(/\s+/).map(fold).filter(Boolean), active = !!(words.length || t.value || on.g || on.pay), left = 0;
    items.forEach(function (x) {
      x.show = (!t.value || x.li.getAttribute('data-t') === t.value) && (!on.g || x.g === on.g) && (!on.pay || x.li.hasAttribute('data-p')) &&
        words.every(function (w) { return x.s.indexOf(w) !== -1; });
      x.li.hidden = !x.show;
      if (x.show) left++;
    });
    groups.forEach(function (d, i) {
      var n = d.querySelectorAll('li.sh:not([hidden])').length;
      d.hidden = !n;
      d.querySelector('.sh-c').textContent = n;
      if (active) d.open = true; else if (was) d.open = i === 0;
    });
    pins.forEach(function (p) {
      var n = p.ids.filter(function (id) { return byId[id].show; }).length;
      p.a.hidden = !n;
      if (p.ids.length > 1) p.n.textContent = n;
    });
    was = active;
    num.textContent = left;
    none.hidden = !!left;
    reset.hidden = !active;
    [].forEach.call(tool.querySelectorAll('.sh-chip'), function (b) {
      b.setAttribute('aria-pressed', String(b.hasAttribute('data-pay') ? on.pay : b.getAttribute('data-g') === on.g));
    });
    hidePop();
  }

  function hidePop() {
    pop.hidden = true;
    pins.forEach(function (p) { p.a.classList.remove('is-on'); });
  }
  function center(a) {
    pic.scrollTo({left: a.offsetLeft - pic.clientWidth / 2, top: a.offsetTop - pic.clientHeight / 2, behavior: 'auto'});
  }
  function showPin(p) {
    hidePop();
    p.a.classList.add('is-on');
    var ul = pop.querySelector('ul');
    ul.textContent = '';
    p.ids.forEach(function (id) {
      var x = byId[id];
      if (!x.show) return;
      var li = document.createElement('li'), a = document.createElement('a'), s = document.createElement('small');
      a.href = '#' + id;
      a.textContent = x.li.querySelector('.sh-n b').textContent;
      a.lang = 'ja';
      s.textContent = x.li.querySelector('.sh-a i').textContent;
      li.appendChild(a); li.appendChild(s);
      ul.appendChild(li);
    });
    pop.hidden = false;
  }
  function openItem(id, scroll) {
    var x = byId[id];
    if (!x) return;
    if (!x.show) clear();
    x.li.closest('.sh-g').open = true;
    items.forEach(function (y) { y.li.classList.toggle('is-on', y === x); });
    pins.forEach(function (p) { p.a.classList.toggle('is-on', p.ids.indexOf(id) !== -1); });
    if (scroll) x.li.scrollIntoView({block: 'center'});
  }
  function clear() { q.value = ''; t.value = ''; on.g = ''; on.pay = false; apply(); }

  function zoom(d) {
    var cx = (pic.scrollLeft + pic.clientWidth / 2) / inner.offsetWidth, cy = (pic.scrollTop + pic.clientHeight / 2) / inner.offsetHeight;
    var sel = pic.querySelector('.sh-pin.is-on');
    // はじめて大きくするときは、店の多い桃花台のあたりを中心にする
    if (z === 0 && !sel) { cx = .49; cy = .6; }
    if (z === 0) pic.style.height = pic.clientHeight + 'px';
    z = Math.max(0, Math.min(ZOOM.length - 1, z + d));
    inner.style.width = ZOOM[z] * 100 + '%';
    if (z === 0) pic.style.height = '';
    pic.classList.toggle('is-zoom', z > 0);
    if (sel) center(sel); else pic.scrollTo(cx * inner.offsetWidth - pic.clientWidth / 2, cy * inner.offsetHeight - pic.clientHeight / 2);
    [].forEach.call(document.querySelectorAll('.sh-zoom'), function (b) { b.disabled = b.getAttribute('data-z') === '1' ? z === ZOOM.length - 1 : z === 0; });
  }

  tool.hidden = false;
  document.querySelector('.sh-mapbar').hidden = false;
  document.getElementById('sh-tip').hidden = false;
  [].forEach.call(document.querySelectorAll('.sh-go'), function (b) { b.hidden = false; });

  q.addEventListener('input', apply);
  t.addEventListener('change', apply);
  reset.addEventListener('click', function () { clear(); q.focus(); });
  tool.addEventListener('click', function (e) {
    var b = e.target.closest('.sh-chip');
    if (!b) return;
    if (b.hasAttribute('data-pay')) on.pay = !on.pay; else on.g = b.getAttribute('data-g') === on.g ? '' : b.getAttribute('data-g');
    apply();
  });
  document.querySelector('.sh-mapbar').addEventListener('click', function (e) { var b = e.target.closest('.sh-zoom'); if (b) zoom(+b.getAttribute('data-z')); });
  pic.addEventListener('click', function (e) {
    var a = e.target.closest('.sh-pin');
    if (!a) return;
    e.preventDefault();
    showPin(pins.filter(function (p) { return p.a === a; })[0]);
  });
  document.querySelector('.sh-res').addEventListener('click', function (e) {
    var b = e.target.closest('.sh-go');
    if (!b) return;
    var id = b.closest('li').id, p = pins.filter(function (x) { return x.ids.indexOf(id) !== -1; })[0];
    openItem(id);
    showPin(p);
    if (z > 0) center(p.a);
    var r = pic.getBoundingClientRect();
    if (r.top < 0 || r.bottom > window.innerHeight) pic.scrollIntoView({block: 'center'});
  });
  function fromHash() { if (location.hash.indexOf('#shop-') === 0) openItem(location.hash.slice(1), true); }
  window.addEventListener('hashchange', fromHash);
  pop.addEventListener('click', function (e) { var a = e.target.closest('a'); if (a && a.getAttribute('href') === location.hash) openItem(location.hash.slice(1), true); });
  var kp = document.getElementById('sh-kp-go');
  if (kp) kp.addEventListener('click', function () { clear(); on.pay = true; apply(); });
  document.addEventListener('komaki:i18n-applied', function () { index(); apply(); });
  index(); apply(); fromHash();
})();
