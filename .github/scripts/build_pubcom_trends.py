#!/usr/bin/env python3
"""パブコメの傾向（pubcom-trends.html）のグラフと数字を書く（2026-12-29 ユーザー指示）。

元のデータ
  data/pubcom_history.json   全案件（build_pubcom_history.py の生成物。人数・期間・出し方・分野・テーマ）
  data/pubcom_outcomes.json  結果のまとめ（手で入力。市の回答の分かれ方・話題・直った所・その後）
  data/pubcom_result/*.json  新しく終わった案件の結果（自動。回答の分かれ方だけを足す）
  data/pubcom_buzz.json      新聞・SNSの話題（手で入力。数・日付・媒体の名前だけ）
  data/i18n/ja.json          文（pct_*）。HTML には日本語を書き、ほかの言語は data-i18n で流し込む

書く場所は <!-- PCT:名前:BEGIN --> 〜 <!-- PCT:名前:END --> の間だけ。pubcom.html には数字3つ（PCT:mini）を書く。
毎日の fetch-news.yml が build_pubcom_history.py のあとに回すので、案件や結果が増えるとグラフも変わる。
グラフの部品は css/style.css の .gf-*（使い方は docs/claude/ui.md「グラフの部品」）。画像も外部の部品も使わない。
文の中の数は {n} と書き、data-fill="n=30|p=40" で渡す（js/main.js の CHART TEXT が表示言語の文に流し込む）。
値が @2015-10-04 のものは日付として言語ごとに書く。案件名は data-ct（日本語の案件名）で訳に替える。

使い方:  python3 .github/scripts/build_pubcom_trends.py          # 書き出す
         python3 .github/scripts/build_pubcom_trends.py --check  # 古ければ exit 1（今日の日付で比べる。site_lint.py）
         python3 .github/scripts/build_pubcom_trends.py --verify # データの矛盾だけを見る（日付によらない。auto_gates.py check 37）
"""
import collections
import datetime
import glob
import html
import json
import os
import re
import statistics
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_pubcom_history import fiscal_year  # noqa: E402

PAGE = "pubcom-trends.html"
KINDS = ("fix", "in", "later", "explain", "out")
WAYS = ("post", "fax", "mail", "hand")
FIELDS = ("place", "school", "city", "work", "town", "health", "env", "safety")
THEMES = ("library", "schoolplan", "farm", "station", "bus", "dv", "tobu", "kids", "master", "townplan", "edu", "envplan", "waste", "gender")
CITY = "https://www.city.komaki.aichi.jp/admin/"


def load(p):
    with open(p, encoding="utf-8") as f:
        return json.load(f)


JA = load("data/i18n/ja.json")
E = lambda s: html.escape(str(s), quote=True)  # noqa: E731


def today():
    return (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=9)).strftime("%Y-%m-%d")


def D(iso):
    return datetime.date.fromisoformat(iso)


def jdate(iso):
    y, m, d = (int(x) for x in iso.split("-"))
    return f"{y}年{m}月{d}日"


def pct(a, b):
    return round(a / b * 100) if b else 0


def w(v, top):
    return f"{(v / top * 100 if top else 0):.1f}".rstrip("0").rstrip(".") or "0"


# ---------- 文 ----------

def T(key, tag="span", cls="", **fill):
    """辞書の文を1つ。fill があれば、日本語に数を入れて書き、data-fill でほかの言語にも渡す。"""
    raw = JA[key]
    if set(re.findall(r"\{(\w+)\}", raw)) != set(fill):
        raise SystemExit(f"{key}: 文の中の {{}} と渡した数が合わない（{sorted(fill)}）")
    text = raw
    for k, v in fill.items():
        text = text.replace("{" + k + "}", jdate(v[1:]) if str(v).startswith("@") else str(v))
    c = f' class="{cls}"' if cls else ""
    f = f' data-fill="{E("|".join(f"{k}={v}" for k, v in fill.items()))}"' if fill else ""
    return f'<{tag}{c} data-i18n="{key}"{f}>{E(text)}</{tag}>'


def H(key, tag, cls="", hid=""):
    """<small> の入る見出し"""
    c = f' class="{cls}"' if cls else ""
    i = f' id="{hid}"' if hid else ""
    return f'<{tag}{c}{i} data-i18n-html="{key}">{JA[key]}</{tag}>'


def day(iso, cls="gf-d"):
    return f'<time class="{cls}" datetime="{iso}">{jdate(iso)}</time>'


def case(c, link=True):
    """案件名。data-ct は訳を引く鍵（一覧と同じ題名）。後ろの（案）は長さをとるので省く。"""
    full = f' data-full="{E(c["full"])}"' if c.get("full") else ""
    name = f'<span class="gf-case" dir="auto" lang="ja" data-ct="{E(c["title"])}"{full}>{E(re.sub("（案）", "", c["title"]))}</span>'
    if link and os.path.exists(f'pubcom/{c["id"]}.html'):
        name = f'<a href="pubcom/{c["id"]}.html">{name}</a>'
    return name


def year(c):
    return c["start"][:4]


# ---------- グラフの部品 ----------

def fig(fid, body, say=None, note=None, wide=False, sub=True, legend=""):
    out = [f'<figure class="gf{" gf--wide" if wide else ""}" id="g-{fid}">',
           '  <figcaption>' + f'<h3 data-i18n="pct_{fid}_h">{E(JA[f"pct_{fid}_h"])}</h3>'
           + (sub if isinstance(sub, str) else T(f"pct_{fid}_s", "p", "gf-sub") if sub else "") + "</figcaption>"]
    if say:
        out.append("  " + say)
    if legend:
        out.append("  " + legend)
    out += ["  " + x for x in body.split("\n")]
    if note:
        out.append("  " + note)
    return "\n".join(out + ["</figure>"])


def bar(v, top, text=None, cls=""):
    """横棒と数字（数字は棒の先に置く）"""
    c = f' class="{cls}"' if cls else ""
    return f'<span class="gf-t"><i{c} style="--v:{w(v, top)}" aria-hidden="true"></i><b>{E(v if text is None else text)}</b></span>'


def hbars(rows, cls="", top=None):
    """rows: (ラベルのHTML, 値, 表示, 棒のクラス)"""
    top = top or max([r[1] for r in rows if r[1] is not None] or [1]) or 1
    li = []
    for r in rows:
        lab, v, text, k = (list(r) + [None, None])[:4]
        t = f'<span class="gf-t gf-t--none">{text}</span>' if v is None else bar(v, top, text, k or "")
        li.append(f"  <li>{lab}{t}</li>")
    return f'<ul class="gf-h{" " + cls if cls else ""}">\n' + "\n".join(li) + "\n</ul>"


def cols(rows, cls=""):
    """縦棒。rows: (下のラベル, 値 か None, 印の番号)"""
    top = max([r[1] for r in rows if r[1] is not None] or [1]) or 1
    li = []
    for r in rows:
        x, v, mk = (list(r) + [None])[:3]
        m = f'<em>{mk}</em>' if mk else ""
        if v is None:
            li.append(f'  <li class="gf-na"><b>?</b><i aria-hidden="true"></i><span dir="ltr">{E(x)}</span>{m}</li>')
        else:
            z = "" if v else ' class="gf-0"'
            li.append(f'  <li{z}><b>{v}</b><i style="--v:{w(v, top)}" aria-hidden="true"></i><span dir="ltr">{E(x)}</span>{m}</li>')
    cls = " ".join(x for x in ("gf-v", cls, "gf-v--low" if top <= 3 else "") if x)     # 1〜3件しか無い図は、棒を低く
    return f'<ol class="{cls}">\n' + "\n".join(li) + "\n</ol>"


def legend(items):
    """items: (クラス, 辞書のキー)"""
    return '<ul class="gf-lg">' + "".join(f'<li><i class="{c}" aria-hidden="true"></i>{T(k)}</li>' for c, k in items) + "</ul>"


def stack(vals, keys, prefix):
    """積み上げ棒（割合）。0 は描かない。"""
    n = sum(vals) or 1
    return ('<span class="gf-s" aria-hidden="true">' + "".join(
        f'<i class="{prefix}{k}" style="--v:{w(v, n)}"></i>' for k, v in zip(keys, vals) if v) + "</span>")


def nums(vals, keys, prefix, labels):
    """積み上げ棒の下の数字。色の印と、読み上げ用の名前を付ける。"""
    return '<span class="gf-n">' + "".join(
        f'<span><i class="{prefix}{k}" aria-hidden="true"></i>{T(labels + k, "span", "visually-hidden")} {v}</span>'
        for k, v in zip(keys, vals)) + "</span>"


# ---------- データ ----------

class Data:
    def __init__(self):
        self.now = today()
        self.items = load("data/pubcom_history.json")["items"]
        self.by = {c["id"]: c for c in self.items}
        self.out = load("data/pubcom_outcomes.json")
        self.buzz = load("data/pubcom_buzz.json")
        self.fixed = []       # 自動で作った結果の要約にある「計画が直った所」（文は要約ページにあるので、数とリンクだけ）
        for p in sorted(glob.glob("data/pubcom_result/*.json")):
            r = load(p)
            cid = str(r["id"])
            if r.get("fix") and cid in self.by and cid not in {x["case"] for x in self.out["changes"]}:
                self.fixed.append((cid, len(r["fix"])))
            if r.get("kinds") and cid in self.by and cid not in self.out["cases"]:
                self.out["cases"][cid] = {"answers": {k: r["kinds"].get(k, 0) for k in KINDS}}
        lost = [i for i in list(self.out["cases"]) + [x["case"] for x in self.buzz["items"]] if i not in self.by]
        if lost:
            raise SystemExit(f"一覧に無い案件: {sorted(set(lost))}")
        self.known = [c for c in self.items if c.get("people") is not None]
        self.dated = [c for c in self.items if len(c["start"]) == 10 and c.get("end")]
        self.waits = [(c, (D(c["result_date"]) - D(c["end"])).days) for c in self.items if c.get("result_date") and c.get("end")]

    def is_school(self, c):
        return bool(c.get("tag"))


def half(xs):
    """真ん中の値。偶数個で割り切れないときは小数第1位まで"""
    m = statistics.median(xs)
    return int(m) if m == int(m) else round(m, 1)


# ---------- 節ごと ----------

def tiles(d, small=False):
    t = [("all", len(d.items)), ("zero", sum(c["people"] == 0 for c in d.known)),
         ("mid", half([c["people"] for c in d.known])), ("days", half([x for _, x in d.waits]))]
    if small:
        t = t[:1] + t[2:]
    return '<ul class="gf-tiles">\n' + "\n".join(f'  <li><b>{v}</b>{T("pct_t_" + k)}</li>' for k, v in t) + "\n</ul>"


def calls(d):
    out = []
    # 年度ごと
    ys = range(min(fiscal_year(c["start"]) for c in d.items), max(fiscal_year(c["start"]) for c in d.items) + 1)
    n = collections.Counter(fiscal_year(c["start"]) for c in d.items)
    p = collections.Counter()
    for c in d.known:
        p[fiscal_year(c["start"])] += c["people"]
    top = max(p, key=lambda y: p[y])
    big = max((c for c in d.known if fiscal_year(c["start"]) == top), key=lambda c: c["people"])
    unk = [c for c in d.items if c.get("people") is None]
    body = "\n".join([T("pct_u_cases", "p", "gf-u"), cols([(f"{y % 100:02d}", n[y] or None) for y in ys]),
                      T("pct_u_people", "p", "gf-u"), cols([(f"{y % 100:02d}", p[y] if n[y] else None) for y in ys])])
    out.append(fig("fy", body, T("pct_fy_say", "p", "gf-say", y=top, n=p[top], m=big["people"]),
                   T("pct_fy_note", "p", "gf-note", u=len(unk)), wide=True))
    # 始まる月
    mon = collections.Counter(int(c["start"][5:7]) for c in d.items if len(c["start"]) >= 7)
    win = mon[12] + mon[1] + mon[2]
    out.append(fig("month", cols([(m, mon[m]) for m in (4, 5, 6, 7, 8, 9, 10, 11, 12, 1, 2, 3)]),
                   T("pct_month_say", "p", "gf-say", n=win, p=pct(win, sum(mon.values())))))
    # 日数
    lens = [(D(c["end"]) - D(c["start"])).days + 1 for c in d.dated]
    bucket = [("–29", lambda x: x < 30), ("30", lambda x: x == 30), ("31", lambda x: x == 31), ("32–35", lambda x: 32 <= x <= 35), ("36–", lambda x: x > 35)]
    out.append(fig("days", cols([(k, sum(f(x) for x in lens)) for k, f in bucket]),
                   T("pct_days_say", "p", "gf-say", n=sum(x == 30 for x in lens), all=len(lens), a=min(lens), b=max(lens))))
    # 重なり
    def months(c):
        a, b = D(c["start"]), D(c["end"])
        y, m = a.year, a.month
        while (y, m) <= (b.year, b.month):
            yield y if m >= 4 else y - 1, m
            y, m = (y + 1, 1) if m == 12 else (y, m + 1)
    grid = collections.Counter(k for c in d.dated for k in months(c))
    peak = max(grid.values())
    days = collections.Counter()
    for c in d.dated:
        for i in range((D(c["end"]) - D(c["start"])).days + 1):
            days[D(c["start"]) + datetime.timedelta(i)] += 1
    m0 = max(days.values())
    d0 = min(x for x in days if days[x] == m0)
    over = sum(any(D(c["start"]) <= datetime.date(y, 12, 29) and D(c["end"]) >= datetime.date(y + 1, 1, 3) for y in range(2006, D(d.now).year + 2)) for c in d.dated)
    order = (4, 5, 6, 7, 8, 9, 10, 11, 12, 1, 2, 3)
    rows = []
    for y in ys:
        cells = "".join((f'<td style="--v:{w(grid[y, m], peak)}"{" class=" + chr(34) + "gf-hi" + chr(34) if grid[y, m] * 2 > peak else ""}>{grid[y, m]}</td>' if grid[y, m] else "<td></td>") for m in order)
        if not n[y]:
            cells = '<td class="gf-na" colspan="12">' + T("pct_none_year") + "</td>"
        rows.append(f'<tr><th scope="row">{y}</th>{cells}</tr>')
    table = ('<table class="gf-heat">\n<thead><tr><td></td>' + "".join(f'<th scope="col">{m}</th>' for m in order) + "</tr></thead>\n<tbody>\n"
             + "\n".join(rows) + "\n</tbody>\n</table>")
    out.append(fig("over", table, T("pct_over_say", "p", "gf-say", d="@" + d0.isoformat(), n=m0, m=over), wide=True))
    # この1年
    t = D(d.now)
    a0 = (t.year - 1) * 12 + t.month - 1        # 1年前の同じ月から
    recent = sorted((c for c in d.dated if D(c["end"]).year * 12 + D(c["end"]).month - 1 >= a0), key=lambda c: (c["start"], c["end"]))
    b0 = max(max(D(c["end"]).year * 12 + D(c["end"]).month - 1 for c in recent), a0 + 11) + 1
    def pos(iso, end=False):
        x = D(iso) + datetime.timedelta(1 if end else 0)
        dim = (datetime.date(x.year + x.month // 12, x.month % 12 + 1, 1) - datetime.date(x.year, x.month, 1)).days
        return max(0.0, (x.year * 12 + x.month - 1 + (x.day - 1) / dim - a0) / (b0 - a0) * 100)
    li = []
    for c in recent:
        s, e = pos(c["start"]), pos(c["end"], True)
        open_ = c["start"] <= d.now <= c["end"]
        li.append(f'  <li{" class=" + chr(34) + "gf-now" + chr(34) if open_ else ""}><span class="gf-l">{case(c)}'
                  + (T("pch_s_open", "span", "pc-state pc-state--open") if open_ else "")
                  + f'<small>{day(c["start"])} – {day(c["end"])}</small></span>'
                  + f'<span class="gf-g" aria-hidden="true"><i style="--a:{s:.1f};--v:{e - s:.1f}"></i></span></li>')
    ticks = "".join(f"<span>{(a0 + i) % 12 + 1}</span>" for i in range(b0 - a0))
    out.append(fig("year", f'<div class="gf-gantt" style="--n:{b0 - a0}">\n<p class="gf-ticks" aria-hidden="true"><span></span><span class="gf-tk">{ticks}</span></p>\n<ul>\n'
                   + "\n".join(li) + "\n</ul>\n</div>", wide=True))
    # 人数の分布
    ppl = [c["people"] for c in d.known]
    bk = [("0", 0, 0), ("1", 1, 1), ("2–3", 2, 3), ("4–9", 4, 9), ("10–19", 10, 19), ("20–", 20, 10 ** 6)]
    cnt = [sum(a <= x <= b for x in ppl) for _, a, b in bk]
    out.append(fig("dist", cols([(k[0], v) for k, v in zip(bk, cnt)]),
                   T("pct_dist_say", "p", "gf-say", a=cnt[0], b=cnt[1], p=pct(cnt[0] + cnt[1], len(ppl))),
                   sub=T("pct_dist_s", "p", "gf-sub", n=len(ppl))))
    # 1人あたり
    per = sorted((c for c in d.known if c["people"] and c.get("opinions")), key=lambda c: -c["opinions"] / c["people"])[:5]
    r1 = lambda x: f"{x:.1f}".rstrip("0").rstrip(".")  # noqa: E731
    out.append(fig("per", hbars([(f'<span class="gf-l">{case(c)} <small>{year(c)}</small></span>', c["opinions"] / c["people"], r1(c["opinions"] / c["people"])) for c in per], "gf-h--case"),
                   T("pct_per_say", "p", "gf-say", a=per[0]["people"], b=per[0]["opinions"])))
    # 多い案件
    best = sorted(d.known, key=lambda c: (-c["people"], c["start"]))[:10]
    out.append(fig("top", hbars([(f'<span class="gf-l">{case(c)} <small>{year(c)}</small></span>', c["people"], None, "gf-c1" if d.is_school(c) else "") for c in best], "gf-h--case"),
                   legend=legend([("gf-c1", "pct_lg_school"), ("gf-c0", "pct_lg_other")]), wide=True))
    # 分野
    fn = collections.Counter(c["field"] for c in d.items)
    fp = collections.Counter()
    for c in d.known:
        fp[c["field"]] += c["people"]
    fo = sorted(FIELDS, key=lambda k: -fp[k])
    ta, tb = max(fn.values()), max(fp.values())
    rows = "\n".join(f'  <li><span class="gf-l">{T("pct_fd_" + k)}</span>{bar(fn[k], ta)}{bar(fp[k], tb)}</li>' for k in fo)
    out.append(fig("field", f'<div class="gf-h2"><p class="gf-h2h"><span></span>{T("pct_u_cases")}{T("pct_u_people")}</p>\n<ul>\n{rows}\n</ul></div>',
                   T("pct_field_say", "p", "gf-say", a=fn["place"], b=fp["place"], c=fn["health"], d=fp["health"]), wide=True))
    # 出し方
    spans = [(2007, 2009), (2010, 2012), (2013, 2015), (2016, 2018), (2019, 2021), (2023, 2026)]
    last = max(ys)
    while spans[-1][1] < last:
        spans.append((spans[-1][1] + 1, spans[-1][1] + 3))
    rows, newest = [], None
    for a, b in spans:
        s = [sum(c["by"].get(k, 0) for c in d.known if c.get("by") and c.get("by_unit") != "opinions" and a <= fiscal_year(c["start"]) <= b) for k in WAYS]
        if sum(s):
            newest = (a, b, s)
            rows.append(f'  <li><span class="gf-l"><bdi dir="ltr">{a}–{b % 100:02d}</bdi></span>{stack(s, WAYS, "gf-w-")}{nums(s, WAYS, "gf-w-", "pct_way_")}</li>')
    out.append(fig("how", '<ul class="gf-sl">\n' + "\n".join(rows) + "\n</ul>",
                   T("pct_how_say", "p", "gf-say", p=pct(newest[2][2], sum(newest[2]))),
                   legend=legend([("gf-w-" + k, "pct_way_" + k) for k in WAYS])))
    # 学校と東部
    sc = sorted((c for c in d.items if d.is_school(c)), key=lambda c: c["start"])
    rows = [(f'<span class="gf-l">{case(c)} <small>{year(c)}</small></span>', c.get("people"),
             None if c.get("people") is not None else T("pch_s_open" if c["start"] <= d.now <= c["end"] else "pch_s_wait")) for c in sc]
    out.append(fig("east", hbars(rows, "gf-h--case"),
                   T("pct_east_say", "p", "gf-say", m=half(ppl), a=round(sum(ppl) / len(ppl), 1))))
    # テーマ
    panels = []
    for th in THEMES:
        xs = sorted((c for c in d.items if c.get("theme") == th), key=lambda c: c["start"])
        if sum(c.get("people") is not None for c in xs) + (len(xs) > 1) < 2:
            continue
        panels.append(f'<div class="gf-p"><h4 data-i18n="pct_th_{th}">{E(JA["pct_th_" + th])}</h4>\n' + hbars(
            [(f'<span class="gf-l">{year(c)}</span>', c.get("people"), None if c.get("people") is not None else T("pch_s_open" if c["start"] <= d.now <= c["end"] else "pch_s_wait")) for c in xs], "gf-h--yr") + "</div>")
    out.append(fig("theme", '<div class="gf-ps">\n' + "\n".join(panels) + "\n</div>", wide=True))
    # 話題
    panels = []
    for cid, tp in d.out["topics"].items():
        c = d.by[cid]
        if sum(tp.values()) != sum(d.out["cases"][cid]["answers"].values()):
            raise SystemExit(f"{cid}: 話題の合計と回答の合計が合わない")
        panels.append(f'<div class="gf-p"><h4>{case(c)} <small>{year(c)}</small></h4>\n' + hbars(
            [(f'<span class="gf-l">{T("pct_tp_" + k)}</span>', v) for k, v in sorted(tp.items(), key=lambda x: (x[0] == "other", -x[1]))]) + "</div>")
    out.append(fig("topic", '<div class="gf-ps gf-ps--3">\n' + "\n".join(panels) + "\n</div>\n" + '<ul class="gf-list">'
                   + "".join(f'<li>{case(d.by[i])}<span class="gf-sep">：</span>{T("pct_tx_" + k)}</li>' for i, k in
                             (("2023-01", "mac"), ("52267", "kid2"), ("2024-10", "kid1"), ("2024-03", "bus"), ("49969", "was"), ("50072", "wat"))) + "</ul>", wide=True))
    return out


def results(d):
    out = []
    ids = sorted(d.out["cases"], key=lambda i: d.by[i]["start"], reverse=True)
    tot = collections.Counter()
    rows = []
    for i in ids:
        c, a = d.by[i], d.out["cases"][i]["answers"]
        tot.update(a)
        v = [a[k] for k in KINDS]
        rows.append(f'  <li><span class="gf-l">{case(c)} <small>{year(c)}・{T("pch_s_people", p=c["people"])}・{T("pch_s_opinions", o=c.get("opinions", sum(v)))}</small></span>'
                    f'{stack(v, KINDS, "gf-k-")}{nums(v, KINDS, "gf-k-", "pcs_res_k_")}</li>')
    n = sum(tot.values())
    out.append(fig("ans", '<ul class="gf-sl gf-sl--case">\n' + "\n".join(rows) + "\n</ul>",
                   T("pct_ans_say", "p", "gf-say", n=n, a=tot["fix"], p=pct(tot["fix"], n), b=tot["explain"], q=pct(tot["explain"], n)),
                   legend=legend([("gf-k-" + k, "pcs_res_k_" + k) for k in KINDS]), wide=True))
    # 直った所
    ch = d.out["changes"]
    kinds = ("explain", "action", "word", "core")
    kc = collections.Counter(x["kind"] for x in ch)
    out.append(fig("kind", hbars([(f'<span class="gf-l">{T("pct_kd_" + k)}</span>', kc[k]) for k in kinds]),
                   T("pct_kind_say", "p", "gf-say") if not kc["core"] else None, sub=T("pct_kind_s", "p", "gf-sub", n=len(ch))))
    # ことがら
    m = {k: v for k, v in d.out["mentions"].items() if k != "of"}
    out.append(fig("word", hbars([(f'<span class="gf-l">{T("pct_mn_" + k)}</span>', v) for k, v in sorted(m.items(), key=lambda x: -x[1])]),
                   sub=T("pct_word_s", "p", "gf-sub", n=d.out["mentions"]["of"])))
    blocks = []
    for i in dict.fromkeys(x["case"] for x in ch):
        c = d.by[i]
        blocks.append(f'<div class="gf-p"><h4>{case(c)} <small>{year(c)}</small></h4>\n<ul class="gf-ch">' + "".join(
            f'<li><span class="gf-tag">{T("pct_kd_" + x["kind"])}</span>{T(x["key"])}</li>' for x in ch if x["case"] == i) + "</ul></div>")
    for i, n in sorted(d.fixed, key=lambda x: d.by[x[0]]["start"]):
        blocks.insert(0, f'<div class="gf-p"><h4>{case(d.by[i])} <small>{year(d.by[i])}</small></h4>\n<p><a href="pubcom/{i}.html#result">{T("pch_s_chg", n=n)}</a></p></div>')
    out.append(fig("chg", '<div class="gf-ps gf-ps--chg">\n' + "\n".join(blocks) + "\n</div>", wide=True))
    # 同じ回答
    same = [(i, d.out["cases"][i]["same"], sum(d.out["cases"][i]["answers"].values())) for i in ids if "same" in d.out["cases"][i]]
    same.sort(key=lambda x: (-x[1] / x[2], -x[2]))
    out.append(fig("same", hbars([(f'<span class="gf-l">{case(d.by[i])} <small dir="ltr">{s} / {t}</small></span>', pct(s, t), f"{pct(s, t)}%") for i, s, t in same], "gf-h--case gf-h--2", 100), wide=True))
    # 日数
    ws = sorted(d.waits, key=lambda x: x[0]["end"], reverse=True)
    vals = [x for _, x in ws]
    out.append(fig("wait", hbars([(f'<span class="gf-l">{case(c)} <small>{day(c["result_date"])}</small></span>', v) for c, v in ws], "gf-h--case gf-h--2"),
                   T("pct_wait_say", "p", "gf-say", m=half(vals), a=min(vals), b=max(vals)), wide=True))
    # その後
    out.append(fig("after", '<ol class="gf-tl">\n' + "\n".join(f'  <li>{day(x["date"])}{T(x["key"])}</li>' for x in d.out["after"]) + "\n</ol>", wide=True,
                   note=f'<p class="gf-note"><span data-i18n="pch_src">{E(JA["pch_src"])}</span>'
                        f'<a href="{CITY}soshiki/shicokoshitsu/kouhou/media/9/2/2881.html" target="_blank" rel="noopener" data-i18n="pct_src_ayumi">{E(JA["pct_src_ayumi"])}</a>／'
                        f'<a href="{CITY}soshiki/soumu/soumu/1/1_1/5369.html" target="_blank" rel="noopener" data-i18n="pct_src_jorei">{E(JA["pct_src_jorei"])}</a>／{T("pct_src_ndl")}</p>'))
    return out


def month_range(a, b):
    y, m = int(a[:4]), int(a[5:7])
    while f"{y}-{m:02d}" <= b[:7]:
        yield f"{y}-{m:02d}"
        y, m = (y + 1, 1) if m == 12 else (y, m + 1)


def buzz(d):
    out = []
    B = d.buzz["items"]
    pages, marks = collections.Counter(x["case"] for x in B), collections.Counter()
    for x in B:
        marks[x["case"]] += x["bm"]
    best = sorted(d.known, key=lambda c: (-c["people"], c["start"]))[:10]
    more = [c for c in sorted(d.known, key=lambda c: -c["people"]) if d.is_school(c) and c not in best and pages[c["id"]]]
    tp, tm, tn = max(pages.values()), max(marks.values()), max(c["people"] for c in best)
    li = []
    for c in best + more:
        i = c["id"]
        if int(c["start"][:4]) < d.buzz["from"]:
            mid = f'<span class="gf-t gf-t--none gf-t--2">{T("pct_bz_na")}</span>'
        elif i not in d.buzz["words"]:
            mid = f'<span class="gf-t gf-t--none gf-t--2">{T("pct_bz_not")}</span>'
        else:
            mid = bar(pages[i], tp) + bar(marks[i], tm)
        li.append(f'  <li><span class="gf-l">{case(c)} <small>{year(c)}</small></span>{mid}{bar(c["people"], tn)}</li>')
    lib = "2015-02"
    out.append(fig("bz", f'<div class="gf-h2 gf-h3"><p class="gf-h2h"><span></span>{T("pct_u_pages")}{T("pct_u_marks")}{T("pct_u_people")}</p>\n<ul>\n' + "\n".join(li) + "\n</ul></div>",
                   T("pct_bz_say", "p", "gf-say", n=len(B), a=pages[lib]), wide=True))

    def flow(fid, cid, a, b, marksat, both):
        ms = list(month_range(a, b))
        pn, bn = collections.Counter(), collections.Counter()
        for x in B:
            if x["case"] == cid:
                pn[x["date"][:7]] += 1
                bn[x["date"][:7]] += x["bm"]
        lost = [m for m in pn if m not in ms]
        if lost:
            raise SystemExit(f"{fid}: 図の外の月がある {lost}")
        at = {}
        for k, (dt, _) in enumerate(marksat, 1):
            at[dt[:7]] = (at[dt[:7]] + "・" if dt[:7] in at else "") + str(k)
        lab = lambda m: str(int(m[5:]))  # noqa: E731
        body = [T("pct_u_pages", "p", "gf-u"), cols([(lab(m), pn[m], at.get(m)) for m in ms], "gf-v--m")]
        if both:
            body += [T("pct_u_marks", "p", "gf-u"), cols([(lab(m), bn[m]) for m in ms], "gf-v--m")]
        body.append('<ol class="gf-mk">' + "".join(f"<li>{day(dt)} {T(k)}</li>" for dt, k in marksat) + "</ol>")
        return fig(fid, "\n".join(body))
    out.append(flow("bzl", lib, "2015-06", "2016-03", [("2015-08-17", "pct_mk_l1"), ("2015-10-04", "pct_mk_l2"), ("2015-10-20", "pct_mk_l3")], True))
    end = max(max(x["date"] for x in B if x["case"] == "49830"), "2026-09-30")
    out.append(flow("bzs", "49830", "2025-04", end, [("2025-08-24", "pct_mk_s1"), ("2025-11-10", "pct_mk_s2"), ("2026-02-02", "pct_mk_s3")], False))
    # 種類
    ty = ("news", "tv", "net", "blog")
    a, b = (collections.Counter(x["type"] for x in B if x["case"] == i) for i in (lib, "49830"))
    ta, tb = max(a.values()), max(b.values())
    li = "\n".join(f'  <li><span class="gf-l">{T("pct_ty_" + k)}</span>{bar(a[k], ta)}{bar(b[k], tb)}</li>' for k in ty)
    names = collections.Counter(x["media"] for x in B if x.get("media"))
    out.append(fig("bzt", f'<div class="gf-h2"><p class="gf-h2h"><span></span>{T("pct_th_library")}{T("pct_th_schoolplan")}</p>\n<ul>\n{li}\n</ul></div>',
                   note=f'<p class="gf-note">{T("pct_bz_names")}<span lang="ja" translate="no">' + "・".join(f"{E(k)}{v}" for k, v in names.most_common()) + "</span></p>", wide=True))
    return out


def note(d):
    ws = "／".join(E(x) for x in d.buzz["words"].values())
    return (T("pct_bz_note", "p", "gf-foot", d="@" + d.buzz["checked"]) + "\n"
            + f'<p class="gf-foot">{T("pct_bz_words")}<span lang="ja" translate="no">{ws}</span></p>')


def blocks(d):
    g = lambda figs: '<div class="gf-grid">\n' + "\n".join(figs) + "\n</div>"  # noqa: E731
    return {PAGE: {"now": tiles(d), "calls": g(calls(d)), "results": T("pct_res_lead", "p", "section-lead", n=len(d.out["cases"])) + "\n" + g(results(d)),
                   "buzz": g(buzz(d)) + "\n" + note(d)},
            "pubcom.html": {"mini": tiles(d, True)}}


def render(src, name, body, page):
    pat = re.compile(rf"([ \t]*)<!-- PCT:{name}:BEGIN.*?<!-- PCT:{name}:END -->\n", re.S)
    m = pat.findall(src)
    if len(m) != 1:
        raise SystemExit(f"{page}: PCT:{name} の場所が見つからない")
    ind = m[0]
    new = (f"{ind}<!-- PCT:{name}:BEGIN（build_pubcom_trends.py が生成。手で直さない） -->\n"
           + "".join(ind + x + "\n" for x in body.split("\n")) + f"{ind}<!-- PCT:{name}:END -->\n")
    return pat.sub(lambda _: new, src, count=1)


# 新聞・SNSの話題に書いてよい媒体の名前（2026-12-29）。個人のブログや投稿は名前を載せない
MEDIA = {"朝日新聞", "毎日新聞", "読売新聞", "中日新聞", "日本経済新聞", "産経新聞", "東京新聞", "佐賀新聞", "時事通信", "共同通信",
         "NHK", "建設通信新聞", "建通新聞"}


def verify():
    d, bad = Data(), []
    for cid, c in d.out["cases"].items():
        a = c["answers"]
        if set(a) != set(KINDS) or min(a.values()) < 0:
            bad.append(f"{cid}: 回答の分かれ方の形がちがう")
        if c.get("same", 0) > sum(a.values()):
            bad.append(f"{cid}: 同じ回答の数が、回答の数より多い")
    for cid, t in d.out["topics"].items():
        if sum(t.values()) != sum(d.out["cases"][cid]["answers"].values()):
            bad.append(f"{cid}: 話題の合計と回答の合計が合わない")
        bad += [f"{cid}: 辞書に無い話題 {k}" for k in t if "pct_tp_" + k not in JA]
    if len({x["key"] for x in d.out["changes"]}) != len(d.out["changes"]):
        bad.append("計画が直った所に同じ文が2つある")
    for x in d.buzz["items"]:
        if set(x) - {"case", "date", "type", "bm", "media"} or x["type"] not in ("news", "tv", "net", "blog"):
            bad.append(f"話題のデータに書いてよいのは案件・日付・種類・数・媒体の名前だけ: {x}")
        if ("media" in x) != (x["type"] in ("news", "tv")) or x.get("media", "NHK") not in MEDIA:
            bad.append(f"媒体の名前がちがう: {x}")
        if not re.fullmatch(r"20\d\d-\d\d-\d\d", x["date"]) or not isinstance(x["bm"], int) or x["bm"] < 0:
            bad.append(f"話題の日付か数がちがう: {x}")
    with open(PAGE, encoding="utf-8") as f:
        sec = re.search(r'<section class="section section-alt" id="buzz">.*?</section>', f.read(), re.S)
    if not sec or re.search(r'href="https?:', sec.group(0)):
        bad.append("新聞・SNSの節が無いか、外へのリンクがある（載せるのは数・日付・媒体の名前だけ）")
    want = {k: set(re.findall(r"\{(\w+)\}", v)) for k, v in JA.items() if k.startswith("pct_")}
    for p in sorted(glob.glob("data/i18n/*.json")):
        for k, v in load(p).items():
            if k in want and set(re.findall(r"\{(\w+)\}", v)) != want[k]:
                bad.append(f"{os.path.basename(p)} {k}: 文の中の {{}} が日本語とちがう")
    return bad


def main():
    if "--verify" in sys.argv:
        bad = verify()
        print("\n".join(bad) if bad else "パブコメの傾向のデータは合格")
        sys.exit(1 if bad else 0)
    check = "--check" in sys.argv
    stale = []
    for page, parts in blocks(Data()).items():
        with open(page, encoding="utf-8") as f:
            src = f.read()
        new = src
        for name, body in parts.items():
            new = render(new, name, body, page)
        if new != src:
            stale.append(page)
            if not check:
                with open(page, "w", encoding="utf-8") as f:
                    f.write(new)
    if check and stale:
        print("パブコメの傾向のグラフが古い: " + ", ".join(stale))
        sys.exit(1)
    print("パブコメの傾向のグラフは最新" if check else f"書き出し: {len(stale)} ページ")


if __name__ == "__main__":
    main()
