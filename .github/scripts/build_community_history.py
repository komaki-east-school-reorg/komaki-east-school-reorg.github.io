#!/usr/bin/env python3
"""これまでの地域の催しの記録を data/community_history.json に積み上げる（2026-12-14 ユーザー指示
「今までの地域の催しのページの履歴を残しておいてください」）。

終わった催しは「地域の取組」とスケジュールの画面から隠れ、市の案内から自動で載る地域協議会の催しは、
市が案内を下げると記録ごと消える。ここに1件ずつ書きとめ、community.html#past-events に出す。

  ・手書きの予定（schedule.html の data-community）… 個別ページ events/<開始日>-<N>.html へリンクする。
    名前は data/events.json の14言語のラベル（末尾の（住民有志）などのマークは外して badge にする）
  ・自動で載る催し（data/community_events.json の東部の催し、data/tobu_actions.json の桃花台を考える会の催し）
    … 個別ページが無く、市のページも消えるので、リンクは持たず日時と会場だけ。手書きの予定に同じ催しが
    あれば足さない。訳は data/headline_i18n.json（headline_i18n.py がこの記録の題名と会場も残す）
  ・載った時点で記録し、画面には終わってから出す（催しの日より前に市の案内が消えることがあるため）
  ・【一度載せたものは消さない】。元のデータから消えても残す。直ったとき（日時・会場）は書きかえる

市のサーバへは行かない。build_community_events.py・build_tobu_actions.py の【あと】に走らせる。

使い方:
  python3 .github/scripts/build_community_history.py          # 記録する
  python3 .github/scripts/build_community_history.py --check  # 古い・消えた記録があれば exit 1（auto_gates.py check 13c）
"""
import datetime
import json
import os
import re
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_event_pages import flat_events, items_of, match_event  # noqa: E402

OUTPUT = "data/community_history.json"
LANGS = ("ja", "en", "pt", "vi", "tl", "es", "zh", "id", "ko", "ne", "tr", "my", "ur", "th")
ISO = re.compile(r"^\d{4}-\d{2}-\d{2}$")
TAG = re.compile(r"\s*[（(][^（()）]*[）)]\s*$")
# 予定名の末尾の（…）→ マーク（js/main.js の COMMUNITY ACTIONS と同じ名前）
BADGE = {"住民有志": "citizen", "地域協議会": "council", "市民文化財団": "foundation",
         "神社・仏閣": "temple", "児童館": "facility"}
DESCRIPTION = ("これまでの地域の催しの記録（自動生成・手編集不可）。.github/scripts/build_community_history.py が "
               "schedule.html の data-community の予定と、自動で載る東部の地域協議会・桃花台を考える会の催しを書きとめる。"
               "一度載せたものは消さない（2026-12-14 ユーザー指示）。community.html#past-events が、終わったものだけを新しい順に出す。"
               "page は個別ページ、names は events.json の言語別の名前。page の無いものは市の案内から自動で載った催しで、"
               "訳は headline_i18n.json。")


def load(path, default):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return default


def short(title):
    """先頭の「◯◯地域協議会 」を外した題名（js/main.js の KomakiTokadaiEvents.names と同じ）。"""
    return re.sub(r"^\S*地域協議会\s+", "", title)


def hand_items():
    with open("schedule.html", encoding="utf-8") as f:
        sched = f.read()
    flat = flat_events()
    by = {(k, i): e for k, i, e in flat}
    out = []
    for it in items_of(sched):
        if "data-community" not in it["m"].group("attrs"):
            continue
        m = match_event(it, flat)
        ev = by.get(m) or {}
        ja = ev.get("ja") or it["title"]
        tag = re.search(r"[（(]([^（()）]*)[）)]\s*$", ja)
        x = {"key": f"sched:{it['n']}", "title": TAG.sub("", ja), "badge": BADGE.get(tag.group(1) if tag else "", "citizen"),
             "start": it["start"], "date": it["end"] or it["start"], "page": f"events/{it['id']}.html"}
        names = {l: TAG.sub("", ev[l]) for l in LANGS if ev.get(l)}
        if names:
            x["names"] = names
        out.append(x)
    return out


def auto_items():
    out = []
    for e in load("data/community_events.json", {}).get("events", []):
        if e.get("shinooka") and ISO.match(e.get("date") or ""):
            out.append({"key": e.get("url") or e["title"], "title": e["title"], "badge": "council",
                        "start": e["date"], "date": e["date"], "when": e.get("when") or "", "place": e.get("place") or ""})
    for t in load("data/tobu_actions.json", {}).get("items", []):
        if t.get("organizer") and t.get("kind") == "event" and ISO.match(t.get("date") or ""):
            out.append({"key": t.get("url") or t["title"], "title": t["title"], "badge": "citizen",
                        "start": t["date"], "date": t["date"], "when": t.get("date_note") or "", "place": t.get("place") or ""})
    return out


def merge(old, today):
    hand = {x["key"]: x for x in hand_items()}
    items = list(hand.values()) + [x for x in old if x.get("page") and x["key"] not in hand]

    def is_hand(a):
        return any(h["start"] <= a["date"] <= h["date"] and h["title"] in (a["title"], short(a["title"]))
                   for h in items if h.get("page"))

    autos = [dict(x) for x in old if not x.get("page")]
    for a in auto_items():
        # 同じ案内なら書きかえる。前の回が終わったあとに同じページが次の回に使われたら、別の記録にする
        same = next((x for x in autos if x["key"].split("|")[0] == a["key"]
                     and (x["date"] == a["date"] or x["date"] >= today)), None)
        if same:
            key = same["key"]
            same.clear()
            same.update(a, key=key)
        else:
            if any(x["key"].split("|")[0] == a["key"] for x in autos):
                a["key"] += "|" + a["date"]
            autos.append(a)
    items += [a for a in autos if not is_hand(a)]
    items.sort(key=lambda x: (x["start"], x["date"], x["key"]))
    return items


def render(items):
    return json.dumps({"description": DESCRIPTION, "items": items}, ensure_ascii=False, indent=1) + "\n"


def lost(items, sched):
    """消えてはいけないものが消えていないか。コミット済みの記録・個別ページ・スケジュールの項目を見る。"""
    out = []
    keys = {x["key"] for x in items}
    pages = [x for x in items if x.get("page")]
    for x in pages:
        n = x["key"].split(":")[1]
        if not os.path.isfile(x["page"]):
            out.append(f"「{x['title']}」の個別ページ {x['page']} が無い")
        if f'data-i18n="sched_date{n}"' not in sched:
            out.append(f"「{x['title']}」（sched_date{n}）が schedule.html から消えた。終わっても消さない（画面では自動で隠れる）")
    try:
        prev = json.loads(subprocess.check_output(["git", "show", f"HEAD:{OUTPUT}"], stderr=subprocess.DEVNULL))["items"]
    except (subprocess.CalledProcessError, OSError, ValueError, KeyError):
        prev = []
    for x in prev:
        # 自動で載った催しが手書きの予定になったときは、手書きの記録に置きかわる
        if x["key"] not in keys and not any(p["start"] <= x["date"] <= p["date"] and p["title"] in (x["title"], short(x["title"]))
                                            for p in pages):
            out.append(f"「{x['title']}」（{x['date']}）の記録が消えた。一度載せた催しは消さない")
    return out


def main():
    now = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=9)))   # 日本時間（ランナーは UTC）
    old = load(OUTPUT, {}).get("items", [])
    items = merge(old, now.date().isoformat())
    text = render(items)
    cur = open(OUTPUT, encoding="utf-8").read() if os.path.exists(OUTPUT) else None
    if "--check" in sys.argv:
        with open("schedule.html", encoding="utf-8") as f:
            bad = lost(old, f.read())
        if cur != text:
            bad.append(f"{OUTPUT} が古い → python3 .github/scripts/build_community_history.py を実行してコミットすること")
        for b in bad:
            print("NG: " + b)
        if not bad:
            print(f"OK: 地域の催しの記録は最新（{len(items)}件）")
        return 1 if bad else 0
    if cur == text:
        print(f"変化なし: {OUTPUT}（{len(items)}件）")
        return 0
    with open(OUTPUT, "w", encoding="utf-8") as f:
        f.write(text)
    print(f"更新: {OUTPUT}（{len(items)}件）")
    return 0


if __name__ == "__main__":
    sys.exit(main())
