#!/usr/bin/env python3
"""パブコメジェネレータの「箇所の中身」（data/pubcom_gen/cases/<ID>.json）を自動で作るときの道具（2026-12-13）。

pubcom-summary.yml の gen_case ジョブが呼ぶ。AI の工程は信用しない前提なので、起案・訳の結果は auto_pubcom/ に書かせ、
必ず「.git/config を戻し、フックを切り、.github/ を main から取り直した」あとに take で取り込む。
書き方の決まりは docs/claude/pubcom-gen-brief.md、検査は check_pubcom_gen.py（auto_gates.py check 33）。

使い方:
  pubcom_gen_take.py pending [--skip=ID,ID]   中身がまだ無く、資料の本文がある募集中の案件を1つ出す（無ければ何も出さない）
  pubcom_gen_take.py src                      auto_pubcom/gen.json（ja・en）から、訳す分だけの auto_pubcom/gen-src.json を作る
  pubcom_gen_take.py scope                    作業ツリーの変更が AI の書いてよい場所だけかを確かめる
  pubcom_gen_take.py take                     scope を確かめ、gen.json と gen.<言語>.json を1つにまとめて data/pubcom_gen/cases/<ID>.json に書く
環境変数 ID に案件のページID（pending のほか）。失敗の理由は /tmp/fail_reason.txt。
"""
import datetime
import glob
import json
import os
import re
import subprocess
import sys

OTHER = ("pt", "vi", "tl", "es", "zh", "id", "ko", "ne", "tr", "my", "ur", "th")
WORK = "auto_pubcom/"
CASE_DIR = "data/pubcom_gen/cases/"
OK = re.compile(r"^(auto_pubcom/(case|gen|gen-src|gen\.(%s))\.json|auto_pubcom/check\.log"
                r"|data/official_pages/pubcom_cases/[0-9]+-[A-Za-z0-9_-]+\.txt|data/pubcom_gen/cases/[0-9]+\.json)$" % "|".join(OTHER))


def fail(msg):
    open("/tmp/fail_reason.txt", "w", encoding="utf-8").write(msg + "\n")
    print("::error::" + msg.splitlines()[0])
    print(msg)
    sys.exit(1)


def load(p):
    try:
        with open(p, encoding="utf-8") as f:
            return json.load(f)
    except Exception as e:
        fail(f"{p} が読めない: {e}")


def pending(skip):
    today = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=9))).date().isoformat()
    gen = json.load(open("data/pubcom.json", encoding="utf-8")).get("gen", [])
    for c in sorted(gen, key=lambda x: x.get("end", "")):   # 締め切りの近いものから
        cid = str(c.get("id", ""))
        if not re.fullmatch(r"\d{4,6}", cid) or cid in skip or os.path.isfile(f"{CASE_DIR}{cid}.json"):
            continue
        if c.get("start", "") <= today < c.get("end", "") and glob.glob(f"data/official_pages/pubcom_cases/{cid}-*.txt"):
            return cid
    return None


def points(cid):
    p = f"data/pubcom_summary/{cid}.json"
    return {l: v.get("points", []) for l, v in load(p)["lang"].items()} if os.path.isfile(p) else {}


def src():
    d = load(WORK + "gen.json")
    out = {}
    try:
        for b in d["base"]:
            nk = [x["k"] for x in b.get("n", [])][:2]
            one = {}
            for l in ("ja", "en"):
                x = d["lang"][l][b["k"]]
                one[l] = {"l": x["l"], "n": {k: x["n"][k] for k in nk}, "ask": x["ask"][:2]}
                if "ref" not in b:   # ref の箇所の説明は、要約ページの訳を使い回す
                    one[l]["d"] = x["d"]
            out[b["k"]] = one
    except (KeyError, TypeError) as e:
        fail(f"auto_pubcom/gen.json の形が違う: {e!r}")
    with open(WORK + "gen-src.json", "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
    print(f"訳す箇所 {len(out)}")


def scope():
    out = subprocess.check_output(["git", "status", "--porcelain", "--untracked-files=all"], text=True)
    bad = [l[3:].strip().strip('"') for l in out.splitlines() if not OK.match(l[3:].strip().strip('"'))]
    if bad:
        fail("AI が書いてよい範囲の外を変更しました:\n" + "\n".join(bad[:50]))


def take(cid):
    scope()
    d = load(WORK + "gen.json")
    if str(d.get("id")) != cid:
        fail(f"id が違う: {d.get('id')} / {cid}")
    pts = points(cid)
    try:
        lang = {l: d["lang"][l] for l in ("ja", "en")}
        for l in OTHER:
            t, o = load(f"{WORK}gen.{l}.json"), {}
            for b in d["base"]:
                x = t[b["k"]]
                o[b["k"]] = {"l": x["l"], "d": pts[l][b["ref"]]["body"] if "ref" in b else x["d"], "n": x.get("n", {}), "ask": x["ask"]}
            lang[l] = o
        for b in d["base"]:          # 要約の文を使うと書いた箇所は、ja・en もその文にそろえる
            if "ref" in b:
                for l in ("ja", "en"):
                    lang[l][b["k"]]["d"] = pts[l][b["ref"]]["body"]
        keep = {"id": cid, "made": d["made"], "sources": d["sources"], "base": d["base"], "lang": lang}
    except (KeyError, TypeError, IndexError) as e:
        fail(f"起案か訳の形が違う: {e!r}")
    os.makedirs(CASE_DIR, exist_ok=True)
    with open(f"{CASE_DIR}{cid}.json", "w", encoding="utf-8") as f:
        json.dump(keep, f, ensure_ascii=False, indent=1)
        f.write("\n")
    print(f"{CASE_DIR}{cid}.json に書いた")


def main():
    mode = sys.argv[1] if len(sys.argv) > 1 else ""
    if mode == "pending":
        skip = set()
        for a in sys.argv[2:]:
            if a.startswith("--skip="):
                skip |= {x for x in a[7:].split(",") if x}
        cid = pending(skip)
        if cid:
            print(cid)
        return
    cid = os.environ.get("ID", "")
    if not re.fullmatch(r"\d{4,6}", cid):
        sys.exit("ID が無い")
    {"src": src, "scope": scope, "take": lambda: take(cid)}.get(mode, lambda: sys.exit(__doc__))()


if __name__ == "__main__":
    main()
