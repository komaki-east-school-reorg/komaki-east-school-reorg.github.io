#!/usr/bin/env python3
"""パブコメの要約ページで使い回す、確かめ済みの事実と実例の一覧（data/pubcom_examples.json）を機械で検査する。

2026-12-13 ユーザー指示（「東部・学校・子どもとの関わり」を具体的な場面と実際の例で）。一覧は人か Claude が原典を開いて書く。
自動作成のAI（pubcom-summary.yml）は、ここから id を選ぶだけで、新しい事実や例は書かない。

  now … 東部のいま。出どころは ref（ja.json のキー。サイトで確かめ済みの記述）か q（市の資料の原文）。lang.<言語> は t
  ex  … ほかの市の実例。src（リンク先 url・題名 t・本文の控え f）、extra（リンクしない控え。PDF など）、q（根拠の原文）、
        dref / dq（「小牧との違い」の根拠）、checked（確かめた日）。pop（人口）、lang.<言語> は h・t・like（小牧と似ている点）・diff、ja だけ say（意見文の【理由】に入る1文）

検査すること：14言語のそろいと長さ、q の原文が控えに実在するか、ja の数字が出どころにあるか、ほかの言語の数字が ja にあるか、
  リンク先が国・県・市の公式ページ（HTML。PDF は不可）か、now の飛び先が実在するか、「小牧と似ている点」「小牧との違い」と人口（pop）があるか、
  会社名・あおる語・誘う言い方・URL・タグ、外国語の表記（term_rules.json）。

使い方: python3 .github/scripts/check_pubcom_examples.py [--langs=ja,en]
終了コード: 0 = 合格, 1 = 不合格
"""
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import term_rules  # noqa: E402
from check_pubcom_gen import LEAD_JA  # noqa: E402
from check_pubcom_summary import BAD_TEXT, HYPE_JA, LANGS, norm, nums  # noqa: E402

PATH = "data/pubcom_examples.json"
SRC_DIR = "data/official_pages/"
LIMITS = {"now.t": 150, "h": 45, "t": 230, "like": 110, "diff": 130, "say": 150}
POP = "data/official_pages/examples/soumu-jinko.txt"   # 人口の根拠（総務省の人口表から、使った市だけ）
POP_MIN = 100000   # 小牧市（約15万人）と比べられる大きさ。過疎の町村の例は「小牧は過疎地とはちがう」と退けられる（2026-12-13 ユーザー指示）
FACTOR = 4.5
OFFICIAL = re.compile(r"^https://(?:[a-z0-9-]+\.)*(?:go\.jp|lg\.jp|city\.[a-z-]+(?:\.[a-z-]+)?\.jp|pref\.[a-z-]+\.jp)/[^\s\"'<>]*$")
COMPANY = re.compile(r"株式会社|有限会社|㈱|Co\., Ltd|Inc\.")
ID_RE = re.compile(r"[a-z][a-z0-9-]{2,24}")


def years(ns):
    """数字の集まりに、元号と西暦の換算を足す。"""
    out = set(ns) | {n.split(".")[0] for n in ns}
    for n in list(out):
        if n.isdigit():
            i = int(n)
            out |= {str(i + 2018), str(i + 1988)} if 1 <= i <= 40 else set()
            out |= {str(i - 2018)} if 2019 <= i <= 2060 else set()
            out |= {str(i - 1988)} if 1989 <= i <= 2019 else set()
    return out


def body(path, errs, w):
    if not isinstance(path, str) or not path.startswith(SRC_DIR) or ".." in path or not os.path.isfile(path):
        errs.append(f"{w}: 控えのファイルが無い（{path}）")
        return "", ""
    text = open(path, encoding="utf-8").read()
    head, _, main = text.partition("\n---\n")
    # ページの表題（「平成30年度…報告書」など）と更新日も、時点の根拠に使う
    up = " ".join(x[4:] for x in head.split("\n") if x.startswith(("更新日:", "表題:")))
    return head.split("\n", 1)[0].strip(), main + "\n" + up


def anchors(page):
    if not os.path.isfile(page):
        return None
    return set(re.findall(r'\bid="([^"]+)"', open(page, encoding="utf-8").read()))


def check(want=LANGS):
    errs = []
    data = json.load(open(PATH, encoding="utf-8"))
    ja_dict = json.load(open("data/i18n/ja.json", encoding="utf-8"))
    rules = term_rules.load_rules()
    seen = set()
    pops = set(re.findall(r"^\S+ (\d+)$", open(POP, encoding="utf-8").read(), re.M))
    pending = set(data.get("pending") or [])   # 訳がまだの言語（画面では英語で出る。訳したら消す）
    if pending - set(LANGS[2:]):
        errs.append(f"pending に書けるのは ja・en 以外の言語だけ: {sorted(pending - set(LANGS[2:]))}")

    def texts(w, kind, x, keys, src_nums, diff_nums=frozenset()):
        lang = x.get("lang") or {}
        miss = [l for l in want if l not in lang and l not in pending]
        if miss:
            errs.append(f"{w}: 言語が足りない {miss}")
        for l in want:
            d = lang.get(l)
            if not isinstance(d, dict):
                continue
            need = set(keys) | ({"say"} if kind == "ex" and l == "ja" else set())
            if l in pending and l not in ("ja", "en"):
                need -= {"like"} - set(d)   # 「似ている点」の訳がまだの言語（画面では英語）
            if set(d) != need:
                errs.append(f"{w} {l}: キーが違う（{sorted(set(d) ^ need)}）")
            for k in need & set(d):
                s = d[k]
                lim = LIMITS["now.t" if kind == "now" else k] * (1 if l == "ja" else FACTOR)
                if not isinstance(s, str) or not s.strip():
                    errs.append(f"{w} {l}.{k} が空")
                    continue
                if len(s) > lim:
                    errs.append(f"{w} {l}.{k} が長すぎる（{len(s)}字、上限 {int(lim)}）")
                if BAD_TEXT.search(s) or COMPANY.search(s):
                    errs.append(f"{w} {l}.{k} に URL・タグ・会社名")
                if l == "ja":
                    extra = diff_nums if k == "diff" else set()
                    if k == "like":   # 人口は総務省の表の数を万の単位に丸めたもの。15＝小牧市
                        extra = {str(round(x["pop"] / 10000)), "15"} | nums((lang.get("ja") or {}).get("diff", "")) | diff_nums
                    stray = nums(s) - years(src_nums | extra)
                    if stray:
                        errs.append(f"{w} ja.{k} に出どころに無い数字 {sorted(stray)}")
                    if HYPE_JA.search(s) or LEAD_JA.search(s):
                        errs.append(f"{w} ja.{k} にあおる語・誘う言い方")
                else:
                    jt = (lang.get("ja") or {}).get(k, "")
                    man = {str(int(n) * 10000) for n in re.findall(r"(\d+)万", jt)}   # 50万円 → 500,000 yen
                    stray = nums(s) - years(nums(jt)) - man
                    if stray:
                        errs.append(f"{w} {l}.{k} に ja に無い数字 {sorted(stray)}")
                    for rule, hit in term_rules.violations(l, s, rules):
                        errs.append(f"{w} {l}.{k} 表記「{hit}」→ {rule['use']}（{rule['id']}）")

    def quoted(w, items):
        n = set()
        for q in items or []:
            _, b = body(q.get("f"), errs, w)
            if norm(q.get("t") or "") not in norm(b) or len(norm(q.get("t") or "")) < 8:
                errs.append(f"{w}: 原文が資料に無い「{(q.get('t') or '')[:30]}…」")
            n |= nums(b)
        return n

    def refs(w, keys):
        n = set()
        for k in keys or []:
            if k not in ja_dict:
                errs.append(f"{w}: ja.json に {k} が無い")
            n |= nums(re.sub(r"<[^>]+>", "", ja_dict.get(k, "")))
        return n

    for kind in ("now", "ex"):
        for x in data.get(kind) or []:
            w = f"{kind}.{x.get('id')}"
            if not ID_RE.fullmatch(str(x.get("id"))) or (kind, x.get("id")) in seen:
                errs.append(f"{w}: id は重ならない英小文字・数字・ハイフン")
            seen.add((kind, x.get("id")))
            if not x.get("about"):
                errs.append(f"{w}: about（主題）が無い")
            if kind == "now":
                if not x.get("ref") and not x.get("q"):
                    errs.append(f"{w}: 出どころ（ref か q）が無い")
                texts(w, kind, x, ("t",), refs(w, x.get("ref")) | quoted(w, x.get("q")))
                page, _, frag = str(x.get("link")).partition("#")
                ids = anchors(page)
                if ids is None or (frag and frag not in ids):
                    errs.append(f"{w}: 飛び先が無い（{x.get('link')}）")
                continue
            if str(x.get("pop")) not in pops:
                errs.append(f"{w}: pop（人口）が {POP} の数と合わない（{x.get('pop')}）")
            elif x["pop"] < POP_MIN:
                errs.append(f"{w}: 人口 {POP_MIN} 人より小さい市町村の例は使わない（小牧市と比べられる都市から選ぶ）")
            if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", str(x.get("checked"))):
                errs.append(f"{w}: checked は YYYY-MM-DD")
            corpus = ""
            for s in x.get("src") or []:
                if not OFFICIAL.match(str(s.get("url"))) or str(s.get("url")).lower().endswith(".pdf"):
                    errs.append(f"{w}: リンク先は国・県・市の公式ページ（HTML）だけ（{s.get('url')}）")
                if not s.get("t"):
                    errs.append(f"{w}: 出典の題名が無い")
                u, b = body(s.get("f"), errs, w)
                if u != s.get("url") and not u.lower().endswith(".pdf"):
                    errs.append(f"{w}: 控えの URL がリンク先と違う（{s.get('f')}）")
                corpus += b + "\n"
            if not x.get("src"):
                errs.append(f"{w}: src が無い")
            for f in x.get("extra") or []:
                corpus += body(f, errs, w)[1] + "\n"
            if not x.get("q"):
                errs.append(f"{w}: 根拠の原文 q が無い")
            for q in x.get("q") or []:
                if norm(q) not in norm(corpus):
                    errs.append(f"{w}: 原文が控えに無い「{q[:30]}…」")
            texts(w, kind, x, ("h", "t", "like", "diff"), nums(corpus), refs(w, x.get("dref")) | quoted(w, x.get("dq")))
    return errs


def main():
    want = LANGS
    for a in sys.argv[1:]:
        if a.startswith("--langs="):
            want = tuple(x for x in a[8:].split(",") if x in LANGS)
    errs = check(want)
    for e in errs[:80]:
        print(f"NG: {PATH}: {e}")
    if not errs:
        print(f"OK: {PATH}")
    sys.exit(1 if errs else 0)


if __name__ == "__main__":
    main()
