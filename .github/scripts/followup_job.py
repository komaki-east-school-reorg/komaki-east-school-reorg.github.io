#!/usr/bin/env python3
"""「その後」の台帳（data/followups.json）を AI の起案で直すときの、AI を使わない部分。2026-12-29（followup-update.yml）。

  changed      前に見たときから本文が変わった公式資料を auto_followup/job.json に書く（無ければ終了コード 2）
  take         auto_followup/out.json（AI の起案）を確かめ、台帳と辞書（ja・en・こどもむけ）に入れる。だめなら終了コード 1
  seen         いまの資料を「見た」と記録する（data/live/_followup_seen.json）

AI の書いたものは信用しない。直してよいのは status・src・文だけで、根拠の一節の実在・数字・名前・長さを確かめ、
最後に build_live.py（同じ検査をもう一度行う）を通す。1件でも不合格なら何も書かない。
"""
import datetime
import glob
import hashlib
import json
import os
import re
import subprocess
import sys
import unicodedata

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_live as L  # noqa: E402
import i18n_job as J  # noqa: E402
import term_rules  # noqa: E402

SEEN, JOB, OUT = "data/live/_followup_seen.json", "auto_followup/job.json", "auto_followup/out.json"
# 見る資料。昔の年度の評価など、もう変わらないものは変わったときだけ現れる
WATCH = ["data/official_pages/live/*.txt", "data/official_pages/303-*.txt", "data/official_pages/newsletters/*.txt",
         "data/official_pages/setsumeikai/*.txt", "data/official_pages/tobu_shingikai/*.txt", "data/official_pages/gikai/*.txt"]
MAX = {"t": 40, "p": 200}
HYPE = re.compile(r"衝撃|暴挙|大問題|最悪|許せない|ひどい|おかげで|市民")


def today():
    return datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=9))).date().isoformat()


def hashes():
    out = {}
    for g in WATCH:
        for p in sorted(glob.glob(g)):
            body = L.read(p).split("---", 1)[-1]
            out[p[len("data/official_pages/"):-4]] = hashlib.sha256(L.norm(re.sub(r"更新日：\S+", "", body)).encode()).hexdigest()[:16]
    return out


def changed():
    now = hashes()
    try:
        with open(SEEN, encoding="utf-8") as f:
            old = json.load(f)
    except OSError:
        old = {}
    diff = [k for k, v in now.items() if old.get(k) != v]
    if not diff:
        print("変わった資料は無い")
        return 2
    os.makedirs("auto_followup", exist_ok=True)
    book, ja = json.loads(L.read(L.BOOK)), json.loads(L.read("data/i18n/ja.json"))
    items = [{"group": g, "id": x["id"], "status": x["status"], "checked": x["checked"], "src": x["src"],
              "t": ja[pre + x["id"] + "_t"], "p": ja[pre + x["id"] + "_p"]} for g, (_, _, pre) in L.GROUPS.items() for x in book[g]]
    J.dump(JOB, {"today": today(), "changed": [f"data/official_pages/{k}.txt" for k in diff[:40]], "items": items})
    print(f"変わった資料 {len(diff)}：" + "、".join(diff[:10]))
    return 0


def check(x, book):
    """1件の起案の誤りを返す"""
    bad, g, i = [], x.get("group"), str(x.get("id"))
    if g not in L.GROUPS:
        return [f"{i}: 組の名前がちがう"]
    if i not in {y["id"] for y in book[g]}:
        return [f"{g}/{i}: 台帳に無い（新しい話題は人が足す）"]
    if x.get("status") not in L.ORDER:
        bad.append(f"{g}/{i}: 状態がちがう")
    src = x.get("src")
    if not isinstance(src, list) or not 1 <= len(src) <= 4 or any(set(s) != {"f", "q"} or not 8 <= len(L.norm(str(s["q"]))) <= 200 for s in src):
        return bad + [f"{g}/{i}: src の形がちがう"]
    if x["status"] == "done" and all("gikai-shitsumon" in s["f"] for s in src):
        bad.append(f"{g}/{i}: 質問の通告だけを根拠に「実現した」とは書けない")
    for l, m in (("ja", 1), ("en", 3), ("kids", 1.6)):
        v = x.get(l)
        if not isinstance(v, str) or not v.strip() or len(v) > MAX["p"] * m:
            bad.append(f"{g}/{i} {l}: 空か、長すぎる")
        elif re.search(r"[<>`{}]|https?:|www\.|&\w+;", v):
            bad.append(f"{g}/{i} {l}: タグ・URL・記号がある")
    if not bad and HYPE.search(x["ja"]):
        bad.append(f"{g}/{i}: 使わない言葉「{HYPE.search(x['ja'])[0]}」")
    if not bad:
        bad += [f"{g}/{i} en: 「{h}」→ {r['use']}" for r, h in term_rules.violations("en", x["en"], term_rules.load_rules())]
        n = lambda t: {str(int(a)) for a in re.findall(r"\d+", re.sub(r"(?<=\d),(?=\d{3}(?!\d))", "", unicodedata.normalize("NFKC", t)))}
        ok = n(x["ja"]) | {str(int(a) + 2018) for a in n(x["ja"]) if int(a) < 60}
        if n(x["en"]) - ok:
            bad.append(f"{g}/{i} en: 日本語に無い数字 {sorted(n(x['en']) - ok)}")
    return bad


def take():
    with open(OUT, encoding="utf-8") as f:
        out = json.load(f)
    rows = out.get("items", [])
    if not isinstance(rows, list) or len(rows) > 12:
        print("NG: items の形がちがうか、多すぎる")
        return 1
    if not rows:
        print("変える話題は無い")
        return 0
    book = json.loads(L.read(L.BOOK))
    bad = [b for x in rows for b in check(x, book)]
    if bad:
        print("\n".join("NG: " + b for b in bad))
        return 1
    dicts = {l: J.load(f"{J.I18N}/{l}.json") for l in ["ja"] + J.DICT_LANGS}
    keys, moved = [], []
    for x in rows:
        pre = L.GROUPS[x["group"]][2]
        it = next(y for y in book[x["group"]] if y["id"] == x["id"])
        if it["status"] != x["status"]:
            moved.append(dicts["ja"][pre + x["id"] + "_t"])
        it.update(status=x["status"], checked=today(), src=[{"f": s["f"].replace("data/official_pages/", "").removesuffix(".txt"), "q": s["q"]} for s in x["src"]])
        k = pre + x["id"] + "_p"
        if dicts["ja"][k] != x["ja"]:
            keys.append(k)
            for l in dicts:
                dicts[l][k] = x["ja"] if l == "ja" else x["kids"] if l == "ja-kids" else x["en"]
    # 書く前に、build_live.py と同じ検査を、直したあとの中身で行う
    texts = {}
    for it in book["items"]:
        it["at"] = [today()[:7]]
    bad = [b for g in L.GROUPS for b in L.problems(book, dicts["ja"], texts, g)]
    for it in book["items"]:
        del it["at"]
    if bad:
        print("\n".join("NG: " + b for b in bad))
        return 1
    with open(L.BOOK, "w", encoding="utf-8") as f:
        json.dump(book, f, ensure_ascii=False, indent=1)
        f.write("\n")
    for l, d in dicts.items():
        J.dump(f"{J.I18N}/{l}.json", d)
    if keys:
        subprocess.run([sys.executable, ".github/scripts/i18n_job.py", "pending", ",".join(keys), "--langs",
                        ",".join(l for l in J.DICT_LANGS if l not in ("en", "ja-kids"))], check=True)
    if moved:      # 状態が動いたときだけ、更新履歴に1行（読者が気づく変更）
        up = J.load(J.UPDATES)
        up["updates"].insert(0, {"date": today(), "type": "content", "link": L.GROUPS[rows[0]["group"]][0],
                                 "ja": f"「{moved[0]}」など、その後の状態を更新"[:45], "en": "Follow-up status updated from published city documents"})
        J.dump(J.UPDATES, up)
    print(f"直した話題 {len(rows)}（状態が動いたもの {len(moved)}）")
    return 0


def main():
    mode = sys.argv[1] if len(sys.argv) > 1 else ""
    if mode == "changed":
        return changed()
    if mode == "take":
        return take()
    if mode == "seen":
        J.dump(SEEN, hashes())
        return 0
    print(__doc__)
    return 1


if __name__ == "__main__":
    sys.exit(main())
