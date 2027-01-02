#!/usr/bin/env python3
"""
自動更新（Phase 3）のガードレール検証。

起案AIが作業ツリーに加えた変更を機械的に検査する：
  1. 編集範囲チェック  — 許可ファイル以外の変更・新規ファイル作成を拒否
  2. スキーマチェック  — events.json の日付キー・12言語ラベル、i18n の JSON 構文
  3. ja/en キー一致    — i18n.js が非日本語表示で ja.json を取らない前提を守る
  4. こどもモード      — ja-kids.json の1行がモーラ換算で長すぎないか
  5. ページ別辞書      — data/i18n/pages/ が data/i18n/ と HTML に対して最新か
  23. 検索の索引       — data/search/ が data/i18n/ と HTML に対して最新か（2026-11-05）
  8. 年表の並び        — 現在の状況・主要イベント一覧が data-start の昇順か
  6. 外部リンク規則    — 市サイトへのリンクは許可URL（303/index.html）のみ、
                       Instagram は許可アカウントかつ index.html のみ、
                          文科省へのリンクは nationwide.html の許可URLのみ
  7. 出典実在チェック  — evidence.json の各引用が data/official_pages/ の
                          スナップショットに実在する文字列か照合（創作の検出）

終了コード: 0 = 合格, 1 = 不合格, 3 = 変更なし（更新不要と判断）
"""
import glob
import datetime
import json
import os
import re
import subprocess
import sys

# events.json のイベントラベルに必須の言語（この14言語が揃っていないと不合格）。
# tr / my は 2026-08-13 に全キー翻訳が揃ったので必須に含めた。ur / th（2026-12-04 追加）は
# 辞書が部分翻訳でも、予定のラベルは最初から全件訳してあるので必須に含める（ko / ne のときと同じ）。
LANGS = ["ja", "en", "pt", "vi", "tl", "es", "zh", "id", "ko", "ne", "tr", "my", "ur", "th"]
# 翻訳が部分的な言語（2026-12-04 に ur / th を追加し、2026-12-10 に全キー揃った。2026-09-18 に ko / ne の全キー翻訳が揃った）。
# 新たに部分翻訳の言語を足すときは、i18n.js の PARTIAL と揃えてここに入れる。全キー揃ったら外す。
PARTIAL_LANGS = []  # 2026-12-10 に ur / th の全キー翻訳が揃った

# events.json の各予定に、言語ラベル以外に書いてよいキー（check 2）。
# "pubcom" はパブリックコメントの案件のページID（2026-12-02）。同じ案件を build_pubcom.py が自動で足すのを止める印
# "reorg" は学校再編・閉校・新しい学校区に直接かかわる予定の印（2026-12-03）。トップ「いまの状況」の自動の文（NOW AUTO）はこの印の予定だけを使う
EVENT_META = ("day", "start", "until", "pubcom", "reorg")
ALLOWED = {"data/events.json", "data/site-updates.json", "index.html", "schedule.html", "community.html"} | {
    f"data/i18n/{l}.json" for l in LANGS + PARTIAL_LANGS + ["ja-kids"]
}
# ページ別辞書は build_page_dicts.py が決定的に生成する。起案AIは触らないが、
# ワークフローが辞書編集のあとに再生成するので、変更ファイルとして現れる。
ALLOWED_PREFIXES = ("data/i18n/pages/",
                    # 予定ごとの固有ページと sitemap の EVENTS ブロックは build_event_pages.py が
                    # schedule.html から決定的に生成する（2026-10-11）。ワークフローが作り直す。
                    "events/", "sitemap.xml", "sitemap.txt",
                    # これまでの地域の催しの記録は build_community_history.py の生成物（2026-12-14）
                    "data/community_history.json",
                    # Q&A の1問ずつのページは build_qa_pages.py が辞書から決定的に生成する（2026-11-14）
                    "qa/",
                    # feed.xml は build_feed.py の生成物（毎日のワークフローが作り直す）
                    "feed.xml",
                    # サイト内検索の索引は build_search_index.py の生成物（2026-11-05）
                    "data/search/",
                    # 関連リンク（あわせて読みたい）は build_crosslinks.py の生成物（2026-11-10）
                    "data/crosslinks/",
                    # 購読カレンダーは build_calendar.py の生成物（2026-11-07）
                    "calendar.")
# 上の接頭辞の下で許すファイルの形（2026-10-26）。接頭辞だけだと events/x/phish.html や
# data/i18n/pages/a.html、sitemap.xml.bak まで通っていた。
ALLOWED_GENERATED = re.compile(r"^(data/i18n/pages/[A-Za-z0-9-]+\.[A-Za-z-]+\.json"
                               r"|events/\d{4}-\d{2}-\d{2}-\d+\.html|qa/[a-z]+(?:-[a-z]+)*\d+\.html|sitemap\.(?:xml|txt)|feed\.xml"
                               r"|data/search/[A-Za-z-]+\.json|data/crosslinks/[a-z0-9-]+\.json|calendar\.[a-z]{2}\.ics"
                               r"|data/community_history\.json"
                               # 生成AI向けの案内と全文は build_llms.py の生成物（2026-11-24）
                               r"|llms\.txt|llms-full\.txt)$")


# パブリックコメント案件の要約ページの作成（pubcom-summary.yml が --pubcom-summary で呼ぶ。2026-12-06）。
# この走行で変わってよいのは、要約の JSON・取り込んだ資料の本文・その生成物と更新履歴だけ。
# 辞書・ほかのページ・スクリプトには触れない。出典の確認は evidence.json ではなく
# check_pubcom_summary.py（【事実】の引用が資料の本文に実在するか）で行う。
PUBCOM_MODE = "--pubcom-summary" in sys.argv
# パブコメジェネレータの箇所の中身の作成（同じワークフローの gen_case が --pubcom-gen で呼ぶ。2026-12-27）。
# 変わってよいのは、案件のファイルと取り込んだ資料の本文だけ。中身と出典は check 33 が確かめる。
PUBCOM_GEN_MODE = "--pubcom-gen" in sys.argv
PUBCOM_GEN_ALLOWED = re.compile(r"^(data/pubcom_gen/cases/\d+\.json|data/official_pages/pubcom_cases/\d+-[A-Za-z0-9_-]+\.txt)$")
PUBCOM_ALLOWED = re.compile(r"^(pubcom/\d+\.html|data/pubcom_summary/\d+\.json|data/pubcom_summary_index\.json"
                            r"|data/pubcom_(?:result|match)/\d+\.json|data/official_pages/pubcom_cases/\d+-[A-Za-z0-9_-]+\.(?:txt|table\.json)|data/site-updates\.json"
                            r"|data/i18n/pages/[A-Za-z0-9-]+\.[A-Za-z-]+\.json|sitemap\.(?:xml|txt)|feed\.xml"
                            r"|data/search/[A-Za-z-]+\.json|data/crosslinks/[a-z0-9-]+\.json|llms\.txt|llms-full\.txt)$")


# 「その後」の台帳の更新（followup-update.yml が --followup で呼ぶ。2026-12-29）。変わってよいのは台帳と辞書、
# build_live.py が書く4ページ、その生成物だけ。出典は build_live.py --check（根拠の一節・数字が資料に実在するか）で確かめる。
FOLLOWUP_MODE = "--followup" in sys.argv
FOLLOWUP_ALLOWED = re.compile(r"^(data/followups\.json|data/live/_followup_seen\.json|data/i18n/[A-Za-z-]+\.json|data/i18n_pending\.json"
                              r"|council\.html|faq\.html|review\.html|nationwide\.html|data/site-updates\.json|qa/[a-z]+(?:-[a-z]+)*\d+\.html"
                              r"|data/i18n/pages/[A-Za-z0-9-]+\.[A-Za-z-]+\.json|sitemap\.(?:xml|txt)|feed\.xml"
                              r"|data/search/[A-Za-z-]+\.json|data/crosslinks/[a-z0-9-]+\.json|llms\.txt|llms-full\.txt)$")

# 「最近の動き」「言葉のメモ」の追加（trend-update.yml が --trend で呼ぶ。2026-12-30 ユーザー指示）。変わってよいのは台帳・記録・辞書と、
# build_trends.py が書くページの印の間、その生成物だけ。出典との照合は trend_job.py take が原典を取り直して済ませている。
TREND_MODE = "--trend" in sys.argv
TREND_PAGES = ("about", "analysis", "bus", "clubs", "community", "council", "faq", "history", "map", "nationwide", "naze",
               "pubcom", "pubcom-trends", "quiz", "review", "schedule", "shinooka", "shops", "site")
TREND_ALLOWED = re.compile(r"^(data/trends\.json|data/trends_archive\.json|data/i18n/[A-Za-z-]+\.json|data/i18n_pending\.json"
                           r"|(?:" + "|".join(TREND_PAGES) + r")\.html"
                           r"|data/i18n/pages/[A-Za-z0-9-]+\.[A-Za-z-]+\.json|sitemap\.(?:xml|txt)"
                           r"|data/search/[A-Za-z-]+\.json|data/crosslinks/[a-z0-9-]+\.json|llms\.txt|llms-full\.txt)$")

# お店の一覧の毎日の自動点検（shops-update.yml が --shops で呼ぶ。2027-01-02）。変わってよいのは店の表・覚え書き・外した店の記録と、
# build_shops.py が書く所、更新履歴の1行、その生成物だけ。出典との照合は shop_job.py take が原典を取り直して済ませている。
SHOPS_MODE = "--shops" in sys.argv
SHOPS_LIMIT = {"足した店": 3, "消した店": 3, "直した店": 15}          # 直す：AI は5件まで。残りは公式の一覧の番号と商品券の印（機械だけ）
SHOPS_ALLOWED = re.compile(r"^(data/shops(?:_watch|_closed|_map)?\.json|shops\.html|data/site-updates\.json|feed\.xml|sitemap\.(?:xml|txt)"
                           r"|data/search/[A-Za-z-]+\.json|data/crosslinks/[a-z0-9-]+\.json|llms\.txt|llms-full\.txt)$")


def is_allowed_path(p):
    if SHOPS_MODE:
        return bool(SHOPS_ALLOWED.match(p))
    if TREND_MODE:
        return bool(TREND_ALLOWED.match(p))
    if FOLLOWUP_MODE:
        return bool(FOLLOWUP_ALLOWED.match(p))
    if PUBCOM_GEN_MODE:
        return bool(PUBCOM_GEN_ALLOWED.match(p))
    if PUBCOM_MODE:
        return bool(PUBCOM_ALLOWED.match(p))
    return p in ALLOWED or bool(ALLOWED_GENERATED.match(p))
# 自動化の作業ファイル置き場（検査対象外）
IGNORE_PREFIXES = ("auto_update/", "report/", "auto_pubcom/", "auto_followup/", "auto_review/", "auto_trend/", "auto_shops/")
EVIDENCE = "auto_update/evidence.json"
# 市サイトへのリンクを張ってよいページ（下の7つのみ。PDF直リンク・
# 個別記事ページは不可）。1つ目＝学校再編（教育総務課）、2つ目＝地域協議会（支え合い
# 協働推進課、community.html 用に 2026-08-12 追加）、3つ目＝東部まちづくり（東部まちづくり
# 推進室、「地域の取組」欄の出典として 2026-09-13 にユーザーが許可）。
# 3つ目は末尾まで含めて照合するので、配下の個別ページ（.../tobumachidukurisingikai/34277.html や
# .../toubumatidukurinyu-su/index.html）は今までどおり不可のまま。
# 4つ目＝東部まちづくりプラットフォームの説明ページ（2026-09-27 ユーザー指示）。索引ではなく
# 個別記事だが、ユーザーが明示して許可した。community.html の #platform でだけ張ってよい
# （CITY_PAGE_ONLY で機械的に縛る）。
# 5つ目＝都市計画課の索引（2026-10-17 ユーザー指示）。analysis.html（2026-10-31 に review.html から
# 移した）の「都市計画の動き（東部地域）」の出典行だけに使う。URL は js/main.js の TOSHIKEIKAKU EAST
# ブロックにあり、描画されるのは analysis.html だけ。末尾まで含めて照合するので、配下の個別ページや
# 下位の索引（.../toshikeikaku/1/2_1/index.html など）は不可のまま。
PERMITTED_LINKS = ("303/index.html", "sasaeai/3/3_2/index.html",
                   "tobumachidukurisingikai/index.html",
                   "purattofo-mu/38222.html",
                   "toshikeikaku/1/index.html",
                   # パブリックコメントの索引（2026-12-02 ユーザー指示）。community.html#pubcom の出典行だけ
                   # （URL は js/main.js の PUBCOM）。配下の年度の索引・案件のページへは自動の一覧の直リンクだけ（official_links.py）
                   "shisei/shisei/2/index.html",
                   "jp/shigikai/index.html",
                   "jp/shigikai/houkoku/43556.html",
                   # 市議会の議決結果・通告・会議録速報版・傍聴・請願と、教育委員会の点検・評価（2026-12-29 ユーザー承認の計画）。council.html だけ
                   "gikai/giji/2/3/53112.html",
                   "gikai/giji/2/9/1/30463.html",
                   "1/4/1_1/17640.html",
                   "jp/shigikai/kaigiroku/11619.html",
                   "jp/shigikai/bouchou/index.html",
                   "gikai/giji/2/6/4530.html",
                   # 練習・活動の場所と知らせ方の手引き（2026-12-29 ユーザー承認の計画）。clubs.html だけ
                   "soshiki/kenkouikigai/bunkasports/sisetuunnei/39306.html",
                   "soshiki/kenkouikigai/bunkasports/sisetuunnei/41792.html",
                   "soshiki/tobu/kouminnkan/2/1/9575.html",
                   "soshiki/kenkouikigai/bunkasports/sisetuunnei/2_1/3/19963.html",
                   "soshiki/toshiseisakubu/kouen/1/8/1/32711.html",
                   "soshiki/kenkouikigai/bunkasports/sisetuunnei/2_1/3/3495.html",
                   "soshiki/toshiseisakubu/kouen/1/8/1/34249.html",
                   "soshiki/toshiseisakubu/kouen/1/2/1/8699.html",
                   "soshiki/fumei/2/4901.html",
                   "soshiki/kenkouikigai/sasaeai/3/3/2/9201.html",
                   "soshiki/tobu/kouminnkan/2/1/10295.html",
                   "soshiki/kenkouikigai/sasaeai/3/3/terrace/29297.html",
                   # しのおかてらす・パートナーシップ制度（2026-12-29 ユーザー指示）。community.html だけ
                   "soshiki/toshiseisakubu/toubumachidukuri/tobumachidukurisingikai/toubumatidukurinyu-su/51854.html",
                   "soshiki/toshiseisakubu/toubumachidukuri/tobumachidukurisingikai/toubutiikimatidukuripa-tona-shippuseido/45556.html",
                   "soshiki/kenkouikigai/sasaeai/3/3/1/52805.html", "soshiki/shicokoshitsu/kouhou/2/kouchou/31673.html",   # 質問・賛否の声（faq.html だけ、2026-12-29）
                   "kyoiku/bunkazai/52305.html",
                   "kaigikoukai/4/53024.html",
                   # 10〜14本目＝地域のレガシーのカードの出典（2026-11-22 ユーザー指示。history.html だけ — 2026-12-29 に community.html から節ごと移した）
                   "shiteibunkazai/1/9109.html",
                   "shiteibunkazai/4/9128.html", "sisetuunnei/2_1/3492.html",
                   "dragons/51869.html",
                   "shiteibunkazai/1/9103.html",
                   # 地域のレガシーの各カードの出典（2026-11-22 ユーザー指示。history.html だけ — 2026-12-29 に community.html から節ごと移した）
                   "event_1/midokoro/shiminshikinomori/16376.html",
                   "event_1/midokoro/shiminshikinomori/16809.html",
                   "soshiki/kyoiku/bunkazai/1_1/2/bunkazai/shiteibunkazai/2/9116.html",
                   "soshiki/kyoiku/bunkazai/1_1/2/bunkazai/shiteibunkazai/3/9118.html",
                   "soshiki/kyoiku/bunkazai/1_1/2/bunkazai/shiteibunkazai/4/9137.html",
                   "soshiki/kyoiku/bunkazai/1_1/2/bunkazai/shiteibunkazai/4/9146.html",
                   "soshiki/kyoiku/kyouikusoumu/303/52402.html",
                   # 「篠岡地区学校再編計画【こども版】」のページ（2026-12-27 ユーザーの許可）。about.html#kids-plan だけ
                   "soshiki/kyoiku/kyouikusoumu/303/shinooka_gsaihen/51199.html",
                   "soshiki/toshiseisakubu/kouen/1/8/1/35746.html",
                   "soshiki/toshiseisakubu/kouen/1/8/1/tikukouen/22276.html",
                   "soshiki/toshiseisakubu/toshikeikaku/1/1_1/toshikeikan/5901.html",
                   "soshiki/toshiseisakubu/toubumachidukuri/tobumachidukurisingikai/46417.html",
                   "soshiki/toshiseisakubu/toubumachidukuri/tobumachidukurisingikai/toubumatidukurinyu-su/35668.html",
                   "soshiki/toshiseisakubu/toubumachidukuri/tobumachidukurisingikai/toubumatidukurinyu-su/45200.html",
                   "soshiki/toshiseisakubu/toubumachidukuri/tobumachidukurisingikai/toubumatidukurinyu-su/51859.html",
                   "soshiki/toshiseisakubu/toubumachidukuri/tobumachidukurisingikai/toubumatidukurinyu-su/kyoudouteianjigyou/index.html",
                   "soshiki/toshiseisakubu/toubumachidukuri/tobumachidukurisingikai/toubumatidukurinyu-su/purattofo-mu/machidukurisemina/46283.html",
                   "soshiki/toshiseisakubu/toubumachidukuri/tobumachidukurisingikai/toubumatidukurinyu-su/purattofo-mu/trial/reiwa4nendo/39361.html",
                   "soshiki/toshiseisakubu/toubumachidukuri/tobumachidukurisingikai/toubumatidukurinyu-su/purattofo-mu/trial/reiwa4nendo/39418.html",
                   "soshiki/toshiseisakubu/toubumachidukuri/tobumachidukurisingikai/toubumatidukurinyu-su/purattofo-mu/trial/reiwa5nendo/43097.html",
                   "soshiki/toshiseisakubu/toubumachidukuri/tobumachidukurisingikai/toubumatidukurinyu-su/purattofo-mu/trial/reiwa6nendo/45800.html",
                   "soshiki/toshiseisakubu/toubumachidukuri/tobumachidukurisingikai/toubumatidukurinyu-su/purattofo-mu/trial/reiwa6nendo/45889.html",
                   "soshiki/toshiseisakubu/toubumachidukuri/tobumachidukurisingikai/toubumatidukurinyu-su/purattofo-mu/trial/reiwa6nendo/46053.html",
                   "soshiki/toshiseisakubu/toubumachidukuri/tobumachidukurisingikai/toubumatidukurinyu-su/purattofo-mu/trial/reiwa6nendo/48386.html",
                   # 中央図書館の「その後」の出典（2026-12-29 ユーザー承認の計画）。pubcom-trends.html だけ
                   "soshiki/shicokoshitsu/kouhou/media/9/2/2881.html",
                   "soshiki/soumu/soumu/1/1_1/5369.html")
# 6・7つ目＝小牧市議会のトップと「市議会だより」のページ（2026-10-26 ユーザー指示）。
# council.html の出典欄の下だけに置く。配下の会議録・個別記事・PDF は不可のまま。
CITY_PAGE_ONLY = {"purattofo-mu/38222.html": ("community.html",),
                  "toshikeikaku/1/index.html": ("community.html", "js/main.js"),
                  "shisei/shisei/2/index.html": ("community.html", "js/main.js", "pubcom.html", "pubcom-trends.html"),
                  "jp/shigikai/index.html": ("council.html",),
                  "jp/shigikai/houkoku/43556.html": ("council.html",),
                  "gikai/giji/2/3/53112.html": ("council.html",),
                  "gikai/giji/2/9/1/30463.html": ("council.html",),
                  "1/4/1_1/17640.html": ("council.html",),
                  "jp/shigikai/kaigiroku/11619.html": ("council.html",),
                  "jp/shigikai/bouchou/index.html": ("council.html",),
                  "gikai/giji/2/6/4530.html": ("council.html",),
                  "soshiki/kenkouikigai/bunkasports/sisetuunnei/39306.html": ("clubs.html",),
                  "soshiki/kenkouikigai/bunkasports/sisetuunnei/41792.html": ("clubs.html",),
                  "soshiki/tobu/kouminnkan/2/1/9575.html": ("clubs.html",),
                  "soshiki/kenkouikigai/bunkasports/sisetuunnei/2_1/3/19963.html": ("clubs.html",),
                  "soshiki/toshiseisakubu/kouen/1/8/1/32711.html": ("clubs.html",),
                  "soshiki/kenkouikigai/bunkasports/sisetuunnei/2_1/3/3495.html": ("clubs.html",),
                  "soshiki/toshiseisakubu/kouen/1/8/1/34249.html": ("clubs.html",),
                  "soshiki/toshiseisakubu/kouen/1/2/1/8699.html": ("clubs.html",),
                  "soshiki/fumei/2/4901.html": ("clubs.html",),
                  "soshiki/kenkouikigai/sasaeai/3/3/2/9201.html": ("clubs.html",),
                  "soshiki/tobu/kouminnkan/2/1/10295.html": ("clubs.html",),
                  "soshiki/kenkouikigai/sasaeai/3/3/terrace/29297.html": ("clubs.html",),
                  "soshiki/toshiseisakubu/toubumachidukuri/tobumachidukurisingikai/toubumatidukurinyu-su/51854.html": ("community.html",),
                  "soshiki/toshiseisakubu/toubumachidukuri/tobumachidukurisingikai/toubutiikimatidukuripa-tona-shippuseido/45556.html": ("community.html",),
                  "soshiki/kenkouikigai/sasaeai/3/3/1/52805.html": ("faq.html",),
                  "soshiki/shicokoshitsu/kouhou/2/kouchou/31673.html": ("faq.html",),
                  # 8つ目＝こまき歴史発見館（文化財課、ラピオ4階。2026-10-31 ユーザー指示）。
                  # 地域のレガシー（history.html）と既存校のレガシー（analysis.html）の本文でだけ使う
                  "kyoiku/bunkazai/52305.html": ("history.html", "analysis.html"),
                  # 9つ目＝令和8年度第3回 東部まちづくり審議会の会議資料のページ（2026-11-15 ユーザー指示）。
                  # community.html#tobu-kousou（東部振興構想の見直しと桃花台の土地利用）の出典行だけに使う。
                  # 個別記事だがユーザーが明示して許可した。添付の PDF へは今までどおり直リンクしない
                  "kaigikoukai/4/53024.html": ("community.html",),
                  "event_1/midokoro/shiminshikinomori/16376.html": ("history.html",),
                  "event_1/midokoro/shiminshikinomori/16809.html": ("history.html",),
                  "soshiki/kyoiku/bunkazai/1_1/2/bunkazai/shiteibunkazai/2/9116.html": ("history.html",),
                  "soshiki/kyoiku/bunkazai/1_1/2/bunkazai/shiteibunkazai/3/9118.html": ("history.html",),
                  "soshiki/kyoiku/bunkazai/1_1/2/bunkazai/shiteibunkazai/4/9137.html": ("history.html",),
                  "soshiki/kyoiku/bunkazai/1_1/2/bunkazai/shiteibunkazai/4/9146.html": ("history.html",),
                  "soshiki/kyoiku/kyouikusoumu/303/52402.html": ("history.html",),
                  "soshiki/kyoiku/kyouikusoumu/303/shinooka_gsaihen/51199.html": ("about.html",),
                  "soshiki/shicokoshitsu/kouhou/media/9/2/2881.html": ("pubcom-trends.html",),
                  "soshiki/soumu/soumu/1/1_1/5369.html": ("pubcom-trends.html",),
                  "soshiki/toshiseisakubu/kouen/1/8/1/35746.html": ("history.html",),
                  "soshiki/toshiseisakubu/kouen/1/8/1/tikukouen/22276.html": ("history.html",),
                  "soshiki/toshiseisakubu/toshikeikaku/1/1_1/toshikeikan/5901.html": ("history.html",),
                  "soshiki/toshiseisakubu/toubumachidukuri/tobumachidukurisingikai/46417.html": ("history.html",),
                  "soshiki/toshiseisakubu/toubumachidukuri/tobumachidukurisingikai/toubumatidukurinyu-su/35668.html": ("history.html",),
                  "soshiki/toshiseisakubu/toubumachidukuri/tobumachidukurisingikai/toubumatidukurinyu-su/45200.html": ("history.html",),
                  "soshiki/toshiseisakubu/toubumachidukuri/tobumachidukurisingikai/toubumatidukurinyu-su/51859.html": ("history.html",),
                  "soshiki/toshiseisakubu/toubumachidukuri/tobumachidukurisingikai/toubumatidukurinyu-su/kyoudouteianjigyou/index.html": ("history.html",),
                  "soshiki/toshiseisakubu/toubumachidukuri/tobumachidukurisingikai/toubumatidukurinyu-su/purattofo-mu/machidukurisemina/46283.html": ("history.html",),
                  "soshiki/toshiseisakubu/toubumachidukuri/tobumachidukurisingikai/toubumatidukurinyu-su/purattofo-mu/trial/reiwa4nendo/39361.html": ("history.html",),
                  "soshiki/toshiseisakubu/toubumachidukuri/tobumachidukurisingikai/toubumatidukurinyu-su/purattofo-mu/trial/reiwa4nendo/39418.html": ("history.html",),
                  "soshiki/toshiseisakubu/toubumachidukuri/tobumachidukurisingikai/toubumatidukurinyu-su/purattofo-mu/trial/reiwa5nendo/43097.html": ("history.html",),
                  "soshiki/toshiseisakubu/toubumachidukuri/tobumachidukurisingikai/toubumatidukurinyu-su/purattofo-mu/trial/reiwa6nendo/45800.html": ("history.html",),
                  "soshiki/toshiseisakubu/toubumachidukuri/tobumachidukurisingikai/toubumatidukurinyu-su/purattofo-mu/trial/reiwa6nendo/45889.html": ("history.html",),
                  "soshiki/toshiseisakubu/toubumachidukuri/tobumachidukurisingikai/toubumatidukurinyu-su/purattofo-mu/trial/reiwa6nendo/46053.html": ("history.html",),
                  "soshiki/toshiseisakubu/toubumachidukuri/tobumachidukurisingikai/toubumatidukurinyu-su/purattofo-mu/trial/reiwa6nendo/48386.html": ("history.html",),
                  "shiteibunkazai/1/9103.html": ("history.html",),
                  "shiteibunkazai/1/9109.html": ("history.html",),
                  "shiteibunkazai/4/9128.html": ("history.html",),
                  "sisetuunnei/2_1/3492.html": ("history.html",),
                  "dragons/51869.html": ("history.html",)}
# 6b で使う：市のページの完全なパス（上の PERMITTED_LINKS と同じ9本。増やすときは両方に足す）
# ワクティブこまき（市の施設）の団体紹介。NPO「ラポール」の記事1つを bus.html だけに（2026-12-29 ユーザー指示）
KOMAKICI_PATHS = {"/2023/07/20/rapo-rureport/": "bus.html"}
CITY_PATHS = {
    "/admin/soshiki/kyoiku/kyouikusoumu/303/index.html",
    "/admin/soshiki/kyoiku/kyouikusoumu/303/shinooka_gsaihen/51199.html",
    "/admin/soshiki/shicokoshitsu/kouhou/media/9/2/2881.html",   # 市の歩み（2010年代）
    "/admin/soshiki/soumu/soumu/1/1_1/5369.html",                # 住民投票条例の制定請求の経過
    "/admin/soshiki/kenkouikigai/sasaeai/3/3_2/index.html",
    "/admin/soshiki/toshiseisakubu/toubumachidukuri/tobumachidukurisingikai/index.html",
    "/admin/soshiki/toshiseisakubu/toubumachidukuri/tobumachidukurisingikai/toubumatidukurinyu-su/purattofo-mu/38222.html",
    "/admin/soshiki/toshiseisakubu/toshikeikaku/1/index.html",
    "/admin/shisei/shisei/2/index.html",
    "/shigikai/index.html",
    "/shigikai/houkoku/43556.html",
    "/admin/soshiki/gikai/giji/2/3/53112.html",
    "/admin/soshiki/gikai/giji/2/9/1/30463.html",
    "/admin/soshiki/kyoiku/kyouikusoumu/1/4/1_1/17640.html",
    "/shigikai/kaigiroku/11619.html",
    "/shigikai/bouchou/index.html",
    "/admin/soshiki/gikai/giji/2/6/4530.html",
    "/admin/soshiki/kenkouikigai/bunkasports/sisetuunnei/39306.html",
    "/admin/soshiki/kenkouikigai/bunkasports/sisetuunnei/41792.html",
    "/admin/soshiki/tobu/kouminnkan/2/1/9575.html",
    "/admin/soshiki/kenkouikigai/bunkasports/sisetuunnei/2_1/3/19963.html",
    "/admin/soshiki/toshiseisakubu/kouen/1/8/1/32711.html",
    "/admin/soshiki/kenkouikigai/bunkasports/sisetuunnei/2_1/3/3495.html",
    "/admin/soshiki/toshiseisakubu/kouen/1/8/1/34249.html",
    "/admin/soshiki/toshiseisakubu/kouen/1/2/1/8699.html",
    "/admin/soshiki/fumei/2/4901.html",
    "/admin/soshiki/kenkouikigai/sasaeai/3/3/2/9201.html",
    "/admin/soshiki/toshiseisakubu/toubumachidukuri/tobumachidukurisingikai/toubumatidukurinyu-su/51854.html",
    "/admin/soshiki/toshiseisakubu/toubumachidukuri/tobumachidukurisingikai/toubutiikimatidukuripa-tona-shippuseido/45556.html",
    "/admin/soshiki/kenkouikigai/sasaeai/3/3/1/52805.html",
    "/admin/soshiki/shicokoshitsu/kouhou/2/kouchou/31673.html",
    "/admin/soshiki/tobu/kouminnkan/2/1/10295.html",
    "/admin/soshiki/kenkouikigai/sasaeai/3/3/terrace/29297.html",
    "/admin/soshiki/kyoiku/bunkazai/52305.html",
    "/admin/shisei/jyohokokai/kaigikoukai/4/53024.html",
    "/admin/soshiki/kyoiku/bunkazai/1_1/2/bunkazai/shiteibunkazai/1/9109.html",
    "/admin/soshiki/kyoiku/bunkazai/1_1/2/bunkazai/shiteibunkazai/4/9128.html",
    "/admin/soshiki/kenkouikigai/bunkasports/sisetuunnei/2_1/3492.html",
    "/admin/soshiki/shicokoshitsu/hisyo/shiseisenryaku/dragons/51869.html",
    "/admin/soshiki/kyoiku/bunkazai/1_1/2/bunkazai/shiteibunkazai/1/9103.html",
    "/admin/event_1/midokoro/shiminshikinomori/16376.html",
    "/admin/event_1/midokoro/shiminshikinomori/16809.html",
    "/admin/soshiki/kyoiku/bunkazai/1_1/2/bunkazai/shiteibunkazai/2/9116.html",
    "/admin/soshiki/kyoiku/bunkazai/1_1/2/bunkazai/shiteibunkazai/3/9118.html",
    "/admin/soshiki/kyoiku/bunkazai/1_1/2/bunkazai/shiteibunkazai/4/9137.html",
    "/admin/soshiki/kyoiku/bunkazai/1_1/2/bunkazai/shiteibunkazai/4/9146.html",
    "/admin/soshiki/kyoiku/kyouikusoumu/303/52402.html",
    "/admin/soshiki/toshiseisakubu/kouen/1/8/1/35746.html",
    "/admin/soshiki/toshiseisakubu/kouen/1/8/1/tikukouen/22276.html",
    "/admin/soshiki/toshiseisakubu/toshikeikaku/1/1_1/toshikeikan/5901.html",
    "/admin/soshiki/toshiseisakubu/toubumachidukuri/tobumachidukurisingikai/46417.html",
    "/admin/soshiki/toshiseisakubu/toubumachidukuri/tobumachidukurisingikai/toubumatidukurinyu-su/35668.html",
    "/admin/soshiki/toshiseisakubu/toubumachidukuri/tobumachidukurisingikai/toubumatidukurinyu-su/45200.html",
    "/admin/soshiki/toshiseisakubu/toubumachidukuri/tobumachidukurisingikai/toubumatidukurinyu-su/51859.html",
    "/admin/soshiki/toshiseisakubu/toubumachidukuri/tobumachidukurisingikai/toubumatidukurinyu-su/kyoudouteianjigyou/index.html",
    "/admin/soshiki/toshiseisakubu/toubumachidukuri/tobumachidukurisingikai/toubumatidukurinyu-su/purattofo-mu/machidukurisemina/46283.html",
    "/admin/soshiki/toshiseisakubu/toubumachidukuri/tobumachidukurisingikai/toubumatidukurinyu-su/purattofo-mu/trial/reiwa4nendo/39361.html",
    "/admin/soshiki/toshiseisakubu/toubumachidukuri/tobumachidukurisingikai/toubumatidukurinyu-su/purattofo-mu/trial/reiwa4nendo/39418.html",
    "/admin/soshiki/toshiseisakubu/toubumachidukuri/tobumachidukurisingikai/toubumatidukurinyu-su/purattofo-mu/trial/reiwa5nendo/43097.html",
    "/admin/soshiki/toshiseisakubu/toubumachidukuri/tobumachidukurisingikai/toubumatidukurinyu-su/purattofo-mu/trial/reiwa6nendo/45800.html",
    "/admin/soshiki/toshiseisakubu/toubumachidukuri/tobumachidukurisingikai/toubumatidukurinyu-su/purattofo-mu/trial/reiwa6nendo/45889.html",
    "/admin/soshiki/toshiseisakubu/toubumachidukuri/tobumachidukurisingikai/toubumatidukurinyu-su/purattofo-mu/trial/reiwa6nendo/46053.html",
    "/admin/soshiki/toshiseisakubu/toubumachidukuri/tobumachidukurisingikai/toubumatidukurinyu-su/purattofo-mu/trial/reiwa6nendo/48386.html",
}
# 地域のレガシーのカードの出典（2026-11-22 ユーザー指示）。市以外のページ。history.html だけ、このパスだけ
LEGACY_SOURCES = {
    "komakici.jp": {"/dantaijouhou/ちごりんの里山/", "/2024/03/31/20240331/"},
    "dragons.jp": {"/news/2026/26052701.php"},
    "www.kashiwabara.co.jp": {"/corp/apartment/gallery/sky-stage-33/"},
    "www.blue-style.com": {"/building/スカイステージ33"},
    "komaki2.jp": {"/photo/tower-20230715.html"},
    "ndlsearch.ndl.go.jp": {"/books/R100000001-I23111100253640"},
    "www.pref.aichi.jp": {"/soshiki/kotsu/0000006608.html", "/soshiki/koen/keikanshigen-group2.html"},
    "www.aoi-eng.co.jp": {"/river/shounai/timei02/r022053.html", "/river/shounai/timei02/r022115.html", "/river/shounai/timei02/r022108.html", "/river/shounai/timei02/r022104.html", "/river/shounai/timei02/r022105.html", "/river/shounai/timei02/r022106.html", "/river/shounai/timei02/r022071.html", "/river/shounai/timei02/r022087.html", "/river/shounai/timei02/r022086.html"},
}
# 市のサイトから消えたパブリックコメントの一覧の、保存された写し（Internet Archive。2026-12-29 ユーザー承認の計画）。
# これまでの一覧の枠（pubcom.html と、それを写す要約ページ）と傾向のページの出典行だけ。この URL だけ。
ARCHIVE_URLS = {
    "https://web.archive.org/web/20201126205005/https://www.city.komaki.aichi.jp/admin/shisei/shisei/2/7373.html",
    "https://web.archive.org/web/20201126215046/https://www.city.komaki.aichi.jp/admin/shisei/shisei/2/h30_1/index.html",
}
ARCHIVE_PAGES = ("pubcom.html", "pubcom-trends.html")
# これまでの意見募集の一覧にある市のページ（自動生成の data/pubcom_history.json の url と一致するものだけ）は、
# JavaScript なしの一覧を持つ pubcom.html と、傾向のページに書いてよい（2026-12-29）
try:
    with open("data/pubcom_history.json", encoding="utf-8") as _f:
        HISTORY_URLS = {x["url"] for x in json.load(_f).get("items", []) if x.get("url")}
except (OSError, ValueError, KeyError):
    HISTORY_URLS = set()
YOUTUBE_LEGACY = "/watch?v=h_WC-X5YbuE"   # 地域のレガシー「新篠岡音頭」の音源。この1本だけ
# 9本目の行政ページ＝春日井市「小中学校の適正規模等について」の索引（2026-11-07 ユーザー指示）。
# about.html の「ほかの地区や、となりのまちでは？」の出典行だけに使う（URL は js/main.js の KASUGAI WATCH）。
# 配下の個別ページ・PDF は不可。増やすときは CLAUDE.md・CONTRIBUTING.txt 規則1・README.md も直す。
KASUGAI_PATHS = {"/kosodate/kyouiku/school/1009208/index.html"}
# 地図のページの出典（2026-12-29 ユーザー承認の計画）。map.html だけ
MAP_SOURCES = {("maps.gsi.go.jp", "/development/ichiran.html"), ("www.gsi.go.jp", "/kibanjoho/mapinfo3D.html"),
               ("www.mlit.go.jp", "/plateau/"), ("www.city.kasugai.lg.jp", "/shisei/machi/toshikeikaku/1038352.html")}
# 声の集め方の実例と、子どもが意見を届ける窓口の出典（2026-12-29、faq.html だけ）
VOICE_SOURCES = {("www.cfa.go.jp", "/policies/iken-plus"), ("www.city.kakogawa.lg.jp", "/soshikikarasagasu/kikakubu/jouhouseisakuka/ict_1/29446.html"), ("www.seisakukikaku.metro.tokyo.lg.jp", "/basic-plan/choki-plan/ikenbosyu"), ("dd2030.org", "/kouchou-ai/")}
# 「全国の動き」の、ほかの市と海外の進め方の出典（2026-12-29 ユーザー指示「外部情報を徹底的に調べて」）。nationwide.html だけ。
# 国・自治体・外国の政府・公的機関の HTML のページに限り、PDF は不可。小牧の計画の根拠には使わない。
# 増やすときは docs/claude/links.md・CONTRIBUTING.txt 規則1・README.md も直す（自動で取り込む側は data/watch_sources.json）
NATION_SOURCES = {
    ("www.city.kasugai.lg.jp", "/kosodate/kyouiku/school/1009208/1039815.html"),
    ("www.city.kakamigahara.lg.jp", "/shisei/shisaku/1008113/1008141/index.html"),
    ("www.city.nagoya.jp", "/kodomo/schools/1027693/1016995/1016810/1016833/1016852/1016854.html"),
    ("www.city.kyoto.lg.jp", "/kyoiku/page/0000254091.html"), ("www.city.osaka.lg.jp", "/kyoiku/page/0000619254.html"),
    ("www.city.yokohama.lg.jp", "/kosodate-kyoiku/kyoiku/sesaku/tekiseika/shokibo/kounantotsuka.html"),
    ("www.city.hitachi.lg.jp", "/kyouiku/gakkosaihen/1009854/1019269/index.html"),
    ("www.gov.scot", "/publications/schools-consultation-scotland-act-2010-statutory-guidance/pages/1/"),
    ("www.gov.uk", "/government/publications/school-organisation-maintained-schools"),
    ("www.korea.kr", "/news/policyNewsView.do"), ("stat.fi", "/en/publication/cmfqsoz6r1jdy08ulhvf63kc4"),
    ("www.ontario.ca", "/page/capital-resources-school-boards"),
}
NATION_HOSTS = {h for h, _ in NATION_SOURCES} - {"www.city.kasugai.lg.jp"}
KASUGAI_PAGES = ("about.html", "js/main.js")
# 自動取得の一覧の見出しから元の公式ページへ張る直リンク（2026-11-27 ユーザー指示）。
# 自動生成の JSON の "url" だけで、ファイルごとに決まった配下の .html に限る（PDF は不可）。範囲は official_links.py の1か所。
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from official_links import ARTICLE_SCOPES, in_scope  # noqa: E402
try:
    with open("data/pubcom_examples.json", encoding="utf-8") as _f:
        EXAMPLE_URLS = {s["url"] for x in json.load(_f).get("ex", []) for s in x.get("src", [])}
except (OSError, ValueError, KeyError):
    EXAMPLE_URLS = set()
# 6b で使う：サイトに書いてよい外部ホストのすべて（2026-10-26 にいまの全ファイルから洗い出した）。
# どのページで使ってよいか・どのパスまでよいかは、下の各 PERMITTED_* と 6 が見る。
# 新しいドメインを足すときは、CLAUDE.md・CONTRIBUTING.txt 規則1・README.md と一緒にここにも足す。
PERMITTED_HOSTS = NATION_HOSTS | {                     # 全国の動きの出典（パスは NATION_SOURCES、nationwide.html だけ）
    "www.cfa.go.jp", "www.city.kakogawa.lg.jp", "www.seisakukikaku.metro.tokyo.lg.jp", "dd2030.org",   # 声の集め方・子どもの窓口（パスは VOICE_SOURCES、faq.html だけ）
    "maps.gsi.go.jp", "www.gsi.go.jp", "www.mlit.go.jp",   # 国土地理院・PLATEAU（パスは MAP_SOURCES、map.html だけ）
    "komaki-east-school-reorg.github.io",          # このサイト自身（canonical・hreflang など）
    "www.city.komaki.aichi.jp",                    # 市（パスは CITY_PATHS）
    "www.mext.go.jp",                              # 文部科学省（nationwide.html）
    "www.komaki-aic.ed.jp",                        # 対象8校のホームページ
    "www.instagram.com", "instagram.com",          # PERMITTED_INSTAGRAM のアカウント
    "www.facebook.com", "facebook.com",            # 共有ボタンと市公式 Facebook
    "x.com", "social-plugins.line.me", "line.me", "b.hatena.ne.jp", "s.hatena.ne.jp",
    "note.com", "www.threads.net", "bsky.app", "www.reddit.com",   # 共有ボタン・はてなスター
    "komaki-saihen.goatcounter.com",               # 閲覧数の集計（COUNTER）
    "api.anthropic.com",                           # パブコメジェネレータの「自分の API キーで整える」（ANTHROPIC_API_FILES だけ）
    "www.city.kasugai.lg.jp",                      # 春日井市（パスは KASUGAI_PATHS、about.html と js/main.js だけ）
    "github.com",                                  # ご意見の Issue フォーム
    "logoform.jp",                                 # 東部まちづくりプラットフォームの登録フォーム
    "peare-toukadai.jp",                           # 地域の取組「会場の案内」
    "komakici.jp", "dragons.jp", "www.kashiwabara.co.jp", "www.blue-style.com", "komaki2.jp", "www.pref.aichi.jp", "www.aoi-eng.co.jp", "www.youtube.com", "ndlsearch.ndl.go.jp",   # 地域のレガシーの出典（LEGACY_SOURCES、community.html だけ）
    "syouunji.net",                                # 祥雲寺の公式サイト（SHOUNJI_PATHS、history.html だけ）
    "akiba.busshin.or.jp",                         # 福厳寺 あきば大祭（AKIBA_PATHS、data/community_actions.json だけ）
    "www.komaki-bunka.or.jp",                      # 地域の取組の発信元（パスは BUNKA_PATHS、data/community_actions.json だけ）
    "web.archive.org",                             # 市の消えた一覧の写し（ARCHIVE_URLS、ARCHIVE_PAGES と pubcom/ だけ）
    "maps.google.co.jp",                           # 地図の検索語リンク
    "schema.org", "www.w3.org",                    # 構造化データ・SVG の名前空間（リンクではない）
    # 地域クラブ・団体（clubs.html。PERMITTED_CLUB_SITES）
    "komaki-sports.or.jp", "www.komaki-sports.or.jp", "acmilansoccerschool-aichi.jp", "seigakan.net",
    "www.komaki-kendo.jp", "www.fc-fervor.net", "www.komakishion.com", "pc-bitz.jp",
    "encourage-toukadai.com", "legameinc.com", "white700957.studio.site",
}
# こまき市民文化財団（プラネタリウム）の案内ページ。「地域の取組」の発信元（source_url）としてだけ、
# ユーザーが示したページに限って張ってよい（2026-11-16 ユーザー指示。秋の「星を見る会」）。
# 増やすときは CLAUDE.md・CONTRIBUTING.txt 規則1・README.md と一緒にここにも足す。
BUNKA_PATHS = {"/planet/news/3579.html"}
# 福厳寺 あきば大祭の公式サイト。「地域の取組」の発信元だけ、トップページの1本（2026-11-22 ユーザー指示）
AKIBA_PATHS = {"/"}
# 祥雲寺の公式サイト。地域のレガシーのカードの出典だけ、この1ページ（2026-11-23 ユーザー指示）
SHOUNJI_PATHS = {"/about/"}
BUNKA_PAGES = ("data/community_actions.json",)
# 東部まちづくりプラットフォームの登録フォーム（市が案内している logoform）。
# community.html の #platform でだけ、この1本に限って張ってよい（2026-09-27 ユーザー指示）。
PERMITTED_FORM_LINKS = ("logoform.jp/form/uSYk/80018",)
FORM_PAGES = ("community.html",)
# 文部科学省へのリンク。全国の動向を扱う nationwide.html でのみ、この4つに限って
# 張ってよい（2026-08-22 追加）。全国の数値・基準は市の公式情報では賄えないため
# 国の一次資料を出典にするが、市サイトと同じく「索引ページのみ・PDF直リンク不可」
# を機械で守らせる。増やすときは CLAUDE.md・CONTRIBUTING.txt 規則1・README.md も同時に更新すること。
PERMITTED_MEXT_LINKS = (
    "shotou/tekisei/index.htm",          # 適正規模・適正配置（索引）
    "shotou/tekisei/1413885_00007.htm",  # 手引の改訂等について（通知・令和8年8月5日）
    "shotou/zyosei/yoyuu_00002.htm",     # 廃校施設活用状況実態調査
    "kihon/1267995.htm",                 # 学校基本調査
    "shotou/ikkan/2/1316125.htm",        # 中高一貫教育の概要と設置状況（2026-09-26）
)
MEXT_PAGES = ("nationwide.html",)
# 閉校を惜しむ住民有志の Instagram アカウント。「地域の取組」欄（community.html と、
# トップの「最新の動き」に同じ一覧を出す index.html）でのみ、
# ここに挙げたアカウントに限って張ってよい（2026-08-26 追加）。
# これは市の公式情報でも報道でもなく【住民有志の発信】であり、
# 計画の内容・数値の根拠には決して使わない（報道と同じ扱い）。
# 増やすときは CLAUDE.md・CONTRIBUTING.txt 規則1・README.md も同時に更新すること。
# 値は「そのアカウントを張ってよいページ」。None はサイト全体（＝フッタに出るもの）。
PERMITTED_INSTAGRAM = {
    # 閉校を惜しむ住民有志。「地域の取組」欄を描くページだけ
    # （index は「最新の動き」に同じ一覧を出すため。2026-09-03）
    "instagram.com/arigato.ohshirosho": ("community.html", "index.html"),
    # TOKADAI DANCE FESTIVAL（主催：株式会社iサポート）。同じく「地域の取組」欄を描く
    # ページだけ（2026-09-24 ユーザー指示）
    "instagram.com/tokadaidancefestival": ("community.html", "index.html"),
    # バンブーインスタレーション in おおくさ（住民の取組）と、市の児童館2館。
    # 同じく「地域の取組」欄を描くページだけ（2026-09-26 ユーザー指示）
    "instagram.com/bamboo_installation_ookusa": ("community.html", "index.html"),
    "instagram.com/shinookajidoukan": ("community.html", "index.html"),
    "instagram.com/warabekan": ("community.html", "index.html"),
    # 大にこにこ祭り ニコサイ（主催：にこにこマルシェ。市の東部地域トライアル活動）。
    # 同じく「地域の取組」欄を描くページだけ（2026-11-15 ユーザー指示）
    "instagram.com/2525marche.komaki": ("community.html", "index.html"),
    # 「ありがとう篠岡小」（2027-01-09、篠岡小・篠岡中の閉校記念イベント）のチラシを紹介した投稿のアカウント。
    # 主催者のホームページ・Instagram がまだ無いため、発信元ではなく「参考」の行（ref_url）にだけ張る。
    # 同じく「地域の取組」欄を描くページだけ（2026-12-18 ユーザー指示）
    "instagram.com/clown_canon": ("community.html", "index.html"),
    # 校区内で活動している地域クラブ（clubs.html のみ。2026-09-22 ユーザー指示）。
    # いずれもクラブ自身の発信で、計画の内容・数値・日程の根拠には決して使わない。
    "instagram.com/rikimaru_sport_club": ("clubs.html",),
    "instagram.com/toubukan": ("clubs.html",),
    "instagram.com/hikarigaoka_cherrys": ("clubs.html",),
    "instagram.com/sue_basketball_komaki": ("clubs.html",),
    "instagram.com/seigakan.karate": ("clubs.html",),
    "instagram.com/acmilansoccerschoolaichi": ("clubs.html",),
    "instagram.com/yogosports_komaki": ("clubs.html",),
    "instagram.com/twins.toukadai": ("clubs.html",),
    "instagram.com/legame.esports": ("clubs.html",),      # Legame（小牧市岩崎。地域のeスポーツ大会。2026-09-27）
    "instagram.com/dance_school_dreamvivace": ("clubs.html",),  # ダンススクールD☆vivace（2026-09-27）
    "instagram.com/waiwaidaiko": ("clubs.html",),          # 和祝太鼓（拠点は小牧市二重堀）
    "instagram.com/fc.fervor_official": ("clubs.html",),   # FC.FERVOR（春日井市。この地区から通える）
}

# 地域クラブ・スポーツ団体の公式サイト。clubs.html でだけ張ってよい（2026-09-22 追加）。
# 行政の資料ではないので、計画の内容・数値・日程の根拠には使わない。
# 増やすときは CLAUDE.md・CONTRIBUTING.txt 規則1・README.md も同時に更新すること。
PERMITTED_CLUB_SITES = (
    "komaki-sports.or.jp",           # 公益財団法人 小牧市スポーツ協会
    "acmilansoccerschool-aichi.jp",  # ACミランアカデミー愛知
    "seigakan.net",                  # 聖雅館
    "komaki-kendo.jp",               # 小牧市剣道連盟
    "fc-fervor.net",                 # FC.FERVOR
    "komakishion.com",               # 小牧市音楽連盟（小牧少年少女合唱団の紹介。2026-09-27）
    "pc-bitz.jp",                    # パソコンスクールビッツ（ロボットプログラミング。2026-09-27）
    "encourage-toukadai.com",        # プログラミング教室エンカレッジ小牧（2026-09-27）
    "legameinc.com",                 # Legame（eスポーツ。2026-09-27）
    "white700957.studio.site",       # ダンススクールD☆vivace（2026-09-27）
)
CLUB_PAGES = ("clubs.html",)

# X・Facebook・TikTok。**共有ボタンの送信先（と市公式 Facebook の1本）しかない。**
# 共有ボタンの URL は出典ではなく、サイトのどこからも引用してはいけない。
# フッタの「参考リンク（住民有志）」（桃花台を考える会の4アカウント）は
# 2026-10-17 のユーザー指示で削除した。
# 増やすときは CLAUDE.md・CONTRIBUTING.txt 規則1・README.md も同時に更新すること。
PERMITTED_SNS = {
    "x.com": (
        "x.com/intent/post",         # 共有ボタン（出典ではない）
    ),
    "facebook.com": (
        "facebook.com/sharer/sharer.php",   # 共有ボタン（出典ではない）
        # 小牧市公式 Facebook の投稿。「地域の取組」欄の項目が本文で触れた事実の
        # 出どころとして1本だけ張る（2026-09-24 ユーザー指示。読者が本文を見て
        # 確かめられるため許可）。市の公表なので事実の根拠に使ってよいが、
        # 張れるのは data/community_actions.json の ref_url だけに留めること。
        "facebook.com/city.komaki",
    ),
    # 共有ボタンの TikTok はコピーのみで URL を持たないので、tiktok.com はどこにも張れない。
    "tiktok.com": (),
}

# Cookie を使わない閲覧数の集計（GoatCounter。2026-10-24 ユーザー指示）。
# 送り先は js/main.js の COUNTER ブロックに置いた1つだけ。外部スクリプトは読まない。
# 増やす・移すときは CLAUDE.md・CONTRIBUTING.txt 規則1・README.md・site.html#privacy も同時に更新すること。
PERMITTED_COUNTER = ("komaki-saihen.goatcounter.com/count",)
COUNTER_FILES = ("js/main.js",)

# パブコメジェネレータ（pubcom.html、2026-12-05 ユーザー指示）のオプション「自分の API キーで整える」。
# 読者が自分のキーを入れてボタンを押したときだけ、ブラウザから Messages API を直接呼ぶ。
# 送り先はこの1本、書いてよいのは js/pubcom.js だけ。増やす・移すときは CLAUDE.md・CONTRIBUTING.txt 規則1・README.md も直す。
PERMITTED_ANTHROPIC = ("/v1/messages",)
ANTHROPIC_API_FILES = ("js/pubcom.js",)

# 読者の声の窓口（GitHub の Issue フォーム。2026-10-24 ユーザー指示）。site.html#feedback だけ（2026-10-30 に index.html から移した）。
PERMITTED_GITHUB = (
    "github.com/komaki-east-school-reorg/komaki-east-school-reorg.github.io/issues/new?template=feedback.yml",
    # 翻訳の修正提案（site.html#translation、2026-11-08 ユーザー指示）
    "github.com/komaki-east-school-reorg/komaki-east-school-reorg.github.io/issues/new?template=translation.yml",
    # 掲載の要望（2026-12-29 ユーザー指示）。clubs.html#request と community.html#request
    "github.com/komaki-east-school-reorg/komaki-east-school-reorg.github.io/issues/new?template=club.yml",
    # お店の掲載・変更・閉店の知らせ（2026-12-30 ユーザー指示）。shops.html#for-shops
    "github.com/komaki-east-school-reorg/komaki-east-school-reorg.github.io/issues/new?template=shop.yml",
)
GITHUB_PAGES = ("site.html", "clubs.html", "community.html", "shops.html")
# 掲載の要望を受け、運営者が「掲載OK」の印を付けて載せたクラブ・団体の案内（data/listed_groups.json、2026-12-29）。
# その URL だけ、その種類のページの一覧（build_groups.py が書く所）にだけ張ってよい
try:
    with open("data/listed_groups.json", encoding="utf-8") as _f:
        LISTED_URLS = {}
        for _x in json.load(_f).get("items", []):
            LISTED_URLS.setdefault({"club": "clubs.html", "group": "community.html"}[_x["kind"]], set()).update([_x["url"]] if _x["url"] else [])
except (OSError, ValueError, KeyError):
    LISTED_URLS = {}
# 「最近の動き」と「言葉のメモ」の出典（data/trends.json）。その話題を載せるページだけに許す。使ってよい所かは check 38 が確かめる
try:
    with open("data/trends.json", encoding="utf-8") as _f:
        _t = json.load(_f)
    for _x in _t.get("items", []):
        LISTED_URLS.setdefault((_t["pages"][_x["page"]].get("host") or _x["page"]) + ".html", set()).update(_s["url"] for _s in _x["src"])
    for _x in _t.get("words", []):
        LISTED_URLS.setdefault(("shops" if _x["cat"] in ("all", "come", "buy", "pay", "back", "send") else _x["cat"]) + ".html", set()).update(_s["url"] for _s in _x["src"])
except (OSError, ValueError, KeyError):
    pass
# お店の一覧（data/shops.json の web＝店か会社の公式ページ。2026-12-30 ユーザー決定）と、商品券の案内・移動スーパーの紹介（愛知県）。shops.html だけ
try:
    with open("data/shops.json", encoding="utf-8") as _f:
        LISTED_URLS.setdefault("shops.html", set()).update([s["web"] for s in json.load(_f)["shops"] if s.get("web")] + ["https://komaki-navi.jp/premium/about/", "https://www.pref.aichi.jp/soshiki/shogyo/katsudotaisho2024-komaki.html"])
except (OSError, ValueError, KeyError):
    pass
MIN_QUOTE_LEN = 10

fails = []


def fail(msg):
    fails.append(msg)
    print(f"NG: {msg}")


def ok(msg):
    print(f"OK: {msg}")


def normalize(text):
    """空白・改行を除去して比較する（スナップショットは行区切りのため）"""
    return re.sub(r"\s+", "", text)


def changed_paths():
    """作業ツリーの変更ファイル（未追跡含む）。IGNORE_PREFIXES は除外。"""
    # --untracked-files=all：新しいディレクトリが「?? events/x/」の1行にまとめられて、
    # 中のファイル名が範囲検査をすり抜けないように
    out = subprocess.check_output(["git", "status", "--porcelain", "--untracked-files=all"], text=True)
    paths = []
    for line in out.splitlines():
        path = line[3:].strip().strip('"')
        if " -> " in path:  # リネーム
            path = path.split(" -> ")[1].strip().strip('"')
        if path.startswith(IGNORE_PREFIXES):
            continue
        paths.append(path)
    return paths


def check_trend_diff(changed):
    """--trend：増えてよいのは新しい話題と言葉だけ。前からある話題・言葉・使ってよい媒体・ほかの文は変わっていないこと。"""
    n0 = len(fails)

    def old(p):
        r = subprocess.run(["git", "show", "HEAD:" + p], capture_output=True, text=True)
        return json.loads(r.stdout) if r.returncode == 0 else {}

    def now(p):
        try:
            with open(p, encoding="utf-8") as f:
                return json.load(f)
        except OSError:
            return {}
    a, b, arc = old("data/trends.json"), now("data/trends.json"), now("data/trends_archive.json")
    if a.get("hosts") != b.get("hosts") or a.get("description") != b.get("description"):
        fail("使ってよい媒体か説明が変わっている（人が直す所）")
    strip = lambda pg: {k: {x: y for x, y in v.items() if x != "looked"} for k, v in pg.items()}
    if strip(a.get("pages", {})) != strip(b.get("pages", {})):
        fail("ページのテーマや印が変わっている（人が直す所）")
    keep = {x["id"]: x for x in b.get("items", [])}
    kept = {x["id"]: x for x in arc.get("items", [])}
    for x in a.get("items", []):
        if keep.get(x["id"]) != x and {k: v for k, v in kept.get(x["id"], {}).items() if k in x} != x:
            fail(f"前からある話題 {x['id']} が変わったか、記録に移らずに消えている")
    if any(x not in b.get("words", []) for x in a.get("words", [])):
        fail("前からある言葉が変わったか、消えている")
    if any(x not in arc.get("items", []) for x in old("data/trends_archive.json").get("items", [])):
        fail("記録（trends_archive.json）から話題が消えている")
    ids = {x["id"] for x in a.get("items", [])} | {x["id"] for x in a.get("words", [])}
    for p in changed:
        if re.fullmatch(r"data/i18n/[A-Za-z-]+\.json", p):
            o, n = old(p), now(p)
            for k in {*o, *n}:
                if o.get(k) == n.get(k):
                    continue
                m = re.fullmatch(r"t[dw]_(.+)_[a-z]", k)
                if not m or (m[1] in ids and k in n and k in o):
                    fail(f"{p}: 話題・言葉ではない文か、前からある文が変わっている（{k}）")
        elif re.fullmatch(r"[a-z-]+\.html", p):
            r = subprocess.run(["git", "show", "HEAD:" + p], capture_output=True, text=True)
            cut = lambda t: re.sub(r"(<!-- (LIVE:(?:trend(?:-[a-z]+)?|words)):BEGIN[^>]*-->).*?(<!-- \2:END -->)", r"\1\3", t, flags=re.S)
            if cut(r.stdout) != cut(open(p, encoding="utf-8").read()):
                fail(f"{p}: 「最近の動き」の外が変わっている")
    if len(fails) == n0:
        ok("変わったのは新しい話題と言葉、記録への移しかえだけ")


def check_shops_diff(changed):
    """--shops：店の増減が上限の中で、外した店は記録に残り、クイズの店は残っていること。shops.html は決まった所だけが変わること。"""
    n0 = len(fails)

    def old(p):
        r = subprocess.run(["git", "show", "HEAD:" + p], capture_output=True, text=True)
        return r.stdout if r.returncode == 0 else ""

    def now(p):
        return open(p, encoding="utf-8").read() if os.path.exists(p) else ""
    a, b = json.loads(old("data/shops.json")), json.loads(now("data/shops.json"))
    if {k: v for k, v in a.items() if k != "shops"} != {k: v for k, v in b.items() if k != "shops"}:
        fail("店の表の説明か建物の名前が変わっている（人が直す所）")
    x, y = {s["id"]: s for s in a["shops"]}, {s["id"]: s for s in b["shops"]}
    if len(y) != len(b["shops"]):
        fail("店の id が二重になっている")
    body = lambda s: {k: v for k, v in s.items() if k not in ("checked", "src")}
    gone, new = [i for i in x if i not in y], [i for i in y if i not in x]
    edit = [i for i in x if i in y and body(x[i]) != body(y[i])]
    for k, v in (("足した店", new), ("消した店", gone), ("直した店", edit)):
        if len(v) > SHOPS_LIMIT[k]:
            fail(f"{k}が多すぎる（{len(v)}件）: {'、'.join(v[:20])}")
    c0, c1 = json.loads(old("data/shops_closed.json") or '{"shops": []}')["shops"], json.loads(now("data/shops_closed.json") or '{"shops": []}')["shops"]
    if c1[:len(c0)] != c0 or sorted(s["id"] for s in c1[len(c0):]) != sorted(gone):
        fail("外した店と、記録（shops_closed.json）が合わない")
    quiz = {f["id"] for f in json.loads(now("data/quiz_facts.json"))["facts"]} | set(json.loads(now("data/quiz_meta.json")).get("spots", {}).values())
    for i in gone:
        if i in quiz:
            fail(f"クイズに出てくる店 {i} が消えている")
    for i in edit:
        if x[i].get("kind") != y[i].get("kind") or ("name" in x[i]) != ("name" in y[i]):
            fail(f"{i}: 種類か、名前の持ち方が変わっている（人が直す所）")
    for i in new + edit:
        s = y[i]
        t = json.dumps(s, ensure_ascii=False)
        if re.search(r"0[789]0-\d{4}|ソラミミ|[<>]", t) or not re.fullmatch(r"(?:https?://[^\s\"]{4,150})?", s.get("web", "")):
            fail(f"{i}: 載せない決まりのもの（携帯の番号・タグなど）が入っている")
    if "shops.html" in changed:
        def cut(t):
            t = re.sub(r"(<!-- LIVE:(shops|shop-pins):BEGIN[^>]*-->).*?(<!-- LIVE:\2:END -->)", r"\1\3", t, flags=re.S)
            t = re.sub(r'(<b class="sh-num(?:-koma|-paper)?">)\d+', r"\1", t)
            return re.sub(r'(data-i18n="shops_src" data-fill="d=@)[^<]*', r"\1", t)
        if cut(old("shops.html")) != cut(now("shops.html")):
            fail("shops.html: 店の一覧・印・数・点検の日の外が変わっている")
    r = subprocess.run([sys.executable, ".github/scripts/build_shops.py", "--check"], capture_output=True, text=True)
    if r.returncode:
        fail("店の表とページ・地図が合わない: " + (r.stdout + r.stderr)[-300:])
    if len(fails) == n0:
        ok(f"店の増減は決まりの中（足した {len(new)}・直した {len(edit)}・消した {len(gone)}）")


def main():
    changed = changed_paths()

    if not changed:
        print("変更なし（更新不要と判断）")
        sys.exit(3)

    print(f"変更ファイル: {changed}")

    # --- 1. 編集範囲チェック ---
    for p in changed:
        if not is_allowed_path(p):
            fail(f"許可されていないファイルの変更: {p}")
    if not fails:
        ok("編集範囲は許可ファイル内")

    # --- 2. スキーマチェック ---
    if "data/events.json" in changed:
        try:
            with open("data/events.json", encoding="utf-8") as f:
                events = json.load(f)["events"]
            n_before = len(fails)
            for date, entry in events.items():
                if not re.match(r"^\d{4}-\d{2}-\d{2}$", date):
                    fail(f"events.json: 不正な日付キー: {date}")
                # 1日に複数の予定が入ることがある。値は「1件ならオブジェクト、
                # 複数なら配列」のどちらでもよい（js/main.js のカレンダーと .ics が両方を受ける）。
                # "day": true は任意で、「その日に行われると決まっている予定」の印。トップの
                # 「次の予定まであと◯日」はこの印の付いた予定だけを数える。月単位の予定は
                # 月末の日付で置いてあるので、印が無いものを数えると実在しない日を指してしまう。
                items = entry if isinstance(entry, list) else [entry]
                if not items:
                    fail(f"events.json: {date} の予定が空")
                for labels in items:
                    if not isinstance(labels, dict):
                        fail(f"events.json: {date} の要素がオブジェクトでない")
                    elif "day" in labels and labels["day"] is not True:
                        fail(f"events.json: {date} の day は true だけを書く（日が決まっていない予定には付けない）")
                    elif "reorg" in labels and labels["reorg"] is not True:
                        fail(f"events.json: {date} の reorg は true だけを書く（学校再編にかかわらない予定には付けない）")
                    # "start" は任意で、月単位・期間の予定の始まり（トップの帯が「11月〜12月」と出すため）。
                    elif "start" in labels and not (isinstance(labels["start"], str)
                                                    and re.match(r"^\d{4}-\d{2}-\d{2}$", labels["start"])
                                                    and labels["start"] <= date):
                        fail(f"events.json: {date} の start は YYYY-MM-DD で、キーの日付以前にする: {labels.get('start')}")
                    # "until" は任意で、日の決まった予定（"day": true）が何日か続くときの最終日（2026-10-23）。
                    # 「カレンダーに追加」がその日まで続く終日予定として書き出す。
                    elif "until" in labels and not (labels.get("day") is True
                                                    and isinstance(labels["until"], str)
                                                    and re.match(r"^\d{4}-\d{2}-\d{2}$", labels["until"])
                                                    and labels["until"] > date):
                        fail(f"events.json: {date} の until は \"day\": true の予定にだけ、キーより後の YYYY-MM-DD で書く: {labels.get('until')}")
                    elif sorted(k for k in labels if k not in EVENT_META) != sorted(LANGS):
                        fail(f"events.json: {date} の言語キーが{len(LANGS)}言語と一致しない: {sorted(labels)}")
                    elif not all(isinstance(v, str) and v.strip() for k, v in labels.items() if k not in EVENT_META):
                        fail(f"events.json: {date} に空のラベルがある")
            if len(fails) == n_before:
                ok(f"events.json スキーマ（{len(events)}件）")
        except Exception as e:
            fail(f"events.json が読めない: {e}")

    for p in changed:
        if p.startswith("data/i18n/") and p.endswith(".json"):
            try:
                with open(p, encoding="utf-8") as f:
                    d = json.load(f)
                bad = [k for k, v in d.items() if not isinstance(v, str)]
                if bad:
                    fail(f"{p}: 文字列でない値: {bad[:5]}")
                else:
                    ok(f"{p} JSON 構文・型")
            except Exception as e:
                fail(f"{p} が JSON として不正: {e}")

    # --- 3. ja / en のキー集合一致（サイト全体を検査） ---
    # js/i18n.js は非日本語表示で ja.json を取得しない（ja 層は最終辞書に
    # 1キーも寄与しないため）。これは「en が ja と同じキー集合を持つ」ことに
    # 依存した最適化なので、前提が崩れたらここで機械的に止める。
    try:
        with open("data/i18n/ja.json", encoding="utf-8") as f:
            ja_keys = set(json.load(f))
        with open("data/i18n/en.json", encoding="utf-8") as f:
            en_keys = set(json.load(f))
        only_ja = sorted(ja_keys - en_keys)
        only_en = sorted(en_keys - ja_keys)
        if only_ja:
            fail(f"ja.json にあって en.json に無いキー（英語フォールバックが効かない）: {only_ja[:5]}")
        if only_en:
            fail(f"en.json にあって ja.json に無いキー: {only_en[:5]}")
        if not only_ja and not only_en:
            ok(f"ja / en キー集合一致（{len(ja_keys)}キー）")
    except Exception as e:
        fail(f"ja.json / en.json が読めない: {e}")

    # --- 4. こどもモードの1行の長さ（サイト全体を検査） ---
    # ja-kids.json は小3の読解力が目標。漢字をひらがなに開くだけでは足りず、
    # 1文の長さこそが読みやすさを決めるので、ここで上限を機械的に守らせる。
    # 「1行」= <br>/</li>/</p> と 。！？：| で切れる、読者が実際に目にする単位。
    # モーラ換算は「漢字≒1.9・仮名≒1」。ひらがなに開くと文字数が増えるため、
    # 文字数のままでは ja と比較できず、簡易化が効いているか判定できない。
    # 上限 65 は現状の最大 58 に余裕を持たせた値。目標は 45 以下、理想は 30 前後。
    KIDS_MAX_MORA = 65
    KIDS_SKIP = re.compile(r"^(meta_|footer_langs$)")   # ページ題名・言語名リストは文ではない

    def _kids_lines(v):
        t = re.sub(r"<br\s*/?>|</li>|</p>|</h\d>", "\n", str(v))
        t = re.sub(r"<[^>]+>", "", t)
        t = re.sub(r"[。！？：|]", "\n", t)
        return [x.strip() for x in t.split("\n") if x.strip()]

    def _mora(t):
        t = re.sub(r"\s", "", t)
        k = sum(1 for c in t if "\u4e00" <= c <= "\u9fff")
        return (len(t) - k) + 1.9 * k

    try:
        with open("data/i18n/ja-kids.json", encoding="utf-8") as f:
            kids = json.load(f)
        long_keys = []
        for k, v in kids.items():
            if KIDS_SKIP.match(k):
                continue
            lines = _kids_lines(v)
            if lines and max(_mora(x) for x in lines) > KIDS_MAX_MORA:
                long_keys.append((k, max(_mora(x) for x in lines)))
        if long_keys:
            for k, m in sorted(long_keys, key=lambda x: -x[1])[:5]:
                fail(f"ja-kids: 1行が長すぎる（{m:.0f}モーラ / 上限{KIDS_MAX_MORA}）: {k}")
        else:
            ok(f"ja-kids 1行の長さ（{len(kids)}キー / 上限{KIDS_MAX_MORA}モーラ）")
    except Exception as e:
        fail(f"ja-kids.json が読めない: {e}")

    # --- 5. ページ別辞書が最新か（サイト全体を検査） ---
    # 古いページ別辞書は 404 にならず「古い文面を 200 で返す」ので、
    # i18n.js の 404 フォールバックでは救えない。ここで確実に止める。
    try:
        r = subprocess.run(
            [sys.executable, ".github/scripts/build_page_dicts.py", "--check"],
            capture_output=True, text=True)
        if r.returncode != 0:
            fail("ページ別辞書が古い（build_page_dicts.py を実行すること）:\n" + r.stdout.strip())
        else:
            ok("ページ別辞書は最新")
    except Exception as e:
        fail(f"build_page_dicts.py が実行できない: {e}")

    # --- 23. サイト内検索の索引が最新か（2026-11-05） ---
    # data/search/<言語>.json は辞書と HTML から決定的に作る。古いと、検索で昔の文が出たり、
    # 消えた節へ飛んだりする（ページ別辞書の check 5 と同じ考え方）。
    try:
        r = subprocess.run(
            [sys.executable, ".github/scripts/build_search_index.py", "--check"],
            capture_output=True, text=True)
        if r.returncode != 0:
            fail("検索の索引が古い（build_search_index.py を実行すること）:\n" + r.stdout.strip())
        else:
            ok("検索の索引は最新")
    except Exception as e:
        fail(f"build_search_index.py が実行できない: {e}")

    # --- 27. 関連リンク（あわせて読みたい）が最新か（2026-11-10） ---
    # data/crosslinks/<ページ>.json は検索の索引から決定的に計算する。古いと、消えた節へ飛んだり、
    # 新しい節・Q&A に関連リンクが付かなかったりする。
    try:
        r = subprocess.run(
            [sys.executable, ".github/scripts/build_crosslinks.py", "--check"],
            capture_output=True, text=True)
        if r.returncode != 0:
            fail("関連リンクが古い（build_crosslinks.py を実行すること）:\n" + r.stdout.strip())
        else:
            ok("関連リンクは最新")
    except Exception as e:
        fail(f"build_crosslinks.py が実行できない: {e}")

    # --- 30. 生成AI向けの llms.txt / llms-full.txt が最新か（2026-11-24） ---
    # 検索の索引と辞書から決定的に作る。古いと、AI が消えた節や昔の文を引用する。
    try:
        r = subprocess.run([sys.executable, ".github/scripts/build_llms.py", "--check"],
                           capture_output=True, text=True)
        if r.returncode != 0:
            fail("llms.txt が古い（build_llms.py を実行すること）: " + r.stdout.strip())
        else:
            ok("llms.txt / llms-full.txt は最新")
    except Exception as e:
        fail(f"build_llms.py が実行できない: {e}")

    # --- 31. 各ページの静的な構造化データ（SEO:BEGIN〜END）が最新か（2026-11-24） ---
    # JavaScript を実行しないクローラ向けの写し。画面と実行時の構造化データは i18n.js が作るので、
    # 古くても読者には見えない。自動更新の起案（faq_a* の書き換えなど）で止めないよう警告だけにし、
    # 週1回の番号照合（check-contacts.yml）と手作業のときに build_static_seo.py で作り直す。
    try:
        r = subprocess.run([sys.executable, ".github/scripts/build_static_seo.py", "--check"],
                           capture_output=True, text=True)
        if r.returncode != 0:
            print("WARN: " + r.stdout.strip() + "（build_static_seo.py を実行すること）")
        else:
            ok("静的な構造化データは最新")
    except Exception as e:
        fail(f"build_static_seo.py が実行できない: {e}")

    # --- 6. 外部リンク規則（サイト全体を検査） ---
    import html as _html0
    link_violations = []
    # 翻訳辞書も見る：非日本語ではリンクの実体が data/i18n/*.json 側の文面なので、
    # HTML だけを検査してもすり抜ける。
    for p in glob.glob("*.html") + glob.glob("js/*.js") + glob.glob("data/i18n/*.json"):
        is_dict = p.startswith("data/i18n/")
        with open(p, encoding="utf-8") as f:
            for i, line in enumerate(f, 1):
                line = re.sub(r'href="([^"]+)"', lambda m: "" if _html0.unescape(m.group(1)) in LISTED_URLS.get(p, ()) else m.group(0), line)
                for u in ARCHIVE_URLS:                  # 写しの URL の中には市の URL が入っている（場所は 6b が見る）
                    line = line.replace(u, "")
                if p in ARCHIVE_PAGES:                  # これまでの意見募集の一覧の、市の案件のページ
                    line = re.sub(r'href="([^"]+)"', lambda m: "" if m.group(1) in HISTORY_URLS else m.group(0), line)
                for m in re.finditer(r"city\.komaki\.aichi\.jp[^\s\"'<)\\]*", line):
                    # 部分一致だと「…/x.pdf#303/index.html」や「?a=303/index.html」が通るので、
                    # パス（クエリ・断片を除く）が許可URLのどれかで「終わる」ことまで見る
                    path = re.split(r"[?#]", m.group(0), 1)[0]
                    if not any(path.endswith("/" + allowed) or path.endswith(allowed) and allowed.startswith("jp/")
                               for allowed in PERMITTED_LINKS) or "?" in m.group(0):
                        link_violations.append(f"{p}:{i} {m.group(0)[:80]}")
                    for key, pages in CITY_PAGE_ONLY.items():
                        if key in m.group(0) and not (is_dict or p in pages):
                            link_violations.append(f"{p}:{i} この市のページは {'/'.join(pages)} のみ可 {m.group(0)[:60]}")
                for m in re.finditer(r"logoform\.jp[^\s\"'<)\\]*", line):
                    if not any(a in m.group(0) for a in PERMITTED_FORM_LINKS):
                        link_violations.append(f"{p}:{i} 許可外のフォームURL {m.group(0)[:80]}")
                    elif not (is_dict or p in FORM_PAGES):
                        link_violations.append(f"{p}:{i} 登録フォームは {'/'.join(FORM_PAGES)} のみ可")
                for m in re.finditer(r"mext\.go\.jp[^\s\"'<)\\]*", line):
                    if not (is_dict or p in MEXT_PAGES):
                        link_violations.append(f"{p}:{i} 文科省リンクは {'/'.join(MEXT_PAGES)} のみ可 {m.group(0)[:60]}")
                    elif not any(allowed in m.group(0) for allowed in PERMITTED_MEXT_LINKS):
                        link_violations.append(f"{p}:{i} 許可外の文科省URL {m.group(0)[:80]}")
                for m in re.finditer(r"instagram\.com[^\s\"'<)\\]*", line):
                    url = m.group(0)
                    hit = [a for a in PERMITTED_INSTAGRAM if a in url]
                    if not hit:
                        link_violations.append(f"{p}:{i} 許可外の Instagram アカウント {url[:80]}")
                        continue
                    pages = PERMITTED_INSTAGRAM[hit[0]]
                    # pages が None のアカウントはサイト全体で可（フッタに出るもの）
                    if pages and not (is_dict or p in pages):
                        link_violations.append(
                            f"{p}:{i} このアカウントは {'/'.join(pages)} のみ可 {url[:60]}")
                for host in PERMITTED_CLUB_SITES:
                    if host in line and not (is_dict or p in CLUB_PAGES):
                        link_violations.append(
                            f"{p}:{i} 地域クラブのサイトは {'/'.join(CLUB_PAGES)} のみ可 {host}")
                for m in re.finditer(r"goatcounter\.com[^\s\"'<)\\]*", line):
                    full = line[max(0, m.start() - 20):m.end()]
                    if p not in COUNTER_FILES or not any(a in full for a in PERMITTED_COUNTER):
                        link_violations.append(f"{p}:{i} 集計先は {'/'.join(COUNTER_FILES)} の {PERMITTED_COUNTER[0]} のみ可")
                for m in re.finditer(r"github\.com[^\s\"'<)\\]*", line):
                    if p not in GITHUB_PAGES or not any(m.group(0).startswith(a) for a in PERMITTED_GITHUB):
                        link_violations.append(f"{p}:{i} GitHub へのリンクは {'/'.join(GITHUB_PAGES)} の Issue フォームのみ可 {m.group(0)[:80]}")
                for host, allowed in PERMITTED_SNS.items():
                    for m in re.finditer(re.escape(host) + r"[^\s\"'<)\\]*", line):
                        if not any(a in m.group(0) for a in allowed):
                            link_violations.append(f"{p}:{i} 許可外の {host} URL {m.group(0)[:80]}")
    if link_violations:
        for v in link_violations:
            fail(f"許可外の外部URL: {v}")
    else:
        ok("外部リンク規則")

    # --- 6b. すべての外部ホストを許可リストで見る（2026-10-26） ---
    # 6 は決まったドメインだけを探すので、知らないドメイン（https://evil.example や //evil.example）、
    # 大文字のホスト、HTML の実体参照（&#46;）や JSON の \\u002e で隠したホストを見逃していた。
    # ここでは実体参照・JSON のエスケープ・%エンコードを戻してから URL を全部拾い、ホストを小文字で
    # 許可リストと照らす。市のホストは「パスが許可URLと完全に一致」まで見る。
    # javascript: / data: / vbscript: の URL は、どのファイルにも書かせない。
    import html as _html
    import urllib.parse as _up
    host_violations = []
    url_re = re.compile(r"(?i)(?<![\w.@-])(?:https?:)?//([^/\s\"'<>)\\`?#]+)([^\s\"'<>)\\`]*)")
    bad_scheme = re.compile(r"(?i)(?:href|src|action|formaction|xlink:href)\s*=\s*[\"']?\s*(?:javascript|data|vbscript):")
    scan = (glob.glob("*.html") + glob.glob("events/*.html") + glob.glob("qa/*.html") + glob.glob("pubcom/*.html") + glob.glob("js/*.js") + ["sw.js", "robots.txt", "llms.txt", "llms-full.txt"]
            + glob.glob("data/i18n/*.json")
            + ["data/events.json", "data/community_actions.json", "data/headline_i18n.json", "data/pubcom_examples.json"]
            + sorted(ARTICLE_SCOPES))   # 自動取得の一覧の見出しリンク（2026-11-27、official_links.py）
    for p in scan:
        if not os.path.exists(p):
            continue
        with open(p, encoding="utf-8") as f:
            raw = f.read()
        if p.endswith(".json"):
            try:
                raw = json.dumps(json.load(open(p, encoding="utf-8")), ensure_ascii=False)
            except Exception:
                pass
        text = _html.unescape(raw)
        for _u in LISTED_URLS.get(p, ()):
            text = text.replace(f'href="{_u}"', "")
        text = text + "\n" + _up.unquote(text)
        if bad_scheme.search(text):
            host_violations.append(f"{p}: javascript: / data: / vbscript: の URL がある")
        for m in url_re.finditer(text):
            host = m.group(1).lower().rstrip(".").split("@")[-1].split(":")[0]
            if not re.match(r"^[a-z0-9.-]+\.[a-z]{2,}$", host):
                continue   # 正規表現や JS の式の一部（//… のコメントなど）
            if p in ARTICLE_SCOPES and host == ARTICLE_SCOPES[p][0]:
                # 自動取得の一覧の見出しリンク：そのファイルの中では、決まった配下の .html だけ（PDF は不可）
                if not in_scope(m.group(0) if m.group(0).startswith("https:") else "https:" + m.group(0), p):
                    host_violations.append(f"{p}: 見出しリンクの範囲外のURL {m.group(0)[:90]}")
                continue
            # パブリックコメント案件の要約ページ（pubcom/<ID>.html、2026-12-06）は、その案件の市のページ
            # （data/pubcom.json と同じ範囲の .html）へリンクしてよい。PDF は不可のまま
            if p.startswith("pubcom/") and host == "www.city.komaki.aichi.jp" and \
                    in_scope(m.group(0) if m.group(0).startswith("https:") else "https:" + m.group(0), "data/pubcom.json"):
                continue
            if p in ARCHIVE_PAGES and m.group(0) in HISTORY_URLS:
                continue
            # 要約ページの「ほかの市の実例」（2026-12-13 ユーザー決定）：data/pubcom_examples.json に載っている公式ページの
            # URL だけ（国・県・市の HTML に限ることは check 34 が見る）。pubcom/ の外では張らない
            if (p.startswith("pubcom/") or p == "data/pubcom_examples.json") and \
                    (m.group(0) if m.group(0).startswith("https:") else "https:" + m.group(0)) in EXAMPLE_URLS:
                continue
            if host not in PERMITTED_HOSTS:
                host_violations.append(f"{p}: 許可リストにないホスト {host}")
            elif host == "www.youtube.com":
                # 新篠岡音頭のレコード音源の1本だけ（2026-11-22 ユーザー指示。history.html と、2026-11-24 から歌詞を引用した shinooka.html だけ）
                if m.group(2) != YOUTUBE_LEGACY or p not in ("history.html", "shinooka.html"):
                    host_violations.append(f"{p}: 許可外の YouTube のURL {m.group(2)[:60]}")
            elif host in NATION_HOSTS or (host, re.split(r"[?#]", m.group(2), 1)[0]) in NATION_SOURCES:
                if (host, re.split(r"[?#]", m.group(2), 1)[0]) not in NATION_SOURCES or not (p == "nationwide.html" or p.startswith("data/")):
                    host_violations.append(f"{p}: 全国の動きの出典 {host} は nationwide.html の決まったページだけ")
            elif host in {h for h, _ in VOICE_SOURCES}:
                if (host, re.split(r"[?#]", m.group(2), 1)[0]) not in VOICE_SOURCES or not (p == "faq.html" or p.startswith("data/")):
                    host_violations.append(f"{p}: 声の集め方の出典 {host} は faq.html の決まったページだけ")
            elif (host, re.split(r"[?#]", m.group(2), 1)[0]) in MAP_SOURCES:
                if not (p == "map.html" or p.startswith("data/")):
                    host_violations.append(f"{p}: 地図の出典 {host} は map.html だけ")
            elif host == "komakici.jp" and re.split(r"[?#]", m.group(2), 1)[0] in KOMAKICI_PATHS:
                if not (p == KOMAKICI_PATHS[re.split(r"[?#]", m.group(2), 1)[0]] or p.startswith("data/")):
                    host_violations.append(f"{p}: ワクティブこまきの団体紹介は bus.html だけ")
            elif host in LEGACY_SOURCES:
                from urllib.parse import unquote
                path = unquote(re.split(r"[?#]", m.group(2), 1)[0])
                if path not in LEGACY_SOURCES[host] or p != "history.html":
                    host_violations.append(f"{p}: 地域のレガシーの出典以外のURL {host}{path[:60]}")
            elif host == "web.archive.org":
                if m.group(0) not in ARCHIVE_URLS:
                    host_violations.append(f"{p}: 許可外の保存された写しのURL {m.group(0)[:90]}")
                elif p not in ARCHIVE_PAGES and not p.startswith("pubcom/"):
                    host_violations.append(f"{p}: 保存された写しへのリンクは {', '.join(ARCHIVE_PAGES)} と pubcom/ だけ")
            elif host == "www.city.kasugai.lg.jp":
                path = re.split(r"[?#]", m.group(2), 1)[0]
                if path not in KASUGAI_PATHS:
                    host_violations.append(f"{p}: 許可外の春日井市のURL {path[:80]}")
                elif p not in KASUGAI_PAGES:
                    host_violations.append(f"{p}: 春日井市へのリンクは {', '.join(KASUGAI_PAGES)} だけ")
            elif host == "akiba.busshin.or.jp":
                path = re.split(r"[?#]", m.group(2), 1)[0] or "/"
                if path not in AKIBA_PATHS or p != "data/community_actions.json":
                    host_violations.append(f"{p}: 許可外の福厳寺 あきば大祭のURL {path[:80]}")
            elif host == "syouunji.net":
                path = re.split(r"[?#]", m.group(2), 1)[0] or "/"
                if path not in SHOUNJI_PATHS or p != "history.html":
                    host_violations.append(f"{p}: 許可外の福厳寺 あきば大祭のURL {path[:80]}")
            elif host == "api.anthropic.com":
                path = re.split(r"[?#]", m.group(2), 1)[0]
                if path not in PERMITTED_ANTHROPIC or p not in ANTHROPIC_API_FILES:
                    host_violations.append(f"{p}: api.anthropic.com は {', '.join(ANTHROPIC_API_FILES)} の {PERMITTED_ANTHROPIC[0]} だけ")
            elif host == "www.komaki-bunka.or.jp":
                path = re.split(r"[?#]", m.group(2), 1)[0]
                if path not in BUNKA_PATHS:
                    host_violations.append(f"{p}: 許可外の市民文化財団のURL {path[:80]}")
                elif p not in BUNKA_PAGES:
                    host_violations.append(f"{p}: 市民文化財団へのリンクは {', '.join(BUNKA_PAGES)} だけ")
            elif host == "www.city.komaki.aichi.jp":
                path = re.split(r"[?#]", m.group(2), 1)[0]
                if path not in CITY_PATHS:
                    host_violations.append(f"{p}: 許可外の市のURL {path[:80]}")
    if host_violations:
        for v in sorted(set(host_violations))[:40]:
            fail(f"外部ホスト: {v}")
    else:
        ok("外部ホストの許可リスト・危険な URL なし")

    # --- 19. 辞書に入れてよい HTML（2026-10-26） ---
    # data-i18n-html の値は innerHTML でそのまま入る。起案AIが <img onerror> や <script> を
    # 書いても通っていたので、いまの辞書に実在するタグ・属性だけを許す。
    from html.parser import HTMLParser as _HP
    DICT_TAGS = {"strong", "br", "small", "a", "span", "p", "li", "dt", "dd", "ul", "b", "em", "wbr"}
    DICT_ATTRS = {"href", "target", "rel", "style", "class", "data-past", "data-until"}
    dict_problems = []

    class _DictHTML(_HP):
        def __init__(self, where):
            super().__init__(convert_charrefs=True)
            self.where = where

        def handle_starttag(self, tag, attrs):
            if tag not in DICT_TAGS:
                dict_problems.append(f"{self.where}: 使えないタグ <{tag}>")
            for k, v in attrs:
                v = v or ""
                if k not in DICT_ATTRS:
                    dict_problems.append(f"{self.where}: 使えない属性 {k}=")
                elif k == "href" and not (v.startswith(("https://", "#", "mailto:", "tel:"))
                                          or re.match(r"^[A-Za-z0-9_-]+\.html(?:[?#][^\s]*)?$", v)):
                    dict_problems.append(f"{self.where}: href は https か サイト内のページだけ: {v[:60]}")
                elif k == "style" and re.search(r"(?i)url\s*\(|expression|@import|javascript:|behavior", v):
                    dict_problems.append(f"{self.where}: style に url()/expression などは書けない")

        handle_startendtag = handle_starttag

    for p in sorted(glob.glob("data/i18n/*.json")):
        try:
            d = json.load(open(p, encoding="utf-8"))
        except Exception:
            continue   # JSON の不正は上の型チェックで落ちる
        for k, v in d.items():
            if isinstance(v, str) and "<" in v:
                _DictHTML(f"{os.path.basename(p)} {k}").feed(v)
    # 自動取得の見出しの訳・予定の名前・地域の取組の文は、HTML を一切持たない
    for p in ("data/headline_i18n.json", "data/events.json", "data/community_actions.json"):
        try:
            blob = json.dumps(json.load(open(p, encoding="utf-8")), ensure_ascii=False)
        except Exception:
            continue
        if re.search(r"<\s*[A-Za-z/!]", blob):
            dict_problems.append(f"{p}: HTML のタグがある")
    if dict_problems:
        for v in sorted(set(dict_problems))[:40]:
            fail(f"辞書の HTML: {v}")
    else:
        ok("辞書の HTML は許可したタグ・属性だけ")

    # --- 19b. 文字として流す値に HTML の文字参照を書かない（2026-11-07 ユーザー指示） ---
    # data-i18n（textContent）・data-i18n-aria / -alt・meta_*・main.js が文字で入れるキーと、
    # 画面が文字として描く JSON（更新履歴・予定・地域の取組・見出しの訳）に「&amp;」などを書くと、
    # 画面にそのまま「Q&amp;A」と出る（ql_faq_p / ql_bus_p で実際に出た）。半角の & は & のまま書く。
    # data-i18n-html（innerHTML）でだけ使うキーは対象外（& も &amp; も同じに表示される）。
    ent_re = re.compile(r"&(?:amp|lt|gt|quot|apos|nbsp|#\d+|#x[0-9a-fA-F]+);")
    text_keys, html_keys = set(), set()
    for page in glob.glob("*.html") + glob.glob("events/*.html") + glob.glob("qa/*.html"):
        with open(page, encoding="utf-8") as f:
            h = f.read()
        text_keys |= set(re.findall(r'data-i18n(?:-aria|-alt)?="([^"]+)"', h))
        html_keys |= set(re.findall(r'data-i18n-html="([^"]+)"', h))
    for js in ("js/main.js", "js/i18n.js"):
        with open(js, encoding="utf-8") as f:
            text_keys |= set(re.findall(r"""setAttribute\(\s*'data-i18n(?:-aria)?',\s*'([^']+)'""", f.read()))
    ent_problems = []
    for path in sorted(glob.glob("data/i18n/*.json")):
        name = os.path.basename(path)[:-5]
        try:
            with open(path, encoding="utf-8") as f:
                dd = json.load(f)
        except ValueError:
            continue
        for k, v in dd.items():
            if not isinstance(v, str) or not ent_re.search(v):
                continue
            if (k in text_keys and k not in html_keys) or k.startswith(("meta_title_", "meta_desc_")):
                ent_problems.append(f"{name}.{k} に文字参照「{ent_re.search(v).group(0)}」（文字として表示されるので & などをそのまま書く）")
    for path in ("data/site-updates.json", "data/events.json", "data/community_actions.json", "data/headline_i18n.json"):
        try:
            with open(path, encoding="utf-8") as f:
                m = ent_re.search(f.read())
        except FileNotFoundError:
            continue
        if m:
            ent_problems.append(f"{path} に文字参照「{m.group(0)}」（画面は文字として描くので & などをそのまま書く）")
    if ent_problems:
        for v in ent_problems[:40]:
            fail(f"文字参照: {v}")
    else:
        ok("文字として表示する値に &amp; などの文字参照なし")

    # --- 20. 秘密情報の混入（2026-10-26） ---
    # AI が環境の認証情報を読めた場合に、それを許可ファイルへ書いて公開させないための最後の網。
    SECRET_RE = re.compile(r"(sk-ant-[A-Za-z0-9_-]{10,}|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}"
                           r"|-----BEGIN [A-Z ]*PRIVATE KEY-----|xox[abprs]-[A-Za-z0-9-]{10,}|AKIA[0-9A-Z]{16})")
    secret_hits = []
    for p in changed:
        if os.path.isfile(p):
            try:
                with open(p, encoding="utf-8", errors="replace") as f:
                    if SECRET_RE.search(f.read()):
                        secret_hits.append(p)
            except OSError:
                pass
    if secret_hits:
        for p in secret_hits:
            fail(f"秘密情報らしき文字列: {p}")
    else:
        ok("秘密情報らしき文字列なし")

    # --- 8. 年表の並び（サイト全体を検査） ---
    # 「現在の状況」（index.html）と「主要イベント一覧」（schedule.html）は、
    # 追記を重ねると簡単に時系列が崩れる。並べ替えの根拠を data-start（開始日）に
    # 一本化し、リストごとに昇順であることを機械で守らせる。
    # data-event-date（完了判定・終了日）や data-expires（掲載期限）とは役割が違う。
    TIMELINE_LISTS = [("index.html", "status-item"), ("schedule.html", "event-item")]
    order_problems = []
    for page, cls in TIMELINE_LISTS:
        try:
            with open(page, encoding="utf-8") as f:
                html = f.read()
        except FileNotFoundError:
            continue
        items = re.findall(
            r'<div class="' + cls + r'\b[^"]*"([^>]*)>', html)
        if not items:
            order_problems.append(f"{page}: .{cls} が1件も無い")
            continue
        # 見出し等で区切られた「かたまり」ごとに昇順を見る。
        # 区切りは HTML 上の並び順そのままで判定する（h3/h4 をまたぐ塊は別リスト）。
        blocks = re.split(r"<h[34][^>]*>", html)
        seen = 0
        for bi, block in enumerate(blocks):
            dates = re.findall(
                r'<div class="' + cls + r'\b[^"]*"[^>]*\sdata-start="([\d-]+)"', block)
            missing = len(re.findall(r'<div class="' + cls + r'\b', block)) - len(dates)
            if missing > 0:
                order_problems.append(f"{page}: data-start の無い .{cls} が {missing} 件（{bi} 番目の塊）")
            seen += len(dates)
            for a, b in zip(dates, dates[1:]):
                if a > b:
                    order_problems.append(f"{page}: 時系列が逆転 {a} → {b}")
        if seen == 0:
            order_problems.append(f"{page}: data-start が1件も無い")
    # 実行時に並べ替えられていないか。以前 AUTO DATE STATUS が完了項目を
    # .current の前へ動かしており、HTML で整えた順序がブラウザ上で崩れていた。
    # 並び順は HTML の記述順が正。あのブロックに並べ替えを戻させない。
    try:
        with open("js/main.js", encoding="utf-8") as f:
            js = f.read()
        i = js.find("AUTO DATE STATUS")
        if i >= 0:
            block = js[i:js.find("/* =====", i + 10)]
            if "insertBefore(item" in block or "appendChild(item" in block:
                order_problems.append(
                    "js/main.js の AUTO DATE STATUS が項目を移動している"
                    "（並び順は HTML の data-start 順が正。移動処理を入れないこと）")
    except FileNotFoundError:
        pass

    if order_problems:
        for v in order_problems:
            fail(f"年表の並び: {v}")
    else:
        ok("年表の並び（data-start 昇順）")

    # --- 9. スケジュール一覧と events.json の連動（サイト全体を検査） ---
    # 2026-10-05 ユーザー指示：トップの帯・スケジュール一覧・カレンダーを正しく連動させる。
    # 帯とカレンダーは events.json から描くので、schedule.html の一覧と events.json が
    # 食い違わないことをここで守る。見るのは「終わっていない予定」だけ
    # （日が過ぎれば対象が減るだけなので、日付の経過でこの検査が急に落ちることはない）。
    #   ・一覧の各項目（data-start〜data-event-date）の期間内に events.json の予定がある
    #   ・events.json の各予定の日付が、一覧のどれかの項目の期間に入っている
    # 桃花台を考える会・地域協議会の自動で足す催しは、どちらにも書かれていないので対象外。
    import datetime as _dt
    # 日本時間の今日（ランナーは UTC。朝7時台の実行では UTC の日付がまだ前日）
    today = _dt.datetime.now(_dt.timezone(_dt.timedelta(hours=9))).date().isoformat()
    sync_problems = []
    try:
        with open("schedule.html", encoding="utf-8") as f:
            sched = f.read()
        with open("data/events.json", encoding="utf-8") as f:
            ev_keys = sorted(json.load(f)["events"])
        ranges = []
        for attrs in re.findall(r'<div class="event-item\b[^"]*"([^>]*)>', sched):
            st = re.search(r'data-start="([\d-]+)"', attrs)
            en = re.search(r'data-event-date="([\d-]+)"', attrs)
            if not st:
                continue
            ranges.append((st.group(1), en.group(1) if en else st.group(1)))
        for st, en in ranges:
            if en < today:
                continue
            if not any(st <= k <= en for k in ev_keys):
                sync_problems.append(f"schedule.html の {st}〜{en} の予定が events.json に無い")
        for k in ev_keys:
            if k < today:
                continue
            if not any(st <= k <= en for st, en in ranges):
                sync_problems.append(f"events.json の {k} が schedule.html の一覧に無い")
    except (FileNotFoundError, KeyError, ValueError) as e:
        sync_problems.append(f"読めない: {e}")
    if sync_problems:
        for v in sync_problems:
            fail(f"予定の連動: {v}")
    else:
        ok("予定の連動（schedule.html ⇔ events.json）")

    # --- 10. 「いまの状況」の日付の書き方（サイト全体を検査） ---
    # 2026-10-05 ユーザー指示。「いまの状況」は随時更新する欄で、
    #   過ぎたこと（日付を確かめ、過去だと分かる書き方で）→ いまの状態 → 近い先の予定
    # の順に書く。now_text の中で日付に触れる部分は必ずどちらかの印で囲む：
    #   <span data-past="YYYY-MM-DD">…</span>  … すでに済んだこと（日付は今日以前でなければならない）
    #   <span data-until="YYYY-MM-DD">…</span> … これからのこと・続いていること。期限が過ぎると
    #                                              js/main.js（NOW BAR）が画面から外す
    # ① ja / ja-kids で、月・日が印の外に書かれていないこと ② data-past が未来でないこと
    # ③ どの言語も印の並び（種類と日付）が ja と同じであることを確かめる。
    # 期限切れの data-until は画面では消えるので失敗にはせず、書き直しを促す警告だけ出す
    # （日付の経過で自動更新パイプラインのゲートが落ちないように）。
    now_problems = []
    mark_re = re.compile(r'<span data-(past|until)="([\d-]+)">.*?</span>', re.S)
    try:
        with open("data/i18n/ja.json", encoding="utf-8") as f:
            ja_marks = mark_re.findall(json.load(f).get("now_text", ""))
    except (FileNotFoundError, ValueError):
        ja_marks = []
    for path in sorted(glob.glob("data/i18n/*.json")):
        name = os.path.basename(path)[:-5]
        try:
            with open(path, encoding="utf-8") as f:
                v = json.load(f).get("now_text")
        except ValueError:
            continue
        if v is None:
            continue
        marks = mark_re.findall(v)
        if name in ("ja", "ja-kids"):
            outside = mark_re.sub("", v)
            m = re.search(r"\d{1,2}\s*(月|日|がつ|にち)", outside)
            if m:
                now_problems.append(f"{name}: 日付「{m.group(0)}」が data-past / data-until の外にある")
        if name != "ja" and marks != ja_marks:
            now_problems.append(f"{name}: 日付の印 {marks} が ja {ja_marks} と違う")
        for kind, d in marks:
            if kind == "past" and d > today:
                now_problems.append(f"{name}: data-past={d} が未来の日付（済んだことだけに付ける）")
            if kind == "until" and d < today:
                print(f"WARN: now_text（{name}）の data-until={d} は期限切れ。画面では消えている。文面を書き直すこと")
    if now_problems:
        for v in now_problems:
            fail(f"いまの状況: {v}")
    else:
        ok("いまの状況（日付は data-past / data-until つき）")

    # 10b. 期限つきの PR カードなど（data-expires）が期限を過ぎていないか（2026-11-07）。
    # 画面では js/main.js（DATED TEXT）が隠すので失敗にはせず、差し替えか削除を促す警告だけ出す。
    for page in sorted(glob.glob("*.html")):
        with open(page, encoding="utf-8") as f:
            for m in re.finditer(r'<(?:aside|section)\b[^>]*\bdata-expires="([\d-]+)"', f.read()):
                if m.group(1) < today:
                    print(f"WARN: {page} の data-expires={m.group(1)}（PR カードなど）は期限切れ。画面では隠れている。差し替えか削除を")

    # --- 11. 全ページに共有欄がある（サイト全体を検査） ---
    # 2026-10-05 に clubs.html だけ共有欄（#share）が抜けていて、共有ボタンも画面下の固定バーも
    # 出ていなかった。共有ボタンは main.js がこの欄を見つけて組み立てるので、欄が無いと黙って消える。
    # 移動案内だけの voices.html は対象外。
    share_missing = []
    for page in sorted(glob.glob("*.html")):
        if page in ("voices.html", "404.html"):   # 404 は共有するページではない
            continue
        with open(page, encoding="utf-8") as f:
            h = f.read()
        if 'id="share"' not in h or 'id="share-buttons"' not in h:
            share_missing.append(page)
    if share_missing:
        for p_ in share_missing:
            fail(f"共有欄（#share / #share-buttons）が無い: {p_}")
    else:
        ok("全ページに共有欄")

    # --- 12. ページ ⇔ sitemap.xml ⇔ files.txt（サイト全体を検査） ---
    # 2026-10-11 追加。sitemap.xml と files.txt は手で保守していて、ページを足したときに
    # 片方だけ忘れると、検索エンジンにそのページ（と12言語の版）が伝わらない。
    # sitemap に載せないのは移動案内の voices.html と 404.html だけ。
    # 各 <url> の hreflang は14言語＋x-default の15本で、URL は ?lang= の規則どおりか。
    SITEMAP_EXCLUDE = {"voices.html", "404.html"}
    HREFLANG = {"ja": "", "en": "en", "pt-BR": "pt", "vi": "vi", "tl": "tl", "es": "es",
                "zh-Hans": "zh", "id": "id", "ko": "ko", "ne": "ne", "tr": "tr", "my": "my",
                "ur": "ur", "th": "th", "x-default": ""}
    SITE = "https://komaki-east-school-reorg.github.io/"
    sm_problems = []
    pages_ = set(glob.glob("*.html"))
    with open("files.txt", encoding="utf-8") as f:
        listed = set(re.findall(r"^([A-Za-z0-9_-]+\.html)\s", f.read(), re.M))
    for p_ in sorted(pages_ - listed):
        sm_problems.append(f"files.txt に無いページ: {p_}")
    for p_ in sorted(listed - pages_):
        sm_problems.append(f"files.txt にあるが存在しないページ: {p_}")
    with open("sitemap.xml", encoding="utf-8") as f:
        sm = f.read()
    blocks = re.findall(r"<url>(.*?)</url>", sm, re.S)
    in_sitemap = set()
    for b in blocks:
        m = re.search(r"<loc>([^<]+)</loc>", b)
        if not m:
            sm_problems.append("sitemap.xml に <loc> の無い <url> がある")
            continue
        loc = m.group(1)
        page = loc[len(SITE):] or "index.html"
        if page.startswith("events/"):
            continue   # 予定ごとのページは check 13（build_event_pages.py --check）が見る
        if page.startswith("qa/"):
            continue   # Q&A の1問ずつのページは check 13b（build_qa_pages.py --check）が見る
        if page.startswith("pubcom/"):
            continue   # パブコメの要約ページは check 32（build_pubcom_pages.py --check）が見る
        in_sitemap.add(page)
        links = dict(re.findall(r'hreflang="([^"]+)" href="([^"]+)"', b))
        for hl, code in HREFLANG.items():
            want = loc + ("?lang=" + code if code else "")
            if links.get(hl) != want:
                sm_problems.append(f"sitemap.xml {page}: hreflang={hl} が {links.get(hl)!r}（期待 {want}）")
        for hl in set(links) - set(HREFLANG):
            sm_problems.append(f"sitemap.xml {page}: 知らない hreflang={hl}")
    for p_ in sorted(pages_ - SITEMAP_EXCLUDE - in_sitemap):
        sm_problems.append(f"sitemap.xml に無いページ: {p_}")
    for p_ in sorted(in_sitemap - pages_):
        sm_problems.append(f"sitemap.xml にあるが存在しないページ: {p_}")
    for p_ in sorted(in_sitemap & SITEMAP_EXCLUDE):
        sm_problems.append(f"sitemap.xml に載せないページが載っている: {p_}")
    # 軽いサイトマップ sitemap.txt（URL だけ）は sitemap_txt.py が sitemap.xml から作る（2026-12-29）
    r = subprocess.run([sys.executable, ".github/scripts/sitemap_txt.py", "--check"], capture_output=True, text=True)
    if r.returncode != 0:
        sm_problems.append((r.stdout + r.stderr).strip())
    if sm_problems:
        for v in sm_problems:
            fail(f"sitemap / files.txt: {v}")
    else:
        ok("ページ ⇔ sitemap.xml ⇔ files.txt")

    # --- 13. 予定ごとの固有ページが schedule.html と一致（サイト全体を検査） ---
    # events/*.html・schedule.html の id とリンク・sitemap.xml の EVENTS ブロックは
    # build_event_pages.py が生成する。古いまま公開すると、変わった日時が検索結果に残る。
    r = subprocess.run([sys.executable, ".github/scripts/build_event_pages.py", "--check"],
                       capture_output=True, text=True)
    if r.returncode != 0:
        for line in (r.stdout + r.stderr).strip().splitlines()[:10]:
            fail(f"予定ページ: {line}")
    else:
        ok("予定ごとの固有ページは最新")

    # --- 13c. これまでの地域の催しの記録（サイト全体を検査。2026-12-14 ユーザー指示） ---
    # 終わった催しのページと記録は消さずに残す。記録・個別ページ・schedule.html の項目のどれかが消えたら落とす。
    r = subprocess.run([sys.executable, ".github/scripts/build_community_history.py", "--check"],
                       capture_output=True, text=True)
    if r.returncode != 0:
        for line in (r.stdout + r.stderr).strip().splitlines()[:10]:
            fail(f"地域の催しの記録: {line}")
    else:
        ok("これまでの地域の催しの記録は最新")

    # --- 13b. Q&A の1問ずつのページが辞書・もとのページと一致（サイト全体を検査） ---
    # qa/*.html・faq.html と bus.html の各問いのリンク・sitemap.xml の QA ブロックは
    # build_qa_pages.py が生成する（2026-11-14）。古いまま公開すると、直す前の答えが検索結果に残る。
    r = subprocess.run([sys.executable, ".github/scripts/build_qa_pages.py", "--check"],
                       capture_output=True, text=True)
    if r.returncode != 0:
        for line in (r.stdout + r.stderr).strip().splitlines()[:10]:
            fail(f"Q&A のページ: {line}")
    else:
        ok("Q&A の1問ずつのページは最新")

    # --- 32. パブリックコメント案件の要約ページ（サイト全体を検査。2026-12-06 ユーザー指示） ---
    # data/pubcom_summary/*.json は AI が書くので、形・【事実】の引用の実在・数字・表記を決定的に確かめ、
    # pubcom/*.html・sitemap.xml の PUBCOM ブロック・data/pubcom_summary_index.json が最新かを見る。
    for script, args, label in ((".github/scripts/check_pubcom_summary.py", [], "パブコメの要約"),
                                # 35. 結果の要約（2026-12-27）：根拠の引用・数・原文の写し・分け方の言い回し
                                (".github/scripts/check_pubcom_result.py", [], "パブコメの結果の要約"),
                                (".github/scripts/build_pubcom_pages.py", ["--check"], "パブコメの要約ページ")):
        r = subprocess.run([sys.executable, script] + args, capture_output=True, text=True)
        if r.returncode != 0:
            for line in [x for x in (r.stdout + r.stderr).strip().splitlines() if not x.startswith("OK")][:20]:
                fail(f"{label}: {line}")
        else:
            ok(f"{label}は合格")

    # --- 33. パブコメジェネレータの箇所の中身（サイト全体を検査。2026-12-12 ユーザー指示） ---
    # data/pubcom_gen/cases/*.json は意見文の【該当箇所】【理由】にそのまま入るので、原文・数字・ページの形・
    # 14言語のそろい・誘う言い方が無いことを決定的に確かめる。
    r = subprocess.run([sys.executable, ".github/scripts/check_pubcom_gen.py"], capture_output=True, text=True)
    if r.returncode != 0:
        for line in [x for x in (r.stdout + r.stderr).strip().splitlines() if not x.startswith("OK")][:20]:
            fail(f"パブコメジェネレータ: {line}")
    else:
        ok("パブコメジェネレータの箇所の中身は合格")

    # --- 36. これまでの意見募集の一覧（サイト全体を検査。2026-12-29 ユーザー指示） ---
    # data/pubcom_history.json（平成19年度からの全案件）が最新で、一度載せた案件が消えず、日付・人数・件数・
    # 出し方の内訳・訳のそろいに矛盾が無いか。build_pubcom_history.py --check。
    r = subprocess.run([sys.executable, ".github/scripts/build_pubcom_history.py", "--check"],
                       capture_output=True, text=True)
    if r.returncode != 0:
        for line in (r.stdout + r.stderr).strip().splitlines()[:20]:
            fail(f"これまでの意見募集: {line}")
    else:
        ok("これまでの意見募集の一覧は最新")

    # --- 37. パブコメの傾向（pubcom-trends.html）のデータ（サイト全体を検査。2026-12-29 ユーザー指示） ---
    # 結果のまとめと新聞・SNSの話題のデータに矛盾が無いか。話題のデータに見出し・URL・決めた媒体以外の名前が入っていないか。
    # 文の中の {n} が全言語でそろっているか。グラフが最新かどうか（日付で変わる）は site_lint.py と毎朝の生成が見る。
    r = subprocess.run([sys.executable, ".github/scripts/build_pubcom_trends.py", "--verify"],
                       capture_output=True, text=True)
    if r.returncode != 0:
        for line in (r.stdout + r.stderr).strip().splitlines()[-20:]:
            fail(f"パブコメの傾向: {line}")
    else:
        ok("パブコメの傾向のデータは合格")

    # --- 38. 「最近の動き」と「言葉のメモ」（サイト全体を検査。2026-12-30 ユーザー指示） ---
    # 出典が使ってよい所だけか（公的機関・公式発表・許可した新聞と専門メディア。市の記事と PDF は不可）、報道だけが根拠の話題は
    # 「〜と報じられています」の書き方か、長さ・言葉づかい、台帳とページの一致。build_trends.py --check。
    r = subprocess.run([sys.executable, ".github/scripts/build_trends.py", "--check"], capture_output=True, text=True)
    if r.returncode != 0:
        for line in (r.stdout + r.stderr).strip().splitlines()[-20:]:
            fail(f"最近の動き: {line}")
    else:
        ok("「最近の動き」と「言葉のメモ」は合格")

    # --- 34. パブコメの「東部のいま」と「ほかの市の実例」の一覧（サイト全体を検査。2026-12-13 ユーザー指示） ---
    # どの案件でも使い回す確かめ済みの事実。原文の実在・数字・公式ページだけ・14言語・「小牧との違い」を決定的に確かめる。
    r = subprocess.run([sys.executable, ".github/scripts/check_pubcom_examples.py"], capture_output=True, text=True)
    if r.returncode != 0:
        for line in [x for x in (r.stdout + r.stderr).strip().splitlines() if not x.startswith("OK")][:20]:
            fail(f"パブコメの実例: {line}")
    else:
        ok("パブコメの東部のいま・ほかの市の実例は合格")

    # --- 14. Atom フィード（feed.xml）が最新（サイト全体を検査） ---
    # build_feed.py がデータと更新履歴から決定的に作る。更新履歴を手で足したら作り直すこと。
    r = subprocess.run([sys.executable, ".github/scripts/build_feed.py", "--check"],
                       capture_output=True, text=True)
    if r.returncode != 0:
        fail("feed.xml: " + (r.stdout + r.stderr).strip().splitlines()[0])
    else:
        ok("Atom フィード（feed.xml）は最新")

    # --- 14b. 近隣他地区（小牧市のほかの地区）の一覧が最新（2026-11-07） ---
    r = subprocess.run([sys.executable, ".github/scripts/build_nearby_komaki.py", "--check"],
                       capture_output=True, text=True)
    if r.returncode != 0:
        fail("data/nearby_komaki.json: " + (r.stdout + r.stderr).strip().splitlines()[0])
    else:
        ok("近隣他地区（小牧市）の一覧は最新")

    # --- 25. 購読カレンダー（calendar.<言語>.ics）が最新（2026-11-07） ---
    r = subprocess.run([sys.executable, ".github/scripts/build_calendar.py", "--check"],
                       capture_output=True, text=True)
    if r.returncode != 0:
        fail("calendar.*.ics: " + (r.stdout + r.stderr).strip().splitlines()[0])
    else:
        ok("購読カレンダーは最新")

    # --- 15. トップ以外の各ページの問い合わせ先に、市・県・国がそれぞれ1件以上（サイト全体を検査） ---
    # 2026-10-11 ユーザー指示。data/contacts.json の shown_in を正として、ページごとに
    # （図書館＝level "library" も「図書館で調べる」として各ページに要る。同日指示）
    # 市（city）・県（pref）・国（nat / mext）がそろっているか、載せたはずの番号が本当に
    # そのページにあるかを見る。ページを足したら contacts.json にも登録すること。
    CONTACT_PAGES = sorted(p for p in glob.glob("*.html") if p not in ("index.html", "site.html", "quiz.html", "shinooka.html", "voices.html", "404.html"))  # site.html はサイト自体の説明（2026-10-30）
    with open("data/contacts.json", encoding="utf-8") as f:
        _contacts = json.load(f)["contacts"]
    ct_problems = []
    for page in CONTACT_PAGES:
        with open(page, encoding="utf-8") as f:
            h = f.read()
        levels = set()
        for c in _contacts:
            if page not in c.get("shown_in", []):
                continue
            lv = {"mext": "nat"}.get(c["level"], c["level"])
            levels.add(lv)
            tel = c.get("tel", "")
            if tel and tel not in h and tel.replace("-", "") not in h:
                ct_problems.append(f"{page}: {c['id']} の番号 {tel} がページに無い（shown_in と食い違い）")
        for need, ja in (("city", "市"), ("pref", "県"), ("nat", "国"), ("library", "図書館")):
            if need not in levels:
                ct_problems.append(f"{page}: 問い合わせ先に{ja}の部署が無い")
    if ct_problems:
        for v in ct_problems:
            fail(f"問い合わせ先: {v}")
    else:
        ok("各ページの問い合わせ先に市・県・国・図書館")

    # --- 16. ウェブアプリ化（2026-10-17）：マニフェスト・アイコンのリンクと service worker（サイト全体を検査） ---
    # 全ページ（予定ページ・voices・404 を含む）がマニフェストとアイコンを指していること、
    # マニフェストが辞書から作り直されていること、sw.js が同じオリジンだけを扱い
    # network-first（ネットを先に取り、つながらないときだけキャッシュ）のままであること。
    app_problems = []
    for page in sorted(glob.glob("*.html") + glob.glob("events/*.html") + glob.glob("qa/*.html")):
        with open(page, encoding="utf-8") as f:
            head = f.read().split("</head>", 1)[0]
        for need in ('rel="manifest" href="manifest.ja.webmanifest"', 'rel="apple-touch-icon"', 'name="theme-color"'):
            if need not in head:
                app_problems.append(f"{page}: <head> に {need} がない")
    for icon in ("img/icon-192.png", "img/icon-512.png", "img/icon-maskable-512.png", "img/icon-180.png"):
        if not os.path.exists(icon):
            app_problems.append(f"{icon} がない")
    r = subprocess.run([sys.executable, ".github/scripts/build_manifest.py", "--check"],
                       capture_output=True, text=True)
    if r.returncode != 0:
        app_problems.append("マニフェストが古い（build_manifest.py を実行）: " + (r.stdout + r.stderr).strip()[:120])
    try:
        with open("sw.js", encoding="utf-8") as f:
            sw = f.read()
        if "url.origin !== self.location.origin" not in sw:
            app_problems.append("sw.js: 外部オリジンを除く判定（url.origin !== self.location.origin）がない")
        if not re.search(r"respondWith\(\s*fetch\(req\)", sw):
            app_problems.append("sw.js: network-first（respondWith(fetch(req)…)）になっていない")
    except FileNotFoundError:
        app_problems.append("sw.js がない")
    if app_problems:
        for v in app_problems:
            fail(f"ウェブアプリ化: {v}")
    else:
        ok("ウェブアプリ化（マニフェスト・アイコン・service worker）")

    # --- 17. 東部地域の0〜17歳（当サイトの推定）（サイト全体を検査） ---
    # 2026-10-22 ユーザー指示。data/child_estimate.json は build_child_estimate.py が
    # data/official_pages/population/ から決定的に作る。--check は「古い」に加えて、
    # 1日の動きが 0.1 人未満（小数第1位が変わらない日が出る）になった係数も落とす。
    # 材料の取得元は市の人口統計（市民窓口課）の配下だけ。
    r = subprocess.run([sys.executable, ".github/scripts/build_child_estimate.py", "--check"],
                       capture_output=True, text=True)
    child_problems = []
    if r.returncode != 0:
        child_problems.append((r.stdout + r.stderr).strip().splitlines()[-1])
    pop_dir = "data/official_pages/population"
    pop_base = "https://www.city.komaki.aichi.jp/admin/soshiki/fukushi/shimin/3/2/1/"
    for name in sorted(os.listdir(pop_dir)) if os.path.isdir(pop_dir) else []:
        with open(os.path.join(pop_dir, name), encoding="utf-8") as f:
            head = f.read().split("\n---", 1)[0]
        m = re.search(r"^掲載ページ: (\S+)", head, re.M)
        if not m or not m.group(1).startswith(pop_base):
            child_problems.append(f"{name}: 掲載ページが市の人口統計の配下でない")
    with open("index.html", encoding="utf-8") as f:
        if 'id="child-estimate"' not in f.read():
            child_problems.append("index.html に #child-estimate がない")
    if child_problems:
        for v in child_problems:
            fail(f"子どもの数の推定: {v}")
    else:
        ok("東部地域の0〜17歳の推定（child_estimate.json）は最新")

    # --- 18. 訳語のゆれ（サイト全体を検査） ---
    # 2026-10-23 ユーザー決定。英語で Tokadai East と Tokadai Higashi が混ざると、同じ学校だと
    # 読めない。使わない表記は data/term_rules.json に置き、辞書・見出しの訳・予定の名前・
    # 地域の取組のどこに出ても落とす（照合は term_rules.py。headline_i18n.py apply も同じ規則）。
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import term_rules
    term_found = term_rules.check_site()
    if term_found:
        for v in term_found[:30]:
            fail(f"訳語のゆれ: {v}")
        if len(term_found) > 30:
            fail(f"訳語のゆれ: ほか {len(term_found) - 30}件")
    else:
        ok("訳語のゆれなし（data/term_rules.json）")

    # --- 24. 目次の下のリンクカードの飛び先が実在する（2026-11-07 ユーザー指示） ---
    # ページを更新したら .ill-steps（review は .rev-steps）のカードも見直す決まり。消した・移した節を
    # 指したままのカードを止める。他ページへのリンク（analysis.html#rev-gaps など）はそのページで確かめる。
    def _ids(path):
        try:
            with open(path, encoding="utf-8") as f:
                return set(re.findall(r'\bid="([^"]+)"', f.read()))
        except OSError:
            return set()
    card_bad = []
    for page in sorted(glob.glob("*.html") + glob.glob("pubcom/*.html")):
        with open(page, encoding="utf-8") as f:
            html = f.read()
        for blk in re.findall(r'<ol class="(?:ill|rev)-steps"[^>]*>(.*?)</ol>', html, re.DOTALL):
            for href in re.findall(r'href="([^"]*#[^"]+)"', blk):
                target, frag = href.split("#", 1)
                tpage = target or page   # 要約ページは <base> があるので、他ページへのリンクはルートから
                if frag not in _ids(tpage):
                    card_bad.append(f"{page}: カード {href} の飛び先が {tpage} に無い")
    if card_bad:
        for v in card_bad[:20]:
            fail(f"リンクカード: {v}")
    else:
        ok("目次の下のリンクカードの飛び先はすべて実在")

    # --- 21. 検証と提案の2ページのつながり ---
    # 2026-10-31 ユーザー指示。review.html（要点）の核心20項目は「くわしく →」で analysis.html の
    # 根拠のカードへ降り、analysis.html の札（js/main.js の REVIEW LINKS）で要点へ戻る。
    # 対応表は REVIEW LINKS の1か所なので、id の付け替えやカードの削除で片道になっていないかを見る。
    try:
        rv_html = open("review.html", encoding="utf-8").read()
        an_html = open("analysis.html", encoding="utf-8").read()
        main_js = open("js/main.js", encoding="utf-8").read()
        an_ids = set(re.findall(r'\bid="([\w-]+)"', an_html))
        rv_ids = set(re.findall(r'\bid="([\w-]+)"', rv_html))
        m = re.search(r"var LINKS = (\{.*?\});", main_js, re.S)
        links = json.loads(m.group(1)) if m else {}
        bad21 = []
        if not links:
            bad21.append("js/main.js に REVIEW LINKS の LINKS が見つからない")
        more = dict(re.findall(r'<a href="analysis\.html#([\w-]+)" data-rev-from="(c[vp]\d+)"', rv_html))
        more = {v: k for k, v in more.items()}
        # 検証10項目・提案15項目（2026-10-31 に既存校のレガシーの提案 cp11〜cp15 を追加）
        for kind, last in (("cv", 10), ("cp", 15)):
            for n in range(1, last + 1):
                core = f"{kind}{n}"
                if f"rev-{core}" not in rv_ids:
                    bad21.append(f"review.html に #rev-{core} がない")
                if core not in links:
                    bad21.append(f"REVIEW LINKS に {core} がない")
                    continue
                if core not in more:
                    bad21.append(f"review.html の {core} に「くわしく →」がない")
                elif links[core][0] != more[core]:
                    bad21.append(f"{core}: 「くわしく →」の飛び先 #{more[core]} が REVIEW LINKS の先頭 #{links[core][0]} と違う")
        for core, ids in links.items():
            for i in ids:
                if i not in an_ids:
                    bad21.append(f"REVIEW LINKS の {core} → #{i} が analysis.html にない")
        for a in re.findall(r'href="analysis\.html#([\w-]+)"', rv_html):
            if a not in an_ids:
                bad21.append(f"review.html のリンク先 analysis.html#{a} がない")
        for a in re.findall(r'href="review\.html#([\w-]+)"', an_html):
            if a not in rv_ids:
                bad21.append(f"analysis.html のリンク先 review.html#{a} がない")
        if bad21:
            for b in bad21[:20]:
                fail(f"検証と提案のつながり: {b}")
        else:
            ok(f"検証と提案の2ページのつながり（核心25項目・根拠{sum(len(v) for v in links.values())}件）")
    except OSError as e:
        fail(f"検証と提案のつながりを確かめられない: {e}")

    # --- 26. 更新履歴の link の飛び先が実在する（2026-11-10 ユーザー指示） ---
    # 本文がそのコーナーへのリンクになるので、消えた節を指したままにしない。
    # 実行時に付く id（Q&A の faq-qN など、目次の toc-<キー>）は、元になる辞書キーがページにあれば可。
    try:
        bad26 = []
        cache = {}
        for it in json.load(open("data/site-updates.json", encoding="utf-8")).get("updates", []):
            link = it.get("link")
            if link is None:
                continue
            m = re.fullmatch(r"((?:pubcom/\d+|[a-z0-9-]+)\.html)(?:#([A-Za-z0-9_-]+))?", str(link))
            if not m or not os.path.exists(m.group(1)):
                bad26.append(f"{it.get('date')} {link!r}: サイト内のページではない"); continue
            frag = m.group(2)
            if not frag:
                continue
            html = cache.setdefault(m.group(1), open(m.group(1), encoding="utf-8").read())
            if f'id="{frag}"' in html:
                continue
            key = None
            mm = re.fullmatch(r"((?:bus-|comm-)?faq)-q(\d+)", frag)
            if mm:
                key = mm.group(1).replace("-", "_") + "_q" + mm.group(2)
            elif frag.startswith("toc-"):
                key = frag[4:]
            if key:
                tag = re.search(r'<[^>]*data-i18n(?:-html)?="%s"[^>]*>' % re.escape(key), html)
                # 目次の toc-<キー> は、見出しに id が無いときだけ付く（id があればそちらが飛び先）
                if tag and not (frag.startswith("toc-") and re.search(r'\sid="', tag.group(0))):
                    continue
            bad26.append(f"{it.get('date')} {link}: 飛び先がページに無い")
        for b in bad26:
            fail(f"更新履歴の link: {b}")
        if not bad26:
            ok("更新履歴の link の飛び先はすべて実在")
    except Exception as e:
        fail(f"更新履歴の link を確かめられない: {e}")

    # --- 28・29. 辞書に無いキー／サイト内リンクの切れ（2026-11-11） ---
    # 週1回の点検（site_lint.py）のうち、壊れると読者に見える2つだけはここで止める。
    # 28：HTML の data-i18n* が指すキーが ja.json に無い（その要素は HTML の初期値のまま、どの言語でも訳されない）。
    # 29：*.html と辞書の値にあるサイト内リンク（page.html#id・#id）の飛び先が無い。
    #     実行時に付く id（faq-qN・toc-<キー>）と、MOVED ANCHORS が受ける古いアンカーは認める。
    try:
        import site_lint
        bad28 = site_lint.missing_keys()
        for b in bad28[:20]:
            fail(f"辞書に無いキー: {b}")
        if not bad28:
            ok("HTML の data-i18n のキーはすべて辞書にある")
        bad29 = site_lint.broken_links()
        for b in bad29[:20]:
            fail(f"サイト内リンク切れ: {b}")
        if len(bad29) > 20:
            fail(f"サイト内リンク切れ: ほか {len(bad29) - 20}件")
        if not bad29:
            ok("サイト内リンクの飛び先はすべて実在")
    except Exception as e:
        fail(f"辞書のキー・サイト内リンクを確かめられない: {e}")

    # --- 22. 更新履歴への追加（2026-11-04 ユーザー指示） ---
    # 自動反映の起案AIは、読者が気づく変更なら data/site-updates.json の先頭に1行足してよい。
    # 既存の行（手で書いた履歴と、build_*.py が足す auto_key の行）は1文字も変えさせない。
    if "data/site-updates.json" in changed:
        try:
            cur = json.load(open("data/site-updates.json", encoding="utf-8"))["updates"]
            try:
                prev = json.loads(subprocess.check_output(
                    ["git", "show", "HEAD:data/site-updates.json"], text=True))["updates"]
            except subprocess.CalledProcessError:
                prev = []
            k = len(cur) - len(prev)
            bad22 = []
            # 2026-12-18 から更新履歴は14言語。en 以外の訳（pt … th）は i18n_job.py が既存の行にも足すので、
            # 比べるときは訳を除く。訳そのものは下でまとめて検査する。
            TR22 = ("pt", "vi", "tl", "es", "zh", "id", "ko", "ne", "tr", "my", "ur", "th")
            base22 = lambda rows: [{kk: vv for kk, vv in r.items() if kk not in TR22} if isinstance(r, dict) else r for r in rows]
            for it in cur:
                for lang in TR22:
                    v = it.get(lang) if isinstance(it, dict) else None
                    if v is not None and (not isinstance(v, str) or re.search(r"[<>]|https?:|\n", v)):
                        bad22.append(f"{lang} にタグ・URL・改行は書けない: {v!r}"[:160])
            if k < 0 or base22(cur[k:]) != base22(prev):
                bad22.append("既存の行が書き換え・削除・並べ替えされている（先頭に足すことだけができる）")
            elif k > 2:
                bad22.append(f"一度に足せるのは2行まで（{k}行）")
            else:
                import term_rules
                rules = term_rules.load_rules()
                today = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=9))).date()
                for it in cur[:k]:
                    # 要約ページの作成（--pubcom-summary）では build_pubcom_pages.py が auto_key つきの1行を足す
                    keys22 = {"date", "type", "ja", "en", "link"} | set(TR22) | ({"auto_key"} if PUBCOM_MODE or SHOPS_MODE else set())
                    if not isinstance(it, dict) or set(it) - keys22:
                        bad22.append(f"使えるのは {' / '.join(sorted(keys22))} だけ: {it!r}"[:160]); continue
                    if SHOPS_MODE:
                        if it.get("auto_key") != f"shops:{it.get('date')}" or it.get("link") != "shops.html#find":
                            bad22.append(f"お店の自動点検が足せるのは auto_key が shops:<日付> の行だけ: {it!r}"[:160])
                    elif "auto_key" in it and not re.fullmatch(r"pubcom-(?:summary|result):\d+", str(it["auto_key"])):
                        bad22.append(f"auto_key は pubcom-summary:<ID> / pubcom-result:<ID> だけ: {it['auto_key']!r}")
                    if "link" in it and not re.fullmatch(r"(?:pubcom/\d+|[a-z0-9-]+)\.html(#[A-Za-z0-9_-]+)?", str(it["link"])):
                        bad22.append(f"link はサイト内の「ページ.html(#id)」だけ: {it['link']!r}"[:160])
                    try:
                        d = datetime.date.fromisoformat(it.get("date", ""))
                    except (TypeError, ValueError):
                        bad22.append(f"date が YYYY-MM-DD でない: {it.get('date')!r}"); continue
                    if abs((d - today).days) > 3:
                        bad22.append(f"date が今日（{today}）から離れている: {d}")
                    if it.get("type") not in ("content", "feature", "fix"):
                        bad22.append(f"type が不正: {it.get('type')!r}")
                    ja = it.get("ja")
                    if not isinstance(ja, str) or not ja.strip():
                        bad22.append("ja が空"); continue
                    if len(ja) > 45:
                        bad22.append(f"ja が45字を超える（{len(ja)}字）: {ja}")
                    if ja.endswith("。") or "しました" in ja:
                        bad22.append(f"ja は体言止めの一行にする: {ja}")
                    if "廃止" in ja:
                        bad22.append(f"廃止は更新履歴に載せない: {ja}")
                    for lang in ("ja", "en"):
                        v = it.get(lang)
                        if v is None:
                            continue
                        if not isinstance(v, str) or re.search(r"[<>]|https?:|\n", v):
                            bad22.append(f"{lang} にタグ・URL・改行は書けない: {v!r}"[:160])
                        elif lang == "en":
                            for r, hit in term_rules.violations("en", v, rules):
                                bad22.append(f"en の訳語のゆれ「{hit}」→ {r['use']}")
            for b in bad22:
                fail(f"site-updates.json: {b}")
            if not bad22:
                ok(f"更新履歴への追加（{max(k, 0)}行）")
        except Exception as e:
            fail(f"site-updates.json を確かめられない: {e}")

    # --- 7. 出典実在チェック ---
    if PUBCOM_MODE:
        # 要約の【事実】の引用は check 32（check_pubcom_summary.py）が資料の本文と照らした
        summaries = [p for p in changed if re.fullmatch(r"data/pubcom_(?:summary|result)/\d+\.json", p)]
        if not summaries:
            fail("要約の作成なのに data/pubcom_summary/<ID>.json・data/pubcom_result/<ID>.json の変更が無い")
        else:
            ok(f"出典は check 32・35 で確認済み（{', '.join(summaries)}）")
    elif PUBCOM_GEN_MODE:
        cases = [p for p in changed if re.fullmatch(r"data/pubcom_gen/cases/\d+\.json", p)]
        if not cases:
            fail("箇所の中身の作成なのに data/pubcom_gen/cases/<ID>.json の変更が無い")
        else:
            ok(f"出典は check 33 で確認済み（{', '.join(cases)}）")
    elif TREND_MODE:
        check_trend_diff(changed)
    elif SHOPS_MODE:
        check_shops_diff(changed)
    elif FOLLOWUP_MODE:
        if "data/followups.json" not in changed:
            fail("「その後」の更新なのに data/followups.json の変更が無い")
        r7 = subprocess.run([sys.executable, ".github/scripts/build_live.py", "--check"], capture_output=True, text=True)
        if r7.returncode:
            fail("「その後」の根拠・数字・ページの一致: " + (r7.stdout + r7.stderr)[-600:])
        else:
            ok("「その後」の根拠の一節と数字が、公式資料の本文にある")
    elif not os.path.exists(EVIDENCE):
        fail(f"{EVIDENCE} がない（変更には出典が必須）")
    else:
        try:
            with open(EVIDENCE, encoding="utf-8") as f:
                evidence = json.load(f)
        except Exception as e:
            fail(f"{EVIDENCE} が JSON として不正: {e}")
            evidence = []

        by_file = {}
        for e in evidence:
            by_file.setdefault(e.get("file", ""), []).append(e)

        for p in changed:
            if ALLOWED_GENERATED.match(p):
                continue  # 生成物。出典は生成元の data/i18n/*.json 側で検証済み
            if p not in by_file:
                fail(f"{p} の変更に evidence.json のエントリがない")

        snap_cache = {}
        for e in evidence:
            quotes = e.get("quotes", [])
            if not quotes:
                fail(f"evidence: {e.get('file')} に引用（quotes）がない")
            for q in quotes:
                snap = q.get("snapshot", "")
                text = q.get("text", "")
                # ../ で外へ出て、AI が自分で書いた辞書を「出典」にできないよう、実際の場所で見る
                base = os.path.realpath("data/official_pages")
                real = os.path.realpath(snap) if isinstance(snap, str) and snap else ""
                if (not isinstance(snap, str) or not snap.startswith("data/official_pages/")
                        or not real.startswith(base + os.sep) or not os.path.isfile(real)):
                    fail(f"evidence: スナップショットが存在しない: {snap}")
                    continue
                if not isinstance(text, str):
                    fail(f"evidence: 引用が文字列でない: {text!r}")
                    continue
                # 長さは空白を除いてから測る（空白だけの引用は normalize で空になり、どこにでも「実在」した）
                if len(normalize(text)) < MIN_QUOTE_LEN:
                    fail(f"evidence: 引用が短すぎる（{MIN_QUOTE_LEN}文字以上必須）: {text!r}")
                    continue
                if snap not in snap_cache:
                    with open(snap, encoding="utf-8") as f:
                        snap_cache[snap] = normalize(f.read())
                if normalize(text) not in snap_cache[snap]:
                    fail(f"evidence: 引用が {snap} に実在しない（創作の疑い）: {text[:60]!r}")
        if not fails:
            ok(f"出典実在チェック（{sum(len(e.get('quotes', [])) for e in evidence)}引用）")

    # --- 結果 ---
    if fails:
        print(f"\n不合格: {len(fails)}件の問題")
        sys.exit(1)
    print("\n全ゲート合格")
    sys.exit(0)


if __name__ == "__main__":
    main()
