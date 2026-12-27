#!/usr/bin/env python3
"""パブリックコメントの結果の資料（提出された意見と市の考え方）を、機械で読める表にする。2026-12-27。

pubcom-result.yml（結果の要約の自動作成）と fetch_pdf_docs.py が使う。AI は使わない。
  ・table(PDF)       罫線と文字の座標から、意見と回答の組を取り出す
  ・classify(文)     市の言い回しから、回答の分け方を決める（KINDS）
  ・page_counts(本文) 案件ページの「意見提出者数（意見数）」「提出方法の内訳」を読む

結果の資料の形は担当課でちがう（1人1行で原文のまま／市が要旨にまとめて1件1行）。どちらも
「番号の列・意見の列・市の考え方の列」を見出しの語で探す。読めない形なら空を返す（推測で組まない）。

使い方（確かめ用）:
  python3 .github/scripts/pubcom_result.py --pdf FILE        # 取り出した表と分類を表示
  python3 .github/scripts/pubcom_result.py --brief ID        # 起案AIに渡す一覧（番号・仮の分け方・意見・回答）
  python3 .github/scripts/pubcom_result.py --pending [--skip=ID,ID]   # 結果の要約を作る案件を1つ
"""
import collections
import glob
import json
import os
import re
import sys
import unicodedata

CASE_DIR = "data/official_pages/pubcom_cases"
# 回答の分け方。上から強い順（1つの回答に複数の言い回しがあるときは、強いほうを取る）
KINDS = ("fix", "in", "later", "explain", "out")
RESULT_TITLE = re.compile(r"(提出された意見|意見(及び|と|に対する|および).{0,12}(市の)?考え方|市の考え方)")
FIXED_PLAN_TITLE = re.compile(r"修正案|修正箇所|新旧対照")
OUTLINE_TITLE = re.compile(r"実施結果")


def is_result_title(t):
    return bool(RESULT_TITLE.search(t) or FIXED_PLAN_TITLE.search(t) or OUTLINE_TITLE.search(t))


def nfkc(s):
    return unicodedata.normalize("NFKC", s)


def squash(s):
    return re.sub(r"\s+", "", nfkc(s))


# ---------- 表の取り出し ----------

def _uniq(xs, gap=3):
    out = []
    for x in sorted(xs):
        if not out or x - out[-1] > gap:
            out.append(x)
    return out


def _grid(page):
    from pdfminer.layout import LTChar, LTCurve, LTLine, LTRect

    def walk(o):
        if isinstance(o, (LTChar, LTLine, LTRect, LTCurve)):
            yield o
        elif hasattr(o, "__iter__"):
            for x in o:
                yield from walk(x)
    vs, hs, chars = [], [], []
    for o in walk(page):
        if isinstance(o, LTChar):
            chars.append(o)
            continue
        w, h = o.x1 - o.x0, o.y1 - o.y0
        if w < 2 and h > 5:
            vs.append(o.x0)
        elif h < 2 and w > 5:
            hs.append(o.y0)
        elif w > 5 and h > 5:                 # 枠を四角で描いてある表
            vs += [o.x0, o.x1]
            hs += [o.y0, o.y1]
    vs, hs = _uniq(vs), _uniq(hs)
    if len(vs) < 3 or len(hs) < 2:
        return []
    cells = collections.defaultdict(list)
    for c in chars:
        x, y = (c.x0 + c.x1) / 2, (c.y0 + c.y1) / 2
        ci, ri = sum(v < x for v in vs) - 1, sum(h > y for h in hs) - 1
        if 0 <= ci < len(vs) - 1 and 0 <= ri < len(hs) - 1:
            cells[ri, ci].append(c)
    rows = []
    for ri in range(len(hs) - 1):
        row = []
        for ci in range(len(vs) - 1):
            lines = collections.OrderedDict()
            key = lambda c: round((c.y0 + c.y1) / 6)      # noqa: E731
            for c in sorted(cells.get((ri, ci), []), key=lambda c: (-key(c), c.x0)):
                lines.setdefault(key(c), []).append(c.get_text())
            row.append("\n".join("".join(v) for v in lines.values()).strip())
        rows.append(row)
    return rows


def table(path):
    """[{no, op, ans}]。見出しの行（「市の考え方」を含む）で列を決め、番号の無い行は前の行の続きとみなす。"""
    from pdfminer.high_level import extract_pages
    from pdfminer.layout import LAParams
    cols, out = None, []
    for page in extract_pages(path, laparams=LAParams()):
        for row in _grid(page):
            sq = [squash(x) for x in row]
            ans = next((i for i, x in enumerate(sq) if len(x) < 30 and re.search(r"(市の|本市の)?考え方", x)), None)
            op = next((i for i, x in enumerate(sq) if len(x) < 30 and re.search(r"意見", x) and i != ans), None)
            if ans is not None and op is not None:
                no = next((i for i, x in enumerate(sq) if re.search(r"件数|番号|^No", x) and i < op), 0)
                cols = (len(row), op, ans, no)
                continue
            if not cols or len(row) != cols[0]:
                continue
            _, o, a, n = cols
            if not row[o] and not row[a]:
                continue
            m = re.match(r"(?:No\.?\s*)?(\d{1,4})\s*(?:\n|$)", nfkc(row[n]).strip()) if o > 0 else None   # 2行目はページ番号
            if m:
                out.append({"no": int(m.group(1)), "op": row[o], "ans": row[a]})
            elif out and not sq[n]:
                out[-1]["op"] = (out[-1]["op"] + "\n" + row[o]).strip()
                out[-1]["ans"] = (out[-1]["ans"] + "\n" + row[a]).strip()
            else:                                          # 番号の列が無い表
                out.append({"no": len(out) + 1, "op": row[o], "ans": row[a]})
    return out if cols else []


# ---------- 回答の分け方 ----------

# 計画を直した：市が計画（案）を直すと言っている文。文ごとに見て、「〜してまいります」「今後〜に反映」のような先の話と、
# 「修正は考えていません」は数えない。直した中身は「【計画案の修正】」のような見出しでも示される
_FIX = re.compile(r"(追記|修正|加筆|訂正|変更|追加|補足|反映)(を)?(いた|し|行い|する|させ)*(ました|ます|たします|いただきます)。?$"
                  r"|(次|以下|下記)の(とおり|ように|文章|文言)[^。]{0,24}(修正|追記|追加|改め|変更|加え)"
                  r"|【計画案?(の|を)?(修正|追記|変更)[^】]*】|計画案?(の|を|に)[^。]{0,30}(修正|追記|加筆)(いた|し)")
_PLAN = re.compile(r"計画|本文|案|記載|文言|表記|ページ|頁|P\.?\d|次のとおり|以下のとおり|下記のとおり|次の文")
_NOT_FIX = re.compile(r"(修正|変更|追記|追加|反映)[^。]{0,16}(考えていません|考えておりません|ありません|いたしません|しません|できません|困難|行いません|予定です|場合)"
                      r"|今後[^。]{0,40}反映|(制度|学校名|校歌|改正)[^。]{0,16}変更")
_REF = re.compile(r"(?:No\.?|番号|№)\s*(\d{1,3})[^。]{0,40}?(?:回答|考え方)[^。\d]{0,4}(?:とおり|同じ|同様|参照)")
# 案にすでにある：この計画（案）かそのページを指して「記載のとおり」「位置付けている」と言う文。ほかの計画や国の手引の話は数えない
_IN = re.compile(r"(P\.?\d+|\d+(ページ|頁)|本計画案?|この計画案?|本?計画案|見直し案|計画)[^。「」]{0,40}(記載|位置付け|位置づけ|掲げ|盛り込|明記|記述)(て|んで|られて|まれて|されて|しており|し)*"
                 r"(おり|おります|います|いる|ある|あります|のとおり)")
_LATER = re.compile(r"参考(と|に|として)?(させ|し|いた)|(検討|研究)(を|し|して|を進め|を行|を重ね)*(てまいります|てまいりたい|ていき|ていく|ています|ておりま|いたします|します)"
                    r"|検討(課題|事項)|協議を(進め|すすめ)て(いく|まいり)")
_NOT_LATER = re.compile(r"検討(は|を)?(して|し)*(おりません|いません|いたしません)|検討を進め(ることとし|ているものであり)")
_OUT = re.compile(r"(本|この)(計画|案|計画案|パブリックコメント|意見募集)[^。]{0,24}(対象外|対象ではありません|対象ではない|直接関係|を超え)|所管(外|では)")


def _hit(text):
    """分け方を決めた文（確かめ用）。"""
    z = squash(text)
    for s in re.split(r"(?<=。)", z):
        if _FIX.search(s) and _PLAN.search(s) and not _NOT_FIX.search(s):
            return "fix", s
    for k, rx in (("out", _OUT), ("later", _LATER), ("in", _IN)):
        for s in re.split(r"(?<=。)", z):
            if rx.search(s) and not (k == "later" and _NOT_LATER.search(s)):
                return k, s
    return "explain", ""


def classify(text):
    """市の回答ひとまとまり → fix / in / later / explain / out / ref（先の番号の回答と同じ）。"""
    z = squash(text)
    m = _REF.search(z)
    k, _ = _hit(z[:m.start()] + z[m.end():] if m else z)
    if m and k == "explain" and len(z) - len(m.group(0)) < 60:
        return "ref", int(m.group(1))
    return k, None


def sections(ans):
    """「■見出し」で分かれた回答を1つずつ。見出しが無ければ全体で1つ。"""
    parts = [p.strip() for p in re.split(r"(?m)^(?=[■●◆])", ans) if p.strip()]
    out = []
    for p in parts:
        h, _, body = p.partition("\n") if re.match(r"[■●◆]", p) else ("", "", p)
        out.append((h.strip("■●◆ 　"), body.strip() or p))
    return out


def analyse(rows, over=()):
    """over は起案AIの直し（[{no, i, k, quote}]。根拠は check_pubcom_result.py が確かめる）。参照をたどる前に当てる。
    行ごとに、回答のまとまり（h・k・ref・text）を付ける。ref は先の番号の、同じ見出し（無ければ全体）の分け方へたどる。"""
    by = {}
    for r in rows:
        r["secs"] = []
        for h, t in sections(r["ans"]):
            k, ref = classify(t)
            r["secs"].append({"h": h, "k": k, **({"ref": ref} if ref else {}), "t": t})
        for o in over or ():
            if o.get("no") == r["no"] and 0 <= o.get("i", -1) < len(r["secs"]) and o.get("k") in KINDS:
                r["secs"][o["i"]]["k"] = o["k"]
                r["secs"][o["i"]].pop("ref", None)
        by[r["no"]] = r

    def solve(no, h, seen):
        r = by.get(no)
        if not r or no in seen:
            return None
        same = [s for s in r["secs"] if h and squash(s["h"]) == squash(h)] or r["secs"]
        ks = []
        for s in same:
            k = solve(s["ref"], s["h"] or h, seen | {no}) if s["k"] == "ref" else s["k"]
            if k:
                ks.append(k)
        return min(ks, key=KINDS.index) if ks else None
    for r in rows:
        for s in r["secs"]:
            if s["k"] == "ref":
                s["k"] = solve(s["ref"], s["h"], {r["no"]}) or "explain"
    return rows


def tally(rows):
    c = collections.Counter(s["k"] for r in rows for s in r["secs"])
    return {k: c[k] for k in KINDS}


# ---------- 案件ページの人数・件数 ----------

def page_counts(lines):
    """{people, opinions, by: {mail, email, fax, hand}}。読めないものは入れない。"""
    out = {}
    text = nfkc("\n".join(lines))
    m = re.search(r"意見提出者数[^\n]*\n(\d+)\s*人\s*\(\s*(\d+)\s*件\s*\)", text)
    if m:
        out["people"], out["opinions"] = int(m.group(1)), int(m.group(2))
    m = re.search(r"意見提出方法の内訳[^\n]*\n((?:[^\d\n]+\n)+)((?:\d+\n)+)", text + "\n")
    if m:
        names = [x for x in m.group(1).split("\n") if x and x not in ("提出方法", "人数")]
        vals = [int(x) for x in m.group(2).split()]
        key = {"郵送": "post", "メール": "mail", "電子メール": "mail", "ファックス": "fax", "ファクス": "fax", "持参": "hand",
               "フォーム": "form", "メールフォーム": "form"}
        if len(names) == len(vals) and names[-1] == "計":
            by = {key[n]: v for n, v in zip(names, vals) if n in key}
            if sum(by.values()) == vals[-1] and len(by) == len(names) - 1:
                out["by"] = by
                out.setdefault("people", vals[-1])
    return out


def load_rows(cid):
    """案件の表の行。資料が何本かに分かれていれば、番号が重ならないものだけ足す（番号で市の資料を引けるように）。"""
    out, files = [], []
    found = []
    for p in sorted(glob.glob(f"{CASE_DIR}/{cid}-result-*.table.json")):
        with open(p, encoding="utf-8") as f:
            found.append((p, json.load(f)["rows"]))
    for p, rows in sorted(found, key=lambda x: -len(x[1])):
        have = {r["no"] for r in out}
        if len({r["no"] for r in rows}) == len(rows) and not have & {r["no"] for r in rows}:
            out += rows
            files.append(p)
    return out, files


def counts_for(cid):
    """市のページのスナップショットから、人数・件数・出し方。"""
    for p in glob.glob(f"data/official_pages/admin-shisei-shisei-2-*-{cid}.txt"):
        with open(p, encoding="utf-8") as f:
            return page_counts(f.read().split("---\n", 1)[-1].split("\n"))
    return {}


def pending(skip):
    """要約ページがあり、結果が公表されていて、結果の要約がまだの案件を1つ。"""
    def load(path):
        try:
            with open(path, encoding="utf-8") as f:
                return json.load(f)
        except (OSError, ValueError):
            return {}
    idx = load("data/pubcom_summary_index.json").get("cases", {})
    items = {x["id"]: x for x in load("data/pubcom.json").get("items", [])}
    for cid in sorted(idx):
        if cid in skip or os.path.exists(f"data/pubcom_result/{cid}.json"):
            continue
        if items.get(cid, {}).get("result") or glob.glob(f"{CASE_DIR}/{cid}-result-*.txt"):
            return cid
    return ""


def brief(rows):
    """起案AIに渡す一覧。先の回答と同じもの（参照）は番号だけ。[ ] は機械で分けた仮の分け方、(0) はまとまりの番号。"""
    out = []
    for r in rows:
        out.append(f"## No.{r['no']}")
        out.append("意見：" + re.sub(r"\s*\n\s*", "", r["op"])[:4000])
        for i, s in enumerate(r["secs"]):
            ref = f"→ No.{s['ref']} の回答と同じ" if s.get("ref") else re.sub(r"\s*\n\s*", "", s["t"])
            out.append(f"- ({i}) [{s['k']}] {s['h']}：{ref}")
        out.append("")
    return "\n".join(out)


def main():
    a = sys.argv[1:]
    if a[:1] == ["--pdf"]:
        rows = analyse(table(a[1]))
        print(brief(rows))
        print("行", len(rows), "番号", [r["no"] for r in rows], "分け方", tally(rows))
    elif a[:1] == ["--brief"]:
        print(brief(analyse(load_rows(a[1])[0])))
    elif a[:1] == ["--pending"]:
        print(pending({x for b in a for x in (b[7:].split(",") if b.startswith("--skip=") else []) if x}))
    else:
        sys.exit(__doc__)


if __name__ == "__main__":
    main()
