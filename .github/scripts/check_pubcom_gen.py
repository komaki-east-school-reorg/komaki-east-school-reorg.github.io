#!/usr/bin/env python3
"""パブコメジェネレータの案件ごとの中身（data/pubcom_gen/cases/<ID>.json）を機械で検査する。

2026-12-12 ユーザー指示（パブコメジェネレータの高性能化）。箇所ごとの「案に書いてあること」「使える数字」
「考えるための問い」は、2026年12月の4件が手書き、そのあとは AI が書く。どちらも信用しない前提で、
形と根拠を決定的に確かめる。問いが片寄っていないかなど、中身の読みは監査AI・人が見る。

1案件1ファイル：
  {"id", "made", "sources": [資料の本文のファイル],
   "base": [{"k", "p", "src": {"f", "from", "to"}, "ref" か "dq", "sub": [{"k", "p"}], "n": [{"k", "quote"}]}],
   "lang": {"ja": {"<箇所の k>": {"l", "d", "sub": {"<k>": 文}, "n": {"<k>": 文}, "ask": [文]}}, "en": …}}
  ・base は言語によらない部分。p は資料のページ、src は資料の本文のうちこの箇所の範囲（from の行から to の行の手前まで。
    to が null ならファイルの終わりまで）。AI に渡す参考の本文に使い、画面には出さない
  ・ref は d の出どころが要約ページの要点（data/pubcom_summary/<ID>.json の points の番号）であること、
    dq は d の根拠になる資料の原文。どちらかが要る。quote は数字の根拠になる資料の原文。dq・quote も画面に出さない
  ・lang.ja の l・sub・n は、意見文にもそのまま入る
  ・sub（市の資料の小見出し）は ja・en だけ。ほかの言語の画面では英語と日本語を並べて出す。
    n と ask は、ja・en 以外では先頭の2件だけでよい（訳す量を抑えるため。無いものは画面に出さない）

  ・pending（任意）は訳がまだの言語。日本語と英語ができたら先に公開し、訳したら消す（2026-12-13 ユーザー指示）

検査すること：言語がそろっているか、件数と並び、長さ、原文（dq・quote）と src の範囲が資料に実在するか、
  ja の数字が資料にあるか、ほかの言語の数字が ja と同じか、URL・タグ、あおる語・当サイトの見解、外国語の表記。

使い方:
  python3 .github/scripts/check_pubcom_gen.py                     # すべての案件・14言語
  python3 .github/scripts/check_pubcom_gen.py --langs=ja,en FILE  # 書きかけの確認（この言語だけ）

終了コード: 0 = 合格, 1 = 不合格
"""
import glob
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import term_rules  # noqa: E402
from check_pubcom_summary import BAD_TEXT, DECIDED_JA, HYPE_JA, norm, nums  # noqa: E402

LANGS = ("ja", "en", "pt", "vi", "tl", "es", "zh", "id", "ko", "ne", "tr", "my", "ur", "th")
SRC_DIR = "data/official_pages/pubcom_cases/"
CASE_DIR = "data/pubcom_gen/cases/"
LIMITS = {"l": 80, "d": 270, "sub": 60, "n": 110, "ask": 75, "quote": 220}   # ja の文字数
FOREIGN_FACTOR = 4.5
COUNTS = {"topics": (4, 16), "sub": (0, 9), "n": (0, 3), "ask": (2, 3)}
SRC_LEN = (150, 24000)   # src の範囲の文字数
PAGE_RE = re.compile(r"p\.\d{1,3}(?:〜\d{1,3})?(?:・p\.\d{1,3}(?:〜\d{1,3})?)*")
KEY_RE = re.compile(r"[a-z][a-z0-9]{0,11}")
# 問い・説明に書かない言い方（当サイトの見解を入れない。賛否のどちらかへ誘わない）
LEAD_JA = re.compile(r"当サイト|べきでは|べきです|問題ではありませんか|おかしくありませんか|不十分では|足りないのでは|と思いませんか")


def excerpt(lines, frm, to):
    """資料の本文の行から、from の行〜 to の行の手前を返す。見つからなければ None。
    行の比べ方は js/pubcom.js の excerpt() と同じ（NFKC・空白なしで1行まるごと一致。目次の行は「….. 12」が付くので当たらない）。"""
    a = norm(frm)
    start = next((i for i, l in enumerate(lines) if norm(l) == a), None)
    if start is None:
        return None
    if to is None:
        return "\n".join(lines[start:])
    b = norm(to)
    end = next((i for i in range(start + 1, len(lines)) if norm(lines[i]) == b), None)
    return None if end is None else "\n".join(lines[start:end])


def check_file(path, rules, want=LANGS):
    errs = []
    try:
        with open(path, encoding="utf-8") as f:
            data = json.load(f)
    except (OSError, ValueError) as e:
        return [f"読めない JSON: {e}"]
    cid = str(data.get("id", ""))
    if not re.fullmatch(r"\d{4,6}", cid):
        errs.append("id は数字のページID")
    elif not os.path.basename(path).startswith(cid):
        errs.append(f"ファイル名と id が合わない（{cid}）")
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", str(data.get("made", ""))):
        errs.append("made は YYYY-MM-DD")
    extra = set(data) - {"id", "made", "sources", "base", "pending", "lang"}
    if extra:
        errs.append(f"知らないキー: {sorted(extra)}")

    files = {}
    for s in data.get("sources") or []:
        if not isinstance(s, str) or not s.startswith(f"{SRC_DIR}{cid}-") or ".." in s or not s.endswith(".txt") \
                or not os.path.isfile(s):
            errs.append(f"sources は {SRC_DIR}{cid}-*.txt の実在のファイルだけ: {s}")
            continue
        with open(s, encoding="utf-8") as f:
            files[os.path.basename(s)] = f.read().split("\n---\n", 1)[-1]
    if not files:
        return errs + ["sources が無い"]
    corpus = norm("\n".join(files.values()))
    corpus_nums = nums("\n".join(files.values()))
    npts = 0
    sp = f"data/pubcom_summary/{cid}.json"
    if os.path.isfile(sp):
        npts = len(json.load(open(sp, encoding="utf-8"))["lang"]["ja"]["points"])

    base = data.get("base")
    lang = data.get("lang")
    if not isinstance(base, list) or not isinstance(lang, dict):
        return errs + ["base か lang が無い"]

    def count(name, n, where):
        lo, hi = COUNTS[name]
        if not lo <= n <= hi:
            errs.append(f"{where}: {name} は {lo}〜{hi} 件（いま {n}）")

    def quote_ok(q, where):
        if not isinstance(q, str) or len(norm(q)) < 8:
            errs.append(f"{where} の原文が短すぎる・無い")
        elif len(q) > LIMITS["quote"]:
            errs.append(f"{where} の原文が長すぎる（{len(q)}字）")
        elif norm(q) not in corpus:
            errs.append(f"{where} の原文が資料に無い:「{q[:40]}…」")

    count("topics", len(base), "base")
    seen = set()
    for t in base:
        k = t.get("k", "")
        w = f"base {k}"
        if not KEY_RE.fullmatch(k) or k in seen:
            errs.append(f"{w}: k は重ならない英小文字・数字")
        seen.add(k)
        ex = set(t) - {"k", "p", "src", "ref", "dq", "sub", "n"}
        if ex:
            errs.append(f"{w}: 知らないキー {sorted(ex)}")
        if not PAGE_RE.fullmatch(t.get("p") or ""):
            errs.append(f"{w}: p は「p.12」「p.12〜15」の形（{t.get('p')!r}）")
        if "ref" in t:
            if not isinstance(t["ref"], int) or not 0 <= t["ref"] < npts:
                errs.append(f"{w}: ref は要約の要点の番号 0〜{npts - 1}")
        else:
            quote_ok(t.get("dq"), f"{w} dq")
        s = t.get("src") or {}
        body = files.get(os.path.basename(s.get("f") or ""))
        if body is None:
            errs.append(f"{w}: src.f が sources に無い（{s.get('f')}）")
        else:
            x = excerpt(body.split("\n"), s.get("from") or "", s.get("to"))
            if x is None:
                errs.append(f"{w}: src の from / to の行が見つからない（{s.get('from')!r} 〜 {s.get('to')!r}）")
            elif not SRC_LEN[0] <= len(x) <= SRC_LEN[1]:
                errs.append(f"{w}: src の範囲が {len(x)} 字（{SRC_LEN[0]}〜{SRC_LEN[1]} 字に）")
        count("sub", len(t.get("sub", [])), w)
        count("n", len(t.get("n", [])), w)
        ks = [x.get("k", "") for x in t.get("sub", [])] + [x.get("k", "") for x in t.get("n", [])]
        if len(set(ks)) != len(ks) or not all(KEY_RE.fullmatch(x) for x in ks):
            errs.append(f"{w}: sub・n の k が重なるか、形が違う")
        for x in t.get("sub", []):
            if set(x) != {"k", "p"} or not PAGE_RE.fullmatch(x.get("p") or ""):
                errs.append(f"{w}: sub {x.get('k')} は k と p だけ（p.◯）")
        for x in t.get("n", []):
            if set(x) != {"k", "quote"}:
                errs.append(f"{w}: n {x.get('k')} は k と quote だけ")
            quote_ok(x.get("quote"), f"{w} n.{x.get('k')}")

    late = data.get("pending") or []   # 訳がまだの言語（画面では英語で出る。site_lint が知らせる）
    if set(late) - set(LANGS[2:]) or set(late) & set(lang):
        errs.append(f"pending に書けるのは、まだ訳の無い ja・en 以外の言語だけ: {late}")
    missing = [l for l in want if l not in lang and l not in late]
    if missing:
        errs.append(f"言語が足りない: {missing}")
    unknown = sorted(set(lang) - set(LANGS))
    if unknown:
        errs.append(f"知らない言語: {unknown}")
    pages = {n for t in base for n in re.findall(r"\d+", json.dumps([t.get("p"), t.get("sub")], ensure_ascii=False))}
    ja = lang.get("ja") or {}

    def walk(d, t, full=True):
        """箇所1つ分の文を (場所, 種類, 文)。"""
        yield "l", "l", d.get("l")
        yield "d", "d", d.get("d")
        for x in t.get("sub", []):
            if full or x["k"] in (d.get("sub") or {}):
                yield f"sub.{x['k']}", "sub", (d.get("sub") or {}).get(x["k"])
        for x in t.get("n", []):
            if full or x["k"] in (d.get("n") or {}):
                yield f"n.{x['k']}", "n", (d.get("n") or {}).get(x["k"])
        for i, a in enumerate(d.get("ask") or []):
            yield f"ask[{i}]", "ask", a

    for lg in want:
        L = lang.get(lg)
        if not isinstance(L, dict):
            continue
        if list(L) != [t.get("k") for t in base]:
            errs.append(f"{lg}: 箇所の並びが base と違う")
            continue
        for t in base:
            k, d = t["k"], L[t["k"]]
            w = f"{lg} {k}"
            if set(d) - {"l", "d", "sub", "n", "ask"}:
                errs.append(f"{w}: 知らないキー {sorted(set(d) - {'l', 'd', 'sub', 'n', 'ask'})}")
            full = lg in ("ja", "en")
            nks, sks = [x["k"] for x in t.get("n", [])], [x["k"] for x in t.get("sub", [])]
            got_n, got_s = list(d.get("n") or {}), list(d.get("sub") or {})
            if sorted(got_s) != sorted(sks) and (full or got_s):
                errs.append(f"{w}: sub のキーが base と違う（ja・en 以外は書かない）")
            if sorted(got_n) != sorted(nks) and (full or set(got_n) - set(nks) or not set(nks[:2]) <= set(got_n)):
                errs.append(f"{w}: n のキーが base と違う")
            count("ask", len(d.get("ask") or []), w)
            njs = len((ja.get(k) or {}).get("ask") or [])
            if len(d.get("ask") or []) != njs and (full or len(d.get("ask") or []) > njs):
                errs.append(f"{w}: ask の件数が ja と違う")
            jaw = {x[0]: x[2] or "" for x in walk(ja.get(k) or {}, t)}
            for where, kind, s in walk(d, t, full):
                if not isinstance(s, str) or not s.strip():
                    errs.append(f"{w}: {where} が空")
                    continue
                lim = LIMITS[kind] * (1 if lg == "ja" else FOREIGN_FACTOR)
                if len(s) > lim:
                    errs.append(f"{w}: {where} が長すぎる（{len(s)}字、上限 {int(lim)}）")
                if BAD_TEXT.search(s):
                    errs.append(f"{w}: {where} に URL・タグ・実体参照")
                if lg == "ja":
                    for rx, why in ((HYPE_JA, "あおる語"), (DECIDED_JA, "「市は〜と決めた」型の断定"), (LEAD_JA, "当サイトの見解・誘う言い方")):
                        if rx.search(s):
                            errs.append(f"{w}: {where} に{why}「{rx.search(s).group(0)}」")
                    stray = nums(s) - corpus_nums - pages
                    if kind in ("d", "n") and stray:
                        errs.append(f"{w}: {where} に資料に無い数字 {sorted(stray)}")
                    if kind == "ask" and not re.search(r"か[。？?]?$", s):
                        errs.append(f"{w}: {where} が問いの形（〜か。）でない")
                else:
                    a = nums(jaw.get(where, ""))
                    ok = a | {str(int(x) + y) for x in a if x.isdigit() and int(x) <= 40 for y in (2018, 1988)}
                    stray = nums(s) - ok
                    if kind != "l" and stray:
                        errs.append(f"{w}: {where} に ja に無い数字 {sorted(stray)}")
                    for rule, hit in term_rules.violations(lg, s, rules):
                        errs.append(f"{w}: {where} 表記「{hit}」→ {rule['use']}（{rule['id']}）")
    return errs


def main():
    want = LANGS
    for a in sys.argv[1:]:
        if a.startswith("--langs="):
            want = tuple(x for x in a[8:].split(",") if x in LANGS)
    paths = [a for a in sys.argv[1:] if not a.startswith("--")] or sorted(glob.glob(CASE_DIR + "*.json"))
    rules = term_rules.load_rules()
    bad = 0
    if not any(not a.startswith("--") for a in sys.argv[1:]):   # 画面の文（data/pubcom_gen/<言語>.json）の表記
        for lg in LANGS[1:]:
            f = f"data/pubcom_gen/{lg}.json"
            if os.path.isfile(f):
                for rule, hit in term_rules.violations(lg, open(f, encoding="utf-8").read(), rules):
                    bad += 1
                    print(f"NG: {f}: 表記「{hit}」→ {rule['use']}（{rule['id']}）")
    for p in paths:
        errs = check_file(p, rules, want)
        if errs:
            bad += 1
            for e in errs[:80]:
                print(f"NG: {p}: {e}")
        else:
            print(f"OK: {p}")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
