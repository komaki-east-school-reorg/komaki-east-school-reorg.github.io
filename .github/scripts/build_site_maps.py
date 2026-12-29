#!/usr/bin/env python3
"""各ページの「略図」（番号つきの印と一覧）を、<!-- LIVE:sm-<id>:BEGIN/END --> の間に書き込む。2026-12-29 ユーザー指示。

  data/site_maps.json   どのページに、どの土台で、どの印を置くか（手で書く）
  img/maps/<土台>.svg    文字の無い土台の絵（このスクリプトが作る。手で直さない）

土台の種類（views の base）
  east   小牧市東部。道路は data/bus_map.geojson の線（OpenStreetMap）、色の面は再編後の通学区域（国土数値情報・e-Stat）
         ⚠️ 読むだけ。対象エリアの地図（ベースは凍結）は変えない
  city   小牧市と春日井市（data/town_geo.json。国勢調査の町丁目の境界、e-Stat）
  jp     日本（data/nation_geo.json の都道府県の形）
  world  世界（data/nation_geo.json の langs。黄色は site.html の言語の国・地域）
印の位置は、data/map_points.json にある場所なら "ref"（名前）で引く — 台帳を直せばこの図も動く。無い場所は "at" と "src" を書く。
番号は書いてある順。印どうしが重なるときは、自動でずらして元の場所と線で結ぶ。文字は一覧（HTML）だけに置き、辞書から流す。
"by" のある図は、そのページを作るスクリプトが figure() を呼んで入れる（events＝予定ページの会場、pubcom＝要約ページの実例の市）。

使い方: python3 .github/scripts/build_site_maps.py [--check]    終了コード 0=よい / 1=だめ・古い
"""
import html
import json
import math
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_nation_map as nation  # noqa: E402  日本・世界の投影は「全国の動き」の地図と同じにする

BOOK, POINTS, DIR = "data/site_maps.json", "data/map_points.json", "img/maps"
ROADS, GEO, TOWN = "data/bus_map.geojson", "data/nation_geo.json", "data/town_geo.json"
W, R = 400, 11.5            # 東部の図の幅（単位）と、印の半径
KLON = math.cos(math.radians(35.3)) * 111.32   # 経度1度の長さ（km）
KLAT = 110.95
CREDIT = {"east": "sm_credit", "city": "sm_credit2"}      # 出どころの表示。外さない


def read(p):
    with open(p, encoding="utf-8") as f:
        return f.read()


def km(a, b):
    return math.hypot((a[0] - b[0]) * KLON, (a[1] - b[1]) * KLAT)


def thin(ps, tol=0.35):
    """折れ線の点を間引く（ダグラス・ポイカー法）。"""
    if len(ps) < 3:
        return ps
    (ax, ay), (bx, by) = ps[0], ps[-1]
    n = math.hypot(bx - ax, by - ay)
    d = [abs((bx - ax) * (ay - y) - (ax - x) * (by - ay)) / n if n else math.hypot(x - ax, y - ay) for x, y in ps]
    i = max(range(len(ps)), key=d.__getitem__)
    return thin(ps[:i + 1], tol)[:-1] + thin(ps[i:], tol) if d[i] > tol else [ps[0], ps[-1]]


def frame(view):
    """(投影, viewBox の幅, 高さ, 左上x, 左上y, 印の半径)"""
    if view["base"] in ("east", "city"):
        x0, y0, x1, y1 = view["box"]
        s = W / ((x1 - x0) * KLON)
        return (lambda p: ((p[0] - x0) * KLON * s, (y1 - p[1]) * KLAT * s)), W, round((y1 - y0) * KLAT * s, 1), 0, 0, R, s
    x, y, w, h = view["box"]
    f = nation.jp if view["base"] == "jp" else nation.world
    return (lambda p: f(p[0], p[1])), w, h, x, y, w * R / W * view.get("r", 1), None


def base_svg(view, geo, roads, town):
    pos, w, h, x, y, _, _ = frame(view)
    o = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x:g} {y:g} {w:g} {h:g}">']
    if view["base"] in ("jp", "world"):
        o.append(f'<path fill="#e4eef5" d="M{x:g} {y:g}h{w:g}v{h:g}h{-w:g}z"/>')
        if view["base"] == "jp":
            o.append('<g fill="#cfdccb" stroke="#fff" stroke-width=".8">' + "".join(f'<path d="{d}"/>' for c, d in geo["jp"].items() if c not in ("01", "47")) + "</g>")
            o.append(f'<path fill="#e9d08a" stroke="#8a6d1a" stroke-width=".8" d="{geo["jp"]["23"]}"/>')
        else:
            o.append(f'<path fill="#cfdccb" stroke="#cfdccb" stroke-width=".4" d="{geo["langs"]["land"]}"/><path fill="#ecd591" stroke="#fff" stroke-width=".4" d="{geo["langs"]["hi"]}"/>')
        return "".join(o) + "</svg>\n"
    o.append(f'<path fill="#eef0e4" d="M0 0h{w}v{h}h-{w}z"/>')

    def d(line, close=False):
        ps = thin([pos(p) for p in line])
        return "M" + "L".join(f"{a:.1f} {b:.1f}" for a, b in ps) + ("z" if close else "")

    def lines(f):
        g = f["geometry"]
        return [g["coordinates"]] if g["type"] == "LineString" else g["coordinates"]

    def rings(f):
        g = f["geometry"]
        return [r for poly in ([g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]) for r in poly]

    if view["base"] == "city":
        for n, c in (("kasugai", "#dfe3ea"), ("komaki", "#f6eccb")):
            o.append(f'<path fill="{c}" stroke="#9aa08c" stroke-width="1.2" fill-rule="evenodd" d="{"".join(d(r, True) for r in town["city"][n])}"/>')
    fill = {"east": "#f3dfb8", "west": "#cfe2ea"} if view.get("tint") == 2 else {"east": "#dbe9cd", "west": "#dbe9cd"}
    for f in roads:
        if f["properties"].get("layer") == "district":
            c = fill[f["properties"]["key"]]
            o.append(f'<path fill="{c}" stroke="{c}" fill-rule="evenodd" d="{"".join(d(r, True) for r in rings(f))}"/>')
    if view["base"] == "city":
        o.append(f'<path fill="none" stroke="#fff" stroke-width=".8" d="{"".join(d(ln) for ln in town["lines"])}"/>')
        return "".join(o) + "</svg>\n"
    kinds = [("local", "#fff", 1.3), ("secondary", "#fff", 2.2), ("trunk", "#fff", 3), ("motorway", "#e8a951", 3)]
    path = {k: "".join(d(ln) for f in roads if f["properties"].get("layer") == "road" and f["properties"].get("cls") == k for ln in lines(f)) for k, _, _ in kinds}
    o.append('<g fill="none" stroke-linecap="round" stroke-linejoin="round">')
    o += [f'<path stroke="#b9bfa9" stroke-width="{s + 1:g}" d="{path[k]}"/>' for k, _, s in kinds]
    o += [f'<path stroke="{c}" stroke-width="{s:g}" d="{path[k]}"/>' for k, c, s in kinds]
    return "".join(o) + "</g></svg>\n"


def spread(ps, r, box):
    """重なる印をずらす。ps は元の位置。返すのは印を描く位置（同じ順）。"""
    x0, y0, w, h = box
    q = [[a + math.cos(i * 2.4) * .01, b + math.sin(i * 2.4) * .01] for i, (a, b) in enumerate(ps)]
    gap = 2 * r + r * .16
    for _ in range(400):
        moved = False
        for i in range(len(q)):
            for j in range(i + 1, len(q)):
                dx, dy = q[j][0] - q[i][0], q[j][1] - q[i][1]
                n = math.hypot(dx, dy) or 1e-6
                if n < gap - .01:
                    m = (gap - n) / 2 / n
                    q[i][0] -= dx * m; q[i][1] -= dy * m; q[j][0] += dx * m; q[j][1] += dy * m
                    moved = True
        for c in q:
            c[0] = min(max(c[0], x0 + r * 1.15), x0 + w - r * 1.15)
            c[1] = min(max(c[1], y0 + r * 1.15), y0 + h - r * 1.15)
        if not moved:
            break
    return q


def text(ja, k, tag="span", cls=""):
    """辞書のキー1つを流す要素。値に HTML があれば data-i18n-html。"""
    v, a = ja[k], "data-i18n-html" if re.search(r"[<&]", ja[k]) else "data-i18n"
    return f'<{tag}{cls} {a}="{k}">{v if a.endswith("html") else html.escape(v, quote=False)}</{tag}>'


def figure(m, view, ja, points, name=None):
    """1つの図の行。name は一覧の1行目の要素を作る関数（パブコメの要約ページが、辞書でなく data-pcx で流すときに使う）"""
    pos, w, h, x, y, r, s = frame(view)
    rows, marks, no = [], [], 0
    for g in m["groups"]:
        rows.append(f'            <div class="sm-g sm-g--{g["m"]}">' + (text(ja, g["h"], "h4") if g.get("h") else ""))
        rows.append('              <ol>')
        for p in g["pts"]:
            no += 1
            at = [points[p["ref"]]] if isinstance(p.get("ref"), str) else [points[n] for n in p.get("ref", [])] or p["at"]
            marks += [(no, g["m"], a) for a in at]
            label = name(p, no) if name else f'<span lang="{p["raw"][0]}" translate="no">{p["raw"][1]}</span>' if p.get("raw") else text(ja, p["k"])
            if p.get("go"):
                label = f'<a href="{p["go"]}">{label}</a>'
            if p.get("map"):                 # 会館など、道順を調べたい所だけ（Google マップの検索。about.html の学校と同じ形）
                label = f'<a href="https://maps.google.co.jp/maps?q={p["map"]}" target="_blank" rel="noopener">{label}</a>'
            to = "".join(f'<small>→ {text(ja, t["k"])} <span dir="ltr">{km(at[0], points[t["ref"]]):.1f} km</span></small>' for t in p.get("to", []))
            sub = f'<small>{text(ja, p["s"])}</small>' if p.get("s") else f'<small lang="ja" translate="no">{p["addr"]}</small>' if p.get("addr") else ""
            rows.append(f'                <li data-sm="{no}"><b class="sm-no sm-{g["m"]}">{no}</b><span class="sm-t">{label}{to}{sub}</span></li>')
        rows += ['              </ol>', '            </div>']
    true = [pos(a) for _, _, a in marks]
    out = [n for (n, _, _), (a, b) in zip(marks, true) if not (x <= a <= x + w and y <= b <= y + h)]
    if out:
        raise ValueError(f"{m['id']}: {out} 番の印が図の外")
    draw = spread(true, r, (x, y, w, h))
    svg = [f'          <div class="sm-pic"><img src="{DIR}/{m["view"]}.svg" alt="" width="{w * 2:.0f}" height="{h * 2:.0f}" loading="lazy" decoding="async"><svg class="sm-svg" viewBox="{x:g} {y:g} {w:g} {h:g}" role="img" aria-label="{html.escape(ja[m["aria"]])}" data-i18n-aria="{m["aria"]}">']
    byname = {n: d for (n, _, _), d in zip(marks, draw)}
    for a, b, *bend in m.get("lines", []):   # 印から印への矢印（閉じる学校 → 新しい学校）。bend は、間の印をよけるためのふくらみ
        (ax, ay), (bx, by) = byname[a], byname[b]
        cx, cy = (ax + bx) / 2 + (bend[0] if bend else 0), (ay + by) / 2 + (bend[1] if bend else 0)
        n = math.hypot(bx - cx, by - cy)
        ux, uy = (bx - cx) / n, (by - cy) / n
        ex, ey = bx - ux * (r + 2), by - uy * (r + 2)
        svg.append(f'<path class="sm-way" d="M{ax:.1f} {ay:.1f}Q{cx:.1f} {cy:.1f} {ex - ux * 4:.1f} {ey - uy * 4:.1f}"/>'
                   f'<path class="sm-head" d="M{ex:.1f} {ey:.1f}L{ex - ux * 7 - uy * 4:.1f} {ey - uy * 7 + ux * 4:.1f}L{ex - ux * 7 + uy * 4:.1f} {ey - uy * 7 - ux * 4:.1f}z"/>')
    for (n, c, _), (a, b), (p, q) in zip(marks, true, draw):
        if math.hypot(a - p, b - q) > r * .35:
            svg.append(f'<path class="sm-ln" d="M{a:.1f} {b:.1f}L{p:.1f} {q:.1f}"/><circle class="sm-dot" cx="{a:.1f}" cy="{b:.1f}" r="{r * .24:.1f}"/>')
    for (n, c, _), (p, q) in zip(marks, draw):
        shape = {"a": f'<circle cx="{p:.1f}" cy="{q:.1f}" r="{r:.1f}"/>',
                 "b": f'<rect x="{p - r * .92:.1f}" y="{q - r * .92:.1f}" width="{r * 1.84:.1f}" height="{r * 1.84:.1f}" rx="{r * .28:.1f}"/>',
                 "c": f'<path d="M{p:.1f} {q - r * 1.2:.1f}L{p + r * 1.2:.1f} {q:.1f} {p:.1f} {q + r * 1.2:.1f} {p - r * 1.2:.1f} {q:.1f}z"/>'}[c]
        svg.append(f'<g class="sm-pin sm-{c}" data-sm="{n}">{shape}<text x="{p:.1f}" y="{q + r * .37:.1f}" font-size="{r * (1.12 if n < 10 else .98):.1f}">{n}</text></g>')
    if s:                                   # 縮尺（東部の図だけ）と北
        n = 1 if s > 35 else 2
        svg.append(f'<g class="sm-scale"><path d="M12 {h - 10:g}v-4v4h{s * n:.1f}v-4"/><text x="{12 + s * n / 2:.1f}" y="{h - 16:g}">{n} km</text>'
                   f'<path class="sm-north" d="M{w - 14:g} 24l5 11-5-3-5 3z"/><text x="{w - 14:g}" y="20">N</text></g>')
    svg.append("</svg></div>")
    tag = m.get("tag", "h3")
    o = [f'      <figure class="sm{" sm--wide" if m.get("wide") else ""}{" sm--one" if m.get("one") else ""}" id="sm-{m["id"]}">',
         f'        <figcaption>{text(ja, m["h"], tag)}' + (text(ja, m["s"], "p", ' class="sm-sub"') if m.get("s") else "") + "</figcaption>",
         '        <div class="sm-body">', "".join(svg), '          <div class="sm-list">', *rows, "          </div>", "        </div>",
         *("        " + text(ja, k, "p", ' class="sm-note"') for k in (m.get("note"), CREDIT.get(view["base"])) if k), "      </figure>"]
    return o


def load():
    book = json.loads(read(BOOK))
    points = {}
    for p in json.loads(read(POINTS))["points"]:
        points.setdefault(p["name"], p["pos"])
    return book, points


def by(kind):
    """別の生成スクリプト用：(図の決まり, 土台, 位置の台帳)"""
    book, points = load()
    m = next(m for m in book["maps"] if m.get("by") == kind)
    return m, book["views"][m["view"]], points


def main():
    book, points = load()
    geo, roads, ja = json.loads(read(GEO)), json.loads(read(ROADS))["features"], json.loads(read("data/i18n/ja.json"))
    town = json.loads(read(TOWN))
    files = {f"{DIR}/{n}.svg": base_svg(v, geo, roads, town) for n, v in book["views"].items()}
    for m in book["maps"]:
        if m.get("by"):                      # 別の生成スクリプトが書くページ（予定・パブコメの要約）
            continue
        p = m["page"]
        files.setdefault(p, read(p))
        body = "\n".join(figure(m, book["views"][m["view"]], ja, points))
        files[p], n = re.subn(rf"(<!-- LIVE:sm-{m['id']}:BEGIN[^>]*-->\n).*?( *<!-- LIVE:sm-{m['id']}:END -->)",
                              lambda k: k[1] + body + "\n" + k[2], files[p], flags=re.S)
        if n != 1:
            print(f"NG: {p} に LIVE:sm-{m['id']} の印が{'無い' if not n else '2つ以上ある'}")
            return 1
    old = [p for p, v in files.items() if not os.path.exists(p) or read(p) != v]
    if "--check" in sys.argv:
        print(f"NG: 各ページの略図が古い: {old}（build_site_maps.py を実行）" if old else "OK")
        return int(bool(old))
    os.makedirs(DIR, exist_ok=True)
    for p in old:
        with open(p, "w", encoding="utf-8") as f:
            f.write(files[p])
    print(f"各ページの略図: {len(book['maps'])}枚、土台 {len(book['views'])}、書き直したファイル {len(old)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
