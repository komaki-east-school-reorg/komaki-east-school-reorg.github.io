#!/usr/bin/env python3
"""5つのページ（議会審議・地域クラブ・スクールバス・地図・質問と賛否の声）などの出典を取り込む。2026-12-29。

ユーザー指示「各ページもよくweb情報をチェックして常に自動更新するように」。出典は data/watch_sources.json に登録し、
本文を data/official_pages/live/<id>.txt に残す（市のページが消えても残る）。前の本文と変わったものだけを書きかえ、
変わった id を標準出力の最後の行「CHANGED: a,b」に出す（live-update.yml が読む）。

  every: daily（毎日）/ weekly（7日以上あいたら）/ monthly（28日以上あいたら）/ once（一度だけ。もう変わらない資料）
  kind : html（ページの本文）/ pdf（PDF の本文）/ pdfs（ページの中の、title_re に合う PDF。新しい順に max 件）
         / follow（索引のページの中の、title_re に合う記事。後ろから max 件）

これまでの決まりのまま：市のサーバへは1件ごとに 3〜5 秒あける（fetch_news.polite_wait）。PDF は表示サイズが同じなら取らない。
取れなかった日は前の本文を残し、続けて取れない日が増えたら site_lint.py（live_sources_stale）が知らせる。

使い方:
  python3 .github/scripts/fetch_live.py                 # 期限の来たものだけ
  python3 .github/scripts/fetch_live.py --all           # 全部（once も）
  python3 .github/scripts/fetch_live.py --only=id1,id2
終了コード: 0 = 変わったものがある / 2 = 変わっていない / 1 = 登録がおかしい
"""
import datetime
import json
import os
import re
import sys
import urllib.parse
from html import unescape

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fetch_news  # noqa: E402
import fetch_pdf_docs  # noqa: E402

SOURCES = "data/watch_sources.json"
STATE = "data/live/_fetched.json"
OUT = "data/official_pages/live"
GAP = {"daily": 0, "weekly": 7, "monthly": 28}
MAX_CHARS = 400000


def today():
    return (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=9)).date()


def load(path, default):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return default


def main_text(html):
    """本文。市のページは fetch_news と同じ。ほかのサイトは main / article / body から、見出しや案内の枠を落とす。"""
    t = fetch_news.extract_body_text(html)
    if t:
        return t.strip()
    h = re.sub(r"<!--.*?-->", "", html, flags=re.S)
    h = re.sub(r"<(script|style|noscript|svg|nav|header|footer|iframe)\b[^>]*>.*?</\1>", "", h, flags=re.S | re.I)
    cut = re.sub(r"<form\b[^>]*>.*?</form>", "", h, flags=re.S | re.I)
    if len(re.sub(r"<[^>]+>|\s", "", cut)) > 300:     # ページ全体を form で包んでいるサイト（熊本市など）では、form を落とすと本文が消える
        h = cut
    m = max((x for x in re.findall(r"<(?:main|article)\b[^>]*>(.*?)</(?:main|article)>", h, re.S | re.I)), key=len, default="")
    b = m if len(re.sub(r"<[^>]+>|\s", "", m)) > 200 else h
    b = unescape(re.sub(r"<[^>]+>", "\n", b))
    return "\n".join(x for x in (re.sub(r"[ \t\u3000\xa0]+", " ", y).strip() for y in b.split("\n")) if x)


def tidy(text):
    text = re.sub(r"(氏[ \u3000]*名)[ \u3000]*[^\n]+", r"\1 （省略）", text)   # 質問の通告の議員名は残さない（個人名を載せない決まり）
    text = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]", "", text)
    return text[:MAX_CHARS]


def body_of(path):
    try:
        with open(path, encoding="utf-8") as f:
            return f.read().split("\n---\n", 1)[-1].strip()
    except OSError:
        return None


def same(a, b):
    """更新日・ページIDだけの違いは、変わったとみなさない。"""
    drop = re.compile(r"更新日[：:]\s*\d{4}年\d{1,2}月\d{1,2}日|ページID[：:]?\s*\d*")
    return a is not None and re.sub(r"\s+", "", drop.sub("", a)) == re.sub(r"\s+", "", drop.sub("", b))


def save(name, url, title, body, extra=""):
    path = f"{OUT}/{name}.txt"
    body = tidy(body)
    if same(body_of(path), body):
        return False
    with open(path, "w", encoding="utf-8") as f:
        f.write(f"{url}\n表題: {title}\n{extra}---\n{body}\n")
    print(f"  保存 {path}（{len(body)}字）")
    return True


def page(url):
    fetch_news.polite_wait()
    return fetch_news.fetch_html(url)


def title_of(html):
    m = re.search(r"<h1[^>]*>(.*?)</h1>", html, re.S | re.I) or re.search(r"<title[^>]*>(.*?)</title>", html, re.S | re.I)
    return re.sub(r"\s+", " ", unescape(re.sub(r"<[^>]+>", "", m.group(1)))).strip() if m else ""


def get_pdf(name, url, title, size=""):
    old = None
    path = f"{OUT}/{name}.txt"
    if size and os.path.exists(path):
        with open(path, encoding="utf-8") as f:
            old = re.search(r"^ファイルサイズ表示: (.*)$", f.read(3000), re.M)
        if old and old.group(1) == size:
            return False
    fetch_news.polite_wait()
    tmp = fetch_pdf_docs.download_pdf(url)
    try:
        text = fetch_pdf_docs.extract_pdf_text(tmp)
    finally:
        os.remove(tmp)
    if len(text) < fetch_pdf_docs.MIN_TEXT_CHARS:
        raise RuntimeError("PDF から本文が取れない（画像の PDF の可能性）")
    return save(name, url, title, text, f"ファイルサイズ表示: {size}\n" if size else "")


def slug(url):
    base = urllib.parse.urlparse(url).path.rstrip("/").rsplit("/", 1)[-1]
    return re.sub(r"[^A-Za-z0-9_-]", "_", re.sub(r"\.(html?|pdf|php)$", "", base))[:60] or "index"


def fetch_one(s):
    """1件の出典を取り込み、書きかえたファイルの名前を返す。"""
    kind, url, out = s.get("kind", "html"), s["url"], []
    if kind == "pdf":
        if get_pdf(s["id"], url, s.get("title", "")):
            out.append(s["id"])
        return out
    html = page(url)
    if kind == "html":
        if save(s["id"], url, title_of(html) or s.get("title", ""), main_text(html)):
            out.append(s["id"])
        return out
    pat, top = re.compile(s["title_re"]), s.get("max", 3)
    if kind == "pdfs":
        got = []
        for u, label in fetch_pdf_docs.iter_pdf_links(html, url):
            t, size = fetch_pdf_docs.split_label(label)
            if pat.search(t):
                got.append((u, t, size))
        if not got:
            raise RuntimeError(f"題名が /{s['title_re']}/ に合う PDF が無い")
        for u, t, size in got[:top]:
            name = f"{s['id']}--{slug(u)}"
            if get_pdf(name, u, t, size):
                out.append(name)
        return out
    if kind == "follow":
        links, seen = [], set()
        for h, x in re.findall(r'<a\b[^>]*href="([^"]+)"[^>]*>(.*?)</a>', html, re.S):
            t, u = re.sub(r"\s+", " ", unescape(re.sub(r"<[^>]+>", "", x))).strip(), urllib.parse.urljoin(url, unescape(h)).split("#")[0]
            if pat.search(t) and u.endswith(".html") and u not in seen:
                seen.add(u)
                links.append((u, t))
        if not links:
            raise RuntimeError(f"題名が /{s['title_re']}/ に合う記事が無い")
        for u, t in links[-top:]:
            h = page(u)
            name = f"{s['id']}--{slug(u)}"
            if save(name, u, title_of(h) or t, main_text(h)):
                out.append(name)
        return out
    raise ValueError(f"{s['id']}: kind {kind} は使えない")


def due(s, state, now):
    last = state.get(s["id"], {}).get("d")
    if s.get("every") == "once":
        return last is None
    return last is None or (now - datetime.date.fromisoformat(last)).days >= GAP[s.get("every", "weekly")]


def main():
    reg = load(SOURCES, {}).get("sources")
    if not reg or len({s["id"] for s in reg}) != len(reg):
        print(f"NG: {SOURCES} が読めないか、id が重なっている")
        return 1
    only = next((a.split("=", 1)[1].split(",") for a in sys.argv[1:] if a.startswith("--only=")), None)
    state, now, changed, bad = load(STATE, {}), today(), [], 0
    os.makedirs(OUT, exist_ok=True)
    os.makedirs(os.path.dirname(STATE), exist_ok=True)
    for s in reg:
        if (only is not None and s["id"] not in only) or (only is None and "--all" not in sys.argv and not due(s, state, now)):
            continue
        print(f"■ {s['id']}")
        st = state.setdefault(s["id"], {})
        try:
            got = fetch_one(s)
            changed += got
            # 毎日見るものは日付を書かない（変わっていない日に、日付だけのコミットを作らない）
            st.pop("fail", None)
            if s.get("every") != "daily" or "d" not in st or got:
                st["d"] = now.isoformat()
        except Exception as e:
            bad += 1
            st["fail"] = st.get("fail", 0) + 1
            print(f"  WARN: 取り込めない（{st['fail']}回目）: {e}", file=sys.stderr)
    ids = {s["id"] for s in reg}
    with open(STATE, "w", encoding="utf-8") as f:
        json.dump({k: state[k] for k in sorted(state) if k in ids}, f, ensure_ascii=False, indent=1)
        f.write("\n")
    if bad:
        print(f"WARN: {bad} 件を取り込めなかった（前の本文を残した）", file=sys.stderr)
    print("CHANGED: " + ",".join(changed))
    return 0 if changed else 2


if __name__ == "__main__":
    sys.exit(main())
