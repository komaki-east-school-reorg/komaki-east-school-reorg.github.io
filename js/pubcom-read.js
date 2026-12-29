/* ===== PUBCOM READ（パブコメジェネレータの「書いた文から箇所を選ぶ」。pubcom.html。2026-12-28 ユーザー指示） =====
   自由に書いた長い文を1文ずつに分け、計画案のどの箇所についての文か、どの選択肢にあたるかを選ぶ。
   ・ここは計算だけ。画面と通信は js/pubcom.js が持つ（書いた文は、このファイルのどこからも外に出さない）。
   ・返すのは「文の番号」と「選択肢の記号」と、意見ごとの短い要旨（gist）だけ。理由や求めることに入る文は、作らない・直さない
     （意見の中身を機械に考えさせないため）。要旨も、書いた文の中から要になる文を抜き出して短く整えるだけ（2026-12-29 ユーザー指示）。
       {ops: [{k, sub, stance, s: [理由の文の番号], w: [求める文の番号], reasons: [], reqs: [], gist: 要旨, weak: [自信の無い文の番号]}],
        rest: [{n: 文の番号, c: [候補の箇所を3つまで]}]}
     AI に頼んだとき（自分の AI・ブラウザの AI・API）の返事も同じ形で、clean() が一覧に無い記号と番号を捨てる。
     要旨だけは AI に文を書かせてよい（ユーザー決定 2026-12-29）が、長すぎるもの・書いた文に無い数字の入ったものは使わない。
   ・手がかりは2つ：①計画案の言葉（data/pubcom_gen/cases/<ID>.json の箇所の説明と、資料の本文の src の範囲）
     ②暮らしの言葉を計画の言葉に結ぶ辞書（data/pubcom_gen/read/<言語>.json。どの案件にも共通）。
     だから、箇所の中身がある案件なら、新しい案件でもそのまま動く。
   ・考え（賛成・反対・質問）は、はっきり書いてあるときだけ選ぶ。区分・立場・案の数字・ほかの市の例・修正案は選ばない
     （書いていないことを意見に足さないため）。
   ・測り方：.github/scripts/test_pubcom_read.py（手元の実ブラウザ）。辞書や点の付け方を直したら、新しく書いた文で測る。 */
(function () {
  // 点の付け方の境目（test_pubcom_read.py の見本で決めた）
  var P = {
    min: 30,         // これより点が低い文は、手がかりが無い文とみなす
    faint: 20,      // これより低い文は、前か次の文の続きとして同じ箇所に入れる
    solo: 35,        // その箇所のいちばん強い文がこれより低い箇所は、選ばずに候補として聞く
    share: 0.2,    // いちばん点の高い箇所に比べて、これより小さい箇所は選ばない
    strong: 90,     // ただし、これより強い手がかりのある文があれば、1文だけの箇所でも選ぶ
    lead: 1.15,        // 1位が2位のこの倍率に届かない文は、強い手がかりがあるときだけ選ぶ
    sure: 60,        // その「強い手がかり」の点
    second: 0.82,   // 2位も選ぶのは、1位のこの割合以上のとき
    prev: 0.4, next: 0.2, all: 0.6,   // 前の文・次の文・文章全体を考えに入れる割合
    cap: 60,       // 手がかり1つの点の上限の目安
    word: 1.7,      // 暮らしの言葉の重み（計画案にそのまま出る言葉を1として）
    kin: 0.36,         // いちばん近い話題の近さがこれより低く、暮らしの言葉も無い文は、計画と関係の無い文とみなして聞く
    near: 40,       // 文の近さ（箇所の説明・計画案の本文と）の重み
    say: 0.5, focus: 0.05,   // 話題の近さのうち、話し方の文が占める割合と、いちばん近い話題への絞り方
    topic: 100,      // 話題の近さ（辞書の項目と）の重み
    general: 0.5    // 現状・資料編などの章の点を下げる割合
  };
  // 言葉の近さの表が読めなかったとき（言葉の一致だけなので、点が低い）の境目
  var WORDS = {min: 5, faint: 3, solo: 8, share: 0.3, strong: 60, lead: 1.2, sure: 25, second: 0.9};
  var RUN = /[\u4e00-\u9fff々]+|[\u30a1-\u30fa\u30fc]+|[a-z][a-z0-9]+/g;
  var HAN = /[\u4e00-\u9fff々]/;

  function nf(s) {
    s = String(s || '');
    try { s = s.normalize('NFKC'); } catch (e) {}
    return s.toLowerCase().replace(/子ども|子供/g, 'こども').replace(/[\s\u200b]+/g, ' ');
  }
  // 外国語の文字のそろえ方：小文字にし、アクセント記号を外す（付けずに書く人が多いため。声調で別の語になるベトナム語は外さない）
  function nfo(s, lang) {
    s = nf(s).replace(/[\u2018\u2019\u02bc]/g, "'");
    if (/^(en|pt|es|tr|tl|id)$/.test(lang)) { try { s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\u0131/g, 'i'); } catch (e) {} }
    return s;
  }
  // 辞書の言葉の当て方：分かち書きの言語は語の頭から（*を頭に付けた言葉は途中からでも、$を終わりに付けた言葉は語の終わりまで）。
  // 中国語・韓国語・タイ語・ビルマ語は、文のどこにあってもよい。ベトナム語は1語ずつ区切るので、語の頭と終わりの両方で切る
  var LETTER = '[\\p{L}\\p{M}\\p{N}]';
  function matcher(words, lang) {
    var g = {};   // 切り方が同じ言葉をまとめる（1語ずつ文字の種類を調べる式を付けると、準備に1秒近くかかる言語がある）
    list(words).filter(Boolean).forEach(function (w) {
      var any = w.charAt(0) === '*', end = w.slice(-1) === '$';
      w = nfo(w.slice(any ? 1 : 0, end ? -1 : undefined), lang);
      if (/^(zh|ko|th|my)$/.test(lang)) { any = !/^[a-z0-9]+$/.test(w); end = false; } else if (lang === 'vi' && !any) end = true;
      var k = (any ? '' : '(?<!' + LETTER + ')') + '|' + (end ? '(?!' + LETTER + ')' : '');
      (g[k] = g[k] || []).push(w);
    });
    var parts = Object.keys(g).map(function (k) { k = [k.slice(0, k.indexOf('|')), k.slice(k.indexOf('|') + 1), g[k]]; return k[0] + '(?:' + k[2].join('|') + ')' + k[1]; });
    return new RegExp(parts.join('|'), 'u');
  }
  // 書いた文が何語か：ひらがな・カタカナがあれば日本語、なければ画面の言語
  function langOf(text, lang) { return /[\u3041-\u30fa]/.test(text || '') ? 'ja' : lang || 'ja'; }
  function times(hay, w) {
    var n = 0, i = hay.indexOf(w);
    while (i >= 0) { n++; i = hay.indexOf(w, i + w.length); }
    return n;
  }

  /* ---------- 文に分ける（書いたままの文を、順番どおりに返す） ---------- */
  var JOINT = /(?:けど|けれど|けれども|ので|のに|ですが|ますが|ませんが|だが|ですし|ますし|だし|ないし)[、,\s]+|[…‥]+\s*|\s*(?=(?:あとは?|それと|それから|そういえば|ちなみに|ほかには?|他には?|話は変わ|別の話)[、,\s])/g;
  function cut(row) {   // 句点で切る。「」『』（）の中の句点では切らない（閉じ忘れていたら、ふつうに切る）
    var out = [''], depth = 0, open = (row.match(/[「『（(]/g) || []).length === (row.match(/[」』）)]/g) || []).length;
    row.split('').forEach(function (c, i) {
      out[out.length - 1] += c;
      if (open && /[「『（(]/.test(c)) depth++;
      if (open && /[」』）)]/.test(c)) depth = Math.max(0, depth - 1);
      if (!depth && /[。．！？!?]/.test(c) && !/[。．！？!?」』）)]/.test(row.charAt(i + 1))) out.push('');
    });
    return out;
  }
  function longCut(p, lang) {   // 外国語の、区切りの少ない長い文：タイ語は空白、ほかは , や ; で分ける
    var max = lang === 'th' ? 70 : 170, min = lang === 'th' ? 30 : 60, re = lang === 'th' ? /\s+/g : /[,;\u060c\u061b\u104a]\s*/g;
    if (p.length <= max) return [p];
    var out = [], last = 0, m;
    while ((m = re.exec(p))) { var at = m.index + m[0].length; if (at - last >= min && p.length - at >= 20) { out.push(p.slice(last, at)); last = at; } }
    return out.concat(p.slice(last));
  }
  function split(text, lang) {
    var out = [];
    String(text || '').split(/\r?\n/).forEach(function (row) {
      var parts;
      if (/^(ja|zh)$/.test(lang || 'ja')) parts = cut(row);
      else if (window.Intl && Intl.Segmenter) {
        parts = Array.from(new Intl.Segmenter(lang, {granularity: 'sentence'}).segment(row), function (x) { return x.segment; });
      } else parts = row.match(/[^.!?。।۔؟]+[.!?。।۔؟]*/g) || [];
      if (!/^(ja|zh)$/.test(lang || 'ja')) parts = parts.reduce(function (a, p) { return a.concat(longCut(p, lang)); }, []);
      parts.forEach(function (p) {
        // 句点の無い長い文は「〜けど、」「それから」などの切れ目でも分ける
        if ((lang || 'ja') !== 'ja' || p.length <= 60) { out.push(p); return; }
        var last = 0, m;
        JOINT.lastIndex = 0;
        while ((m = JOINT.exec(p))) {
          var at = m.index + m[0].length;
          if (!m[0].length) JOINT.lastIndex++;
          if (at - last >= 18 && p.length - at >= 10) { out.push(p.slice(last, at)); last = at; }
        }
        out.push(p.slice(last));
      });
    });
    return out.map(function (s) { return s.trim(); }).filter(function (s) { return /[^\s、。．,.!?！？・…ー\-]/.test(s); });
  }

  /* ---------- 箇所ごとの言葉を用意する ---------- */
  // c＝cases/<ID>.json、src＝{箇所の k: 資料の本文}、dict＝辞書（ja）、table＝言葉の近さの表（openTable の返り値。無ければ言葉の一致だけで読む）
  // own＝外国語の辞書（read/<言語>.json。話題 k ごとの言い方だけを持つ）。外国語の文は、話題を通して日本語の計画案の言葉につなぐ
  function prepare(c, src, dict, table, own) {
    if (own) table = null;
    var J = c.lang.ja, general = new RegExp(dict.general);
    var docs = c.base.map(function (b) {
      var t = J[b.k], subs = (b.sub || []).map(function (s) { return {k: s.k, t: nf(t.sub[s.k])}; });
      return {
        k: b.k,
        head: nf(t.l + ' ' + subs.map(function (s) { return s.t; }).join(' ')),
        desc: nf(t.d + ' ' + (b.n || []).map(function (x) { return t.n[x.k]; }).join(' ') + ' ' + (t.ask || []).join(' ')),
        src: nf((src && src[b.k]) || ''),
        prior: general.test(t.l) ? P.general : 1,
        subs: subs
      };
    });
    var avg = docs.reduce(function (n, d) { return n + d.src.length; }, 0) / Math.max(1, docs.length) || 1;
    var words = own ? Object.keys(own.words).filter(function (k) { return dict.words[k]; }).map(function (k) {
      return {k: k, t: dict.words[k].t.split(' ').map(nf), w: [matcher(own.words[k], own.lang)].concat(own.en && own.en.words[k] ? [matcher(own.en.words[k], 'en')] : [])};
    }) : Object.keys(dict.words).map(function (k) {
      return {k: k, t: dict.words[k].t.split(' ').map(nf), w: list(dict.words[k].w).map(function (w) { return /[\[\](){}?.*+]/.test(w) ? new RegExp(nf(w)) : nf(w); })};
    });
    var stop = {};
    dict.stop.forEach(function (w) { stop[nf(w)] = true; });
    var M = {docs: docs, avg: avg, words: words, stop: stop, skip: own ? [] : dict.skip.map(nf), lang: own ? own.lang : 'ja', cue: cues(own || dict), memo: {}, seen: {}, keys: docs.map(function (d) { return d.k; })};
    if (table) {
      M.table = table;
      M.pages = c.base.map(function (b) {   // 箇所ごとの見本の文：見出し・説明・問いと、計画案の本文を70字くらいずつ
        var t = J[b.k], body = [], cur = '';
        var head = [t.l.replace(/^(第[^ ]+|基本目標[^ ]*|施策[^ ]*)[ 　]+/, '')].concat((b.sub || []).map(function (s) { return t.sub[s.k]; }),
          t.d.split('。').filter(function (x) { return x.length > 5; }), (b.n || []).map(function (x) { return t.n[x.k]; }), t.ask || []);
        String((src && src[b.k]) || '').split('\n').forEach(function (l) {
          l = l.replace(/\s+/g, ' ').trim();
          if (l.length < 6) return;
          cur += l;
          if (cur.length > 70) { body.push(cur); cur = ''; }
        });
        if (cur) body.push(cur);
        return {head: head.map(function (x) { return embed(table, x); }), body: body.map(function (x) { return embed(table, x); })};
      });
      table.topics = table.topics || Object.keys(dict.words).map(function (k) {   // 話題ごとの見本：ふだんの話し方の文（s）と、言葉（w・t）
        var x = dict.words[k], w = list(x.w).map(function (w) { return w.replace(/\{.*?\}/g, '').replace(/[\[\](){}?.*+^|]/g, ' ').trim(); }).filter(function (w) { return w.length > 1; });
        return {say: (x.s || '').split('|').filter(Boolean).map(function (w) { return embed(table, w); }), word: w.concat(x.t.split(' ')).map(function (w) { return embed(table, w); })};
      });
      M.aim = words.map(function (w) {   // 辞書の項目が、この案件のどの箇所を指すか（0〜1）
        var v = blend(M, w.t, 1), m = Math.max.apply(null, v);
        return v.map(function (x) { return x / (m + 8); });
      });
    }
    return M;
  }

  /* ---------- 言葉の近さの表（data/pubcom_gen/read/near-ja.bin。作り方は .github/scripts/make_near_table.py） ---------- */
  function openTable(buffer) {
    var len = new DataView(buffer).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, len)));
    var words = h.words.split('\n'), at = new Map(), max = 0;
    words.forEach(function (w, i) { at.set(w, i); if (w.length > max) max = w.length; });
    return {dim: h.dim, scale: h.scale, unk: h.unk, at: at, max: max,
            score: new Uint8Array(buffer, 4 + len, h.n), rows: new Uint8Array(buffer, 4 + len + h.n)};
  }
  // 文を表の言葉に区切り（いちばん出やすい区切り方を選ぶ）、数字の列を平均して長さを1にそろえる
  function embed(T, text) {
    var s = text;
    try { s = s.normalize('NFKC'); } catch (e) {}
    s = '\u2581' + s.toLowerCase().trim().replace(/\s+/g, '\u2581');
    var n = s.length, best = [0], from = [0], word = [-1], i, l;
    for (i = 1; i <= n; i++) best[i] = -1e9;
    for (i = 0; i < n; i++) {
      for (l = 1; l <= T.max && i + l <= n; l++) {
        var id = T.at.get(s.substr(i, l));
        if (id !== undefined && best[i] - T.score[id] / 8 > best[i + l]) { best[i + l] = best[i] - T.score[id] / 8; from[i + l] = i; word[i + l] = id; }
      }
      if (best[i] + T.unk > best[i + 1]) { best[i + 1] = best[i] + T.unk; from[i + 1] = i; word[i + 1] = -1; }
    }
    var v = new Float32Array(T.dim), half = T.dim / 2, sum = 0;
    for (i = n; i > 0; i = from[i]) {
      if (word[i] < 0) continue;
      for (l = 0; l < half; l++) {
        var b = T.rows[word[i] * half + l];
        v[2 * l] += ((b >> 4) - 7) * T.scale[2 * l];
        v[2 * l + 1] += ((b & 15) - 7) * T.scale[2 * l + 1];
      }
    }
    for (l = 0; l < T.dim; l++) sum += v[l] * v[l];
    sum = Math.sqrt(sum) || 1;
    for (l = 0; l < T.dim; l++) v[l] /= sum;
    return v;
  }
  function best3(list, v) {   // いちばん近いものと、上位3つの平均
    var a = [-1, -1, -1];
    list.forEach(function (w) {
      var d = 0;
      for (var i = 0; i < v.length; i++) d += v[i] * w[i];
      if (d > a[0]) a = [d, a[0], a[1]]; else if (d > a[1]) a = [a[0], d, a[1]]; else if (d > a[2]) a[2] = d;
    });
    var n = Math.min(3, list.length);
    return n ? [a[0], a.slice(0, n).reduce(function (x, y) { return x + y; }, 0) / n] : [0, 0];
  }
  // 1文と、それぞれの箇所の近さ（near＝説明や本文と、topic＝辞書の話題を通して）
  function nearness(M, s) {
    var v = embed(M.table, s), near = M.pages.map(function (p) { var h = best3(p.head, v), b = best3(p.body, v); return h[0] + h[1] + b[1]; });
    var mean = near.reduce(function (x, y) { return x + y; }, 0) / near.length;
    var q = M.table.topics.map(function (t) { var a = best3(t.say, v); return P.say * (0.6 * a[0] + 0.4 * a[1]) + (1 - P.say) * best3(t.word, v)[1]; }), top = Math.max.apply(null, q), sum = 0;
    q = q.map(function (x) { var w = Math.exp((x - top) / P.focus); sum += w; return w; });
    return {kin: top, near: near.map(function (x) { return x - mean; }),
            topic: M.keys.map(function (k, i) { return q.reduce(function (n, w, t) { return n + w * M.aim[t][i]; }, 0) / sum; })};
  }
  function list(w) {   // | で区切る。かっこの中の | は正規表現の一部なので分けない
    var out = [''], depth = 0;
    w.split('').forEach(function (c) {
      if (c === '(' || c === '[') depth++;
      if (c === ')' || c === ']') depth--;
      if (c === '|' && !depth) out.push(''); else out[out.length - 1] += c;
    });
    return out;
  }
  function compile(x, lang) {
    if (typeof x === 'string') return x ? new RegExp(lang ? nfo(x, lang) : x, lang ? 'u' : '') : /(?!)/;
    var o = {};
    Object.keys(x).forEach(function (k) { o[k] = compile(x[k], lang); });
    return o;
  }
  function cues(dict) {   // 考え・理由・求めることの手がかり。外国語は文字をそろえてから当てる
    var x = compile(dict.cue, dict.lang);
    if (dict.lang) x.lang = dict.lang;
    return x;
  }
  // 計画の言葉1つが、それぞれの箇所をどれくらい強く指すか（どの箇所にも出る言葉ほど弱い）
  function weigh(M, term) {
    if (M.memo[term]) return M.memo[term];
    var raw = M.docs.map(function (d) {
      var h = times(d.head, term), e = times(d.desc, term), n = times(d.src, term);
      return h || e || n ? 3 * Math.min(h, 2) + 2 * Math.min(e, 2) + 2.5 * n / (n + 0.75 + 0.75 * d.src.length / M.avg) : 0;
    });
    var sum = 0, df = 0, N = raw.length;
    raw.forEach(function (x) { sum += x; if (x) df++; });
    var idf = Math.log(1 + (N - df + 0.5) / (df + 0.5));
    return (M.memo[term] = raw.map(function (x, i) { return x ? x * (idf + 0.8 * x / sum) * M.docs[i].prior : 0; }));
  }
  // いくつかの言葉をまとめて1つの手がかりにする（いちばん強いもの＋残りを少し）
  function blend(M, terms, gain) {
    // 計画案にそのまま出てくる言葉（gain 0）は、章の名前や説明にも出ていれば強く、本文にしか出なければ弱く見る
    if (!gain) gain = M.docs.some(function (d) { return terms.some(function (t) { return d.head.indexOf(t) >= 0 || d.desc.indexOf(t) >= 0; }); }) ? 1 : 0.5;
    var max = M.docs.map(function () { return 0; }), sum = max.slice();
    terms.forEach(function (t) {
      weigh(M, t).forEach(function (x, i) { if (x > max[i]) max[i] = x; sum[i] += x; });
    });
    return max.map(function (m, i) { return gain * (m + 0.3 * (sum[i] - m)); });
  }

  /* ---------- 1文の手がかり ---------- */
  function clues(M, sentence) {
    var s = M.lang === 'ja' ? nf(sentence) : nfo(sentence, M.lang);
    M.skip.forEach(function (w) { s = s.split(w).join(' '); });
    var out = [], m;
    RUN.lastIndex = 0;
    while (M.lang === 'ja' && (m = RUN.exec(s))) {   // 計画案にそのまま出てくる言葉
      var r = m[0], t = [];
      if (HAN.test(r)) {
        for (var n = 2; n <= 5; n++) for (var i = 0; i + n <= r.length; i++) { var g = r.slice(i, i + n); if (!M.stop[g]) t.push(g); }
      } else if (r.length > 1 && !M.stop[r]) t.push(r);
      if (t.length) out.push({terms: t, gain: 0, word: r});
    }
    M.words.forEach(function (c) {   // 暮らしの言葉
      for (var i = 0; i < c.w.length; i++) if (has(s, c.w[i])) { out.push({terms: c.t, gain: P.word, word: c.w[i], c: c.k}); break; }
    });
    return out;
  }
  function has(s, w) {
    if (w.test) return w.test(s);
    if (!/^[a-z0-9]+$/.test(w)) return s.indexOf(w) >= 0;
    return new RegExp('(^|[^a-z0-9])' + w + '($|[^a-z0-9])').test(s);
  }

  /* ---------- 読み取り ---------- */
  var TURN = /^(あと|それと|それから|また、|そういえば|ちなみに|ほかに|他に|話は変わ|別の話|もう1つ|もう一つ|最後に)/;
  function turn(M, s) { return M.lang === 'ja' ? TURN.test(s) : !!M.cue.turn && M.cue.turn.test(nfo(s, M.lang)); }
  function top(a) {
    return a.map(function (v, i) { return {i: i, v: v}; }).sort(function (x, y) { return y.v - x.v; });
  }
  function clueScore(M, s) {
    var v = M.keys.map(function () { return 0; }), cl = clues(M, s);
    cl.forEach(function (c) { var b = blend(M, c.terms, c.gain), k = P.cap / (P.cap + Math.max.apply(null, b)); b.forEach(function (x, i) { v[i] += x * k; }); });
    return {v: v, n: cl.length, said: cl.some(function (c) { return c.c; }), n2: M.table && s.length > 5 ? nearness(M, s) : null};
  }
  function hello(M, s) { return s.length <= (M.lang === 'ja' ? 32 : 70) && !!M.cue.hello && M.cue.hello.test(M.lang === 'ja' ? s : nfo(s, M.lang)); }   // あいさつだけの文は、どの箇所にも入れずに聞く
  function read(M, sents) {
    var L = M.table ? P : Object.assign({}, P, WORDS);
    var K = M.keys, raw = sents.map(function (s) {
      if (hello(M, s)) return {v: K.map(function () { return 0; }), n: 0, max: 0, hello: true};
      var f = M.seen[s] = M.seen[s] || clueScore(M, s), v = f.v;
      if (f.n2 && !f.said && f.n2.kin < P.kin) v = v.map(function () { return 0; });
      else if (f.n2) v = v.map(function (x, i) { return Math.max(0, x + P.near * f.n2.near[i] * M.docs[i].prior + P.topic * f.n2.topic[i]); });
      return {v: v, n: f.n, max: Math.max.apply(null, v.concat(0))};
    });
    // 前後の文と、文章全体でよく出る箇所を少しだけ考えに入れる
    var all = K.map(function (k, i) { return raw.reduce(function (n, r) { return n + r.v[i]; }, 0); });
    var allMax = Math.max.apply(null, all.concat(1));
    var sc = raw.map(function (r, j) {
      var now = turn(M, sents[j]);
      return r.v.map(function (x, i) {
        if (!r.max) return 0;
        var a = j && !now ? raw[j - 1].v[i] / (raw[j - 1].max || 1) : 0, b = raw[j + 1] && !turn(M, sents[j + 1]) ? raw[j + 1].v[i] / (raw[j + 1].max || 1) : 0;
        return x * (1 + P.all * all[i] / allMax) + r.max * (P.prev * a + P.next * b);
      });
    });
    function best3of(v) { return top(v).filter(function (x) { return x.v > 0; }).slice(0, 3).map(function (x) { return K[x.i]; }); }
    var take = sents.map(function (s, j) {
      var o = top(sc[j]);
      if (!o.length || raw[j].max < L.min) return null;
      if (o[1] && o[0].v < L.lead * o[1].v && raw[j].max < L.sure) return null;
      var r = [o[0]];
      if (o[1] && o[1].v >= L.second * o[0].v && raw[j].v[o[1].i] >= 2 * L.min) r.push(o[1]);
      return r;
    });
    var total = K.map(function () { return 0; });
    take.forEach(function (r) { (r || []).forEach(function (x, n) { total[x.i] += n ? x.v * 0.6 : x.v; }); });
    var best = Math.max.apply(null, total.concat(0));
    var peak = K.map(function (k, i) { return take.reduce(function (n, r, j) { return (r || []).some(function (x) { return x.i === i; }) ? Math.max(n, raw[j].v[i]) : n; }, 0); });
    var keep = total.map(function (v, i) { return v >= L.min && (v >= L.share * best || peak[i] >= L.strong) && peak[i] >= L.solo; });
    var place = sents.map(function () { return []; }), weak = {}, rest = [];
    take.forEach(function (r, j) {
      (r || []).forEach(function (x) { if (keep[x.i]) place[j].push(x.i); });
    });
    // 決まらなかった文：話の続きらしい文は前（無ければ次）と同じ箇所へ入れて、自信が無い印を付ける。そうでなければ候補を出して聞く
    // 続きらしいのは、手がかりがほとんど無い文か、その文だけで見ても上位2つに同じ箇所が入る文だけ
    function follows(j, k) {
      if (raw[j].hello || raw[j].max >= L.min || turn(M, sents[j])) return false;
      return raw[j].max < L.faint || top(raw[j].v).slice(0, 2).some(function (x) { return x.i === k; });
    }
    for (var j = 1; j < sents.length; j++) {
      if (!place[j].length && place[j - 1].length && follows(j, place[j - 1][0])) { place[j] = [place[j - 1][0]]; weak[j] = true; }
    }
    for (j = sents.length - 2; j >= 0; j--) {
      if (!place[j].length && place[j + 1].length && !turn(M, sents[j + 1]) && follows(j, place[j + 1][0])) { place[j] = [place[j + 1][0]]; weak[j] = true; }
    }
    sents.forEach(function (s, j) {
      if (!place[j].length) rest.push({n: j, c: best3of(sc[j])});
    });
    var ops = [];
    K.forEach(function (k, i) {
      var mine = [];
      place.forEach(function (p, j) { if (p.indexOf(i) >= 0) mine.push(j); });
      if (!mine.length) return;
      ops.push(Object.assign({k: k, sub: pickSub(M, i, mine, sents), weak: mine.filter(function (j) { return weak[j]; })},
        choices(M.cue, mine, sents, function (j) { return raw[j].v[i] * (weak[j] ? 0.5 : 1); })));
    });
    return {ops: ops, rest: rest, cand: sc.map(function (v) { return best3of(v); })};
  }
  // 小見出し：書いた言葉が、1つの小見出しにだけはっきり当たるとき
  function pickSub(M, i, mine, sents) {
    var subs = M.docs[i].subs;
    if (subs.length < 2) return '';
    var v = subs.map(function () { return 0; });
    mine.forEach(function (j) {
      clues(M, sents[j]).forEach(function (c) {
        var hit = subs.map(function (s) { return c.terms.reduce(function (n, t) { return Math.max(n, s.t.indexOf(t) >= 0 ? t.length : 0); }, 0); });
        var df = hit.filter(Boolean).length;
        hit.forEach(function (h, x) { if (h) v[x] += (c.gain || 1) * Math.min(h, 4) / df; });
      });
    });
    var o = top(v);
    return o[0].v >= 3 && o[0].v >= 1.6 * o[1].v ? subs[o[0].i].k : '';
  }
  // 1つの箇所に集まった文から、考え・理由・求めること・要旨を選ぶ。rel＝文の番号から、その箇所との関わりの強さを返す（無くてもよい）
  function choices(cue, mine, sents, rel) {
    var T = mine.map(function (j) { return (cue.lang ? nfo(sents[j], cue.lang) : nf(sents[j])).trim(); }), S = cue.stance;
    var w = mine.filter(function (j, n) { return cue.wish.test(T[n]); });
    var any = function (re) { return T.some(function (t) { return re.test(t); }); };
    var agree = T.some(function (t) { return S.agree.test(t) && !S.not_agree.test(t); });
    var oppose = T.some(function (t) { return S.not_agree.test(t) || (S.oppose.test(t) && !S.not_oppose.test(t)); });
    var asks = T.filter(function (t) { return S.ask.test(t) && !S.not_ask.test(t); }).length;
    var stance = '';
    if (agree && !oppose) stance = any(S.but) || (w.length && T.some(function (t) { return S.but.test(t); })) ? 'mostly' : 'agree';
    else if (oppose && !agree) stance = 'oppose';
    else if (!agree && !oppose && asks && !w.length) stance = 'ask';
    var pick = function (g) { return Object.keys(cue[g]).filter(function (k) { return any(cue[g][k]); }); };
    return {stance: stance, s: mine.filter(function (j) { return w.indexOf(j) < 0; }), w: w, reasons: pick('reasons'), reqs: pick('reqs'), gist: gist(cue, mine, sents, rel)};
  }

  /* ---------- 要旨：書いた文の中から、求める文と困りごとの文を1つずつまで抜き出して、短く整える ---------- */
  // 書いていないことは足さない。自己紹介やあいさつだけなら '' を返す（画面では、ひとことで書いてもらう）
  var DENSE = /^(ja|zh|ko)$/;   // 1文字の情報が多い言語。ほかの言語は、長さの目安を2.4倍にする
  function size(lang, n) { return DENSE.test(lang || 'ja') ? n : Math.round(n * 2.4); }
  function gist(cue, mine, sents, rel) {
    var l = cue.lang || 'ja', S = cue.stance, max = 1;
    if (!cue.hard) return '';
    // 賛成・反対を述べた文は、自己紹介と同じ形（「反対です」など）でも自己紹介と見ない
    var all = mine.map(function (j) {
      var t = (cue.lang ? nfo(sents[j], cue.lang) : nf(sents[j])).trim(), v = rel ? rel(j) : 0;
      if (v > max) max = v;
      return {j: j, v: v, n: sents[j].length, ask: cue.wish.test(t) || (S.ask.test(t) && !S.not_ask.test(t)), hard: cue.hard.test(t), me: cue.me.test(t) && !S.agree.test(t) && !S.oppose.test(t) && !S.not_agree.test(t), lean: cue.lean.test(t), hello: t.length <= size(l, 32) && cue.hello.test(t)};
    }).filter(function (x) { return !x.hello && (x.ask || x.hard || !x.me); });
    all.forEach(function (x) {
      x.p = x.v / max + (x.hard ? 0.7 : 0) - (x.lean ? 0.5 : 0) - (x.me ? 0.3 : 0) - (x.n < size(l, 12) ? 0.3 : 0) - (x.n > size(l, 70) ? 0.2 : 0);
    });
    var best = function (f) { return all.filter(f).reduce(function (a, x) { return !a || x.p > a.p ? x : a; }, null); };
    var w = best(function (x) { return x.ask; }), h = best(function (x) { return !x.ask && x.hard; });
    var one = w || h || best(function () { return true; });
    if (!one) return '';
    var g = tidy(sents[one.j], cue);
    // 困りごとの文が無いときや、「続けてほしい」のように短くて何のことか分からないときは、求める文のすぐ前の文を付ける
    var before = all.filter(function (x) { return x.j === one.j - 1; })[0];
    if (before && ((w && !h) || ((one.n < size(l, 16) || one.lean) && !(h && h.p > before.p + 0.5)))) h = before;
    if (h && h !== one) {   // 困りごとと求めることの両方があれば、書いた順に並べる。長くなるなら求めることだけ
      var b = tidy(sents[h.j], cue), gap = /^(ja|zh)$/.test(l) ? '' : ' ';
      if (g.length + b.length <= size(l, 90)) g = h.j < one.j ? b + gap + g : g + gap + b;
    }
    return g;
  }
  // 頭のつなぎ言葉を外し、日本語は回りくどいお願いの言い方を「〜てほしいです」にそろえる。ほかの言い回しは変えない
  var LINK = /^(あとは?|それと|それから|また|そういえば|ちなみに|ほかには?|他には?|最後に|できれば|できたら|とにかく|正直|正直に言うと|やっぱり|やはり|ただ|でも|なので|だから|まあ|えっと|ええと|あの|で)[、,\s]+/;
  var ENDS = new RegExp(LETTER + '$', 'u');   // 終わりの記号が無い文
  function tidy(s, cue) {
    var t = s.trim(), old;
    if (cue.lang) {
      var m = cue.turn ? cue.turn.exec(nfo(t, cue.lang)) : null;
      // つなぎ言葉のすぐあとに区切りがあるときだけ外す（文字をそろえる前とあとで長さが変わる文は、そのままにする）
      if (m && nfo(t, cue.lang).length === t.length && /^[,，、:：\u060c]\s*/.test(t.slice(m[0].length))) {
        t = t.slice(m[0].length).replace(/^[,，、:：\u060c]\s*/, '');
        t = t.charAt(0).toLocaleUpperCase(cue.lang) + t.slice(1);
      }
      return ENDS.test(t) && cue.lang !== 'th' ? t + ({zh: '。', ne: '।', my: '။', ur: '۔'}[cue.lang] || '.') : t.replace(/[,;\u060c\u061b\u104a]$/, '');
    }
    do { old = t; t = t.replace(LINK, '').replace(/^(でも|ただ)(?=[\u4e00-\u9fff])/, ''); } while (t !== old);
    if (/[、,]$/.test(t)) {   // 「〜けど、」「〜ので、」で分けた文は、言い切りにする
      t = t.replace(/[、,]+$/, '').replace(/(です|ます|ません)(が|けど|けれども?|し|ので)$/, '$1').replace(/(だけど|だけれども?|だが|だし|なので|なのに)$/, 'です').replace(/([いたる])(けど|けれども?|ので|のに|し)$/, '$1');
    }
    t = t.replace(/[。．！!…‥\s]+$/, '');
    t = t.replace(/て(?:もら|いただ|頂)(?:えたら|えると|えれば|けたら|けると|ければ)(?:、|とても|すごく|本当に)*(?:助か|うれし|嬉し|ありがた|有難|有り難|安心|いい|良い|よい|幸い|と思)[^。]*$/, 'てほしいです')
      .replace(/て(?:もらいたい|いただきたい|頂きたい|もらえないでしょうか|もらえませんか|いただけませんか|いただけないでしょうか|くれませんか|くれないでしょうか|欲しい|ほしい)(?:です|なあ|な|と思います|と思っています|と思う|と願います)?$/, 'てほしいです');
    return t + (/[?？」』）)]$/.test(t) ? '' : '。');
  }

  /* ---------- 返事の形をそろえる（AI の返事も端末の読み取りも、ここを通す） ---------- */
  // ctx＝{n: 文の数, topics: [{k, sub: [記号]}], stance: [], reasons: [], reqs: [], sents: [書いた文], lang: その言語}
  function digits(t) { return (nf(t).replace(/(\d),(?=\d{3})/g, '$1').match(/\d+(?:\.\d+)?/g) || []); }
  function cleanGist(g, mine, ctx) {   // AI が書いた要旨：長すぎるもの・もとの文に無い数字の入ったものは使わない（'' にして、端末の中で作る）
    if (typeof g !== 'string' || !ctx.sents) return '';
    g = g.replace(/^\s*(?:【要旨】|要旨\s*[：:])[：:\s]*/, '').replace(/\s*\n\s*/g, /^(ja|zh)$/.test(ctx.lang || 'ja') ? '' : ' ').replace(/\s+/g, ' ').trim();
    if (g.length < 4 || g.length > size(ctx.lang, 130) || /[{}<>]|https?:/.test(g)) return '';
    var had = digits(mine.map(function (j) { return ctx.sents[j]; }).join(' '));
    return digits(g).every(function (x) { return had.indexOf(x) >= 0; }) ? g : '';
  }
  function clean(raw, ctx) {
    var seen = {}, used = {}, ops = [];
    var nums = function (a) {
      return (Array.isArray(a) ? a : []).map(Number).filter(function (x, i, all) { return x === Math.floor(x) && x >= 0 && x < ctx.n && all.indexOf(x) === i; }).sort(function (x, y) { return x - y; });
    };
    var among = function (a, list) { return (Array.isArray(a) ? a : []).filter(function (x, i, all) { return list.indexOf(x) >= 0 && all.indexOf(x) === i; }); };
    ((raw && Array.isArray(raw.ops)) ? raw.ops : []).forEach(function (o) {
      var t = null;
      ctx.topics.forEach(function (x) { if (o && x.k === o.k) t = x; });
      if (!t || seen[t.k]) return;
      var w = nums(o.w), s = nums(o.s).filter(function (x) { return w.indexOf(x) < 0; });
      if (!s.length && !w.length) return;
      seen[t.k] = true;
      s.concat(w).forEach(function (x) { used[x] = true; });
      ops.push({k: t.k, sub: (t.sub || []).indexOf(o.sub) >= 0 ? o.sub : '', stance: ctx.stance.indexOf(o.stance) >= 0 ? o.stance : '',
                s: s, w: w, reasons: among(o.reasons, ctx.reasons), reqs: among(o.reqs, ctx.reqs), gist: cleanGist(o.gist, s.concat(w), ctx), weak: nums(o.weak)});
    });
    // どこにも入らなかった文は、黙って捨てずに必ず rest に出す
    var cand = {}, rest = [];
    ((raw && Array.isArray(raw.rest)) ? raw.rest : []).forEach(function (r) {
      if (r && typeof r === 'object') cand[r.n] = among(r.c, ctx.topics.map(function (t) { return t.k; })).slice(0, 3);
    });
    for (var i = 0; i < ctx.n; i++) if (!used[i]) rest.push({n: i, c: cand[i] || []});
    var keys = ctx.topics.map(function (t) { return t.k; });
    var all = (raw && Array.isArray(raw.cand)) ? raw.cand : [];   // 入った文の候補（「ほかの箇所に移す」で先に出す）
    return {ops: ops, rest: rest, cand: Array.apply(null, Array(ctx.n)).map(function (x, i) { return cand[i] || among(all[i], keys).slice(0, 3); })};
  }

  window.KomakiPubcomRead = {P: P, split: split, prepare: prepare, openTable: openTable, read: read, clean: clean, choices: choices, gist: gist, cues: cues, langOf: langOf, nfo: nfo};
})();
