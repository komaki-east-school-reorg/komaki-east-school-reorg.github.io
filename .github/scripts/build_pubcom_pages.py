#!/usr/bin/env python3
"""パブリックコメント案件の要約ページ（pubcom/<ID>.html）を生成する。

2026-12-06 ユーザー指示「最新のパブリックコメント案件を取得したら、その内容を要約する個別ページを
作成」。要約の中身は data/pubcom_summary/<ID>.json（pubcom-summary.yml の AI が書き、
check_pubcom_summary.py と検証AIを通ったもの）。このスクリプトは中身を作らず、ページの形にするだけ。

  ・静的な本文は日本語（検索エンジンと JavaScript 無効の読者のため）。外国語は js/main.js の
    PUBCOM SUMMARY が JSON から描き直す。見出しなど決まった文は辞書キー pcs_*（13辞書）。
  ・ヘッダ・問い合わせ先・共有・フッタは pubcom.html（パブコメジェネレータ）から写す。
  ・案件の題名・期間・担当課・提出方法・案件ページの URL は data/pubcom.json（items か gen）から。
    一覧から外れた案件は data/pubcom_summary_index.json の控え（cases）から。**募集が終わってもページは残す**。
  ・sitemap.xml の PUBCOM:BEGIN〜END を作り直す。要約が消えたらページも消す。
  ・新しいページは data/site-updates.json の先頭に1行（auto_key「pubcom-summary:<ID>」）。生成時だけ。

使い方:
  python3 .github/scripts/build_pubcom_pages.py            # 生成・更新
  python3 .github/scripts/build_pubcom_pages.py --check    # 古ければ exit 1（auto_gates.py check 28）
  python3 .github/scripts/build_pubcom_pages.py --pending [--skip=ID,ID]
      # 要約がまだ無く、資料の本文が取れている一覧の案件のページIDを1つ出す（無ければ何も出さない）

生成物は手編集しないこと。
"""
import datetime
import glob
import html as htmlmod
import json
import os
import re
import sitemap_txt
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_qa_pages import HREFLANG, SITE, SITE_NAME, chunk  # noqa: E402
import build_site_maps as site_maps  # noqa: E402

OUT_DIR = "pubcom"
DATA_DIR = "data/pubcom_summary"
RESULT_DIR = "data/pubcom_result"        # 結果の要約（pubcom-result.yml。2026-12-27）
SRC_DIR = "data/official_pages/pubcom_cases"
PUBCOM_JSON = "data/pubcom.json"
SITE_UPDATES = "data/site-updates.json"
INDEX_JSON = "data/pubcom_summary_index.json"   # 要約のある案件の一覧（community.html#pubcom と pubcom.html が読む）
SEEN = []   # いま作っているページに書いた実例の id
EXAMPLES = "data/pubcom_examples.json"   # 東部のいま・ほかの市の実例（確かめ済みの一覧。2026-12-13）
GEN_CASES = "data/pubcom_gen/cases"      # パブコメジェネレータの箇所の中身（「この点で意見を書く」の飛び先）
FRAME_PAGE = "pubcom.html"
# この日以降に募集が終わる案件だけを要約する（fetch_pdf_docs.py の SUMMARY_SINCE と同じ）
SUMMARY_SINCE = "2026-11-27"
UPDATE_MAX_CHARS = 45
RELS = [("east", "pcs_rel_east", "東部地域（桃花台・篠岡）との関わり", "town.svg"),
        ("edu", "pcs_rel_edu", "学校再編・教育の質との関わり", "school.svg"),
        ("kids", "pcs_rel_kids", "子ども・若い世代を増やすことへの関わり", "family.svg")]
TAIL = re.compile(r"\s*(に係る意見募集について|に関するパブリックコメント意見募集|に関するパブリックコメント|"
                  r"に係るパブリックコメント|に対する意見募集)$")
E = htmlmod.escape


def short_title(t):
    return TAIL.sub("", t).strip()


def plain(s):
    s = re.sub(r"<small>.*?</small>", "", s, flags=re.S)
    s = re.sub(r"<[^>]+>", "", s)
    return re.sub(r"\s+", " ", htmlmod.unescape(s)).strip()


def jdate(iso):
    y, m, d = (int(x) for x in iso.split("-"))
    return f"{y}年{m}月{d}日"


def cases():
    with open(PUBCOM_JSON, encoding="utf-8") as f:
        pc = json.load(f)
    out = {}
    for key in ("gen", "items"):          # items を後にして、ピックアップの情報を優先する
        for it in pc.get(key, []):
            out[it["id"]] = it
    return out, [it["id"] for it in pc.get("items", [])]


def summaries():
    out = {}
    for p in sorted(glob.glob(os.path.join(DATA_DIR, "*.json"))):
        with open(p, encoding="utf-8") as f:
            d = json.load(f)
        out[str(d["id"])] = d
    return out


def results():
    """案件ID → 結果の要約。要約ページのある案件だけに使う。"""
    out = {}
    for p in sorted(glob.glob(os.path.join(RESULT_DIR, "*.json"))):
        with open(p, encoding="utf-8") as f:
            d = json.load(f)
        out[str(d["id"])] = d
    return out


KIND_KEYS = {"fix": "pcs_res_k_fix", "in": "pcs_res_k_in", "later": "pcs_res_k_later", "explain": "pcs_res_k_explain", "out": "pcs_res_k_out"}
WAY_KEYS = {"post": "pcs_res_post", "mail": "pcs_res_mail", "fax": "pcs_res_fax", "hand": "pcs_res_hand", "form": "pcs_res_form"}


def result_section(res, case, k, kh):
    """結果の節（#result、2026-12-27 ユーザー承認）。市の原文は出さず、当サイトの言葉の要約と数だけ。
    結果がまだの案件は、募集が終わってから見える1行だけ（main.js が pcs-send-closed を日付で切り替える）。
    文は data/pubcom_result/<ID>.json の lang（data-pcr）、数は言語によらない。"""
    if not res:
        return f'''      <p class="pcs-send-closed" id="result" data-i18n="pcs_res_wait" hidden>{k("pcs_res_wait")}</p>\n''', ""
    c, j = res.get("counts") or {}, (res.get("lang") or {}).get("ja")
    lab = lambda key: f'<span data-i18n="{key}">{k(key)}</span>'     # noqa: E731
    dl = []
    for key, name in (("people", "pcs_res_people"), ("opinions", "pcs_res_opinions")):
        if key in c:
            dl.append(f"<div><dt>{lab(name)}</dt><dd>{c[key]}</dd></div>")
    ways = [w for w in WAY_KEYS if (c.get("by") or {}).get(w)]
    if ways:
        tot = sum(c["by"][w] for w in ways)     # 出し方の割合の積み上げ棒（2026-12-29。部品は css の .gf-s）
        dl.append(f"<div class=\"pcs-res-by\"><dt>{lab('pcs_res_by')}</dt><dd class=\"pcs-res-ways\"><span class=\"gf-s\" aria-hidden=\"true\">"
                  + "".join(f'<i class="gf-w-{w}" style="--v:{round(c["by"][w] / tot * 100, 1)}"></i>' for w in ways) + "</span>"
                  + "".join(f'<span class="gf-n"><span><i class="gf-w-{w}" aria-hidden="true"></i>{lab(WAY_KEYS[w])} {c["by"][w]}</span></span>' for w in ways) + "</dd></div>")
    out = [f'        <dl class="pcs-res-n">{"".join(dl)}</dl>'] if dl else []
    nos = lambda x: (f'<p class="pcs-where">{lab("pcs_res_no")}{", ".join(str(n) for n in x["nos"])}</p>'     # noqa: E731
                     if x.get("nos") else "")
    chip = lambda kd: f'<span class="pcs-res-k pcs-res-k--{kd}" data-i18n="{KIND_KEYS[kd]}">{k(KIND_KEYS[kd])}</span>'     # noqa: E731
    if not j:
        out.append(f'        <p data-i18n="pcs_res_zero">{k("pcs_res_zero")}</p>')
    else:
        out.insert(0, f'        <p class="pcs-res-lead" data-pcr="lead">{E(j["lead"])}</p>')
        out.append(f'        <h3 class="pcs-res-h" data-i18n="pcs_res_fix_h">{k("pcs_res_fix_h")}</h3>')
        if res["fix"]:
            out.append('        <ul class="pcs-res-fix">\n' + "\n".join(
                f'          <li><p data-pcr="fix.{i}">{E(t)}</p>{nos(x)}</li>'
                for i, (x, t) in enumerate(zip(res["fix"], j["fix"]))) + "\n        </ul>")
        else:
            out.append(f'        <p data-i18n="pcs_res_nofix">{k("pcs_res_nofix")}</p>')
        out.append(f'        <h3 class="pcs-res-h" data-i18n="pcs_res_topics_h">{k("pcs_res_topics_h")}</h3>')
        for i, (x, t) in enumerate(zip(res["topics"], j["topics"])):
            out.append(f'''        <div class="pcs-res-t">
          <h4 data-pcr="topics.{i}.h">{E(t["h"])}</h4>
          <p><strong data-i18n="pcs_res_op">{k("pcs_res_op")}</strong><span data-pcr="topics.{i}.op">{E(t["op"])}</span></p>
          <p><strong data-i18n="pcs_res_ans">{k("pcs_res_ans")}</strong><span data-pcr="topics.{i}.ans">{E(t["ans"])}</span></p>
          <p class="pcs-res-ks">{"".join(chip(kd) for kd in KIND_KEYS if kd in x["k"])}</p>{nos(x)}
        </div>''')
        if res.get("kinds"):
            top = max(res["kinds"].values()) or 1
            out.append(f'        <h3 class="pcs-res-h" data-i18n="pcs_res_kinds_h">{k("pcs_res_kinds_h")}</h3>')
            out.append('        <ul class="pcs-res-bars">\n' + "\n".join(
                f'          <li>{chip(kd)}<span class="pcs-res-bar" aria-hidden="true"><i class="pcs-res-k--{kd}" style="inline-size:{round(res["kinds"][kd] / top * 100)}%"></i></span><b>{res["kinds"][kd]}</b></li>'
                for kd in KIND_KEYS) + "\n        </ul>")
            out.append(f'        <p class="pcs-where" data-i18n="pcs_res_kinds_note">{k("pcs_res_kinds_note")}</p>')
        out.append(f'        <p class="pcs-auto" data-i18n="pcs_res_note">{k("pcs_res_note")}</p>')
        out.append(mine_section(str(res["id"]), res, k)[0])
    out.append(f'        <p><a class="card-link" href="{E(case["url"])}" target="_blank" rel="noopener" data-i18n="pcs_res_city">{k("pcs_res_city")}</a></p>')
    body = "\n".join(out)
    return "", f'''  <section class="section section-alt" id="result"{" data-res" if j else ""}>
    <div class="container pcs-wrap">
      <h2 class="section-title" data-i18n-html="pcs_res_h">{kh("pcs_res_h")}</h2>
      <div class="pcs-res">
        <img class="pcs-res-ill" src="img/illust/voices.svg" alt="" width="160" height="120" loading="lazy" decoding="async">
{body}
      </div>
    </div>
  </section>

'''


MINE_STRINGS = ("pcm_empty", "pcm_busy", "pcm_fail", "pcm_file_ng", "pcm_sum", "pcm_st_yes", "pcm_st_near",
                "pcm_st_no", "pcm_chosen", "pcm_fixn", "pcm_near", "pcm_no", "pcm_none", "pcm_again",
                "pcm_topic", "pcm_topics", "pcm_others", "pcm_fix", "pcm_save", "pcm_ai", "pcm_copied",
                "pcm_copy_ng", "pcm_more", "pcm_note")


def mine_section(cid, res, k):
    """「あなたの意見は、どう扱われたか」（#pcm、2026-12-27 ユーザー承認）。照らし合わせは js/pubcom-mine.js が端末の中で行う。
    data/pubcom_match/<ID>.json がある案件だけ。意見ごとの表が無い資料の案件は、できないことを1行で伝える。"""
    if not (res.get("lang") or {}).get("ja"):
        return "", ""
    if not os.path.exists(f"data/pubcom_match/{cid}.json"):
        return f'''        <h3 class="pcs-res-h" id="pcm" data-i18n="pcm_h">{k("pcm_h")}</h3>
        <p data-i18n="pcm_notable">{k("pcm_notable")}</p>''', ""
    s = lambda name, key: f'<span data-m="{name}" data-i18n="{key}">{k(key)}</span>'     # noqa: E731
    strings = "".join(s(x[4:], x) for x in MINE_STRINGS) + s("no_label", "pcs_res_no") + "".join(s("k_" + x, y) for x, y in KIND_KEYS.items())
    return f'''        <div class="pcm" id="pcm">
          <h3 class="pcs-res-h" data-i18n="pcm_h">{k("pcm_h")}</h3>
          <p data-i18n="pcm_lead">{k("pcm_lead")}</p>
          <p><button type="button" class="btn" id="pcm-use" data-i18n="pcm_use" hidden>{k("pcm_use")}</button></p>
          <label class="pcm-label" for="pcm-text" data-i18n="pcm_paste">{k("pcm_paste")}</label>
          <textarea id="pcm-text" rows="5" dir="auto"></textarea>
          <div class="pcm-in">
            <button type="button" class="btn" id="pcm-run" data-i18n="pcm_run">{k("pcm_run")}</button>
            <label class="pcm-file"><span data-i18n="pcm_file">{k("pcm_file")}</span> <input type="file" id="pcm-file" accept=".txt,.md,.csv,text/plain"></label>
          </div>
          <p class="pcs-where" data-i18n="pcm_file_note">{k("pcm_file_note")}</p>
          <p class="pcm-msg" id="pcm-msg" role="status"></p>
          <div id="pcm-out" tabindex="-1" hidden></div>
          <div hidden>{strings}</div>
        </div>''', '<script src="js/pubcom-mine.js"></script>\n'


def examples():
    with open(EXAMPLES, encoding="utf-8") as f:
        d = json.load(f)
    return {g: {x["id"]: x for x in d.get(g, [])} for g in ("now", "ex")}


CASE_KEYS = ("id", "title", "start", "end", "dept", "url", "submit", "result")


def kept_cases():
    """要約を作った案件の控え（題名・期間・担当課・案件ページ・提出方法）。募集が終わり、市の一覧や data/pubcom.json から
    外れても、要約ページをずっと残すため（2026-12-13 ユーザー指示「案件終了後も要約の各ページは残す」）。"""
    try:
        with open(INDEX_JSON, encoding="utf-8") as f:
            return json.load(f).get("cases", {})
    except (OSError, ValueError):
        return {}


def gen_topics(cid):
    """ジェネレータにある箇所のキー（箇所の中身がまだ無い案件は空）。"""
    p = os.path.join(GEN_CASES, f"{cid}.json")
    if not os.path.exists(p):
        return set()
    with open(p, encoding="utf-8") as f:
        return {b["k"] for b in json.load(f)["base"]}


def tie_cards(cid, key, r, ties, lib, case, k):
    """観点ごとの場面のカード（2026-12-13 ユーザー指示「具体的に、実際の例を示して意見に活かせるように」）。
    案に書いてあること → 東部のいま → ほかの市の実例 → 意見にするなら → ジェネレータへ。
    どの【事実】・どの一覧の項目を使うかは ties、見出しと「意見にするなら」は言語ごとの rel.<観点>.ties。"""
    topics, out = gen_topics(cid), []

    def fact(i):
        f = r["facts"][i]
        return (f'''            <p class="rev-fact"><strong data-i18n="pcs_plan_label">{k("pcs_plan_label")}</strong><span data-pcs="rel.{key}.facts.{i}.text">{E(f["text"])}</span> '''
                f'''<span class="pcs-where">（<span data-i18n="pcs_where">{k("pcs_where")}</span><span data-pcs="rel.{key}.facts.{i}.where">{E(f["where"])}</span>）</span></p>''')
    for i, (t, w) in enumerate(zip(ties, r["ties"])):
        rows = [fact(n) for n in t["f"]]
        for nid in t.get("now", []):
            x = lib["now"][nid]
            rows.append(f'''            <p class="rev-fact"><strong data-i18n="pcs_now_label">{k("pcs_now_label")}</strong><span data-pcx="now.{nid}.t">{E(x["lang"]["ja"]["t"])}</span> '''
                        f'''<a class="pcs-src" href="{E(x["link"])}" data-i18n="pcs_now_link">{k("pcs_now_link")}</a></p>''')
        for eid in t.get("ex", []):
            x = lib["ex"][eid]
            j = x["lang"]["ja"]
            src = "、".join(f'<a href="{E(u["url"])}" target="_blank" rel="noopener" lang="ja" translate="no">{E(u["t"])}</a>' for u in x["src"])
            rows.append(f'''            <div class="pcs-ex"{"" if eid in SEEN else f' id="ex-{eid}"'}>
              <p class="pcs-ex-h"><strong data-i18n="pcs_ex_label">{k("pcs_ex_label")}</strong><span data-pcx="ex.{eid}.h">{E(j["h"])}</span></p>
              <p data-pcx="ex.{eid}.t">{E(j["t"])}</p>
              <p class="pcs-ex-like"><strong data-i18n="pcs_like_label">{k("pcs_like_label")}</strong><span data-pcx="ex.{eid}.like">{E(j["like"])}</span></p>
              <p class="pcs-ex-diff"><strong data-i18n="pcs_diff_label">{k("pcs_diff_label")}</strong><span data-pcx="ex.{eid}.diff">{E(j["diff"])}</span></p>
              <p class="pcs-where"><span data-i18n="pcs_ex_src">{k("pcs_ex_src")}</span>{src}</p>
            </div>''')
            SEEN.append(eid)
        rows.append(f'''            <p class="rev-view"><strong data-i18n="pcs_hint_label">{k("pcs_hint_label")}</strong><span data-pcs="rel.{key}.ties.{i}.v">{E(w["v"])}</span></p>''')
        q = f"&amp;t={t['k']}" if t.get("k") in topics else ""
        rows.append(f'''            <p class="pcs-gen pcs-tie-go" data-until="{case["end"]}"><a class="card-link" href="pubcom.html?id={cid}{q}" data-i18n="pcs_tie_go">{k("pcs_tie_go")}</a></p>''')
        out.append(f'''          <div class="pcs-tie">
            <h4 class="pcs-tie-h" data-pcs="rel.{key}.ties.{i}.h">{E(w["h"])}</h4>
''' + "\n".join(rows) + "\n          </div>")
    rest = [n for n in range(len(r["facts"])) if not any(n in t["f"] for t in ties)]
    if rest:
        out.append(f'''          <details class="pcs-more">
            <summary data-i18n="pcs_more_facts">{k("pcs_more_facts")}</summary>
''' + "\n".join(fact(n) for n in rest) + "\n          </details>")
    return "\n".join(out)


def example_map(lib):
    """このページで挙げた実例の市の略図（2026-12-29 ユーザー指示）。SEEN は tie_cards が書いた実例の id（出てくる順）。
    市の位置は data/site_maps.json の cities（id の先頭の語で引く）。位置の無い実例があれば、その行だけ出さない。"""
    m, view, points = site_maps.by("pubcom")
    by_city = {}
    for e in dict.fromkeys(SEEN):
        if e.split("-")[0] in m["cities"]:
            by_city.setdefault(e.split("-")[0], []).append(e)
    if len(by_city) < 2:
        return ""
    ja = json.loads(site_maps.read("data/i18n/ja.json"))
    pts = [{"ids": v, "at": [m["cities"][c]]} for c, v in by_city.items()]
    wide = json.loads(site_maps.read(site_maps.BOOK))["views"]
    zoom = wide[m["zoom"]]                      # 全部が中部・近畿・関東に収まれば、そこだけを大きく見せる
    pos, w, h, x, y, _, _ = site_maps.frame(zoom)
    if all(x < pos(p["at"][0])[0] < x + w and y < pos(p["at"][0])[1] < y + h for p in pts):
        m, view = dict(m, view=m["zoom"]), zoom
    fig = dict(m, groups=[dict(m["groups"][0], pts=pts)])
    return "\n".join(site_maps.figure(fig, view, ja, points, lambda p, n: "".join(
        f'<a href="#ex-{e}" data-pcx="ex.{e}.h">{E(lib["ex"][e]["lang"]["ja"]["h"])}</a>' for e in p["ids"]))) + "\n"


def charts(cid, k):
    """案の数字のグラフ（data/pubcom_charts.json、手で書く）。部品は .gf-*（docs/claude/ui.md「グラフの部品」）。"""
    p = "data/pubcom_charts.json"
    if not os.path.exists(p):
        return ""
    with open(p, encoding="utf-8") as fh:
        figs = json.load(fh).get(cid, [])
    out = []
    for g in figs:
        if g["kind"] == "include":
            with open(g["from"], encoding="utf-8") as fh:
                m = re.search(r'^([ \t]*)<figure class="[^"]*" id="' + g["id"] + r'">.*?</figure>\n', fh.read(), re.S | re.M)
            if not m:
                print(f'注意: {g["from"]} に図 {g["id"]} がないので載せません（data/pubcom_charts.json）', file=sys.stderr)
                continue
            out.append(re.sub("^" + m.group(1), "      ", m.group(0), flags=re.M))
            continue
        def t(key, tag="span"):
            return f'<{tag} data-i18n="{key}">{k(key)}</{tag}>'

        def num(v):
            return "100" if v == 100 else f"{v:.1f}"
        rows = "".join(
            f'          <li><span class="gf-l">{t(key)}</span><span class="gf-t"><i style="--v:{a:g}" aria-hidden="true"></i><b>{num(a)}</b></span>'
            f'<span class="gf-t gf-goal"><i style="--v:{b:g}" aria-hidden="true"></i><b>{num(b)}</b></span></li>\n' for key, a, b in g["rows"])
        out.append(f'''      <figure class="gf gf-in" id="{g["id"]}">
        <figcaption>{t(g["h"], "h3")}<p class="gf-sub" data-i18n="{g["s"]}">{k(g["s"])}</p></figcaption>
        <div class="gf-h2"><p class="gf-h2h"><span></span>{t(g["cols"][0])}{t(g["cols"][1])}</p>
        <ul>
{rows}        </ul></div>
      </figure>
''')
    return "".join(out)


def step_cards(cid, kh, has_res):
    """目次の下のリンクカード（2027-01-03 ユーザー指示「今後すべてのページに付ける」）。
    <base href="/"> があるので、ページの名前から書く。"""
    items = ([("result", "voices", "pcs_res_h")] if has_res else []) + [
        ("summary", "book", "pcs_sum_h"), ("points", "magnifier", "pcs_pts_h"), ("relations", "school", "pcs_rel_h"),
        ("send", "mailbox", "pcs_send_h"), ("cases", "archive", "pch_h")]
    lis = "".join(f'''          <li><a href="pubcom/{cid}.html#{i}"><img class="ill-step-pic" src="img/illust/{pic}.svg" alt="" width="160" height="120" loading="lazy" decoding="async"><span data-i18n-html="{key}">{kh(key)}</span></a></li>\n'''
                  for i, pic, key in items)
    return f'''  <section class="section ill-summary">
    <div class="container">
      <ol class="ill-steps">
{lis}      </ol>
    </div>
  </section>

'''


def page(cid, s, case, ja, frame, lib, res=None):
    url = f"{SITE}{OUT_DIR}/{cid}.html"
    j = s["lang"]["ja"]
    st = short_title(case["title"])
    t = f"{st}の要約 – {SITE_NAME}"
    d = (j["lead"] + " " + " ".join(j["summary"]))[:150]
    alt = "\n".join(
        f'  <link rel="alternate" hreflang="{hl}" href="{url}{"?lang=" + c if c else ""}">' for hl, c in HREFLANG)
    k = lambda key: E(plain(ja[key]))            # noqa: E731
    kh = lambda key: ja[key]                     # noqa: E731  （data-i18n-html の値はそのまま）

    summary = "\n".join(f'          <li data-pcs="summary.{i}">{E(x)}</li>' for i, x in enumerate(j["summary"]))
    points = "\n".join(
        f'''        <div class="pcs-point">
          <h3 class="pcs-point-h" data-pcs="points.{i}.h">{E(p["h"])}</h3>
          <p data-pcs="points.{i}.body">{E(p["body"])}</p>
          <p class="pcs-where"><span data-i18n="pcs_where">{k("pcs_where")}</span><span data-pcs="points.{i}.where">{E(p["where"])}</span></p>
        </div>''' for i, p in enumerate(j["points"]))

    SEEN.clear()
    rels = []
    for key, hkey, _, ill in RELS:
        r = j["rel"][key]
        ties = (s.get("ties") or {}).get(key) or []
        if ties:
            rels.append(f'''        <div class="pcs-rel pcs-rel--ties" id="rel-{key}">
          <img class="pcs-rel-ill" src="img/illust/{ill}" alt="" width="160" height="120" loading="lazy" decoding="async">
          <h3 class="pcs-rel-h" data-i18n="{hkey}">{k(hkey)}</h3>
{tie_cards(cid, key, r, ties, lib, case, k)}
        </div>''')
            continue
        facts = "\n".join(
            f'''          <p class="rev-fact"><strong data-i18n="pcs_fact_label">{k("pcs_fact_label")}</strong><span data-pcs="rel.{key}.facts.{i}.text">{E(f["text"])}</span> <span class="pcs-where">（<span data-i18n="pcs_where">{k("pcs_where")}</span><span data-pcs="rel.{key}.facts.{i}.where">{E(f["where"])}</span>）</span></p>'''
            for i, f in enumerate(r["facts"]))
        views = "\n".join(
            f'''          <p class="rev-view"><strong data-i18n="pcs_view_label">{k("pcs_view_label")}</strong><span data-pcs="rel.{key}.view.{i}">{E(v)}</span></p>'''
            for i, v in enumerate(r["view"]))
        rels.append(f'''        <div class="pcs-rel" id="rel-{key}">
          <img class="pcs-rel-ill" src="img/illust/{ill}" alt="" width="160" height="120" loading="lazy" decoding="async">
          <h3 class="pcs-rel-h" data-i18n="{hkey}">{k(hkey)}</h3>
{facts}
{views}
        </div>''')
    rels = "\n".join(rels)
    ex_map = example_map(lib)

    res_wait, res_html = result_section(res, case, k, kh)
    how = (case.get("submit") or {}).get("how", "")
    how_html = (f'      <p class="pcs-how"><span data-i18n="pcs_send_how">{k("pcs_send_how")}</span>'
                f'<span lang="ja" translate="no">{E(how)}</span></p>\n') if how else ""

    return f'''<!DOCTYPE html>
<html lang="ja" data-page="pcs" data-pcs-id="{cid}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <!-- 自動生成（.github/scripts/build_pubcom_pages.py）。手編集しないこと。
       中身は data/pubcom_summary/{cid}.json（AI が市の資料から書き、ゲートと検証AIを通ったもの）。
       pubcom/ の下にあるので、css・js・data・リンクは <base href="/"> でサイトの根から解決する。 -->
  <base href="/">
  <title>{E(t)}</title>
  <meta name="description" content="{E(d)}">
  <meta name="robots" content="max-snippet:-1, max-image-preview:large">
  <meta property="og:type" content="article">
  <meta property="og:site_name" content="{SITE_NAME}｜こどもまんなかで、まちつく。桃花台エリアの非公式・地域情報メディア">
  <meta property="og:title" content="{E(t)}">
  <meta property="og:description" content="{E(d)}">
  <meta property="og:url" content="{url}">
  <meta property="og:image" content="{SITE}img/og-image.png?v=20261230">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="黒板のデザインに「小牧市東部（篠岡地区）学校再編ナビ」と書かれたタイトル画像">
  <meta property="og:locale" content="ja_JP">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="{E(t)}">
  <meta name="twitter:description" content="{E(d)}">
  <meta name="twitter:image" content="{SITE}img/og-image.png?v=20261230">
  <meta name="twitter:image:alt" content="黒板のデザインに「小牧市東部（篠岡地区）学校再編ナビ」と書かれたタイトル画像">
  <link rel="icon" href="favicon.svg" type="image/svg+xml">
  <link rel="manifest" href="manifest.ja.webmanifest">
  <link rel="apple-touch-icon" href="img/icon-180.png">
  <meta name="theme-color" content="#1b3826">
  <meta name="apple-mobile-web-app-title" content="学校再編ナビ">
  <link rel="stylesheet" href="css/style.css">
  <noscript><style>html:not(.i18n-ready) body {{ opacity: 1; }}</style></noscript>
  <link rel="alternate" type="application/atom+xml" title="{SITE_NAME}｜最新の動き" href="{SITE}feed.xml">
  <link rel="canonical" href="{url}">
{alt}
</head>
<body>

{frame["header"]}<main>

  <section class="page-hero">
    <div class="container">
      <div class="breadcrumb"><a href="index.html" data-i18n="nav_home">ホーム</a> <span>›</span> <a href="community.html#pubcom" data-i18n="nav_community">{k("nav_community")}</a> <span>›</span> <span class="pcs-crumb" data-hl="{E(case["title"])}">{E(st)}</span></div>
      <img class="page-hero-ill" src="img/illust/form.svg" alt="" width="160" height="120" decoding="async">
      <p class="pcs-kicker" data-i18n="pcs_kicker">{k("pcs_kicker")}</p>
      <h1 class="pcs-h1" data-hl="{E(case["title"])}">{E(st)}</h1>
      <p data-pcs="lead">{E(j["lead"])}</p>
    </div>
  </section>

  <section class="section pcs-head-sec">
    <div class="container pcs-wrap">
      <dl class="pcs-meta">
        <dt data-i18n="pcs_period">{k("pcs_period")}</dt>
        <dd><span class="pcs-period" data-start="{case["start"]}" data-end="{case["end"]}">{jdate(case["start"])}〜{jdate(case["end"])}</span> <span class="pcs-state pcs-state--soon" data-i18n="pcs_state_soon" hidden>{k("pcs_state_soon")}</span><span class="pcs-state pcs-state--open" data-i18n="pcs_state_open" hidden>{k("pcs_state_open")}</span><span class="pcs-state pcs-state--closed" data-i18n="pcs_state_closed" hidden>{k("pcs_state_closed")}</span></dd>
        <dt data-i18n="pcs_dept">{k("pcs_dept")}</dt>
        <dd lang="ja" translate="no">{E(case.get("dept", ""))}</dd>
      </dl>
      <p class="pcs-fallback" data-i18n="pcs_ja_only" hidden>{k("pcs_ja_only")}</p>
      <p class="pcs-auto" data-i18n="pcs_auto_note">{k("pcs_auto_note")}</p>
{res_wait}      <p class="event-page-note" data-i18n="recomposed_note">{k("recomposed_note")}</p>
    </div>
  </section>

{step_cards(cid, kh, bool(res_html))}{res_html}  <section class="section" id="summary">
    <div class="container pcs-wrap">
      <h2 class="section-title" data-i18n-html="pcs_sum_h">{kh("pcs_sum_h")}</h2>
      <div class="pcs-summary">
        <ul>
{summary}
        </ul>
      </div>
    </div>
  </section>

  <section class="section section-alt" id="points">
    <div class="container pcs-wrap">
      <h2 class="section-title" data-i18n-html="pcs_pts_h">{kh("pcs_pts_h")}</h2>
      <div class="pcs-points">
{points}
      </div>
{charts(cid, k)}    </div>
  </section>

  <section class="section" id="relations">
    <div class="container pcs-wrap">
      <h2 class="section-title" data-i18n-html="pcs_rel_h">{kh("pcs_rel_h")}</h2>
      <p class="pcs-stance" data-i18n-html="pcs_stance">{kh("pcs_stance")}</p>
{ex_map}      <div class="pcs-rels">
{rels}
      </div>
    </div>
  </section>

  <section class="section section-alt" id="send">
    <div class="container pcs-wrap">
      <h2 class="section-title" data-i18n-html="pcs_send_h">{kh("pcs_send_h")}</h2>
      <p class="pcs-send-closed" data-i18n="pcs_send_closed" hidden>{k("pcs_send_closed")}</p>
{how_html}      <p><a class="card-link" href="{E(case["url"])}" target="_blank" rel="noopener" data-i18n="pcs_send_city">{k("pcs_send_city")}</a></p>
      <p class="pcs-gen" data-until="{case["end"]}"><a class="card-link" href="pubcom.html?id={cid}" data-i18n="pcs_send_gen">{k("pcs_send_gen")}</a></p>
    </div>
  </section>

{frame["cases"]}{frame["contact"]}  <section class="section related">
    <div class="container">
      <h2 class="related-h" data-i18n="related_h">{k("related_h")}</h2>
      <div class="related-list">
        <a href="community.html#pubcom" class="related-link" data-i18n="rel_pubcom_council">{k("rel_pubcom_council")}</a>
        <a href="pubcom.html" class="related-link" data-i18n="rel_pcs_gen">{k("rel_pcs_gen")}</a>
        <a href="review.html" class="related-link" data-i18n="rel_pcs_review">{k("rel_pcs_review")}</a>
      </div>
    </div>
  </section>

{frame["share"]}</main>
{frame["footer"] if not res or not mine_section(cid, res, k)[1] else frame["footer"].replace("</body>", mine_section(cid, res, k)[1] + "</body>")}'''


def frame_parts():
    with open(FRAME_PAGE, encoding="utf-8") as f:
        text = f.read()
    footer = text[text.index("<footer>"):]
    for name in ("pubcom-read", "pubcom"):   # ジェネレータの画面だけで使うもの
        footer = footer.replace(f'<script src="js/{name}.js"></script>\n', "")
    return {
        "header": chunk(text, '<div class="notice-banner"', "<main>"),
        # これまでの意見募集の枠（2026-12-29）。静的な一覧は毎日変わるので写さず、JS なしのときは pubcom.html へ案内する
        "cases": re.sub(r"[ \t]*<!-- PCH-STATIC.*?-->\n(?:.*?<!-- PCH-STATIC:END -->\n)?",
                        '          <noscript><p><a href="pubcom.html#cases" data-i18n="pch_noscript">これまでの意見募集の一覧を見る →</a></p></noscript>\n',
                        # 傾向の数字（PCT:mini）は毎日変わるので写さず、傾向のページへのリンクだけを残す（2026-12-29）
                        re.sub(r"[ \t]*<!-- PCT:mini:BEGIN.*?<!-- PCT:mini:END -->\n", "",
                               chunk(text, '  <section class="section section-alt" id="cases">', '  <section class="section" id="about-tool">'), flags=re.S),
                        count=1, flags=re.S)
        .replace('class="section section-alt" id="cases"', 'class="section" id="cases"', 1),
        "contact": chunk(text, '  <section class="section section-alt" id="contact">', '  <section class="section related">'),
        "share": chunk(text, '  <!-- ===== このページを共有する', "</main>"),
        "footer": footer,
    }


def build():
    with open("data/i18n/ja.json", encoding="utf-8") as f:
        ja = json.load(f)
    allc, _ = cases()
    frame = frame_parts()
    lib = examples()
    old, kept, res = kept_cases(), {}, results()
    pages, order = {}, []
    for cid, s in summaries().items():
        # いまの一覧にあればその情報、無ければ控え（終わった案件のページも残す）
        case = {k: v for k, v in allc.get(cid, {}).items() if k in CASE_KEYS} or old.get(cid)
        if not case:
            print(f"WARN: 案件 {cid} の情報が data/pubcom.json にも控えにも無い（ページはそのまま残す）", file=sys.stderr)
            continue
        kept[cid] = case
        pages[f"{OUT_DIR}/{cid}.html"] = page(cid, s, case, ja, frame, lib, res.get(cid))
        order.append((case.get("start", ""), cid))
    order = [c for _, c in sorted(order, reverse=True)]

    with open("sitemap.xml", encoding="utf-8") as f:
        sm = f.read()
    urls = []
    for cid in order:
        u = f"{SITE}{OUT_DIR}/{cid}.html"
        links = "\n".join(
            f'    <xhtml:link rel="alternate" hreflang="{hl}" href="{u}{"?lang=" + c if c else ""}"/>'
            for hl, c in HREFLANG)
        urls.append(f"  <url>\n    <loc>{u}</loc>\n{links}\n  </url>")
    block = ("  <!-- PUBCOM:BEGIN パブリックコメント案件の要約ページ。build_pubcom_pages.py が生成する。手編集しないこと -->\n"
             + ("\n".join(urls) + "\n" if urls else "") + "  <!-- PUBCOM:END -->\n")
    if "<!-- PUBCOM:BEGIN" in sm:
        sm = re.sub(r"  <!-- PUBCOM:BEGIN.*?<!-- PUBCOM:END -->\n", lambda _: block, sm, flags=re.S)
    else:
        sm = sm.replace("</urlset>", block + "</urlset>")
    index = json.dumps({"description": "パブリックコメント案件の要約ページがある案件のページID（自動生成・手編集不可。"
                                       "build_pubcom_pages.py が data/pubcom_summary/ から作る）。"
                                       "cases は案件の控えで、募集が終わって市の一覧から外れてもページを残すためのもの（2026-12-13）。",
                        "ids": sorted(pages_ids(pages)), "results": sorted(set(res) & set(pages_ids(pages))), "judge": sorted(c for c in set(res) & set(pages_ids(pages)) if os.path.exists(f"data/pubcom_match/{c}.json")), "ex": ex_by_topic(),
                        "cases": {c: kept[c] for c in sorted(kept)}}, ensure_ascii=False, indent=2) + "\n"
    return pages, sm, order, index


def ex_by_topic():
    """案件ごとに、ジェネレータの箇所 → ほかの市の実例の id（要約の ties から）。pubcom.html が「ほかの市の例」を出すのに使う。"""
    out = {}
    for cid, s in summaries().items():
        m = {}
        for ties in (s.get("ties") or {}).values():
            for t in ties:
                for e in t.get("ex", []):
                    if t.get("k") and e not in m.setdefault(t["k"], []):
                        m[t["k"]].append(e)
        if m:
            out[cid] = {k: v for k, v in m.items() if v}
    return out


def pages_ids(pages):
    return [os.path.basename(p)[:-len(".html")] for p in pages]


def add_site_updates(order):
    if not os.path.exists(SITE_UPDATES):
        return 0
    with open(SITE_UPDATES, encoding="utf-8") as f:
        data = json.load(f)
    ups = data.get("updates", [])
    seen = {u.get("auto_key") for u in ups if u.get("auto_key")}
    allc = {**kept_cases(), **cases()[0]}
    today = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=9))).date().isoformat()
    added = []
    for cid in order:
        key = "pubcom-summary:" + cid
        if key in seen:
            continue
        head, tail = "「", "」の要約ページを掲載"
        title = short_title(allc[cid]["title"])
        room = UPDATE_MAX_CHARS - len(head) - len(tail)
        if len(title) > room:
            title = title[:room - 1] + "…"
        added.append({"date": today, "type": "content", "ja": head + title + tail,
                      "en": "Plain-language summary page for a draft plan open for public comment",
                      "link": f"{OUT_DIR}/{cid}.html", "auto_key": key})
        seen.add(key)
    for cid in sorted(set(results()) & set(order)):          # 結果の要約（2026-12-27）
        key = "pubcom-result:" + cid
        if key in seen:
            continue
        head, tail = "「", "」への意見募集の結果を要約"
        title, room = short_title(allc[cid]["title"]), UPDATE_MAX_CHARS - len(head) - len(tail)
        added.append({"date": today, "type": "content", "ja": head + (title if len(title) <= room else title[:room - 1] + "…") + tail,
                      "en": "Plain-language summary of the results of a public comment period",
                      "link": f"{OUT_DIR}/{cid}.html#result", "auto_key": key})
        seen.add(key)
    if not added:
        return 0
    data["updates"] = added + ups
    with open(SITE_UPDATES, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
        f.write("\n")
    return len(added)


def pending(skip):
    allc, item_ids = cases()
    have = set(summaries())
    for cid in item_ids:
        it = allc[cid]
        if cid in have or cid in skip or (it.get("end") or "") < SUMMARY_SINCE:
            continue
        if [p for p in glob.glob(os.path.join(SRC_DIR, f"{cid}-*.txt")) if f"{cid}-result-" not in p]:
            return cid
    return None


def main():
    args = sys.argv[1:]
    if "--pending" in args:
        skip = set()
        for a in args:
            if a.startswith("--skip="):
                skip |= {x for x in a.split("=", 1)[1].split(",") if x}
        cid = pending(skip)
        if cid:
            print(cid)
        return
    check = "--check" in args
    pages, sm, order, index = build()
    changed = []

    def put(path, text):
        old = open(path, encoding="utf-8").read() if os.path.exists(path) else None
        if old != text:
            changed.append(path)
            if not check:
                os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
                with open(path, "w", encoding="utf-8") as f:
                    f.write(text)

    for p, t in pages.items():
        put(p, t)
    put("sitemap.xml", sm)
    put(sitemap_txt.OUT, sitemap_txt.render(sm))
    put(INDEX_JSON, index)
    # 消すのは、要約の JSON を人が消した案件のページだけ（募集が終わっただけでは消さない）
    have = {f"{OUT_DIR}/{c}.html" for c in summaries()}
    stale = sorted(set(glob.glob(f"{OUT_DIR}/*.html")) - set(pages) - have)
    for p in stale:
        changed.append(p + "（削除）")
        if not check:
            os.remove(p)

    if check:
        if changed:
            for c in changed[:10]:
                print(f"NG: パブコメの要約ページが古い/未生成: {c}")
            print("→ python3 .github/scripts/build_pubcom_pages.py を実行してコミットすること")
            sys.exit(1)
        print(f"OK: パブコメの要約ページは最新（{len(pages)}件）")
        return
    n = add_site_updates(order)
    print(f"パブコメの要約ページ {len(pages)} 件。更新: {len(changed)} ファイル。更新履歴に {n} 行")


if __name__ == "__main__":
    main()
