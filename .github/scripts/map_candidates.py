#!/usr/bin/env python3
"""月1回、OpenStreetMap と前回の記録を見くらべ、地図に載せる点の「足す・消す・直す」の候補を作る（map-info.yml）。

OpenStreetMap は誰でも書きかえられるので、自動では載せない。候補を Issue（🗺）で届け、運営者が載せるものに
チェックを入れて「掲載OK」の印を付けたときだけ、apply が台帳（data/map_points.json）に反映する。
喫茶店・飲食店は根拠のそろえ方がちがうので、知らせるだけ（data/shops.json を人が直す）。

使い方:  map_candidates.py find --out=body.md      # 取りに行き、候補があれば body.md を書く
         map_candidates.py apply body.md           # チェックの付いた候補だけを台帳へ
"""
import datetime
import json
import math
import re
import sys
import urllib.parse
import urllib.request

import build_map_points as M

SEEN = "data/live/_map_osm_seen.json"
API = "https://overpass-api.de/api/interpreter"
KIND = {"convenience": "conveni", "supermarket": "shop", "department_store": "shop", "mall": "shop", "kindergarten": "kinder", "childcare": "kinder", "school": "school",
        "university": "facility", "post_office": "facility", "police": "facility", "fire_station": "facility", "library": "facility", "community_centre": "facility",
        "place_of_worship": "worship", "park": "park", "playground": "park", "cafe": "food", "restaurant": "food", "fast_food": "food", "bakery": "food"}
LABEL = {"conveni": "コンビニ", "shop": "スーパー・商業施設", "kinder": "幼稚園・保育園・児童館", "school": "学校", "facility": "公共施設・大学",
         "worship": "神社・寺", "park": "公園・児童遊園", "food": "喫茶店・飲食店"}
NEAR = 120   # この距離（m）までは同じ場所とみなす


def dist(a, b):
    return math.hypot((a[0] - b[0]) * 91000, (a[1] - b[1]) * 111000)


def fetch(box):
    b = f"{box[1]},{box[0]},{box[3]},{box[2]}"
    q = "[out:json][timeout:50];(" + "".join(f'nwr["{k}"~"^({"|".join(v)})$"]({b});' for k, v in {
        "shop": ["convenience", "supermarket", "department_store", "mall", "bakery"], "leisure": ["park", "playground"],
        "amenity": [k for k in KIND if k not in ("convenience", "supermarket", "department_store", "mall", "bakery", "park", "playground")]}.items()) + ");out center tags;"
    req = urllib.request.Request(API, data=urllib.parse.urlencode({"data": q}).encode(), headers={"User-Agent": "map-check/1.0"})
    with urllib.request.urlopen(req, timeout=90) as r:
        els = json.loads(r.read())["elements"]
    out = {}
    for e in els:
        c, t = e.get("center") or e, e.get("tags", {})
        cat = KIND.get(t.get("shop")) or KIND.get(t.get("amenity")) or KIND.get(t.get("leisure"))
        name = re.sub(r"[<>&\"{}\n]", "", " ".join(x for x in (t.get("name", ""), t.get("branch", "")) if x))[:40].strip()
        if cat and name and box[0] <= c["lon"] <= box[2] and box[1] <= c["lat"] <= box[3]:
            out[e["type"][0] + str(e["id"])] = [cat, name, round(c["lon"], 5), round(c["lat"], 5)]
    return out


def ours(points, cat, name, pos):
    """OpenStreetMap の1件に当たる、台帳の点。種類の分け方がちがっても、名前が重なれば同じ場所とみなす"""
    short = lambda s: re.sub(r"小牧市立?|市立|\s", "", s)
    c = [x for x in points if x["cat"] not in ("new", "use") and dist(x["pos"], pos) < NEAR
         and (x["cat"] == cat == "conveni" or short(x["name"]) in short(name) or short(name) in short(x["name"]))]
    return min(c, key=lambda x: dist(x["pos"], pos)) if c else None


def compare(now, old, book):
    pts, skip, out, food = book["points"], {x["osm"] for x in book["skip"]}, [], []
    for i, (cat, name, lon, lat) in now.items():
        if i in skip:
            continue
        w = old.get(i)
        if cat == "food":
            if not w or w[1] != name:
                food.append(f"{'増えた' if not w else '名前が変わった'}：{name}")
            continue
        mine = ours(pts, cat, name, [lon, lat])
        if not w and not mine:
            out.append({"do": "add", "cat": cat, "name": name, "pos": [lon, lat], "osm": i})
        elif w and (w[1] != name or dist(w[2:], [lon, lat]) > 60):
            was = ours(pts, w[0], w[1], w[2:])
            if was and (was["name"] != name or dist(was["pos"], [lon, lat]) > 60):
                out.append({"do": "edit", "cat": was["cat"], "from": was["name"], "at": was["pos"], "name": name, "pos": [lon, lat], "osm": i})
    for i, w in old.items():
        if i in now or i in skip:
            continue
        if w[0] == "food":
            food.append(f"消えた：{w[1]}")
            continue
        mine = ours(pts, w[0], w[1], w[2:])
        if mine and not any(v[0] == w[0] and dist(v[2:], w[2:]) < 60 for v in now.values()):
            out.append({"do": "del", "cat": mine["cat"], "name": mine["name"], "pos": mine["pos"], "osm": i})
    return out, food


def body(cands, food):
    see = lambda i, p: f"[OpenStreetMap で見る](https://www.openstreetmap.org/{ {'n': 'node', 'w': 'way', 'r': 'relation'}[i[0]] }/{i[1:]})（{p[1]}, {p[0]}）"
    o = ["月1回の見くらべで、OpenStreetMap に変化がありました。誰でも書きかえられる地図なので、**店や施設の公式の案内で確かめてから**使ってください。", "",
         "1. 地図に反映するものだけ、チェックを入れる", "2. この Issue に「掲載OK」の印（ラベル）を付ける → 地図の点だけが直り、数分で公開されます", "3. 使わないものは、チェックを入れずに閉じる（同じ候補は二度届きません）", ""]
    for c in cands:
        d = {"add": f"足す：{LABEL[c['cat']]}「{c['name']}」", "del": f"消す：{LABEL[c['cat']]}「{c['name']}」", "edit": f"直す：{LABEL[c['cat']]}「{c.get('from')}」→「{c['name']}」"}[c["do"]]
        o.append(f"- [ ] {d} {see(c['osm'], c['pos'])} <!-- map:{json.dumps(c, ensure_ascii=False)} -->")
    if food:
        o += ["", "**喫茶店・飲食店**（印では反映されません。`data/shops.json` を直して `build_shops.py`）", ""] + [f"- {x}" for x in food[:30]]
    return "\n".join(o) + "\n"


def write(p, d):
    with open(p, "w", encoding="utf-8") as f:
        f.write(d)


def dump_book(book):
    head = {k: v for k, v in book.items() if k not in ("skip", "points")}
    rows = lambda k: f'  "{k}": [\n' + ",\n".join("    " + json.dumps(x, ensure_ascii=False) for x in book[k]) + "\n  ]"
    write(M.BOOK, json.dumps(head, ensure_ascii=False, indent=2)[:-2] + ",\n" + rows("skip") + ",\n" + rows("points") + "\n}\n")


def find(out):
    book, g = json.loads(M.read(M.BOOK)), json.loads(M.read(M.MAP))
    old = json.loads(M.read(SEEN))["items"]
    now = fetch(g["view_bbox"])
    if len(now) < len(old) * .7:
        print(f"NG: 取れた数が少なすぎる（{len(now)} 件、前回 {len(old)} 件）。取り込まない")
        return 1
    cands, food = compare(now, old, book)
    today = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=9))).date().isoformat()
    write(SEEN, json.dumps({"date": today, "items": dict(sorted(now.items()))}, ensure_ascii=False, indent=0) + "\n")
    book["asof"] = today
    dump_book(book)
    if cands or food:
        write(out, body(cands[:40], food))
    print(f"OpenStreetMap {len(now)} 件。候補 {len(cands)}、飲食店の変化 {len(food)}")
    return 0


def apply(path):
    book, done, bad = json.loads(M.read(M.BOOK)), [], []
    today = datetime.date.today().isoformat()
    for m in re.finditer(r"^- \[[xX]\] .*?<!-- map:(\{.*?\}) -->\s*$", M.read(path), re.M):
        try:
            c = json.loads(m[1])
            do, cat, name, pos = c["do"], c["cat"], c["name"], [round(float(v), 5) for v in c["pos"]]
            assert do in ("add", "del", "edit") and cat in M.CATS - {"new", "use"} and re.fullmatch(r"[nwr]\d+", c["osm"]) and len(pos) == 2
        except (ValueError, KeyError, AssertionError, TypeError):
            bad.append("読めない候補: " + m[1][:80])
            continue
        if do == "add":
            book["points"].append({"cat": cat, "name": name, "pos": pos, "src": "osm", "checked": today})
        else:
            key = (c["from"], [float(v) for v in c["at"]]) if do == "edit" else (name, pos)
            hit = [x for x in book["points"] if x["cat"] == cat and x["name"] == key[0] and dist(x["pos"], key[1]) < 5]
            if len(hit) != 1:
                bad.append(f"台帳に見つからない: {key[0]}")
                continue
            if do == "del":
                book["points"].remove(hit[0])
            else:
                hit[0].update(name=name, pos=pos, src="osm", checked=today)
        done.append(f"{ {'add': '足した', 'del': '消した', 'edit': '直した'}[do] }：{name}")
    bad += M.problems(book, json.loads(M.read(M.MAP))["view_bbox"])
    if bad or not done:
        print("\n".join("- " + b for b in bad) or "チェックの付いた候補がありません。載せるものにチェックを入れてから、印を付け直してください。")
        return 1
    dump_book(book)
    print("\n".join("- " + d for d in done))
    return 0


if __name__ == "__main__":
    a = sys.argv[1:]
    if a[:1] == ["find"]:
        sys.exit(find(next(x[6:] for x in a if x.startswith("--out="))))
    if a[:1] == ["apply"] and len(a) == 2:
        sys.exit(apply(a[1]))
    print(__doc__)
    sys.exit(1)
