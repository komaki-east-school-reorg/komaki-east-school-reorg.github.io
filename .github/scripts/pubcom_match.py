#!/usr/bin/env python3
"""結果の資料に載った意見を、読者の端末の中で照らし合わせるためのファイル（data/pubcom_match/<ID>.json）を作る。2026-12-27。

pubcom/<ID>.html の「あなたの意見は、どう扱われたか」（js/pubcom-mine.js）が使う。AI は使わない。
**意見と回答の原文は入れない。** 入れるのは、
  ・行ごとの g：意見の文を3文字ずつに切った並びの印（ハッシュ24ビット、base64）。文には戻さず、重なりを数えるだけ
  ・行ごとの s：回答のまとまりの分け方 k と、見出し＋回答の印 g
  ・行ごとの t：当サイトの言葉の要旨（ja・en。AI が書き、check_pubcom_result.py が確かめる。無い行もある）
      {"ja": {"op": "…", "ans": ["まとまりごと"]}, "en": {…}}。先の番号と同じ回答（参照）は、その番号の文を写す
      （元のまとまりを1つに決められないときは「No.◯ への回答と同じ。」）
印の作り方（KEEP・hash24・grams）は js/pubcom-mine.js と同じ。直すときは両方を直し、確かめる。

使い方:
  python3 .github/scripts/pubcom_match.py ID [--texts=FILE …]   # 作る（FILE は {"rows": [{no, ja, en}]}）
"""
import base64
import json
import os
import sys
import unicodedata

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pubcom_result as pr  # noqa: E402

OUT_DIR = "data/pubcom_match"
SAME = {"ja": "No.{} への回答と同じ。", "en": "Same as the reply to No. {}."}


def plain(s):
    """文字・数字・結合記号だけにした、小文字の並び。"""
    return "".join(c for c in unicodedata.normalize("NFKC", s).lower() if unicodedata.category(c)[0] in "LNM")


def hash24(s):
    h = 0x811C9DC5
    for c in s:
        h = ((h ^ ord(c)) * 0x01000193) & 0xFFFFFFFF
    return (h ^ (h >> 24)) & 0xFFFFFF


def grams(s):
    z = plain(s)
    return sorted({hash24(z[i:i + 3]) for i in range(len(z) - 2)})


def pack(gs):
    return base64.b64encode(b"".join(g.to_bytes(3, "big") for g in gs)).decode()


def ref_of(rows, s):
    """参照のまとまり → 元の (番号, まとまりの番号)。見出しが同じもの、無ければ最初のまとまり。たどれなければ None。"""
    by, seen = {r["no"]: r for r in rows}, set()
    while s.get("ref"):
        if s["ref"] in seen or s["ref"] not in by:
            return None
        seen.add(s["ref"])
        r = by[s["ref"]]
        i = next((i for i, x in enumerate(r["secs"]) if s["h"] and pr.squash(x["h"]) == pr.squash(s["h"])), None)
        if i is None:
            if len(r["secs"]) != 1:
                return None
            i = 0
        at, s = (r["no"], i), r["secs"][i]
    return at


def build(cid, over, texts):
    """texts は {番号: {"ja": {op, ans[]}, "en": {…}}}（参照のまとまりの ans は空文字）。表が無ければ None。"""
    rows = pr.analyse(pr.load_rows(cid)[0], over)
    if not rows:
        return None
    out = []
    for r in rows:
        x = {"no": r["no"], "g": pack(grams(r["op"])),
             "s": [{"k": s["k"], "g": pack(grams(s["h"] + s["t"]))} for s in r["secs"]]}
        t = texts.get(r["no"])
        if t:
            x["t"] = {}
            for lang in ("ja", "en"):
                ans = []
                for i, s in enumerate(r["secs"]):
                    a = t[lang]["ans"][i]
                    at = ref_of(rows, s) if s.get("ref") and not a else None
                    if at and at[0] in texts:
                        a = texts[at[0]][lang]["ans"][at[1]]
                    if s.get("ref") and not a:      # 元のまとまりを1つに決められない・元の番号の要旨が無い
                        a = SAME[lang].format(s["ref"])
                    ans.append(a)
                x["t"][lang] = {"op": t[lang]["op"], "ans": ans}
        out.append(x)
    return {"id": cid, "rows": out}


def write(cid, d):
    os.makedirs(OUT_DIR, exist_ok=True)
    with open(f"{OUT_DIR}/{cid}.json", "w", encoding="utf-8") as f:
        json.dump(d, f, ensure_ascii=False, separators=(",", ":"))
        f.write("\n")


def main():
    a = [x for x in sys.argv[1:] if not x.startswith("--")]
    if len(a) != 1:
        sys.exit(__doc__)
    texts = {}
    for f in (x[8:] for x in sys.argv[1:] if x.startswith("--texts=")):
        with open(f, encoding="utf-8") as fh:
            texts.update({r["no"]: {k: r[k] for k in ("ja", "en")} for r in json.load(fh)["rows"]})
    d = build(a[0], (), texts)
    if d:
        write(a[0], d)
    print(f"{a[0]}: " + (f"{len(d['rows'])}行・要旨 {len(texts)}行" if d else "表が無いので作らない"))


if __name__ == "__main__":
    main()
