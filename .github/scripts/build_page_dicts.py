#!/usr/bin/env python3
"""
ページ別の翻訳辞書を生成する。

なぜ必要か：
  各ページが使う i18n キーは全体の 9〜20% しかないのに、これまでは全ページで
  661キーの辞書を丸ごと配っていた。しかも body は .i18n-ready が付くまで
  非表示なので、この転送は描画の律速そのものだった。ページごとに必要な
  キーだけを切り出すと、1ページ表示あたり gzip 44KB → 2〜5KB になる。

出力：
  data/i18n/pages/<ページID>.<言語>.json   （生成物。手で編集しないこと）

含めるキー：
  - そのページの HTML に data-i18n / -html / -aria / -alt で書かれているキー
  - meta_title_<ページID> / meta_desc_<ページID>（i18n.js が動的に組み立てる）
  - RUNTIME_KEYS（main.js が実行時に data-i18n を付けるので HTML には現れない）
  - 上記すべての「<キー>__after」（第1期再編後への文面切替。applyTemporal 用）

ビルドステップは増やさない：生成物をコミットし、閲覧者は静的ファイルを読むだけ。
data/school_news.json などと同じ方式。

使い方:
  python3 .github/scripts/build_page_dicts.py          # 生成
  python3 .github/scripts/build_page_dicts.py --check  # 差分があれば exit 1

終了コード: 0 = 成功（--check では最新）, 1 = --check で古い
"""
import glob
import json
import os
import re
import sys

I18N_DIR = "data/i18n"
OUT_DIR = os.path.join(I18N_DIR, "pages")
AFTER_SUFFIX = "__after"

# main.js が実行時に data-i18n を付けるキー。HTML を静的に読んでも出てこないので、
# ここに列挙して全ページの辞書に必ず入れる（いずれも数文字で、コストは無視できる）。
#   status_done        … index.html の「現在の状況」完了ラベル
#   event_status_*     … schedule.html の 完了/進行中/予定 バッジ
#   share_*            … 全ページ共通の共有ボタン（main.js が組み立てる）
RUNTIME_KEYS = [
    "og_image_alt",       # 共有カードの画像の代替テキスト（i18n.js の applyPageMeta、2026-11-11）
    "og_image_alt_pubcom", "og_image_alt_quiz", "og_image_alt_map", "og_image_alt_schedule",
    "og_image_alt_bus", "og_image_alt_faq", "og_image_alt_community", "og_image_alt_history",   # 専用のカード画像の代替テキスト（2026-12-15）
    "tr_footer",          # TRANSLATION HELP（外国語表示のフッタの一行、main.js。2026-11-08）
    "table_scroll_hint",  # TABLE SCROLL HINT（横長の表の合図、main.js。2026-11-07）
    "search_h",           # SITE SEARCH（全ページ、main.js。2026-11-05）
    "page_recent_h", "search_ph", "search_hints", "search_sug_pop", "search_sug_guess", "search_link_copy", "search_link_copied",
    "search_hint",
    "search_count",
    "search_more",
    "search_none",
    "search_contact",
    "search_loading",
    "search_fail",
    "search_menu",
    "search_btn",
    "skip_to_main",       # SKIP LINK / TO TOP（全ページ、main.js。2026-11-05）
    "to_top",
    "share_tags_lead",    # HASHTAGS（共有欄のハッシュタグ、main.js。2026-10-24）
    "share_tags_copy",
    "share_tags_copied",
    "privacy_btn_stop",   # site.html#privacy の「この端末では数えない」（HASHTAGS / PRIVACY TOGGLE、main.js）
    "privacy_btn_resume",
    "privacy_state_on",
    "privacy_state_off",
    "privacy_state_dnt",
    "share_preview_note", # SHARE BUTTONS の「共有するとこう見える」カード（main.js）
    "fs_label",           # FONT SIZE（PAGE TOC の横、main.js）
    "aria_fs_s",
    "aria_fs_m",
    "aria_fs_l",
    "share_qr",           # SHARE BUTTONS の QR（main.js）
    "share_qr_note",
    "share_qr_save",
    "share_qr_close",
    "sec_link_copy",      # SECTION LINKS（main.js）
    "faq_link_copy",
    "xlinks_label", "sec_link_copied",
    "status_done",
    "event_status_done",
    "event_status_current",
    "event_status_upcoming",
    "share_line",
    "share_x",
    "share_facebook",
    "share_hatena",
    "share_threads",
    "share_bluesky",
    "share_reddit",
    "share_notecom",
    "share_mastodon",
    "share_mastodon_prompt",
    "share_mastodon_invalid",
    "share_instagram",
    "share_tiktok",
    "share_copied_paste",
    "share_copy",
    "share_copied",
    "share_copy_failed",
    "share_native",
    # 「📅 カレンダーに追加」（KomakiIcs in js/main.js）。予定が出るどのページでも使うので、
    # .ics の名前・説明・失敗の文言（もとは schedule.html の学年ビュー用）も全ページに入れる。
    "ics_add", "ics_tbd", "ics_tbd_desc",
    "grade_ics_calname", "grade_ics_desc", "grade_ics_fail",
    "share_app",          # INSTALL APP（ウェブアプリ化。main.js）
    "app_install_h",
    "app_ios_steps",
    "app_other_steps",
    "app_note",
    "app_offline",
    "app_cta",            # フッタ・ハンバーガーメニューの「📲 アプリにする」（main.js）
    "tts_play",
    "tts_stop",
    "tts_all",            # READ ALOUD：目次の横の「通して読む」と速さ（2026-11-11）
    "tts_rate_label", "tts_rate_slow", "tts_rate_normal", "tts_rate_fast",
    "share_star_label",
    "share_star_note",
    "share_sticky_label",
    # 長いページの目次の見出し。main.js の PAGE TOC が実行時に作る。
    "page_toc_h",
]

KEY_RE = re.compile(r'data-i18n(?:-html|-aria|-alt)?="([^"]+)"')


def page_id(path):
    return os.path.basename(path)[:-len(".html")]


def keys_for_page(path, all_keys):
    pid = page_id(path)
    with open(path, encoding="utf-8") as f:
        used = set(KEY_RE.findall(f.read()))
    used |= {f"meta_title_{pid}", f"meta_desc_{pid}"}
    used |= set(RUNTIME_KEYS)
    used |= {k + AFTER_SUFFIX for k in list(used)}
    return {k for k in used if k in all_keys}


def build():
    dicts = {}
    for path in sorted(glob.glob(os.path.join(I18N_DIR, "*.json"))):
        dicts[os.path.basename(path)[:-len(".json")]] = json.load(open(path, encoding="utf-8"))
    if "ja" not in dicts:
        print("NG: data/i18n/ja.json がない", file=sys.stderr)
        sys.exit(1)
    all_keys = set(dicts["ja"]) | set(dicts.get("en", {}))

    out = {}
    for path in sorted(glob.glob("*.html")):
        pid = page_id(path)
        keys = keys_for_page(path, all_keys)
        for lang, d in dicts.items():
            sub = {k: d[k] for k in sorted(keys) if k in d}
            out[f"{pid}.{lang}.json"] = sub
    # 予定ごとの固有ページ（events/*.html、build_event_pages.py が生成）は <html data-page="event">
    # で、45枚が1つの辞書 event.<lang>.json を共有する（2026-10-11）。
    ev_pages = sorted(glob.glob("events/*.html"))
    if ev_pages:
        keys = set()
        for path in ev_pages:
            keys |= keys_for_page(path, all_keys)
        keys |= {k for k in ("meta_title_event", "meta_desc_event") if k in all_keys}
        for lang, d in dicts.items():
            out[f"event.{lang}.json"] = {k: d[k] for k in sorted(keys) if k in d}
    # Q&A の1問ずつのページ（qa/*.html、build_qa_pages.py が生成）も <html data-page="qa"> で、
    # 1つの辞書 qa.<lang>.json を共有する（2026-11-14）。
    qa_pages = sorted(glob.glob("qa/*.html"))
    if qa_pages:
        keys = set()
        for path in qa_pages:
            keys |= keys_for_page(path, all_keys)
        for lang, d in dicts.items():
            out[f"qa.{lang}.json"] = {k: d[k] for k in sorted(keys) if k in d}
    # パブリックコメント案件の要約ページ（pubcom/*.html、build_pubcom_pages.py が生成）も
    # <html data-page="pcs"> で、1つの辞書 pcs.<lang>.json を共有する（2026-12-06）。
    pcs_pages = sorted(glob.glob("pubcom/*.html"))
    if pcs_pages:
        keys = set()
        for path in pcs_pages:
            keys |= keys_for_page(path, all_keys)
        for lang, d in dicts.items():
            out[f"pcs.{lang}.json"] = {k: d[k] for k in sorted(keys) if k in d}
    return out


def main():
    check = "--check" in sys.argv
    out = build()
    os.makedirs(OUT_DIR, exist_ok=True)

    existing = {os.path.basename(p) for p in glob.glob(os.path.join(OUT_DIR, "*.json"))}
    stale = existing - set(out)
    changed = []

    for name, data in sorted(out.items()):
        path = os.path.join(OUT_DIR, name)
        text = json.dumps(data, ensure_ascii=False, indent=2) + "\n"
        old = open(path, encoding="utf-8").read() if os.path.exists(path) else None
        if old != text:
            changed.append(name)
            if not check:
                with open(path, "w", encoding="utf-8") as f:
                    f.write(text)

    if check:
        if changed or stale:
            for n in changed[:10]:
                print(f"NG: 古い/未生成: {n}")
            for n in sorted(stale)[:10]:
                print(f"NG: 不要なファイルが残っている: {n}")
            print("`python3 .github/scripts/build_page_dicts.py` を実行してコミットしてください")
            return 1
        print(f"OK: ページ別辞書は最新（{len(out)}ファイル）")
        return 0

    for n in sorted(stale):
        os.remove(os.path.join(OUT_DIR, n))
        print(f"削除: {n}")

    total = sum(len(json.dumps(d, ensure_ascii=False).encode()) for d in out.values())
    print(f"生成: {len(out)}ファイル / 合計 {total/1024:.1f}KB（非圧縮）")
    print(f"更新のあったファイル: {len(changed)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
