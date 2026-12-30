#!/usr/bin/env python3
"""各ページの「最近の動き」（テーマごとの動向のカード）を、<!-- LIVE:trend:BEGIN/END --> の間に書き込む。2026-12-30 ユーザー指示。

もとは data/trends.json（台帳）と辞書のキー td_<id>_t（題）・td_<id>_p（文）。HTML は人も AI も直接書かない。
  pages … ページごとのテーマ（trend_job.py が AI に渡す）・話題の印（tags）・最後にさがした日（looked）
          host があるもの（nw-ikkan・nw-chuko）は、そのページの中の節。印は <!-- LIVE:trend-<mark>:BEGIN/END -->
  items … 1件＝ページ・話題の印・年月・出典（名前・URL・一節 q）
  words … shops.html の「言葉のメモ」（辞書のキー tw_<id>_n 名前・_p ひとこと・_s 買い物では・_c 気をつけること）
  hosts … 出典に使ってよい新聞・専門メディア（press）と、団体・会社の公式発表（org）。公的機関はドメインで決まる（kind()）
⚠️ 新聞・専門メディアを根拠にしてよいのは、この「最近の動き」と「言葉のメモ」だけ（サイトのほかの文の根拠は公表資料だけ）。
   見出しや記事の文は写さない。記事の本文はリポジトリに残さない（短い一節 q だけ）。

使い方: python3 .github/scripts/build_trends.py [--check]    終了コード 0=よい / 1=だめ・古い
"""
import datetime
import html
import json
import os
import re
import sys
from urllib.parse import urlsplit

BOOK, ARCHIVE = "data/trends.json", "data/trends_archive.json"
OPEN, KEEP = 6, 12                       # 開いて見せる数・ページに置く数（pages の open・keep で変えられる）
START = 3                                          # この件数がそろうまで、そのページの節を出さない
WORD_CATS = ["all", "come", "buy", "pay", "back", "send"]
MAX = {"t": 42, "p": 190, "n": 24, "wp": 90, "ws": 90, "wc": 90}
OFFICIAL = re.compile(r"(^|\.)(go\.jp|lg\.jp|ed\.jp|ac\.jp)$|(^|\.)(city|pref|town|vill|metro)\.[a-z0-9.-]+\.jp$"
                      r"|(^|\.)(gov|gov\.[a-z]{2}|gouv\.fr|govt\.nz|europa\.eu|parliament\.uk|go\.kr|gov\.scot|un\.org|unesco\.org)$")
HYPE = re.compile(r"衝撃|暴挙|大問題|最悪|許せない|ひどい|画期的|革命|必見|驚き|話題沸騰|おすすめ|市民(?!センター|四季|球場|文化|活動|会館|課|まつり|討議|プール|病院|大学|体育)|集落")
PARTY = re.compile(r"自民党|公明党|立憲民主党|維新の会|共産党|国民民主党|れいわ新選組|参政党|社民党|保守党|[一-龥々]{2,4}氏(?!名|族)")
OFFTOPIC = re.compile(r"球場の?誘致|ソラミミ|投資信託|暗号資産の値|もうかる|儲かる")
REPORTED = re.compile(r"報じ|報道|伝えて|によると|によれば|取材|紹介して")


def read(p):
    with open(p, encoding="utf-8") as f:
        return f.read()


def load():
    return json.loads(read(BOOK))


def kind(url, book):
    """出典の種類。official＝公的機関 / org＝団体・会社の公式発表 / press＝新聞・専門メディア / None＝使えない"""
    u = urlsplit(url)
    h = (u.hostname or "").lower()
    if u.scheme != "https" or u.username or u.port or not h or re.search(r"[\s\"'<>`\\]", url) or re.search(r"\.pdf$", u.path, re.I):
        return None
    if h in book["hosts"]["press"]:
        return "press"
    if h in book["hosts"]["org"]:
        return "org"
    return "official" if OFFICIAL.search(h) and h != "www.city.komaki.aichi.jp" else None


def pid(page):
    return page.replace("-", "_")


def place(page, book):
    """(ファイル, 印の名前)。host のある節は、そのページの中の LIVE:trend-<mark>"""
    pg = book["pages"][page]
    return (pg["host"] + ".html", "trend-" + pg["mark"]) if pg.get("host") else (page + ".html", "trend")


def text_problems(i, vals, limits, only_press):
    """vals＝{欄: 日本語の文}。言葉づかい・長さ"""
    bad = []
    for k, v in vals.items():
        if not v:
            bad.append(f"{i}: {k} の文が無い")
            continue
        if len(v) > limits[k]:
            bad.append(f"{i}: {k} が長すぎる（{len(v)}字、{limits[k]}字まで）")
        if re.search(r"[<>`{}]|https?:|www\.|&\w+;", v):
            bad.append(f"{i}: {k} にタグ・URL・記号がある")
        for r in (HYPE, PARTY, OFFTOPIC):
            if r.search(v):
                bad.append(f"{i}: 使わない言葉「{r.search(v)[0]}」")
    if only_press and not REPORTED.search(" ".join(vals.values())):
        bad.append(f"{i}: 出典が報道だけなのに「〜と報じられています」などの書き方になっていない")
    return bad


def src_problems(i, src, book, lo=1, hi=3):
    bad = []
    if not isinstance(src, list) or not lo <= len(src) <= hi:
        return [f"{i}: 出典は{lo}〜{hi}件"]
    for s in src:
        if not {"name", "url", "q"} <= set(s) <= {"name", "url", "q", "doc"} or not all(isinstance(v, str) for v in s.values()):
            bad.append(f"{i}: 出典の形がちがう")
        elif not kind(s["url"], book):
            bad.append(f"{i}: 使えない出典 {s['url'][:80]}")
        elif not s["name"].strip() or len(s["name"]) > 40 or re.search(r"[<>\"&{}]", s["name"]):
            bad.append(f"{i}: 出典の名前がおかしい")
        elif not 8 <= len(re.sub(r"\s", "", s["q"])) <= 120:
            bad.append(f"{i}: 一節 q は8〜120字")
    return bad


def problems(book, ja):
    bad, seen = [], set()
    now = (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=9)).strftime("%Y-%m-%d")
    for it in book["items"]:
        i, pg = it["id"], book["pages"].get(it["page"])
        if i in seen or not pg or not re.fullmatch(re.escape(pid(it["page"])) + r"(_[a-z0-9]+){1,4}", i):
            bad.append(f"{i}: 番号が重なっているか、形がちがう")
            continue
        seen.add(i)
        if it["tag"] not in pg["tags"] or f"td_g_{it['tag']}" not in ja:
            bad.append(f"{i}: 話題の印 {it['tag']} が無い")
        if not re.fullmatch(r"20\d\d-(0[1-9]|1[0-2])(-\d\d)?", it["date"]) or it["date"] > now:
            bad.append(f"{i}: 年月の形がちがうか、先の日付")
        s = src_problems(i, it["src"], book)
        bad += s
        if not s:
            bad += text_problems(i, {k: ja.get(f"td_{i}_{k}", "") for k in "tp"}, MAX, all(kind(x["url"], book) == "press" for x in it["src"]))
    for w in book.get("words", []):
        i = w["id"]
        if not re.fullmatch(r"[a-z0-9]+(_[a-z0-9]+)*", i) or w["cat"] not in WORD_CATS or f"w:{i}" in seen:
            bad.append(f"言葉 {i}: 番号か分け方がちがう")
        seen.add(f"w:{i}")
        bad += src_problems(f"言葉 {i}", w["src"], book)
        bad += text_problems(f"言葉 {i}", {k: ja.get(f"tw_{i}_{k[-1]}", "") for k in ("n", "wp", "ws", "wc")}, MAX, False)
    return bad


E = lambda t: html.escape(t, quote=False)


def month(d):
    p = d.split("-")
    return f"{int(p[0])}年{int(p[1])}月" + (f"{int(p[2])}日" if len(p) > 2 else "")


def sources(src, book):
    o, last = [], None
    for s in src:
        k = kind(s["url"], book)
        if k != last:
            o.append(f'<span class="td-k td-k--{k}" data-i18n="td_k_{k}">{ {"official": "公的機関", "org": "公式発表", "press": "報道"}[k] }</span>')
            last = k
        o.append(f'<a href="{html.escape(s["url"])}" target="_blank" rel="noopener" lang="ja">{E(s["name"])}</a>')
    return " ".join(o)


def card(it, ja, book, pad="        "):
    i = it["id"]
    return [f'{pad}<li id="td-{i.replace("_", "-")}" data-tag="{it["tag"]}">',
            f'{pad}  <p class="td-m"><span class="td-tag" data-i18n="td_g_{it["tag"]}">{E(ja["td_g_" + it["tag"]])}</span> <time class="gf-d" datetime="{it["date"]}">{month(it["date"])}</time></p>',
            f'{pad}  <p class="td-t" data-i18n="td_{i}_t">{E(ja[f"td_{i}_t"])}</p>',
            f'{pad}  <p class="td-p" data-i18n="td_{i}_p">{E(ja[f"td_{i}_p"])}</p>',
            f'{pad}  <p class="td-s">{sources(it["src"], book)}</p>',
            f'{pad}</li>']


def order(items):
    return sorted(items, key=lambda x: (x["date"], x["added"], x["id"]), reverse=True)


def render(page, book, ja):
    pg = book["pages"][page]
    items = order(x for x in book["items"] if x["page"] == page)
    n, o = pg.get("open", OPEN), []
    used = [t for t in pg["tags"] if any(x["tag"] == t for x in items)]
    if len(used) > 1 and len(items) > OPEN:       # 話題の印で絞り込む（JavaScript のときだけ出る）
        o += ['      <p class="td-filter" hidden role="group" aria-label="話題で絞り込む" data-i18n-aria="td_filter">',
              f'        <button type="button" aria-pressed="true" data-tag="" data-i18n="td_all">{E(ja["td_all"])}</button>']
        o += [f'        <button type="button" aria-pressed="false" data-tag="{t}" data-i18n="td_g_{t}">{E(ja["td_g_" + t])}</button>' for t in used] + ['      </p>']
    o += ['      <ul class="td-list">'] + [ln for x in items[:n] for ln in card(x, ja, book)] + ['      </ul>']
    if items[n:]:
        o += ['      <details class="td-old">', f'        <summary data-i18n="td_old">{E(ja["td_old"])}</summary>', '        <ul class="td-list">']
        o += [ln for x in items[n:] for ln in card(x, ja, book, "          ")] + ['        </ul>', '      </details>']
    d = pg["looked"]
    if len(items) < START and pg.get("wrap"):
        return None                                # 3件そろうまで節を出さない
    o.append(f'      <p class="gf-foot" data-i18n="td_looked" data-fill="d=@{d}">{E(ja["td_looked"].replace("{d}", month(d)))}</p>')
    if not pg.get("wrap"):                          # council・shops はページの中の見出しの下
        return "\n".join(o)
    k, ill = f"trend_{page.replace('-', '_')}_h", f" ill-h ill-h--{pg['ill']}" if pg.get("ill") else ""
    lead = [f'      <p class="td-lead" data-i18n="trend_lead">{E(ja["trend_lead"])}</p>']
    if page in ("review", "analysis", "naze"):      # 当サイトの考えを書くページでは、ここが事実だと先に断る
        lead.insert(0, f'      <p class="td-lead" data-i18n="trend_lead_rev">{E(ja["trend_lead_rev"])}</p>')
    if pg["wrap"] == "h3":                          # ページの中の節の、最後の項目
        return "\n".join([f'      <h3 class="nw-it-h" id="trend-{pg["mark"]}" data-i18n="nw_it_news">{E(ja["nw_it_news"])}</h3>'] + lead + o)
    if pg["wrap"] == "h2":
        return "\n".join([f'      <h2 class="section-title{ill}" id="trend" style="margin-top:2.5rem; margin-bottom:1.2rem;" data-i18n-html="{k}">{ja[k]}</h2>'] + lead + o)
    return "\n".join([f'  <section class="section{" section-alt" if pg["wrap"] == "section-alt" else ""}" id="trend">', '    <div class="container">',
                      f'      <h2 class="section-title{ill}" data-i18n-html="{k}">{ja[k]}</h2>'] + lead + o + ['    </div>', '  </section>'])


def render_index(book, ja):
    """トップ：全ページの「最近の動き」から新しい順に6件（1ページ1件まで）。4ページ以上で出ているときだけ"""
    labels, seen = __import__("build_search_index").PAGE_LABEL, set()
    shown = {p for p in book["pages"] if render(p, book, ja)}
    if len(shown) < 4:
        return None
    o = ['  <section class="section" id="trend">', '    <div class="container">',
         f'      <h3 class="section-title sub ill-h ill-h--network" data-i18n-html="idx_trend_h">{ja["idx_trend_h"]}</h3>',
         f'      <p class="school-lead" data-i18n="idx_trend_lead">{E(ja["idx_trend_lead"])}</p>', '      <ul class="td-idx">']
    for x in order(x for x in book["items"] if x["page"] in shown):
        to = place(x["page"], book)[0]
        if to in seen or len(seen) == 6:
            continue
        seen.add(to)
        k = labels[to[:-5]]
        o.append(f'        <li><time class="gf-d" datetime="{x["date"]}">{month(x["date"])}</time> <a href="{to}#td-{x["id"].replace("_", "-")}" data-i18n="td_{x["id"]}_t">{E(ja[f"td_{x["id"]}_t"])}</a> '
                 f'<span class="td-pg" data-i18n="{k}">{E(re.sub(r"<[^>]+>.*", "", ja[k]))}</span></li>')
    return "\n".join(o + ['      </ul>', '    </div>', '  </section>'])


def render_words(book, ja):
    o = []
    for c in WORD_CATS:
        ws = [w for w in book.get("words", []) if w["cat"] == c]
        if not ws:
            continue
        o += [f'      <details class="tw-cat" id="words-{c}"' + (" open" if c == "come" else "") + '>',
              f'        <summary><span data-i18n="tw_cat_{c}">{E(ja["tw_cat_" + c])}</span> <small data-i18n="tw_count" data-fill="n={len(ws)}">{E(ja["tw_count"].replace("{n}", str(len(ws))))}</small></summary>',
              '        <ul class="tw-list">']
        for w in ws:
            i = w["id"]
            o += [f'          <li id="word-{i.replace("_", "-")}">', f'            <h4 data-i18n="tw_{i}_n">{E(ja[f"tw_{i}_n"])}</h4>',
                  f'            <p data-i18n="tw_{i}_p">{E(ja[f"tw_{i}_p"])}</p>']
            for k in "sc":
                o.append(f'            <p class="tw-{k}"><b data-i18n="tw_l{k}">{E(ja["tw_l" + k])}</b> <span data-i18n="tw_{i}_{k}">{E(ja[f"tw_{i}_{k}"])}</span></p>')
            o += [f'            <p class="td-s">{sources(w["src"], book)}</p>', '          </li>']
        o += ['        </ul>', '      </details>']
    return "\n".join(o)


def live(page, mark, body):
    return re.subn(rf"(<!-- LIVE:{mark}:BEGIN[^>]*-->\n).*?( *<!-- LIVE:{mark}:END -->)", lambda m: m[1] + (body + "\n" if body else "") + m[2], page, flags=re.S)


def main():
    book, ja = load(), json.loads(read("data/i18n/ja.json"))
    bad = problems(book, ja)
    if bad:
        print("\n".join("NG: " + b for b in bad))
        return 1
    jobs = [(*place(p, book), render(p, book, ja)) for p in book["pages"] if os.path.exists(place(p, book)[0]) and f"LIVE:{place(p, book)[1]}:BEGIN" in read(place(p, book)[0])]
    jobs.append(("index.html", "trend", render_index(book, ja)))
    if book.get("words"):
        jobs.append(("shops.html", "words", render_words(book, ja)))
    code = 0
    for path, mark, body in jobs:
        page = read(path)
        new, n = live(page, mark, body)
        if n != 1:
            print(f"NG: {path} に LIVE:{mark} の印が無い")
            return 1
        if new != page:
            if "--check" in sys.argv:
                print(f"NG: {path} の「最近の動き」が古い（build_trends.py を実行）")
                code = 1
            else:
                with open(path, "w", encoding="utf-8") as f:
                    f.write(new)
    print("OK" if "--check" in sys.argv and not code else f"最近の動き: {len(book['items'])} 件・言葉 {len(book.get('words', []))} 語")
    return code


if __name__ == "__main__":
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    sys.exit(main())
