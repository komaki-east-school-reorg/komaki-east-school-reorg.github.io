#!/usr/bin/env python3
"""「最近の動き」（data/trends.json）を AI の起案で新しくするときの、AI を使わない部分。2026-12-30（trend-update.yml）。

  plan [--pages=a,b]   今日さがすページ（最後にさがした日が古い順に3つ）と、いま載せている話題を auto_trend/job.json に書く
  take [--skip=x,y] [--dry] [--old]
                       auto_trend/out.json（AI の起案）を1件ずつ確かめ、合ったものだけ台帳と辞書（ja・en・こどもむけ）に入れる
                       結果は auto_trend/taken.json と check.log。1件でも落ちたら終了コード 3（合ったものは入っている）。--dry は書かない、--old は古い話題も受ける（人が使う）
  AI の書いたものは信用しない。出典の URL を自分で取り直し、次を1件ずつ確かめる
  ・使ってよい出典か（build_trends.kind）、その置き場所が自動の読み取りを断っていないか（robots.txt）
  ・一節 q が本文に実在するか、日本語の文の数字・年月が本文にあるか、出典の名前がページにあるか
  ・原文の写しになっていないか、長さ・言葉づかい・表記・英語の数字
  取り直した本文は auto_trend/sources/ に置く（監査AI が読む。リポジトリには入れない）

起案の形: {"items": [{"id": "新しい話題は空、直すときは job.json の id", "page", "tag", "date": "2026-10" か "2026-10-05",
            "src": [{"name", "url", "q", "doc": "（任意）公的機関の PDF。url のページからリンクされているもの"}],
            "ja": {"t","p"}, "en": {"t","p"}, "kids": {"t","p"}}],
          "words": [{"id": "英数字の短い名前", "cat", "src": […], "ja": {"n","p","s","c"}, "en": {…}, "kids": {…}}]}
"""
import datetime
import functools
import json
import os
import re
import subprocess
import sys
import tempfile
import urllib.robotparser
from html import unescape
from urllib.parse import urljoin, urlsplit

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_live as L  # noqa: E402
import build_trends as T  # noqa: E402
import fetch_live  # noqa: E402
import i18n_job as J  # noqa: E402
import term_rules  # noqa: E402

DIR = "auto_trend"
JOB, OUT, TAKEN, LOG = f"{DIR}/job.json", f"{DIR}/out.json", f"{DIR}/taken.json", f"{DIR}/check.log"
UA = "Mozilla/5.0 (compatible; community-info-check/1.0)"
BOTS = ("*", "ClaudeBot", "Claude-User", "Claude-SearchBot", "anthropic-ai")
PER_PAGE, PER_RUN, MAX_AGE = 2, 3, 550          # 1ページ1回に足す数・1回に見るページ数・新しい話題の古さの上限（日）
FIRST = 4                                        # まだ話題がそろっていないページに、最初に足す数
COPY = {"press": 22, "org": 26, "official": 34}   # 原文とここまで続けて同じなら、写しとみなす


def today():
    return (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=9)).date()


# ---------------------------------------------------------------- 出典を取り直す

def curl(url, limit="6000000"):
    fd, path = tempfile.mkstemp(prefix="trend_")
    os.close(fd)
    r = subprocess.run(["curl", "-sSL", "--compressed", "--proto", "=https", "--proto-redir", "=https", "--max-redirs", "5", "--max-time", "40", "--max-filesize", limit,
                        "-A", UA, "-H", "Accept-Language: ja,en;q=0.7", "-o", path, "-w", "%{http_code}\n%{url_effective}\n%{content_type}", url], capture_output=True, text=True)
    with open(path, "rb") as f:
        body = f.read()
    os.remove(path)
    code, final, ctype = (r.stdout.split("\n") + ["", "", ""])[:3]
    if r.returncode or not code.isdigit():
        raise RuntimeError(f"読めない（{r.stderr.strip()[:80] or r.returncode}）")
    return int(code), final, ctype, body


@functools.lru_cache(None)
def robots(origin):
    """robots.txt。無い（4xx）なら断りなし、こわれている（5xx）・つながらないなら使わない"""
    p = urllib.robotparser.RobotFileParser()
    code, _, _, body = curl(origin + "/robots.txt", "1000000")
    if code >= 500:
        raise RuntimeError(f"robots.txt が {code}")
    t = body.decode("utf-8", "replace") if code == 200 else ""
    p.parse([] if "<html" in t[:600].lower() else t.splitlines())
    return p


def allowed(url):
    u = urlsplit(url)
    p = robots(f"{u.scheme}://{u.netloc}")
    return all(p.can_fetch(b, url) for b in BOTS)


def decode(body, ctype):
    m = re.search(rb"charset=[\"']?([\w-]+)", ctype.encode() + b" " + body[:3000], re.I)
    enc = m[1].decode().lower() if m else "utf-8"
    return body.decode({"shift_jis": "cp932", "x-sjis": "cp932", "shift-jis": "cp932"}.get(enc, enc) if enc != "none" else "utf-8", "replace")


@functools.lru_cache(None)
def page(url):
    """(HTML, 題名, 本文)"""
    if not allowed(url):
        raise RuntimeError("robots.txt が自動の読み取りを断っている")
    code, final, ctype, body = curl(url)
    if code != 200:
        raise RuntimeError(f"HTTP {code}")
    if "html" not in ctype.lower():
        raise RuntimeError(f"HTML のページでない（{ctype[:30]}）")
    if (urlsplit(final).hostname or "") != (urlsplit(url).hostname or ""):
        raise RuntimeError(f"別の置き場所へ移された（{urlsplit(final).hostname}）")
    h = decode(body, ctype)
    m = re.search(r"<title[^>]*>(.*?)</title>", h, re.S | re.I)
    return h, unescape(m[1]).strip() if m else "", fetch_live.main_text(h)


@functools.lru_cache(None)
def pdf(url):
    import fetch_pdf_docs
    if not allowed(url):
        raise RuntimeError("robots.txt が PDF の読み取りを断っている")
    code, _, _, body = curl(url, "40000000")
    if code != 200 or body[:4] != b"%PDF":
        raise RuntimeError(f"PDF を読めない（HTTP {code}）")
    fd, path = tempfile.mkstemp(suffix=".pdf")
    with os.fdopen(fd, "wb") as f:
        f.write(body)
    try:
        return fetch_pdf_docs.extract_pdf_text(path)
    finally:
        os.remove(path)


# ---------------------------------------------------------------- 1件ずつ確かめる

def numbers(text):
    """本文にある数。令和と西暦、1万＝10000 のような書きかえも同じ数とみなす"""
    t = L.norm(text)
    out = {str(int(n)) for n in re.findall(r"\d+", t)}
    big = {int(n) for n in out if len(n) < 13}
    for n in list(big):
        for b in (10 ** 3, 10 ** 4, 10 ** 8, 10 ** 12):
            if n >= b and n % b == 0:
                out.add(str(n // b))
        if 2019 <= n <= 2060:
            out.add(str(n - 2018))
        if 1 <= n <= 40:
            out.add(str(n + 2018))
    return out


def has_date(date, text):
    y, m = int(date[:4]), int(date[5:7])
    t = L.norm(text)
    Y = rf"(?:{y}|令和{y - 2018 if y > 2019 else '元'}|R{y - 2018})"
    if re.search(rf"{Y}(?:年|[./-])0?{m}(?!\d)", t):
        return True
    en = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][m - 1]
    if re.search(rf"{en}[a-z]*\.?(?:\d{{1,2}},?)?{y}", t):
        return True
    return bool(re.search(Y, t) and re.search(rf"(?<!\d){m}月", t))


def copied(vals, text, n):
    t = L.norm(text)
    for v in vals:
        v = L.norm(v)
        for a in range(len(v) - n + 1):
            if v[a:a + n] in t:
                return v[a:a + n]
    return ""


def check_src(i, x, book, texts):
    """出典を取り直して (誤り, まとめた本文)"""
    bad, whole = T.src_problems(i, x.get("src"), book), ""
    if bad:
        return bad, ""
    for n, s in enumerate(x["src"]):
        k = T.kind(s["url"], book)
        try:
            h, title, body = page(s["url"])
            text = title + "\n" + body
            if s.get("doc"):
                if k != "official" or T.kind(re.sub(r"\.pdf$", ".html", s["doc"], flags=re.I), book) != "official":
                    raise RuntimeError("PDF（doc）は公的機関のものだけ")
                if s["doc"] not in {urljoin(s["url"], unescape(a)) for a in re.findall(r'href="([^"]+)"', h)}:
                    raise RuntimeError("PDF（doc）が、そのページからリンクされていない")
                text += "\n" + pdf(s["doc"])
        except Exception as e:
            bad.append(f"{i}: 出典を取り直せない {s['url'][:80]}：{e}")
            continue
        if L.norm(s["q"]) not in L.norm(text):
            bad.append(f"{i}: 一節が出典の本文に無い：{s['q'][:40]}")
        want = {**book["hosts"]["press"], **book["hosts"]["org"]}.get(urlsplit(s["url"]).hostname)
        if want and s["name"] != want:
            bad.append(f"{i}: 出典の名前は「{want}」と書く")
        elif not want and L.norm(s["name"]) not in L.norm(h):
            bad.append(f"{i}: 出典の名前「{s['name']}」がそのページに無い")
        c = copied(list(x["ja"].values()), text, COPY[k]) if isinstance(x.get("ja"), dict) else ""
        if c:
            bad.append(f"{i}: 原文と同じ言い回しが続いている：{c}")
        texts[f"{i}-{n + 1}"] = f"{s['url']}\n題名: {title}\n---\n{text[:60000]}\n"
        whole += "\n" + text
    return bad, whole


def digits(d):
    """文にある数（桁の区切りは外す。となりの数とくっつけない）"""
    return re.findall(r"\d+", re.sub(r"(?<=\d),(?=\d{3}(?!\d))", "", L.unicodedata.normalize("NFKC", " ".join(d.values()))))


def check_langs(i, x, keys, whole):
    bad = []
    for l in ("ja", "en", "kids"):
        v = x.get(l)
        if not isinstance(v, dict) or set(v) != set(keys) or not all(isinstance(a, str) and a.strip() for a in v.values()):
            return [f"{i} {l}: {'・'.join(keys)} の文がそろっていない"]
        if any(re.search(r"[<>`{}]|https?:|www\.|&\w+;", a) for a in v.values()):
            bad.append(f"{i} {l}: タグ・URL・記号がある")
    have = numbers(whole) | numbers(x.get("date", ""))
    miss = [n for n in digits(x["ja"]) if str(int(n)) not in have]
    if miss:
        bad.append(f"{i}: 出典に無い数字 {'・'.join(miss)}")
    ja_n = {b for n in digits(x["ja"]) for b in numbers(n)} | numbers(x.get("date", ""))
    ja_n |= {str(int(n) * 10) for n in re.findall(r"(\d)割", L.norm(" ".join(x["ja"].values())))}      # 約8割＝about 80%
    for l in ("en", "kids"):
        more = [n for n in digits(x[l]) if str(int(n)) not in ja_n]
        if more:
            bad.append(f"{i} {l}: 日本語に無い数字 {'・'.join(more)}")
    en = " ".join(x["en"].values())
    if re.search(r"[\u3040-\u30ff\u4e00-\u9fff]", en):
        bad.append(f"{i} en: 日本語の字が残っている")
    bad += [f"{i} en: 「{h}」→ {r['use']}" for r, h in term_rules.violations("en", en, term_rules.load_rules())]
    if len(en) > 3.2 * sum(map(len, x["ja"].values())) + 60:
        bad.append(f"{i} en: 長すぎる")
    if any(len(s) > 60 for a in x["kids"].values() for s in a.split("。")):
        bad.append(f"{i} kids: 1文が長い（60字まで。「。」で切る）")
    return bad


def check_item(x, book, ja, texts):
    ids = {y["id"]: y for y in book["items"]}
    i, pg = x.get("id") or "", book["pages"].get(x.get("page"))
    if not pg:
        return ["ページの名前がちがう"], i
    if i and (i not in ids or ids[i]["page"] != x["page"]):
        return [f"{i}: 台帳に無い（新しい話題は id を空にする）"], i
    new = not i
    d = str(x.get("date"))
    if new:
        n = d.replace("-", "")[2:]
        i = next(f"{T.pid(x['page'])}_{n}{c}" for c in "abcdefghijklmnopqrstuvwxyz" if f"{T.pid(x['page'])}_{n}{c}" not in ids)
    label = f"{x['page']}「{str((x.get('ja') or {}).get('t', ''))[:20]}」"
    if x.get("tag") not in pg["tags"]:
        return [f"{label}: 話題の印は {'・'.join(pg['tags'])} から選ぶ"], i
    if not re.fullmatch(r"20\d\d-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01]))?", d) or d > today().isoformat():
        return [f"{label}: 年月の形がちがうか、先の日付"], i
    if new and "--old" not in sys.argv and (today() - datetime.date(int(d[:4]), int(d[5:7]), 1)).days > MAX_AGE:
        return [f"{label}: 古すぎる話題（{d}）"], i
    bad, whole = check_src(label, x, book, texts)
    if bad:
        return bad, i
    if new and {s["url"] for s in x["src"]} & {s["url"] for y in book["items"] for s in y["src"]}:
        return [f"{label}: 同じ出典の話題がもうある"], i
    if new and any(L.norm(ja.get(f"td_{y}_t", "")) == L.norm(x["ja"].get("t", "")) for y in ids):
        return [f"{label}: 同じ題の話題がもうある"], i
    if not has_date(d, whole):
        bad.append(f"{label}: 年月 {d} が出典に無い")
    bad += check_langs(label, x, ("t", "p"), whole)
    if not bad:
        bad += T.text_problems(label, x["ja"], T.MAX, all(T.kind(s["url"], book) == "press" for s in x["src"]))
    return bad, i


def check_word(x, book, texts):
    i = str(x.get("id"))
    label = f"言葉「{str((x.get('ja') or {}).get('n', ''))[:16]}」"
    if not re.fullmatch(r"[a-z0-9]{2,20}(_[a-z0-9]{1,16}){0,2}", i) or x.get("cat") not in T.WORD_CATS:
        return [f"{label}: 番号か分け方がちがう"], i
    if i in {w["id"] for w in book["words"]}:
        return [f"{label}: もうある"], i
    bad, whole = check_src(label, x, book, texts)
    if bad:
        return bad, i
    kinds = [T.kind(s["url"], book) for s in x["src"]]
    if "official" not in kinds and len({urlsplit(s["url"]).hostname for s in x["src"]}) < 2:
        bad.append(f"{label}: 公的機関のページか、2つ以上の媒体で確かめる")
    bad += check_langs(label, x, ("n", "p", "s", "c"), whole + " " + x["ja"].get("n", "") if isinstance(x.get("ja"), dict) else whole)
    if not bad:
        j = x["ja"]
        bad += T.text_problems(label, {"n": j["n"], "wp": j["p"], "ws": j["s"], "wc": j["c"]}, T.MAX, False)
        if j["n"].upper() not in unescape(whole).upper() and not any(p and p.upper() in whole.upper() for p in re.split(r"[（）()／・]", j["n"])):
            bad.append(f"{label}: 言葉が出典に出てこない")
    return bad, i


# ---------------------------------------------------------------- 使い方ごとの入口

def plan():
    book, ja = T.load(), json.loads(T.read("data/i18n/ja.json"))
    only = next((a[8:].split(",") for a in sys.argv if a.startswith("--pages=") and a[8:]), None)
    ready = {p for p in book["pages"] if os.path.exists(T.place(p, book)[0])}
    names = [p for p in (only or sorted(book["pages"], key=lambda p: (book["pages"][p]["looked"], p))) if p in ready][:None if only else PER_RUN]
    job = {"today": today().isoformat(), "press": book["hosts"]["press"], "org": book["hosts"]["org"], "pages": []}
    for p in names:
        pg = book["pages"][p]
        have = T.order(x for x in book["items"] if x["page"] == p)
        job["pages"].append({"page": p, "theme": pg["theme"], "tags": {t: ja[f"td_g_{t}"] for t in pg["tags"]}, "add_up_to": FIRST if len(have) < T.START else pg.get("add", PER_PAGE),
                             "now": [{**{k: x[k] for k in ("id", "tag", "date", "src")}, "t": ja[f"td_{x['id']}_t"], "p": ja[f"td_{x['id']}_p"]} for x in have]})
    files = {os.path.basename(T.place(p, book)[0]).split(".")[0] for p in names}      # 「faq-listen」も「nw-world」も、載せるページの名前にそろえる
    cats = [c for c in T.WORD_CATS if T.word_page(c) in files and f"tw_cat_{c}" in ja]
    if cats:
        job["words"] = {"add_up_to": 1, "cats": {c: ja[f"tw_cat_{c}"] for c in cats}, "now": [ja[f"tw_{w['id']}_n"] for w in book["words"]]}
    os.makedirs(DIR, exist_ok=True)
    J.dump(JOB, job)
    print("さがすページ: " + "・".join(names))
    return 0 if names else 2


def take():
    book, out = T.load(), json.loads(T.read(OUT))
    skip = next((set(a[7:].split(",")) for a in sys.argv if a.startswith("--skip=")), set())
    job = json.loads(T.read(JOB)) if os.path.exists(JOB) else {"pages": [{"page": p, "add_up_to": 99} for p in book["pages"]], "words": {"add_up_to": 99}}
    room = {p["page"]: p["add_up_to"] for p in job["pages"]}
    dicts = {l: J.load(f"{J.I18N}/{l}.json") for l in ["ja"] + J.DICT_LANGS}
    log, texts, keys, taken = [], {}, [], []

    def put(key, x, field):
        for l in dicts:
            dicts[l][key] = x["ja" if l == "ja" else "kids" if l == "ja-kids" else "en"][field]
        keys.append(key)

    rows = out.get("items") if isinstance(out.get("items"), list) else []
    for x in rows[:80]:
        if not isinstance(x, dict) or x.get("page") not in room:
            log.append("今日のページではない話題を外した")
            continue
        bad, i = check_item(x, book, dicts["ja"], texts)
        if i in skip:
            log.append(f"{i}: 監査で外した")
            continue
        old = next((y for y in book["items"] if y["id"] == i), None)
        if not bad and not old:
            room[x["page"]] -= 1
            if room[x["page"]] < 0:
                bad = [f"{i}: 1回に足せる数を超えた"]
        if bad:
            log += ["NG: " + b for b in bad]
            continue
        rec = {"id": i, "page": x["page"], "tag": x["tag"], "date": x["date"], "added": old["added"] if old else today().isoformat(),
               "src": [{k: s[k] for k in ("name", "url", "q", "doc") if s.get(k)} for s in x["src"]]}
        if old:
            old.update(rec)
        else:
            book["items"].append(rec)
        for k in "tp":
            if dicts["ja"].get(f"td_{i}_{k}") != x["ja"][k]:
                put(f"td_{i}_{k}", x, k)
        taken.append({"id": i, "page": x["page"], "new": not old, "sources": [f"{DIR}/sources/{t.replace('/', '-')}.txt" for t in texts if t.startswith(f"{x['page']}「{x['ja']['t'][:20]}」")]})
    if "words" in job:
        for x in (out.get("words") or [])[:80]:
            bad, i = check_word(x, book, texts) if isinstance(x, dict) else (["言葉の形がちがう"], "")
            if not bad and x["cat"] not in job["words"].get("cats", T.WORD_CATS):
                bad = ["言葉の分け方が、今日のページのものでない"]
            if not bad and sum(t["page"] == "words" for t in taken) >= job["words"]["add_up_to"]:
                bad = [f"{i}: 1回に足せる言葉の数を超えた"]
            if bad or i in skip:
                log += ["NG: " + b for b in bad] or [f"{i}: 監査で外した"]
                continue
            book["words"].append({"id": i, "cat": x["cat"], "src": [{k: s[k] for k in ("name", "url", "q", "doc") if s.get(k)} for s in x["src"]]})
            for k in "npsc":
                put(f"tw_{i}_{k}", x, k)
            taken.append({"id": i, "page": "words", "new": True, "sources": [f"{DIR}/sources/{t.replace('/', '-')}.txt" for t in texts if t.startswith(f"言葉「{x['ja']['n'][:16]}」")]})
    if "--trial" not in sys.argv and "--old" not in sys.argv:      # 人が足した（--old）ときは「最後にさがした日」を動かさない
        for p in room:
            book["pages"][p]["looked"] = today().isoformat()
    # ページに置く数を超えた古い話題は、辞書から外して data/trends_archive.json へ移す（記録は消さない）
    arch = J.load(T.ARCHIVE) if os.path.exists(T.ARCHIVE) else {"description": "「最近の動き」から外した古い話題の記録（trend_job.py が移す。画面には出ない）", "items": []}
    for p, pg in book["pages"].items():
        for x in T.order(y for y in book["items"] if y["page"] == p)[pg.get("keep", T.KEEP):]:
            book["items"].remove(x)
            arch["items"].append({**x, **{l: {k: dicts[l].get(f"td_{x['id']}_{k}") for k in "tp"} for l in ("ja", "en")}})
            for l in dicts:
                for k in "tp":
                    dicts[l].pop(f"td_{x['id']}_{k}", None)
            keys = [k for k in keys if not k.startswith(f"td_{x['id']}_")]
            log.append(f"{x['id']}: 古い話題を記録へ移した")
    last = T.problems(book, dicts["ja"])
    if last:
        print("\n".join("NG: " + b for b in last))
        return 1
    os.makedirs(f"{DIR}/sources", exist_ok=True)
    for n, t in texts.items():
        with open(f"{DIR}/sources/{n.replace('/', '-')}.txt", "w", encoding="utf-8") as f:
            f.write(t)
    J.dump(TAKEN, taken)
    with open(LOG, "w", encoding="utf-8") as f:
        f.write("\n".join(log) + "\n")
    print("\n".join(log + [f"入れた話題 {len(taken)}：" + "・".join(t["id"] for t in taken)]))
    if "--dry" in sys.argv:
        return 3 if any(x.startswith("NG") for x in log) else 0
    with open(T.BOOK, "w", encoding="utf-8") as f:
        json.dump(book, f, ensure_ascii=False, indent=1)
        f.write("\n")
    if arch["items"]:
        J.dump(T.ARCHIVE, arch)
        pend = J.load_pending()
        pend["keys"] = {k: v for k, v in pend.get("keys", {}).items() if k in dicts["ja"]}
        J.dump(J.PENDING, pend)
    for l, d in dicts.items():
        J.dump(f"{J.I18N}/{l}.json", d)
    if keys:
        subprocess.run([sys.executable, ".github/scripts/i18n_job.py", "pending", ",".join(keys), "--langs",
                        ",".join(l for l in J.DICT_LANGS if l not in ("en", "ja-kids"))], check=True, stdout=subprocess.DEVNULL)
    return 3 if any(x.startswith("NG") for x in log) else 0


if __name__ == "__main__":
    mode = sys.argv[1] if len(sys.argv) > 1 else ""
    if mode not in ("plan", "take"):
        print(__doc__)
        sys.exit(1)
    sys.exit({"plan": plan, "take": take}[mode]())
