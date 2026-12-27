#!/usr/bin/env python3
"""「今週の東部」を週に1件だけ data/weekly.json に書き足す（2026-12-27、日次アイデア 12/26）。

購読している人（feed.xml）が、週に1回まとめて予定を見られるようにするため。AI は使わない。
  ・その週（月〜日）の予定 … build_calendar.py の merged_events()。日の決まった予定と、期間の終わり（締め切り）だけ。
    月単位の予定は、いつか分からないので入れない
  ・前の週に市などが更新した件数 … news.json・tobu_actions.json・community_events.json の日付から数える
fetch-news.yml が毎日 build_feed.py の前に走らせる。**一度書いた週は直さない**（読んだ人の手元の内容と
変わらないように）。予定も新着も無い週は書かない。build_feed.py はこのファイルだけを読むので、
feed.xml は今までどおり入力だけで決まる（auto_gates.py check 14）。

  python3 .github/scripts/build_weekly.py [--today=YYYY-MM-DD]
"""
import json
import os
import re
import sys
from datetime import date, datetime, timedelta, timezone

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_calendar as bc  # noqa: E402

OUT = "data/weekly.json"
SINCE = "2026-12-28"      # この週から始める
KEEP = 12                 # 残す週の数
WD = "月火水木金土日"
NEWS = (("市のお知らせ", "data/news.json", "items", ("updated_at",), lambda x: True),
        ("東部まちづくり", "data/tobu_actions.json", "items", ("date",), lambda x: x.get("kind") != "event"),
        ("地域協議会の催し", "data/community_events.json", "events", ("updated_at",), lambda x: x.get("shinooka")))


def iso_of(s):
    m = re.match(r"(\d{4})[年-](\d{1,2})[月-](\d{1,2})", s or "")
    return f"{int(m[1]):04d}-{int(m[2]):02d}-{int(m[3]):02d}" if m else ""


def label(iso):
    d = date.fromisoformat(iso)
    return f"{d.month}月{d.day}日（{WD[d.weekday()]}）"


def events_in(a, b):
    out = []
    for key, lst in sorted(bc.merged_events()[0].items()):
        for e in lst if isinstance(lst, list) else [lst]:
            if not e or not e.get("ja") or not bc.ISO.match(key):
                continue
            if e.get("day"):
                end = e.get("until") or key
                if key <= b and end >= a:
                    out.append({"date": max(key, a), "ja": e["ja"]})
            elif (e.get("span") or e.get("pubcom")) and a <= key <= b:
                out.append({"date": key, "ja": e["ja"], "end": True})
    out.sort(key=lambda x: x["date"])
    return out


def news_in(a, b):
    out = []
    for name, path, arr, keys, ok in NEWS:
        n = sum(1 for x in bc.load(path, {}).get(arr, []) if ok(x) and any(a <= iso_of(x.get(k, "")) <= b for k in keys))
        if n:
            out.append({"ja": name, "n": n})
    return out


def main():
    arg = next((x[8:] for x in sys.argv[1:] if x.startswith("--today=")), "")
    today = date.fromisoformat(arg) if arg else datetime.now(timezone(timedelta(hours=9))).date()
    mon = today - timedelta(days=today.weekday())
    a, b = mon.isoformat(), (mon + timedelta(days=6)).isoformat()
    doc = bc.load(OUT, {"weeks": []})
    if a < SINCE or any(w["start"] == a for w in doc["weeks"]):
        return print("今週の分は済み（または始まる前）")
    w = {"start": a, "end": b, "events": events_in(a, b),
         "news": news_in((mon - timedelta(days=7)).isoformat(), (mon - timedelta(days=1)).isoformat())}
    if not w["events"] and not w["news"]:
        return print("予定も新着も無い週なので書かない")
    doc = {"description": "自動生成（build_weekly.py）。フィードの「今週の東部」。一度書いた週は直さない",
           "weeks": sorted(doc["weeks"] + [w], key=lambda x: x["start"], reverse=True)[:KEEP]}
    with open(OUT, "w", encoding="utf-8", newline="\n") as f:
        json.dump(doc, f, ensure_ascii=False, indent=1)
        f.write("\n")
    print(f"{a} の週：予定 {len(w['events'])} 件・新着 {len(w['news'])} 種類")


if __name__ == "__main__":
    main()
