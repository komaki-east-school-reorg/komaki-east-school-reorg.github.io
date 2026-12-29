#!/usr/bin/env python3
"""これまでのパブリックコメント（意見募集）の全案件を data/pubcom_history.json に積み上げる（2026-12-29 ユーザー指示
「これまでのパブコメ案件の一覧をスクロールで見れる枠を追加してください」）。

市の一覧からは、古い案件のページが年ごとに消えていく。ここに1件ずつ書きとめ、pubcom.html#cases と
要約ページ（pubcom/<ID>.html）の一覧の枠、pubcom-trends.html の図の元にする。

  ・手で入力した案件（data/pubcom_past.json の cases）… 平成19〜令和6年度。市の一覧の写し・広報・案件ページで確かめたもの
  ・自動で載る案件（data/pubcom.json の gen）… 令和7年度から。人数と出し方は市のページのスナップショットから読む
    （pubcom_result.counts_for）。分野・テーマ・意見の件数の補いは data/pubcom_past.json の auto
  ・【一度載せたものは消さない】。市の一覧から外れても残す。外れた案件のリンクは、年度ごとのページ（year_pages）に替える

市のサーバへは行かない。build_pubcom.py の【あと】に走らせる。出力は入力だけで決まる（実行時刻を入れない）。

使い方:
  python3 .github/scripts/build_pubcom_history.py          # 記録する
  python3 .github/scripts/build_pubcom_history.py --check  # 古い・消えた・おかしな記録があれば exit 1（auto_gates.py check 36）
"""
import datetime
import json
import os
import re
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pubcom_result  # noqa: E402
from build_pubcom import short_title  # noqa: E402
from official_links import article_url  # noqa: E402

PAST = "data/pubcom_past.json"
OUTPUT = "data/pubcom_history.json"
I18N_DIR = "data/pubcom_history_i18n"
LANGS = ("en", "pt", "vi", "tl", "es", "zh", "id", "ko", "ne", "tr", "my", "ur", "th")
FIELDS = ("place", "town", "school", "health", "env", "safety", "work", "city")
WAYS = ("post", "fax", "mail", "hand")
# 自動で載る案件の分野。題名の語で上から順に決める（data/pubcom_past.json の auto で直せる）
FIELD_WORDS = (
    ("school", ("学校", "教育", "こども", "子ども", "子育て", "保育", "児童", "青少年")),
    ("health", ("福祉", "健康", "医療", "介護", "高齢", "障がい", "障害", "食育", "自殺", "保健")),
    ("safety", ("防災", "強靭", "強靱", "耐震", "防犯", "感染症", "インフルエンザ", "災害")),
    ("env", ("環境", "ごみ", "廃棄物", "水道", "下水", "温暖化", "汚水")),
    ("place", ("駅前広場", "巡回バス", "図書館", "公園整備", "庁舎", "施設整備", "センター", "病院")),
    ("town", ("都市計画", "まちづくり", "立地適正化", "景観", "交通", "空家", "住宅", "緑の", "屋外広告", "振興構想", "公園")),
    ("work", ("文化", "スポーツ", "観光", "産業", "商工", "企業", "農業", "生涯学習")),
)
KEYS = ("id", "title", "full", "start", "end", "dept", "people", "opinions", "by", "by_unit", "field", "theme", "tag",
        "result_date", "final", "final_by", "answers", "changed", "chg", "url", "src")
# 市のページから消えても前の値を残す項目と、値が変わったときに前の値と日付を chg に書きとめる項目（2026-12-29 ユーザー指示
# 「案件が更新されるごとに内容を更新して保存しておく」）
KEEP = ("start", "end", "dept", "people", "opinions", "by", "result_date")
LOGGED = ("start", "end", "people", "opinions")
OUTCOMES = "data/pubcom_outcomes.json"
RESULT_DIR = "data/pubcom_result"
DESCRIPTION = ("これまでのパブリックコメントの全案件（自動生成・手編集不可）。.github/scripts/build_pubcom_history.py が "
               "data/pubcom_past.json（手で入力した平成19〜令和6年度）と data/pubcom.json の gen（令和7年度から、自動）から作る。"
               "一度載せたものは消さない（2026-12-29 ユーザー指示）。people は意見を出した人数、opinions は意見の件数"
               "（無いものは市の公表が見つかっていない）。start が年月・年度だけの案件は日付が確かめられていない。by は出し方の内訳で、by_unit が opinions の案件は件数で書かれている。"
               "final は計画・条例として決まった日・月（yes＝決まったが時期は市のページに書かれていない）、final_by が council のものは市議会の可決の日。"
               "answers は市の回答の分かれ方、changed は計画が直った所の数。chg は、市のページの値があとから変わったときの記録（on＝ページの更新日、from＝前の値）。"
               "市のページから消えた項目は前の値を残す。"
               "full は自動で載った案件の市の題名（訳は headline_i18n.json）。ほかの題名の訳は " + I18N_DIR + "/<言語>.json。")


def load(path, default):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return default


def fiscal_year(iso):
    if len(iso) == 4:                         # 日付が確かめられず、年度だけわかる案件
        return int(iso)
    y, m = int(iso[:4]), int(iso[5:7])
    return y if m >= 4 else y - 1


def name_of(title):
    """一覧に出す案件名。「〜に関するパブリックコメント」などの後ろを外す。"""
    t = re.sub(r"に関するパブリックコメント意見募集$", "", short_title(title)).replace("(案)", "（案）")
    m = re.match(r"^「([^「」]+)」(.*)$", t)
    return (m.group(1) + m.group(2)) if m else t


def field_of(title):
    for key, words in FIELD_WORDS:
        if any(w in title for w in words):
            return key
    return "city"


def auto_items(extra):
    out = []
    for g in load("data/pubcom.json", {}).get("gen", []):
        c = pubcom_result.counts_for(g["id"])
        x = {"id": g["id"], "title": name_of(g["title"]), "full": g["title"], "start": g["start"], "end": g["end"],
             "dept": g.get("dept", ""), "field": field_of(g["title"]), "url": g.get("url")}
        for k in ("people", "opinions"):
            if k in c:
                x[k] = c[k]
        if x.get("people") == 0:
            x["opinions"] = 0
        if c.get("by"):
            x["by"] = {w: c["by"].get(w, 0) for w in WAYS}
        if g.get("result") and g.get("updated_at"):
            x["result_date"] = g["updated_at"]
        x.update(extra.get(g["id"], {}))
        out.append(x)
    return out


def outcomes():
    """案件ごとの、市の回答の分かれ方と、計画が直った所の数。手で入力したものと、自動で作った結果の要約から。"""
    o = load(OUTCOMES, {})
    out = {cid: {"answers": {k: v for k, v in x["answers"].items() if v}} for cid, x in o.get("cases", {}).items()}
    for x in o.get("changes", []):
        out.setdefault(x["case"], {})["changed"] = out.get(x["case"], {}).get("changed", 0) + 1
    for name in sorted(os.listdir(RESULT_DIR)) if os.path.isdir(RESULT_DIR) else []:
        r = load(os.path.join(RESULT_DIR, name), {})
        if r.get("kinds") and str(r.get("id")) not in out:
            out[str(r["id"])] = {"answers": {k: v for k, v in r["kinds"].items() if v and k != "same"}, "changed": len(r.get("fix", []))}
    return {k: {a: b for a, b in v.items() if b} for k, v in out.items()}


def keep_fields(cur, old, on):
    """市のページから消えた項目は前の値を残し、変わった項目は前の値を書きとめる。"""
    for k in KEEP:
        if k in old and cur.get(k) in (None, "", {}):
            cur[k] = old[k]
    log = list(old.get("chg", []))
    for k in LOGGED:
        if k in old and k in cur and old[k] != cur[k]:
            log.append({"k": k, "on": on, "from": old[k], "to": cur[k]})
    if log:
        cur["chg"] = log
    return cur


def merge(past, old):
    pages = past.get("year_pages", {})
    hand = []
    for c in past.get("cases", []):
        x = dict(c)
        u = pages.get(str(fiscal_year(c["start"])))
        if u:
            x["url"] = u
        hand.append(x)
    autos = {x["id"]: x for x in auto_items(past.get("auto", {}))}
    updated = {g["id"]: g.get("updated_at") or "" for g in load("data/pubcom.json", {}).get("gen", [])}
    for o in old:
        if not o.get("full"):
            continue
        cur = autos.get(o["id"])
        if cur is None:                       # 市の一覧から外れた案件：記録は残し、リンクは年度のページに替える
            x = dict(o)
            x.pop("url", None)
            u = pages.get(str(fiscal_year(o["start"])))
            if u:
                x["url"] = u
            x.update(past.get("auto", {}).get(o["id"], {}))
            autos[o["id"]] = x
            continue
        keep_fields(cur, o, updated.get(o["id"], ""))
        if o.get("result_date") and cur.get("result_date"):
            # 市のページはあとから直されることがある。結果を公表した日は、はじめに読んだ日のまま
            cur["result_date"] = min(o["result_date"], cur["result_date"])
    items, res = [], outcomes()
    for x in hand + list(autos.values()):
        x.update(res.get(x["id"], {}))
        u = article_url(x.get("url"), OUTPUT) if x.get("url") else None
        x.pop("url", None)
        if u:
            x["url"] = u
        items.append({k: x[k] for k in KEYS if x.get(k) is not None})
    items.sort(key=lambda x: (x["start"], x.get("end", ""), x["id"]), reverse=True)
    return items


def problems(items):
    """数と日付のおかしなものを見つける。"""
    out, seen = [], set()
    for x in items:
        n = f"「{x['title']}」（{x['start']}）"
        if x["id"] in seen:
            out.append(f"{n}の id {x['id']} が重なっている")
        seen.add(x["id"])
        if "end" not in x:                    # 日付が確かめられていない案件（年月か年度だけ）
            if not re.fullmatch(r"\d{4}(-\d{2})?", x["start"]):
                out.append(f"{n}に終わりの日が無い")
            continue
        try:
            days = (datetime.date.fromisoformat(x["end"]) - datetime.date.fromisoformat(x["start"])).days + 1
        except ValueError:
            out.append(f"{n}の日付が読めない")
            continue
        if not 14 <= days <= 62:
            out.append(f"{n}の募集期間が {days} 日。日付の入力を確かめること")
        if x.get("field") not in FIELDS:
            out.append(f"{n}の分野 {x.get('field')} は使えない（{'・'.join(FIELDS)}）")
        p, o = x.get("people"), x.get("opinions")
        if p == 0 and o not in (None, 0):
            out.append(f"{n}は人数が0なのに意見が {o} 件")
        if x.get("by") and p is not None:
            want = o if x.get("by_unit") == "opinions" else p
            if want is not None and sum(x["by"].values()) != want:
                out.append(f"{n}の出し方の合計 {sum(x['by'].values())} が {want} と合わない")
        if x.get("result_date") and x["result_date"] <= x["end"]:
            out.append(f"{n}の結果の日が募集の終わりより前")
        f = x.get("final")
        if f and f != "yes" and not (re.fullmatch(r"\d{4}-\d{2}(-\d{2})?", f) and f[:7] >= x["end"][:7]):
            out.append(f"{n}の決まった時期 {f} が読めないか、募集の終わりより前")
    return out


def lost(items):
    try:
        prev = json.loads(subprocess.check_output(["git", "show", f"HEAD:{OUTPUT}"], stderr=subprocess.DEVNULL))["items"]
    except (subprocess.CalledProcessError, OSError, ValueError, KeyError):
        return []
    have, out = {x["id"]: x for x in items}, []
    for x in prev:
        n = f"「{x['title']}」（{x['start']}）"
        cur = have.get(x["id"])
        if cur is None:
            out.append(f"{n}の記録が消えた。一度載せた案件は消さない")
            continue
        gone = [k for k in KEYS if k in x and k not in cur and k != "url"]
        if gone:
            out.append(f"{n}の項目 {'・'.join(gone)} が消えた。一度書きとめた項目は消さない")
        if len(cur.get("chg", [])) < len(x.get("chg", [])):
            out.append(f"{n}の変更の記録 chg が減った")
    return out


def missing_i18n(items):
    """訳のファイルがある言語で、手で入力した案件名の訳がそろっているか。"""
    want = {x["title"] for x in items if not x.get("full")}
    out = []
    for lang in langs():
        got = load(f"{I18N_DIR}/{lang}.json", {}).get("titles", {})
        miss = [t for t in sorted(want) if not got.get(t)]
        if miss:
            out.append(f"{I18N_DIR}/{lang}.json に訳が無い案件名が {len(miss)} 件（例：{miss[0]}）")
        extra = sorted(set(got) - {x["title"] for x in items})   # 自動で載った案件にも短い名前の訳を付けてよい
        if extra:
            out.append(f"{I18N_DIR}/{lang}.json に、一覧に無い案件名が {len(extra)} 件（例：{extra[0]}）")
    return out


def langs():
    return [x for x in LANGS if os.path.isfile(f"{I18N_DIR}/{x}.json")]


def main():
    past = load(PAST, {})
    if not past.get("cases"):
        print(f"NG: {PAST} が読めない")
        return 1
    old = load(OUTPUT, {}).get("items", [])
    items = merge(past, old)
    # 並びは新しい順。langs は案件名の訳がある言語（無い言語は画面が英語の題名を出す）
    rows = ",\n".join("  " + json.dumps(x, ensure_ascii=False) for x in items)
    head = json.dumps({"description": DESCRIPTION, "langs": langs()}, ensure_ascii=False, indent=1)[:-2]
    text = head + ',\n "items": [\n' + rows + "\n ]\n}\n"
    json.loads(text)
    cur = open(OUTPUT, encoding="utf-8").read() if os.path.exists(OUTPUT) else None
    bad = problems(items)
    if "--check" in sys.argv:
        bad += lost(items) + missing_i18n(items)
        if cur != text:
            bad.append(f"{OUTPUT} が古い → python3 .github/scripts/build_pubcom_history.py を実行してコミットすること")
        for b in bad:
            print("NG: " + b)
        if not bad:
            print(f"OK: パブリックコメントの記録は最新（{len(items)}件）")
        return 1 if bad else 0
    for b in bad:
        print("WARN: " + b)
    if cur == text:
        print(f"変化なし: {OUTPUT}（{len(items)}件）")
        return 0
    with open(OUTPUT, "w", encoding="utf-8") as f:
        f.write(text)
    print(f"更新: {OUTPUT}（{len(items)}件）")
    return 0


if __name__ == "__main__":
    sys.exit(main())
