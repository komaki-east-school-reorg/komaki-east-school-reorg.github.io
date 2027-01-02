#!/usr/bin/env python3
"""お店の表 data/shops.json から、対象エリアの地図の「喫茶店・飲食店」が読む data/shops_map.json（2026-12-19）と、
お店のページ shops.html の略図の印・一覧（LIVE:shop-pins・LIVE:shops、2026-12-30）を作る。

shops_map.json に入るのは、喫茶店・パン菓子・飲食店のうち位置の分かる店だけ（地図の見た目は変えない）。shops.html には全部の店が載る。
元は data/shops.json（店の表。手で直す）。名前と町は、クイズと同じものを使う：
  名前 … data/quiz_facts.json の同じ id の事実。無い店（全国チェーンなど）は shops.json の name
  町   … data/quiz/<言語>.json の ui の pl_*、quiz_facts.json の towns、shops.json の towns
  quiz … その店のクイズへのリンクに使う問い（data/quiz_meta.json の spots）。答えが町や建物の名前の問いは、
         地図を見たあとだと答えが分かるので選ばない。そういう問いしか無い店はリンクを出さない
外部にはアクセスしない。 実行: python3 .github/scripts/build_shops.py [--check]
"""
import collections
import html
import json
import os
import re
import sys

LANGS = ["ja", "ja-kids", "en", "pt", "vi", "tl", "es", "zh", "id", "ko", "ne", "tr", "my", "ur", "th"]
OUT, PAGE = "data/shops_map.json", "shops.html"
# お店のページの分け方（shg_* が見出し、shk_* が種類の名前）
GROUPS = [("eat", ["cafe", "bakery", "food"]), ("buy", ["super", "conveni", "drug", "goods"]), ("life", ["hair", "bone", "life", "bank", "car"]),
          ("med", ["clinic", "dental", "pharmacy"]), ("learn", ["school", "sport", "play"])]
BOX, SIZE = (136.934, 35.276, 137.03, 35.336), (400, 305.3)       # img/maps/east.svg の範囲（data/site_maps.json の east）
E = lambda s: html.escape(str(s), quote=True)


def load(p):
    with open(p, encoding="utf-8") as f:
        return json.load(f)


def build():
    src, facts, meta = load("data/shops.json"), load("data/quiz_facts.json"), load("data/quiz_meta.json")
    quiz = {l: load(f"data/quiz/{l}.json") for l in LANGS}
    fact = {x["id"]: x for x in facts["facts"]}
    towns = {}
    mapped = [s for s in src["shops"] if s["kind"] in ("cafe", "bakery", "food") and s["pos"]]
    for t in dict.fromkeys(s["town"] for s in mapped):
        towns[t] = {l: quiz[l]["ui"].get("pl_" + t) or (facts["towns"].get(t) or src["towns"].get(t) or {}).get(l) for l in LANGS}
    where = {v["ja"] for v in towns.values()} | {p["ja"] for p in src["places"].values()}
    pick = {}
    for q in quiz["ja"]["items"]:
        s = meta.get("spots", {}).get(q["id"])
        if s and s not in pick and not any(w in q["o"][0] for w in where):
            pick[s] = q["id"]
    shops = []
    for s in mapped:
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


def render():
    """shops.html に書く (略図の印, 一覧, 商品券の種類ごとの店の数)"""
    src, facts, ja = load("data/shops.json"), {x["id"]: x for x in load("data/quiz_facts.json")["facts"]}, load("data/i18n/ja.json")
    T = lambda k, tag="span", c="": f'<{tag}{c and f" class={chr(34)}{c}{chr(34)}"} data-i18n="{k}">{E(ja[k])}</{tag}>'
    group = {k: g for g, ks in GROUPS for k in ks}
    order = {k: i for i, k in enumerate(k for _, ks in GROUPS for k in ks)}
    towns = list(dict.fromkeys(s["town"] for s in src["shops"]))
    pins, rows = {}, collections.defaultdict(list)
    for s in sorted(src["shops"], key=lambda s: (order[s["kind"]], towns.index(s["town"]))):
        n = s.get("name") or facts[s["id"]]["name"]
        g = group[s["kind"]]
        if s["pos"]:
            pins.setdefault(s.get("place") or tuple(s["pos"]), []).append((s, g, n["ja"]))
        o = [f'          <li id="shop-{s["id"]}" class="sh" data-k="{s["kind"]}" data-t="{s["town"]}"' + (f' data-p="{s["pay"]}"' if s.get("pay") else "") + ">",
             f'            <span class="sh-n"><b lang="ja" translate="no">{E(n["ja"])}</b>' + (f'<small lang="en" translate="no">{E(n["en"])}</small>' if n.get("en") and n["en"] != n["ja"] else "") + "</span>"]
        if s["pos"]:
            o.append(f'            <button type="button" class="sh-go" data-i18n="shops_onmap" hidden>{E(ja["shops_onmap"])}</button>')
        o.append(f'            <span class="sh-a">{T("shk_" + s["kind"], "i")}{T("sht_" + s["town"], c="sh-tw")}<span lang="ja" translate="no">{E(s["addr"])}</span></span>')
        l = []
        if s.get("tel"):
            l.append(f'<a href="tel:{s["tel"].replace("-", "")}" dir="ltr">{s["tel"]}</a>')
        if s.get("web"):
            l.append(f'<a href="{E(s["web"])}" target="_blank" rel="noopener" data-i18n="shops_web">{E(ja["shops_web"])}</a>')
        if s.get("pay"):
            l.append(T("shops_pay_" + s["pay"], c="sh-pay"))
        rows[g].append("\n".join(o + ([f'            <span class="sh-l">{"".join(l)}</span>'] if l else []) + ["          </li>"]))
    w, so, e, no = BOX
    P = []
    for key, ss in sorted(pins.items(), key=lambda x: (len(x[1]) > 1, -x[1][0][0]["pos"][1])):
        x, y = (ss[0][0]["pos"][0] - w) / (e - w) * 100, (no - ss[0][0]["pos"][1]) / (no - so) * 100
        assert 0 < x < 100 and 0 < y < 100, ss[0][0]["id"]
        many, gs = len(ss) > 1, list(dict.fromkeys(g for _, g, _ in ss))
        cls = "sh-pin sh-pin--" + (gs[0] if len(gs) == 1 else "mix") + (" sh-pin--many" if many else "")
        label = src["places"][key]["ja"] + " " if isinstance(key, str) else ""
        P.append(f'<a class="{cls}" href="#shop-{ss[0][0]["id"]}" tabindex="-1" style="left:{x:.2f}%;top:{y:.2f}%" data-s="{" ".join(s["id"] for s, _, _ in ss)}">'
                 f'<i>{len(ss) if many else ""}</i>' + (f'<b lang="ja" translate="no">{E(label.strip())}</b>' if label else "") + "</a>")
    L = []
    for i, (g, _) in enumerate(GROUPS):
        L += [f'      <details class="sh-g sh-g--{g}" data-g="{g}"{" open" if i == 0 else ""}>',
              f'        <summary><h3>{T("shg_" + g)} <span class="sh-c">{len(rows[g])}</span></h3></summary>', '        <ul class="sh-list">'] + rows[g] + ["        </ul>", "      </details>"]
    return "            " + "\n            ".join(P), "\n".join(L), collections.Counter(s.get("pay", "") for s in src["shops"])


def page():
    t = open(PAGE, encoding="utf-8").read()
    pins, rows, n = render()
    for name, body in (("shop-pins", pins), ("shops", rows)):
        t, c = re.subn(rf"(<!-- LIVE:{name}:BEGIN[^>]*-->\n).*?([ \t]*<!-- LIVE:{name}:END -->)", lambda m: m[1] + body + "\n" + m[2], t, flags=re.S)
        if c != 1:
            raise SystemExit(f"{PAGE} に LIVE:{name} の印が無い")
    for cls, v in (("sh-num", sum(n.values())), ("sh-num-koma", n["koma"]), ("sh-num-paper", n["paper"])):
        t = re.sub(rf'(<b class="{cls}">)\d*(</b>)', rf"\g<1>{v}\g<2>", t)
    d = max(s["checked"] for s in load("data/shops.json")["shops"])          # 「最後の点検」の日
    y, m, dd = map(int, d.split("-"))
    src = E(load("data/i18n/ja.json")["shops_src"].replace("{d}", f"{y}年{m}月{dd}日"))
    t, c = re.subn(r'(data-i18n="shops_src" data-fill="d=@)[\d-]*(">)[^<]*', lambda m: m[1] + d + m[2] + src, t)
    if c != 1:
        raise SystemExit(f"{PAGE} に shops_src の文が無い")
    return t


def main():
    todo = [(OUT, build())] + ([(PAGE, page())] if os.path.exists(PAGE) else [])
    old = {p: open(p, encoding="utf-8").read() if os.path.exists(p) else "" for p, _ in todo}
    stale = [p for p, new in todo if new != old[p]]
    if "--check" in sys.argv:
        if stale:
            print(f"古い: {'・'.join(stale)}（build_shops.py を実行すること）")
            sys.exit(1)
        print("OK")
        return
    for p, new in todo:
        if p in stale:
            with open(p, "w", encoding="utf-8") as f:
                f.write(new)
    print(f"地図 {len(json.loads(todo[0][1])['shops'])} 店・{PAGE} {len(load('data/shops.json')['shops'])} 店")


if __name__ == "__main__":
    main()
