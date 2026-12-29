#!/usr/bin/env python3
"""「全国の動き」（nationwide.html）の3つの地図と都道府県の表を、<!-- LIVE:nm-…:BEGIN/END --> の間に書き込む。2026-12-29。

  nm-pref  都道府県ごとの廃校の数（色の濃さ）と、47行の表。数は data/nation_map.json の closures
  nm-city  例に挙げた市の場所（番号はカードの順）
  nm-world 例に挙げた国の場所（番号はカードの順）

形は data/nation_geo.json（Natural Earth、パブリックドメイン。略図）。対象エリアの地図（data/bus_map.geojson、ベースは凍結）とは関係ない。
書く前に、47都道府県がそろっていること、小中高の和が合計と同じこと、合計が資料（src）の全国の数と同じことを確かめる。

使い方: python3 .github/scripts/build_nation_map.py [--check]    終了コード 0=よい / 1=だめ・古い
"""
import html
import json
import math
import re
import sys

PAGE, BOOK, GEO = "nationwide.html", "data/nation_map.json", "data/nation_geo.json"
STEPS = [100, 150, 200, 300]          # 色の区切り（この数以上で1段濃くなる）
STAR = "M0,-7 1.9,-2.3 6.8,-2.2 2.9,.9 4.3,5.7 0,2.9 -4.3,5.7 -2.9,.9 -6.8,-2.2 -1.9,-2.3z"


def read(p):
    with open(p, encoding="utf-8") as f:
        return f.read()


def jp(lon, lat):
    return (lon - 128.3) * 35.37, (45.7 - lat) * 44


def world(lon, lat):
    return (lon + 170) * 2.0, (1.7 - 1.25 * math.log(math.tan(math.pi / 4 + 0.4 * math.radians(lat)))) * 115


def pins(rows, pos, r):
    o = []
    for i, x in enumerate(rows, 1):
        a, b = pos(x["lon"], x["lat"])
        c, d = a + x["dx"], b + x["dy"]
        o.append(f'<line class="nm-ln" x1="{a:.1f}" y1="{b:.1f}" x2="{c:.1f}" y2="{d:.1f}"/><circle class="nm-dot" cx="{a:.1f}" cy="{b:.1f}" r="{r / 3.4:.1f}"/>'
                 f'<circle class="nm-pin" cx="{c:.1f}" cy="{d:.1f}" r="{r}"/><text class="nm-num" x="{c:.1f}" y="{d + r * .38:.1f}" font-size="{r * 1.25:.1f}">{i}</text>')
    return "".join(o)


def blocks(book, geo, ja):
    e = lambda k: f'data-i18n="{k}">{html.escape(ja[k], quote=False)}'
    aria = lambda k: f'role="img" aria-label="{html.escape(ja[k])}" data-i18n-aria="{k}"'
    cl = book["closures"]
    step = lambda n: sum(n >= s for s in STEPS)
    pref = [f'      <svg class="nm-svg nm-jp" viewBox="28 -4 596 692" {aria("nw_map_aria")}><g>']
    pref += [f'        <path class="nm-c{step(cl[c][0])}" data-pref="{c}" d="{geo["jp"][c]}"/>' for c in sorted(cl)]
    pref += [f'        <path class="nm-home" d="{geo["jp"]["23"]}"/></g>', '        <path class="nm-inset" d="M28,160 H118 L150,128 V-4"/></svg>']   # 沖縄の枠
    rows = [f'            <tr><th scope="row" id="pref-{c}" {e("pref_" + c)}</th>' + "".join(f"<td>{n}</td>" for n in cl[c]) + "</tr>" for c in sorted(cl)]
    table = ['          <tbody>'] + rows + ['          </tbody>']
    # 市の地図は、同じ形の本州の真ん中あたりだけを大きく見せる
    city = [f'      <svg class="nm-svg nm-city" viewBox="224 372 238 146" {aria("nw_ct_map_aria")}><g class="nm-land">'
            + "".join(f'<path d="{geo["jp"][c]}"/>' for c in sorted(cl) if 7 <= int(c) <= 39 and c not in ("32", "34", "35")) + "</g>"]
    hx, hy = jp(book["home"]["lon"], book["home"]["lat"])
    city += ["        " + pins(book["cities"], jp, 6.6), f'        <path class="nm-star" transform="translate({hx:.1f},{hy:.1f}) scale(.85)" d="{STAR}"/></svg>']
    w = geo["world"]
    wo = [f'      <svg class="nm-svg nm-world" viewBox="60 0 620 190" {aria("nw_wd_map_aria")}><path class="nm-rest" d="{w["land"]}"/>'
          + "".join(f'<path class="nm-hi" d="{w[s]}"/>' for s in dict.fromkeys(x["shape"] for x in book["world"])) + f'<path class="nm-hi nm-hi--jp" d="{w["jp"]}"/>']
    wo += ["        " + pins(book["world"], world, 9.5) + "</svg>"]
    return {"nm-pref": pref, "nm-table": table, "nm-city": city, "nm-world": wo}


def main():
    book, geo, ja = json.loads(read(BOOK)), json.loads(read(GEO)), json.loads(read("data/i18n/ja.json"))
    cl = book["closures"]
    src = re.sub(r"[,，]", "", read(f"data/official_pages/{book['src']}.txt"))
    total = sum(v[0] for v in cl.values())
    if len(cl) != 47 or set(cl) != set(geo["jp"]) or any(v[0] != sum(v[1:]) for v in cl.values()):
        print("NG: 都道府県がそろっていないか、小中高の和が合計と合わない")
        return 1
    if str(total) not in src or any(not re.search(rf"(?<!\d){n}(?!\d)", src) for v in cl.values() for n in v):
        print(f"NG: 合計 {total} か、どれかの数が資料（{book['src']}）に無い")
        return 1
    # 地図の下の文（nw_map_read）に書いた県の数が、表と同じで、上位の並びもそのとおりか
    said = [(k, int(m[1])) for k in cl for m in re.finditer(rf"{ja['pref_' + k]}(?:の|は)?(\d+)校", ja["nw_map_read"])]
    top = [k for k in sorted(cl, key=lambda k: -cl[k][0])[:4]]
    if len(said) < 5 or any(cl[k][0] != n for k, n in said) or not set(top) <= {k for k, _ in said}:
        print(f"NG: 辞書 nw_map_read の県の数か並びが表と合わない {said}")
        return 1
    page = new = read(PAGE)
    for name, lines in blocks(book, geo, ja).items():
        new, n = re.subn(rf"(<!-- LIVE:{name}:BEGIN[^>]*-->\n).*?( *<!-- LIVE:{name}:END -->)", lambda m: m[1] + "\n".join(lines) + "\n" + m[2], new, flags=re.S)
        if n != 1:
            print(f"NG: {PAGE} に LIVE:{name} の印が無い")
            return 1
    if "--check" in sys.argv:
        print("OK" if new == page else f"NG: {PAGE} の地図が古い（build_nation_map.py を実行）")
        return int(new != page)
    if new != page:
        with open(PAGE, "w", encoding="utf-8") as f:
            f.write(new)
    print(f"全国の地図: 47都道府県 計{total}校、市 {len(book['cities'])}、国・地域 {len(book['world'])}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
