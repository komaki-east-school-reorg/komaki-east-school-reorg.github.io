#!/usr/bin/env python3
"""pubcom-result.yml の AI の工程のあとに走る（2026-12-27）。pubcom_summary_take.py と同じ役割。

必ず「.git/config を戻し、フックを切り、.github/ を main から取り直した」あとに呼ぶこと。
  1. 作業ツリーの変更が、AI が書いてよい場所（auto_pubcom/result.json）と機械が用意したものだけかを確かめる
  2. auto_pubcom/result.json から決まったキーだけを data/pubcom_result/<ID>.json へ写す。
     **人数・件数・出し方・分け方の数は AI の値を使わず、市のページと表から機械で入れる**
  3. 意見ごとの要旨（auto_pubcom/rows-*.json）を確かめ、決まりに合う行だけを data/pubcom_match/<ID>.json へ入れる。
     合わない行は要旨だけを外す（番号と分け方は出る）。DROP（監査AIが誤りとした番号、コンマ区切り）の行も外す
  --zero：意見が0件の案件。AI を使わず、数だけの JSON を作る

環境変数 ID に案件のページID、TODAY に日付。
"""
import json
import os
import re
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import glob  # noqa: E402
import check_pubcom_result as cr  # noqa: E402
import pubcom_match as pm  # noqa: E402
import pubcom_result as pr  # noqa: E402
import term_rules  # noqa: E402

OK = re.compile(r"^(auto_pubcom/(case|result|rows-[0-9]+)\.json|auto_pubcom/(brief\.md|check\.log)"
                r"|data/official_pages/pubcom_cases/[0-9]+-[A-Za-z0-9_-]+\.(txt|table\.json)"
                r"|data/pubcom_(result|match)/[0-9]+\.json)$")


def stop(msg):
    with open("/tmp/fail_reason.txt", "w", encoding="utf-8") as f:
        f.write(msg + "\n")
    print("::error::" + msg.splitlines()[0])
    print(msg)
    sys.exit(1)


def row_texts(rows, over):
    """AI が書いた意見ごとの要旨のうち、検査に合うもの。"""
    drop = {int(x) for x in re.findall(r"\d+", os.environ.get("DROP", ""))}
    done, out, ng = pr.analyse([dict(r) for r in rows], over), {}, 0
    by = {r["no"]: r for r in done}
    corpus = "\n".join(cr.norm(r["op"]) + "\n" + cr.norm(r["ans"]) for r in rows)
    rules = term_rules.load_rules()
    for p in sorted(glob.glob("auto_pubcom/rows-*.json")):
        try:
            with open(p, encoding="utf-8") as f:
                xs = json.load(f)["rows"]
        except Exception as e:
            print(f"::warning::{p} が読めない: {e}")
            continue
        for x in xs if isinstance(xs, list) else []:
            no = x.get("no") if isinstance(x, dict) else None
            if no not in by or no in drop:
                continue
            t = {k: x.get(k) for k in ("ja", "en")}
            errs = cr.row_errors(by[no], t, corpus, rules)
            if errs:
                ng += 1
                print(f"No.{no} の要旨を外した: {errs[:3]}")
            else:
                out[no] = t
    print(f"意見ごとの要旨: {len(out)} / {len(rows)} 行（検査で外した {ng} 行）")
    return out


def main():
    cid = os.environ.get("ID", "")
    if not re.fullmatch(r"\d{4,6}", cid):
        sys.exit("ID が無い")
    counts = pr.counts_for(cid)
    d = {}
    if "--zero" not in sys.argv:
        out = subprocess.check_output(["git", "status", "--porcelain", "--untracked-files=all"], text=True)
        bad = [x[3:].strip().strip('"') for x in out.splitlines() if not OK.match(x[3:].strip().strip('"'))]
        if bad:
            stop("AI が書いてよい範囲の外を変更しました:\n" + "\n".join(bad[:50]))
        try:
            with open("auto_pubcom/result.json", encoding="utf-8") as f:
                d = json.load(f)
        except Exception as e:
            stop(f"auto_pubcom/result.json が読めない: {e}")
        if str(d.get("id")) != cid:
            stop(f"id が違う: {d.get('id')} / {cid}")
    elif counts.get("people") != 0:
        stop(f"意見0件と確かめられない（{counts}）")
    res = {"id": cid, "made": d.get("made") or os.environ.get("TODAY"), "counts": counts}
    if d:
        rows, files = pr.load_rows(cid)
        res["sources"] = sorted(glob.glob(f"{pr.CASE_DIR}/{cid}-result-*.txt")) + files
        res["over"] = d.get("over") or []
        try:
            res["kinds"] = pr.tally(pr.analyse(rows, res["over"])) if rows else None
        except Exception as e:
            stop(f"over の形がちがう: {e}")
        try:
            m = pm.build(cid, res["over"], row_texts(rows, res["over"]))
        except Exception as e:
            stop(f"照らし合わせのファイルを作れない: {e}")
        if m:
            pm.write(cid, m)
        res.update({"fix": d.get("fix"), "topics": d.get("topics"), "lang": d.get("lang")})
    os.makedirs("data/pubcom_result", exist_ok=True)
    with open(f"data/pubcom_result/{cid}.json", "w", encoding="utf-8") as f:
        json.dump(res, f, ensure_ascii=False, indent=2)
        f.write("\n")
    print(f"data/pubcom_result/{cid}.json に写した")


if __name__ == "__main__":
    main()
