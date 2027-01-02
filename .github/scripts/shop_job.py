#!/usr/bin/env python3
"""お店の一覧（data/shops.json → shops.html・地図）の毎日の自動点検のうち、AI を使わない部分。2027-01-02（shops-update.yml）。

  plan [--week] [--seed]  公式の一覧と見くらべる。機械だけで直せること（auto_shops/mech.json）と、AI に調べてもらうこと（job.json）に分ける
                          終了コード 0＝AI の調べが要る／4＝機械だけで済む／2＝することが無い。--week は週1回の見回りもする。
                          --seed は、いま一覧にあるのに載せていない所を「確かめたうえで載せていない」として覚える（はじめの1回だけ、人が使う）
  take [--skip=x,y]       mech.json と out.json（AI の起案）を1件ずつ確かめ、合ったものだけ台帳に入れる。結果は taken.json・notes.json・check.log
                          1件でも落ちたら終了コード 3（合ったものは入っている）

もとにするもの（名前・所在地・電話だけを使う。代表者などの名前は読んでも残さない）
  kamei  … 小牧ナビ「こまきプレミアム商品券」の加盟店一覧。毎日
  k2     … 小牧つーしんのフィード（開店・閉店・移転の記事）。毎日
  sites  … 各店の公式ページ（shops.json の web）。週1回
  kousei … 東海北陸厚生局「コード内容別医療機関一覧表」。月が変わったとき
元の無い店は、週1回、最後に確かめた日が古い順に 9 件ずつ AI が調べる（約1か月で一周）。

AI の書いたものは信用しない。出典の URL を自分で取り直し、次を1件ずつ確かめる
  ・足す … 名前と、所在地か電話が出典にある。所在地が新しい通学区域の中（国土地理院の住所検索と data/bus_map.geojson の線）。携帯の番号は載せない
  ・直す … 名前・電話・所在地・公式サイト。新しい値が出典にあり、出典がその店のものと分かる
  ・消す … 「閉店」「廃止」などと書いた一節が出典の本文にあり、その近くに店の名前・所在地・電話がある。一覧から消えただけ・つながらないだけでは消さない
  ・クイズの問いに出てくる店は消さない（notes.json に書き、Issue で人に知らせる）
消した店の記録は data/shops_closed.json に残す。見くらべの覚え書きは data/shops_watch.json。

起案の形: {"changes": [{"op": "add|edit|drop|keep", "id": "今ある店の id（add は空）", "name": {"ja","en"}, "kind", "addr", "tel", "web",
            "closed": "2026-12（drop だけ。閉まった年月）", "src": {"name","url","q"}}], "notes": [{"id","text"}]}
"""
import datetime
import io
import json
import os
import re
import sys
import unicodedata
import zipfile
from concurrent.futures import ThreadPoolExecutor
from html import unescape
from urllib.parse import quote, urljoin, urlsplit

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_shops as B  # noqa: E402
import trend_job as T  # noqa: E402

DIR = "auto_shops"
BOOK, WATCH, CLOSED, UPDATES = "data/shops.json", "data/shops_watch.json", "data/shops_closed.json", "data/site-updates.json"
KAMEI, FEED = "https://komaki-navi.jp/premium/premium-kamei-list/", "https://komaki2.jp/atom.xml"
KOUSEI = "https://kouseikyoku.mhlw.go.jp/tokaihokuriku/newpage_00287.html"
LIMIT = {"add": 3, "drop": 3, "edit": 5}
MED = ("clinic", "dental", "pharmacy")
KINDS = [k for _, ks in B.GROUPS for k in ks]
AGAIN, CANDS, SWEEP = 30, 8, 9          # 同じことをもう一度たずねるまでの日数・1回に AI へ渡す候補の数・見回りの数
CLOSE_RE = re.compile(r"閉店|閉院|閉業|廃業|廃止|閉鎖|退店|営業(?:は|を)?終了|営業を終え|\[閉\]")
NEWS_RE = re.compile(r"開店|オープン|開院|閉店|閉院|閉業|移転|改装|リニューアル|営業(?:を)?終了|できる模様")
NG_WEB = re.compile(r"tabelog|hotpepper|gnavi|gurunavi|retty|ekiten|instagram|facebook|twitter|//x\.com|google|navitime|mapion|yahoo|tiktok|line\.me|epark|itp\.ne|goo\.ne|jalan|minkou", re.I)
NG_NAME = re.compile(r"ソラミミ|[<>{}]|https?:|おすすめ|人気|絶品|格安|最安|No\.?1|話題の")
LANDLINE = re.compile(r"0(?!90|80|70)\d{1,3}-\d{2,3}-\d{3,4}")


def load(p, d=None):
    if d is not None and not os.path.exists(p):
        return d
    with open(p, encoding="utf-8") as f:
        return json.load(f)


def save(p, v, **k):
    with open(p, "w", encoding="utf-8") as f:
        f.write(json.dumps(v, ensure_ascii=False, **(k or {"indent": 1})) + "\n")


# ---------------------------------------------------------------- 名前・所在地・電話をそろえて比べる

def flat(s):
    s = unicodedata.normalize("NFKC", str(s))
    s = re.sub(r"[‐-―−－ー](?=\d)|(?<=\d)[‐-―−－ー]", "-", s)
    s = re.sub(r"(?<!\d)[-‐-―−]|[-‐-―−](?!\d)", "", s)          # 「セブン-イレブン」と「セブンイレブン」
    return re.sub(r"[\s・･,，.、。「」『』()\[\]【】'’\"!&＆]+", "", s).lower()


NUM = {c: i for i, c in enumerate("〇一二三四五六七八九")}


def addr_key(s):
    """「大字池之内字○○3261番地の2」「城山一丁目３番地」→「池之内○○3261-2」「城山1-3」。建物の名前は落とす"""
    s = unicodedata.normalize("NFKC", str(s)).replace("愛知県", "").replace("小牧市", "")
    s = re.sub(r"〒?\d{3}-\d{4}", "", re.sub(r"[‐-―−－ー](?=\d)|(?<=\d)[‐-―−－ー]", "-", s))
    s = re.sub(r"([一二三四五六七八九])丁目", lambda m: str(NUM[m[1]]) + "-", s)
    s = re.sub(r"(?:大)?字", "", re.sub(r"丁目|番地の?|番|号|(?<=\d)の(?=\d)", "-", re.sub(r"\s+(?=\d|番)", "", s)))
    m = re.match(r"\s*([^\d\s]+)(\d+(?:-+\d+)*)", s)
    return m[1] + re.sub("-+", "-", m[2]) if m else re.sub(r"\s+", "", s)


def tel_key(s):
    return re.sub(r"\D", "", unicodedata.normalize("NFKC", str(s or "")))


BRANCH = re.compile(r"(?:店|校|教室|専門|本舗|桃花台)$")
GENERIC = re.compile(r"cafe|hair|自家製麺|和ごはんと珈琲|アジアンキッチン|フードショップ|スクール衣料|(?:ヘアー|フェイシャル)サロン|レストラン", re.I)


def core(name):
    """店の名前のいちばん目立つ部分（かっこの説明と、後ろの「○○店」を外す）"""
    n = re.sub(r"[（(].*?[）)]", "", unicodedata.normalize("NFKC", name))
    n = re.sub(r"^(?:喫茶店?|カフェ|手打ちうどん|株式会社|有限会社|医療法人)\s*(?=\S{3})", "", n)
    parts = [p for p in re.split(r"\s+", n.strip()) if p and not BRANCH.search(p) and not GENERIC.fullmatch(p)] or [n]
    return flat(max(parts, key=len))


def town_of(addr, towns):
    a = addr_key(addr)
    return next((k for k, v in sorted(towns.items(), key=lambda x: -len(x[1])) if a.startswith(v)), "")


def seen_in(shop, name, text):
    """出典の本文に、その店の何が出てくるか（name・addr・tel）"""
    t, out = flat(text), set()
    digits = re.sub(r"(?<=\d)-(?=\d)", "", t)
    if len(core(name)) >= 2 and core(name) in t:
        out.add("name")
    if shop.get("tel") and tel_key(shop["tel"]) in digits:
        out.add("tel")
    a = addr_key(shop["addr"])
    if re.search(re.escape(flat(a)) + r"(?![\d-]*\d)", flat(re.sub(r"(?<=\d)\s+(?=\d)", "|", re.sub(r"\S{0,12}?小牧市(?:大字)?", " ", spaced(text))))):
        out.add("addr")
    return out


def spaced(text):
    """本文の中の住所を addr_key と同じ書き方に直す"""
    t = unicodedata.normalize("NFKC", text)
    t = re.sub(r"([一二三四五六七八九])丁目", lambda m: str(NUM[m[1]]) + "-", re.sub(r"[‐-―−－ー](?=\d)|(?<=\d)[‐-―−－ー]", "-", t))
    t = re.sub(r"(?<=\d)(?:丁目|番地の?|番|号|の)(?=\d)", "-", re.sub(r"大字|(?<=\w)字(?=\w)", "", t))
    return re.sub("-+", "-", t)


def plain(h):
    """ページ全体の文字（電話や所在地はフッタにあることが多いので、本文だけにしない）"""
    h = re.sub(r"(?s)<(script|style|svg|noscript)\b.*?</\1>|<!--.*?-->", " ", h)
    return unescape(re.sub(r"<[^>]{0,2000}>", " ", h))[:300000]


def rings():
    out = []
    for f in load("data/bus_map.geojson")["features"]:
        if f["properties"].get("layer") == "district":
            c = f["geometry"]["coordinates"]
            out += [p[0] for p in (c if f["geometry"]["type"] == "MultiPolygon" else [c])]
    return out


def inside(p, r):
    hit, j = False, len(r) - 1
    for i in range(len(r)):
        (a, b), (x, y) = r[i][:2], r[j][:2]
        if (b > p[1]) != (y > p[1]) and p[0] < (x - a) * (p[1] - b) / (y - b) + a:
            hit = not hit
        j = i
    return hit


def locate(addr):
    """国土地理院の住所検索。番地まで当たったときだけ (経度, 緯度)"""
    a = re.split(r"\s", addr)[0]
    code, _, _, body = T.curl("https://msearch.gsi.go.jp/address-search/AddressSearch?q=" + quote("愛知県小牧市" + a))
    if code != 200:
        raise RuntimeError(f"住所検索が HTTP {code}")
    want = addr_key(a)
    for f in json.loads(body)[:20]:
        got = addr_key(f["properties"]["title"])
        if re.search(r"\d", got) and (got == want or want.startswith(got + "-")):
            return [round(f["geometry"]["coordinates"][0], 5), round(f["geometry"]["coordinates"][1], 5)]
    return None


# ---------------------------------------------------------------- 公式の一覧を読む

def kamei(h):
    """[{name, addr, tel, pay}]"""
    out = []
    for b in re.split(r'class="kn-shop-row"', h)[1:]:
        get = lambda p: unescape(re.sub(r"<[^>]+>", "", (re.search(p, b, re.S) or ["", ""])[1])).strip()
        tags = set(re.findall(r'kn-tag[^"]*">([^<]+)<', b.split("</a>")[0]))
        out.append({"name": get(r'kn-shop-row__name">(.*?)</p>'), "addr": get(r'fa-location-pin"></i>(.*?)</p>'), "tel": get(r'kn-shop-row__tel">(.*?)</p>'),
                    "pay": "koma" if "こまペイ" in tags else "paper" if "紙のみ" in tags else ""})
    return [r for r in out if r["name"]]


def xlsx_rows(data):
    x = zipfile.ZipFile(io.BytesIO(data))
    text = lambda s: unescape(re.sub(r"<[^>]+>", "", re.sub(r"<rPh.*?</rPh>", "", s, flags=re.S)))
    shared = [text(m) for m in re.findall(r"<si>(.*?)</si>", x.read("xl/sharedStrings.xml").decode("utf-8"), re.S)]
    for row in re.findall(r"<row[^>]*>(.*?)</row>", x.read("xl/worksheets/sheet1.xml").decode("utf-8"), re.S):
        yield [shared[int(v)] if 't="s"' in a else v for a, v in re.findall(r"<c([^>]*)>(?:<f>.*?</f>)?<v>(.*?)</v>", row, re.S)]


def kousei_rows(data):
    """厚生局の一覧（ZIP）の愛知県の表から、小牧市の行の {name, addr, tel} だけ。開設者・管理者の名前は読み捨てる"""
    z, out = zipfile.ZipFile(io.BytesIO(data)), []
    for i in z.infolist():
        n = i.filename if "愛知" in i.filename else i.filename.encode("cp437", "replace").decode("cp932", "replace")   # 名前の文字の扱いは Python の版でちがう
        if "愛知" not in n or not n.endswith(".xlsx"):
            continue
        for r in xlsx_rows(z.read(i)):
            k = next((j for j, c in enumerate(r) if "小牧市" in c and re.search(r"〒|^\d{3}", c)), None)
            if k:
                out.append({"name": re.sub(r"\s+", " ", unicodedata.normalize("NFKC", r[k - 1])), "addr": r[k], "tel": next((c for c in r[k + 1:k + 3] if re.fullmatch(r"[\d-]{10,13}", c)), "")})
    return out


def feed_items(x):
    out = []
    for e in re.findall(r"<entry>(.*?)</entry>", x, re.S):
        get = lambda p: unescape((re.search(p, e, re.S) or ["", ""])[1]).strip()
        out.append({"title": get(r"<title>(.*?)</title>"), "url": get(r'rel="alternate"[^>]*href="([^"]+)"'), "date": get(r"<issued>(.*?)</issued>"),
                    "text": re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", get(r"<!\[CDATA\[(.*?)\]\]>") or get(r"<summary[^>]*>(.*?)</summary>")))})
    return out


def prefetch(urls):
    """サイトごとに1本ずつ、8サイトまで並べて先に読む（同じサイトを続けざまに何本も開かない）。結果は T.page が覚えている"""
    hosts = {}
    for u in urls:
        hosts.setdefault(urlsplit(u).hostname, []).append(u)

    def one(us):
        for u in us:
            try:
                T.page(u)
            except (RuntimeError, ValueError, LookupError):
                pass
    with ThreadPoolExecutor(8) as ex:
        list(ex.map(one, hosts.values()))


def match(row, shops, names):
    """一覧の行と同じ店"""
    t, a, c = tel_key(row["tel"]), addr_key(row["addr"]), flat(row["name"])
    same = lambda s: core(names[s["id"]]) in c or c in flat(names[s["id"]])
    hit = [s for s in shops if t and tel_key(s.get("tel")) == t] or [s for s in shops if addr_key(s["addr"]) == a and same(s)] or [s for s in shops if same(s) and len(core(names[s["id"]])) >= 4 and town_of(row["addr"], TOWNS) == s["town"]]
    # 代表電話が同じ2つの所（本院と第2診療所）は、所在地と名前が合うほう
    return max(hit, key=lambda s: (addr_key(s["addr"]) == a, same(s), len(core(names[s["id"]]))), default=None)


TOWNS = {}


def setup():
    book, ja = load(BOOK), load("data/i18n/ja.json")
    facts = {f["id"]: f for f in load("data/quiz_facts.json")["facts"]}
    TOWNS.update({t: ja["sht_" + t] for t in dict.fromkeys(s["town"] for s in book["shops"])})
    names = {s["id"]: (s.get("name") or facts[s["id"]]["name"])["ja"] for s in book["shops"]}
    quiz = set(facts) | set(load("data/quiz_meta.json").get("spots", {}).values())
    return book, names, quiz


def plan():
    week, seed = "--week" in sys.argv, "--seed" in sys.argv
    book, names, _ = setup()
    w = load(WATCH, {"description": "お店の一覧の自動点検（shop_job.py）の覚え書き。sources＝最後に読めた日と件数、skip＝確かめたうえで載せていない所、asked＝AI に調べてもらった日。shop_job.py が書く", "sources": {}, "skip": {}, "asked": {}})
    src, shops, now = w["sources"], book["shops"], T.today()
    day = now.isoformat()
    week = week or now.weekday() == 0
    mech, cands, log, ok = [], [], [], set()
    old = lambda s: (now - datetime.date.fromisoformat(s["checked"])).days

    def enough(key, n):
        """前より3割以上少ないときは、一覧の作りが変わったか読みそこないとみて使わない"""
        if n < src.get(key, {}).get("n", 0) * .7 or not n:
            log.append(f"{key}: 取れた件数が少ない（{n}件、前回 {src.get(key, {}).get('n')}件）。今日は使わない")
            return False
        src[key] = {**src.get(key, {}), "n": n, "ok": day}
        return True

    def compare(rows, where, url, targets, pay=False):
        hit = {}
        for r in rows:
            s = match(r, shops, names)
            if s:
                hit.setdefault(s["id"], r)
                continue
            key = f"{where}:{flat(r['name'])}"
            if not town_of(r["addr"], TOWNS) or key in w["skip"]:
                continue
            if seed:
                w["skip"][key] = f"{day} に確かめたとき、載せていなかった所"
            else:
                cands.append({"key": key, "what": "一覧に新しく載った所。お客さんを迎える店で、まだ台帳に無ければ足す", "name": r["name"], "addr": r["addr"].replace("愛知県", ""), "tel": r["tel"], "where": where, "url": url})
        for s in targets:
            r = hit.get(s["id"])
            if not r and s["id"] in ok:          # ほかの元（公式ページなど）で、いまの営業を確かめられた
                continue
            if not r:
                cands.append({"key": f"{where}:gone:{s['id']}", "id": s["id"], "what": f"{where}の一覧に見あたらなくなった。閉まったのか、名前が変わったのかを調べる（載っていないだけでは消さない）", "url": url})
                continue
            ok.add(s["id"])
            t = unicodedata.normalize("NFKC", r["tel"]).strip()
            if s.get("tel") and LANDLINE.fullmatch(t) and tel_key(t) != tel_key(s["tel"]):
                mech.append({"op": "edit", "id": s["id"], "set": {"tel": t}, "why": f"{where}の一覧の番号", "src": f"{where}（{now.year}年{now.month}月）"})
            if pay and r["pay"] != s.get("pay", ""):
                mech.append({"op": "edit", "id": s["id"], "set": {"pay": r["pay"]}, "why": f"{where}の一覧の印", "src": ""})

    # 1. 商品券の加盟店一覧（毎日）
    try:
        rows = kamei(T.page(KAMEI)[0])
        if enough("kamei", len(rows)):
            compare(rows, "プレミアム商品券の加盟店", KAMEI, [s for s in shops if s.get("pay")], pay=True)
    except RuntimeError as e:
        log.append(f"加盟店一覧: {e}")
    # 2. 小牧つーしんのフィード（毎日）
    try:
        if not T.allowed(FEED):
            raise RuntimeError("robots.txt が断っている")
        code, _, ctype, body = T.curl(FEED)
        if code != 200:
            raise RuntimeError(f"HTTP {code}")
        items = feed_items(T.decode(body, ctype))
        last = src.get("k2", {}).get("last", (now - datetime.timedelta(days=14)).isoformat())
        east = re.compile("桃花台|ピアーレ|ピエスタ|" + "|".join(v if len(v) > 1 else "小牧市(?:大字)?" + v for v in TOWNS.values()))
        for it in items:
            if it["date"] > last and NEWS_RE.search(it["title"]) and "ドラゴンズ" not in it["title"] and (east.search(it["title"] + it["text"]) or any(len(core(n)) >= 3 and core(n) in flat(it["title"]) for n in names.values())):
                cands.append({"key": "k2:" + it["url"], "what": "開店・閉店・移転などの記事。東部の店のことなら、足す・直す・消すを起案する", "title": it["title"][:80], "url": it["url"]})
        if items:
            src["k2"] = {"n": len(items), "ok": day, "last": max(i["date"] for i in items)}
    except RuntimeError as e:
        log.append(f"小牧つーしん: {e}")
    if week:
        # 3. 各店の公式ページ（週1回）
        blind = set()
        prefetch([s["web"] for s in shops if s.get("web")])
        for s in shops:
            if not s.get("web"):
                continue
            try:
                h, title, body = T.page(s["web"])
                if len(seen_in(s, names[s["id"]], title + "\n" + plain(h))) >= 2:
                    ok.add(s["id"])
                elif CLOSE_RE.search(title + body):
                    cands.append({"key": f"site:{s['id']}", "id": s["id"], "what": "公式ページに閉店などの言葉が出ている", "url": s["web"]})
                else:
                    blind.add(s["id"])
            except RuntimeError as e:
                blind.add(s["id"])
                if re.search(r"HTTP (404|410)", str(e)):
                    cands.append({"key": f"site:{s['id']}", "id": s["id"], "what": "公式ページが無くなった。移った先か、店が閉まったのかを調べる", "url": s["web"]})
                else:
                    log.append(f"{s['id']}: 公式ページを読めない（{e}）")
        src["sites"] = {"ok": day, "blind": sorted(blind)}
        # 4. 厚生局の一覧（月が変わったとき）
        try:
            h = T.page(KOUSEI)[0]
            files = sorted({urljoin(KOUSEI, u) for u in re.findall(r'href="([^"]+/\d{4}-\d\d-0[134]\.zip)"', h)})
            tag = files[0].rsplit("/", 1)[1][:4] if len(files) == 3 else ""
            if not tag:
                log.append("厚生局: 一覧のファイルが見つからない")
            elif tag != src.get("kousei", {}).get("file") or seed:
                rows = []
                for u in files:
                    code, _, _, body = T.curl(u, "40000000")
                    if code != 200:
                        raise RuntimeError(f"HTTP {code}")
                    rows += kousei_rows(body)
                if enough("kousei", len(rows)):
                    src["kousei"]["file"] = tag
                    compare(rows, "厚生局の医療機関", KOUSEI, [s for s in shops if s["kind"] in MED])
        except (RuntimeError, zipfile.BadZipFile, KeyError) as e:
            log.append(f"厚生局: {e}")
    # 確かめた日を進めるのは、7日たってから（毎日の小さな書きかえを出さない）
    seen = [s["id"] for s in shops if s["id"] in ok and old(s) >= 7]
    has = lambda s: bool(s.get("pay") or s["kind"] in MED or (s.get("web") and s["id"] not in src.get("sites", {}).get("blind", [])))
    sweep = [s for s in sorted(shops, key=lambda s: s["checked"]) if s["id"] not in ok and old(s) >= (45 if has(s) else 14)][:SWEEP] if week else []
    fresh = lambda k: k not in w["asked"] or (now - datetime.date.fromisoformat(w["asked"][k])).days >= AGAIN
    cands = [c for c in cands if fresh(c["key"])][:CANDS] if not seed else []
    os.makedirs(DIR, exist_ok=True)
    brief = lambda s: {k: v for k, v in {**s, "name": names[s["id"]]}.items() if k in ("id", "name", "kind", "town", "addr", "tel", "web", "src", "checked")}
    save(f"{DIR}/mech.json", {"edits": mech, "checked": seen, "watch": w, "asked": [c["key"] for c in cands], "log": log})
    save(f"{DIR}/job.json", {"today": day, "candidates": [{**c, **({"now": brief(next(s for s in shops if s["id"] == c["id"]))} if c.get("id") else {})} for c in cands],
                             "check": [brief(s) for s in sweep], "kinds": {k: load("data/i18n/ja.json")["shk_" + k] for k in KINDS}, "towns": list(TOWNS.values()),
                             "all": [f"{s['id']}｜{names[s['id']]}｜{s['addr']}" for s in shops]})
    for x in log:
        print("NOTE:", x)
    print(f"一覧で確かめた {len(ok)} 店・機械で直す {len(mech)} 件・AI が調べる候補 {len(cands)} 件・見回り {len(sweep)} 件")
    for c in cands:
        print("  候補:", c.get("id") or c.get("name") or c.get("title"), "―", c["what"][:40])
    if seed:
        save(WATCH, w)
        return 0
    return 0 if cands or sweep else 4 if mech or seen or week else 2


# ---------------------------------------------------------------- AI の起案を確かめて入れる

def source(url):
    """出典の本文。厚生局だけは、一覧の行（名前・所在地・電話）にする"""
    if url.split("#")[0] == KOUSEI:
        h, rows = T.page(KOUSEI)[0], []
        for u in sorted({urljoin(KOUSEI, u) for u in re.findall(r'href="([^"]+/\d{4}-\d\d-0[134]\.zip)"', h)}):
            rows += kousei_rows(T.curl(u, "40000000")[3])
        return "厚生局\n" + "\n".join(f"{r['name']} {r['addr']} {r['tel']}" for r in rows)
    if url == KAMEI:
        return "小牧ナビ 加盟店\n" + "\n".join(f"{r['name']} {r['addr']} {r['tel']}" for r in kamei(T.page(KAMEI)[0]))
    _, title, body = T.page(url)
    return title + "\n" + body


def sure(s, name, text):
    """その店のことと言えるか。所在地か電話、または名前（支店のある店は「小牧篠岡店」など支店の名前まで）が出てくる"""
    x, n = seen_in(s, name, text), re.sub(r"[（(].*?[）)]", "", unicodedata.normalize("NFKC", name))
    branch = [flat(p) for p in re.split(r"\s+", n.strip())[1:] if re.search(r"(?:店|校|教室|支店|桃花台)$", p)]
    return bool(x & {"addr", "tel"}) or "name" in x and all(b in flat(text) for b in branch)


def near(q, text, s, name):
    """閉店の一節が、その店のことか。一節か、記事の題名に店の名前があり、一節の前後300字でその店と言えること"""
    title, t, f = text.split("\n", 1)[0], T.L.norm(text), T.L.norm(q)
    if core(name) in flat(q) and sure(s, name, q + " " + title):
        return True
    return core(name) in flat(title) and any(sure(s, name, t[max(0, m.start() - 300):m.end() + 300]) for m in re.finditer(re.escape(f), t))


def check(c, book, names, quiz, texts):
    """(誤り, 台帳に入れる変更)"""
    op, i = c.get("op"), str(c.get("id") or "")
    label = f"{op} {i or (c.get('name') or {}).get('ja', '')}"
    s = next((x for x in book["shops"] if x["id"] == i), None)
    r = c.get("src") or {}
    url, q = str(r.get("url") or ""), str(r.get("q") or "")
    if op not in ("add", "edit", "drop", "keep") or (op != "add") != bool(s):
        return [f"{label}: op か id がちがう"], None
    if not url.startswith("https://") and not url.startswith("http://") or NG_WEB.search(url):
        return [f"{label}: 使えない出典（口コミ・予約・地図・SNS のサイトは不可）"], None
    if not 4 <= len(q) <= 160:
        return [f"{label}: 一節が無い・長すぎる"], None
    try:
        text = source(url)
    except (RuntimeError, zipfile.BadZipFile) as e:
        return [f"{label}: 出典を取り直せない（{e}）"], None
    texts[label] = f"{url}\n{text}"
    if T.L.norm(q) not in T.L.norm(text):
        return [f"{label}: 一節が出典に無い"], None
    sn = str(r.get("name") or "")[:30]
    if not sn or not (flat(sn) in flat(text) or url.startswith("https://komaki2.jp/")):
        return [f"{label}: 出典の名前が、そのページに出てこない（{sn}）"], None
    basis = f"{'小牧つーしん' if url.startswith('https://komaki2.jp/') else sn}（{T.today().year}年{T.today().month}月に確認）"
    if op == "keep":
        if len(seen_in(s, names[i], text)) < 2 or CLOSE_RE.search(q):
            return [f"{label}: 出典に、店の名前と所在地（か電話）がそろっていない"], None
        return [], {"op": op, "id": i, "src": basis}
    if op == "drop":
        if not CLOSE_RE.search(q) or "予定" in q:
            return [f"{label}: 一節に「閉店」などの言葉が無いか、まだ予定"], None
        if not near(q, text, s, names[i]):
            return [f"{label}: 閉店の一節が、その店のことか分からない"], None
        d = str(c.get("closed") or "")
        if not re.fullmatch(r"20\d\d-(?:0[1-9]|1[0-2])", d) or d > T.today().isoformat()[:7]:
            return [f"{label}: closed（閉まった年月）がちがう"], None
        if i in quiz:
            return [f"{label}: クイズに出てくる店なので、自動では消さない（人に知らせる）"], {"note": f"{names[i]}（{i}）が閉まったようです。クイズの問いを直してから一覧を直してください：{url}"}
        return [], {"op": op, "id": i, "closed": d, "src": basis, "url": url}
    # 足す・直す
    name, kind, addr, tel, web = c.get("name") or {}, c.get("kind"), str(c.get("addr") or ""), str(c.get("tel") or ""), str(c.get("web") or "")
    bad, new = [], {}
    if op == "add" or name:
        ja, en = str(name.get("ja") or ""), str(name.get("en") or "")
        if op == "edit" and not s.get("name"):
            return [f"{label}: クイズの事実から名前を取る店なので、自動では名前を直さない"], {"note": f"{names[i]}（{i}）の名前が「{ja}」に変わったようです。クイズの事実（data/quiz_facts.json）から直してください：{url}"}
        if not 2 <= len(ja) <= 34 or not 2 <= len(en) <= 60 or re.search(r"[ぁ-んァ-ヶ一-龠]", en) or NG_NAME.search(ja + en):
            bad.append(f"{label}: 名前の形がちがう（{ja}／{en}）")
        elif core(ja) not in flat(text):
            bad.append(f"{label}: 名前が出典に無い（{ja}）")
        new["name"] = {"ja": ja, "en": en}
    if op == "add" or addr:
        probe = {"addr": addr}
        t = town_of(addr, TOWNS)
        if not t or not re.search(r"\d", addr) or len(addr) > 40:
            return bad + [f"{label}: 所在地が東部の町でないか、番地が無い（{addr}）"], None
        if "addr" not in seen_in(probe, "", text):
            bad.append(f"{label}: 所在地が出典に無い（{addr}）")
        p = next((k for k, v in book["places"].items() if v["ja"] in addr), "")
        twin = next((x for x in book["shops"] if p and x.get("place") == p and x["pos"]), None)
        try:
            pos = twin["pos"] if twin else locate(addr)
        except (RuntimeError, ValueError) as e:
            return bad + [f"{label}: 住所検索ができない（{e}）"], None
        if not pos:
            return bad + [f"{label}: 番地の位置が分からない"], {"note": f"{names.get(i) or name.get('ja')}（{addr}）は、番地の位置が機械では分かりませんでした。載せるなら位置を手で確かめてください：{url}"}
        if not any(inside(pos, r) for r in rings()):
            return bad + [f"{label}: 新しい通学区域の外"], ({"note": f"{names[i]}（{i}）が通学区域の外（{addr}）へ移ったようです。一覧から外すか確かめてください：{url}"} if op == "edit" else None)
        new.update(addr=re.sub(r"\s+", " ", addr).strip(), town=t, pos=pos, pos_src=twin["pos_src"] if twin else "gsi")
        new["place"] = p or None
    if tel:
        tel = unicodedata.normalize("NFKC", tel)
        if not LANDLINE.fullmatch(tel) or tel_key(tel) not in re.sub(r"(?<=\d)-(?=\d)", "", flat(text)):
            bad.append(f"{label}: 電話の形がちがうか、携帯の番号か、出典に無い（{tel}）")
        new["tel"] = tel
    if web:
        try:
            h, title, body = T.page(web)
            if NG_WEB.search(web) or len(web) > 160 or not seen_in({"addr": new.get("addr") or s["addr"], "tel": new.get("tel") or (s or {}).get("tel")}, name.get("ja") or names.get(i, ""), title + "\n" + plain(h)):
                bad.append(f"{label}: 公式サイトと確かめられない（{web}）")
        except RuntimeError as e:
            bad.append(f"{label}: 公式サイトを読めない（{e}）")
        new["web"] = web
    if op == "add":
        if kind not in KINDS:
            bad.append(f"{label}: 種類がちがう（{kind}）")
        if re.search(r"予定|準備中|近日", q) or CLOSE_RE.search(q):
            bad.append(f"{label}: まだ開いていないか、閉まったと読める一節")
        if "name" not in seen_in({"addr": addr, "tel": tel}, name.get("ja", ""), text):
            bad.append(f"{label}: 名前が出典に無い")
        row = {"name": name.get("ja", ""), "addr": addr, "tel": tel}
        twin = match(row, book["shops"], names)
        if twin:
            bad.append(f"{label}: もう載っている（{twin['id']}）")
        new["kind"] = kind
    else:
        new = {k: v for k, v in new.items() if s.get(k) != v}
        if not new:
            bad.append(f"{label}: 変わる所が無い")
        elif not sure(s, names[i], text):
            bad.append(f"{label}: 出典が、その店のものと分からない")
    return bad, None if bad else {"op": op, "id": i, "set": new, "src": basis}


def new_id(en, ids):
    a = re.sub(r"[^a-z0-9]", "", unicodedata.normalize("NFKD", en.lower()))[:12] or "shop"
    a = a if re.match(r"[a-z]", a) else "s" + a
    return next(x for x in [a] + [f"{a}{n}" for n in range(2, 99)] if x not in ids)


def take():
    book, names, quiz = setup()
    mech, out = load(f"{DIR}/mech.json"), load(f"{DIR}/out.json", {"changes": []})
    skip = next((set(a[7:].split(",")) for a in sys.argv if a.startswith("--skip=")), set())
    day, log, notes, taken, texts = T.today().isoformat(), [], [], [], {}
    left = dict(LIMIT)
    by = {s["id"]: s for s in book["shops"]}
    closed = load(CLOSED, {"description": "一覧から外したお店の記録（shop_job.py が書く。画面には出ない）。closed＝閉まった年月、removed＝一覧から外した日", "shops": []})

    def put(s, new, src):
        for k, v in new.items():
            if v in ("", None):
                s.pop(k, None)
            else:
                s[k] = v
        s["checked"] = day
        if src:
            s["src"] = src

    for e in mech["edits"]:
        if e["id"] in by:
            put(by[e["id"]], e["set"], e["src"])
            taken.append({"id": e["id"], "op": "edit", "by": "一覧", "set": e["set"]})
    for i in mech["checked"]:
        if i in by:
            by[i]["checked"] = day
    added = []
    for c in (out.get("changes") or [])[:30]:
        if not isinstance(c, dict):
            log.append("NG: 起案の形がちがう")
            continue
        bad, v = check(c, book, names, quiz, texts)
        if v and v.get("note"):
            notes.append(v["note"])
            v = None
        key = f"{c.get('op')}:{c.get('id') or (c.get('name') or {}).get('ja', '')}"
        if not bad and key in skip:
            bad = [f"{key}: 監査で外した"]
        if not bad and v["op"] in left:
            left[v["op"]] -= 1
            if left[v["op"]] < 0:
                bad = [f"{key}: 1回に変えられる数を超えた"]
        if bad:
            log += ["NG: " + b for b in bad]
            continue
        if v["op"] == "keep":
            put(by[v["id"]], {}, v["src"])
        elif v["op"] == "edit":
            put(by[v["id"]], v["set"], v["src"])
            names[v["id"]] = (by[v["id"]].get("name") or {"ja": names[v["id"]]})["ja"]
        elif v["op"] == "drop":
            s = by.pop(v["id"])
            book["shops"].remove(s)
            closed["shops"].append({"id": s["id"], "name": names[s["id"]], "kind": s["kind"], "addr": s["addr"], "closed": v["closed"], "removed": day, "src": v["src"], "url": v["url"]})
        else:
            n = v["set"]
            i = new_id(n["name"]["en"], set(by) | {x["id"] for x in closed["shops"]} | {"tech"})
            s = {"id": i, "kind": n["kind"], "town": n["town"], "pos": n["pos"], "pos_src": n["pos_src"], "addr": n["addr"], **{k: n[k] for k in ("tel", "web", "place") if n.get(k)}, "src": v["src"], "checked": day, "name": n["name"]}
            at = max([k for k, x in enumerate(book["shops"]) if x["kind"] == s["kind"]] or [len(book["shops"]) - 1]) + 1
            book["shops"].insert(at, s)
            by[i], names[i] = s, n["name"]["ja"]
            added.append(n["name"])
        taken.append({"id": v["id"] or i, "key": key, "op": v["op"], "by": "AI", "set": v.get("set"), "closed": v.get("closed"), "q": c["src"]["q"], "url": c["src"]["url"]})
    for x in (out.get("notes") or [])[:6]:
        t = re.sub(r"[@`<>]", " ", str((x or {}).get("text") if isinstance(x, dict) else x))[:240]
        if t.strip():
            notes.append(t)
    w = mech["watch"]
    w["asked"] = {k: v for k, v in w["asked"].items() if (T.today() - datetime.date.fromisoformat(v)).days < 90}
    w["asked"].update({k: day for k in mech["asked"]})
    save(WATCH, w)
    save(BOOK, book)
    if closed["shops"]:
        save(CLOSED, closed)
    if added:      # 読者が気づく変更（店が増えた）だけ、更新履歴に1行
        u = load(UPDATES)
        one = len(added) == 1 and len(added[0]["ja"]) <= 20
        line = {"date": day, "type": "content", "link": "shops.html#find", "auto_key": "shops:" + day,
                "ja": f"お店マップに「{added[0]['ja']}」を追加" if one else f"お店マップに{len(added)}か所を追加",
                "en": f"Shop map: {added[0]['en']} added" if one else f"Shop map: {len(added)} places added"}
        if not any(x.get("auto_key") == line["auto_key"] for x in u["updates"]):
            u["updates"].insert(0, line)
            save(UPDATES, u, indent=2)
    os.makedirs(f"{DIR}/sources", exist_ok=True)
    for n, (k, t) in enumerate(texts.items()):
        f = f"{DIR}/sources/{n}.txt"
        with open(f, "w", encoding="utf-8") as fh:
            fh.write(t[:60000])
        for x in taken:
            if x.get("key") and k == f"{x['op']} " + x["key"].split(":", 1)[1]:
                x["source"] = f
    save(f"{DIR}/taken.json", taken)
    save(f"{DIR}/notes.json", notes)
    with open(f"{DIR}/check.log", "w", encoding="utf-8") as f:
        f.write("\n".join(log) + "\n")
    print("\n".join(log + [f"人に知らせる: {n}" for n in notes]))
    n = {o: sum(x["op"] == o for x in taken) for o in ("add", "edit", "drop", "keep")}
    print(f"足した {n['add']}・直した {n['edit']}・消した {n['drop']}・確かめた {n['keep'] + len(mech['checked'])}（全 {len(book['shops'])} 店）")
    return 3 if log else 0


if __name__ == "__main__":
    sys.exit({"plan": plan, "take": take}[sys.argv[1]]())
