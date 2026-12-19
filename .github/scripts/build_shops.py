#!/usr/bin/env python3
"""対象エリアの地図の「喫茶店・飲食店」が読む data/shops_map.json を作る（2026-12-19）。

元は data/shops.json（店の表。手で直す）。名前と町は、クイズと同じものを使う：
  名前 … data/quiz_facts.json の同じ id の事実。無い店（全国チェーンなど）は shops.json の name
  町   … data/quiz/<言語>.json の ui の pl_*、quiz_facts.json の towns、shops.json の towns
  quiz … その店のクイズへのリンクに使う問い（data/quiz_meta.json の spots）。答えが町や建物の名前の問いは、
         地図を見たあとだと答えが分かるので選ばない。そういう問いしか無い店はリンクを出さない
外部にはアクセスしない。 実行: python3 .github/scripts/build_shops.py [--check]
"""
import json
import os
import sys

LANGS = ["ja", "ja-kids", "en", "pt", "vi", "tl", "es", "zh", "id", "ko", "ne", "tr", "my", "ur", "th"]
OUT = "data/shops_map.json"


def load(p):
    with open(p, encoding="utf-8") as f:
        return json.load(f)


def build():
    src, facts, meta = load("data/shops.json"), load("data/quiz_facts.json"), load("data/quiz_meta.json")
    quiz = {l: load(f"data/quiz/{l}.json") for l in LANGS}
    fact = {x["id"]: x for x in facts["facts"]}
    towns = {}
    for t in dict.fromkeys(s["town"] for s in src["shops"]):
        towns[t] = {l: quiz[l]["ui"].get("pl_" + t) or (facts["towns"].get(t) or src["towns"].get(t) or {}).get(l) for l in LANGS}
    where = {v["ja"] for v in towns.values()} | {p["ja"] for p in src["places"].values()}
    pick = {}
    for q in quiz["ja"]["items"]:
        s = meta.get("spots", {}).get(q["id"])
        if s and s not in pick and not any(w in q["o"][0] for w in where):
            pick[s] = q["id"]
    shops = []
    for s in src["shops"]:
        name = s.get("name") or (fact.get(s["id"]) or {}).get("name")
        if not name:
            raise SystemExit(f"{s['id']}: 名前が無い（quiz_facts.json の事実か、shops.json の name）")
        # 英語と同じ名前は書かない（画面側で 表示言語 → 英語 → 日本語 の順に探す）
        o = {"id": s["id"], "kind": s["kind"], "town": s["town"], "pos": s["pos"],
             "name": {l: v for l, v in name.items() if l in ("ja", "en") or v != name.get("en")}}
        for l in ("ja-kids",):
            if o["name"].get(l) == name["ja"]:
                o["name"].pop(l)
        if s.get("place"):
            o["place"] = s["place"]
        if s["id"] in pick:
            o["quiz"] = pick[s["id"]]
        shops.append(o)
    doc = {"description": "自動生成（build_shops.py）。手で直さない。元は data/shops.json とクイズのデータ",
           "places": src["places"], "towns": towns, "shops": shops}
    return json.dumps(doc, ensure_ascii=False, indent=1) + "\n"


def main():
    new = build()
    old = open(OUT, encoding="utf-8").read() if os.path.exists(OUT) else ""
    if "--check" in sys.argv:
        if new != old:
            print(f"古い: {OUT}（build_shops.py を実行すること）")
            sys.exit(1)
        print("OK")
        return
    if new != old:
        with open(OUT, "w", encoding="utf-8") as f:
            f.write(new)
    print(f"{OUT}: {len(json.loads(new)['shops'])} 店")


if __name__ == "__main__":
    main()
