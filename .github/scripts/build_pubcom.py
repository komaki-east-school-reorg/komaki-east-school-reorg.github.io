#!/usr/bin/env python3
"""
市のパブリックコメント（意見募集）のうち、東部・市全体の計画・教育・子ども・家族と暮らしに関わる案件を
data/pubcom.json に組み立てる。2026-12-02 追加（ユーザー指示）。community.html#pubcom の
「パブリックコメント（意見募集）」と、スケジュール（js/main.js の KomakiTokadaiEvents）の元。

■ 市サーバへは一切アクセスしない
   fetch_news.py が data/official_pages/admin-shisei-shisei-2-*.txt に本文スナップショットを
   保存している（毎日：最上位の索引といちばん新しい年度の記事。過去の年度は日曜）。
   このスクリプトはそれを読むだけなので、fetch_news.py の【あと】に実行すること。

■ 何を拾うか（ピックアップ。ユーザー回答 2026-12-02「東部＋市全体の計画・教育・子ども」）
   ・「意見募集期間」が読める案件のページだけ（索引・「実施予定案件について」などは拾わない）
   ・題名に「東部」、または題名か本文に東部の地名（EAST_PLACE_KEYWORDS）      → reason "east"
   ・題名に市全体のまちづくり・都市計画・公共施設・交通の語                       → reason "city"
   ・題名に教育・学校・子ども・子育ての語                                         → reason "edu"
   ・題名に家族・暮らしの語（男女共同参画・福祉・健康・住まいなど。LIFE_WORDS）    → reason "life"
     （2026-12-06 ユーザー指示「男女共同参画は将来のこどもにもかかわる、東部の支えになる家族と社会に
       関する案件。今後も同様の案件を取り込む」）
   （本文の語では拾わない。本文には「子ども」などがどの計画にも出てくるため。）
   状態（募集中・終了）は画面側が期間と今日の日付から決める。結果の公示があるかは "result"。

■ スケジュールへ
   ピックアップした案件の募集期間を events に入れる（SCHEDULE_SINCE より前に終わったものは入れない）。
   手書きの data/events.json に同じ案件（"pubcom": "<ページID>"）があれば、画面側が自動の分を描かない。
   新しくピックアップした案件は更新履歴（data/site-updates.json）に1行足す（auto_key「pubcom:<ページID>」。
   消さないこと＝同じ案件を二度足さない目印。生成モードのときだけ書き、--check では書かない）。

■ 出力は入力だけで決まる（実行時刻を入れない）。生成物なので手で編集しないこと。

使い方:
  python3 .github/scripts/build_pubcom.py           # 生成
  python3 .github/scripts/build_pubcom.py --check   # 古ければ exit 1
"""
import datetime
import glob
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_community_events import EAST_PLACE_KEYWORDS, SITE_UPDATES, UPDATE_MAX_CHARS  # noqa: E402
from official_links import article_url  # noqa: E402

SNAPSHOT_DIR = "data/official_pages"
PREFIX = "admin-shisei-shisei-2-"
OUTPUT = "data/pubcom.json"
MAX_ITEMS = 10
SCHEDULE_SINCE = "2026-12-02"   # このコーナーを置いた日。これより前に終わった募集はスケジュールに足さない

CITY_WORDS = ("まちづくり", "都市計画", "立地適正化", "公共施設", "総合計画", "交通", "道路", "駅", "公園")
EDU_WORDS = ("教育", "学校", "こども", "子ども", "子育て")
# 家族・暮らし（2026-12-06 ユーザー指示）。将来の子どもと、東部の支えになる家族・地域社会に関わる計画
LIFE_WORDS = ("男女共同参画", "家族", "家庭", "結婚", "女性", "若者", "福祉", "高齢", "介護", "障がい", "障害",
              "健康", "医療", "多文化", "共生", "人権", "住宅", "住まい", "定住", "防災")

UPDATED_RE = re.compile(r"^更新日：\s*(\d{4})年(\d{1,2})月(\d{1,2})日")
DATE_RE = re.compile(r"(\d{4})年(\d{1,2})月(\d{1,2})日")
MD_RE = re.compile(r"(\d{1,2})月(\d{1,2})日")


def read_snapshot(path):
    with open(path, encoding="utf-8") as f:
        raw = f.read()
    head, _, body = raw.partition("\n---\n")
    return head.strip(), [l.strip() for l in body.split("\n") if l.strip()]


def _iso(y, mo, d):
    return f"{int(y):04d}-{int(mo):02d}-{int(d):02d}"


def period_of(lines):
    """「意見募集期間」の次の行から (始まり, 終わり)。読めなければ None。"""
    for i, l in enumerate(lines[:-1]):
        if l.strip("【】 ") != "意見募集期間":
            continue
        nxt = lines[i + 1]
        m = DATE_RE.search(nxt)
        if not m:
            return None
        start = _iso(m.group(1), m.group(2), m.group(3))
        m2 = DATE_RE.search(nxt, m.end())
        if m2:
            end = _iso(m2.group(1), m2.group(2), m2.group(3))
        else:
            md = MD_RE.search(nxt, m.end())
            if not md:
                return None
            end = _iso(m.group(1), md.group(1), md.group(2))
            if end < start:
                end = _iso(int(m.group(1)) + 1, md.group(1), md.group(2))
        return (start, end) if end >= start else None
    return None


def value_after(lines, label):
    for i, l in enumerate(lines[:-1]):
        if l == label:
            return lines[i + 1]
    return ""


def submit_of(lines):
    """「意見の提出方法」の最初の行（例「秘書政策課へメール、郵送または持参」）＝宛先と手段の事実。
    pubcom.html（パブコメジェネレータ）が、できあがった文の下に日本語のまま出す。
    「※」の注意書きは市の文面なので取り込まない（市の資料の文面をそのまま載せない決まり。
    用紙やフォームの使い分けは、画面から案件のページへ案内する）。宛先のアドレス・番号も出さない。"""
    for i, l in enumerate(lines[:-1]):
        if l != "意見の提出方法":
            continue
        how = lines[i + 1]
        if how == "持参" or how.startswith("※"):
            return None
        return {"how": how}
    return None


def clean_title(t):
    return re.sub(r"^【[^】]*】\s*", "", t).strip()


def short_title(t):
    """更新履歴の1行用に「〜に係る意見募集について」「〜に関するパブリックコメント」を外す。"""
    return re.sub(r"\s*(に係る意見募集について|に関するパブリックコメント|に係るパブリックコメント|に対する意見募集)$", "", t)


def build():
    allc = []
    for path in sorted(glob.glob(os.path.join(SNAPSHOT_DIR, PREFIX + "*.txt"))):
        name = os.path.basename(path)
        if name.endswith("-index.txt"):
            continue
        url, lines = read_snapshot(path)
        if not lines:
            continue
        period = period_of(lines)
        if not period:
            continue
        title = clean_title(lines[0])
        updated = None
        for l in lines[:6]:
            m = UPDATED_RE.match(l)
            if m:
                updated = _iso(m.group(1), m.group(2), m.group(3))
                break
        text = "\n".join(lines)
        reasons = []
        # 「東部」は題名だけで見る（本文の「東部市民センター」は資料の閲覧場所として、どの案件にも出るため）
        if "東部" in title or any(k in text for k in EAST_PLACE_KEYWORDS):
            reasons.append("east")
        if any(k in title for k in CITY_WORDS):
            reasons.append("city")
        if any(k in title for k in EDU_WORDS):
            reasons.append("edu")
        if any(k in title for k in LIFE_WORDS):
            reasons.append("life")
        pid = name[:-4].rsplit("-", 1)[-1]
        it = {
            "id": pid,
            "title": title,
            "start": period[0],
            "end": period[1],
            "dept": value_after(lines, "担当課"),
            "updated_at": updated,
            "result": "結果公示" in lines[:12],
            "reasons": reasons,
            "slug": name[:-4],
        }
        sub = submit_of(lines)
        if sub:
            it["submit"] = sub
        link = article_url(url, OUTPUT)
        if link:
            it["url"] = link
        allc.append(it)
    # 募集の終わりが遅い順（＝新しい案件が上）。同じなら始まり・ID の順で安定させる
    allc.sort(key=lambda i: (i["end"], i["start"], i["id"]), reverse=True)
    # gen＝パブコメジェネレータ（pubcom.html）が選べる案件。ピックアップの絞り込みをしない「すべての案件」
    # （2026-12-06 ユーザー指示「募集中の案件はすべてジェネレータの対象に」）。reasons は付けない
    gen = [{k: v for k, v in i.items() if k != "reasons"} for i in allc]
    # items＝community.html#pubcom の一覧とスケジュール。東部・市全体・教育/子ども・家族/暮らしに絞る
    # （2026-12-02 の決定、2026-12-06 に家族・暮らしを追加）
    items = [i for i in allc if i["reasons"]]
    total = len(items)
    items = items[:MAX_ITEMS]
    events = [{"id": i["id"], "title": i["title"], "start": i["start"], "date": i["end"],
               **({"url": i["url"]} if i.get("url") else {})}
              for i in items if i["end"] >= SCHEDULE_SINCE]
    events.sort(key=lambda e: (e["start"], e["date"], e["id"]))
    data = {
        "description": ("市のパブリックコメント（意見募集）のうち、東部・市全体の計画・教育・子ども・家族と暮らしに関わるもの"
                        "（自動生成・手編集不可）。.github/scripts/build_pubcom.py が data/official_pages/"
                        + PREFIX + "*.txt から組み立てる。募集の終わりが遅い順に" + str(MAX_ITEMS) + "件。"
                        "reasons は east（東部の地名）/ city（まちづくり・都市計画など）/ edu（教育・子ども）/ life（家族・暮らし）。"
                        "submit は案件のページの「意見の提出方法」（pubcom.html のパブコメジェネレータが日本語のまま出す）。"
                        "gen はパブコメジェネレータ（pubcom.html）が選べる案件で、絞り込みをしないすべての案件（2026-12-06）。"
                        "events はスケジュールに自動で載る募集期間（events.json に同じ \"pubcom\" の予定があれば描かない）。"),
        "source_label": "小牧市 パブリックコメント",
        "matched": total,
        "items": items,
        "events": events,
        "gen": gen,
    }
    return json.dumps(data, ensure_ascii=False, indent=2) + "\n", total


def add_site_updates(items):
    """新しくピックアップした案件（まだ募集が終わっていないもの）を更新履歴の先頭に1件ずつ足す。"""
    if not os.path.exists(SITE_UPDATES):
        return 0
    with open(SITE_UPDATES, encoding="utf-8") as f:
        data = json.load(f)
    ups = data.get("updates", [])
    seen = {u.get("auto_key") for u in ups if u.get("auto_key")}
    today = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=9))).date().isoformat()
    added = []
    for it in items:
        key = "pubcom:" + it["id"]
        if key in seen or it["end"] < today:
            continue
        head, tail = "「", "」の意見募集を掲載"
        title = short_title(it["title"])
        room = UPDATE_MAX_CHARS - len(head) - len(tail)
        if len(title) > room:
            title = title[:room - 1] + "…"
        added.append({
            "date": today,
            "type": "content",
            "ja": head + title + tail,
            "en": "Public comment period listed on the council page and schedule",
            "link": "community.html#pubcom",
            "auto_key": key,
        })
        seen.add(key)
    if not added:
        return 0
    data["updates"] = added + ups
    with open(SITE_UPDATES, "w", encoding="utf-8") as f:
        f.write(json.dumps(data, ensure_ascii=False, indent=2) + "\n")
    return len(added)


def main():
    if not os.path.isdir(SNAPSHOT_DIR):
        print(f"ERROR: {SNAPSHOT_DIR} がない", file=sys.stderr)
        return 1
    text, total = build()
    old = open(OUTPUT, encoding="utf-8").read() if os.path.exists(OUTPUT) else None
    if "--check" in sys.argv:
        if old != text:
            print(f"NG: {OUTPUT} が古い。python3 .github/scripts/build_pubcom.py を実行すること", file=sys.stderr)
            return 1
        print(f"OK: {OUTPUT} は最新")
        return 0
    if old != text:
        with open(OUTPUT, "w", encoding="utf-8") as f:
            f.write(text)
        print(f"更新: {OUTPUT}（ピックアップ {total}件）")
    else:
        print(f"変化なし: {OUTPUT}")
    n = add_site_updates(json.loads(text)["items"])
    if n:
        print(f"更新履歴に {n}件 追加: {SITE_UPDATES}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
