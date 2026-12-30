#!/usr/bin/env python3
"""小中一貫・中高一貫の学校数を、国の学校基本調査（e-Stat）から取り直して data/ikkan.json に入れる。2026-12-30 ユーザー指示。

「最新の情報を集めそれをもとに更新できるように」。AI は使わない。live-update.yml が毎日呼ぶが、実際に読みに行くのは28日に1回だけ。
  1. 学校基本調査の一覧ページを開き、いちばん新しい年度の「学校調査票」5つ（小・中・義務教育・高校・中等教育）の表の一覧を開く
  2. 表の題名で6つの表を探して Excel を読む（表の番号や ID は年ごとに変わるので使わない）
  3. 内訳の合計・愛知県の行・前の年からの変わり方を確かめ、1つでもおかしければ何も変えない（理由を --notes のファイルに書く）
画面に書くのは build_ikkan.py。

使い方: python3 .github/scripts/fetch_ikkan.py [--force] [--notes=ファイル]    終了コード 0=よい / 1=取れない・おかしい
"""
import datetime
import html
import io
import json
import re
import subprocess
import sys
import time
import xml.etree.ElementTree as ET
import zipfile

BOOK = "data/ikkan.json"
BASE = "https://www.e-stat.go.jp"
TOP = BASE + "/stat-search/files?toukei=00400001&tstat=000001011528"
UA = "Mozilla/5.0 (compatible; community-info-check/1.0)"
EVERY = 28
LISTS = {"sho": "学校調査票（小学校）", "chu": "学校調査票（中学校）", "gimu": "学校調査票（義務教育学校）",
         "kou": "学校調査票（高等学校 全日制・定時制）", "chuto": "学校調査票（中等教育学校）"}
# 使う数 → (どの一覧の, 題名, 表の中の区切り, 種類)
TABLES = {"gimu": ("gimu", "義務教育学校の施設形態（再掲）", None, "form"), "sho": ("sho", "小中一貫教育を行う学校の施設形態（再掲）", None, "form"),
          "chu": ("chu", "小中一貫教育を行う学校の施設形態（再掲）", None, "form"), "chuto": ("chuto", "都道府県別学校数", None, "chuto"),
          "heisetsu": ("kou", "中高一貫教育を行う学校数（再掲）", "併設型", "kou"), "renkei": ("kou", "中高一貫教育を行う学校数（再掲）", "連携型", "kou")}
# 通っている子どもの数（義務教育学校・中等教育学校）
PUPILS = {"gimu": [("gimu", "学年別児童生徒数")], "chuto": [("chuto", "前期課程の学年別生徒数"), ("chuto", "後期課程の学年別生徒数")]}
NS = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"


def get(url):
    time.sleep(1.5)
    r = subprocess.run(["curl", "-sSL", "--compressed", "--proto", "=https", "--proto-redir", "=https", "--max-time", "60", "--max-filesize", "20000000", "-A", UA, "-w", "\n%{http_code}", url], capture_output=True)
    body, _, code = r.stdout.rpartition(b"\n")
    if r.returncode or code != b"200":
        raise RuntimeError(f"読めない（{code.decode() or r.returncode}）{url[:90]}")
    return body


def plain(s):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", s))).strip()


def rows(data):
    """xlsx の全シートを、行ごとの文字の並びにする（標準ライブラリだけ。ふりがなは外す）"""
    z = zipfile.ZipFile(io.BytesIO(data))
    ss, out = [], []
    if "xl/sharedStrings.xml" in z.namelist():
        for si in ET.fromstring(z.read("xl/sharedStrings.xml")).iter(NS + "si"):
            for r in si.iter(NS + "rPh"):
                for t in r.iter(NS + "t"):
                    t.text = ""
            ss.append("".join(t.text or "" for t in si.iter(NS + "t")))
    for n in sorted(n for n in z.namelist() if re.match(r"xl/worksheets/sheet\d+\.xml", n)):
        for r in ET.fromstring(z.read(n)).iter(NS + "row"):
            o = []
            for c in r.iter(NS + "c"):
                v = c.find(NS + "v")
                if v is not None and v.text is not None:
                    o.append(re.sub(r"\s+", "", ss[int(v.text)] if c.get("t") == "s" else v.text))
            if o:
                out.append(o)
    return out


def num(x):
    if x in ("-", "－", "…", ""):
        return 0
    return int(float(x))


def read_table(data, year, part, form):
    """{"total", "by": [国立, 公立, 私立], "aichi", "form": [一体・隣接・分離・その他]}"""
    want, now, got = f"令和{year - 2018}年度", None, {}
    for r in rows(data):
        head = "".join(r)
        for p in ("併設型", "連携型"):
            if re.fullmatch(r"[0-9０-９]*[．.]?" + p, head):
                now = p
        if part and now != part or len(r) < 8 or r[0] != want or r[1] not in ("計", "愛知県"):
            continue
        v = [num(x) for x in r[2:]]
        if form == "form":            # 計・国立・公立・私立 の順に、それぞれ 計・一体・隣接・分離・その他
            x = {"total": v[0], "by": [v[5], v[10], v[15]], "form": v[1:5]}
        elif form == "kou":           # 計（計・本校・分校）・国立・公立（計…）・… ・私立（最後）
            x = {"total": v[0], "by": [v[3], v[4], v[-1]]}
        else:                         # 中等教育学校：計（計・全日・定時・併置）・国立・公立（計…）・…・私立（計・全日・定時・併置）
            x = {"total": v[0], "by": [v[4], v[5], v[-4]]}
        got.setdefault(r[1], x)
    if set(got) != {"計", "愛知県"}:
        raise RuntimeError(f"{want}の計か愛知県の行が無い")
    for k, x in got.items():
        if sum(x["by"]) != x["total"] or ("form" in x and sum(x["form"]) != x["total"]):
            raise RuntimeError(f"{k}の内訳を足しても合計にならない {x}")
    return {**got["計"], "aichi": got["愛知県"]["total"], "aichi_by": got["愛知県"]["by"]}


def latest():
    top = get(TOP).decode("utf-8", "replace")
    years = [(2018 + int(re.sub(r"[０-９]", lambda m: str("０１２３４５６７８９".index(m[0])), m[2])), m[1]) for m in
             re.finditer(r'data-value="(\d+)"[^>]*>\s*<span class="stat-facet-list-item-title">令和([0-9０-９]+)年度', top)]
    if not years:
        raise RuntimeError("年度の一覧を読めない")
    year, cls = max(years)
    links = {}
    for m in re.finditer(r'<a[^>]+href="([^"]*tclass1=' + cls + r'[^"]*)"[^>]*>(.*?)</a>', top, re.S):
        t = plain(m[2])
        for k, n in LISTS.items():
            if t.startswith(n):
                links.setdefault(k, html.unescape(m[1]))
    if set(links) != set(LISTS):
        raise RuntimeError(f"{year}年度の表の一覧がそろっていない（{'・'.join(sorted(set(LISTS) - set(links)))}）")
    return year, links


def fetch():
    year, links = latest()
    ids, day, files, out = {}, "", {}, {}
    for k, u in links.items():
        t = get(BASE + u).decode("utf-8", "replace")
        for a in re.findall(r'<article class="stat-dataset_list-item">.*?</article>', t, re.S):
            n = re.search(r'class="stat-link_text[^"]*"[^>]*>\s*(.*?)\s*</a>', a, re.S)
            f = re.search(r"file-download\?statInfId=(\d+)&(?:amp;)?fileKind=0", a)
            d = re.search(r"公開（更新）日(?:&nbsp;|\s)*</span>\s*(\d{4}-\d\d-\d\d)", a)
            if n and f:
                ids.setdefault((k, plain(n[1])), f[1])
                day = max(day, d[1]) if d and (k, plain(n[1])) in {(x[0], x[1]) for x in TABLES.values()} else day
    for name, (k, title, part, form) in TABLES.items():
        i = ids.get((k, title))
        if not i:
            raise RuntimeError(f"表「{title}」が見つからない")
        files[i] = files.get(i) or get(f"{BASE}/stat-search/file-download?statInfId={i}&fileKind=0")
        out[name] = read_table(files[i], year, part, form)
    for name, ts in PUPILS.items():
        n = 0
        for x in ts:
            if x not in ids:
                raise RuntimeError(f"表「{x[1]}」が見つからない")
            r = next((r for r in rows(get(f"{BASE}/stat-search/file-download?statInfId={ids[x]}&fileKind=0")) if r[:2] == [f"令和{year - 2018}年度", "計"]), None)
            if not r or num(r[2]) != num(r[3]) + num(r[4]):
                raise RuntimeError(f"表「{x[1]}」の計を読めない")
            n += num(r[2])
        out[name]["pupils"] = n
    return year, day, out


def main():
    book = json.load(open(BOOK, encoding="utf-8"))
    today = (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=9)).date()
    if "--force" not in sys.argv and (today - datetime.date.fromisoformat(book["checked"])).days < EVERY:
        print(f"学校数：次は {book['checked']} の {EVERY} 日後に確かめる")
        return 0
    try:
        year, day, new = fetch()
        old = book["now"]
        if year < book["year"]:
            raise RuntimeError(f"年度が戻っている（{year}）")
        for k, x in new.items():
            if not old[k]["total"] * .7 <= x["total"] <= old[k]["total"] * 1.4:
                raise RuntimeError(f"{k} の変わり方が大きい（{old[k]['total']} → {x['total']}）")
            if "pupils" in x and "pupils" in old[k] and not old[k]["pupils"] * .7 <= x["pupils"] <= old[k]["pupils"] * 1.4:
                raise RuntimeError(f"{k} の人数の変わり方が大きい（{old[k]['pupils']} → {x['pupils']}）")
    except Exception as e:
        print(f"学校数を取り直せなかった：{e}")
        note = next((a[8:] for a in sys.argv if a.startswith("--notes=")), None)
        if note:
            with open(note, "a", encoding="utf-8") as f:
                f.write(f"- 小中一貫・中高一貫の学校数（e-Stat の学校基本調査）を取り直せなかった：{e}。画面は前の数のまま\n")
        return 1
    notes = [f"- 愛知県の数が変わった（{k}：{old[k]['aichi']} → {x['aichi']}）。`nationwide.html` の「愛知県と、近くのまちでは？」の学校名（辞書の `nw_ik_near1`・`nw_ck_near1`・`nw_ck_near2`）を確かめる"
             for k, x in new.items() if x["aichi"] != old[k]["aichi"]]
    note = next((a[8:] for a in sys.argv if a.startswith("--notes=")), None)
    if notes and note:
        with open(note, "a", encoding="utf-8") as f:
            f.write("\n".join(notes) + "\n")
    book.update({"checked": today.isoformat(), "year": year, "published": day or book["published"], "now": new})
    book["years"]["gimu"][str(year)] = new["gimu"]["total"]
    book["years"]["chuko"][str(year)] = sum(new[k]["total"] for k in ("chuto", "heisetsu", "renkei"))
    with open(BOOK, "w", encoding="utf-8") as f:
        json.dump(book, f, ensure_ascii=False, indent=1)
        f.write("\n")
    print(f"学校数：{year}年度（{day} 公表）" + "・".join(f"{k} {x['total']}" for k, x in new.items()))
    return 0


if __name__ == "__main__":
    sys.exit(main())
