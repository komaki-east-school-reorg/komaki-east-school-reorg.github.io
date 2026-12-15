#!/usr/bin/env python3
"""各ページの <head> に、構造化データ（JSON-LD）を静的にも書く（2026-11-24 ユーザー指示
「サイト内全部の各ページで SEO および生成AIからのアクセスに対応を強化」）。

WebPage・BreadcrumbList・FAQPage は js/i18n.js が実行時に表示言語で組み立てているが、
生成AIのクローラ（GPTBot・ClaudeBot・PerplexityBot など）の多くは JavaScript を実行しないため、
それだけでは見えない。そこで日本語（canonical）の同じ内容を HTML にも書いておく。
i18n.js は同じ id（webpage-jsonld / breadcrumb-jsonld / faq-jsonld）の要素を getElementById で
見つけて中身を上書きする（こどもむけ・noindex では消す）ので、二重にはならない。

  WebPage        ：全ページ（404・voices を除く）。<title>・meta description・canonical から。
                   publisher は書かない（公式に見せないため。index.html の WebSite と同じ方針）。
  BreadcrumbList ：.breadcrumb のあるページ。静的な日本語の文字から。
  WebApplication／Quiz／ItemList：pubcom.html／quiz.html／map.html（再編後の4校）・schedule.html（予定ページ）だけ
                 （tool_jsonld、id は app-jsonld。2026-12-15）。予定ページ（events/）を作り直したら回す。
  FAQPage        ：faq.html だけ。data/i18n/ja.json の faq_q<N> / faq_a<N> の連番から（最初の欠番で止まる）。

書く場所は各ページの <!-- SEO:BEGIN … --> 〜 <!-- SEO:END --> の間だけ（無ければ </head> の直前に作る）。
手で直さないこと。出力は入力だけで決まる（--check のため。日付も入れない —
dateModified は main.js の PAGE RECENT が実行時に入れる）。

使い方:  python3 .github/scripts/build_static_seo.py          # 書き出す
         python3 .github/scripts/build_static_seo.py --check  # 古ければ exit 1（auto_gates.py check 31）
タイトル・説明文・パンくず・Q&A（faq_q* / faq_a*）を変えたら実行すること。
"""
import glob
import html
import json
import re
import sys
from html.parser import HTMLParser

SKIP = {"404.html", "voices.html"}
BEGIN = "<!-- SEO:BEGIN（build_static_seo.py が生成。手で直さない） -->"
END = "<!-- SEO:END -->"
BLOCK_RE = re.compile(r"[ \t]*<!-- SEO:BEGIN.*?<!-- SEO:END -->\n?", re.S)


def strip_tags(s):
    s = re.sub(r"<[^>]+>", " ", str(s))
    return re.sub(r"\s+", " ", html.unescape(s)).strip()


def meta(src, attr, name):
    m = re.search(r'<meta\s+%s="%s"\s+content="([^"]*)"' % (attr, re.escape(name)), src)
    return html.unescape(m.group(1)) if m else None


class Crumbs(HTMLParser):
    """最初の div.breadcrumb の中の a（href と文字）と、最後の子 span の文字を拾う。"""

    def __init__(self):
        super().__init__()
        self.depth = 0          # breadcrumb の中の div の深さ（0 = 外）
        self.done = False
        self.items = []         # [href or None, text]
        self.cur = None

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if self.done:
            return
        if self.depth == 0:
            if tag == "div" and "breadcrumb" in (a.get("class") or "").split():
                self.depth = 1
            return
        if tag == "div":
            self.depth += 1
        elif tag == "a":
            self.cur = [a.get("href") or "", ""]
        elif tag == "span" and self.cur is None:
            self.cur = [None, ""]

    def handle_endtag(self, tag):
        if self.depth == 0 or self.done:
            return
        if tag in ("a", "span") and self.cur is not None:
            self.items.append(self.cur)
            self.cur = None
        elif tag == "div":
            self.depth -= 1
            if self.depth == 0:
                self.done = True

    def handle_data(self, data):
        if self.cur is not None:
            self.cur[1] += data


def breadcrumb(src, origin, canonical):
    p = Crumbs()
    p.feed(src)
    links = [(h, re.sub(r"\s+", " ", t).strip()) for h, t in p.items if h]
    spans = [re.sub(r"\s+", " ", t).strip() for h, t in p.items if h is None]
    spans = [s for s in spans if s and s != "›"]
    if not links or not spans:
        return None
    items = []
    for href, text in links:
        url = origin + ("" if href == "index.html" else re.sub(r"^\.?/", "", href))
        items.append((text, url))
    items.append((spans[-1], canonical))
    return {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "itemListElement": [
            {"@type": "ListItem", "position": i + 1, "name": n, "item": u}
            for i, (n, u) in enumerate(items)
        ],
    }


def faq_items(ja):
    out = []
    i = 1
    while ja.get(f"faq_q{i}") is not None and ja.get(f"faq_a{i}") is not None:
        q, a = strip_tags(ja[f"faq_q{i}"]), strip_tags(ja[f"faq_a{i}"])
        if q and a:
            out.append({"@type": "Question", "name": q,
                        "acceptedAnswer": {"@type": "Answer", "text": a}})
        i += 1
    return out


def map_jsonld(ja, canonical, origin, site_name):
    """map.html：再編後の4校（2026-12-15 ユーザー指示で map・schedule にも広げた）。
    名前・統合元・使う校舎は、map.html に出ている辞書の文（school_tokadai_* / map_card_*_src / map_tl_*）だけ。
    住所・開校日など、ページに無いことは足さない。"""
    rows = [("east_elem", "map_tl_ef"), ("west_elem", "map_tl_wf"), ("east_jhs", "map_tl_ejf"), ("west_jhs", "map_tl_wjf")]
    items = []
    for i, (k, bld) in enumerate(rows, 1):
        name = strip_tags(ja.get(f"school_tokadai_{k}", ""))
        if not name:
            continue
        desc = "。".join(x for x in (strip_tags(ja.get(f"map_card_{k}_src", "")), strip_tags(ja.get(bld, "")) + "を使う" if ja.get(bld) else "") if x) + "。"
        items.append({"@type": "ListItem", "position": i, "item": {
            "@type": "School", "name": name, "description": desc,
            "containedInPlace": {"@type": "City", "name": "小牧市", "containedInPlace": {"@type": "State", "name": "愛知県"}}}})
    return {"@context": "https://schema.org", "@type": "ItemList",
            "name": strip_tags(ja.get("map_after_h2", "")) or "再編後の4校",
            "url": canonical + "#after", "numberOfItems": len(items), "itemListElement": items,
            "isPartOf": {"@type": "WebSite", "name": site_name, "url": origin}}


def schedule_jsonld(ja, canonical, origin, site_name):
    """schedule.html：予定ごとの固有ページ（events/*.html）の一覧。sitemap.xml の EVENTS ブロックと各ページの
    <title> から。今日の日付は使わない（check 31 が日によって落ちないように）。予定ページを作り直したら回す。"""
    try:
        with open("sitemap.xml", encoding="utf-8") as f:
            sm = f.read()
    except OSError:
        return None
    m = re.search(r"<!-- EVENTS:BEGIN.*?<!-- EVENTS:END", sm, re.S)
    locs = sorted(set(re.findall(r"<loc>([^<]+/events/[^<]+\.html)</loc>", m.group(0) if m else "")))
    items = []
    for loc in locs:
        path = loc[len(origin):]
        try:
            with open(path, encoding="utf-8") as f:
                t = re.search(r"<title>(.*?)</title>", f.read(), re.S)
        except OSError:
            continue
        if not t:
            continue
        name = re.sub(r"\s*–\s*小牧市東部（篠岡地区）学校再編ナビ.*$", "", html.unescape(t.group(1)).strip())
        items.append({"@type": "ListItem", "position": len(items) + 1, "url": loc, "name": name})
    if not items:
        return None
    return {"@context": "https://schema.org", "@type": "ItemList",
            "name": strip_tags(ja.get("schedule_events_h2", "")) or "主要イベント一覧",
            "url": canonical, "numberOfItems": len(items), "itemListElement": items,
            "isPartOf": {"@type": "WebSite", "name": site_name, "url": origin}}


def tool_jsonld(page, src, ja, canonical, origin, site_name, image):
    """ツールのページに、種類を伝える型（2026-12-15 ユーザー指示「パブコメジェネレータや東部たんけんクイズ
    単独でも検索エンジンや生成AIからのアクセスに掛かりやすく」）。
    pubcom.html＝WebApplication、quiz.html＝Quiz。id は app-jsonld（i18n.js は触らない）。
    publisher と評価（aggregateRating）は書かない — 公式に見せない・作り話の評価を書かない。
    文は辞書（ja / en）と <head> から取り、ここに文を書き足さない（辞書とずれないように）。"""
    if page == "map.html":
        return map_jsonld(ja, canonical, origin, site_name)
    if page == "schedule.html":
        return schedule_jsonld(ja, canonical, origin, site_name)
    if page not in ("pubcom.html", "quiz.html"):
        return None
    try:
        with open("data/i18n/en.json", encoding="utf-8") as f:
            en = json.load(f)
    except (OSError, ValueError):
        en = {}
    langs = [h for h in re.findall(r'<link rel="alternate" hreflang="([^"]+)"', src) if h != "x-default"]
    key = "pcg_h" if page == "pubcom.html" else "quiz_h"
    data = {
        "@context": "https://schema.org",
        "name": strip_tags(ja.get(key, "")),
        "alternateName": strip_tags(en.get(key, "")),
        "description": meta(src, "name", "description"),
        "url": canonical,
        "inLanguage": langs,
        "isAccessibleForFree": True,
        "isPartOf": {"@type": "WebSite", "name": site_name, "url": origin},
        "image": image,
    }
    if page == "pubcom.html":
        data.update({
            "@type": "WebApplication",
            "applicationCategory": "UtilitiesApplication",
            "operatingSystem": "Web ブラウザ（JavaScript）",
            "offers": {"@type": "Offer", "price": "0", "priceCurrency": "JPY"},
            "featureList": [strip_tags(ja[k]) for k in ("pcg_about_li1", "pcg_about_li2", "pcg_about_li4") if ja.get(k)],
            "about": [{"@type": "Thing", "name": "パブリックコメント（意見公募手続）"},
                      {"@type": "City", "name": "小牧市", "containedInPlace": {"@type": "State", "name": "愛知県"}}],
        })
    else:
        try:
            with open("data/quiz/ja.json", encoding="utf-8") as f:
                ui = json.load(f).get("ui", {})
        except (OSError, ValueError):
            ui = {}
        themes = [re.sub(r"\d+（", "（", strip_tags(ui[k])) for k in sorted(ui) if re.fullmatch(r"th_[a-z]", k)]  # 「お店1（…）」の通し番号は外す
        data.update({
            "@type": "Quiz",
            "learningResourceType": "クイズ",
            "keywords": ", ".join(themes),
            "about": [{"@type": "Place", "name": n, "containedInPlace": {"@type": "City", "name": "小牧市"}}
                      for n in ("桃花台", "篠岡地区")],
        })
    return {k: v for k, v in data.items() if v not in ("", None, [])}


def script(id_, payload):
    body = json.dumps(payload, ensure_ascii=False, indent=2).replace("</", "<\\/")
    body = "\n".join("  " + line for line in body.splitlines())
    return f'  <script type="application/ld+json" id="{id_}">\n{body}\n  </script>'


def build(page, src, ja):
    title_m = re.search(r"<title>(.*?)</title>", src, re.S)
    canonical_m = re.search(r'<link rel="canonical" href="([^"]+)"', src)
    if not title_m or not canonical_m:
        return None
    canonical = canonical_m.group(1)
    origin = re.match(r"https://[^/]+/", canonical).group(0)
    site_name = meta(src, "property", "og:site_name")
    webpage = {
        "@context": "https://schema.org",
        "@type": "WebPage",
        "name": html.unescape(title_m.group(1).strip()),
        "description": meta(src, "name", "description"),
        "url": canonical,
        "inLanguage": "ja",
        "isPartOf": {"@type": "WebSite", "name": site_name, "url": origin},
    }
    image = meta(src, "property", "og:image")
    if image:
        webpage["primaryImageOfPage"] = {"@type": "ImageObject", "url": image}
    parts = [script("webpage-jsonld", {k: v for k, v in webpage.items() if v})]
    bc = breadcrumb(src, origin, canonical)
    if bc:
        parts.append(script("breadcrumb-jsonld", bc))
    if page == "faq.html":
        items = faq_items(ja)
        if items:
            parts.append(script("faq-jsonld", {
                "@context": "https://schema.org", "@type": "FAQPage",
                "inLanguage": "ja", "mainEntity": items}))
    app = tool_jsonld(page, src, ja, canonical, origin, site_name, image)
    if app:
        parts.append(script("app-jsonld", app))
    return "  " + BEGIN + "\n" + "\n".join(parts) + "\n  " + END + "\n"


def render(page, src, ja):
    block = build(page, src, ja)
    base = BLOCK_RE.sub("", src)
    if block is None:
        return base
    return base.replace("</head>", block + "</head>", 1)


def main():
    check = "--check" in sys.argv
    with open("data/i18n/ja.json", encoding="utf-8") as f:
        ja = json.load(f)
    stale = []
    for page in sorted(glob.glob("*.html")):
        if page in SKIP:
            continue
        with open(page, encoding="utf-8") as f:
            src = f.read()
        new = render(page, src, ja)
        if new != src:
            stale.append(page)
            if not check:
                with open(page, "w", encoding="utf-8") as f:
                    f.write(new)
    if check:
        if stale:
            print("静的な構造化データが古い: " + ", ".join(stale))
            sys.exit(1)
        print("静的な構造化データは最新")
    else:
        print(f"書き出し: {len(stale)} ページ")


if __name__ == "__main__":
    main()
