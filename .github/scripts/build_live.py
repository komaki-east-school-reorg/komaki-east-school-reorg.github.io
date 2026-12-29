#!/usr/bin/env python3
"""公式資料をもとに更新し続ける部分を、ページの <!-- LIVE:名前:BEGIN/END --> の間に書き込む。2026-12-29。

AI にも人にも HTML を直接書かせず、中身（data/followups.json と辞書のキー）だけを直させるための仕組み。
いまは council.html の「取り上げられた質問と、その後」だけ（区切りごとにほかのページにも広げる）。

書く前に、次を確かめる（1つでもだめなら何も書かない）
・根拠の一節 q が data/official_pages/live/<f>.txt に実在する（空白・全角半角の違いは無視）
・日本語の文の数字が、その話題の根拠の資料か定例会の年月にある
・文に議員の名前らしいもの・外部のリンクが無い／状態と日付が正しい形

使い方: python3 .github/scripts/build_live.py [--check]    終了コード 0=よい / 1=だめ（--check は古いときも）
"""
import html
import json
import re
import sys
import unicodedata

BOOK, PAGE = "data/followups.json", "council.html"
LIVE = "data/official_pages/live"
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


def problems(book, ja, texts):
    bad = []
    for it in book["items"]:
        i, body = it["id"], ja.get(f"council_fu_{it['id']}_p", "")
        if it["status"] not in ORDER or not re.fullmatch(r"\d{4}-\d\d-\d\d", it["checked"]):
            bad.append(f"{i}: 状態か日付の形がおかしい")
        if not body or not ja.get(f"council_fu_{i}_t") or not it["src"]:
            bad.append(f"{i}: 文か根拠が無い")
        if not it["at"]:
            bad.append(f"{i}: 話題が通告のどれにも出てこない（re を確かめる）")
        whole = nums(it["checked"] + " " + " ".join(it["at"]).replace("-0", "-"))
        for s in it["src"]:
            if s["f"] not in texts:
                try:
                    raw = read(f"{LIVE}/{s['f']}.txt")
                except OSError:
                    raw = ""
                texts[s["f"]] = (norm(raw), nums(raw))
            whole |= texts[s["f"]][1]
            if norm(s["q"]) not in texts[s["f"]][0]:
                bad.append(f"{i}: 根拠の一節が {s['f']} に無い：{s['q'][:40]}")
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


def main():
    book, ja = json.loads(read(BOOK)), json.loads(read("data/i18n/ja.json"))
    notes = {d: norm(read(f"{LIVE}/gikai-shitsumon--{f}.txt")) for f, d in book["sessions"].items()}
    for it in book["items"]:
        it["at"] = sorted(d for d, t in notes.items() if re.search(it["re"], t))
    bad = problems(book, ja, {})
    if bad:
        print("\n".join("NG: " + b for b in bad))
        return 1
    page = read(PAGE)
    new, n = re.subn(r"(<!-- LIVE:followup:BEGIN[^>]*-->\n).*?(\n *<!-- LIVE:followup:END -->)", lambda m: m[1] + render(book, ja) + m[2], page, flags=re.S)
    if n != 1:
        print(f"NG: {PAGE} に LIVE:followup の印が無い")
        return 1
    if "--check" in sys.argv:
        print("OK" if new == page else f"NG: {PAGE} の「その後」が古い（build_live.py を実行）")
        return int(new != page)
    if new != page:
        with open(PAGE, "w", encoding="utf-8") as f:
            f.write(new)
    print(f"「その後」: {len(book['items'])} 件（{', '.join('%s %d' % (i['id'], len(i['at'])) for i in book['items'])}）")
    return 0


if __name__ == "__main__":
    sys.exit(main())
