#!/usr/bin/env python3
"""パブリックコメント案件の要約（data/pubcom_summary/<ID>.json）を機械で検査する。

2026-12-06 ユーザー指示（全自動の要約ページ、pubcom/<ID>.html）。要約は AI が書くので、
信用しない前提で、決まった形と根拠を決定的に確かめる。中身の読みの正しさは検証AIが見る。

検査すること:
  ・形：必須の14言語（ja / en / pt / vi / tl / es / zh / id / ko / ne / tr / my / ur / th。2026-12-12 に ur / th を追加）がそろい、
    要約・要点・3観点の【事実】と 🔎 の件数がすべての言語で ja と同じ
  ・件数と長さの上限（ja の文字数。ほかの言語は文字の幅が違うので上限を緩める）
  ・【事実】の quote（ja だけ）が sources の資料の本文に実在する（NFKC・空白を除いて照合。
    PDF の本文は文の途中で改行されているため）
  ・sources は data/official_pages/pubcom_cases/<ID>- で始まる実在のファイルだけ
  ・URL・HTML のタグや実体参照（&amp; など）を含まない
  ・ほかの言語の数字が ja（と出典の資料）に無い数字を持ち込んでいない（令和→西暦の換算は許す）
  ・data/term_rules.json の表記（外国語）
  ・🔎（当サイトの見方）にあおる語や「市は〜と決めた」型の断定が無い

使い方:
  python3 .github/scripts/check_pubcom_summary.py data/pubcom_summary/53096.json [...]
  python3 .github/scripts/check_pubcom_summary.py            # data/pubcom_summary/*.json をすべて

終了コード: 0 = 合格, 1 = 不合格
"""
import glob
import json
import os
import re
import sys
import unicodedata

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import term_rules  # noqa: E402

LANGS = ("ja", "en", "pt", "vi", "tl", "es", "zh", "id", "ko", "ne", "tr", "my", "ur", "th")
RELS = ("east", "edu", "kids")
SRC_DIR = "data/official_pages/pubcom_cases/"

# ja の文字数の上限。ほかの言語は × FOREIGN_FACTOR まで（ラテン文字・デーヴァナーガリー・ビルマ文字は長くなる）
LIMITS = {"lead": 140, "summary": 130, "h": 36, "body": 260, "where": 50,
          "fact": 180, "quote": 220, "view": 220}
FOREIGN_FACTOR = 4.5
COUNTS = {"summary": (3, 5), "points": (5, 7), "facts": (1, 4), "view": (1, 3)}
QUOTE_MIN = 8

BAD_TEXT = re.compile(r"https?://|www\.|<[^>]*>|&(?:amp|lt|gt|quot|nbsp|#\d+);", re.I)
# 🔎 に書かない語（あおり・断定・人を責める語）。増やすときは pubcom-summary.yml のプロンプトにも書く
HYPE_JA = re.compile(r"衝撃|必見|驚愕|大問題|暴挙|許せない|最悪|ひどい|絶対に|ありえない|大失敗|愚策")
DECIDED_JA = re.compile(r"市(?:は|が)[^。]{0,24}(?:決定した|決定しました|決めた|決めました|確定した|確定しました)")
NUM_RE = re.compile(r"\d+(?:[.,]\d+)*")


def norm(s):
    return re.sub(r"\s+", "", unicodedata.normalize("NFKC", s))


def ascii_digits(s):
    """デーヴァナーガリー（ne）・ビルマ文字（my）などの数字を 0-9 にそろえる。"""
    return "".join(str(unicodedata.decimal(c)) if c.isdigit() and not c.isascii()
                   and unicodedata.decimal(c, None) is not None else c
                   for c in unicodedata.normalize("NFKC", s))


def canon(n):
    """数の書き方の違いをそろえる。区切りは言語でちがう（en 30,193 / pt・es・id・tr・vi 30.193、
    小数は en 53.1 / pt・es・id・tr・vi 53,1）。3桁ごとの区切りは外し、残る1つの区切りを小数点にする。"""
    parts = re.split(r"[.,]", n)
    if len(parts) == 1:
        return n
    if all(len(x) == 3 for x in parts[1:]):
        return "".join(parts)                       # 1,071 / 1.071 / 30.193
    if len(parts) == 2:
        return parts[0] + "." + parts[1]            # 53.1 / 53,1
    return "".join(parts[:-1]) + "." + parts[-1]    # 1.234,5 / 1,234.5


def nums(s):
    return {canon(m.group(0)) for m in NUM_RE.finditer(ascii_digits(s))}


def walk(d):
    """言語1つ分の文を (場所, 種類, 文) で順に返す。"""
    yield "lead", "lead", d.get("lead", "")
    for i, s in enumerate(d.get("summary", [])):
        yield f"summary[{i}]", "summary", s
    for i, p in enumerate(d.get("points", [])):
        yield f"points[{i}].h", "h", p.get("h", "")
        yield f"points[{i}].body", "body", p.get("body", "")
        yield f"points[{i}].where", "where", p.get("where", "")
    for r in RELS:
        x = d.get("rel", {}).get(r, {})
        for i, f in enumerate(x.get("facts", [])):
            yield f"rel.{r}.facts[{i}].text", "fact", f.get("text", "")
            yield f"rel.{r}.facts[{i}].where", "where", f.get("where", "")
        for i, v in enumerate(x.get("view", [])):
            yield f"rel.{r}.view[{i}]", "view", v


def shape(d):
    """件数の形。言語の間で一致しなければならない。"""
    rel = d.get("rel", {})
    return (len(d.get("summary", [])), len(d.get("points", [])),
            tuple((len(rel.get(r, {}).get("facts", [])), len(rel.get(r, {}).get("view", [])))
                  for r in RELS))


def check_file(path, rules):
    errs = []
    try:
        with open(path, encoding="utf-8") as f:
            data = json.load(f)
    except (OSError, ValueError) as e:
        return [f"読めない JSON: {e}"]

    cid = str(data.get("id", ""))
    base = os.path.basename(path)
    if not re.fullmatch(r"\d{4,6}", cid):
        errs.append("id は数字のページID")
    elif base not in (f"{cid}.json",) and not base.startswith(cid):
        errs.append(f"ファイル名と id が合わない（{base} / {cid}）")
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", str(data.get("made", ""))):
        errs.append("made は YYYY-MM-DD")
    extra = set(data) - {"id", "made", "sources", "lang"}
    if extra:
        errs.append(f"知らないキー: {sorted(extra)}")

    # 出典の本文
    corpus_raw = ""
    srcs = data.get("sources")
    if not isinstance(srcs, list) or not srcs:
        errs.append("sources が空")
        srcs = []
    for s in srcs:
        if not isinstance(s, str) or not s.startswith(f"{SRC_DIR}{cid}-") or ".." in s or not s.endswith(".txt"):
            errs.append(f"sources は {SRC_DIR}{cid}-*.txt だけ: {s}")
            continue
        if not os.path.isfile(s):
            errs.append(f"sources のファイルが無い: {s}")
            continue
        with open(s, encoding="utf-8") as f:
            corpus_raw += f.read().split("\n---\n", 1)[-1] + "\n"
    corpus = norm(corpus_raw)
    corpus_nums = nums(corpus_raw)

    langs = data.get("lang")
    if not isinstance(langs, dict):
        return errs + ["lang が無い"]
    missing = [l for l in LANGS if l not in langs]
    if missing:
        errs.append(f"言語が足りない: {missing}")
    unknown = sorted(set(langs) - set(LANGS))
    if unknown:
        errs.append(f"知らない言語: {unknown}")
    ja = langs.get("ja")
    if not isinstance(ja, dict):
        return errs + ["ja が無い"]

    # ja の形と件数
    lo_hi = COUNTS
    n_sum, n_pts, rel_shape = shape(ja)
    if not lo_hi["summary"][0] <= n_sum <= lo_hi["summary"][1]:
        errs.append(f"ja: 要約は {lo_hi['summary']} 文（いま {n_sum}）")
    if not lo_hi["points"][0] <= n_pts <= lo_hi["points"][1]:
        errs.append(f"ja: 要点は {lo_hi['points']} 件（いま {n_pts}）")
    for r, (nf, nv) in zip(RELS, rel_shape):
        if not lo_hi["facts"][0] <= nf <= lo_hi["facts"][1]:
            errs.append(f"ja: rel.{r} の【事実】は {lo_hi['facts']} 件（いま {nf}）")
        if not lo_hi["view"][0] <= nv <= lo_hi["view"][1]:
            errs.append(f"ja: rel.{r} の 🔎 は {lo_hi['view']} 件（いま {nv}）")

    # quote（ja だけ）
    for r in RELS:
        for i, f in enumerate(ja.get("rel", {}).get(r, {}).get("facts", [])):
            q = f.get("quote", "")
            if not isinstance(q, str) or len(norm(q)) < QUOTE_MIN:
                errs.append(f"ja: rel.{r}.facts[{i}].quote が短すぎる・無い")
            elif len(q) > LIMITS["quote"]:
                errs.append(f"ja: rel.{r}.facts[{i}].quote が長すぎる（{len(q)}字）")
            elif corpus and norm(q) not in corpus:
                errs.append(f"ja: rel.{r}.facts[{i}].quote が資料に無い:「{q[:40]}…」")
            if BAD_TEXT.search(q or ""):
                errs.append(f"ja: rel.{r}.facts[{i}].quote に URL・タグ")

    ja_nums = set()
    for _, _, s in walk(ja):
        ja_nums |= nums(s)
    allowed_nums = ja_nums | corpus_nums
    allowed_nums |= {n.split(".")[0] for n in allowed_nums} | {n.lstrip("0") or "0" for n in allowed_nums}
    allowed_nums |= {str(int(n) + 2018) for n in allowed_nums if n.isdigit() and 1 <= int(n) <= 40}   # 令和→西暦
    allowed_nums |= {str(int(n) + 1988) for n in allowed_nums if n.isdigit() and 1 <= int(n) <= 31}   # 平成→西暦

    for lang in LANGS:
        d = langs.get(lang)
        if not isinstance(d, dict):
            continue
        extra = set(d) - {"lead", "summary", "points", "rel"}
        if extra:
            errs.append(f"{lang}: 知らないキー {sorted(extra)}")
        if shape(d) != shape(ja):
            errs.append(f"{lang}: 件数の形が ja と違う（{shape(d)} / ja {shape(ja)}）")
        if set(d.get("rel", {})) != set(RELS):
            errs.append(f"{lang}: rel は east / edu / kids の3つ")
        if lang != "ja":
            for r in RELS:
                for i, f in enumerate(d.get("rel", {}).get(r, {}).get("facts", [])):
                    if "quote" in f:
                        errs.append(f"{lang}: rel.{r}.facts[{i}] に quote（ja だけに書く）")
        for where, kind, s in walk(d):
            if not isinstance(s, str) or not s.strip():
                errs.append(f"{lang}: {where} が空")
                continue
            lim = LIMITS[kind] * (1 if lang == "ja" else FOREIGN_FACTOR)
            if len(s) > lim:
                errs.append(f"{lang}: {where} が長すぎる（{len(s)}字、上限 {int(lim)}）")
            if BAD_TEXT.search(s):
                errs.append(f"{lang}: {where} に URL・タグ・実体参照")
            if lang == "ja" and kind == "view":
                if HYPE_JA.search(s):
                    errs.append(f"ja: {where} にあおる語「{HYPE_JA.search(s).group(0)}」")
                if DECIDED_JA.search(s):
                    errs.append(f"ja: {where} に「市は〜と決めた」型の断定")
            if lang != "ja":
                stray = nums(s) - allowed_nums
                if stray:
                    errs.append(f"{lang}: {where} に ja・資料に無い数字 {sorted(stray)}")
                for rule, hit in term_rules.violations(lang, s, rules):
                    errs.append(f"{lang}: {where} 表記「{hit}」→ {rule['use']}（{rule['id']}）")
    return errs


def main():
    paths = [a for a in sys.argv[1:] if not a.startswith("--")] or sorted(glob.glob("data/pubcom_summary/*.json"))
    rules = term_rules.load_rules()
    bad = 0
    for p in paths:
        errs = check_file(p, rules)
        if errs:
            bad += 1
            for e in errs[:60]:
                print(f"NG: {p}: {e}")
        else:
            print(f"OK: {p}")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
