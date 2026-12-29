#!/usr/bin/env python3
"""決めた日になったら、サイトのバージョンを上げる（2026-12-30 ユーザー指示「1月1日に自動でバージョンアップ」）。

中身は .github/version_next.json に全言語ぶん先に書いてあり、AI も外部への通信も使わない。
日付の前と、もう上げたあとは何もしない。release-version.yml が呼ぶ。

  python3 .github/scripts/apply_version.py [--now 2027-01-01] [--no-build]
終了コード：0 = 上げた ／ 2 = 今日はすることがない ／ 1 = 失敗
"""
import json
import re
import sys
from datetime import datetime, timedelta, timezone

NEXT = ".github/version_next.json"
UPDATES, OPS = "data/site-updates.json", "data/ops_calendar.json"


def load(p):
    with open(p, encoding="utf-8") as f:
        return json.load(f)


def text(p):
    with open(p, encoding="utf-8") as f:
        return f.read()


def write(p, s):
    with open(p, "w", encoding="utf-8") as f:
        f.write(s)


def dump(p, d):
    write(p, json.dumps(d, ensure_ascii=False, indent=2) + "\n")


def main(argv):
    now = argv[argv.index("--now") + 1] if "--now" in argv else \
        datetime.now(timezone(timedelta(hours=9))).date().isoformat()
    n = load(NEXT)
    mark, hk = f"Ver.{n['version']}", n["hist_key"]
    cur = load("data/i18n/ja.json")
    if now < n["date"]:
        print(f"{mark} は {n['date']} から。今日（{now}）は何もしません。")
        return 2
    if mark + "<" in cur["site_version"] or hk in cur:
        print(f"{mark} にはもう上げてあります。")
        return 2

    # 書く前に、全部の置き場所がそろっているかを見る（途中まで書いて止まらないように）
    langs = list(n["site_version"])
    prev = f"site_hist_{int(hk.rsplit('_', 1)[1]) - 1}"
    dicts = {l: load(f"data/i18n/{l}.json") for l in langs}
    html = text("site.html")
    errs = [f"{l}: {k} が無い" for l, d in dicts.items() for k in ("site_version", prev) if k not in d]
    errs += [f"{l}: 訳が無い" for l in langs if not n["site_hist"].get(l)]
    ver = re.compile(r'(<p class="site-version" data-i18n-html="site_version">).*?(</p>)')
    last = re.compile(rf'([ \t]*)<li data-i18n="{prev}">.*?</li>\n')
    errs += [f"site.html: {name} の行が1つに決まらない" for name, r in (("版", ver), (prev, last)) if len(r.findall(html)) != 1]
    if errs:
        print("✗ 何も書いていません：\n  " + "\n  ".join(errs))
        return 1

    for l, d in dicts.items():
        out = {}
        for k, v in d.items():
            out[k] = n["site_version"][l] if k == "site_version" else v
            if k == prev:
                out[hk] = n["site_hist"][l]
        dump(f"data/i18n/{l}.json", out)
    html = ver.sub(lambda m: m[1] + n["site_version"]["ja"] + m[2], html)
    html = last.sub(lambda m: m[0] + f'{m[1]}<li data-i18n="{hk}">{n["site_hist"]["ja"]}</li>\n', html)
    write("site.html", html)

    up = load(UPDATES)
    if not any(it["ja"] == n["update"]["ja"] for it in up["updates"]):
        up["updates"].insert(0, {"date": n["date"], **n["update"]})
        dump(UPDATES, up)

    ops = load(OPS)
    left = [it for it in ops["items"] if it["id"] != n["ops_id"]]
    if len(left) != len(ops["items"]):
        ops["items"] = left
        dump(OPS, ops)

    md = text("CLAUDE.md")
    md2 = re.sub(r"\*\*Version: Ver\.([\d.]+) as of ([\d-]+)\*\* \(",
                 lambda m: f"**Version: {mark} as of {n['date']}** ({n['claude_reason']}; Ver.{m[1]} was {m[2]} — ", md, count=1)
    md2 = md2.replace(f"–`{prev}`)", f"–`{hk}`)", 1)
    if md2 == md:
        print("⚠ CLAUDE.md の Version の行が見つかりません（サイトの表示には関係しません）")
    else:
        write("CLAUDE.md", md2)
    print(f"✓ {mark}（{n['date']}）を書きました。")

    if "--no-build" not in argv:
        import i18n_job   # 生成物の作り直しと auto_gates.py は、訳の取り込みと同じ手順を使う
        if not i18n_job.run_builds():
            return 1
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
