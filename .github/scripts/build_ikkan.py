#!/usr/bin/env python3
"""nationwide.html の「小中一貫という形」「中高一貫という形」を、同じひな形で書き出す。2026-12-30 ユーザー指示（同じ粒度で・最新の情報で更新）。

もとは data/ikkan.json（fetch_ikkan.py が国の統計から取り直す）と辞書のキー（nw_ik_*・nw_ck_*・nw_it_*・gf_it_*・gf_ig_*・gf_ic_*）。
<!-- LIVE:ikkan:BEGIN/END --> と <!-- LIVE:chuko:BEGIN/END --> の間は人も AI も直接書かない。片方の節に項目を足すときは、もう片方にも同じ項目を足す。
最近の動きのカードは build_trends.py（data/trends.json の nw-ikkan・nw-chuko）。

使い方: python3 .github/scripts/build_ikkan.py [--check]    終了コード 0=よい / 1=だめ・古い
"""
import html
import json
import re
import sys

PAGE, BOOK = "nationwide.html", "data/ikkan.json"
E = lambda t: html.escape(t, quote=False)

ROWS = {"ik": [("gf_ig_1", "gimu"), ("gf_ig_2", "sho"), ("gf_ig_3", "chu")], "ck": [("gf_ik_1", "chuto"), ("gf_ik_2", "heisetsu"), ("gf_ik_3", "renkei")]}
OWN = [("gf_ik_na", 1), ("gf_ik_pu", 2), ("gf_ik_pr", 3)]


def comma(n):
    return f"{n:,}"


class Page:
    def __init__(self, ja, book):
        self.ja, self.b, self.out = ja, book, []

    def add(self, *lines):
        self.out += ["      " + x for x in lines]

    def text(self, key, fill=None, rich=False):
        """(属性, 中身)。fill＝文の中の {n} などに入れる数"""
        t = self.ja[key]
        attr = f' data-i18n{"-html" if rich else ""}="{key}"'
        if fill:
            attr += ' data-fill="' + "|".join(f"{k}={v}" for k, v in fill.items()) + '"'
            t = re.sub(r"\{(\w+)\}", lambda m: str(fill[m[1]]), t)
        return attr, t if rich else E(t)

    def tag(self, el, key, fill=None, rich=False, cls=""):
        a, t = self.text(key, fill, rich)
        return f"<{el}{f' class={chr(34)}{cls}{chr(34)}' if cls else ''}{a}>{t}</{el}>"

    # ---- 図
    def by(self, s):
        now, top = self.b["now"], max(self.b["now"][k]["total"] for _, k in ROWS[s])
        g = {"ik": "g-ikkan", "ck": "g-chuko"}[s]
        o = [f'<figure class="gf" id="{g}-by">', f'  <figcaption>{self.tag("h4", "gf_it_by_h")}{self.tag("p", "gf_it_by_s", {"y": self.b["year"]}, cls="gf-sub")}</figcaption>',
             '  <ul class="gf-lg">' + "".join(f'<li><i class="gf-a{c}" aria-hidden="true"></i>{self.tag("span", k)}</li>' for k, c in OWN) + "</ul>", '  <ul class="gf-sl gf-sl--case">']
        for k, d in ROWS[s]:
            x = now[d]
            parts = [(key, c, v) for (key, c), v in zip(OWN, x["by"]) if v]
            o.append(f'    <li><span class="gf-l">{self.tag("span", k)} <small>{comma(x["total"])}</small></span><span class="gf-s" aria-hidden="true" style="--w:{x["total"] / top * 100:.1f}">'
                     + "".join(f'<i class="gf-a{c}" style="--v:{v}"></i>' for _, c, v in parts) + '</span><span class="gf-n">'
                     + "".join(f'<span><i class="gf-a{c}" aria-hidden="true"></i>{self.tag("span", key, cls="visually-hidden")} {comma(v)}</span>' for key, c, v in parts) + "</span></li>")
        return o + ["  </ul>", "</figure>"]

    def years(self, s):
        ys, g = self.b["years"][{"ik": "gimu", "ck": "chuko"}[s]], {"ik": "g-ikkan", "ck": "g-chuko"}[s]
        last = max(map(int, ys))
        span = range(max(2016, last - 11), last + 1)
        top = max(ys.values())
        o = [f'<figure class="gf" id="{g}-yr">', f'  <figcaption>{self.tag("h4", "gf_it_yr_h")}{self.tag("p", f"gf_it_yr_{s}", cls="gf-sub")}</figcaption>', '  <ol class="gf-v">']
        for y in span:
            v = ys.get(str(y))
            o.append(f'    <li><b>{v}</b><i style="--v:{v / top * 100:.0f}"></i><span dir="ltr">{y % 100:02d}</span></li>' if v else f'    <li class="gf-na"><b>?</b><i></i><span dir="ltr">{y % 100:02d}</span></li>')
        return o + ["  </ol>", "</figure>"]

    def survey(self, s, side):
        sv, p, g = self.b["survey"][s][side], {"ik": "gf_ig", "ck": "gf_ic"}[s], {"ik": "g-ikkan", "ck": "g-chuko"}[s]
        o = [f'<figure class="gf" id="{g}-{side}">', f'  <figcaption>{self.tag("h4", f"gf_it_{side}_h")}{self.tag("p", f"gf_it_sv_{s}", cls="gf-sub")}</figcaption>', '  <ul class="gf-h gf-h--case">']
        for n, v in enumerate(sv, 1):
            o.append(f'    <li>{self.tag("span", f"{p}_{side[0]}{n}", cls="gf-l")}<span class="gf-t"><i{" class=" + chr(34) + "gf-c1" + chr(34) if side == "hard" else ""} style="--v:{v}" aria-hidden="true"></i><b dir="ltr">{v}%</b></span></li>')
        return o + ["  </ul>", "</figure>"]

    # ---- 節（2つとも同じ順・同じ項目）
    def section(self, s):
        now, y = self.b["now"], self.b["year"]
        pupils = lambda k: {"n": comma(now[k]["total"]), "k": comma(now[k]["pupils"])}
        forms = {"ik": [("gf_ig_1", "nw_it_nk", pupils("gimu")), ("nw_ik_n2", "nw_it_n2", {"n": comma(now["sho"]["total"]), "k": comma(now["chu"]["total"])}), ("nw_ik_n3", None, None)],
                 "ck": [("gf_ik_1", "nw_it_nk", pupils("chuto")), ("gf_ik_2", "nw_it_n", {"n": comma(now["heisetsu"]["total"])}), ("gf_ik_3", "nw_it_n", {"n": comma(now["renkei"]["total"])})]}[s]
        bld = {"ik": {"n": now["gimu"]["total"], "a": now["gimu"]["form"][0], "b": now["chu"]["form"][2]}, "ck": {"n": now["heisetsu"]["aichi_by"][1]}}[s]
        near = {"ik": [("nw_ik_near1", {"y": y, "n": now["gimu"]["aichi"]}), ("nw_ik_near2", None), ("nw_ik_near3", None)],
                "ck": [("nw_ck_near1", {"n": now["heisetsu"]["aichi_by"][1]}), ("nw_ck_near2", {"y": y, "n": now["renkei"]["aichi"]}), ("nw_ck_near3", None)]}[s]
        self.out = []
        self.add('<div class="nw-card nw-it">', f'  {self.tag("p", f"nw_{s}_p", rich=True)}', f'  {self.tag("h3", "nw_it_form", cls="nw-card-title")}', '  <ul class="nw-forms">')
        for n, (name, nk, fill) in enumerate(forms, 1):
            self.add(f'    <li><b>{self.tag("span", name)}</b>' + (f' {self.tag("span", nk, fill, cls="nw-n")}' if nk else "") + self.tag("p", f"nw_{s}_f{n}") + "</li>")
        self.add("  </ul>", f'  {self.tag("p", f"nw_{s}_bld", bld, rich=True)}', "</div>")
        self.add(self.tag("h3", "nw_it_num", cls="nw-it-h"), '<div class="gf-grid">', *("  " + x for x in self.by(s) + self.years(s)), "</div>")
        self.add('<div class="nw-card nw-it">', f'  {self.tag("h3", "nw_it_enter", cls="nw-card-title")}', f'  {self.tag("p", f"nw_{s}_in")}', "</div>")
        self.add(self.tag("h3", "nw_it_good", cls="nw-it-h"), '<div class="gf-grid nw-it-sv">', *("  " + x for x in self.survey(s, "good") + self.survey(s, "hard")), "</div>", self.tag("p", "nw_it_sv", cls="gf-foot nw-it-foot"))
        self.add('<div class="nw-card nw-it">', f'  {self.tag("h3", "nw_it_near", cls="nw-card-title")}', '  <ul class="point-list">', *(f"    {self.tag('li', k, f)}" for k, f in near), "  </ul>",
                 *([f'  <p><a href="about.html#nearby" class="card-link" data-i18n="nw_ik_near_link">{E(self.ja["nw_ik_near_link"])}</a></p>'] if s == "ik" else []), "</div>")
        link = {"ik": ("about.html", "nationwide_s5_link"), "ck": ("analysis.html#rev-highschool", "nw_ck_here_link")}[s]
        self.add('<div class="nw-card nw-it">', f'  {self.tag("h3", "nw_it_here", cls="nw-card-title")}', f'  {self.tag("p", f"nw_{s}_here")}', f'  <p><a href="{link[0]}" class="card-link" data-i18n="{link[1]}">{E(self.ja[link[1]])}</a></p>', "</div>")
        self.add(f'<p class="clubs-src">{self.tag("span", f"nw_{s}_src", {"y": y})} {self.tag("span", "nw_it_auto")}</p>')
        return "\n".join(self.out)


def main():
    book, ja, page = json.load(open(BOOK, encoding="utf-8")), json.load(open("data/i18n/ja.json", encoding="utf-8")), open(PAGE, encoding="utf-8").read()
    x = book["now"]["chu"]["form"]
    if max(x) != x[2]:
        print("注意: 小中一貫の中学校で、施設分離型がいちばん多い形ではなくなった（nw_ik_bld の文を見直す）")
    p, new = Page(ja, book), page
    for mark, s in (("ikkan", "ik"), ("chuko", "ck")):
        body = p.section(s)
        new, n = re.subn(rf"(<!-- LIVE:{mark}:BEGIN[^>]*-->\n).*?( *<!-- LIVE:{mark}:END -->)", lambda m: m[1] + body + "\n" + m[2], new, flags=re.S)
        if n != 1:
            print(f"NG: {PAGE} に LIVE:{mark} の印が無い")
            return 1
    if new == page:
        print("OK")
        return 0
    if "--check" in sys.argv:
        print(f"NG: {PAGE} の一貫教育の節が古い（build_ikkan.py を実行）")
        return 1
    with open(PAGE, "w", encoding="utf-8") as f:
        f.write(new)
    print(f"一貫教育の2節を書き出した（{book['year']}年度）")
    return 0


if __name__ == "__main__":
    sys.exit(main())
