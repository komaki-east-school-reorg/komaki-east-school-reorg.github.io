#!/usr/bin/env python3
"""スケジュールの予定ごとの固有ページを生成する（2026-10-11 ユーザー指示）。

schedule.html の「主要イベント一覧」にある手書きの予定（.event-item。日付は sched_date<N>、
内容は sched_desc<N> の辞書キー）1件ずつに、events/<開始日>-<N>.html を作る。

  ・検索結果と SNS のカードに予定そのものが出るよう、ページごとに日本語の title と
    description・og を持つ（外国語では js/main.js の EVENT PAGE が表示言語に書き換える）。
  ・本文の文字は辞書キー（sched_date<N> / sched_desc<N>）で流し込むので、翻訳は既存の
    12言語＋こどもむけがそのまま使われる。ページ側に訳を書き写さない。
  ・schedule.html の各予定には、id="ev-<開始日>-<N>" と固有ページへのリンクを書き込む
    （冪等。2回走らせても変わらない）。リンクは静的に書く — 検索エンジンがたどれるように。
  ・各予定に data-ev="<日付>|<その日の何件目>" を書き込む（2026-10-23）。data/events.json のどの予定に
    あたるかの印で、「📅 カレンダーに追加」（js/main.js の KomakiIcs.attach）がこれを読んで .ics を作る。
    期間が重なるだけでは決まらない（10/1〜10/31 の項目は 10/31 の予定3件と重なる）ので、日本語の
    予定名（events.json の ja から括弧書きを除いたもの）が本文に最も長く一致するものを選ぶ。
    一致しない（終わった予定で events.json に無い）項目には付けない。
  ・sitemap.xml の EVENTS:BEGIN〜END の間を作り直す。
  ・予定が schedule.html から消えたら、そのページも消す（古い予定を残すと、変わった日付が
    検索結果に残り続けるため）。消えた URL は 404.html が受ける。ただし終わった地域の催し
    （data-community）は schedule.html から消さない（2026-12-14 ユーザー指示。
    build_community_history.py --check が止める）。
  ・自動で足される催し（桃花台を考える会・東部の地域協議会・東部の都市計画の日程。data-auto）は実行時に
    描かれるもので辞書キーを持たないため、対象外。

使い方:
  python3 .github/scripts/build_event_pages.py          # 生成・更新
  python3 .github/scripts/build_event_pages.py --check  # 古ければ exit 1（auto_gates.py check 13）

生成物は手編集しないこと。
"""
import glob
import html as htmlmod
import json
import os
import re
import sitemap_txt
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_site_maps as site_maps  # noqa: E402

SITE = "https://komaki-east-school-reorg.github.io/"
OUT_DIR = "events"
VENUES = site_maps.by("events")
JA = json.loads(site_maps.read("data/i18n/ja.json"))
SITE_NAME = "小牧市東部（篠岡地区）学校再編ナビ"
HREFLANG = [("ja", ""), ("en", "en"), ("pt-BR", "pt"), ("vi", "vi"), ("tl", "tl"), ("es", "es"),
            ("zh-Hans", "zh"), ("id", "id"), ("ko", "ko"), ("ne", "ne"), ("tr", "tr"), ("my", "my"),
            ("ur", "ur"), ("th", "th"),
            ("x-default", "")]

# 予定の閉じタグは、開きタグと同じ字下げの </div>（中の event-date / event-desc の
# </div> と取り違えないため）。
ITEM_RE = re.compile(
    r'^(?P<indent>[ \t]*)(?P<open><div class="event-item(?P<cls>[^"]*)"(?P<attrs>[^>]*)>)'
    r'(?P<body>.*?)\n(?P=indent)</div>',
    re.S | re.M)


def plain(s):
    s = re.sub(r"<br\s*/?>", " ", s)
    s = re.sub(r"<[^>]+>", "", s)
    return re.sub(r"\s+", " ", htmlmod.unescape(s)).strip()


def items_of(sched):
    out = []
    for m in ITEM_RE.finditer(sched):
        attrs, body = m.group("attrs"), m.group("body")
        if "data-auto" in attrs:
            continue
        st = re.search(r'data-start="([\d-]+)"', attrs)
        dk = re.search(r'data-i18n(?:-html)?="sched_date(\d+)"', body)
        if not st or not dk:
            continue
        n = dk.group(1)
        ed = re.search(r'data-event-date="([\d-]+)"', attrs)
        date_ja = re.search(r'data-i18n="sched_date' + n + r'"[^>]*>(.*?)</div>', body, re.S)
        desc_ja = re.search(r'data-i18n-html="sched_desc' + n + r'"[^>]*>(.*?)</div>', body, re.S)
        desc_html = desc_ja.group(1).strip() if desc_ja else ""
        strong = re.search(r"<strong>(.*?)</strong>", desc_html, re.S)
        title = plain(strong.group(1)) if strong else plain(desc_html).split("（")[0][:40]
        out.append({
            "m": m, "n": n, "start": st.group(1),
            "end": ed.group(1) if ed else "",
            "cls": m.group("cls").strip(),
            "id": f"{st.group(1)}-{n}",
            "community": "data-community" in attrs,   # 地域の取組（終わるとスケジュールの画面から隠れる）
            "date_ja": plain(date_ja.group(1)) if date_ja else "",
            "date_html": date_ja.group(1).strip() if date_ja else "",
            "desc_html": desc_html,
            "title": title,
            "desc_plain": plain(desc_html),
        })
    return out


def flat_events():
    with open("data/events.json", encoding="utf-8") as f:
        evs = json.load(f)["events"]
    out = []
    for k in sorted(evs):
        for i, e in enumerate(evs[k] if isinstance(evs[k], list) else [evs[k]]):
            out.append((k, i, e))
    return out


def match_event(it, flat):
    """予定1件に対応する events.json の (日付, 何件目) を返す。無ければ None。"""
    st, en = it["start"], it["end"] or it["start"]
    text = it["desc_plain"]

    def score(e):
        core = re.sub(r"（[^）]*）|\([^)]*\)", "", e.get("ja", "")).strip()
        for n in range(len(core), 1, -1):
            if any(core[i:i + n] in text for i in range(len(core) - n + 1)):
                return n
        return 0

    cands = [(k, i, e) for k, i, e in flat
             if st <= k <= en and (e.get("day") or e.get("start", k) == st or k == en)]
    best = None
    for k, i, e in cands:
        key = (score(e), k == st)   # 同点なら始まりの日の予定（バンブーと同じ期間の11/14のマルシェなど）
        if key[0] and (best is None or key > best[0]):
            best = (key, k, i)
    return (best[1], best[2]) if best else None


def chunk(sched, start_marker, end_marker):
    i = sched.index(start_marker)
    j = sched.index(end_marker, i)
    return sched[i:j]


def venue(it):
    """予定の題名（<strong>）の直後の（…）に書いてある会場名。無ければ空。"""
    h = it["desc_html"]
    k = h.find("</strong>")
    if k < 0:
        return ""
    m = re.match(r"\s*（([^（）]+)）", h[k + 9:])
    return plain(m.group(1)).split("、")[0].strip() if m else ""


def venue_map(it):
    """会場の略図（2026-12-29 ユーザー指示「地図が使えるところに地図を」）。会場は data/site_maps.json の venues にある所だけ。
    題名の直後の（会場）か、地域の催しの説明の「〇〇で…」で決める。どれにも当たらなければ図を出さない（推測で印を付けない）。"""
    m, view, points = VENUES
    v, t = venue(it), it["desc_plain"][len(it["title"]):]
    hit = None
    if v:
        hit = next((x for x in m["venues"] if v.startswith(x["has"])), None)
    elif it["community"]:
        c = [(r.start(), i) for i, x in enumerate(m["venues"]) for r in re.finditer(re.escape(x["has"]) + r"[^。]{0,40}?(?:で|です)", t)]
        hit = m["venues"][min(c)[1]] if c else None
    if not hit:
        return ""
    fig = dict(m, groups=[dict(m["groups"][0], pts=[hit])])
    return "\n".join(site_maps.figure(fig, view, JA, points)) + "\n"


def event_ld(it, url):
    """Event の構造化データ（2026-11-07、日次アイデア 10/12 の案）。
    日付の決まった予定（events.json の "day": true）で、会場名が本文に書いてあるものだけ。
    主催者（organizer）は書かない — 当サイトが主催者や公式の案内に見えないように。
    会場は小牧市内の公表された施設名だけを書き、住所を作らない（市町村まで）。"""
    loc = venue(it)
    if not it.get("day") or not loc:
        return ""
    ld = {
        "@context": "https://schema.org",
        "@type": "Event",
        "name": it["title"],
        "startDate": it["start"],
        "endDate": it.get("until") or it["end"] or it["start"],
        "eventAttendanceMode": "https://schema.org/OfflineEventAttendanceMode",
        "eventStatus": "https://schema.org/EventScheduled",
        "location": {"@type": "Place", "name": loc,
                     "address": {"@type": "PostalAddress", "addressLocality": "小牧市",
                                 "addressRegion": "愛知県", "addressCountry": "JP"}},
        "description": it["desc_plain"][:200],
        "url": url,
        "inLanguage": "ja",
    }
    body = json.dumps(ld, ensure_ascii=False, indent=2).replace("</", "<\\/")
    return '  <script type="application/ld+json">\n' + body + "\n  </script>\n"


def page(it, prev, nxt, header, share, footer):
    url = f"{SITE}{OUT_DIR}/{it['id']}.html"
    t = f"{it['title']}（{it['date_ja']}） – {SITE_NAME}"
    d = it["desc_plain"][:150]
    alt = "\n".join(
        f'  <link rel="alternate" hreflang="{hl}" href="{url}{"?lang=" + c if c else ""}">' for hl, c in HREFLANG)
    end_attr = f' data-event-date="{it["end"]}"' if it["end"] else ""
    if it.get("ev"):
        end_attr += f' data-ev="{it["ev"]}"'
    cls = (" " + it["cls"]) if it["cls"] else ""
    # 地域の催しは終わってもページを残す（2026-12-14 ユーザー指示）。終わったあとの断りと戻り先は、
    # 見る人の今日の日付で js/main.js の EVENT PAGE が出す（ここで日付を見ると毎日作り直しになる）
    over = back = ""
    if it["community"]:
        over = (f'      <p class="event-page-over" data-over="{it["end"] or it["start"]}" hidden data-i18n="event_page_over">'
                'この催しの日程は終わりました。下は、載せたときの案内を記録として残したものです。</p>\n')
        back = ('      <p class="event-back-past" hidden><a class="card-link" href="community.html#past-events" '
                'data-i18n="event_page_back_past">これまでの地域の催しを見る →</a></p>\n')

    def nav(x, key, label):
        if not x:
            return ""
        return (f'        <a class="event-nav-{key}" href="{OUT_DIR}/{x["id"]}.html">'
                f'<span class="event-nav-label" data-i18n="event_{key}">{label}</span>'
                f'<span class="event-nav-date" data-i18n="sched_date{x["n"]}">{htmlmod.escape(x["date_ja"])}</span></a>\n')

    return f'''<!DOCTYPE html>
<html lang="ja" data-page="event">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <!-- 自動生成（.github/scripts/build_event_pages.py）。手編集しないこと。
       元は schedule.html の予定（sched_date{it['n']} / sched_desc{it['n']}）。
       events/ の下にあるので、css・js・data・リンクは <base href="/"> でサイトの根から解決する。 -->
  <base href="/">
  <title>{htmlmod.escape(t)}</title>
  <meta name="description" content="{htmlmod.escape(d)}">
  <meta name="robots" content="max-snippet:-1, max-image-preview:large">
  <meta property="og:type" content="article">
  <meta property="og:site_name" content="{SITE_NAME}｜こどもまんなかで、まちつく。桃花台エリアの非公式・地域情報メディア">
  <meta property="og:title" content="{htmlmod.escape(t)}">
  <meta property="og:description" content="{htmlmod.escape(d)}">
  <meta property="og:url" content="{url}">
  <meta property="og:image" content="{SITE}img/og-image.png?v=20261230">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="黒板のデザインに「小牧市東部（篠岡地区）学校再編ナビ」と書かれたタイトル画像">
  <meta property="og:locale" content="ja_JP">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="{htmlmod.escape(t)}">
  <meta name="twitter:description" content="{htmlmod.escape(d)}">
  <meta name="twitter:image" content="{SITE}img/og-image.png?v=20261230">
  <meta name="twitter:image:alt" content="黒板のデザインに「小牧市東部（篠岡地区）学校再編ナビ」と書かれたタイトル画像">
  <link rel="icon" href="favicon.svg" type="image/svg+xml">
  <link rel="manifest" href="manifest.ja.webmanifest">
  <link rel="apple-touch-icon" href="img/icon-180.png">
  <meta name="theme-color" content="#1b3826">
  <meta name="apple-mobile-web-app-title" content="学校再編ナビ">
  <link rel="stylesheet" href="css/style.css">
  <noscript><style>html:not(.i18n-ready) body {{ opacity: 1; }}</style></noscript>
  <link rel="alternate" type="application/atom+xml" title="{SITE_NAME}｜最新の動き" href="{SITE}feed.xml">
  <link rel="canonical" href="{url}">
{alt}
{event_ld(it, url)}</head>
<body>

{header}<main>

  <section class="page-hero">
    <div class="container">
      <div class="breadcrumb"><a href="index.html" data-i18n="nav_home">ホーム</a> <span>›</span> <a href="schedule.html" data-i18n="nav_schedule">スケジュール</a> <span>›</span> <span data-i18n="sched_date{it['n']}">{htmlmod.escape(it['date_ja'])}</span></div>
      <img class="page-hero-ill" src="img/illust/calendar.svg" alt="" width="160" height="120" decoding="async">
      <h1 class="event-h1">{htmlmod.escape(it['title'])}</h1>
      <p class="event-h1-date" data-i18n="sched_date{it['n']}">{htmlmod.escape(it['date_ja'])}</p>
    </div>
  </section>

  <section class="section">
    <div class="container" style="max-width:760px;">
{over}      <div class="event-list event-single">
        <div class="event-item{cls}" data-start="{it['start']}"{end_attr} id="ev-{it['id']}">
          <div class="event-date" data-i18n="sched_date{it['n']}">{it['date_html']}</div>
          <div class="event-desc" data-i18n-html="sched_desc{it['n']}">{it['desc_html']}</div>
        </div>
      </div>
{venue_map(it)}      <p class="event-page-note" data-i18n="event_page_note">日時や内容は変わることがあります。最新の情報はスケジュールのページと小牧市の公式情報でご確認ください。</p>
      <p class="event-back"><a class="card-link" href="schedule.html#ev-{it['id']}" data-i18n="event_page_back">スケジュールの一覧で見る →</a></p>
{back}      <div class="event-nav">
{nav(prev, "prev", "前の予定")}{nav(nxt, "next", "次の予定")}      </div>
    </div>
  </section>

{share}</main>
{footer}'''


def permalink(it):
    return (f'<a class="event-permalink" href="{OUT_DIR}/{it["id"]}.html" '
            f'data-i18n-aria="event_permalink" aria-label="この予定のページ"></a>')


def build():
    with open("schedule.html", encoding="utf-8") as f:
        sched = f.read()
    items = items_of(sched)
    flat = flat_events()
    for it in items:
        m = match_event(it, flat)
        it["ev"] = f"{m[0]}|{m[1]}" if m else ""
        e = next((e for k, i, e in flat if m and (k, i) == m), None) or {}
        it["day"] = bool(e.get("day"))
        it["until"] = e.get("until", "")
    header = chunk(sched, '<div class="notice-banner"', "<main>")
    share = chunk(sched, '  <section class="section share"', "</main>")
    footer = sched[sched.index("<footer>"):]

    # 1) schedule.html に id と固有ページへのリンクを書き込む（冪等）
    new_sched = []
    pos = 0
    for it in items:
        m = it["m"]
        new_sched.append(sched[pos:m.start("open")])
        op = m.group("open")
        op = re.sub(r'\s+(id|data-ev)="[^"]*"', "", op)
        op = op[:-1] + f' id="ev-{it["id"]}"' + (f' data-ev="{it["ev"]}"' if it["ev"] else "") + ">"
        body = re.sub(r'\n[ \t]*<a class="event-permalink"[^>]*></a>', "", m.group("body"))
        indent = m.group("indent")
        body = body + f"\n{indent}  {permalink(it)}"
        new_sched.append(op + body + "\n" + indent + "</div>")
        pos = m.end()
    new_sched.append(sched[pos:])
    new_sched = "".join(new_sched)

    # 2) 予定ごとのページ（並びは開始日の順。前後の予定へのリンクに使う）
    order = sorted(items, key=lambda x: (x["start"], int(x["n"])))
    pages = {}
    for i, it in enumerate(order):
        prev = order[i - 1] if i > 0 else None
        nxt = order[i + 1] if i + 1 < len(order) else None
        pages[f"{OUT_DIR}/{it['id']}.html"] = page(it, prev, nxt, header, share, footer)

    # 3) sitemap.xml の EVENTS ブロック
    with open("sitemap.xml", encoding="utf-8") as f:
        sm = f.read()
    urls = []
    for it in order:
        u = f"{SITE}{OUT_DIR}/{it['id']}.html"
        links = "\n".join(
            f'    <xhtml:link rel="alternate" hreflang="{hl}" href="{u}{"?lang=" + c if c else ""}"/>'
            for hl, c in HREFLANG)
        urls.append(f"  <url>\n    <loc>{u}</loc>\n{links}\n  </url>")
    block = ("  <!-- EVENTS:BEGIN 予定ごとの固有ページ。build_event_pages.py が生成する。手編集しないこと -->\n"
             + "\n".join(urls) + "\n  <!-- EVENTS:END -->\n")
    if "<!-- EVENTS:BEGIN" in sm:
        sm = re.sub(r"  <!-- EVENTS:BEGIN.*?<!-- EVENTS:END -->\n", lambda _: block, sm, flags=re.S)
    else:
        sm = sm.replace("</urlset>", block + "</urlset>")
    return new_sched, pages, sm


def main():
    check = "--check" in sys.argv
    new_sched, pages, sm = build()
    changed = []

    def put(path, text):
        old = open(path, encoding="utf-8").read() if os.path.exists(path) else None
        if old != text:
            changed.append(path)
            if not check:
                os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
                with open(path, "w", encoding="utf-8") as f:
                    f.write(text)

    put("schedule.html", new_sched)
    for p, t in pages.items():
        put(p, t)
    put("sitemap.xml", sm)
    put(sitemap_txt.OUT, sitemap_txt.render(sm))
    stale = sorted(set(glob.glob(f"{OUT_DIR}/*.html")) - set(pages))
    for p in stale:
        changed.append(p + "（削除）")
        if not check:
            os.remove(p)

    if check:
        if changed:
            for c in changed[:10]:
                print(f"NG: 予定ページが古い/未生成: {c}")
            print("→ python3 .github/scripts/build_event_pages.py を実行してコミットすること")
            sys.exit(1)
        print(f"OK: 予定ページは最新（{len(pages)}件）")
        return
    print(f"予定ページ {len(pages)} 件。更新: {len(changed)} ファイル")


if __name__ == "__main__":
    main()
