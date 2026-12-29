#!/usr/bin/env python3
"""掲載の要望（GitHub の Issue。club.yml）を読み、確かめ、運営者が認めたものを data/listed_groups.json に入れる。2026-12-29。

  club_request.py check BODY.txt [--out=返事.md]    内容を確かめて返事の文を作る（0=そろっている / 3=直してほしい所がある）
  club_request.py apply BODY.txt --issue=番号        載せる・直す・外す（0=書いた / 1=だめ）

Issue の本文は信用しない：決まった見出しの行だけを読み、名前・場所・URL と、辞書にある種類だけを使う（AI は使わない）。
文の形は js/main.js の LISTING REQUEST と同じ。
"""
import json
import re
import sys
from datetime import datetime, timedelta, timezone
from urllib.parse import urlsplit

BOOK = "data/listed_groups.json"
HEAD = {"要望 / Request": "do", "種類 / Type": "kind", "名前 / Name": "name", "活動 / Activity": "type", "場所 / Place": "place", "案内のURL / URL": "url"}


def parse(text):
    d = {}
    for line in text.replace("\r", "").split("\n"):
        k, _, v = line.partition(": ")
        if k in HEAD and HEAD[k] not in d:
            d[HEAD[k]] = v.strip()
    for k in ("do", "kind", "type"):
        m = re.search(r"\[([a-z_0-9]+)\]$", d.get(k, ""))
        d[k] = m[1] if m else ""
    return d


def problems(d, text):
    with open("data/i18n/ja.json", encoding="utf-8") as f:
        ja = json.load(f)
    out = []
    if d["do"] not in ("new", "change", "stop") or d["kind"] not in ("club", "group"):
        out.append("要望か種類を読み取れません。サイトの「掲載を要望する」の欄でつくった文を貼ってください。")
    pre = ("clubs_sp_", "grp_x_") if d["kind"] == "club" else ("grp_t_",)
    if d["type"] not in ja or not d["type"].startswith(pre):
        out.append("活動の種類を読み取れません。")
    name = d.get("name", "")
    if not name or len(name) > 80 or re.search(r"[<>\x00-\x1f\u202a-\u202e\u2066-\u2069]|https?:", name):
        out.append("名前が空か、使えない文字があります。")
    if len(d.get("place", "")) > 80 or re.search(r"[<>\x00-\x1f\u202a-\u202e\u2066-\u2069]|https?:", d.get("place", "")):
        out.append("場所に使えない文字があります。")
    u = urlsplit(d.get("url", ""))
    if u.scheme not in ("http", "https") or not re.fullmatch(r"[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}", u.netloc.lower()) \
            or len(d["url"]) > 300 or re.search(r"[\s\"'<>\\]", d["url"]) or u.path.lower().endswith(".pdf"):
        out.append("案内のURLが正しくありません（PDF は載せられません）。")
    if re.search(r"(?<!\d)0\d{1,3}[-(\s]?\d{2,4}[-)\s]?\d{3,4}(?!\d)", text) or re.search(r"[\w.+-]+@[\w-]+\.\w", text):
        out.append("電話番号かメールアドレスらしいものがあります。公開されるので、個人のものなら消してください。")
    if len(re.findall(r"https?://", text)) > 3:
        out.append("URL が多すぎます。案内のページを1つだけにしてください。")
    return out


def main():
    mode, path = sys.argv[1], sys.argv[2]
    opt = dict(a[2:].split("=", 1) for a in sys.argv[3:] if a.startswith("--") and "=" in a)
    with open(path, encoding="utf-8") as f:
        text = f.read()
    d = parse(text)
    bad = problems(d, text)
    if mode == "check":
        rep = ["掲載の要望をありがとうございます。運営者が内容を確かめてから、載せるかどうかを決めます。"]
        rep += ["", "**直していただきたい所**（この Issue の本文を編集してください）"] + ["- " + b for b in bad] if bad else ["", "必要な項目はそろっています。"]
        rep += ["", "Thank you. The operator will review your request." + (" Some items need fixing; please edit this issue." if bad else ""),
                "", "<!-- 運営者へ：案内のページを開いて条件（自分たちの公開の案内・東部とのかかわり・営利だけでない）を確かめ、よければラベル「掲載OK」を付けると自動で載る -->"]
        if "out" in opt:
            with open(opt["out"], "w", encoding="utf-8") as f:
                f.write("\n".join(rep) + "\n")
        print("\n".join(bad) or "OK")
        return 3 if bad else 0
    hard = [b for b in bad if not b.startswith("電話番号")]   # 連絡先らしいものは、運営者が見たうえで印を付けている（載るのは名前・場所・URL だけ）
    if mode != "apply" or hard:
        print("\n".join(hard) or "使い方がちがいます")
        return 1
    with open(BOOK, encoding="utf-8") as f:
        book = json.load(f)
    same = [x for x in book["items"] if x["kind"] == d["kind"] and x["name"] == d["name"]]
    if d["do"] != "new" and not same:
        print(f"「{d['name']}」は、要望で載せた一覧にありません。もとから載っているものは手で直してください。")
        return 1
    book["items"] = [x for x in book["items"] if x not in same]
    if d["do"] != "stop":
        now = datetime.now(timezone(timedelta(hours=9))).strftime("%Y-%m-%d")
        book["items"].append({"kind": d["kind"], "type": d["type"], "name": d["name"], "place": d.get("place", ""), "url": d["url"], "date": now, "issue": int(opt.get("issue", 0))})
    with open(BOOK, "w", encoding="utf-8") as f:
        json.dump(book, f, ensure_ascii=False, indent=1)
        f.write("\n")
    print(f"{d['do']}: {d['name']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
