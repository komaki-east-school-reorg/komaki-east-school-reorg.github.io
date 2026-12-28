#!/usr/bin/env python3
"""パブコメジェネレータの「書いた文から箇所を選ぶ」（js/pubcom-read.js）を、見本の文で測る（2026-12-28）。

手元の実ブラウザ（Playwright の chromium）で本物の js を動かす。CI では回さない。
見本は .github/scripts/pubcom_read_samples.json。1件＝
  {"set", "c": 案件, "k": [期待する箇所], "ok": [あってもよい箇所], "st": 考え（""＝選ばない。文の中に問いの文があるときは、"" でも ask を選んでよい）,
   "re": [選ばれてもよい理由], "rq": [選ばれてもよい求めること], "t": 文}
set は a＝辞書を直す手がかりに使った文、b 以降＝辞書を固めたあとに書いた文。
**辞書や点の付け方を直したら、直す前の見本の数字は当てにせず、新しい set を書いて測ること**
（直すときに見た文は、当たって当然になる）。見本は測るためだけのもので、意見の書き方の例ではない。

使い方:
  python3 .github/scripts/test_pubcom_read.py [--set=b] [--show] [--words] [--samples=FILE]
      --show は、外れた文と、文ごとの行き先を出す。--words は、言葉の近さの表を使わずに測る
環境変数 KOMAKI_CHROME（chromium の実体）・KOMAKI_LIBS（足りない共有ライブラリの置き場）。
"""
import base64
import glob
import json
import os
import re
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
from check_pubcom_gen import excerpt  # noqa: E402

ARGS = {a.split("=")[0]: a.split("=", 1)[-1] for a in sys.argv[1:]}
JS = """([samples, cases, src, dict, table]) => {
  const R = window.KomakiPubcomRead, M = {};
  const T = table && R.openTable(Uint8Array.from(atob(table), c => c.charCodeAt(0)).buffer);
  return samples.map(x => {
    M[x.c] = M[x.c] || R.prepare(cases[x.c], src[x.c], dict, T);
    const s = R.split(x.t, 'ja'), t0 = performance.now(), r = R.read(M[x.c], s);
    return {s, r, ms: performance.now() - t0};
  });
}"""


def load():
    cases, src = {}, {}
    for f in glob.glob("data/pubcom_gen/cases/*.json"):
        c = json.load(open(f, encoding="utf-8"))
        cases[c["id"]] = c
        src[c["id"]] = {}
        for b in c["base"]:
            text = open("data/official_pages/pubcom_cases/" + b["src"]["f"], encoding="utf-8").read().split("\n---\n", 1)[-1]
            src[c["id"]][b["k"]] = excerpt(text.split("\n"), b["src"]["from"], b["src"]["to"]) or ""
    return cases, src


def main():
    samples = json.load(open(ARGS.get("--samples", ".github/scripts/pubcom_read_samples.json"), encoding="utf-8"))
    if "--set" in ARGS:
        samples = [x for x in samples if x["set"] in ARGS["--set"].split(",")]
    cases, src = load()
    from playwright.sync_api import sync_playwright
    if os.environ.get("KOMAKI_LIBS"):
        os.environ["LD_LIBRARY_PATH"] = os.environ["KOMAKI_LIBS"]
    exe = os.environ.get("KOMAKI_CHROME") or sorted(glob.glob(os.path.expanduser("~/.cache/ms-playwright/chromium-*/chrome-linux64/chrome")))[-1]
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=exe, args=["--no-sandbox", "--disable-gpu"])
        page = b.new_page()
        page.add_script_tag(path="js/pubcom-read.js")
        res = page.evaluate(JS, [samples, cases, src, json.load(open("data/pubcom_gen/read/ja.json", encoding="utf-8")),
                                 None if "--words" in ARGS else base64.b64encode(open("data/pubcom_gen/read/near-ja.bin", "rb").read()).decode()])
        b.close()
    tally = {}
    for x, r in zip(samples, res):
        ops = r["r"]["ops"]
        got, want, fine = {o["k"] for o in ops}, set(x["k"]), set(x["k"]) | set(x["ok"])
        cand = {k for q in r["r"]["rest"] for k in q["c"]}
        st = {o["stance"] for o in ops if o["stance"]}
        asked = any(re.search(r"(でしょうか|ですか|ますか|ましたか|ですかね|んですよね|のか|でしょう|[?？])[。？?]*$", q) for q in r["s"])
        items = [("re", v) for o in ops for v in o["reasons"]] + [("rq", v) for o in ops for v in o["reqs"]] + [("st", v) for v in st]
        bad = [f"{g}:{v}" for g, v in items if (v != x["st"] and not (v == "ask" and asked and not x["st"]) if g == "st" else v not in x[g])]
        for key in (x["set"], f"{x['set']} {x['c']}"):
            t = tally.setdefault(key, dict(n=0, want=0, hit=0, near=0, got=0, good=0, items=0, bad=0, rest=0, sents=0, any=0, ms=0))
            t["n"] += 1
            t["want"] += len(want)
            t["hit"] += len(want & got)
            t["near"] += len(want & (got | cand))
            t["got"] += len(got)
            t["good"] += len(got & fine)
            t["items"] += len(items)
            t["bad"] += len(bad)
            t["rest"] += len(r["r"]["rest"])
            t["sents"] += len(r["s"])
            t["any"] += bool(got & want)
            t["ms"] = max(t["ms"], r["ms"])
        if "--show" in ARGS and (want - got or got - fine or bad):
            print(f"--- {x['c']} 期待 {sorted(want)} 結果 {sorted(got)} 足りない {sorted(want - got)} 余分 {sorted(got - fine)} 項目 {bad}")
            where = {}
            for o in ops:
                for j in o["s"] + o["w"]:
                    where.setdefault(j, []).append(o["k"] + ("?" if j in o["weak"] else "") + ("*" if j in o["w"] else ""))
            for q in r["r"]["rest"]:
                where[q["n"]] = ["決められない", *q["c"]]
            for j, s in enumerate(r["s"]):
                print("    ", " ".join(where.get(j, ["?"])), "|", s[:60])
    for k, t in tally.items():
        print(f"{k:10} {t['n']:3}本  拾えた箇所 {t['hit']}/{t['want']}={t['hit'] / t['want']:.0%}（候補も入れて {t['near'] / t['want']:.0%}）"
              f"  余分でない {t['good']}/{t['got']}={t['good'] / max(1, t['got']):.0%}  1つは当たり {t['any']}/{t['n']}"
              f"  項目の間違い {t['bad']}/{t['items']}  決められない文 {t['rest']}/{t['sents']}  最長 {t['ms']:.0f}ms")


if __name__ == "__main__":
    main()
