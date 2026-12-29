#!/usr/bin/env python3
"""公式資料をもとに更新し続ける部分を、ページの <!-- LIVE:名前:BEGIN/END --> の間に書き込む。2026-12-29。

AI にも人にも HTML を直接書かせず、中身（data/followups.json と辞書のキー）だけを直させるための仕組み。
data/followups.json の3つの組：items → council.html、answers → faq.html#after、ideas → review.html#rev-after。

書く前に、次を確かめる（1つでもだめなら何も書かない）
・根拠の一節 q が data/official_pages/live/<f>.txt に実在する（空白・全角半角の違いは無視）
・日本語の文の数字が、その話題の根拠の資料か定例会の年月にある
・文に議員の名前らしいもの・外部のリンクが無い／状態と日付が正しい形

使い方: python3 .github/scripts/build_live.py [--check]    終了コード 0=よい / 1=だめ（--check は古いときも）
"""
import html
import json
import os
import re
import sys
import unicodedata

BOOK = "data/followups.json"
LIVE = "data/official_pages/live"
# 組の名前: (ページ, 印の名前, 辞書のキーの頭)
GROUPS = {"items": ("council.html", "followup", "council_fu_"), "answers": ("faq.html", "answers", "faq_fu_"),
          "ideas": ("review.html", "ideas", "rev_fu_"), "nation": ("nationwide.html", "nation", "nw_fu_")}
ORDER = ["done", "doing", "part", "open", "wait"]
CLS = {"done": "pass", "doing": "majority", "part": "majority", "open": "fail", "wait": "wait"}


def norm(t):
    return re.sub(r"[\s,，]+", "", unicodedata.normalize("NFKC", t))


def nums(t):
    return set(re.findall(r"\d+", re.sub(r"(?<=\d)[,，](?=\d)", "", unicodedata.normalize("NFKC", t))))


def read(path):
    with open(path, encoding="utf-8") as f:
        return f.read()


def month(ym):
    y, m = ym.split("-")[:2]
    return f"{int(y)}年{int(m)}月"


def day(d):
    return month(d) + f"{int(d[8:])}日"


def source(f):
    """根拠の本文。f に / があれば official_pages から、無ければ live/ から。"""
    if ".." in f or f.startswith("/"):
        raise OSError(f)
    return read(f"data/official_pages/{f}.txt" if "/" in f or not os.path.exists(f"{LIVE}/{f}.txt") else f"{LIVE}/{f}.txt")


def problems(book, ja, texts, group="items"):
    bad, pre = [], GROUPS[group][2]
    for it in book[group]:
        i, body = it["id"], ja.get(f"{pre}{it['id']}_p", "")
        if it["status"] not in ORDER or not re.fullmatch(r"\d{4}-\d\d-\d\d", it["checked"]):
            bad.append(f"{i}: 状態か日付の形がおかしい")
        if not body or not ja.get(f"{pre}{i}_t") or not it["src"]:
            bad.append(f"{i}: 文か根拠が無い")
        if group == "items" and not it["at"]:
            bad.append(f"{i}: 話題が通告のどれにも出てこない（re を確かめる）")
        whole = nums(it["checked"] + " " + " ".join(it.get("at", [])).replace("-0", "-"))
        for s in it["src"]:
            if s["f"] not in texts:
                try:
                    raw = source(s["f"])
                except OSError:
                    raw = ""
                texts[s["f"]] = (norm(raw), nums(raw))
            whole |= texts[s["f"]][1] | set(re.findall(r"\d+", norm(s["q"])))   # 「2 719」のように空白で区切る国の数も読む
            if norm(s["q"]) not in texts[s["f"]][0]:
                bad.append(f"{i}: 根拠の一節が {s['f']} に無い：{s['q'][:40]}")
        # 西暦と令和の言いかえ、「09」と「9」のちがいは同じ数とみなす
        whole |= {str(int(n)) for n in whole} | {str(int(n) - 2018) for n in whole if re.fullmatch(r"20[2-4]\d", n)}
        for n in re.findall(r"\d+", norm(body)):
            if n not in whole:
                bad.append(f"{i}: 数字 {n} が根拠の資料に無い")
        if re.search(r"https?:|<a\b", body) or re.search(r"[一-龥]{2,4}(?:議員|市議)(?!会)", body):
            bad.append(f"{i}: 外部のリンクか、議員の名前らしい言葉がある")
    return bad


def fill(key, ja, **v):
    t = ja[key]
    for a, b in v.items():
        t = t.replace("{%s}" % a, (day(b) if len(b) > 7 else month(b)) if re.match(r"\d{4}-", b) else b)
    f = "|".join(f"{a}={'@' if re.match(r'[0-9]{4}-', b) else ''}{b}" for a, b in v.items())
    return f'data-i18n="{key}" data-fill="{f}">{html.escape(t, quote=False)}'


def render(book, ja):
    items = sorted(book["items"], key=lambda x: ORDER.index(x["status"]))
    ss = sorted(book["sessions"].values())
    e = lambda k: f'data-i18n="{k}">{html.escape(ja[k], quote=False)}'
    o = ['      <div class="gf-grid">', '        <figure class="gf" id="g-followup">',
         f'          <figcaption><h3 {fill("council_fu_ss", ja, n=str(len(items)))}</h3></figcaption>', '          <ul class="gf-h">']
    top = max(sum(x["status"] == s for x in items) for s in ORDER)
    for s in ORDER:
        n = sum(x["status"] == s for x in items)
        o.append(f'            <li><span class="gf-l" {e("council_fu_s_" + s)}</span><span class="gf-t"><i style="--v:{round(n / top * 100)}" aria-hidden="true"></i><b>{n}</b></span></li>')
    o += ['          </ul>', '        </figure>', '        <figure class="gf" id="g-topics">',
          f'          <figcaption><h3 {e("council_fu_gh")}</h3><p class="gf-sub" {fill("council_fu_gs", ja, n=str(len(ss)), a=ss[0], b=ss[-1])}</p></figcaption>', '          <ul class="gf-h">']
    rank = sorted(items, key=lambda x: -len(x["at"]))
    for x in rank:
        n = len(x["at"])
        o.append(f'            <li><span class="gf-l" {e("council_fu_%s_t" % x["id"])}</span><span class="gf-t"><i style="--v:{round(n / len(rank[0]["at"]) * 100)}" aria-hidden="true"></i><b>{n}</b></span></li>')
    o += ['          </ul>', '        </figure>', '      </div>']
    for x in items:
        a = x["at"]
        meta = fill("council_fu_meta1", ja, a=a[0]) if len(a) == 1 else fill("council_fu_meta", ja, n=str(len(a)), a=a[0], b=a[-1])
        o += [f'      <div class="council-card" id="fu-{x["id"].replace("_", "-")}">',
              f'        <div class="council-card-title"><span class="result-badge result-badge--{CLS[x["status"]]}" {e("council_fu_s_" + x["status"])}</span> <span {e("council_fu_%s_t" % x["id"])}</span></div>',
              f'        <p style="font-size:.92rem;" {e("council_fu_%s_p" % x["id"])}</p>',
              f'        <p class="gf-foot"><span {meta}</span> ・ <span {fill("council_fu_chk", ja, c=x["checked"])}</span></p>',
              '      </div>']
    return "\n".join(o)


def render_list(items, pre, ja):
    """answers・ideas・nation の形：1件1枚のカード（状態の印・題・1〜3文・確かめた日）"""
    e = lambda k: f'data-i18n="{k}">{html.escape(ja[k], quote=False)}'
    label = lambda s: pre + "s_" + s if pre + "s_" + s in ja else "council_fu_s_" + s   # 全国の動きの done は「決まった・公表された」
    o = ['      <ul class="fu-list">']
    for x in sorted(items, key=lambda x: ORDER.index(x["status"])) if pre == "faq_fu_" else items:
        o += [f'        <li id="{pre.replace("_", "-")}{x["id"].replace("_", "-")}">',
              f'          <p class="fu-h"><span class="fu-s fu-s--{x["status"]}" {e(label(x["status"]))}</span> <span {e(pre + x["id"] + "_t")}</span></p>',
              f'          <p class="fu-p" {e(pre + x["id"] + "_p")}</p>',
              f'          <p class="gf-foot" {fill("council_fu_chk", ja, c=x["checked"])}</p>', '        </li>']
    return "\n".join(o + ["      </ul>"])


def main():
    book, ja = json.loads(read(BOOK)), json.loads(read("data/i18n/ja.json"))
    notes = {d: norm(read(f"{LIVE}/gikai-shitsumon--{f}.txt")) for f, d in book["sessions"].items()}
    for it in book["items"]:
        it["at"] = sorted(d for d, t in notes.items() if re.search(it["re"], t))
    texts = {}
    bad = [b for g in GROUPS for b in problems(book, ja, texts, g)]
    if bad:
        print("\n".join("NG: " + b for b in bad))
        return 1
    code = 0
    for g, (path, mark, pre) in GROUPS.items():
        page = read(path)
        body = render(book, ja) if g == "items" else render_list(book[g], pre, ja)
        new, n = re.subn(rf"(<!-- LIVE:{mark}:BEGIN[^>]*-->\n).*?( *<!-- LIVE:{mark}:END -->)", lambda m: m[1] + body + "\n" + m[2], page, flags=re.S)
        if n != 1:
            print(f"NG: {path} に LIVE:{mark} の印が無い")
            return 1
        if "--check" in sys.argv:
            print("OK" if new == page else f"NG: {path} の「その後」が古い（build_live.py を実行）")
            code |= int(new != page)
        elif new != page:
            with open(path, "w", encoding="utf-8") as f:
                f.write(new)
        if "--check" not in sys.argv:
            print(f"「その後」{path}: {len(book[g])} 件")
    return code


if __name__ == "__main__":
    sys.exit(main())
