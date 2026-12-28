#!/usr/bin/env python3
"""
都市計画課の掲載のうち、東部地域に関係するものを data/toshikeikaku_east.json に組み立てる。
2026-10-17 追加（ユーザー指示）。community.html#toshikeikaku の「都市計画の動き（東部地域）」の元（2026-10-31 に review.html から analysis.html へ、2026-11-07 に community.html へ移した）。

■ 市サーバへは一切アクセスしない
   fetch_news.py が監視対象として data/official_pages/toshikeikaku-1-*.txt に
   本文スナップショットをすでに保存している。このスクリプトはそれを読むだけ。
   （このため、fetch_news.py の【あと】に実行すること。）

■ 何を拾うか
   題名または本文に東部の地名（build_community_events.py の EAST_PLACE_KEYWORDS ＝
   当サイトが東部の地名として使っているもの）があるページ。索引ページと、申請書の
   様式集（同じ様式が別の索引にも載っている）は拾わない。
   図やPDFの中は読めないので、**載っていない＝存在しない ではない**。

■ 新しい順に MAX_ITEMS（5件。ユーザー指示）
   日付はページの「更新日」。昔からあるページ（桃花台地区計画など）も、更新日が
   新しければ上に来る。「新着」の札は画面側（js/main.js）が日付から付ける。

■ リンク
   市サイトへのリンクは許可された索引ページのみ（CLAUDE.md／auto_gates.py check 6）。
   2026-10-17 に都市計画課の索引が許可に加わったので、コーナーの「出典」だけ
   そこへリンクする（URL は js/main.js が持つ＝機械検査の対象になる）。
   2026-11-27 から、各項目と日程は元の公式ページの url を持ち、見出しからそこへ直リンクする
   （official_links.py の範囲の HTML だけ。PDF へは張らない）。

■ 決まった日程はスケジュールへ（2026-10-18 ユーザー指示。2026-12-28 に読み取りを広げた）
   東部に関係するページ（上と同じ判定。表示の5件に限らない）から日付を読んで events に入れる。
   js/main.js の KomakiTokadaiEvents() と build_calendar.py がこれを予定の形に直し、カレンダー・
   schedule.html の一覧・トップの帯・購読カレンダーへ足す。
   role は4つ：day＝開催日、viewing＝案の閲覧・縦覧期間、pubcom＝意見募集期間、opinion＝意見書の締切（1日）。
   ・見出しと日付は、次の行（「【閲覧期間】」の次）でも同じ行（「【期間】 令和9年1月8日～」）でも読む。
     見出しのすぐあとが日付のときだけで、「閲覧期間内に…」のような文は拾わない。
   ・「期間」「日時」だけの見出しは、直前の短い見出し（無ければ題名）の語で種類を決める。決まらなければ載せない。
   ・意見書の締切は文の中（「意見書に…を記入し、令和9年1月29日（必着）までに…提出」）からも読む。
     「必着」と「出せるのは利害関係のある人だけ」は notes（arrive / limited）に入れ、画面が添え書きを出す。
   ・SCHEDULE_SINCE より前に終わった日程は入れない（過去の会議録までさかのぼって足さない）。
   ・題名に「中止」「延期」があるページは日程を入れない。「は開催しません」とあるページは
     開催日（1日の予定）を入れない（閲覧期間は実際に行われたので残す）。
   ・終わった日程は、ページが書き換わっても前回の分を残す（公聴会のページは同じ URL を使い回すため）。
     これからの日程は市のページが正なので、ページから消えたら外す。
   ・日付が読めない書き方・図やPDFの中の日程は拾えない。推測で補わない。東部のページに、載せていない
     これからの日付が残っていれば unread_dates() が返し、site_lint.py が週1回知らせる。
   ・新しい日程が載ったら、更新履歴（data/site-updates.json）に1行足す（2026-10-18 ユーザー指示）。
     カットインは都市計画関連の行を出さないが、この行（auto_key が toshikeikaku: 始まり）だけは出す。
     auto_key は同じ日程を二度足さないための目印なので消さないこと。終わった日程はさかのぼって足さない。
     更新履歴を書くのは生成モードだけ（--check では書かない）。

■ 出力は入力（スナップショットと、終わった日程を引き継ぐための前回の出力）で決まる。生成物なので手で編集しないこと。

使い方:
  python3 .github/scripts/build_toshikeikaku.py           # 生成
  python3 .github/scripts/build_toshikeikaku.py --check   # 古ければ exit 1

終了コード: 0 = 生成した／最新, 1 = 致命的エラー・古い（--check）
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
PREFIX = "toshikeikaku-1-"
OUTPUT = "data/toshikeikaku_east.json"
MAX_ITEMS = 5
MAX_HITS = 3
SCHEDULE_SINCE = "2026-10-17"   # このコーナーを置いた日。これより前に終わった日程は足さない

# 見出し → 日程の種類。day = 1日の予定、viewing / pubcom = 期間、opinion = 意見書の締切（1日）
DATE_LABELS = {"開催日時": "day", "開催期日": "day", "開催日程": "day", "開催日": "day",
               "閲覧期間": "viewing", "縦覧期間": "viewing", "閲覧の期間": "viewing", "縦覧の期間": "viewing",
               "意見募集期間": "pubcom", "意見の募集期間": "pubcom",
               "意見書の提出期限": "opinion", "意見書の提出期間": "opinion",
               "意見書提出期限": "opinion", "意見書提出期間": "opinion"}
# それだけでは種類の分からない見出し。直前の見出しか題名の語（CONTEXT の上から順）で決める
PLAIN_LABELS = ("期間", "日時", "期日", "日程", "とき", "提出期限", "提出期間")
CONTEXT = [("意見書", "opinion"), ("縦覧", "viewing"), ("閲覧", "viewing"),
           ("意見募集", "pubcom"), ("パブリックコメント", "pubcom"),
           ("公聴会", "day"), ("説明会", "day"), ("審議会", "day"), ("開催", "day")]
LABEL_RE = re.compile(r"^[【●・■◆○◎〇\s]*("
                      + "|".join(sorted([*DATE_LABELS, *PLAIN_LABELS], key=len, reverse=True))
                      + r")\s*】?\s*[:：]?\s*(.*)$")
DATE_RE = re.compile(r"(?:(\d{4})|(令和|平成)(元|\d{1,2}))年(\d{1,2})月(\d{1,2})日")
# 期間の終わり（年・月は省かれることがある）
END_RE = re.compile(r"(?:から|[～〜~－―\-])\s*(?:(?:(\d{4})|(令和|平成)(元|\d{1,2}))年)?(?:(\d{1,2})月)?(\d{1,2})日")
OPINION_RE = re.compile(DATE_RE.pattern + r"[^。、]{0,20}?まで")
OPINION_SKIP = re.compile("公述|代理人|傍聴")   # 公聴会で話すための申立書などは、意見書の締切ではない
ERA = {"令和": 2018, "平成": 1988}
DIGITS = str.maketrans("０１２３４５６７８９", "0123456789")

UPDATED_RE = re.compile(r"^更新日：\s*(\d{4})年(\d{1,2})月(\d{1,2})日")
# 様式集（申請書ダウンロード）は同じ様式が各分野の索引にも載っているので拾わない
SKIP_PREFIXES = (PREFIX + "1-1-",)

# スラッグの一部 → 種類（js/main.js が表示言語に訳す）。上から順に当てる。
KINDS = [
    (PREFIX + "denshikokuji-", "notice"),       # 電子告示
    (PREFIX + "kouchoukai-", "hearing"),        # 公聴会
    (PREFIX + "3-", "pubcom"),                  # パブリックコメント
    (PREFIX + "4-", "meeting"),                 # 審議会・会議録・開催案内
    (PREFIX + "2_1-tochiriyou-", "landuse"),    # 土地利用・地区計画
    (PREFIX + "2_1-toshikeikaku-", "plan"),     # マスタープラン・立地適正化計画
    (PREFIX + "1_1-", "landscape"),             # 都市景観・屋外広告物
]


def read_snapshot(path):
    with open(path, encoding="utf-8") as f:
        raw = f.read()
    _, _, body = raw.partition("\n---\n")
    return [l.strip() for l in body.split("\n") if l.strip()]


def url_of(path):
    """スナップショットの1行目（元のページの URL）。許可範囲の HTML でなければ None。"""
    with open(path, encoding="utf-8") as f:
        first = f.readline()
    return article_url(first, OUTPUT)


def kind_of(name):
    for key, kind in KINDS:
        if name.startswith(key):
            return kind
    return "other"


def _year(m):
    if m.group(1):
        return int(m.group(1))
    n = 1 if m.group(3) == "元" else int(m.group(3))
    return ERA[m.group(2)] + n


def _iso(y, mo, d):
    """実在する日付だけを YYYY-MM-DD で返す（読み違いの「13月」などは None）。"""
    try:
        return datetime.date(int(y), int(mo), int(d)).isoformat()
    except ValueError:
        return None


def _period(text):
    """「令和9年1月8日（金）～令和9年1月22日」を (始まり, 終わり) に。終わりが無ければ (始まり, None)。"""
    m = DATE_RE.search(text)
    if not m:
        return None, None
    first = _iso(_year(m), m.group(4), m.group(5))
    e = END_RE.search(text, m.end())
    if not first or not e:
        return first, None
    has_year = bool(e.group(1) or e.group(2))
    y, mo = (_year(e) if has_year else int(first[:4])), int(e.group(4) or first[5:7])
    end = _iso(y, mo, e.group(5))
    if end and end < first and not has_year and e.group(4):   # 12月〜1月で年が省かれている
        end = _iso(y + 1, mo, e.group(5))
    return first, end if end and end >= first else None


def _role_from_context(lines, i, title):
    """「期間」のような見出しの種類を、直前の短い見出し（近い順）と題名から決める。分からなければ None。"""
    heads = [l for l in reversed(lines[max(0, i - 4):i]) if len(l) <= 25 and not re.search(r"\d日", l)]
    for h in heads + [title]:
        for word, role in CONTEXT:
            if word in h:
                return role
    return None


def dates_of(title, lines):
    """ページから決まった日程を拾う。[{role, date, start?, date_note?, notes?, cancelled?}]
    cancelled は「は開催しません」とある日。予定には載せず、前回の分を引き継がないためだけに返す。"""
    if "中止" in title or "延期" in title:
        return []
    lines = [l.translate(DIGITS) for l in lines]
    not_held = any("は開催しません" in l for l in lines)
    notes = []
    if any("意見" in l and "必着" in l and not OPINION_SKIP.search(l) for l in lines):
        notes.append("arrive")
    if any("意見" in l and re.search("利害関係[^。]*限", l) for l in lines):
        notes.append("limited")
    out = []

    def opinion(d):
        if d:
            out.append(dict({"role": "opinion", "date": d}, **({"notes": notes} if notes else {})))

    for i, l in enumerate(lines):
        m = LABEL_RE.match(l)
        if not m:
            if "意見書" in l and "提出" in l and not OPINION_SKIP.search(l):
                o = OPINION_RE.search(l)
                if o:
                    opinion(_iso(_year(o), o.group(4), o.group(5)))
            continue
        label, rest = m.groups()
        # 見出しだけの行なら次の行、見出しのすぐあとが日付ならその行。どちらでもなければ文の途中
        value = rest if DATE_RE.match(rest) else lines[i + 1] if not rest and i + 1 < len(lines) else ""
        first, end = _period(value)
        role = first and (DATE_LABELS.get(label) or _role_from_context(lines, i, title))
        if not role:
            continue
        if role == "day":
            out.append(dict({"role": role, "date": first, "date_note": value}, **({"cancelled": True} if not_held else {})))
        elif role == "opinion":
            opinion(end or first)
        elif end:
            out.append({"role": role, "date": end, "start": first})
    return out


def east_hits(text):
    """本文にある東部の地名。「光ケ丘」と「光ヶ丘」のような表記ゆれは先に当たったほうだけ残す。"""
    hits = []
    for k in EAST_PLACE_KEYWORDS:
        if k in text and k.replace("ヶ", "ケ") not in {h.replace("ヶ", "ケ") for h in hits}:
            hits.append(k)
    return hits


def pages():
    """拾う対象のページ（索引と様式集を除く）を (名前, パス, 行) で返す。"""
    for path in sorted(glob.glob(os.path.join(SNAPSHOT_DIR, PREFIX + "*.txt"))):
        name = os.path.basename(path)
        if name.endswith("-index.txt") or name.startswith(SKIP_PREFIXES):
            continue
        lines = read_snapshot(path)
        if lines:
            yield name, path, lines


def today_jst():
    return datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=9))).date().isoformat()   # ランナーは UTC


def unread_dates():
    """東部に関係するページにある、これからの日付のうち、予定に載せていないもの（site_lint.py が知らせる）。
    市の書き方が変わって読み落としたときに、だまって抜けないようにするため。"""
    today, out = today_jst(), []
    for name, _, lines in pages():
        if not east_hits("\n".join(lines)):
            continue
        known = {d for e in dates_of(lines[0], lines) for d in (e["date"], e.get("start"))}
        for l in lines:
            l = l.translate(DIGITS)
            for m in DATE_RE.finditer(l):
                d = _iso(_year(m), m.group(4), m.group(5))
                if d and d >= today and d not in known and not l.startswith("更新日"):
                    out.append((name[:-4], lines[0], d, l[:60]))
    return out


def previous_events():
    try:
        with open(OUTPUT, encoding="utf-8") as f:
            return json.load(f).get("events", [])
    except (OSError, ValueError):
        return []


def build():
    items, events, cancelled = [], [], set()
    for name, path, lines in pages():
        title, slug = lines[0], name[:-4]
        updated = None
        for l in lines[:6]:
            m = UPDATED_RE.match(l)
            if m:
                updated = f"{int(m.group(1)):04d}-{int(m.group(2)):02d}-{int(m.group(3)):02d}"
                break
        if not updated:
            continue
        hits = east_hits("\n".join(lines))
        if not hits:
            continue
        items.append({
            "title": title,
            "updated_at": updated,
            "kind": kind_of(name),
            "in_title": any(k in title for k in EAST_PLACE_KEYWORDS),
            "hits": hits[:MAX_HITS],
            "slug": slug,
        })
        link = url_of(path)
        if link:
            items[-1]["url"] = link
        seen = set()
        for ev in dates_of(title, lines):
            k = (ev["role"], ev["date"], ev.get("start"))
            if ev.pop("cancelled", False):
                cancelled.add((slug,) + k)
                continue
            if ev["date"] < SCHEDULE_SINCE or k in seen:
                continue
            seen.add(k)
            events.append(dict({"title": title}, **ev, slug=slug))
            if link:
                events[-1]["url"] = link
    # 終わった日程は、ページが書き換わっても残す（これからの日程は、市のページが正）
    key = lambda e: (e["slug"], e["role"], e["date"], e.get("start"))
    now, today = {key(e) for e in events}, today_jst()
    events += [e for e in previous_events() if e["date"] < today and key(e) not in now | cancelled]
    # 更新日の新しい順。同じ日なら題名に地名があるものを先に、あとはスラッグ順（出力を安定させる）
    items.sort(key=lambda i: (i["updated_at"], i["in_title"], i["slug"]), reverse=True)
    events.sort(key=lambda e: (e.get("start", e["date"]), e["date"], e["slug"], e["role"]))
    total = len(items)
    data = {
        "description": ("都市計画課の掲載のうち東部地域に関係するもの（自動生成・手編集不可）。"
                        ".github/scripts/build_toshikeikaku.py が "
                        "data/official_pages/" + PREFIX + "*.txt から組み立てる。"
                        f"更新日の新しい順に{MAX_ITEMS}件。"
                        "url は見出しから張る元の公式ページ（official_links.py の範囲の HTML だけ）。"
                        "events は東部に関係するページの決まった日程（スケジュールに自動で載る）。"
                        "role は day / viewing / pubcom / opinion（意見書の締切）、notes は arrive（必着）/ "
                        "limited（出せるのは利害関係のある人だけ）。"),
        "source_label": "小牧市 都市政策部 都市計画課",
        "matched": total,
        "items": items[:MAX_ITEMS],
        "events": events,
    }
    return json.dumps(data, ensure_ascii=False, indent=2) + "\n", total


ROLE_JA = {"day": "開催日", "viewing": "閲覧期間", "pubcom": "意見募集期間", "opinion": "意見書の締切"}
ROLE_EN = {"day": "City planning meeting date for the eastern district added to the schedule",
           "viewing": "Viewing period for an eastern district city planning draft added to the schedule",
           "pubcom": "Public comment period for eastern district city planning added to the schedule",
           "opinion": "Deadline for written opinions on an eastern district city plan added to the schedule"}


def add_site_updates(events):
    """スケジュールに載る都市計画の日程で、まだ更新履歴に載せていないものを先頭に1件ずつ足す。"""
    if not os.path.exists(SITE_UPDATES):
        return 0
    with open(SITE_UPDATES, encoding="utf-8") as f:
        data = json.load(f)
    ups = data.get("updates", [])
    seen = {u.get("auto_key") for u in ups if u.get("auto_key")}
    today = today_jst()
    added = []
    for ev in events:
        key = "toshikeikaku:" + "|".join((ev["slug"], ev["role"], ev.get("start", ""), ev["date"]))
        if key in seen or ev["date"] < today:   # 終わった日程はさかのぼって載せない
            continue
        head = "都市計画「"
        tail = "」の" + ROLE_JA.get(ev["role"], "日程") + "を予定に掲載"
        title = ev["title"]
        room = UPDATE_MAX_CHARS - len(head) - len(tail)
        if len(title) > room:
            title = title[:room - 1] + "…"
        added.append({
            "date": today,
            "type": "content",
            "ja": head + title + tail,
            "en": ROLE_EN[ev["role"]],
            "link": "community.html#toshikeikaku",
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
            print(f"NG: {OUTPUT} が古い。python3 .github/scripts/build_toshikeikaku.py を実行すること",
                  file=sys.stderr)
            return 1
        print(f"OK: {OUTPUT} は最新")
        return 0
    if old != text:
        with open(OUTPUT, "w", encoding="utf-8") as f:
            f.write(text)
        print(f"更新: {OUTPUT}（東部に関係する掲載 {total}件のうち {min(total, MAX_ITEMS)}件）")
    else:
        print(f"変化なし: {OUTPUT}")
    n = add_site_updates(json.loads(text)["events"])
    if n:
        print(f"更新履歴に {n}件 追加: {SITE_UPDATES}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
