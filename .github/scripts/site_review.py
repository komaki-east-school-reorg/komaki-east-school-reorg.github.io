#!/usr/bin/env python3
"""site-review.yml の、AI を使わない部分。2026-12-29。

  take PAGE     週1回の総点検：auto_review/report.json を確かめ、Issue の本文 /tmp/review.md を書き、鮮度の台帳に反映する
  scout         月1回の候補さがし：auto_review/scout.json を確かめ、Issue の本文 /tmp/scout.md を書く（サイトには何も載せない）
  quarterly     3か月ごとのふりかえり：台帳と Issue の一覧（/tmp/issues.json）から /tmp/quarterly.md を書く

AI の書いたものは信用しない：根拠の一節が data/official_pages/ の本文に実在するものだけを使い、
リンク・タグ・@・コードの記号は落とす。鮮度の台帳は「根拠が見つかった節」だけ日付を進める。
"""
import collections
import datetime
import json
import os
import re
import sys
import unicodedata
from urllib.parse import urlparse

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import freshness  # noqa: E402

KINDS = {"stale": "古い・違っている", "lack": "足りない", "kids": "こどもまんなかの問いから"}
# 候補として知らせてよい出どころ（公的機関）。民間は人が探して足す
OFFICIAL = re.compile(r"(^|\.)(go\.jp|lg\.jp|ed\.jp|komaki-aic\.ed\.jp)$|(^|\.)(city|pref|town)\.[a-z0-9.-]+\.jp$|^komaki\.gijiroku\.com$"
                      # 海外の政府・公的機関（全国の動き。2026-12-29）
                      r"|(^|\.)(gov\.uk|gov\.scot|korea\.kr|go\.kr|stat\.fi|oph\.fi|ontario\.ca|oecd\.org|unesco\.org)$")


def norm(t):
    return re.sub(r"\s+", "", unicodedata.normalize("NFKC", t))


def clean(t, n):
    t = re.sub(r"https?://\S+", "", str(t))
    return re.sub(r"[`@<>\[\]|\n\r*#]", " ", t).strip()[:n]


def found(file, quote, cache={}):
    """根拠の一節が、取り込んだ公式資料の本文にあるか"""
    file, quote = str(file), str(quote)
    if not re.fullmatch(r"data/official_pages/[A-Za-z0-9_/.-]+\.txt", file) or ".." in file or len(norm(quote)) < 8:
        return False
    if file not in cache:
        try:
            with open(file, encoding="utf-8") as f:
                cache[file] = norm(f.read())
        except OSError:
            cache[file] = ""
    return norm(quote) in cache[file]


def read_json(path):
    with open(path, encoding="utf-8") as f:
        d = json.load(f)
    if not isinstance(d, dict):
        raise ValueError("オブジェクトでない")
    return d


def write(path, lines):
    with open(path, "w", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")


def take(page):
    book, rep = freshness.load(), read_json("auto_review/report.json")
    reg, now = book["pages"][page], str(freshness.today())
    out, dropped, stale = [], 0, set()
    for x in rep.get("findings", [])[:12]:
        k, kind = str(x.get("key")), x.get("kind")
        ok = found(x.get("file"), x.get("quote"))
        if k not in reg or kind not in KINDS or (kind == "stale" and not ok):
            dropped += 1
            continue
        if kind == "stale":
            stale.add(k)
        src = f"（もと：{x['file'].rsplit('/', 1)[1]}「{clean(x['quote'], 80)}」）" if ok else "（根拠の資料は未確認）"
        out.append(f"- **{KINDS[kind]}**　節 {k}：{clean(x.get('say'), 300)}{src}")
    done = 0
    for x in rep.get("ok", [])[:30]:
        k = str(x.get("key"))
        if k in reg and reg[k]["by"] == "hand" and k not in stale and found(x.get("file"), x.get("quote")):
            reg[k].update(checked=now, who="AI")
            done += 1
    book.setdefault("reviewed", {})[page] = now
    freshness.save(book)
    print(f"{page}: 気づいた点 {len(out)}・根拠が無く外したもの {dropped}・今も合っていると確かめた節 {done}")
    if out:
        write("/tmp/review.md", [
            f"週1回の総点検です。AI が {page}.html を、取り込み済みの公式資料と「こどもまんなか」の問い（docs/claude/principles.md）に照らして読みました。",
            "**サイトは変えていません。** もとの資料を開いて確かめ、直す必要があるものだけ直してください。直した節は data/freshness.json の checked を今日にします。終わったら閉じます。", ""] + out)
    return 0


def scout():
    rep = read_json("auto_review/scout.json")
    known = {urlparse(s["url"]).path for s in json.load(open("data/watch_sources.json", encoding="utf-8"))["sources"]}
    src, ask = [], []
    for x in rep.get("sources", [])[:10]:
        u = urlparse(str(x.get("url", "")))
        if u.scheme != "https" or not OFFICIAL.search(u.hostname or "") or u.path in known or re.search(r"[\s`<>\"')(]", str(x["url"])):
            continue
        src.append(f"- {clean(x.get('title'), 80)}（{clean(x.get('org'), 40)}）\n  {u.geturl()}\n  使うページ：{clean(x.get('page'), 30)}／{clean(x.get('why'), 160)}")
    for x in rep.get("needs", [])[:6]:
        u = urlparse(str(x.get("url", "")))
        if u.scheme == "https" and OFFICIAL.search(u.hostname or "") and not re.search(r"[\s`<>\"')(]", str(x["url"])):
            ask.append(f"- {clean(x.get('ask'), 160)}\n  出どころ：{clean(x.get('org'), 40)} {u.geturl()}\n  応えているページ：{clean(x.get('page') or 'まだ無い', 60)}")
    print(f"出典の候補 {len(src)}・要請の候補 {len(ask)}")
    if src or ask:
        write("/tmp/scout.md", ["月1回の候補さがしです。AI が公的機関のページから拾いました。**サイトには何も載せていません。** 開いて確かめ、使うものだけ足してください。終わったら閉じます。", "",
                                "### 新しい公式の出どころ（使うなら data/watch_sources.json に1件足す。次の日から自動で取り込む）"] + (src or ["- なし"]) +
              ["", "### 時代の要請（使うなら data/needs.json に1件足す。応えるページが無いものは、毎朝のアイデアに案が出る）"] + (ask or ["- なし"]))
    return 0


def quarterly():
    now = freshness.today()
    since = str(now - datetime.timedelta(days=92))
    J = lambda p: json.load(open(p, encoding="utf-8"))
    fu, needs, book = J("data/followups.json"), J("data/needs.json"), freshness.load()
    ja = J("data/i18n/ja.json")
    label = lambda k: re.sub(r"<small>.*|<[^>]+>", "", ja.get(k, k), flags=re.S).strip()
    st = {s: label("council_fu_s_" + s) for s in ("done", "doing", "part", "open", "wait")}
    out = ["3か月ごとのふりかえりです（AI は使っていません）。数の目標は決めていません。次の3か月に何を直すかを選ぶための一覧です。終わったら閉じます。", "",
           "### 議会で取り上げられた話題の、今の状態"]
    out += [f"- {st[i['status']]}：{label('council_fu_%s_t' % i['id'])}（確かめた日 {i['checked']}{'・この3か月に見直し' if i['checked'] >= since else ''}）" for i in fu["items"]]
    out += ["", "### 応えきれていない要請"]
    out += [f"- {n['ask']}：{n['gap'] or '応えるページが無い'}" for n in needs["items"] if n["status"] != "answered"] or ["- なし"]
    old = [x for x in freshness.problems(book) if "期限を過ぎた" in x]
    todo = sum(it["by"] == "hand" and not it.get("checked") for r in book["pages"].values() for it in r.values())
    out += ["", f"### 古くなった節（{len(old)}）", *(["- " + x for x in old[:30]] or ["- なし"]), f"- まだ一度も照らし合わせていない節：{todo}"]
    up = [u for u in J("data/site-updates.json")["updates"] if u["date"] >= since]
    c = collections.Counter(u["type"] for u in up)
    out += ["", f"### この3か月の更新：{len(up)}件（掲載内容 {c['content']}・機能 {c['feature']}・修正 {c['fix']}）"]
    try:
        iss = J("/tmp/issues.json")
    except (OSError, ValueError):
        iss = []
    new = [i for i in iss if i["createdAt"][:10] >= since]
    kinds = collections.Counter(re.sub(r"[\d\-:：/]+.*$", "", clean(i["title"], 60)).strip() or "その他" for i in new)
    out += ["", f"### 届いた知らせ・声：{len(new)}件（まだ開いているもの {sum(i['state'] == 'OPEN' for i in new)}）"]
    out += [f"- {k}：{n}" for k, n in kinds.most_common(20)]
    out += ["", "### 見直すこと", "- 「知る・考える・声にする・動く・その後を確かめる」の輪で、弱い所はどこか（docs/claude/principles.md）",
            "- 子どもにとって分かりやすくなったか。「子どもにとって」の欄は、今の事実に合っているか"]
    write("/tmp/quarterly.md", out)
    print("\n".join(out))
    return 0


if __name__ == "__main__":
    a = sys.argv[1:]
    sys.exit(take(a[1]) if a[0] == "take" else scout() if a[0] == "scout" else quarterly())
