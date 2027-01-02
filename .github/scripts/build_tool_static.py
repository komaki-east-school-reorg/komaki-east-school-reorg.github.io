#!/usr/bin/env python3
"""ツールのページに、JavaScript を動かさなくても読める本文を書く（2026-12-15 ユーザー指示
「パブコメジェネレータや東部たんけんクイズ単独でも検索エンジンや生成AIからのアクセスに掛かりやすく」）。

生成AIのクローラの多くは JavaScript を実行しないので、JS で組み立てる2つのツールの中身
（意見を募集している案件、クイズのテーマと問い）が見えない。そこで同じ中身を日本語で HTML にも書く。

  pubcom.html ：#pcg の直後に「意見を募集している案件」（案件名・募集期間・担当課・要約ページ・
                この案件で意見文をつくる）。元は data/pubcom.json の gen（ジェネレータが選ばせる全案件）と、
                data/pubcom_summary_index.json の控え（募集が終わっても要約ページは残すため）。
                市のページへのリンクは張らない（サイトの中だけ）。募集中かどうかは pubcom.js の openCases() と同じく
                「始まり ≦ 今日（日本時間）≦ 終わり」で決める。#cases の「これまでの意見募集」の一覧も、
                data/pubcom_history.json（build_pubcom_history.py）から日本語で書く（2026-12-29）。終わった案件は要約ページのあるものだけを別の一覧に。
                今日の日付で中身が変わるので、毎朝の fetch-news.yml で作り直す（--check も今日の日付で比べる）。
  quiz.html   ：#east-quiz の直後に「テーマと問題の例」（テーマ名・問題数・問いを1つ）。**答えは出さない**
                （ユーザー決定）。サイトの中に確かめ先（more）がある問いを優先し、その飛び先へのリンクを付ける
                （js/quiz.js の moreHref と同じ規則）。無いテーマは出典の名前だけ。

書く場所は <!-- TOOL-STATIC:BEGIN … --> 〜 <!-- TOOL-STATIC:END --> の間だけ。手で直さないこと。
JS が動けば pubcom.js / quiz.js が同じ中身を表示言語で出し、この部分を隠す（#pcg-static / #quiz-static）。
llms-full.txt にも同じものを入れる（build_llms.py が items() を使う）。

使い方:  python3 .github/scripts/build_tool_static.py          # 書き出す
         python3 .github/scripts/build_tool_static.py --check  # 古ければ exit 1（site_lint.py が警告）
毎日の fetch-news.yml が data/pubcom.json を作ったあとに回す。クイズの問いを直したときも回す。
"""
import collections
import datetime
import html
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_pubcom_history import fiscal_year  # noqa: E402

BEGIN = "<!-- TOOL-STATIC:BEGIN（build_tool_static.py が生成。手で直さない） -->"
END = "<!-- TOOL-STATIC:END -->"
BLOCK_RE = re.compile(r"[ \t]*<!-- TOOL-STATIC:BEGIN.*?<!-- TOOL-STATIC:END -->\n?", re.S)
# 書き込む位置（この行の直後）。ページの形が変わったら直す。
ANCHOR = {
    "pubcom.html": '<div class="pcg" id="pcg" hidden></div>\n',
    "quiz.html": None,   # #east-quiz の閉じタグの直後（下の quiz_anchor）
}


def load(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def esc(s):
    return html.escape(str(s), quote=True)


def jdate(d):
    y, m, dd = (int(x) for x in d.split("-"))
    return f"{y}年{m}月{dd}日"


def more_href(more):
    """js/quiz.js の moreHref と同じ：「ページ#id」ならそのページ、「id」だけなら history.html。"""
    if "#" in more:
        return more
    return "history.html#" + more


def today():
    return (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=9)).strftime("%Y-%m-%d")


def pubcom_items():
    """（id, 題名, 始まり, 終わり, 担当課, 要約ページの有無）を、終わりの日の新しい順に。"""
    d = load("data/pubcom.json")
    idx = load("data/pubcom_summary_index.json")
    ids = set(idx.get("ids", []))
    seen, out = set(), []
    for c in list(d.get("gen") or d.get("items") or []) + list((idx.get("cases") or {}).values()):
        if not c.get("id") or c["id"] in seen:
            continue
        seen.add(c["id"])
        out.append({"id": c["id"], "title": c.get("title", ""), "start": c.get("start", ""), "end": c.get("end", ""),
                    "dept": c.get("dept", ""), "summary": c["id"] in ids})
    out.sort(key=lambda c: (c["end"], c["id"]), reverse=True)
    return out


def summary_cases():
    """要約ページのある案件だけを、data/pubcom_summary_index.json の控えから（build_llms.py 用）。
    要約ページと同じ工程（pubcom-summary.yml の build_pubcom_pages.py）で作られるので、llms.txt とずれない。"""
    idx = load("data/pubcom_summary_index.json")
    cases = idx.get("cases") or {}
    out = [{"id": i, "title": cases[i].get("title", ""), "start": cases[i].get("start", ""), "end": cases[i].get("end", ""),
            "dept": cases[i].get("dept", ""), "summary": True} for i in idx.get("ids", []) if i in cases]
    out.sort(key=lambda c: (c["end"], c["id"]), reverse=True)
    return out


def quiz_items():
    """テーマごとに（名前, 問題数, 例の問い, 確かめ先, 出典）。テーマは a〜 の順。"""
    q = load("data/quiz/ja.json")
    d = load("data/quiz_meta.json").get("d", {})
    by = collections.defaultdict(list)
    for it in q.get("items", []):
        by[it["theme"]].append(it)
    out = []
    for th in sorted(by):
        qs = sorted(by[th], key=lambda i: (d.get(i["id"], 9), i["id"]))
        # サイトの中に確かめ先がある問い → 公式サイトが出典の問い → いちばんやさしい問い
        pick = ([i for i in qs if i.get("more")] or [i for i in qs if "公式" in (i.get("src") or "")] or qs)[0]
        out.append({"theme": th, "name": q["ui"].get("th_" + th, th), "n": len(by[th]), "q": pick["q"],
                    "href": more_href(pick["more"]) if pick.get("more") else None,
                    "src": None if pick.get("more") else pick.get("src")})
    return out, len(q.get("items", []))


def pubcom_split():
    now = today()
    items = pubcom_items()
    open_ = [c for c in items if c["start"] and c["end"] and c["start"] <= now <= c["end"]]
    done = [c for c in items if c not in open_ and c["summary"] and c["end"] and c["end"] < now]
    return open_, done


def pubcom_line(c, gen):
    when = f"{jdate(c['start'])}〜{jdate(c['end'])}" if c["start"] and c["end"] else ""
    meta = "・".join(x for x in (f"募集期間 {when}" if when else "", f"担当 {c['dept']}" if c["dept"] else "") if x)
    links = []
    if c["summary"]:
        links.append(f'<a href="pubcom/{esc(c["id"])}.html">この案件の要約を読む</a>')
    if gen:
        links.append(f'<a href="pubcom.html?id={esc(c["id"])}">この案件で意見文をつくる</a>')
    return (f'    <li><strong>{esc(c["title"])}</strong>' + (f'（{esc(meta)}）' if meta else "")
            + "".join("　" + l for l in links) + "</li>")


def pubcom_block():
    open_, done = pubcom_split()
    lines = ['<div class="tool-static" id="pcg-static">',
             '  <h3 class="tool-static-h">いま意見を募集している案件</h3>',
             '  <p>案件を選ぶと、計画案のどの箇所について書くかを選び、問いに答えながら意見文を組み立てられます。'
             '提出の方法と締め切りは、市の案件ページで確かめてください。</p>']
    if open_:
        lines += ['  <ul class="tool-static-list">'] + [pubcom_line(c, True) for c in open_] + ['  </ul>']
    else:
        lines.append('  <p>いま募集している案件はありません。</p>')
    if done:
        lines += ['  <h3 class="tool-static-h">募集が終わった案件（要約のページは残しています）</h3>',
                  '  <ul class="tool-static-list">'] + [pubcom_line(c, False) for c in done] + ['  </ul>']
    lines.append("</div>")
    return lines


PCH_BEGIN = "<!-- PCH-STATIC:BEGIN（build_tool_static.py が生成。手で直さない） -->"
PCH_END = "<!-- PCH-STATIC:END -->"
PCH_RE = re.compile(r"[ \t]*<!-- PCH-STATIC(?::BEGIN.*?<!-- PCH-STATIC:END)? ?-->\n", re.S)


def era(y):
    """2025 → 令和7年度（2025年度）"""
    n = f"平成{y - 1988}" if y < 2019 else "令和" + ("元" if y == 2019 else str(y - 2018))
    return f"{n}年度（{y}年度）"


def history_block():
    """これまでの意見募集（pubcom.html#cases）の、JavaScript なしで読む一覧。"""
    items = load("data/pubcom_history.json")["items"]
    ids, now, lines, fy = set(load("data/pubcom_summary_index.json").get("ids", [])), today(), [], None
    for c in items:
        y = fiscal_year(c["start"])
        if y != fy:
            if fy is not None:
                lines.append("</ul>")
                for g in range(fy - 1, y, -1):
                    lines += [f'<h3 class="pch-fy">{era(g)}</h3>', '<p class="pch-gap">市の一覧にも広報にも、案件が見つかっていません。</p>']
            lines += [f'<h3 class="pch-fy">{era(y)}</h3>', '<ul class="pch-list">']
            fy = y
        name = esc(c["title"])
        if c.get("url"):
            name = f'<a href="{esc(c["url"])}" target="_blank" rel="noopener">{name}</a>'
        n = ("" if "people" not in c else f'・{c["people"]}人' + (f'・意見{c["opinions"]}件' if c.get("opinions") else ""))
        if c["start"] <= now <= c.get("end", ""):
            n = "・募集中"
        when = f'{jdate(c["start"])}〜{jdate(c["end"])}' if c.get("end") else "募集の日付は未確認"
        if c.get("result_date"):
            n += f"・結果の公表 {jdate(c['result_date'])}"
        if re.match(r"\d", c.get("final", "")):
            n += ("・市議会で可決 " if c.get("final_by") == "council" else "・計画が決まった時期 ") + (jdate(c["final"]) if len(c["final"]) == 10 else f"{int(c['final'][:4])}年{int(c['final'][5:])}月")
        tail = f'　<a href="pubcom/{c["id"]}.html">要約を読む →</a>' if c["id"] in ids else ""
        lines.append(f'<li class="pch-item"><span class="pch-name">{name}</span>（{when}・{esc(c.get("dept", ""))}{n}）{tail}</li>')
    return lines + ["</ul>"]


def render_history(src):
    ind = " " * 10
    block = ind + PCH_BEGIN + "\n" + "".join(ind + x + "\n" for x in history_block()) + ind + PCH_END + "\n"
    if len(PCH_RE.findall(src)) != 1:
        raise SystemExit("pubcom.html: これまでの意見募集（PCH-STATIC）の場所が見つからない")
    return PCH_RE.sub(lambda _: block, src, count=1)


PCC_BEGIN = "<!-- PCC:BEGIN（build_tool_static.py が生成。手で直さない） -->"
PCC_RE = re.compile(r"[ \t]*<!-- PCC:BEGIN.*?<!-- PCC:END -->\n", re.S)
CASE_CARDS = 8   # 案件のカードの上限（募集中は必ず出し、残りを新しい順に）


def render_cases(src):
    """pubcom.html の冒頭の案件カード（2027-01-03 ユーザー指示「上部から各案件に飛べるように」）。
    札と日付の表示言語、締め切りが過ぎたあとの切り替えは js/main.js の PUBCOM CASE CARDS。"""
    ja = load("data/i18n/ja.json")
    open_, done = pubcom_split()
    out = [PCC_BEGIN, f'<p class="pcc-h" id="case-cards" data-i18n="pcc_h">{ja["pcc_h"]}</p>', '<ul class="pcc">']
    for c in open_ + done[:max(0, CASE_CARDS - len(open_))]:
        state = "open" if c in open_ else "closed"
        name = esc(re.sub(r"(に関するパブリックコメント|に係る意見募集について)$", "", c["title"]))
        name = f'<span class="pcc-name" data-hl="{esc(c["title"])}">{name}</span>'
        if c["summary"]:
            name = f'<a class="pcc-main" href="pubcom/{esc(c["id"])}.html">{name}<span class="pcc-go" data-i18n="pcc_sum">{ja["pcc_sum"]}</span></a>'
        gen = (f'<a class="pcc-gen" href="pubcom.html?id={esc(c["id"])}#generator" data-i18n="pcc_gen">{ja["pcc_gen"]}</a>' if state == "open" else "")
        badges = "".join(f'<span class="pcs-state pcs-state--{s}" data-i18n="pcs_state_{s}"{"" if s == state else " hidden"}>{ja["pcs_state_" + s]}</span>'
                         for s in ("open", "closed"))
        out.append(f'  <li class="pcc-item" data-start="{c["start"]}" data-end="{c["end"]}">'
                   f'<p class="pcc-meta">{badges} '
                   f'<span class="pcc-when">{jdate(c["start"])}〜{jdate(c["end"])}</span></p>{name}{gen}</li>')
    out += ["</ul>", "<!-- PCC:END -->"]
    if len(PCC_RE.findall(src)) != 1:
        raise SystemExit("pubcom.html: 案件カード（PCC）の場所が見つからない")
    return PCC_RE.sub(lambda _: "".join("      " + x + "\n" for x in out), src, count=1)


def quiz_block():
    items, total = quiz_items()
    lines = ['<div class="tool-static" id="quiz-static">',
             '  <h3 class="tool-static-h">テーマと問題の例</h3>',
             f'  <p>小牧市東部（桃花台・篠岡地区）の{len(items)}のテーマから、全{total}問を出題します。'
             '下は各テーマの問いの例です（答えは、遊んで確かめてください）。</p>',
             '  <ul class="tool-static-list">']
    for it in items:
        tail = ""
        if it["href"]:
            tail = f'　<a href="{esc(it["href"])}">答えを確かめられるページ →</a>'
        elif it["src"]:
            tail = f'（出典：{esc(it["src"])}）'
        lines.append(f'    <li><strong>{esc(it["name"])}</strong>（{it["n"]}問）　例：{esc(it["q"])}{tail}</li>')
    lines += ["  </ul>", "</div>"]
    return lines


def render(page, src):
    base = BLOCK_RE.sub("", src)
    if page == "pubcom.html":
        base = render_history(base)
        base = render_cases(base)
    body = pubcom_block() if page == "pubcom.html" else quiz_block()
    if page == "pubcom.html":
        anchor = ANCHOR[page]
        indent = "      "
    else:
        m = re.search(r'( *)<div class="east-quiz" id="east-quiz" hidden>.*?\n\1</div>\n', base, re.S)
        if not m:
            raise SystemExit("quiz.html: #east-quiz が見つからない")
        anchor = m.group(0)
        indent = m.group(1)
    if anchor not in base:
        raise SystemExit(f"{page}: 書き込む位置が見つからない")
    block = indent + BEGIN + "\n" + "".join(indent + l + "\n" for l in body) + indent + END + "\n"
    return base.replace(anchor, anchor + block, 1)


def main():
    check = "--check" in sys.argv
    stale = []
    for page in ("pubcom.html", "quiz.html"):
        with open(page, encoding="utf-8") as f:
            src = f.read()
        new = render(page, src)
        if new != src:
            stale.append(page)
            if not check:
                with open(page, "w", encoding="utf-8") as f:
                    f.write(new)
    if check:
        if stale:
            print("ツールのページの静的な本文が古い: " + ", ".join(stale))
            sys.exit(1)
        print("ツールのページの静的な本文は最新")
    else:
        print(f"書き出し: {len(stale)} ページ")


if __name__ == "__main__":
    main()
