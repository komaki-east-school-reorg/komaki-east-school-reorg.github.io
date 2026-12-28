#!/usr/bin/env python3
"""パブコメジェネレータの「書いた文から箇所を選ぶ」で使う、言葉の近さの表を作る（2026-12-28。ふだんは回さない）。

もとは公開されている日本語の埋め込み表 hotchpotch/static-embedding-japanese（MIT ライセンス。
著作権表示は data/pubcom_gen/read/NOTICE.txt）。文を小さな言葉に区切り、言葉ごとの数字の列を平均すると、
言い方がちがっても意味の近い文どうしが近い値になる。端末の中の足し算とかけ算だけで済み、AI の呼び出しも通信も無い。
サイトに置く大きさにするため、日本語に要らない行を捨て、128列・4ビットに縮める（見本の文で効き目が変わらないことを確かめた）。

使い方:
  python3 .github/scripts/make_near_table.py <tokenizer.json> <model.safetensors>
  （どちらも https://huggingface.co/hotchpotch/static-embedding-japanese の 0_StaticEmbedding/ から取る）
出力: data/pubcom_gen/read/near-ja.bin
  先頭4バイト＝見出し（JSON, UTF-8）の長さ、見出し {dim, n, scale:[列ごとの倍率], unk, words:"改行区切り"}、
  言葉の出やすさ n バイト（-値×8 を丸めたもの）、数字の列 n×dim/2 バイト（1バイトに2つ、7 を引いて scale を掛ける）
"""
import json
import re
import struct
import sys

import numpy as np

DIM, OUT = 128, "data/pubcom_gen/read/near-ja.bin"
OK = re.compile(r"^[▁\u3000-\u30ff\u4e00-\u9fff々ー0-9a-z、。！？!?,.()%・「」]+$")
LATIN = re.compile(r"▁?(sns|dv|pta|ict|lgbt\w*|ai|kpi|led|wifi|web|line|pr|bus|pc|app|youtube|instagram|npo|adhd|gps|aed|atm|ev|co2|pdf|url|dx|jr|cd|dvd|tv|ok|ng|qr)")


def main():
    vocab = json.load(open(sys.argv[1], encoding="utf-8"))["model"]["vocab"]
    raw = open(sys.argv[2], "rb").read()
    head = struct.unpack("<Q", raw[:8])[0]
    shape = json.loads(raw[8:8 + head])["embedding.weight"]["shape"]
    table = np.frombuffer(raw, dtype="<f4", offset=8 + head).reshape(shape)
    rows = [(i, w, s) for i, (w, s) in enumerate(vocab)
            if i > 3 and OK.match(w) and (not re.search("[a-z]", w) or len(w) <= 2 or LATIN.fullmatch(w))]
    a = table[[i for i, _, _ in rows], :DIM]
    scale = np.percentile(np.abs(a), 99, axis=0) / 7
    q = (np.clip(np.round(a / scale), -7, 7) + 7).astype(np.uint8)
    packed = (q[:, 0::2] << 4 | q[:, 1::2]).tobytes()
    info = json.dumps({"dim": DIM, "n": len(rows), "scale": [round(float(x), 3) for x in scale],
                       "unk": round(min(s for _, s in vocab) - 10, 1), "words": "\n".join(w for _, w, _ in rows)},
                      ensure_ascii=False, separators=(",", ":")).encode()
    score = bytes(min(255, round(-s * 8)) for _, _, s in rows)
    with open(OUT, "wb") as f:
        f.write(struct.pack("<I", len(info)) + info + score + packed)
    print(OUT, len(rows), "語", 4 + len(info) + len(score) + len(packed), "バイト")


if __name__ == "__main__":
    main()
