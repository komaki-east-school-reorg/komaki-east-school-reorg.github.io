#!/usr/bin/env python3
"""記事を足す・直したときの訳を、作業ファイル1枚で14言語にそろえる（2026-12-18 ユーザー指示「15分で終わるように」）。

14の辞書（data/i18n/*.json、各約45万字）を開いて1つずつ直すのをやめ、
「訳が要る文だけを抜き出す → まとめて訳す → 検査して一度に流し込む」にする。

  python3 .github/scripts/i18n_job.py collect [--since REF] [--keys k1,k2] [--pending-only]
      訳が要るものを auto_i18n/job.json に書く。対象は
        ・ja.json で REF（既定 HEAD）から足された・変わったキー（その言語の値も同時に変えてあれば除く）
        ・data/i18n_pending.json に残っているキー（日本語・英語で先に公開した分）
        ・data/events.json で14言語のそろっていない予定
      exit 0 = 訳すものがある / 2 = 何も無い

  python3 .github/scripts/i18n_job.py apply FILE [FILE...] [--no-build]
      訳のファイル（下の形。言語を分けた複数のファイルでよい）を検査し、合格なら
      14辞書・ja-kids・events.json に流し込み、生成物を作り直して auto_gates.py まで回す。
      1件でも不合格なら何も書かない。exit 0 = 取り込んだ / 1 = 不合格 / 2 = 取り込むものが無い

  python3 .github/scripts/i18n_job.py pending k1,k2 [--langs pt,vi,...]
      日本語・英語で先に公開するとき。まだの言語には英語（ja-kids には日本語）を仮に入れ、
      data/i18n_pending.json に書く。あとで collect が拾う。

訳のファイルの形（job.json の items と同じキー）:
  {"items": {"<辞書のキー>": {"pt": "...", "ja-kids": "...", ...},
             "events:2027-01-09#0": {"pt": "...", ...}}}
"""
import json
import os
import re
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import term_rules  # noqa: E402

LANGS = ["ja", "en", "pt", "vi", "tl", "es", "zh", "id", "ko", "ne", "tr", "my", "ur", "th"]
DICT_LANGS = LANGS[1:] + ["ja-kids"]       # ja 以外に訳を入れる辞書
I18N = "data/i18n"
PENDING = "data/i18n_pending.json"
EVENTS = "data/events.json"
JOB_DIR = "auto_i18n"
JOB = os.path.join(JOB_DIR, "job.json")
SPLIT_AT = 40                               # これより多ければ3人に分ける目安

KANA = re.compile(r"[\u3040-\u30ff]")
JA_CHARS = re.compile(r"[\u3040-\u30ff\u4e00-\u9fff]")
CTRL = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u202a-\u202e\u2066-\u2069\ufeff]")
TAG = re.compile(r"<\s*(/?)\s*([a-zA-Z0-9]+)([^>]*)>")
HREF = re.compile(r'\bhref\s*=\s*"([^"]*)"')
MARK = re.compile(r'data-(past|until)="(\d{4}-\d{2}-\d{2})"')
SMALL = re.compile(r"<small>(.*?)</small>", re.S)
SOFT_TAGS = {"br", "wbr"}                   # 言語で改行位置が変わってよいもの

RULES = """訳の決まり（このサイト共通。必ず守る）
- 出力は JSON だけ。形は {"items": {"<キー>": {"<言語>": "<訳>", ...}}}。needs に書かれた言語をすべて書く。
- HTML タグ・属性（href・class・data-past・data-until など）は ja と同じものを同じ順で残し、中の文だけ訳す。<br>・<wbr> は言語に合わせて増減してよい。
- 見出しの <small> 副題：en の副題は日本語（ja の見出し本文そのまま）、それ以外の言語と ja-kids の副題は英語。
- ja-kids は小学3年生が読める日本語（むずかしい漢字はひらがな、短い文）。意味は ja と同じ。
- 地域差：pt はブラジル（ônibus・usuário、ginásio は体育館だけ・中学校は escola secundária）、es は中南米（bus・computadora・celular、vosotros は使わない）、zh は中国大陸の簡体字（家长・来源・学区・小学・中学）。
- 新校名・学校区はラテン文字の言語と my では Tokadai Higashi / Tokadai Nishi（方角を訳さない）、zh は 桃花台东／西、ko は 도카다이 동／서、ne は तोकादाइ पूर्व／पश्चिम。英語は米国式（-ize）。
- 「市民」ではなく「住民」の意味で訳す（resident）。個人名・政党名は書かない。
- & は & のまま書く（&amp; にしない）。\\' を書かない。改行は ja に無ければ入れない。
- 文体はその言語の自然な書き言葉。機械的な直訳や、日本語の語順のままの訳にしない。
- context に en があれば英語を橋にしてよいが、意味は ja を正とする。
- 固有名詞（長音記号・ハイフンを付けない）：小牧市 Komaki / 篠岡 Shinooka / 桃花台 Tokadai / 光ヶ丘 Hikarigaoka /
  桃ヶ丘 Momogaoka / 陶 Sue / 大城 Oshiro / 桃陵 Toryo / 城山 Shiroyama / 大草 Okusa / しのおか学園 Shinooka Gakuen /
  東部市民センター Eastern Civic Center / 地域協議会 community council / 学校再編 school reorganization。
  zh：篠冈・桃花台・光之丘・桃之丘・篠冈学园・学校重组。ko：고마키 / 시노오카 / 도카다이 / 시노오카 학원 / 학교 재편。
  ne：कोमाकी / सिनोओका / तोकादाइ / सिनोओका गाकुएन / विद्यालय पुनर्गठन。
  ur：کوماکی / شینوؤکا / ٹوکادائی / شینوؤکا گاکوئن / اسکولوں کی تنظیمِ نو、新校名 ٹوکادائی مشرقی / ٹوکادائی مغربی。
  th：โคมากิ / ชิโนโอกะ / โทกาได / ชิโนโอกะกาคุเอ็น / การปรับโครงสร้างโรงเรียน、新校名 โทกาไดตะวันออก / โทกาไดตะวันตก。
  ne・ur・th の数字は算用数字（0-9）。
- ja-kids の needs があるキーは、ja をやさしく言いかえた日本語を書く（訳ではない）。
"""


# ---------------------------------------------------------------- 読み書き

def load(path, default=None):
    if not os.path.exists(path):
        return default
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def dump(path, data):
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        f.write(json.dumps(data, ensure_ascii=False, indent=2) + "\n")
    os.replace(tmp, path)


def git_json(ref, path):
    r = subprocess.run(["git", "show", f"{ref}:{path}"], capture_output=True, text=True, encoding="utf-8")
    if r.returncode != 0:
        return {}
    return json.loads(r.stdout)


def load_pending():
    return load(PENDING, {"note": "", "keys": {}})


def key_pages():
    """キー → それを使うページ名の一覧（訳す人への手がかり）。"""
    out = {}
    attr = re.compile(r'data-i18n(?:-html|-aria|-alt)?="([^"]+)"')
    for name in sorted(os.listdir(".")):
        if name.endswith(".html"):
            with open(name, encoding="utf-8") as f:
                for k in set(attr.findall(f.read())):
                    out.setdefault(k, []).append(name)
    return out


def event_entries(events):
    """(id, 予定の辞書) を返す。id は events:<日付>#<番号>。"""
    for date, ev in events.get("events", {}).items():
        for i, e in enumerate(ev if isinstance(ev, list) else [ev]):
            if isinstance(e, dict) and isinstance(e.get("ja"), str):
                yield f"events:{date}#{i}", e


# ---------------------------------------------------------------- collect

def cmd_collect(args):
    since = "HEAD"
    only = None
    pending_only = "--pending-only" in args
    if "--since" in args:
        since = args[args.index("--since") + 1]
    if "--keys" in args:
        only = set(args[args.index("--keys") + 1].split(","))

    cur = {l: load(f"{I18N}/{l}.json", {}) for l in ["ja"] + DICT_LANGS}
    items = {}

    def need(key, langs, reason):
        langs = [l for l in DICT_LANGS if l in langs]
        if not langs:
            return
        it = items.setdefault(key, {"reason": reason, "needs": []})
        it["needs"] = [l for l in DICT_LANGS if l in set(it["needs"]) | set(langs)]

    # 1. ja で足された・変わったキー
    if not pending_only:
        old = {l: git_json(since, f"{I18N}/{l}.json") for l in ["ja"] + DICT_LANGS}
        for k, v in cur["ja"].items():
            if only is not None and k not in only:
                continue
            if k not in old["ja"]:
                need(k, [l for l in DICT_LANGS if old[l].get(k) == cur[l].get(k) or k not in cur[l]], "added")
            elif old["ja"][k] != v:
                # その言語の値も同時に変えてあれば（ふつうは en）、直し済みとみなす
                need(k, [l for l in DICT_LANGS if old[l].get(k) == cur[l].get(k)], "changed")
        # ja に無くても、ほかの辞書に欠けているキー
        for k in cur["ja"]:
            if only is not None and k not in only:
                continue
            miss = [l for l in DICT_LANGS if k not in cur[l]]
            if miss:
                need(k, miss, "missing")
    # 2. 先に公開した分
    for k, langs in load_pending().get("keys", {}).items():
        if k in cur["ja"] and (only is None or k in only):
            need(k, langs, "pending")

    # 3. 予定（events.json）
    events = load(EVENTS, {})
    ev_items = {}
    for eid, e in event_entries(events):
        miss = [l for l in LANGS[1:] if not (isinstance(e.get(l), str) and e[l].strip())]
        if miss and (only is None or eid in only):
            ev_items[eid] = {"reason": "event", "needs": miss}

    if not items and not ev_items:
        print("訳すものはありません。")
        return 2

    pages = key_pages()
    out_items = {}
    for k, it in items.items():
        ctx = {"ja": cur["ja"][k]}
        if "en" not in it["needs"] and cur["en"].get(k):
            ctx["en"] = cur["en"][k]
        if "ja-kids" not in it["needs"] and cur["ja-kids"].get(k):
            ctx["ja-kids"] = cur["ja-kids"][k]
        out_items[k] = {**it, "context": ctx, "pages": pages.get(k, [])[:4]}
    for eid, it in ev_items.items():
        e = dict(event_entries(events))[eid]
        ctx = {"ja": e["ja"]}
        if "en" not in it["needs"]:
            ctx["en"] = e["en"]
        out_items[eid] = {**it, "context": ctx, "pages": ["schedule.html（予定の名前・1行）"]}

    os.makedirs(JOB_DIR, exist_ok=True)
    job = {"rules": RULES,
           "term_rules": [{"langs": r["langs"], "avoid": r["avoid"], "use": r["use"]}
                          for r in load("data/term_rules.json")["rules"]],
           "items": out_items}
    dump(JOB, job)
    n_cells = sum(len(v["needs"]) for v in out_items.values())
    print(f"{JOB} に {len(out_items)} 件（訳 {n_cells} 本）を書きました。")
    for k, v in out_items.items():
        print(f"  - {k} [{v['reason']}] {len(v['needs'])}言語")
    if len(out_items) > SPLIT_AT:
        print(f"多いので、言語を3つに分けて訳すと早い（{SPLIT_AT}件超）。")
    return 0


# ---------------------------------------------------------------- 検査

def tag_shape(s):
    """タグ名（br・wbr を除く）の並びと、href・data-past/until の並び。"""
    names = [(m.group(1), m.group(2).lower()) for m in TAG.finditer(s) if m.group(2).lower() not in SOFT_TAGS]
    return names, HREF.findall(s), MARK.findall(s)


def check_value(key, lang, v, src, is_event, rules):
    errs, warns = [], []
    if not isinstance(v, str) or not v.strip():
        return [f"{key} {lang}: 訳が無い"], warns
    if CTRL.search(v):
        errs.append(f"{key} {lang}: 制御文字を含む")
    if "\n" in v and "\n" not in src:
        errs.append(f"{key} {lang}: 改行を含む")
    if "\\'" in v:
        errs.append(f"{key} {lang}: \\' を含む")
    if "&amp;" in v and "&amp;" not in src:
        errs.append(f"{key} {lang}: &amp; を含む（& のまま書く）")
    if re.search(r"sk-ant-|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_|-----BEGIN", v):
        errs.append(f"{key} {lang}: 認証情報らしき文字列を含む")
    if re.search(r"(?i)javascript:|vbscript:|<\s*script|\son[a-z]+\s*=", v):
        errs.append(f"{key} {lang}: スクリプトらしき文字列を含む")
    if is_event:
        if "<" in v or ">" in v:
            errs.append(f"{key} {lang}: 予定の名前にタグ記号")
    else:
        a, b = tag_shape(src), tag_shape(v)
        if a[0] != b[0]:
            errs.append(f"{key} {lang}: タグの並びが ja と違う")
        if a[1] != b[1]:
            errs.append(f"{key} {lang}: リンク先（href）が ja と違う")
        if a[2] != b[2]:
            errs.append(f"{key} {lang}: data-past / data-until の印が ja と違う")
        # <small> 副題：en は日本語、ほかは英語
        if "<small>" in src:
            subs = SMALL.findall(v)
            if lang == "en":
                if subs and not JA_CHARS.search(subs[-1]):
                    errs.append(f"{key} en: <small> 副題は日本語（ja の見出し本文）")
            elif subs and JA_CHARS.search(subs[-1]):
                errs.append(f"{key} {lang}: <small> 副題は英語")
    if lang == "ja-kids":
        if not JA_CHARS.search(v):
            errs.append(f"{key} ja-kids: 日本語になっていない")
    else:
        body = SMALL.sub("", v) if lang == "en" else v
        if KANA.search(body):
            warns.append(f"{key} {lang}: かなが残っている（意図したものか確かめる）")
        for r, hit in term_rules.violations(lang, v, rules):
            errs.append(f"{key} {lang}: 「{hit}」は使わない表記（{r['use']}）")
        if len(v) > max(200, len(src) * 6):
            warns.append(f"{key} {lang}: 長い（{len(v)}字）")
    return errs, warns


# ---------------------------------------------------------------- apply

def insert_ordered(target, ja, key, value):
    """target に key を入れる。無ければ ja の並びで直前にあるキーの後ろに。"""
    if key in target:
        target[key] = value
        return target
    order = list(ja.keys())
    prev = None
    for k in order[:order.index(key)] if key in order else []:
        if k in target:
            prev = k
    out = {}
    if prev is None:
        out[key] = value
    for k, v in target.items():
        out[k] = v
        if k == prev:
            out[key] = value
    return out


# auto_gates.py のうち、自動更新パイプライン専用の検査（手作業の変更では必ず出るので無視する。publish スキルと同じ扱い）
PIPELINE_ONLY = ("許可されていないファイルの変更", "evidence.json")


def gate_problems(output):
    return [ln for ln in output.splitlines()
            if ln.startswith("NG") and not any(p in ln for p in PIPELINE_ONLY)]


def run_builds():
    """生成物を作り直す。辞書から作る4つは順番どおりに必ず作り（索引 → 関連リンク → llms）、
    ほかは並行で --check して古いものだけ作る。"""
    from concurrent.futures import ThreadPoolExecutor
    py = lambda s: f".github/scripts/{s}.py"
    always = ["build_page_dicts", "build_search_index", "build_crosslinks", "build_llms"]
    maybe = ["build_static_seo", "build_tool_static", "build_qa_pages", "build_pubcom_pages",
             "build_event_pages", "build_community_history", "build_feed", "build_calendar",
             "build_nearby_komaki", "build_manifest"]
    maybe = [s for s in maybe if os.path.exists(py(s))]
    with ThreadPoolExecutor(max_workers=6) as ex:
        stale_f = {s: ex.submit(subprocess.run, [sys.executable, py(s), "--check"], capture_output=True, text=True)
                   for s in maybe}
        for s in always:
            r = subprocess.run([sys.executable, py(s)], capture_output=True, text=True)
            if r.returncode != 0:
                print(f"✗ {s} が失敗しました:\n{r.stdout[-1500:]}{r.stderr[-1500:]}")
                return False
        stale = [s for s in maybe if stale_f[s].result().returncode != 0]
    for s in stale:
        r = subprocess.run([sys.executable, py(s)], capture_output=True, text=True)
        if r.returncode != 0:
            print(f"✗ {s} が失敗しました:\n{r.stdout[-1500:]}{r.stderr[-1500:]}")
            return False
    print("作り直した生成物: " + "、".join(always + stale))
    g = subprocess.run([sys.executable, ".github/scripts/auto_gates.py"], capture_output=True, text=True)
    bad = gate_problems(g.stdout + g.stderr)
    if bad:
        print("✗ auto_gates.py が落ちました:\n  " + "\n  ".join(bad))
        return False
    print("✓ auto_gates.py 合格（自動更新専用の2つの検査は除く）")
    return True


def cmd_apply(args):
    no_build = "--no-build" in args
    files = [a for a in args if not a.startswith("--")]
    if not files:
        print("訳のファイルを指定してください。")
        return 1
    merged = {}
    for f in files:
        data = load(f)
        if not isinstance(data, dict) or not isinstance(data.get("items"), dict):
            print(f"✗ {f}: {{\"items\": {{...}}}} の形ではありません")
            return 1
        for k, langs in data["items"].items():
            if not isinstance(langs, dict):
                print(f"✗ {f}: {k} の値がオブジェクトではありません")
                return 1
            merged.setdefault(k, {}).update(langs)
    if not merged:
        return 2

    job = load(JOB, {"items": {}}).get("items", {})
    dicts = {l: load(f"{I18N}/{l}.json", {}) for l in ["ja"] + DICT_LANGS}
    events = load(EVENTS, {})
    ev_map = dict(event_entries(events))
    rules = term_rules.load_rules()

    errs, warns = [], []
    for k, langs in merged.items():
        is_event = k.startswith("events:")
        if is_event:
            if k not in ev_map:
                errs.append(f"{k}: その予定がありません")
                continue
            src = ev_map[k]["ja"]
            allowed = LANGS[1:]
        else:
            if k not in dicts["ja"]:
                errs.append(f"{k}: ja.json に無いキー")
                continue
            src = dicts["ja"][k]
            allowed = DICT_LANGS
        for l in langs:
            if l not in allowed:
                errs.append(f"{k}: 知らない言語 {l}")
        for l in job.get(k, {}).get("needs", []):
            if l not in langs:
                errs.append(f"{k} {l}: job.json で要るのに訳が無い")
        for l, v in langs.items():
            if l in allowed:
                e, w = check_value(k, l, v, src, is_event, rules)
                errs += e
                warns += w
    for w in warns:
        print("⚠ " + w)
    if errs:
        print(f"✗ 不合格（{len(errs)}件）。何も書いていません。")
        for e in errs[:60]:
            print("  - " + e)
        return 1

    # 書き込み
    touched = set()
    for k, langs in merged.items():
        if k.startswith("events:"):
            ev_map[k].update(langs)          # 同じ辞書を指しているので events に反映される
            touched.add("events")
            continue
        for l, v in langs.items():
            dicts[l] = insert_ordered(dicts[l], dicts["ja"], k, v)
            touched.add(l)
    for l in touched - {"events"}:
        dump(f"{I18N}/{l}.json", dicts[l])
    if "events" in touched:
        dump(EVENTS, events)

    # 訳した分を pending から消す
    pend = load_pending()
    keys = pend.get("keys", {})
    for k, langs in merged.items():
        if k in keys:
            rest = [l for l in keys[k] if l not in langs]
            if rest:
                keys[k] = rest
            else:
                del keys[k]
    if os.path.exists(PENDING):
        dump(PENDING, pend)

    n = sum(len(v) for v in merged.values())
    print(f"✓ {len(merged)} 件・訳 {n} 本を取り込みました（{len(touched)} ファイル）。")
    if no_build:
        return 0
    return 0 if run_builds() else 1


# ---------------------------------------------------------------- pending

def cmd_pending(args):
    if not args or args[0].startswith("--"):
        print("キーを指定してください（カンマ区切り）。")
        return 1
    keys = args[0].split(",")
    langs = [l for l in DICT_LANGS if l != "en"]
    if "--langs" in args:
        langs = args[args.index("--langs") + 1].split(",")
    dicts = {l: load(f"{I18N}/{l}.json", {}) for l in ["ja"] + DICT_LANGS}
    for k in keys:
        if k not in dicts["ja"] or not dicts["en"].get(k):
            print(f"✗ {k}: ja と en に先に書いてください")
            return 1
    pend = load_pending()
    pend["note"] = ("日本語・英語で先に公開して、ほかの言語の訳がまだのキー。画面には英語（ja-kids は日本語）が仮に出ている。"
                    "i18n_job.py collect が拾い、apply で訳が入ると消える。手で消さない。")
    touched = set()
    for k in keys:
        for l in langs:
            if l not in dicts or l == "en":
                continue
            if k not in dicts[l]:
                dicts[l] = insert_ordered(dicts[l], dicts["ja"], k,
                                          dicts["ja"][k] if l == "ja-kids" else dicts["en"][k])
                touched.add(l)
        cur = pend.setdefault("keys", {}).get(k, [])
        pend["keys"][k] = [l for l in DICT_LANGS if l in set(cur) | set(langs) and l != "en"]
    for l in touched:
        dump(f"{I18N}/{l}.json", dicts[l])
    dump(PENDING, pend)
    print(f"✓ {len(keys)} キーを {PENDING} に書きました（仮の英語を {len(touched)} 辞書に）。")
    return 0


def main():
    if len(sys.argv) < 2:
        print(__doc__)
        return 1
    cmd, args = sys.argv[1], sys.argv[2:]
    if cmd == "collect":
        return cmd_collect(args)
    if cmd == "apply":
        return cmd_apply(args)
    if cmd == "pending":
        return cmd_pending(args)
    print(__doc__)
    return 1


if __name__ == "__main__":
    sys.exit(main())
