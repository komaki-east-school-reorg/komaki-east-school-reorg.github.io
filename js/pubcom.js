/* ===== PUBCOM GEN（パブコメジェネレータ。pubcom.html。2026-12-05 ユーザー指示） =====
   市のパブリックコメント（意見募集）の案件を選び、質問に答える（自由記載あり）と、
   行政が受け取って検討しやすい形（該当箇所 → 意見の要旨 → 理由 → 具体的な提案）の日本語の意見文を組み立てる。
   ・案件は data/pubcom.json（build_pubcom.py の生成物）の gen＝絞り込みをしないすべての案件のうち、今日が募集期間内のものだけ
     （終わった案件は選べない。2026-12-06 ユーザー指示「募集中の案件はすべてジェネレータの対象に」。council.html の一覧は items のまま絞る）。?id=<ページID> で直接選べる。
   ・質問・選択肢・案件ごとの論点は data/pubcom_gen/<言語>.json（手で書く）。l は画面の文、o は意見文に入る
     日本語（ja.json だけが持つ）。表示言語 → en → ja の順に補う（i18n.js と同じ連鎖）。
   ・組み立てはこの端末の中だけ（AI なし）。住所・氏名は文に差し込むだけで、保存も送信もしない。
   ・オプションの AI（ユーザー決定 2026-12-05）：①依頼文をコピーして読者が自分の AI に貼る
     ②読者自身の Claude API キーで、この画面から api.anthropic.com を直接呼ぶ（キーは既定 sessionStorage、
     「記憶する」を選んだときだけ localStorage）。どちらも住所・氏名を含む頭の部分は送らず、意見の本文だけを渡す。
     送り先は auto_gates.py の PERMITTED_HOSTS で、このファイルだけに許してある。
   ・当サイトの見解は入れない（それは review / analysis だけ）。選択肢は賛否どちらにも偏らないように並べる。 */
(function () {
  var root = document.getElementById('pcg');
  if (!root) return;
  var API_URL = 'https://api.anthropic.com/v1/messages';
  var API_MODEL = 'claude-opus-5-5';
  var KEY_STORE = 'komaki_pcg_key';
  var TAIL = /\s*(に係る意見募集について|に関するパブリックコメント|に係るパブリックコメント|に対する意見募集)$/;   // main.js の PUBCOM_TAIL と同じ

  var lang = window.KomakiLang ? window.KomakiLang() : 'ja';
  var JA = null, U = {}, C = {}, TOP = {}, cases = [];
  var SUMMARY = {};   // 要約ページのある案件（data/pubcom_summary_index.json）
  var st = null, aiText = null, aiBusy = false;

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
  function u(k) { return U[k] != null ? U[k] : ''; }
  function today() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function fmtDate(iso) {
    var d = new Date(iso + 'T00:00:00');
    if (isNaN(d)) return iso || '';
    var loc = lang === 'ja' ? 'ja-JP' : lang === 'es' ? 'es-419' : lang === 'th' ? 'th-TH-u-ca-gregory' : lang;
    return d.toLocaleDateString(loc, {year: 'numeric', month: lang === 'ja' ? 'long' : 'short', day: 'numeric'});
  }
  function jaDate(iso) {
    var p = iso.split('-');
    return +p[0] + '年' + (+p[1]) + '月' + (+p[2]) + '日';
  }
  function shortTitle(t) { return String(t || '').replace(TAIL, ''); }

  /* ---------- 辞書を重ねる ---------- */
  function byKey(list) { var m = {}; (list || []).forEach(function (x) { m[x.k] = x; }); return m; }
  function merge(ja, en, lo) {
    var dicts = [lo, en].filter(Boolean);
    U = Object.assign({}, ja.ui, en ? en.ui : {}, lo ? lo.ui : {});
    C = {};
    Object.keys(ja.common).forEach(function (g) {
      var others = dicts.map(function (d) { return byKey(d.common && d.common[g]); });
      C[g] = ja.common[g].map(function (x) {
        var lab = x.l;
        for (var i = 0; i < others.length; i++) { if (others[i][x.k]) { lab = others[i][x.k].l; break; } }
        return {k: x.k, l: lab, o: x.o || x.l};
      });
    });
    TOP = {};
    Object.keys(ja.cases || {}).forEach(function (id) {
      var others = dicts.map(function (d) { return byKey(d.cases && d.cases[id] && d.cases[id].topics); });
      TOP[id] = ja.cases[id].topics.map(function (x) {
        var lab = x.l;
        for (var i = 0; i < others.length; i++) { if (others[i][x.k]) { lab = others[i][x.k].l; break; } }
        return {k: x.k, l: lab, p: x.p || '', o: x.l + (x.p ? '（' + x.p + '）' : '')};
      });
    });
  }

  /* ---------- 状態 ---------- */
  function fresh(caseId) {
    return {c: caseId, resid: '', attrs: {}, attrOther: '', order: [], t: {}, addr: '', name: ''};
  }
  function topic(k) {
    if (!st.t[k]) st.t[k] = {stance: '', summary: '', reasons: {}, reasonFree: '', reqs: {}, reqFree: '', where: ''};
    return st.t[k];
  }
  function caseById(id) { for (var i = 0; i < cases.length; i++) if (cases[i].id === id) return cases[i]; return null; }
  function topicDefs() {
    var list = (TOP[st.c] || []).slice();
    list.push({k: '_all', l: u('topic_all'), o: JA.out.all});
    list.push({k: '_other', l: u('topic_other'), o: ''});
    return list;
  }
  function topicDef(k) { var l = topicDefs(); for (var i = 0; i < l.length; i++) if (l[i].k === k) return l[i]; return null; }
  function pick(g, k) { var l = C[g]; for (var i = 0; i < l.length; i++) if (l[i].k === k) return l[i]; return null; }

  /* ---------- 意見文を組み立てる（日本語） ---------- */
  function lines(text) {
    return String(text || '').split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
  }
  function head(withPersonal) {
    var O = JA.out, B = O.blank, it = caseById(st.c);
    var out = [O.title.replace('{case}', shortTitle(it ? it.title : '')), ''];
    out.push(O.date + '：' + jaDate(today()));
    out.push(O.addr + '：' + (withPersonal && st.addr.trim() ? st.addr.trim() : B));
    out.push(O.name + '：' + (withPersonal && st.name.trim() ? st.name.trim() : B));
    var r = st.resid ? pick('resid', st.resid) : null;
    out.push(O.resid + '：' + (r ? r.o : B));
    var at = C.attr.filter(function (x) { return st.attrs[x.k]; }).map(function (x) { return x.o; });
    if (st.attrOther.trim()) at.push(st.attrOther.trim());
    if (at.length) out.push(O.attr + '：' + at.join('、'));
    return out.join('\n');
  }
  function body() {
    var O = JA.out, B = O.blank, out = [O.count + '：' + st.order.length + O.unit];
    st.order.forEach(function (k, i) {
      var d = topicDef(k), t = topic(k);
      out.push('', O.item.replace('{n}', i + 1));
      var where = k === '_other' ? (t.where.trim() || B) : d.o;
      out.push(O.where + '：' + where);
      var gist = [];
      var s = t.stance ? pick('stance', t.stance) : null;
      if (s) gist.push(s.o);
      if (t.summary.trim()) gist.push(t.summary.trim());
      out.push(O.gist + '：' + (gist.length ? gist.join('') : B));
      var rs = C.reason.filter(function (x) { return t.reasons[x.k]; }).map(function (x) { return '・' + x.o; });
      lines(t.reasonFree).forEach(function (l) { rs.push('・' + l); });
      out.push(O.reason + '：');
      out.push(rs.length ? rs.join('\n') : B);
      var rq = C.req.filter(function (x) { return t.reqs[x.k]; }).map(function (x) { return '・' + x.o; });
      lines(t.reqFree).forEach(function (l) { rq.push('・' + l); });
      if (rq.length) { out.push(O.req + '：'); out.push(rq.join('\n')); }
    });
    return out.join('\n');
  }
  function fullText() { return head(true) + '\n\n' + (aiText != null ? aiText : body()); }
  function aiSource() { return head(false) + '\n\n' + body(); }

  /* ---------- 画面 ---------- */
  function stepBox(n, title) {
    var box = el('div', 'pcg-step');
    var h = el('h3', 'pcg-step-h');
    h.appendChild(el('span', 'pcg-step-n', String(n)));
    h.appendChild(document.createTextNode(title));
    box.appendChild(h);
    return box;
  }
  var uid = 0;
  function choice(type, name, label, checked, onChange, disabled) {
    var id = 'pcg-' + (++uid);
    var w = el('label', 'pcg-choice');
    w.setAttribute('for', id);
    var i = el('input');
    i.type = type; i.name = name; i.id = id; i.checked = !!checked;
    if (disabled) { i.disabled = true; w.classList.add('is-disabled'); }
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
  function group(legend, nodes) {
    var f = el('fieldset', 'pcg-group');
    f.appendChild(el('legend', 'pcg-legend', legend));
    var wrap = el('div', 'pcg-choices');
    nodes.forEach(function (n) { wrap.appendChild(n); });
    f.appendChild(wrap);
    return f;
  }

  // 案件のページ（市。計画案の資料・意見提出用紙・フォームがある）へのリンク。url は pubcom.json の自動生成の値だけ
  function caseLink(it, cls) {
    if (!it || !it.url) return null;
    var a = el('a', cls || 'pcg-case-link', u('case_open') + ' →');
    a.href = window.KomakiSafeUrl ? window.KomakiSafeUrl(it.url) : it.url;
    a.target = '_blank'; a.rel = 'noopener';
    return a;
  }

  function renderCase() {
    var box = stepBox(1, u('step_case'));
    var now = today();
    var open = cases.filter(function (c) { return c.start <= now && c.end >= now; });
    if (!open.length) {
      box.appendChild(el('p', 'pcg-empty', u('case_none')));
      return box;
    }
    var list = el('div', 'pcg-cases');
    open.forEach(function (c) {   // 選べるのは募集中の案件だけ（終わった案件・これからの案件は council.html#pubcom の一覧で）
      var card = el('div', 'pcg-case' + (st.c === c.id ? ' is-on' : ''));
      var w = choice('radio', 'pcg-case', '', st.c === c.id, function () {
        st = fresh(c.id); aiText = null; render();
        if (window.KomakiCount) window.KomakiCount('pubcom-gen/case');
      });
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
      // 当サイトの要約ページ（pubcom/<ID>.html、2026-12-06）がある案件だけ。期間・担当の行とは別の行に置く
      var act = null;
      if (SUMMARY[c.id] && /^\d+$/.test(c.id)) {
        var act = el('div', 'pcg-case-actions');
        var sm = el('a', 'pcg-case-summary', u('case_summary') + ' →');
        sm.href = 'pubcom/' + c.id + '.html';
        act.appendChild(sm);
      }
      card.appendChild(meta);
      if (act) card.appendChild(act);
      list.appendChild(card);
    });
    box.appendChild(list);
    if (window.KomakiHeadline) window.KomakiHeadline.apply(list);
    return box;
  }

  function renderWho() {
    var box = stepBox(2, u('step_who'));
    box.appendChild(group(u('resid_q'), C.resid.map(function (x) {
      return choice('radio', 'pcg-resid', x.l, st.resid === x.k, function () { st.resid = x.k; update(); });
    })));
    box.appendChild(group(u('attr_q'), C.attr.map(function (x) {
      return choice('checkbox', 'pcg-attr', x.l, st.attrs[x.k], function (on) { st.attrs[x.k] = on; update(); });
    })));
    box.appendChild(field(u('attr_other'), st.attrOther, function (v) { st.attrOther = v; update(); }));
    return box;
  }

  function renderTopics() {
    var box = stepBox(3, u('step_topics'));
    // 章や項目の名前だけでは中身がわからないので、先に資料（案件のページ）を読めるようにする（2026-12-06 ユーザー指示）
    var read = el('div', 'pcg-read');
    read.appendChild(el('p', null, u('topics_read')));
    var rl = caseLink(caseById(st.c));
    if (rl) read.appendChild(rl);
    box.appendChild(read);
    if (!(TOP[st.c] || []).length) box.appendChild(el('p', 'pcg-note', u('topics_none')));
    box.appendChild(group(u('topics_q'), topicDefs().map(function (d) {
      var label = d.l + (d.p ? '（' + d.p + '）' : '');
      return choice('checkbox', 'pcg-topic', label, st.order.indexOf(d.k) >= 0, function (on) {
        var i = st.order.indexOf(d.k);
        if (on && i < 0) {
          // 並びは一覧の順（読み手＝市の担当者が資料の順に読めるように）
          var defs = topicDefs().map(function (x) { return x.k; });
          st.order.push(d.k);
          st.order.sort(function (a, b) { return defs.indexOf(a) - defs.indexOf(b); });
        }
        if (!on && i >= 0) st.order.splice(i, 1);
        aiText = null;
        renderEach();
        update();
      });
    })));
    return box;
  }

  var eachBox = null;
  function renderEach() {
    if (!eachBox) return;
    eachBox.innerHTML = '';
    var h = stepBox(4, u('step_each'));
    while (h.firstChild) eachBox.appendChild(h.firstChild);
    if (!st.order.length) { eachBox.appendChild(el('p', 'pcg-note', u('pick_topic'))); return; }
    st.order.forEach(function (k, idx) {
      var d = topicDef(k), t = topic(k);
      var card = el('div', 'pcg-topic');
      card.appendChild(el('h4', 'pcg-topic-h', (idx + 1) + '. ' + d.l + (d.p ? '（' + d.p + '）' : '')));
      if (k === '_other') card.appendChild(field(u('topic_other'), t.where, function (v) { t.where = v; update(); }, {ph: u('topic_other_ph')}));
      card.appendChild(group(u('stance_q'), C.stance.map(function (x) {
        return choice('radio', 'pcg-st-' + k, x.l, t.stance === x.k, function () { t.stance = x.k; update(); });
      })));
      card.appendChild(field(u('summary_q'), t.summary, function (v) { t.summary = v; update(); }));
      card.appendChild(group(u('reason_q'), C.reason.map(function (x) {
        return choice('checkbox', 'pcg-rs-' + k, x.l, t.reasons[x.k], function (on) { t.reasons[x.k] = on; update(); });
      })));
      card.appendChild(field(u('reason_free'), t.reasonFree, function (v) { t.reasonFree = v; update(); }, {multi: true}));
      var warn = el('p', 'pcg-warn', u('warn_reason'));
      warn.setAttribute('data-warn', k);
      warn.hidden = true;
      card.appendChild(warn);
      card.appendChild(group(u('req_q'), C.req.map(function (x) {
        return choice('checkbox', 'pcg-rq-' + k, x.l, t.reqs[x.k], function (on) { t.reqs[x.k] = on; update(); });
      })));
      card.appendChild(field(u('req_free'), t.reqFree, function (v) { t.reqFree = v; update(); }, {multi: true}));
      eachBox.appendChild(card);
    });
  }

  var outArea = null, countEl = null, needEl = null, undoBtn = null, aiMsg = null;
  function renderOut() {
    var box = stepBox(5, u('step_out'));
    var row = el('div', 'pcg-person');
    row.appendChild(field(u('addr'), st.addr, function (v) { st.addr = v; update(); }, {auto: 'street-address'}));
    row.appendChild(field(u('name'), st.name, function (v) { st.name = v; update(); }, {auto: 'name'}));
    box.appendChild(row);
    box.appendChild(el('p', 'pcg-note', u('private')));
    if (lang !== 'ja') box.appendChild(el('p', 'pcg-note', u('lang_note')));
    outArea = el('textarea', 'pcg-out');
    outArea.readOnly = true;
    outArea.rows = 16;
    outArea.setAttribute('lang', 'ja');
    outArea.setAttribute('aria-label', u('step_out'));
    box.appendChild(outArea);
    var bar = el('div', 'pcg-bar');
    var copy = el('button', 'btn pcg-copy', u('copy'));
    copy.type = 'button';
    copy.addEventListener('click', function () {
      copyText(outArea.value, copy, u('copy'));
      if (window.KomakiCount) window.KomakiCount('pubcom-gen/copy');
    });
    bar.appendChild(copy);
    countEl = el('span', 'pcg-count');
    bar.appendChild(countEl);
    box.appendChild(bar);
    needEl = el('p', 'pcg-warn', u('need_name'));
    box.appendChild(needEl);

    var it = caseById(st.c);
    var sub = el('div', 'pcg-submit');
    sub.appendChild(el('h4', 'pcg-submit-h', u('submit_h')));
    if (it && it.submit && it.submit.how) {
      var how = el('p', 'pcg-how', it.submit.how);
      how.setAttribute('lang', 'ja'); how.setAttribute('translate', 'no');
      sub.appendChild(how);
    }
    sub.appendChild(el('p', 'pcg-note', u('submit_more')));
    var sl = caseLink(it);
    if (sl) sub.appendChild(sl);
    box.appendChild(sub);
    box.appendChild(renderAi());
    var reset = el('button', 'pcg-reset', u('reset'));
    reset.type = 'button';
    reset.addEventListener('click', function () { st = fresh(st.c); aiText = null; render(); });
    box.appendChild(reset);
    return box;
  }

  function renderAi() {
    var d = el('details', 'pcg-ai');
    d.appendChild(el('summary', null, u('ai_h')));
    var b1 = el('button', 'btn btn-outline pcg-ai-copy', u('ai_copy'));
    b1.type = 'button';
    b1.addEventListener('click', function () {
      copyText(JA.out.ai_prompt + aiSource(), b1, u('ai_copy'));
      if (window.KomakiCount) window.KomakiCount('pubcom-gen/ai-copy');
    });
    d.appendChild(b1);
    d.appendChild(el('p', 'pcg-note', u('ai_copy_note')));

    var adv = el('details', 'pcg-ai-adv');
    adv.appendChild(el('summary', null, u('ai_key_h')));
    var saved = '';
    try { saved = sessionStorage.getItem(KEY_STORE) || localStorage.getItem(KEY_STORE) || ''; } catch (e) {}
    var kf = field(u('ai_key'), saved, function () {}, {type: 'password', auto: 'off'});
    var keyInput = kf.querySelector('input');
    keyInput.spellcheck = false;
    adv.appendChild(kf);
    var remembered = false;
    try { remembered = !!localStorage.getItem(KEY_STORE); } catch (e) {}
    var rem = choice('checkbox', 'pcg-remember', u('ai_remember'), remembered, function () {});
    adv.appendChild(rem);
    adv.appendChild(el('p', 'pcg-note', u('ai_key_note')));
    var run = el('button', 'btn pcg-ai-run', u('ai_run'));
    run.type = 'button';
    var forget = el('button', 'pcg-reset', u('ai_forget'));
    forget.type = 'button';
    forget.addEventListener('click', function () {
      try { sessionStorage.removeItem(KEY_STORE); localStorage.removeItem(KEY_STORE); } catch (e) {}
      keyInput.value = '';
      rem.querySelector('input').checked = false;
    });
    aiMsg = el('p', 'pcg-note pcg-ai-msg');
    aiMsg.setAttribute('aria-live', 'polite');
    undoBtn = el('button', 'pcg-reset', u('ai_undo'));
    undoBtn.type = 'button';
    undoBtn.hidden = aiText == null;
    undoBtn.addEventListener('click', function () { aiText = null; aiMsg.textContent = ''; update(); });
    run.addEventListener('click', function () {
      var key = keyInput.value.trim();
      if (!key || aiBusy || !st.order.length) return;
      try {
        sessionStorage.setItem(KEY_STORE, key);
        if (rem.querySelector('input').checked) localStorage.setItem(KEY_STORE, key); else localStorage.removeItem(KEY_STORE);
      } catch (e) {}
      callApi(key, run);
    });
    var bar = el('div', 'pcg-bar');
    bar.appendChild(run);
    bar.appendChild(undoBtn);
    bar.appendChild(forget);
    adv.appendChild(bar);
    adv.appendChild(aiMsg);
    d.appendChild(adv);
    return d;
  }

  function callApi(key, btn) {
    aiBusy = true;
    btn.disabled = true;
    aiMsg.textContent = u('ai_running');
    if (window.KomakiCount) window.KomakiCount('pubcom-gen/ai-key');
    var source = body();
    var it = caseById(st.c);
    fetch(API_URL, {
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
        output_config: {effort: 'low'},
        fallbacks: 'default',
        system: JA.out.ai_prompt.trim(),
        messages: [{role: 'user', content: '案件：「' + shortTitle(it ? it.title : '') + '」\n\n' + source}]
      })
    }).then(function (r) {
      return r.json().then(function (j) {
        if (!r.ok) throw new Error((j && j.error && j.error.message) || ('HTTP ' + r.status));
        return j;
      });
    }).then(function (j) {
      if (j.stop_reason === 'refusal') throw new Error('refusal');
      var text = (j.content || []).filter(function (c) { return c.type === 'text'; }).map(function (c) { return c.text; }).join('').trim();
      if (!text) throw new Error('empty');
      aiText = text;
      aiMsg.textContent = u('ai_done');
      update();
    }).catch(function (e) {
      aiMsg.textContent = u('ai_err').replace('{e}', String(e && e.message || e).slice(0, 160));
    }).then(function () {
      aiBusy = false;
      btn.disabled = false;
    });
  }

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

  function update() {
    if (!outArea) return;
    outArea.value = fullText();
    countEl.textContent = u('count').replace('{n}', outArea.value.replace(/\s/g, '').length);
    needEl.hidden = !!(st.addr.trim() && st.name.trim());
    if (undoBtn) undoBtn.hidden = aiText == null;
    st.order.forEach(function (k) {
      var t = topic(k), w = root.querySelector('[data-warn="' + k + '"]');
      if (!w) return;
      var has = Object.keys(t.reasons).some(function (x) { return t.reasons[x]; }) || t.reasonFree.trim();
      w.hidden = !!has || t.stance === 'ask' || !t.stance;
    });
  }

  function render() {
    root.innerHTML = '';
    outArea = null;
    root.appendChild(renderCase());
    if (!st || !st.c) return;
    root.appendChild(renderWho());
    root.appendChild(renderTopics());
    eachBox = el('div', 'pcg-step pcg-each');
    root.appendChild(eachBox);
    renderEach();
    root.appendChild(renderOut());
    update();
  }

  function start() {
    var files = [getJSON('./data/pubcom.json'), getJSON('./data/pubcom_gen/ja.json'),
                 lang === 'ja' ? null : soft('./data/pubcom_gen/en.json'),
                 (lang === 'ja' || lang === 'en') ? null : soft('./data/pubcom_gen/' + lang + '.json'),
                 soft('./data/pubcom_summary_index.json')];
    Promise.all(files).then(function (r) {
      var data = r[0];
      ((r[4] && r[4].ids) || []).forEach(function (x) { SUMMARY[x] = true; });
      JA = r[1];
      merge(JA, r[2], r[3]);
      cases = (data.gen || data.items || []).slice();   // gen＝絞り込みをしないすべての案件（2026-12-06）
      var now = today();
      var want = null;
      try { want = new URLSearchParams(location.search).get('id'); } catch (e) {}
      var open = cases.filter(function (c) { return c.start <= now && c.end >= now; });
      var first = open.filter(function (c) { return c.id === want; })[0] || (open.length === 1 ? open[0] : null);
      st = fresh(first ? first.id : '');
      root.hidden = false;
      render();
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
    Promise.all([lang === 'ja' ? null : soft('./data/pubcom_gen/en.json'),
                 (lang === 'ja' || lang === 'en') ? null : soft('./data/pubcom_gen/' + lang + '.json')])
      .then(function (r) { merge(JA, r[0], r[1]); render(); });
  });
  start();
})();
