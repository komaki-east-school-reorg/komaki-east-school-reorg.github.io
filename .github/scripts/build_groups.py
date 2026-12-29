#!/usr/bin/env python3
"""掲載の要望を受けて載せたクラブ・団体（data/listed_groups.json）を、clubs.html と community.html の
<!-- LIVE:groups:BEGIN/END --> の間に書く。2026-12-29。   使い方: build_groups.py [--check]"""
import html
import json
import re
import sys

PAGES = {"club": "clubs.html", "group": "community.html"}


def item(x, ja):
    e = html.escape
    ig = "instagram.com/" in x["url"]
    place = f'\n          <span class="club-place" lang="ja" translate="no">{e(x["place"])}</span>' if x.get("place") else ""
    k = "clubs_link_ig" if ig else "clubs_link_site"
    if x["url"]:
        link = f'<a href="{e(x["url"])}" target="_blank" rel="noopener nofollow" data-i18n="{k}">{ja[k]}</a>'
    else:                                # 案内のURLは任意（2026-12-30）。無いときは対象・曜日・費用を出す
        link = f'<span class="club-more" data-i18n="grp_nourl">{ja["grp_nourl"]}</span>'
        for f in ("who", "day", "fee"):
            if x.get(f):
                place += f'\n          <span class="club-more"><span data-i18n="req_f_{f}">{ja["req_f_" + f]}</span>：<span lang="ja" translate="no">{e(x[f])}</span></span>'
    return f'''        <div class="club-item">
          <span class="club-sport" data-i18n="{x["type"]}">{e(ja[x["type"]])}</span>
          <span class="club-name" translate="no">{e(x["name"])}</span>{place}
          <span class="club-links">
            {link}
          </span>
        </div>'''


def main():
    with open("data/listed_groups.json", encoding="utf-8") as f:
        items = json.load(f)["items"]
    with open("data/i18n/ja.json", encoding="utf-8") as f:
        ja = json.load(f)
    stale = []
    for kind, page in PAGES.items():
        with open(page, encoding="utf-8") as f:
            t = f.read()
        body = "\n".join(item(x, ja) for x in items if x["kind"] == kind)
        if not body and kind == "group":
            body = f'      <p class="club-note" data-i18n="grp_none">{ja["grp_none"]}</p>'
        new, n = re.subn(r"(<!-- LIVE:groups:BEGIN -->\n).*?(\n *<!-- LIVE:groups:END -->)", lambda m: m[1] + body + m[2], t, flags=re.S)
        if n != 1:
            print(f"NG: {page} に LIVE:groups の印が無い")
            return 1
        if new != t:
            stale.append(page)
            if "--check" not in sys.argv:
                with open(page, "w", encoding="utf-8") as f:
                    f.write(new)
    if stale and "--check" in sys.argv:
        print("NG: 載せた団体の一覧が古い（build_groups.py を実行）: " + ", ".join(stale))
        return 1
    print("OK")
    return 0


if __name__ == "__main__":
    sys.exit(main())
