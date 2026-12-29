#!/usr/bin/env python3
"""全ページのグラフを、もとの情報に合わせて新しくする。2026-12-29 ユーザー指示「グラフなども自動で更新するように」。

すべての図（<figure class="gf" id="g-…">）を data/charts.json に登録し、4つに分ける：
  live    … 毎日、データから描き直される図（どのスクリプトが描くかを by に書く）
  watch   … 公式資料の数字の図。src の re（かっこ＝数字）で資料から読み直し、変わっていたら、図の数字と棒の長さ、
            keys の文（全言語とページの文）を一緒に直す
  edition … 資料に新しい版が出たら、年や項目も変わる図。資料（src の f）が変わったら Issue で知らせ、人が直す
  record  … 終わった調査・昔の記録・計算の例。もう変わらない（why に理由）

texts … 図ではなく文の節。src の資料が変わったら知らせ、人が直す（自動では直さない）

あやしいときは直さない（資料に数字が見つからない・前の値の半分より小さい／2倍より大きい）。その図は NOTE に出して知らせる。

使い方: python3 .github/scripts/build_charts.py [--check] [--notes=ファイル]
終了コード 0=よい / 1=登録もれ・こわれ（--check は、直すべき数字が残っているときも）
"""
import glob
import hashlib
import html
import json
import re
import sys
import unicodedata

BOOK = "data/charts.json"
OFFICIAL = "data/official_pages/"
FIG = re.compile(r'<figure class="gf[^>]*>.*?</figure>', re.S)


def read(p):
    with open(p, encoding="utf-8") as f:
        return f.read()


def write(p, t):
    with open(p, "w", encoding="utf-8") as f:
        f.write(t)


def norm(p):
    t = re.sub(r"\s+", "", unicodedata.normalize("NFKC", read(OFFICIAL + p).split("\n---\n", 1)[-1]))
    return re.sub(r"(?<=\d),(?=\d{3})", "", t)


def num(s):
    return float(s.replace(",", ""))


MY = str.maketrans("0123456789", "၀၁၂၃၄၅၆၇၈၉")   # ビルマ語の数字
YM = str.maketrans("၀၁၂၃၄၅၆၇၈၉", "0123456789")


def swap(text, old, new):
    """文の中の数 old を new に（前後が数字のものは別の数）。1,234 と 1234 の両方の書き方に合わせる。"""
    n = 0
    forms = {(old, new)}
    if num(old) >= 1000 and "." not in old:
        forms |= {(f"{int(num(old)):,}", f"{int(num(new)):,}"), (f"{int(num(old)):,}".replace(",", "."), f"{int(num(new)):,}".replace(",", "."))}
    if "." in old:
        forms.add((old.replace(".", ","), new.replace(".", ",")))
    for a, b in forms:
        text, k = re.subn(rf"(?<![\d.,]){re.escape(a)}(?![\d]|[.,]\d)", b, text)
        n += k
    return text, n


def rescale(fig, scale):
    """棒の長さを、書いてある数字から計算し直す。pct＝数字そのまま、max＝いちばん大きい数を100に、share＝積み上げ。"""
    if scale == "share":
        rows = re.findall(r'<span class="gf-s"[^>]*>.*?</span>', fig, re.S)
        tot = [sum(map(float, re.findall(r"--v:([\d.]+)", r))) for r in rows]
        if "--w:" in fig:
            it = iter(tot)
            fig = re.sub(r"--w:[\d.]+", lambda m: f"--w:{round(next(it) / max(tot) * 100)}", fig)
        return fig
    vals = [num(re.search(r"\d[\d,.]*", re.sub(r"<[^>]+>", "", b)).group()) for b in re.findall(r"--v:[\d.]+\"[^>]*></i><b>(.*?)</b>", fig, re.S)]
    it = iter(vals)
    return re.sub(r"--v:[\d.]+(?=\"[^>]*></i><b>)", lambda m: "--v:%g" % (round(v / max(vals) * 100, 1) if scale == "max" else v) if (v := next(it)) or True else "", fig)


def votes():
    """市議会の定例会ごとの、全員一致と賛成多数の議案の数（council.html）。議決結果のページの本文から数える。"""
    ja, rows = json.loads(read("data/i18n/ja.json")), []
    for p in glob.glob(OFFICIAL + "live/gikai-teian--*.txt"):
        t = unicodedata.normalize("NFKC", read(p))
        m = re.search(r"表題: 令和(\d+)年第(\d)回定例会", t)
        a, b = (len(re.findall(rf"^(?!※)\S+\((?:出席者)?{w}\)", t, re.M)) for w in ("全員一致", "賛成多数"))
        if m and a + b:
            rows.append((f"{int(m[1]) + 2018}-{int(m[2]) * 3:02d}", a, b))
    rows = sorted(rows)[-9:]
    e = lambda k: f'data-i18n="{k}">{html.escape(ja[k], quote=False)}'
    top = max(a + b for _, a, b in rows)
    o = ['      <figure class="gf gf-in" id="g-votes">',
         f'        <figcaption><h3 {e("gf_vt_h")}</h3><p class="gf-sub" {e("gf_vt_s")}</p></figcaption>',
         f'        <ul class="gf-lg"><li><i class="gf-a1" aria-hidden="true"></i><span {e("gf_vt_1")}</span></li><li><i class="gf-a2" aria-hidden="true"></i><span {e("gf_vt_2")}</span></li></ul>',
         '        <ul class="gf-sl gf-sl--case">']
    for d, a, b in rows:
        y, m = d.split("-")
        o.append(f'          <li><span class="gf-l"><time class="gf-d" datetime="{d}">{y}年{int(m)}月</time> <small>{a + b}</small></span>'
                 f'<span class="gf-s" aria-hidden="true" style="--w:{round((a + b) / top * 100)}"><i class="gf-a1" style="--v:{a}"></i><i class="gf-a2" style="--v:{b}"></i></span>'
                 f'<span class="gf-n"><span><i class="gf-a1" aria-hidden="true"></i><span class="visually-hidden" {e("gf_vt_1")}</span> {a}</span>'
                 f'<span><i class="gf-a2" aria-hidden="true"></i><span class="visually-hidden" {e("gf_vt_2")}</span> {b}</span></span></li>')
    return "\n".join(o + ['        </ul>', '      </figure>'])


def main():
    check = "--check" in sys.argv
    book, files, notes, bad, done = json.loads(read(BOOK)), {}, [], [], []

    def get(p):
        return files.setdefault(p, read(p))

    if "LIVE:votes" in get("council.html"):
        files["council.html"] = re.sub(r"(<!-- LIVE:votes:BEGIN -->\n).*?(\n *<!-- LIVE:votes:END -->)", lambda m: m[1] + votes() + m[2], files["council.html"], flags=re.S)
    pages = sorted(glob.glob("*.html")) + sorted(glob.glob("pubcom/*.html"))
    seen = {}
    for p in pages:
        for f in FIG.findall(get(p)):
            m = re.search(r'<figure[^>]*id="([^"]+)"', f)
            seen.setdefault(m[1] if m else "(id なし)", set()).add(p)
    skip = tuple(book["whole_pages"])
    for i, ps in seen.items():
        if not all(p in skip for p in ps) and i not in book["figures"]:
            bad.append(f"{'・'.join(sorted(ps))} の図 #{i} が {BOOK} に登録されていない")
    def moved(c, what):   # もとの資料が前と変わったか（更新日の行は見ない）
        for f in c["src"]:
            h = hashlib.sha256(re.sub(r"更新日.{0,12}日", "", norm(f)).encode()).hexdigest()[:12]
            if c.setdefault("seen", {}).get(f, h) != h:
                notes.append(f"{what}：もとの資料 {f} が変わった。書いてあることが今も正しいか確かめる")
            c["seen"][f] = h

    for i, c in book.get("texts", {}).items():
        moved(c, i)
    for i, c in book["figures"].items():
        if i not in seen:
            bad.append(f"{BOOK} の #{i} がどのページにも無い")
            continue
        if c["mode"] == "edition":
            moved(c, f"#{i}（{'・'.join(sorted(seen[i]))}）")
        if c["mode"] != "watch":
            continue
        new = []
        for s in c["src"]:
            m = re.search(s["re"], norm(s["f"]))
            new += list(m.groups()) if m else [None] * re.compile(s["re"]).groups
        old = c["values"]
        if len(new) != len(old) or None in new:
            notes.append(f"#{i}（{'・'.join(sorted(seen[i]))}）：公式の資料から数字を読み取れない（書き方が変わった可能性）")
            continue
        pairs = [(a, b) for a, b in zip(old, new) if num(a) != num(b)]
        if not pairs:
            continue
        if any(not num(a) / 2 <= num(b) <= num(a) * 2 for a, b in pairs):
            notes.append(f"#{i}：数字の変わり方が大きい（{pairs}）。直さずに止めた")
            continue
        # 入れ替わり（A→B と B→C）でも混ざらないよう、いったん目印に置きかえる
        def apply(t):
            for k, (a, _) in enumerate(pairs):
                t = swap(t, a, str(9100000001 + k))[0]
                t = t.replace(f"{9100000001 + k:,}", str(9100000001 + k)).replace(f"{9100000001 + k:,}".replace(",", "."), str(9100000001 + k))
            for k, (a, b) in enumerate(pairs):
                t = t.replace(str(9100000001 + k), f"{int(num(b)):,}" if num(b) >= 1000 and "." not in b else b)
            return t
        for p in seen[i]:
            t = get(p)
            for f in FIG.findall(t):
                if f'id="{i}"' in f:
                    t = t.replace(f, rescale(apply(f), c["scale"]))
            files[p] = t
        for lp in glob.glob("data/i18n/*.json"):
            if lp.endswith("i18n_pending.json"):
                continue
            d = json.loads(get(lp))
            for k in c.get("keys", []):
                if k not in d:
                    continue
                my = bool(re.search("[၀-၉]", d[k]))
                v = apply(d[k].translate(YM)).translate(MY) if my else apply(d[k])
                if v == d[k]:
                    if re.search(r"\d", v) and not any(swap(v.translate(YM), a, "0")[1] for a in old):
                        notes.append(f"#{i}：{lp} の {k} に図の数字が見つからない。文を確かめる")
                    continue
                files[lp] = files[lp].replace(f"  {json.dumps(k)}: {json.dumps(d[k], ensure_ascii=False)}", f"  {json.dumps(k)}: {json.dumps(v, ensure_ascii=False)}")
                if lp.endswith("/ja.json"):
                    for p in pages:
                        files[p] = re.sub(rf'(data-i18n(?:-html)?="{k}"[^>]*>){re.escape(d[k])}', lambda m: m[1] + v, get(p))
        c["values"] = new
        done.append(f"#{i}：{'、'.join(a + '→' + b for a, b in pairs)}")
    if bad:
        print("\n".join("NG: " + b for b in bad))
        return 1
    files[BOOK] = json.dumps(book, ensure_ascii=False, indent=1) + "\n"
    stale = [p for p, t in files.items() if t != read(p)]
    if check:
        print("\n".join(["NOTE: " + n for n in notes] + ["NG: グラフが古い（build_charts.py を実行）: " + p for p in stale]) or "OK")
        return int(bool(stale))
    for p in stale:
        write(p, files[p])
    for a in sys.argv[1:]:
        if a.startswith("--notes=") and notes:
            write(a[8:], "".join(f"- {n}\n" for n in notes))
    print("\n".join(["直した " + d for d in done] + ["NOTE: " + n for n in notes]) or f"グラフ: {len(book['figures'])} 件、直す数字なし")
    return 0


if __name__ == "__main__":
    sys.exit(main())
