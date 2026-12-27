#!/usr/bin/env python3
"""pubcom-summary.yml の AI の工程のあとに走る（2026-12-06）。

必ず「.git/config を戻し、フックを切り、.github/ を main から取り直した」あとに呼ぶこと（ワークフローの run に書いてある）。
  1. 作業ツリーの変更が、AI が書いてよい場所（auto_pubcom/ の case.json・summary.json と、取り込んだ資料の本文・
     前の要約の削除）だけかを確かめる。外があれば止める（exit 1、理由は /tmp/fail_reason.txt）
  2. auto_pubcom/summary.json から id・made・sources・ties・lang だけを写して data/pubcom_summary/<ID>.json にする

環境変数 ID に案件のページID。
"""
import json
import os
import re
import subprocess
import sys

OK = re.compile(r"^(auto_pubcom/(case|summary|need)\.json|data/official_pages/pubcom_cases/[0-9]+-[A-Za-z0-9_-]+\.(txt|table\.json)"
                r"|data/pubcom_summary/[0-9]+\.json)$")


def main():
    cid = os.environ.get("ID", "")
    if not re.fullmatch(r"\d{4,6}", cid):
        sys.exit("ID が無い")
    out = subprocess.check_output(["git", "status", "--porcelain", "--untracked-files=all"], text=True)
    bad = [l[3:].strip().strip('"') for l in out.splitlines() if not OK.match(l[3:].strip().strip('"'))]
    if bad:
        msg = "AI が書いてよい範囲の外を変更しました:\n" + "\n".join(bad[:50])
        print("::error::" + msg.splitlines()[0])
        print(msg)
        open("/tmp/fail_reason.txt", "w", encoding="utf-8").write(msg + "\n")
        sys.exit(1)
    try:
        d = json.load(open("auto_pubcom/summary.json", encoding="utf-8"))
    except Exception as e:
        open("/tmp/fail_reason.txt", "w", encoding="utf-8").write(f"auto_pubcom/summary.json が読めない: {e}\n")
        sys.exit(f"auto_pubcom/summary.json が読めない: {e}")
    if str(d.get("id")) != cid:
        open("/tmp/fail_reason.txt", "w", encoding="utf-8").write(f"id が違う: {d.get('id')} / {cid}\n")
        sys.exit(f"id が違う: {d.get('id')} / {cid}")
    os.makedirs("data/pubcom_summary", exist_ok=True)
    keep = {"id": cid, "made": d.get("made"), "sources": d.get("sources"), "ties": d.get("ties"), "lang": d.get("lang")}
    if keep["ties"] is None:
        del keep["ties"]
    with open(f"data/pubcom_summary/{cid}.json", "w", encoding="utf-8") as f:
        json.dump(keep, f, ensure_ascii=False, indent=2)
        f.write("\n")
    print(f"data/pubcom_summary/{cid}.json に写した")


if __name__ == "__main__":
    main()
