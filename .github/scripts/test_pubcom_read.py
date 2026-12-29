#!/usr/bin/env python3
"""パブコメジェネレータの「書いた文から箇所を選ぶ」（js/pubcom-read.js）を、見本の文で測る（2026-12-28）。

手元の実ブラウザ（Playwright の chromium）で本物の js を動かす。CI では回さない。
見本は .github/scripts/pubcom_read_samples.json。1件＝
  {"set", "c": 案件, "k": [期待する箇所], "ok": [あってもよい箇所], "st": 考え（""＝選ばない。文の中に問いの文があるときは、"" でも ask を選んでよい）,
   "re": [選ばれてもよい理由], "rq": [選ばれてもよい求めること], "t": 文}
外国語の見本は "l"（言語）が付き、st・re・rq は無い（箇所だけを測る）。set w1＝英語の辞書を直す手がかりに使った文、w2＝13言語に訳した同じ16本。
set two・three＝外国語の要旨の短い文（困りごと・賛否と自己紹介。1文では箇所が決まらないことが多いので、gist() を直接呼んで見る）。
set は a＝辞書を直す手がかりに使った文、b 以降＝辞書を固めたあとに書いた文。
要旨（gist）は、"g"＝要旨に入っていてよい文の一部（どれか1つ）と "me"＝入ってはいけない自己紹介の一部で測る（set h＝要旨のために
書いた日本語20本。箇所の正解は無い。英語の w2 にも付けてある）。どの見本でも、要旨の文が書いた文から外れていないかを見る。
**辞書や点の付け方を直したら、直す前の見本の数字は当てにせず、新しい set を書いて測ること**
（直すときに見た文は、当たって当然になる）。見本は測るためだけのもので、意見の書き方の例ではない。

使い方:
  python3 .github/scripts/test_pubcom_read.py [--set=b] [--lang=pt] [--show] [--gist] [--words] [--samples=FILE]
      --show は、外れた文と、文ごとの行き先を出す。--gist は、要旨の全部を出す。--words は、言葉の近さの表を使わずに測る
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
JS = """([samples, cases, src, dict, table, own]) => {
  const R = window.KomakiPubcomRead, M = {};
  const T = table && R.openTable(Uint8Array.from(atob(table), c => c.charCodeAt(0)).buffer);
  return samples.map(x => {
    const l = x.l || 'ja', k = l + x.c;
    M[k] = M[k] || R.prepare(cases[x.c], src[x.c], dict, x.l ? null : T, own[l]);
    const s = R.split(x.t, l), t0 = performance.now(), r = R.read(M[k], s);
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
    if "--lang" in ARGS:
        samples = [x for x in samples if x.get("l", "ja") in ARGS["--lang"].split(",")]
    cases, src = load()
    own = {l: json.load(open(f"data/pubcom_gen/read/{l}.json", encoding="utf-8")) for l in {x["l"] for x in samples if "l" in x} | {"en"}}
    also = re.search(r"ALSO_EN = /\^\(([a-z|]+)\)", open("js/pubcom.js", encoding="utf-8").read()).group(1).split("|")   # 英語の辞書も当てる言語
    own = {l: dict(d, en=own["en"]) if l in also else d for l, d in own.items()}
    from playwright.sync_api import sync_playwright
    if os.environ.get("KOMAKI_LIBS"):
        os.environ["LD_LIBRARY_PATH"] = os.environ["KOMAKI_LIBS"]
    exe = os.environ.get("KOMAKI_CHROME") or sorted(glob.glob(os.path.expanduser("~/.cache/ms-playwright/chromium-*/chrome-linux64/chrome")))[-1]
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=exe, args=["--no-sandbox", "--disable-gpu"])
        page = b.new_page()
        page.add_script_tag(path="js/pubcom-read.js")
        res = page.evaluate(JS, [samples, cases, src, json.load(open("data/pubcom_gen/read/ja.json", encoding="utf-8")),
                                 None if "--words" in ARGS else base64.b64encode(open("data/pubcom_gen/read/near-ja.bin", "rb").read()).decode(), own])
        b.close()
    tally = {}
    for x, r in zip(samples, res):
        ops = r["r"]["ops"]
        got, want, fine = {o["k"] for o in ops}, set(x.get("k", [])), set(x.get("k", [])) | set(x.get("ok", []))
        cand = {k for q in r["r"]["rest"] for k in q["c"]}
        st = {o["stance"] for o in ops if o["stance"]}
        asked = any(re.search(r"(でしょうか|ですか|ますか|ましたか|ですかね|んですよね|のか|でしょう|[?？])[。？?]*$", q) for q in r["s"])
        items = [("re", v) for o in ops for v in o["reasons"]] + [("rq", v) for o in ops for v in o["reqs"]] + [("st", v) for v in st]
        bad = [] if "l" in x or "k" not in x else [f"{g}:{v}" for g, v in items if (v != x["st"] and not (v == "ask" and asked and not x["st"]) if g == "st" else v not in x[g])]
        for key in ((f"{x['set']} {x['l']}",) if "l" in x else (x["set"], f"{x['set']} {x['c']}")):
            t = tally.setdefault(key, dict(n=0, want=0, hit=0, near=0, got=0, good=0, items=0, bad=0, rest=0, sents=0, any=0, ms=0,
                                          ops=0, empty=0, key=0, keyhit=0, me=0, far=0, long=0))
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
            for o in ops:   # 要旨
                mine = [r["s"][j] for j in o["s"] + o["w"]]
                t["ops"] += 1
                t["empty"] += not o["gist"]
                t["long"] = max(t["long"], len(o["gist"]))
                t["far"] += bool(o["gist"]) and not any(any(o["gist"][n:n + 8].lower() in q.lower() for n in range(max(1, len(o["gist"]) - 8))) for q in mine)
                if any(w in q for w in x.get("g", []) for q in mine):
                    t["key"] += 1
                    t["keyhit"] += any(w in o["gist"] for w in x["g"])
                t["me"] += any(w in o["gist"] for w in x.get("me", []))
        if "--gist" in ARGS and "g" in x:
            for o in ops:
                print(f"--- {o['k']} | {' / '.join(r['s'][j] for j in sorted(o['s'] + o['w']))}\n     要旨 {o['gist'] or '（空）'}")
        if "--show" in ARGS and "k" in x and (want - got or got - fine or bad):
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
        if t["want"]:
            print(f"{k:10} {t['n']:3}本  拾えた箇所 {t['hit']}/{t['want']}={t['hit'] / t['want']:.0%}（候補も入れて {t['near'] / t['want']:.0%}）"
                  f"  余分でない {t['good']}/{t['got']}={t['good'] / max(1, t['got']):.0%}  1つは当たり {t['any']}/{t['n']}"
                  f"  項目の間違い {t['bad']}/{t['items']}  決められない文 {t['rest']}/{t['sents']}  最長 {t['ms']:.0f}ms")
        print(f"{k:10} 要旨 {t['ops']}件  空 {t['empty']}  書いた文から外れた {t['far']}  最長 {t['long']}字"
              + (f"  要の文を選べた {t['keyhit']}/{t['key']}={t['keyhit'] / max(1, t['key']):.0%}  自己紹介が入った {t['me']}" if t["key"] else ""))


if __name__ == "__main__":
    main()
