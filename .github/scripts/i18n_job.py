#!/usr/bin/env python3
"""記事を足す・直したときの訳を、作業ファイル1枚で14言語にそろえる（2026-12-18 ユーザー指示「15分で終わるように」）。

14の辞書（data/i18n/*.json、各約45万字）を開いて1つずつ直すのをやめ、
「訳が要る文だけを抜き出す → まとめて訳す → 検査して一度に流し込む」にする。

  python3 .github/scripts/i18n_job.py collect [--since REF] [--keys k1,k2] [--pending-only] [--limit N]
      訳が要るものを auto_i18n/job.json に書く。対象は
        ・ja.json で REF（既定 HEAD）から足された・変わったキー（その言語の値も同時に変えてあれば除く）
        ・data/i18n_pending.json に残っているキー（日本語・英語で先に公開した分）
        ・data/events.json で14言語のそろっていない予定
      exit 0 = 訳すものがある / 2 = 何も無い

  python3 .github/scripts/i18n_job.py apply FILE [FILE...] [--no-build] [--partial]
      訳のファイル（下の形。言語を分けた複数のファイルでよい）を検査し、合格なら
      14辞書・ja-kids・events.json に流し込み、生成物を作り直して auto_gates.py まで回す。
      1件でも不合格なら何も書かない（--partial は、不合格の訳だけ外して残りを取り込む。外した分は
      pending に残り、次の回でまた訳す。GitHub の自動翻訳が使う）。exit 0 = 取り込んだ / 1 = 不合格 / 2 = 取り込むものが無い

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
- ja-kids は1文を40字以内に。「。」か <br> で切れるまでが65字を超えると機械検査に落ちる。長い文は2つ3つに分けて「。」で切る。タグの中の文も同じ。
"""


QUIZ_RULES = """
クイズの決まり（quiz:・quizui:・qfact: のキー）
- quiz:<id>:o0 が正解、o1・o2 はまちがいの選択肢。どれも意味を変えずに訳し、3つが同じ文字列にならないようにする。
- 「地名の読み方」の問い（en に漢字が残っているもの）は en と同じく漢字を問いに残し、選択肢は en と同じローマ字の読みのまま。
- 町・寺・お店・団体の名前は en と同じ形（ローマ字）を基本に、その言語の文字で音写してよい。
- quizui: と qfact:tpl: の {x} {n} {t} {k} などの差し込みはそのまま残す。
- 答えが分かってしまう言い回しや、原文に無いヒントを足さない。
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


# ---------------------------------------------------------------- クイズ（data/quiz/<言語>.json・data/quiz_facts.json）
# 辞書のキーと同じ「キー → 言語 → 文」の形にそろえて扱う（2026-12-18 追加）。
#   quiz:<問いのid>:q / quiz:<id>:o0..o2（o0 が正解）/ quizui:<ui のキー>
#   qfact:facts|years|months:<id>（名前）/ qfact:kinds:<種類> / qfact:tpl:<型> / qfact:towns:<町>
# 出どころ（src）は全言語で同じ日本語なので訳さず en から写す。
QUIZ_DIR = "data/quiz"
QFACTS = "data/quiz_facts.json"
QUIZ_PREFIXES = ("quiz:", "quizui:", "qfact:")
NAME_ORDER = ["ja", "ja-kids"] + LANGS[1:]


def disk(path):
    return load(path)


def quiz_values(lang, loader=disk):
    """その言語のいまのクイズの文を キー → 文 で返す（無い言語は空）。"""
    out = {}
    q = loader(f"{QUIZ_DIR}/{lang}.json")
    if q:
        for x in q.get("items", []):
            out[f"quiz:{x['id']}:q"] = x["q"]
            for i, o in enumerate(x["o"]):
                out[f"quiz:{x['id']}:o{i}"] = o
        for k, v in q.get("ui", {}).items():
            out[f"quizui:{k}"] = v
    F = loader(QFACTS) or {}
    for sec in ("facts", "years", "months"):
        for x in F.get(sec, []):
            if (x.get("name") or {}).get(lang):
                out[f"qfact:{sec}:{x['id']}"] = x["name"][lang]
    for k, v in F.get("kinds", {}).items():
        if v["name"].get(lang):
            out[f"qfact:kinds:{k}"] = v["name"][lang]
    for sec in ("tpl", "towns"):
        for k, v in F.get(sec, {}).items():
            if v.get(lang):
                out[f"qfact:{sec}:{k}"] = v[lang]
    return out


def quiz_hint(key):
    if key.startswith("quiz:"):
        part = key.rsplit(":", 1)[1]
        return {"q": "クイズの問い", "o0": "選択肢（正解）", "o1": "選択肢（まちがい）", "o2": "選択肢（まちがい）"}.get(part, "")
    if key.startswith("quizui:"):
        return "クイズの画面の短い文言（{x}{n} などはそのまま残す）"
    if key.startswith("qfact:tpl:"):
        return "組み立てる問題の型（{x}{t}{k} はそのまま残す）"
    return "組み立てる問題の選択肢に出る名前（短く）"


def quiz_write(merged, backups):
    """クイズの訳をファイルに組み立てて書く。問題があれば (エラー一覧) を返し、何も書かない。"""
    ja = load(f"{QUIZ_DIR}/ja.json")
    en = load(f"{QUIZ_DIR}/en.json")
    en_items = {x["id"]: x for x in en["items"]}
    F = load(QFACTS)
    by_lang = {}
    for k, langs in merged.items():
        for l, v in langs.items():
            by_lang.setdefault(l, {})[k] = v
    errs, files = [], {}
    for l in [x for x in NAME_ORDER if x in by_lang]:
        vals = by_lang[l]
        allv = {**quiz_values(l), **vals}
        path = f"{QUIZ_DIR}/{l}.json"
        q = load(path)
        if q is None or any(k.startswith(("quiz:", "quizui:")) for k in vals):
            q = q or {"description": en["description"], "ui": {}, "items": []}
            old = {x["id"]: x for x in q["items"]}
            items = []
            for x in ja["items"]:
                base = dict(old.get(x["id"]) or en_items[x["id"]])
                qq = allv.get(f"quiz:{x['id']}:q")
                oo = [allv.get(f"quiz:{x['id']}:o{i}") for i in range(len(x["o"]))]
                if not qq or None in oo:
                    errs.append(f"{l} {x['id']}: 問いか選択肢の訳が無い")
                    continue
                if len(set(oo)) != len(oo):
                    errs.append(f"{l} {x['id']}: 選択肢が重なっている {oo}")
                base["q"], base["o"] = qq, oo
                items.append(base)
            ui = dict(q.get("ui", {}))
            for k in ja["ui"]:
                v = allv.get(f"quizui:{k}")
                if v is None:
                    errs.append(f"{l} ui {k}: 訳が無い")
                else:
                    ui[k] = v
            q["items"], q["ui"] = items, ui
            files[path] = q
        for k, v in vals.items():
            if not k.startswith("qfact:"):
                continue
            _, sec, ident = k.split(":", 2)
            if sec in ("facts", "years", "months"):
                hit = [x for x in F[sec] if x["id"] == ident]
                if not hit:
                    errs.append(f"{k}: その事実がありません")
                    continue
                hit[0]["name"][l] = v
            elif sec == "kinds":
                F["kinds"][ident]["name"][l] = v
            else:
                F[sec][ident][l] = v
    if errs:
        return errs
    # 名前の言語の並びを ja, ja-kids, en, pt … th にそろえる
    def order(d):
        return {k: d[k] for k in NAME_ORDER if k in d} | {k: v for k, v in d.items() if k not in NAME_ORDER}
    for sec in ("facts", "years", "months"):
        for x in F[sec]:
            x["name"] = order(x["name"])
    for v in F["kinds"].values():
        v["name"] = order(v["name"])
    for sec in ("tpl", "towns"):
        for k in F[sec]:
            F[sec][k] = order(F[sec][k])
    files[QFACTS] = F
    for path, data in files.items():
        if path not in backups:
            backups[path] = open(path, encoding="utf-8").read() if os.path.exists(path) else None
        tmp = path + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            f.write(json.dumps(data, ensure_ascii=False, indent=1) + "\n")
        os.replace(tmp, path)
    return []


# ---------------------------------------------------------------- 更新履歴（data/site-updates.json、2026-12-18 から14言語）
# 行に ID が無いので、日付と ja の文から作る：upd:<日付>:<ja の sha1 の先頭8桁>。
# 新しい行は ja・en だけで書いてよく（自動で足す行も同じ）、残りの言語は collect（--pending-only でも）が拾う。
UPDATES = "data/site-updates.json"
UPD_LANGS = LANGS[2:]                       # en は書く人が書く。pt … th を埋める


def upd_key(it):
    import hashlib
    return f"upd:{it.get('date', '')}:{hashlib.sha1(it.get('ja', '').encode('utf-8')).hexdigest()[:8]}"


def upd_order(it):
    """date, type, ja, en, pt … th, そのほか（link・auto_key など）の順に並べる。"""
    head = ["date", "type", "ja", "en"] + UPD_LANGS
    return {k: it[k] for k in head if k in it} | {k: v for k, v in it.items() if k not in head}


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
    want_langs = set(args[args.index("--langs") + 1].split(",")) if "--langs" in args else None
    prefixes = tuple(args[args.index("--prefix") + 1].split(",")) if "--prefix" in args else ()
    out_path = args[args.index("--out") + 1] if "--out" in args else JOB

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

    # 3b. 更新履歴（英語のある行で、ほかの言語が欠けているもの）
    up_items = {}
    for it in (load(UPDATES, {}) or {}).get("updates", []):
        if not isinstance(it.get("en"), str) or not it["en"].strip():
            continue
        miss = [l for l in UPD_LANGS if not (isinstance(it.get(l), str) and it[l].strip())]
        k = upd_key(it)
        if miss and (only is None or k in only):
            up_items[k] = {"reason": "update", "needs": miss, "context": {"ja": it["ja"], "en": it["en"]},
                           "pages": ["サイトの更新履歴の1行（名詞で終わる短い一行・文にしない・句点なし）"]}

    # 4. クイズ（無い言語・足された問い・日本語が変わった問い）
    qz_items = {}
    if not pending_only:
        units = []
        ja_q = quiz_values("ja")
        old_ja = quiz_values("ja", lambda p: git_json(since, p) or None)
        en_q = quiz_values("en")
        cur_q = {l: quiz_values(l) for l in DICT_LANGS}
        old_q = {l: quiz_values(l, lambda p: git_json(since, p) or None) for l in DICT_LANGS}
        for k, v in ja_q.items():
            if only is not None and k not in only:
                continue
            miss = [l for l in DICT_LANGS if k not in cur_q[l]]
            if k in old_ja and old_ja[k] != v:
                miss += [l for l in DICT_LANGS if old_q[l].get(k) == cur_q[l].get(k) and l not in miss]
            if miss:
                qz_items[k] = {"reason": "quiz", "needs": [l for l in DICT_LANGS if l in miss],
                               "context": {"ja": v, **({"en": en_q[k]} if k in en_q and "en" not in miss else {})},
                               "pages": [quiz_hint(k)]}

    # 絞り込み（任せる相手ごとに作業ファイルを分けるため）
    def narrow(d):
        out = {}
        for k, it in d.items():
            if prefixes and not k.startswith(prefixes):
                continue
            needs = [l for l in it["needs"] if not want_langs or l in want_langs]
            if needs:
                out[k] = {**it, "needs": needs}
        return out
    items, ev_items, qz_items, up_items = narrow(items), narrow(ev_items), narrow(qz_items), narrow(up_items)

    if not items and not ev_items and not qz_items and not up_items:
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
    out_items.update(qz_items)
    out_items.update(up_items)
    # 一度に訳す件数の上限（GitHub の自動翻訳は多すぎると AI の手数の上限で落ちる。残りは次の回が拾う）
    if "--limit" in args:
        limit = int(args[args.index("--limit") + 1])
        if len(out_items) > limit:
            print(f"{len(out_items)} 件のうち {limit} 件だけを今回の分にします（残りは次の回）。")
            out_items = dict(list(out_items.items())[:limit])

    os.makedirs(os.path.dirname(out_path) or ".", exist_ok=True)
    job = {"rules": RULES + (QUIZ_RULES if qz_items else ""),
           "term_rules": [{"langs": r["langs"], "avoid": r["avoid"], "use": r["use"]}
                          for r in load("data/term_rules.json")["rules"]],
           "items": out_items}
    dump(out_path, job)
    n_cells = sum(len(v["needs"]) for v in out_items.values())
    print(f"{out_path} に {len(out_items)} 件（訳 {n_cells} 本）を書きました。")
    shown = list(out_items.items())
    for k, v in shown[:30]:
        print(f"  - {k} [{v['reason']}] {len(v['needs'])}言語")
    if len(shown) > 30:
        print(f"  …ほか {len(shown) - 30} 件")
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
        # 1行の長さ（auto_gates.py check 4 と同じ数え方。直すときは両方）
        if not is_event and not re.match(r"meta_|footer_langs$", key):
            t = re.sub(r"<[^>]+>", "", re.sub(r"<br\s*/?>|</li>|</p>|</h\d>", "\n", v))
            for x in re.split(r"[。！？：|\n]", t):
                x = re.sub(r"\s", "", x)
                m = len(x) + 0.9 * sum("\u4e00" <= c <= "\u9fff" for c in x)
                if m > 65:
                    errs.append(f"{key} ja-kids: 1行が長すぎる（{m:.0f} / 上限65）")
                    break
    else:
        body = SMALL.sub("", v) if lang == "en" else v
        if KANA.search(body):
            warns.append(f"{key} {lang}: かなが残っている（意図したものか確かめる）")
        for r, hit in ([] if key in term_rules.EXEMPT else term_rules.violations(lang, v, rules)):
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
    maybe = ["build_static_seo", "build_pubcom_history", "build_tool_static", "build_pubcom_trends", "build_qa_pages", "build_pubcom_pages",
             "build_event_pages", "build_community_history", "build_feed", "build_calendar",
             "build_nearby_komaki", "build_manifest", "build_shops"]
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
    if "build_qa_pages" in stale:   # 問いを足すと qa/ のページが増え、そのページ別辞書もいる（2026-12-19）
        subprocess.run([sys.executable, py("build_page_dicts")], capture_output=True, text=True)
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
    job_files = [args[i + 1] for i, a in enumerate(args) if a == "--job"]
    files = [a for i, a in enumerate(args) if not a.startswith("--") and (i == 0 or args[i - 1] != "--job")]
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

    job = {}
    for jf in job_files or ([JOB] if os.path.exists(JOB) else []):
        for k, it in load(jf, {"items": {}}).get("items", {}).items():
            job.setdefault(k, {"needs": []})["needs"] += it.get("needs", [])
    ja_quiz = quiz_values("ja")
    updates = load(UPDATES, {"updates": []})
    up_map = {upd_key(it): it for it in updates.get("updates", [])}
    dicts = {l: load(f"{I18N}/{l}.json", {}) for l in ["ja"] + DICT_LANGS}
    events = load(EVENTS, {})
    ev_map = dict(event_entries(events))
    rules = term_rules.load_rules()

    errs, warns = [], []
    for k, langs in merged.items():
        is_event = k.startswith("events:") or k.startswith(QUIZ_PREFIXES)
        if k.startswith("upd:"):
            if k not in up_map:
                errs.append(f"{k}: その更新履歴の行がありません（日本語が変わった？）")
                continue
            src = up_map[k]["ja"]
            allowed = UPD_LANGS
            is_event = True
            for l, v in langs.items():
                if isinstance(v, str) and (re.search(r"https?:|<|>", v) or v.rstrip().endswith(("。", "."))):
                    errs.append(f"{k} {l}: 更新履歴は URL・タグ・句点なしの一行")
        elif k.startswith(QUIZ_PREFIXES):
            if k not in ja_quiz:
                errs.append(f"{k}: クイズに無いキー")
                continue
            src = ja_quiz[k]
            allowed = DICT_LANGS
        elif is_event:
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
    if errs and "--partial" in args:
        for k in list(merged):
            whole = any(e.startswith(f"{k}:") for e in errs)
            merged[k] = {l: v for l, v in merged[k].items() if not whole and not any(e.startswith(f"{k} {l}:") for e in errs)}
            if not merged[k]:
                del merged[k]
        print(f"⚠ 不合格の {len(errs)} 件を外して取り込みます（外した分は pending に残ります）。")
        for e in errs[:60]:
            print("  - " + e)
        if not merged:
            return 1
        errs = []
    if errs:
        print(f"✗ 不合格（{len(errs)}件）。何も書いていません。")
        for e in errs[:60]:
            print("  - " + e)
        return 1

    # 書き込み（クイズは組み立ててから。組み立てで落ちたら何も書かない）
    touched = set()
    backups = {}
    quiz_merged = {k: v for k, v in merged.items() if k.startswith(QUIZ_PREFIXES)}
    if quiz_merged:
        qerr = quiz_write(quiz_merged, backups)
        if qerr:
            print(f"✗ クイズの組み立てで不合格（{len(qerr)}件）。何も書いていません。")
            for e in qerr[:60]:
                print("  - " + e)
            return 1
        sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
        import site_lint
        probs = site_lint.quiz_data()
        if probs:
            for path, text in backups.items():
                if text is None:
                    os.remove(path)
                else:
                    with open(path, "w", encoding="utf-8") as f:
                        f.write(text)
            print("✗ クイズの検査（site_lint.py quiz_data）に落ちたので元に戻しました:")
            for e in probs[:40]:
                print("  - " + e)
            return 1
        touched |= {"quiz:" + p for p in backups}
    for k, langs in merged.items():
        if k.startswith(QUIZ_PREFIXES):
            continue
        if k.startswith("upd:"):
            up_map[k].update(langs)
            touched.add("updates")
            continue
        if k.startswith("events:"):
            ev_map[k].update(langs)          # 同じ辞書を指しているので events に反映される
            touched.add("events")
            continue
        for l, v in langs.items():
            dicts[l] = insert_ordered(dicts[l], dicts["ja"], k, v)
            touched.add(l)
    if "updates" in touched:
        updates["updates"] = [upd_order(it) for it in updates["updates"]]
        dump(UPDATES, updates)
    for l in {t for t in touched if t not in ("events", "updates") and not t.startswith("quiz:")}:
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
