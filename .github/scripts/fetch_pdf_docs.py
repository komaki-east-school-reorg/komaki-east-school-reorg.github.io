#!/usr/bin/env python3
"""
市の公表ページに添付された PDF の本文テキストを取り出し、
data/official_pages/<群>/<slug>.txt に保存する。

なぜ必要か:
  fetch_news.py が本文スナップショットを取るのは HTML ページだけで、肝心の中身が
  添付 PDF の中にある資料が多い。たとえば『学校再編だより』の新しい号が出ても、
  パイプラインが受け取るのは見出しの一行だけで、中身は誰も確認できなかった。
  説明会の質疑応答・パブリックコメントの意見と市の考え方・市議会だよりも同じ。
  本スクリプトがその一行を実際の本文に変える。出力先を data/official_pages/ の下に
  してあるのは、auto_gates.py の出典実在チェックがこのディレクトリを見るため
  （記述の根拠として機械で裏取りできる）。

  2026-09-13 に fetch_newsletters.py（だより専用）から一般化した。取り込む資料群は
  SOURCES の表に宣言する。

サイトへの載せ方について（重要）:
  ここに取り出すのは【出典であって原稿ではない】。市の資料の文面をそのまま
  ページに貼ってはいけない（ユーザー指示 2026-09-13）。読んで理解し、当サイトの
  言葉で組み立て直したうえで、出典を文字で示すこと。数値・日付・議決結果のような
  事実そのものは当然そのまま使ってよい。

市サーバへの負荷について:
  ・掲載ページの HTML は fetch_news.py が取得済みのものを再利用する
    （HTML_CACHE_DIR。同じページを2度取りに行かない）。単体実行時のみ自分で取る。
  ・PDF は【まだ取っていないものだけ】ダウンロードする。取得済みのものは
    リンク文字列のファイルサイズ表示（例「(PDFファイル:1005.3KB)」）が
    変わらないかぎり再取得しない。通常の日は1本もダウンロードが発生しない。
  ・ダウンロードするときは fetch_news.py と同じく 3〜5 秒あける。

取り出せる範囲について:
  広報物は図版が多く、地図・表の一部は画像として貼られている。画像の中の文字は
  取り出せない（例: だより vol.6 の対象エリア図）。本文テキストがほとんど取れなかった
  PDF は、その旨を本文欄に明記して保存する。「PDF から取れた文字がすべて」では
  ないことを、読む側が分かるようにするため。

過去の資料は消さない:
  市がページから古いものを下ろしても、それを根拠に書いたサイトの記述は残る。
  出典が消えると検証できなくなるので、一度保存したファイルは削除しない。

Exit codes: 0 = 変化あり, 2 = 変化なし, 1 = 致命的エラー
"""
import json
import os
import re
import subprocess
import sys
import tempfile
import urllib.parse
from html import unescape

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fetch_news  # noqa: E402  （curl/WAF 対応の取得処理をそのまま使う）
import pubcom_result  # noqa: E402

# 取り込む資料群。1件＝1つの「掲載ページ群」で、
#   pages     … 添付 PDF が並んでいる市の掲載ページ（fetch_news.py のキャッシュを使う）
#   title_re  … そのページの中で取り込む添付の見分け方（リンク文字列に一致するもの）
#   out_dir   … data/official_pages/ の下の保存先
#   prefix    … 保存名の接頭辞
# を書く。増やすときは CLAUDE.md と files.txt も一緒に直すこと。
SOURCES = [
    {
        "key": "newsletters",
        # 同じページには各号の外国語版（リンク文字列は「スペイン語」等）と
        # 「意見提出フォームから頂いたご意見」の PDF も並んでいるが、
        # 前者は日本語版と同内容、後者は住民の意見そのものなので取り込まない。
        "pages": ["https://www.city.komaki.aichi.jp/admin/soshiki/kyoiku/"
                  "kyouikusoumu/303/shinooka_gsaihen/49521.html"],
        "title_re": re.compile(r"学校再編だより"),
        "out_dir": "newsletters",
        "prefix": "saihen-dayori-",
    },
    {
        # 保護者等説明会（令和8年6月）の質疑応答と、意見提出シートの質問・意見。
        # よくある質問／賛否の声を、実際に出された問いにもとづいて書くための出典。
        "key": "setsumeikai",
        "pages": ["https://www.city.komaki.aichi.jp/admin/soshiki/kyoiku/"
                  "kyouikusoumu/303/718/51565.html"],
        "title_re": re.compile(r"質疑応答|質問と回答|意見と提案"),
        "out_dir": "setsumeikai",
        "prefix": "setsumeikai-",
    },
    {
        # パブリックコメント（令和7年11〜12月・55件）の意見と市の考え方。
        "key": "pubcom",
        "pages": ["https://www.city.komaki.aichi.jp/admin/soshiki/kyoiku/"
                  "kyouikusoumu/303/shinooka_gsaihen/49700.html"],
        "title_re": re.compile(r"意見及び市の考え方|実施結果概要|計画修正案"),
        "out_dir": "pubcom",
        "prefix": "pubcom-",
    },
    {
        # こまき市議会だより（年度ごとのページ）。定例会の議決結果・委員会審査・
        # 一般質問がまとまっている。council.html の出典。
        "key": "shigikai-dayori",
        "pages": ["https://www.city.komaki.aichi.jp/admin/soshiki/gikai/"
                  "giji/2/2/51603.html"],
        "title_re": re.compile(r"市議会だより"),
        "out_dir": "gikai",
        "prefix": "shigikai-dayori-",
    },
    # --- 北里地区の学校を考える会（2026-11-07 ユーザー指示。about.html#nearby の出典） ---
    # 会議資料のうち、市が示した再編の方向性と今後の取組だけを取り込む。
    {
        "key": "kitazato",
        "pages": ["https://www.city.komaki.aichi.jp/admin/soshiki/kyoiku/kyouikusoumu/303/719/kitazatochiku/51757.html",
                  "https://www.city.komaki.aichi.jp/admin/soshiki/kyoiku/kyouikusoumu/303/719/kitazatochiku/52590.html"],
        "title_re": re.compile(r"方向性|今後の取組"),
        "out_dir": "kitazato",
        "prefix": "kitazato-",
    },
    # --- 東部まちづくり審議会の会議資料（2026-11-15 ユーザー指示。
    #     community.html#tobu-kousou＝東部振興構想の中間見直し（案）と
    #     桃花台地区計画の変更（案）の出典） ---
    # 委員名簿（資料1）は個人名の一覧なので取り込まない。次第も取らない。
    {
        "key": "tobu-shingikai",
        "pages": ["https://www.city.komaki.aichi.jp/admin/shisei/jyohokokai/"
                  "kaigikoukai/4/53024.html"],
        "title_re": re.compile(r"資料[2-9２-９]】|参考資料"),
        "out_dir": "tobu_shingikai",
        "prefix": "shingikai-",
    },
    # --- 春日井市の学校再編（2026-11-07 ユーザー指示。about.html#kasugai の出典） ---
    # 掲載ページの HTML は fetch_kasugai.py が取得済み（同じキャッシュを使う）。
    # 全編がある資料は全編だけを取り、章ごとの分割版は取らない（同じ中身のため）。
    {
        "key": "kasugai-kangaekata",
        "pages": ["https://www.city.kasugai.lg.jp/kosodate/kyouiku/school/1009208/1037178/index.html"],
        "title_re": re.compile(r"^全編"),
        "out_dir": "kasugai/pdf",
        "prefix": "kangaekata-",
    },
    {
        "key": "kasugai-sakashita",
        "pages": ["https://www.city.kasugai.lg.jp/kosodate/kyouiku/school/1009208/1039714.html"],
        "title_re": re.compile(r"^全編"),
        "out_dir": "kasugai/pdf",
        "prefix": "sakashita-hoshin-",
    },
    {
        "key": "kasugai-kozoji",
        "pages": ["https://www.city.kasugai.lg.jp/kosodate/kyouiku/school/1009208/1040361.html"],
        "title_re": re.compile(r"高蔵寺ニュータウン"),
        "out_dir": "kasugai/pdf",
        "prefix": "kozoji-",
    },
    {
        # 決定した基本方針（2026年11月掲載。上の1040361は中間案と市民意見募集）
        "key": "kasugai-kozoji-hoshin",
        "pages": ["https://www.city.kasugai.lg.jp/kosodate/kyouiku/school/1009208/1040675.html"],
        "title_re": re.compile(r"^全編"),
        "out_dir": "kasugai/pdf",
        "prefix": "kozoji-hoshin-",
    },
    {
        # 坂下中学校区の意見交換会の会議録（会議録に発言者の氏名があるものは取り込まない。次第・資料だけ）
        "key": "kasugai-ikenkoukan",
        "pages": ["https://www.city.kasugai.lg.jp/kosodate/kyouiku/school/1009208/1040236/1040285.html"],
        "title_re": re.compile(r"^次第及び資料"),
        "out_dir": "kasugai/pdf",
        "prefix": "sakashita-koukan-",
    },
    {
        # 西尾小学校と神屋小学校の先行統合の意見交換会（2026年12月16日・17日。12月28日掲載）。同じく次第・資料だけ
        "key": "kasugai-nishio-kamiya",
        "pages": ["https://www.city.kasugai.lg.jp/kosodate/kyouiku/school/1009208/1040236/1041507.html"],
        "title_re": re.compile(r"^次第及び資料"),
        "out_dir": "kasugai/pdf",
        "prefix": "nishio-kamiya-",
    },
    {
        "key": "kasugai-tsushin",
        "pages": ["https://www.city.kasugai.lg.jp/kosodate/kyouiku/school/1009208/1040208.html",
                  "https://www.city.kasugai.lg.jp/kosodate/kyouiku/school/1009208/1040209.html"],
        "title_re": re.compile(r"学校のこれから通信"),
        "out_dir": "kasugai/pdf",
        "prefix": "tsushin-",
    },
]

# --- パブリックコメントの案件の資料（2026-12-06 ユーザー指示。pubcom/<ID>.html の要約の出典） ---
# 案件は data/pubcom.json の items（community.html#pubcom の一覧）のうち、募集の終わりが
# SUMMARY_SINCE 以降のもの。案件ごとに1群（key は pubcom_cases-<ID>）を実行時に組み立てる。
# 意見提出用紙・様式は資料ではないので取らない。PDF だけを取り、Word などは取らない。
# この群は pubcom-summary.yml だけが --only=pubcom_cases で回す（fetch-news.yml は --skip する。
# 「公式ページ更新検知」の差分と自動更新ジョブに混ぜないため）。
PUBCOM_JSON = os.path.join("data", "pubcom.json")
SUMMARY_SINCE = "2026-11-27"


PUBCOM_INDEX = os.path.join("data", "pubcom_summary_index.json")
PUBCOM_RESULT = os.path.join("data", "pubcom_result")


def pubcom_case_sources():
    """一覧（items）の案件と、一覧から外れたが要約ページを残している案件（控え。結果の要約がまだのものだけ）。
    環境変数 PUBCOM_EXTRA に案件のページIDを入れると、期間の条件なしでその案件も対象にする
    （公表済みの案件で pubcom-result.yml を試すとき。2026-12-27）。"""
    def load(path):
        try:
            with open(path, encoding="utf-8") as f:
                return json.load(f)
        except (OSError, ValueError):
            return {}
    extra = os.environ.get("PUBCOM_EXTRA", "")
    pc = load(PUBCOM_JSON)      # gen＝パブコメジェネレータで選べる案件（一覧の items に無いものもある。2026-12-27）
    cases = {it.get("id"): it for it in pc.get("gen", []) + pc.get("items", [])
             if (it.get("end") or "") >= SUMMARY_SINCE or it.get("id") == extra}
    for cid, it in load(PUBCOM_INDEX).get("cases", {}).items():
        if cid not in cases and not os.path.exists(os.path.join(PUBCOM_RESULT, cid + ".json")):
            cases[cid] = it
    out = []
    for cid, it in cases.items():
        if not it.get("url") or not cid:
            continue
        out.append({
            "key": "pubcom_cases-" + cid,
            "pages": [it["url"]],
            "title_re": re.compile(r"^(?!.*(?:提出用紙|様式|記入例)).+"),
            "out_dir": "pubcom_cases",
            "prefix": cid + "-",
            "result_prefix": cid + "-result-",
        })
    return out


def pubcom_archive_sources():
    """要約ページを作る前の案件（募集の終わりが SUMMARY_SINCE より前）と、年度ごとの実施状況のページ。
    市のページは年ごとに消えていくので、消える前に資料の本文を手元に残す（2026-12-29 ユーザー指示
    「これまでの意見募集は案件が更新されるごとに内容を更新して保存しておく」）。
    key は pubcom_archive-<ID>。日曜の深い巡回のときだけ --only=pubcom_archive で回す。"""
    def load(path):
        try:
            with open(path, encoding="utf-8") as f:
                return json.load(f)
        except (OSError, ValueError):
            return {}
    pages = {it["id"]: it["url"] for it in load(PUBCOM_JSON).get("gen", [])
             if it.get("url") and (it.get("end") or "") < SUMMARY_SINCE}
    for url in load(os.path.join("data", "pubcom_past.json")).get("year_pages", {}).values():
        pages.setdefault(re.sub(r"\D", "", url.rsplit("/", 1)[-1]), url)
    return [{
        "key": "pubcom_archive-" + cid,
        "pages": [url],
        "title_re": re.compile(r"^(?!.*(?:提出用紙|様式|記入例)).+"),
        "out_dir": "pubcom_archive",
        "prefix": cid + "-",
        "result_prefix": cid + "-result-",
    } for cid, url in pages.items()]


# これ未満の文字数しか取れなかった PDF は「本文が取れなかった」として扱う
MIN_TEXT_CHARS = 40


def fetch_page_html(url):
    """掲載ページの HTML。fetch_news.py が取得済みならそれを使う。"""
    cached = os.path.join(fetch_news.HTML_CACHE_DIR,
                          fetch_news.url_to_slug(url) + ".html")
    if os.path.exists(cached):
        print(f"  cache: {os.path.basename(cached)}")
        with open(cached, encoding="utf-8") as f:
            return f.read()
    print(f"  fetch: {url}")
    html = fetch_news.fetch_html(url)
    fetch_news.polite_wait()
    return html


def iter_pdf_links(html, page_url):
    """掲載ページから (PDF の URL, リンク文字列) を順に返す。"""
    # 小牧市は id="contents"、春日井市は id="content"
    m = re.search(r'<article id="contents?"[^>]*>(.*?)</article>', html, re.DOTALL)
    body = m.group(1) if m else html
    seen = set()
    for a in re.finditer(r'<a\s[^>]*href="([^"]+\.pdf)"[^>]*>(.*?)</a>',
                         body, re.DOTALL | re.IGNORECASE):
        # 相対パスは掲載ページを基準に解く（春日井市は "../../_res/..." の形。
        # fetch_news.normalize_url は "/..." を小牧市のドメインとして扱うので使わない）
        url = urllib.parse.urljoin(page_url, unescape(a.group(1).strip()))
        if url.startswith("http://"):
            url = "https://" + url[7:]
        label = " ".join(unescape(re.sub(r"<[^>]+>", "", a.group(2))).split())
        if url in seen:
            continue
        seen.add(url)
        yield url, label


def split_label(label):
    """リンク文字列を（表題, ファイルサイズ表示）に分ける。"""
    # 小牧市「(PDFファイル:1005.3KB)」、春日井市「（PDF 525.3KB）」
    # （「(PDF:122KB)」の形は以前から表題の一部として扱っているので、ここでは拾わない）
    m = re.search(r"[(（]PDF(?:\s*ファイル\s*[:：]|\s+)\s*([^)）]+)[)）]", label)
    size = m.group(1).strip() if m else ""
    title = label[:m.start()].strip() if m else label
    return title, size


def slug_for(source, title, url):
    """
    保存名。号数で並び、PDF のファイル名まで含めて一意にする。
    市が付ける PDF のファイル名は saihendayori01 / kawaraban2 / dayori3_nishi の
    ように揺れていて号数を読み取れないので、表題側から号数を取る。
    第3号のように同じ号が複数（西向け・東向け）あっても衝突しない。
    号数の書かれていない資料（質疑応答・パブコメ・市議会だより）は、
    PDF のファイル名だけで一意になるので番号の欄は付けない。
    """
    base = os.path.splitext(os.path.basename(urllib.parse.urlparse(url).path))[0]
    base = re.sub(r"[^A-Za-z0-9_-]", "_", base)
    # 春日井市『学校のこれから通信』は「(坂下中学校区)ナンバー3」の形。中学校区ごとに号がある
    t = re.search(r"\((\S+?)中学校区\)\s*ナンバー\s*(\d+)", title)
    if t:
        area = {"坂下": "sakashita", "藤山台": "fujiyamadai", "高森台": "takamoridai",
                "石尾台": "ishiodai", "岩成台": "iwanaridai"}.get(t.group(1), "x")
        return f"{source['prefix']}{area}-{int(t.group(2)):02d}-{base}"
    m = re.search(r"第\s*(\d+)\s*号", title) or re.search(r"vol\.?\s*(\d+)", title, re.I)
    if m:
        return f"{source['prefix']}{int(m.group(1)):02d}-{base}"
    if source["key"] == "newsletters":
        return f"{source['prefix']}xx-{base}"
    return f"{source['prefix']}{base}"


def read_size_label(path):
    """保存済みスナップショットのヘッダからファイルサイズ表示を読む。"""
    if not os.path.exists(path):
        return None
    with open(path, encoding="utf-8") as f:
        for line in f:
            if line.startswith("---"):
                break
            if line.startswith("ファイルサイズ表示:"):
                return line.split(":", 1)[1].strip()
    return ""


def download_pdf(url):
    """PDF を一時ファイルに落として、そのパスを返す。"""
    fd, path = tempfile.mkstemp(prefix="komaki_pdf_", suffix=".pdf")
    os.close(fd)
    cmd = ["curl", "-sS", "-L", "--compressed", "--max-time", "120",
           "-c", fetch_news.COOKIE_FILE, "-b", fetch_news.COOKIE_FILE,
           "-o", path, "-w", "%{http_code}"]
    for name, value in fetch_news.BROWSER_HEADERS.items():
        cmd += ["-H", f"{name}: {value}"]
    cmd.append(url)
    proc = subprocess.run(cmd, capture_output=True, text=True, timeout=180)
    if proc.returncode != 0:
        os.remove(path)
        raise RuntimeError(f"curl exited {proc.returncode}: {proc.stderr.strip()}")
    if proc.stdout.strip() != "200":
        os.remove(path)
        raise RuntimeError(f"HTTP {proc.stdout.strip()}")
    return path


def extract_pdf_text(path):
    """PDF の本文テキスト。行頭行末を落とし、空行を詰める（他のスナップショットと同じ形）。"""
    from pdfminer.high_level import extract_text
    raw = extract_text(path)
    lines = [line.strip() for line in raw.replace("\x0c", "\n").split("\n")]
    return "\n".join(line for line in lines if line)


def save_result_table(pdf_path, path, url, title):
    """「提出された意見と市の考え方」の表を {rows:[{no, op, ans}]} で残す。表が読めない資料なら作らない。"""
    if not pubcom_result.RESULT_TITLE.search(title):
        return
    try:
        rows = pubcom_result.table(pdf_path)
    except Exception as e:
        print(f"  WARN: 表を読めない {url}: {e}", file=sys.stderr)
        rows = []
    if not rows:
        print("  WARN: 意見と回答の表が見つからない（本文だけを残す）", file=sys.stderr)
        if os.path.exists(path):
            os.remove(path)
        return
    with open(path, "w", encoding="utf-8") as f:
        json.dump({"url": url, "title": title, "rows": rows}, f, ensure_ascii=False, indent=1)
        f.write("\n")
    print(f"  saved {path}（{len(rows)}件）")


def main():
    changed = False
    failures = 0
    found = 0

    # --only=kasugai / --skip=kasugai：key がその接頭辞で始まる群だけ／以外を処理する。
    # 春日井市の群は fetch-news.yml の別のステップ（fetch_kasugai.py のあと）で回し、
    # 小牧市の「公式ページ更新検知」の差分と自動更新ジョブに混ぜないため（2026-11-07）。
    only = [a.split("=", 1)[1] for a in sys.argv[1:] if a.startswith("--only=")]
    skip = [a.split("=", 1)[1] for a in sys.argv[1:] if a.startswith("--skip=")]
    archive = pubcom_archive_sources() if any(o.startswith("pubcom_archive") for o in only) else []
    sources = [s for s in SOURCES + pubcom_case_sources() + archive
               if (not only or s["key"].startswith(tuple(only)))
               and not (skip and s["key"].startswith(tuple(skip)))]

    for source in sources:
        out_dir = os.path.join("data", "official_pages", source["out_dir"])
        os.makedirs(out_dir, exist_ok=True)
        print(f"■ {source['key']}")
        for page_url in source["pages"]:
            try:
                html = fetch_page_html(page_url)
            except Exception as e:
                print(f"ERROR: 掲載ページを取得できない {page_url}: {e}", file=sys.stderr)
                failures += 1
                continue

            for pdf_url, label in iter_pdf_links(html, page_url):
                title, size = split_label(label)
                if not source["title_re"].search(title):
                    continue
                found += 1
                # 意見募集の結果の資料は別の名前で残す（計画案の要約の出典に混ぜない。2026-12-27）
                result = bool(source.get("result_prefix")) and "結果公示" in html and pubcom_result.is_result_title(title)
                slug = slug_for(dict(source, prefix=source["result_prefix"]) if result else source, title, pdf_url)
                path = os.path.join(out_dir, slug + ".txt")
                previous = read_size_label(path)
                if previous is not None and previous == size:
                    print(f"  skip  {slug}（取得済み・サイズ表示が同じ）")
                    continue

                print(f"  get   {slug}  {title}")
                fetch_news.polite_wait()
                try:
                    pdf_path = download_pdf(pdf_url)
                except Exception as e:
                    print(f"  ERROR: PDF を取得できない {pdf_url}: {e}", file=sys.stderr)
                    failures += 1
                    continue
                try:
                    text = extract_pdf_text(pdf_path)
                    if result:
                        save_result_table(pdf_path, os.path.join(out_dir, slug + ".table.json"), pdf_url, title)
                except Exception as e:
                    print(f"  ERROR: PDF を読めない {pdf_url}: {e}", file=sys.stderr)
                    failures += 1
                    continue
                finally:
                    os.remove(pdf_path)

                if len(text) < MIN_TEXT_CHARS:
                    text = ("（この PDF からは本文テキストを取り出せませんでした。"
                            "紙面が画像として貼られている可能性があります。"
                            "内容は元の PDF で確認してください。）")
                    print(f"  WARN: 本文テキストがほとんど取れない: {pdf_url}",
                          file=sys.stderr)

                content = (
                    f"{pdf_url}\n"
                    f"表題: {title}\n"
                    f"掲載ページ: {page_url}\n"
                    f"ファイルサイズ表示: {size}\n"
                    "※ 図版・地図の中の文字は取り出せていない。原文は上の PDF を参照。\n"
                    "---\n"
                    f"{text}\n"
                )
                with open(path, "w", encoding="utf-8") as f:
                    f.write(content)
                changed = True
                print(f"  saved {path}（{len(text)}文字）")

    if found == 0 and failures:
        print("ERROR: 資料を1件も確認できなかった", file=sys.stderr)
        sys.exit(1)
    if failures:
        print(f"WARN: {failures}件の取得に失敗（取得できた分だけ保存した）", file=sys.stderr)

    print("資料の本文に変化あり" if changed else "資料の本文に変化なし")
    sys.exit(0 if changed else 2)


if __name__ == "__main__":
    main()
