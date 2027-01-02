#!/usr/bin/env python3
"""鮮度の台帳（data/freshness.json）：どの節を、何をもとに、だれが、いつまでに確かめるか。2026-12-29。

台帳の1件：{"by": "auto"|"hand"|"record", "days": 確かめる間隔, "basis": 何をもとに, "checked": 最後に確かめた日 or null, "who": "人"|"AI"}
  auto   … 自動で新しくなる節（止まったことは check_fetch_health.py などが知らせる）。ここでは期限を見ない
  hand   … 人か総点検（site-review.yml）が確かめる節。checked（null なら台帳の start）から days を過ぎたら古い
  record … 終わった出来事・昔の記録・使い方の説明。期限を見ない

使い方：
  python3 .github/scripts/freshness.py            点検（登録の無い節・消えた節・期限を過ぎた節。あれば終了コード 3）
  python3 .github/scripts/freshness.py --next     次に総点検するページの名前（期限の近い節が多いページ。12週は同じページを選ばない）
  python3 .github/scripts/freshness.py --text ページ   総点検の AI に渡す、そのページの節ごとの本文（日本語）
"""
import datetime
import glob
import html
import json
import re
import sys

BOOK = "data/freshness.json"
SKIP = {"404", "voices"}
H2 = re.compile(r'<h2[^>]*class="section-title[^"]*"[^>]*>', re.S)


def today():
    return datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=9))).date()


def load():
    with open(BOOK, encoding="utf-8") as f:
        return json.load(f)


def save(book):
    with open(BOOK, "w", encoding="utf-8") as f:
        json.dump(book, f, ensure_ascii=False, indent=1)
        f.write("\n")


def sections():
    """{ページ: {見出しのキー: 節の本文}}（画面に出る順）"""
    out = {}
    for p in sorted(glob.glob("*.html")):
        name = p[:-5]
        if name in SKIP:
            continue
        with open(p, encoding="utf-8") as f:
            t = f.read()
        m = t[t.find("<main"):t.find("</main>")]
        m = re.sub(r"<(script|style)\b.*?</\1>|<!--.*?-->", "", m, flags=re.S)
        hs = [(h.start(), re.search(r'data-i18n(?:-html)?="([^"]+)"', h[0])) for h in H2.finditer(m)]
        ends = [a for a, _ in hs[1:]] + [len(m)]
        out[name] = {k[1]: re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", m[a:e]))).strip()
                     for (a, k), e in zip(hs, ends) if k and not re.fullmatch(r"trend_[a-z_]+_h", k[1])}   # 「最近の動き」は話題が3件そろうと自動で出る節（trend-update.yml が毎週さがす）
    return out


def due(book, it):
    return datetime.date.fromisoformat(it.get("checked") or book["start"]) + datetime.timedelta(days=it["days"])


def problems(book=None):
    book = book or load()
    out, secs, now = [], sections(), today()
    for p, ks in secs.items():
        reg = book["pages"].get(p, {})
        out += [f"{p}.html の節 {k}: 台帳に無い（data/freshness.json に、何をもとに・だれが・何日ごとに確かめるかを足す）" for k in ks if k not in reg]
        out += [f"{p}.html の節 {k}: もう無い節が台帳に残っている" for k in reg if k not in ks]
        for k, it in reg.items():
            if it["by"] not in ("auto", "hand", "record"):
                out.append(f"{p}.html の節 {k}: by が auto / hand / record でない")
            elif it["by"] == "hand" and k in ks and due(book, it) < now:
                out.append(f"{p}.html の節 {k}: {it['days']}日ごとに確かめる期限を過ぎた（最後 {it.get('checked') or '未確認'}。もと：{it['basis']}）")
    out += [f"台帳のページ {p}.html が無い" for p in book["pages"] if p not in secs]
    return out


def next_page(book):
    now, seen = today(), book.get("reviewed", {})
    cand = []
    for p, reg in book["pages"].items():
        hand = [it for it in reg.values() if it["by"] == "hand"]
        if not hand or (p in seen and (now - datetime.date.fromisoformat(seen[p])).days < 84):
            continue
        cand.append((min(due(book, it) for it in hand), seen.get(p, ""), p))
    return min(cand)[2] if cand else ""


def main():
    a = sys.argv[1:]
    if a[:1] == ["--next"]:
        print(next_page(load()))
        return 0
    if a[:1] == ["--text"]:
        reg = load()["pages"][a[1]]
        for k, t in sections()[a[1]].items():
            if reg.get(k, {}).get("by") == "hand":
                print(f"## {k}\nもとにしているもの：{reg[k]['basis']}\n{t}\n")
        return 0
    bad = problems()
    print("\n".join(bad) or "OK")
    return 3 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
