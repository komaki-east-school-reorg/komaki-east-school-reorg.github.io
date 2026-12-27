#!/usr/bin/env python3
"""
東部まちづくり（東部まちづくり推進室）の取組一覧を data/tobu_actions.json に組み立てる。

■ 市サーバへは一切アクセスしない
   fetch_news.py が監視対象として
   data/official_pages/toubumachidukuri-tobumachidukurisingikai-*.txt に
   本文スナップショットをすでに保存している。このスクリプトはそれを読むだけ。
   同じページを2度取りに行かないので、市サーバへの負荷は増えない。
   （このため、fetch_news.py の【あと】に実行すること。）

■ 何を拾うか（3通り）
   1. 催し   … 「開催場所・会場」「開催日・期間」を持つページ（協働提案事業・団体等の
                イベント情報）。開催日が読めれば、それが日付になる。
   2. 記録   … 年度別の『東部まちづくりニュース』と『東部まちづくり審議会』の本文に
                〈見出し（令和8年8月24日）〉の形で並ぶ行。この形の行だけを見出しとみなす。
                本文の文は「。」で終わるのでこの形にならない。
   3. その他 … 上のどちらでもないページ（トライアル活動の紹介など）は、そのページの
                更新日を日付として扱う。

   図やPDFの中は読めないので、**載っていない＝存在しない ではない**。

■ 直近2か月ぶんだけ（ユーザー指示 2026-09-13）
   古い記録が積もると「いま何が起きているか」が読めなくなるので、
   日付が WINDOW_DAYS（60日）より古いものは落とす。
   ただし**これから開催される催しは日付が未来なので必ず残す** — 参加できる催しを
   期限切れ扱いで落としてしまっては、この欄を置く意味がない。

■ リンク
   市サイトへのリンクは許可された索引ページのみ（CLAUDE.md／auto_gates.py check 6）。
   2026-09-13 に東部まちづくりの索引が許可に加わったので、コーナーの「出典」だけ
   そこへリンクする（リンクの文字列は js/main.js が持つ＝機械検査の対象になる）。
   2026-11-27 から、各項目は元の公式ページの url を持ち、見出しからそこへ直リンクする
   （official_links.py の範囲の HTML だけ。PDF へは張らない）。

■ 桃花台を考える会の催しには organizer を付ける（2026-09-26 ユーザー指示）
   市民活動団体「桃花台を考える会」が開く催しは、市の欄（東部まちづくりの動き）ではなく
   住民側の欄（地域の取組）に出す。振り分けは js/main.js が organizer を見て行う。
   判定は ①ページ本文に団体名がある ②協働提案事業のページで、題名が同会の続き物
   （TOKADAI_SERIES）に当たる、のどちらか。②が要るのは、第11回桃花台音楽まつりの
   ページのように団体名を書かず問い合わせ先も推進室になっている回があるため
   （第3回〜第10回はいずれも「協働提案事業 桃花台を考える会×東部まちづくり推進室」）。
   同会が新しい続き物を始めたら TOKADAI_SERIES に足すこと。
   同会の催しは**スケジュールにも自動で載る**（js/main.js の KomakiTokadaiEvents）。
   スケジュールは過去の予定も残す年表なので、TOKADAI_SINCE 以降の同会の催しは
   直近2か月の窓・MAX_ITEMS の上限にかけず、終わったあとも残す。

■ 日程が決まっているものはスケジュールへ（2026-12-27 ユーザー指示。schedule）
   市の動きのうち、SCHEDULE_SINCE 以降の日付が読めたものを schedule に入れる。js/main.js の
   KomakiTokadaiEvents と build_calendar.py が、カレンダー・一覧・トップの帯・購読カレンダーに足す。
     role "day"   … 催しの開催日（何日か続けば until）、「日時：」などの行の日付、
                    『審議会』などの見出し行の日付のうち、これから先のもの
     role "apply" … 催し以外のページ（委員の公募など）の申込み・応募の受付期間（start〜date）
   桃花台を考える会の催し（organizer）と、パブリックコメント（build_pubcom.py が足す）は入れない。
   中止・延期と書かれたページは入れない。終わった日程は、ページが消えても前回の分を残す。
   新しく載った日程は data/site-updates.json に1行足す（auto_key「tobu:…」）。

■ 出力は生成物。手で編集しないこと（次回実行で上書きされる）。

終了コード: 0 = 生成した（変化の有無は問わない）, 1 = 致命的エラー
"""
import glob
import json
import os
import re
import sys
from datetime import date, datetime, timedelta, timezone

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from official_links import article_url  # noqa: E402

SNAPSHOT_DIR = "data/official_pages"
PREFIX = "toubumachidukuri-tobumachidukurisingikai-"
OUTPUT = "data/tobu_actions.json"
WINDOW_DAYS = 60          # 直近2か月
MAX_ITEMS = 12            # 画面に出す数は js/main.js 側で更に絞る

# 行末が（令和○年○月○日）で終わる見出し行（＝記録）。日付のあとに「・26日」「月曜日」等が
# 付くことがあるので、閉じ括弧までは何が来てもよい。
ITEM_RE = re.compile(
    r"^(?P<title>.{4,80}?)\s*[（(]令和(?P<y>\d{1,2})年(?P<m>\d{1,2})月(?P<d>\d{1,2})日[^)）]*[)）]$"
)
REIWA_RE = re.compile(r"令和(\d{1,2})年(\d{1,2})月(\d{1,2})日")
UPDATED_RE = re.compile(r"^更新日：\s*(\d{4})年(\d{1,2})月(\d{1,2})日")
# 見出しではない行（ページの meta 行や本文の途中）を落とす
SKIP_WORDS = ("更新日", "ページID", "詳しくはこちら", "お問い合わせ", "電話番号")

SCHEDULE_SINCE = "2026-12-27"   # スケジュールへの反映を始めた日
SITE_UPDATES = "data/site-updates.json"
UPDATE_MAX_CHARS = 45
DAY_LABEL = re.compile(r"^[【●・■]?(?:開催日時|開催日程|開催日|開催期日|日時|日程|とき)[】]?\s*[:：]?\s*(.*)$")
APPLY_LABEL = re.compile(r"^[【●・■]?(?:申込み?期間|申込み|応募期間|応募|募集期間|受付期間)[】]?\s*[:：]?\s*(.*)$")
TIME_RE = re.compile(r"(?:午前|午後)?\s*\d{1,2}時(?:\d{1,2}分)?|正午")

TOKADAI_GROUP = "桃花台を考える会"
TOKADAI_SERIES = ("桃花台音楽まつり", "我が家の相続セミナー", "桃花台を考える講演会", "住まいの相談会")
# この日以降の同会の催しをスケジュールに自動で載せる（2026-09-26 ユーザー指示）。
# それより前の回（第3〜10回の音楽まつりなど）を今になって年表に並べることはしない。
TOKADAI_SINCE = "2026-09-26"

# スラッグの一部 → 画面に出す「どこの話か」。市の書いた名称なので翻訳しない。
SECTIONS = [
    ("kyoudouteianjigyou", "協働提案事業"),
    ("purattofo-mu-trial", "東部地域トライアル活動"),
    ("purattofo-mu-machidukurisemina", "まちづくりセミナー"),
    ("purattofo-mu-openfactory", "オープンファクトリー"),
    ("purattofo-mu-project", "東部まちづくりプラットフォーム"),
    ("purattofo-mu", "東部まちづくりプラットフォーム"),
    ("ibentojyoho", "団体等によるイベント情報"),
    ("toubutiikimatidukuripa-tona-shippuseido", "まちづくり活動パートナーシップ制度"),
    ("toubusinnkoukousou", "東部振興構想"),
    ("actionplan", "アクションプラン"),
]


def read_snapshot(path):
    with open(path, encoding="utf-8") as f:
        raw = f.read()
    url, _, body = raw.partition("\n---\n")
    lines = [l.strip() for l in body.split("\n")]
    return url.strip(), [l for l in lines if l]


def reiwa_to_iso(y, m, d):
    return f"{2018 + int(y):04d}-{int(m):02d}-{int(d):02d}"


def section_of(path, fallback):
    name = os.path.basename(path)
    for key, label in SECTIONS:
        if key in name:
            return label
    return fallback


def field_value(lines, label):
    """「開催日・期間」などの見出し行の次の行を値として読む。"""
    for i, l in enumerate(lines):
        if l == label and i + 1 < len(lines):
            return lines[i + 1]
    return None


def parse_page(path):
    url, lines = read_snapshot(path)
    if not lines:
        return []
    page_title = lines[0]
    updated = None
    for l in lines[:6]:
        m = UPDATED_RE.match(l)
        if m:
            updated = f"{int(m.group(1)):04d}-{int(m.group(2)):02d}-{int(m.group(3)):02d}"
            break

    out = []
    link = article_url(url, OUTPUT)

    # 1. 催し（開催日・期間を持つページ）
    when = field_value(lines, "開催日・期間")
    if when is not None:
        m = REIWA_RE.search(when)
        by_group = TOKADAI_GROUP in "\n".join(lines) or (
            "kyoudouteianjigyou" in os.path.basename(path)
            and any(s in page_title for s in TOKADAI_SERIES))
        out.append({
            "kind": "event",
            "title": page_title,
            "date": reiwa_to_iso(*m.groups()) if m else updated,
            "date_note": when,
            "place": field_value(lines, "開催場所・会場") or "",
            "from": section_of(path, "東部まちづくり"),
        })
        if by_group:
            out[-1]["organizer"] = TOKADAI_GROUP
        return _with_url(out, link)

    # 2. 記録（本文に並ぶ〈見出し（令和○年○月○日）〉）
    for line in lines:
        if any(w in line for w in SKIP_WORDS):
            continue
        m = ITEM_RE.match(line)
        if not m:
            continue
        title = m.group("title").strip("　 ・-—")
        if not title:
            continue
        out.append({
            "kind": "report",
            "title": title,
            "date": reiwa_to_iso(m.group("y"), m.group("m"), m.group("d")),
            "from": page_title,
        })
    if out:
        return _with_url(out, link)

    # 3. その他（トライアル活動の紹介など）。ページの更新日を日付として扱う。
    if updated:
        out.append({
            "kind": "info",
            "title": page_title,
            "date": updated,
            "from": section_of(path, "東部まちづくり"),
        })
    return _with_url(out, link)


def _range(text, first):
    """「令和9年2月1日（月）から2月5日まで」のように、すぐ続く終わりの日（無ければ None）。"""
    m = re.match(r"(?:\s*[（(][^）)]*[）)])?\s*(?:から|[～〜~－\-])\s*(?:令和(\d{1,2})年)?(\d{1,2})月(\d{1,2})日", text)
    if not m:
        return None
    y = 2018 + int(m.group(1)) if m.group(1) else int(first[:4])
    end = f"{y:04d}-{int(m.group(2)):02d}-{int(m.group(3)):02d}"
    if end < first and not m.group(1):
        end = f"{y + 1:04d}{end[4:]}"
    return end if end > first else None


def schedule_of(path, today_s):
    """スケジュールに載せる、日程の決まっているもの。[{title, role, date, …}]"""
    url, lines = read_snapshot(path)
    if not lines:
        return []
    title, text = lines[0], "\n".join(lines[:80])
    if re.search(r"中止|延期", title) or re.search(r"(中止|延期)(と|に|いた)(なり|します|しました|いたします)", text) or "パブリックコメント" in title:
        return []
    found = parse_page(path)
    if any(i.get("organizer") for i in found):
        return []
    link, out = article_url(url, OUTPUT), []
    slug = os.path.basename(path)[len(PREFIX):-4]

    def add(**kw):
        if link:
            kw["url"] = link
        if not any((o["title"], o["role"], o["date"]) == (kw["title"], kw["role"], kw["date"]) for o in out):
            out.append(dict(kw, slug=slug))
    events = [i for i in found if i["kind"] == "event"]
    for it in events:
        m = REIWA_RE.search(it["date_note"])
        if not m:
            continue                                  # 日の決まっていないもの（「3月下旬」など）は載せない
        kw = {"title": title, "role": "day", "date": it["date"], "date_note": it["date_note"], "place": it["place"]}   # 会場名は訳の鍵なので、空白もそのまま
        until = _range(it["date_note"][m.end():], it["date"])
        if until:
            kw["until"] = until
        add(**kw)
    if events:
        return out
    for it in found:
        if it["kind"] == "report" and it["date"] >= today_s:
            add(title=it["title"], role="day", date=it["date"])
    for i, l in enumerate(lines[:-1]):
        m = DAY_LABEL.match(l)
        if m:
            val = m.group(1) or lines[i + 1]
            d = REIWA_RE.match(val)
            if d and reiwa_to_iso(*d.groups()) >= today_s:
                iso = reiwa_to_iso(*d.groups())
                until = _range(val[d.end():], iso)
                add(**dict({"title": title, "role": "day", "date": iso, "date_note": val[:60]}, **({"until": until} if until else {})))
            continue
        m = APPLY_LABEL.match(l)
        if m:
            val = " ".join([m.group(1)] + lines[i + 1:i + 3])
            ds = list(REIWA_RE.finditer(val))
            if len(ds) >= 2 and "まで" in val[ds[1].end():]:
                a, b = reiwa_to_iso(*ds[0].groups()), reiwa_to_iso(*ds[1].groups())
                if a < b:
                    t = TIME_RE.search(val[ds[1].end():ds[1].end() + 24])
                    add(**dict({"title": title, "role": "apply", "start": a, "date": b}, **({"date_note": t.group(0) + "まで"} if t else {})))
    return out


def build_schedule(paths, today_s, old):
    """これからの日程＋、前に載せて終わったもの。"""
    out, seen = [], set()
    for path in paths:
        if path.endswith("-index.txt"):
            continue
        try:
            found = schedule_of(path, today_s)
        except Exception as e:
            print(f"  WARN 日程を読めない: {path}: {e}", file=sys.stderr)
            continue
        for e in found:
            k = (e["title"], e["role"], e["date"])
            if (e.get("until") or e["date"]) >= SCHEDULE_SINCE and k not in seen:
                seen.add(k)
                out.append(e)
    for e in old:
        # 終わった日程は、ページが監視から外れても残す（これからの日程は、市のページが正）
        if (e.get("until") or e["date"]) < today_s and (e["title"], e["role"], e["date"]) not in seen:
            out.append(e)
    return sorted(out, key=lambda e: (e.get("start") or e["date"], e["date"], e["slug"]))


def add_site_updates(schedule, old, today_s):
    """新しくスケジュールに載った日程を、更新履歴の先頭に1件ずつ足す。"""
    if not os.path.exists(SITE_UPDATES):
        return 0
    with open(SITE_UPDATES, encoding="utf-8") as f:
        data = json.load(f)
    seen = {u.get("auto_key") for u in data.get("updates", [])}
    had = {(e["title"], e["role"], e["date"]) for e in old}
    added = []
    for e in schedule:
        key = f"tobu:{e['slug']}|{e['role']}|{e['date']}"
        if key in seen or (e["title"], e["role"], e["date"]) in had or (e.get("until") or e["date"]) < today_s:
            continue
        tail = "」の申込期間を予定に掲載" if e["role"] == "apply" else "」を予定に掲載"
        room = UPDATE_MAX_CHARS - 1 - len(tail)
        title = e["title"] if len(e["title"]) <= room else e["title"][:room - 1] + "…"
        added.append({"date": today_s, "type": "content", "ja": "「" + title + tail,
                      "en": "Eastern district development date added to the schedule",
                      "link": "schedule.html", "auto_key": key})
    if added:
        data["updates"] = added + data["updates"]
        with open(SITE_UPDATES, "w", encoding="utf-8") as f:
            f.write(json.dumps(data, ensure_ascii=False, indent=2) + "\n")
    return len(added)


def _with_url(items, link):
    """見出しから元の公式ページへ直リンクする（2026-11-27 ユーザー指示。official_links.py の範囲だけ）。"""
    if link:
        for it in items:
            it["url"] = link
    return items


def main():
    if not os.path.isdir(SNAPSHOT_DIR):
        print(f"ERROR: {SNAPSHOT_DIR} がない", file=sys.stderr)
        return 1

    paths = sorted(glob.glob(os.path.join(SNAPSHOT_DIR, PREFIX + "*.txt")))
    today = datetime.now(timezone(timedelta(hours=9))).date()   # 日本時間の今日（ランナーは UTC）
    cutoff = (today - timedelta(days=WINDOW_DAYS)).isoformat()
    today_s = today.isoformat()

    items = []
    seen = set()
    for path in paths:
        # 索引ページ自体は「取組」ではないので拾わない（見出しの羅列でしかない）
        if path.endswith("-index.txt"):
            continue
        try:
            found = parse_page(path)
        except Exception as e:
            print(f"  WARN 解析できない: {path}: {e}", file=sys.stderr)
            continue
        for it in found:
            if not it.get("date"):
                continue
            # 直近2か月ぶんだけ。ただしこれからの催しは未来の日付なので必ず残る。
            # 桃花台を考える会の催しは、スケジュールの年表に残すため窓にかけない。
            keep_group = it.get("organizer") and it["date"] >= TOKADAI_SINCE
            if it["date"] < cutoff and not keep_group:
                continue
            key = (it["title"], it["date"])
            if key in seen:
                continue
            seen.add(key)
            items.append(it)

    # 桃花台を考える会の催しは上限の外で持つ（市の欄には出ないので画面の件数には効かない）
    group = sorted([i for i in items if i.get("organizer")], key=lambda i: i["date"])
    items = [i for i in items if not i.get("organizer")]
    upcoming = sorted([i for i in items if i["kind"] == "event" and i["date"] >= today_s],
                      key=lambda i: i["date"])
    recent = sorted([i for i in items if i not in upcoming],
                    key=lambda i: i["date"], reverse=True)
    items = (upcoming + recent)[:MAX_ITEMS] + group

    try:
        with open(OUTPUT, encoding="utf-8") as f:
            before = json.load(f).get("schedule")
    except (OSError, ValueError):
        before = None
    schedule = build_schedule(paths, today_s, before or [])

    data = {
        "description": ("東部まちづくりの取組（自動生成・手編集不可）。"
                        ".github/scripts/build_tobu_actions.py が "
                        "data/official_pages/" + PREFIX + "*.txt から組み立てる。"
                        f"日付が直近{WINDOW_DAYS}日より古いものは載せない（これからの催しは残す）。"
                        "url は見出しから張る元の公式ページ（official_links.py の範囲の HTML だけ）。"
                        "schedule は日程の決まっているもの（スケジュールに自動で載る。2026-12-27）。"),
        "source_label": "小牧市 都市政策部 東部まちづくり推進室",
        "window_days": WINDOW_DAYS,
        "items": items,
        "schedule": schedule,
    }
    text = json.dumps(data, ensure_ascii=False, indent=2) + "\n"
    old = open(OUTPUT, encoding="utf-8").read() if os.path.exists(OUTPUT) else None
    if old != text:
        with open(OUTPUT, "w", encoding="utf-8") as f:
            f.write(text)
        print(f"更新: {OUTPUT}（{len(items)}件 / うちこれからの催し {len(upcoming)}件 "
              f"/ スナップショット {len(paths)}枚）")
    else:
        print(f"変化なし: {OUTPUT}（{len(items)}件）")
    if before is not None:          # しくみを入れた最初の1回は、載っている分を履歴に並べない
        n = add_site_updates(schedule, before, today_s)
        if n:
            print(f"更新履歴に {n}件 追加: {SITE_UPDATES}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
