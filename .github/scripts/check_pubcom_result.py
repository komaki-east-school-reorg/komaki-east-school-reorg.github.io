#!/usr/bin/env python3
"""パブリックコメントの結果の要約（data/pubcom_result/<ID>.json）を機械で検査する。2026-12-27。

要約は AI が書くので信用しない前提で、決まった形と根拠を確かめる（読みの正しさは監査AIが見る）。
  ・人数・件数・出し方・分け方の数が、市のページと表から機械で数えたものと同じ
  ・fix（計画が変わったところ）と topics（論点）の番号が表に実在し、quote がその番号の「市の考え方」にある
  ・分け方「計画を直した」（fix）は、市の回答にその言い回しがあるときだけ。逆に、計画を直すという回答を落としていない
  ・ja の文が市の資料・出された意見の文と COPY_RUN 字以上同じ並びでない（原文を載せない決まり）
  ・照らし合わせのファイル（data/pubcom_match/<ID>.json）の印と分け方が表と同じで、意見ごとの要旨（ja・en）も同じ決まりを守る
  ・14言語の件数がそろい、ja・資料に無い数字・URL・タグ・表記のゆれ・あおる語が無い

使い方:
  python3 .github/scripts/check_pubcom_result.py [data/pubcom_result/<ID>.json ...]
終了コード: 0 = 合格, 1 = 不合格
"""
import glob
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pubcom_match as pm  # noqa: E402
import pubcom_result as pr  # noqa: E402
import term_rules  # noqa: E402
from check_pubcom_summary import BAD_TEXT, FOREIGN_FACTOR, HYPE_JA, LANGS, norm, nums  # noqa: E402

LIMITS = {"lead": 160, "fix": 180, "h": 36, "op": 200, "ans": 240, "quote": 260}
MAX_FIX, TOPICS = 12, (1, 10)
MAX_OVER = 0.25          # 機械の分け方を AI が直してよい割合（これより多いなら機械の規則のほうを直す）
COPY_RUN = 26
KEYS = {"id", "made", "counts", "sources", "over", "kinds", "fix", "topics", "lang"}


def walk(d):
    yield "lead", "lead", d.get("lead", "")
    for i, x in enumerate(d.get("fix", [])):
        yield f"fix[{i}]", "fix", x
    for i, t in enumerate(d.get("topics", [])):
        for k in ("h", "op", "ans"):
            yield f"topics[{i}].{k}", k, t.get(k, "") if isinstance(t, dict) else ""


def copied(s, corpus):
    z = norm(s)
    return next((z[i:i + COPY_RUN] for i in range(len(z) - COPY_RUN + 1) if z[i:i + COPY_RUN] in corpus), None)


ROW_LIMITS = {"op": 130, "ans": 110}
# 「今後の参考・検討」（later）の回答の要旨に、決まっていないことが分かる言葉があるか（2026-12-27 の試しで1件、決まったように読めた）
OPEN_JA = re.compile("検討|参考|研究|協議|今後|これから|考え|予定|伝え|共有|調査|調整|目指|めざ|見直|と同じ")


def fact_nums(text, extra=()):
    """資料にある数字（令和→西暦・「07」→「7」などの読みかえも含む）。"""
    ok = nums(text) | {str(n) for n in extra}
    ok |= {n.split(".")[0] for n in ok} | {n.lstrip("0") or "0" for n in ok}
    return ok | {str(int(n) + b) for n in list(ok) for b, m in ((2018, 40), (1988, 31)) if n.isdigit() and 1 <= int(n) <= m}


def row_errors(row, t, corpus, rules):
    """意見1行ぶんの要旨（{"ja": {op, ans[]}, "en": …}）の NG。take はこれが空でない行の要旨を外す。"""
    errs, ok = [], fact_nums(row["op"] + "\n" + row["ans"], [row["no"]])
    if not isinstance(t, dict) or set(t) != {"ja", "en"}:
        return ["ja と en だけ"]
    for lang, x in t.items():
        if not isinstance(x, dict) or set(x) != {"op", "ans"} or not isinstance(x["ans"], list) or len(x["ans"]) != len(row["secs"]):
            return [f"{lang}: op と、まとまりと同じ数の ans"]
        for i, (kind, s) in enumerate([("op", x["op"])] + [("ans", a) for a in x["ans"]]):
            if not isinstance(s, str) or (not s.strip() and not (i and row["secs"][i - 1].get("ref"))):
                errs.append(f"{lang}: {kind} が空")
                continue
            if len(s) > ROW_LIMITS[kind] * (1 if lang == "ja" else FOREIGN_FACTOR):
                errs.append(f"{lang}: 長すぎる（{len(s)}字）")
            if BAD_TEXT.search(s):
                errs.append(f"{lang}: URL・タグ・実体参照")
            if lang == "ja":
                if HYPE_JA.search(s) or "市民は" in s:
                    errs.append("ja: あおる語・「市民」")
                if nums(s) - ok and not row["secs"][i - 1].get("ref"):
                    errs.append(f"ja: 資料に無い数字 {sorted(nums(s) - ok)}")
                if copied(s, corpus):
                    errs.append(f"ja: 資料の文と{COPY_RUN}字以上同じ")
                if i and row["secs"][i - 1]["k"] == "later" and not OPEN_JA.search(s):
                    errs.append("ja: 検討・参考にするという答えなのに、決まったように読める")
            else:
                if nums(s) - ok - fact_nums(json.dumps(t["ja"], ensure_ascii=False)):
                    errs.append(f"{lang}: 資料に無い数字")
                errs += [f"{lang}: 表記「{hit}」→ {rule['use']}" for rule, hit in term_rules.violations(lang, s, rules)]
    return errs


def check_match(d, rows, corpus, rules):
    """data/pubcom_match/<ID>.json：印と分け方は表から作り直したものと同じか、要旨は決まりどおりか。"""
    p = f"{pm.OUT_DIR}/{d['id']}.json"
    if not rows:
        return [f"表が無いのに {p} がある"] if os.path.exists(p) else []
    try:
        with open(p, encoding="utf-8") as f:
            m = json.load(f)
        texts = {r["no"]: r["t"] for r in m["rows"] if "t" in r}
    except (OSError, ValueError, KeyError, TypeError) as e:
        return [f"{p} が読めない: {e}"]
    errs, by = [], {r["no"]: r for r in pr.analyse([dict(r) for r in rows], d.get("over") or [])}
    for no, t in texts.items():
        errs += [f"{p} No.{no}: {e}" for e in (row_errors(by[no], t, corpus, rules) if no in by else ["表に無い番号"])]
    if not errs and pm.build(d["id"], d.get("over") or [], texts) != m:
        errs.append(f"{p} の印・分け方が表と違う（作り直す）")
    return errs


def check_file(path, rules):
    try:
        with open(path, encoding="utf-8") as f:
            d = json.load(f)
    except (OSError, ValueError) as e:
        return [f"読めない JSON: {e}"]
    errs, cid = [], str(d.get("id", ""))
    if os.path.basename(path) != f"{cid}.json" or not re.fullmatch(r"\d{4,6}", cid):
        return [f"ファイル名と id が合わない（{cid}）"]
    if set(d) - KEYS:
        errs.append(f"知らないキー: {sorted(set(d) - KEYS)}")
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", str(d.get("made", ""))):
        errs.append("made は YYYY-MM-DD")
    page = pr.counts_for(cid)
    # スナップショットは市が一覧から外すと消えることがあるので、無いときは比べない
    if page and page != d.get("counts"):
        errs.append(f"人数・件数が市のページと違う（{d.get('counts')} / 市 {page}）")
    counts = d.get("counts") or {}
    if "lang" not in d:
        if counts.get("people") != 0:
            errs.append("文が無い（文なしで出せるのは意見0件の案件だけ）")
        return errs

    srcs, text = d.get("sources") or [], ""
    for s in srcs:
        if not re.fullmatch(rf"{re.escape(pr.CASE_DIR)}/{cid}-result-[A-Za-z0-9_-]+\.(txt|table\.json)", str(s)) or not os.path.isfile(s):
            errs.append(f"sources に使えない・無いファイル: {s}")
        elif s.endswith(".txt"):
            with open(s, encoding="utf-8") as f:
                text += f.read().split("\n---\n", 1)[-1] + "\n"
    if not text:
        return errs + ["結果の資料の本文が無い"]
    rows, _ = pr.load_rows(cid)
    corpus = norm(text) + "\n" + "\n".join(norm(r["op"]) + "\n" + norm(r["ans"]) for r in rows)

    fix, topics, over = d.get("fix"), d.get("topics"), d.get("over") or []
    if not isinstance(fix, list) or not isinstance(topics, list) or not isinstance(over, list):
        return errs + ["fix・topics・over は配列"]
    raw = {r["no"]: [dict(s) for s in r["secs"]] for r in pr.analyse([dict(r) for r in rows])}
    for o in over:
        secs = raw.get(o.get("no") if isinstance(o, dict) else None, [])
        i = o.get("i") if isinstance(o, dict) else None
        if not isinstance(i, int) or not 0 <= i < len(secs) or o.get("k") not in pr.KINDS:
            errs.append(f"over の番号・まとまり・分け方がちがう: {o}")
            continue
        if len(norm(o.get("quote", ""))) < 8 or norm(o["quote"]) not in norm(secs[i]["t"]):
            errs.append(f"over No.{o['no']}({i}) の quote がその回答に無い")
        if "fix" in (o["k"], secs[i]["k"]) and o["k"] != secs[i]["k"]:
            errs.append(f"over No.{o['no']}({i})：「計画を直した」は機械の判定から変えられない")
    n_secs = sum(len(x) for x in raw.values())
    if len(over) > max(3, n_secs * MAX_OVER):
        errs.append(f"over が多すぎる（{len(over)} / {n_secs}）")
    kinds, own_fix = {}, set()
    if rows and not errs:
        done = pr.analyse([dict(r) for r in rows], over)
        if pr.tally(done) != d.get("kinds"):
            errs.append(f"分け方の数が表と違う（{d.get('kinds')} / 表 {pr.tally(done)}）")
        kinds = {r["no"]: {s["k"] for s in r["secs"]} for r in done}
        own_fix = {r["no"] for r in done if any(s["k"] == "fix" and not s.get("ref") for s in r["secs"])}
    ans = {r["no"]: norm(r["ans"]) for r in rows}
    if len(fix) > MAX_FIX or not TOPICS[0] <= len(topics) <= TOPICS[1]:
        errs.append(f"fix は {MAX_FIX} 件まで、topics は {TOPICS} 件（いま {len(fix)} / {len(topics)}）")
    for name, xs in (("fix", fix), ("topics", topics)):
        for i, x in enumerate(xs):
            w = f"{name}[{i}]"
            if not isinstance(x, dict) or set(x) - {"nos", "k", "quote"}:
                errs.append(f"{w} は nos・quote（topics は k も）だけ")
                continue
            nos, q = x.get("nos") or [], x.get("quote", "")
            if rows and (not nos or [n for n in nos if n not in ans]):
                errs.append(f"{w}: 番号が空か、表に無い（{nos}）")
                continue
            if not isinstance(q, str) or len(norm(q)) < 8 or len(q) > LIMITS["quote"]:
                errs.append(f"{w}: quote は8〜{LIMITS['quote']}字")
            elif not (any(norm(q) in ans[n] for n in nos) if rows else norm(q) in corpus):
                errs.append(f"{w}: quote がその番号の「市の考え方」に無い:「{q[:40]}…」")
            ks = ["fix"] if name == "fix" else x.get("k")
            if not isinstance(ks, list) or not ks or set(ks) - set(pr.KINDS):
                errs.append(f"{w}: k は {pr.KINDS} から1つ以上")
            elif rows and kinds and set(ks) - set().union(*(kinds[n] for n in nos)):
                errs.append(f"{w}: その番号の回答に無い分け方 {sorted(set(ks) - set().union(*(kinds[n] for n in nos)))}")
            elif not rows and "fix" in ks and pr.classify(q)[0] != "fix":
                errs.append(f"{w}: 「計画を直した」の言い回しが quote に無い")
    lost = own_fix - {n for x in fix if isinstance(x, dict) for n in x.get("nos") or []}
    if lost:
        errs.append(f"計画を直すという回答が fix に入っていない: No.{sorted(lost)}")

    langs = d["lang"] if isinstance(d["lang"], dict) else {}
    if set(langs) != set(LANGS):
        errs.append(f"言語がそろっていない（足りない {sorted(set(LANGS) - set(langs))}・余分 {sorted(set(langs) - set(LANGS))}）")
    ja = langs.get("ja") or {}
    ok_nums = fact_nums(text + "\n" + json.dumps([counts, d.get("kinds")]), ans)
    errs += check_match(d, rows, corpus, rules)
    for lang, x in langs.items():
        if not isinstance(x, dict) or set(x) - {"lead", "fix", "topics"} or not isinstance(x.get("fix"), list) or not isinstance(x.get("topics"), list):
            errs.append(f"{lang}: lead・fix・topics だけ")
            continue
        if (len(x["fix"]), len(x["topics"])) != (len(fix), len(topics)):
            errs.append(f"{lang}: 件数が fix・topics と違う")
        for where, kind, s in walk(x):
            if not isinstance(s, str) or not s.strip():
                errs.append(f"{lang}: {where} が空")
                continue
            if len(s) > LIMITS[kind] * (1 if lang == "ja" else FOREIGN_FACTOR):
                errs.append(f"{lang}: {where} が長すぎる（{len(s)}字）")
            if BAD_TEXT.search(s):
                errs.append(f"{lang}: {where} に URL・タグ・実体参照")
            stray = nums(s) - ok_nums - (set() if lang == "ja" else nums(" ".join(t for _, _, t in walk(ja))))
            if stray:
                errs.append(f"{lang}: {where} に資料に無い数字 {sorted(stray)}")
            if lang == "ja":
                if HYPE_JA.search(s):
                    errs.append(f"ja: {where} にあおる語")
                c = copied(s, corpus)
                if c:
                    errs.append(f"ja: {where} が資料の文と{COPY_RUN}字以上同じ:「{c}」→ 自分の言葉で書き直す")
            else:
                for rule, hit in term_rules.violations(lang, s, rules):
                    errs.append(f"{lang}: {where} 表記「{hit}」→ {rule['use']}（{rule['id']}）")
    return errs


def main():
    paths = [a for a in sys.argv[1:] if not a.startswith("--")] or sorted(glob.glob("data/pubcom_result/*.json"))
    rules, bad = term_rules.load_rules(), 0
    for p in paths:
        errs = check_file(p, rules)
        bad += bool(errs)
        for e in errs[:60]:
            print(f"NG: {p}: {e}")
        if not errs:
            print(f"OK: {p}")
    if not paths:
        print("OK: 結果の要約はまだ無い")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
