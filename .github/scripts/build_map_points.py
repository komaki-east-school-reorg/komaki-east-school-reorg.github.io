#!/usr/bin/env python3
"""対象エリアの地図に載せる点（学校・施設・公園・コンビニ・活動できる場所など）を、台帳から地図のデータへ書き込む。

2026-12-29 ユーザー指示「ベースの地図は凍結。載せる情報や位置は、今後も新しくする」。
  data/map_points.json（手で直す。1件1行：種類・名前・位置・根拠・確かめた日） → data/bus_map.geojson の点だけを入れ替える。
枠・地形・道路・対象エリア・学区の線・地区名（＝ベース）には触れない。触れていないことを base_sha で毎回確かめる。
喫茶店・飲食店は別の表（data/shops.json → build_shops.py）。スクールバスの停留所は、防犯のため載せない。

使い方:  python3 .github/scripts/build_map_points.py [--check]
"""
import datetime
import hashlib
import json
import re
import sys

BOOK, MAP = "data/map_points.json", "data/bus_map.geojson"
PAGES = ("map.html", "bus.html")
CATS = {"new", "school", "kinder", "facility", "shop", "conveni", "worship", "park", "use"}
SRC = {"osm", "official", "city", "gsi"}


def read(p):
    with open(p, encoding="utf-8") as f:
        return f.read()


def is_point(f):
    p = f["properties"]
    return p.get("layer") == "facility" or p.get("kind") == "new"


def base_sha(g):
    """点を除いた残り（ベース）の指紋"""
    rest = {**g, "features": [f for f in g["features"] if not is_point(f)]}
    return hashlib.sha256(json.dumps(rest, ensure_ascii=False, separators=(",", ":")).encode()).hexdigest()[:16]


def problems(book, box):
    bad, seen = [], set()
    for x in book["points"]:
        who = f"{x.get('cat')}/{x.get('name')}"
        if x.get("cat") not in CATS or x.get("src") not in SRC:
            bad.append(f"{who}: 種類か根拠の種類がちがう")
        if not re.fullmatch(r"[^<>&\"{}\n]{1,40}", str(x.get("name"))):
            bad.append(f"{who}: 名前が空か長すぎるか、使えない記号がある")
        lon, lat = x["pos"]
        if not (box[0] - .01 < lon < box[2] + .01 and box[1] - .01 < lat < box[3] + .01):
            bad.append(f"{who}: 地図から遠い位置 {x['pos']}")
        try:
            if datetime.date.fromisoformat(x["checked"]) > datetime.date.today() + datetime.timedelta(1):
                bad.append(f"{who}: 確かめた日が先の日付")
        except (KeyError, ValueError):
            bad.append(f"{who}: 確かめた日が無い")
        k = (x["cat"], x["name"], tuple(x["pos"]))
        if k in seen:
            bad.append(f"{who}: 同じ点が2つある")
        seen.add(k)
        if "停留所" in str(x.get("name")) or "バス停" in str(x.get("name")):
            bad.append(f"{who}: 停留所の印は、防犯のため付けない")
    return bad


def feature(x):
    geo = {"type": "Point", "coordinates": x["pos"]}
    if x["cat"] == "new":
        return {"type": "Feature", "properties": {"name": x["name"], "name_en": x["name_en"], "kind": "new"}, "geometry": geo}
    return {"type": "Feature", "properties": {"layer": "facility", "cat": x["cat"], "name": x["name"]}, "geometry": geo}


def main():
    check = "--check" in sys.argv
    book, raw = json.loads(read(BOOK)), read(MAP)
    g = json.loads(raw)
    bad = problems(book, g["view_bbox"])
    if base_sha(g) != book["base_sha"]:
        bad.append("地図のベース（枠・道路・対象エリア・学区の線・地区名）が変わっている。凍結なので元に戻す"
                   "（市が新しい図を公表して読み取り直したときだけ、base_sha を書き直す）")
    if bad:
        print("\n".join("NG: " + b for b in bad))
        return 1
    # 並び（＝重なりの順）を保つ：前からある点の場所に、台帳の順で入れる
    out, fac, new = [], [feature(x) for x in book["points"] if x["cat"] != "new"], [feature(x) for x in book["points"] if x["cat"] == "new"]
    for f in g["features"]:
        if not is_point(f):
            out.append(f)
        elif f["properties"].get("kind") == "new":
            out += new
            new = []
        else:
            out += fac
            fac = []
    g["features"] = out + new + fac
    files = {MAP: json.dumps(g, ensure_ascii=False, separators=(",", ":")) + ("\n" if raw.endswith("\n") else "")}
    d = book["asof"]
    y, m, dd = (int(v) for v in d.split("-"))
    for p in PAGES:
        s = read(p)
        text = json.loads(read("data/i18n/ja.json"))["bus_map_info_asof"].replace("{d}", f"{y}年{m}月{dd}日")
        files[p], n = re.subn(r'(<span data-i18n="bus_map_info_asof") data-fill="[^"]*">[^<]*</span>', lambda _: f'{_[1]} data-fill="d=@{d}">{text}</span>', s)
        if n != 1:
            print(f"NG: {p} に、いつ見くらべたかの行（bus_map_info_asof）が無い")
            return 1
    old = [p for p, s in files.items() if read(p) != s]
    if check:
        print("NG: 地図の点が台帳とちがう（build_map_points.py を実行）" if old else "OK")
        return int(bool(old))
    for p in old:
        with open(p, "w", encoding="utf-8") as f:
            f.write(files[p])
    print(f"地図の点: {len(book['points'])} 件（直したファイル {len(old)}）")
    return 0


if __name__ == "__main__":
    sys.exit(main())
