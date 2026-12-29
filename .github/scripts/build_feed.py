#!/usr/bin/env python3
"""「最新の動き」を Atom フィード（feed.xml）に書き出す（2026-10-11 ユーザー指示）。

RSS リーダーで地域の情報を追う人（他地域の保護者・記者・教育関係者）に、桃花台の新着を
手作業なしで届けるため。中身は、サイトが既に持っているデータだけ:

  ・市公式サイトのお知らせ       data/news.json
  ・東部の地域協議会の催し       data/community_events.json（shinooka: true のもの）
  ・東部まちづくりの動き         data/tobu_actions.json
  ・このサイトの更新履歴         data/site-updates.json（type が fix のものは除く）
  ・「今週の東部」（週に1件）    data/weekly.json（build_weekly.py が月曜に書き足す）

  ・リンクは**このサイトの該当コーナー**だけ。市の個別ページへは張らない（外部リンク規則と同じ。
    読者がサイトの説明を読まずに外へ抜けないようにするため — カットインと同じ考え方）。
  ・文面は日本語。見出しは「市が「…」のページを更新」のように、カットインと同じ一行にそろえる。
  ・出力は入力だけで決まる（実行時刻を入れない）。--check で古さを検査できるようにするため。

使い方:
  python3 .github/scripts/build_feed.py          # feed.xml を書き出す
  python3 .github/scripts/build_feed.py --check  # 古ければ exit 1（auto_gates.py check 14）

生成物（feed.xml）は手編集しないこと。
"""
import hashlib
import json
import os
import re
import sys
from xml.sax.saxutils import escape as _xml_escape

# XML 1.0 に書けない制御文字（取得した見出しに紛れると feed.xml 全体が読めなくなる）を落としてから書く
_XML_BAD = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]")


def escape(v):
    return _xml_escape(_XML_BAD.sub("", str(v)))

SITE = "https://komaki-east-school-reorg.github.io/"
OUT = "feed.xml"
TITLE = "小牧市東部（篠岡地区）学校再編ナビ｜最新の動き"
SUBTITLE = "こどもまんなかで、まちつく。桃花台エリアの非公式・地域情報メディア。市のお知らせ・地域の催し・東部まちづくり・サイトの更新を日本語でお届けします。"
MAX_ENTRIES = 40


def load(path):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return {}


def iso_of(s):
    """「2026年10月08日」または「2026-10-08」を ISO 日付に。読めなければ空。"""
    m = re.match(r"(\d{4})年(\d{1,2})月(\d{1,2})日", s or "")
    if m:
        return f"{m.group(1)}-{int(m.group(2)):02d}-{int(m.group(3)):02d}"
    m = re.match(r"(\d{4}-\d{2}-\d{2})", s or "")
    return m.group(1) if m else ""


def entry_id(*parts):
    h = hashlib.sha1("|".join(parts).encode("utf-8")).hexdigest()[:16]
    return f"tag:komaki-east-school-reorg.github.io,2026:{h}"


def weekly_text(w):
    """今週の東部：題名（はじめの予定と残りの数）と、本文（予定の一覧と前の週の新着の数）。"""
    import build_weekly as bw
    md = lambda s: f"{int(s[5:7])}月{int(s[8:10])}日"
    ev = [f"{bw.label(e['date'])}{'まで' if e.get('end') else ''}：{e['ja']}" for e in w["events"]]
    head = f"今週の東部（{md(w['start'])}〜{md(w['end'])}）"
    title = head + ("：" + w["events"][0]["ja"] + (f" ほか{len(ev) - 1}件" if len(ev) > 1 else "") if ev else "：日の決まった予定はありません")
    news = "先週の新着：" + "、".join(f"{n['ja']} {n['n']}件" for n in w["news"]) if w["news"] else ""
    return title, "\n".join(ev + ([news] if news else []))


def collect():
    out = []
    for it in load("data/news.json").get("items", []):
        d = iso_of(it.get("updated_at", ""))
        t = it.get("title", "")
        if d and t:
            out.append((d, f"市が「{t}」のページを更新", "市公式サイトのお知らせ", "index.html#news",
                        entry_id("news", d, t)))
    for it in load("data/community_events.json").get("events", []):
        if not it.get("shinooka"):
            continue
        d = iso_of(it.get("updated_at", ""))
        t = it.get("title", "")
        if d and t:
            when = f"（{it['when']}）" if it.get("when") else ""
            out.append((d, f"地域協議会の催し：{t}{when}", "地域協議会のイベント案内",
                        "community.html#council-events", entry_id("council", t, it.get("when", ""))))
    for it in load("data/tobu_actions.json").get("items", []):
        # 催し（kind: event）の date は「開催日」で、公表日ではない。未来の日付を更新日にすると
        # フィードの並びが壊れるので入れない（記録・紹介の行だけ）。
        if it.get("kind") == "event":
            continue
        d = iso_of(it.get("date", ""))
        t = it.get("title", "")
        if d and t:
            out.append((d, f"東部まちづくり：{t}", "東部まちづくりの動き",
                        "community.html#tobu-machi", entry_id("tobu", d, t)))
    for it in load("data/site-updates.json").get("updates", []):
        if it.get("type") == "fix":
            continue
        d = iso_of(it.get("date", ""))
        t = it.get("ja", "")
        if d and t:
            link = it.get("link", "")
            href = link if re.fullmatch(r"[a-z0-9-]+\.html(#[A-Za-z0-9_-]+)?", link or "") else "index.html#site-updates"
            out.append((d, t, "サイトの更新履歴", href, entry_id("site", d, t)))
    for w in load("data/weekly.json").get("weeks", []):
        t, body = weekly_text(w)
        out.append((w["start"], t, "今週の東部", "schedule.html", entry_id("weekly", w["start"]), body))
    # 新しい順。同じ日付の中は種類と題名で決まった順にして、出力を毎回同じにする。
    out.sort(key=lambda e: (e[0], e[2], e[1]), reverse=True)
    seen, uniq = set(), []
    for e in out:
        if e[4] in seen:
            continue
        seen.add(e[4])
        uniq.append(e)
    return uniq[:MAX_ENTRIES]


def build():
    entries = collect()
    updated = (entries[0][0] if entries else "2026-01-01") + "T00:00:00+09:00"
    lines = [
        '<?xml version="1.0" encoding="utf-8"?>',
        "<!-- 自動生成（.github/scripts/build_feed.py）。手編集しないこと。 -->",
        '<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="ja">',
        f"  <title>{escape(TITLE)}</title>",
        f"  <subtitle>{escape(SUBTITLE)}</subtitle>",
        f'  <link rel="self" type="application/atom+xml" href="{SITE}{OUT}"/>',
        f'  <link rel="alternate" type="text/html" href="{SITE}"/>',
        f"  <id>{SITE}</id>",
        f"  <updated>{updated}</updated>",
        "  <author><name>「これがまちつくサイトの解。」THE UNIT（住民有志・非公式）</name></author>",
        f"  <icon>{SITE}favicon.svg</icon>",
        "  <rights>このサイトは「これがまちつくサイトの解。」THE UNIT（住民有志）が運営しており、小牧市・教育委員会とは無関係です。</rights>",
    ]
    for d, title, cat, href, eid, *body in entries:
        lines += [
            "  <entry>",
            f"    <title>{escape(title)}</title>",
            f'    <link rel="alternate" type="text/html" href="{SITE}{href}"/>',
            f"    <id>{eid}</id>",
            f"    <updated>{d}T00:00:00+09:00</updated>",
            f'    <category term="{escape(cat)}"/>',
            f"    <summary>{escape(body[0] if body else cat + '｜' + title)}</summary>",
            "  </entry>",
        ]
    lines.append("</feed>")
    return "\n".join(lines) + "\n", len(entries)


def main():
    text, n = build()
    old = open(OUT, encoding="utf-8").read() if os.path.exists(OUT) else None
    if "--check" in sys.argv:
        if old != text:
            print("NG: feed.xml が古い → python3 .github/scripts/build_feed.py を実行してコミットすること")
            sys.exit(1)
        print(f"OK: feed.xml は最新（{n}件）")
        return
    if old != text:
        with open(OUT, "w", encoding="utf-8") as f:
            f.write(text)
    print(f"feed.xml: {n}件" + ("（更新）" if old != text else "（変更なし）"))


if __name__ == "__main__":
    main()
