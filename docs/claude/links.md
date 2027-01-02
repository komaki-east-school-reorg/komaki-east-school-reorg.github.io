# 許可する外部リンクの詳細

> `CLAUDE.md` から移した詳細（2026-11-28）。この作業をするときに読む。要点と禁止事項は `CLAUDE.md` にある。

**1. Illegal external links** — exactly **thirty-eight** city URLs are permitted: five index pages, plus article pages that the user explicitly allowed (2026-09-27, 2026-10-26, 2026-10-31, 2026-11-15, 2026-11-22; 29 of them are legacy-card sources, listed under the table and at the end of this file). The authoritative list is `PERMITTED_LINKS` in `auto_gates.py`; the grep below shows only the first fourteen, so rely on check 6 for the rest. No PDF direct links, no other article subpages.

| Permitted URL | Used by |
|---|---|
| `.../kyoiku/kyouikusoumu/303/index.html` | school reorganization (Education General Affairs Div.) — site-wide |
| `.../kenkouikigai/sasaeai/3/3_2/index.html` | community councils (Mutual Support Div.) — `community.html` only |
| `.../toubumachidukuri/tobumachidukurisingikai/index.html` | eastern-district development (Eastern District Office) — the 出典 line of the 地域の取組 corner, built in `js/main.js` (added 2026-09-13 on the user's say-so) |
| `.../tobumachidukurisingikai/toubumatidukurinyu-su/purattofo-mu/38222.html` | 東部まちづくりプラットフォームの説明 — `community.html` `#platform` **only** (added 2026-09-27 on the user's instruction; the one article page allowed). The same block links the city's registration form `logoform.jp/form/uSYk/80018`, also `community.html` only. Both are pinned by `CITY_PAGE_ONLY` / `PERMITTED_FORM_LINKS` in `auto_gates.py` |
| `.../toshiseisakubu/toshikeikaku/1/index.html` | city planning (Urban Planning Division) — the 出典 line of the 都市計画の動き（東部地域） corner on `community.html#toshikeikaku` (review.html → analysis.html on 2026-10-31 → community.html on 2026-11-07), built in `js/main.js` (added 2026-10-17 on the user's say-so; confined to `community.html` / `js/main.js` by `CITY_PAGE_ONLY`). Matched with its `index.html` suffix, so the lower indexes and article pages under it stay forbidden |
| `.../shisei/shisei/2/index.html` | public comments (パブリックコメント) — the 出典 line of the パブリックコメント（意見募集） corner on `community.html#pubcom` (moved from `council.html` on 2026-12-28), built in `js/main.js` PUBCOM (added 2026-12-02 on the user's instruction; confined to `community.html` / `js/main.js` by `CITY_PAGE_ONLY`). The year indexes and case pages under it are reached only by the auto-list title links in `data/pubcom.json` (`official_links.py`) |
| `.../shigikai/index.html` | Komaki City Council top page — `council.html` only, in the 市議会の公式ページ line under the 出典 box (added 2026-10-26 on the user's instruction; `CITY_PAGE_ONLY`). The pages under it (会議録, PDFs) stay forbidden |
| `.../shigikai/houkoku/43556.html` | 市議会だより (the council newsletter page) — `council.html` only, same line (added 2026-10-26 on the user's instruction; `CITY_PAGE_ONLY`). The newsletter PDFs it lists stay forbidden |
| `.../admin/soshiki/gikai/giji/2/3/53112.html` | December 2026 bills and results — `council.html` only (added 2026-12-29, approved plan) |
| `.../admin/soshiki/gikai/giji/2/9/1/30463.html` | notices of general questions — `council.html` only (added 2026-12-29, approved plan) |
| `.../admin/soshiki/kyoiku/kyouikusoumu/1/4/1_1/17640.html` | Board of Education annual review — `council.html` only (added 2026-12-29, approved plan) |
| `.../shigikai/kaigiroku/11619.html` | preliminary meeting record — `council.html` only (added 2026-12-29, approved plan) |
| `.../shigikai/bouchou/index.html` | watching a meeting — `council.html` only (added 2026-12-29, approved plan) |
| `.../admin/soshiki/gikai/giji/2/6/4530.html` | how petitions work — `council.html` only (added 2026-12-29, approved plan) |
| `.../admin/soshiki/kenkouikigai/bunkasports/sisetuunnei/39306.html` | places to practice / how to spread the word — `clubs.html` only (added 2026-12-29, approved plan) |
| `.../admin/soshiki/kenkouikigai/bunkasports/sisetuunnei/41792.html` | places to practice / how to spread the word — `clubs.html` only (added 2026-12-29, approved plan) |
| `.../admin/soshiki/tobu/kouminnkan/2/1/9575.html` | places to practice / how to spread the word — `clubs.html` only (added 2026-12-29, approved plan) |
| `.../admin/soshiki/kenkouikigai/bunkasports/sisetuunnei/2_1/3/19963.html` | places to practice / how to spread the word — `clubs.html` only (added 2026-12-29, approved plan) |
| `.../admin/soshiki/toshiseisakubu/kouen/1/8/1/32711.html` | places to practice / how to spread the word — `clubs.html` only (added 2026-12-29, approved plan) |
| `.../admin/soshiki/kenkouikigai/bunkasports/sisetuunnei/2_1/3/3495.html` | places to practice / how to spread the word — `clubs.html` only (added 2026-12-29, approved plan) |
| `.../admin/soshiki/toshiseisakubu/kouen/1/8/1/34249.html` | places to practice / how to spread the word — `clubs.html` only (added 2026-12-29, approved plan) |
| `.../admin/soshiki/toshiseisakubu/kouen/1/2/1/8699.html` | places to practice / how to spread the word — `clubs.html` only (added 2026-12-29, approved plan) |
| `.../admin/soshiki/fumei/2/4901.html` | places to practice / how to spread the word — `clubs.html` only (added 2026-12-29, approved plan) |
| `.../admin/soshiki/kenkouikigai/sasaeai/3/3/2/9201.html` | places to practice / how to spread the word — `clubs.html` only (added 2026-12-29, approved plan) |
| `.../admin/soshiki/tobu/kouminnkan/2/1/10295.html` | places to practice / how to spread the word — `clubs.html` only (added 2026-12-29, approved plan) |
| `.../admin/soshiki/kenkouikigai/sasaeai/3/3/terrace/29297.html` | places to practice / how to spread the word — `clubs.html` only (added 2026-12-29, approved plan) |
| `.../admin/soshiki/toshiseisakubu/toubumachidukuri/tobumachidukurisingikai/toubumatidukurinyu-su/51854.html` | local groups / partnership program — `community.html` only (added 2026-12-29, user's instruction) |
| `.../admin/soshiki/toshiseisakubu/toubumachidukuri/tobumachidukurisingikai/toubutiikimatidukuripa-tona-shippuseido/45556.html` | local groups / partnership program — `community.html` only (added 2026-12-29, user's instruction) |
| `.../admin/soshiki/kenkouikigai/sasaeai/3/3/1/52805.html` | citizens' deliberation meeting — `faq.html#listen` only (added 2026-12-29) |
| `.../admin/soshiki/shicokoshitsu/kouhou/2/kouchou/31673.html` | how to send opinions to the city — `faq.html#kids-voice` only (added 2026-12-29) |
| `.../kyoiku/bunkazai/52305.html` | こまき歴史発見館 (the city's history museum on Lapio 4F, Cultural Properties Division) — `history.html` (#legacy; moved from community.html on 2026-12-29) and `analysis.html` (#rev-legacy) only, linked from the museum's name in the 大山廃寺 / 古窯 cards and proposal 8 (added 2026-10-31 on the user's instruction; `CITY_PAGE_ONLY`) |
| `.../shisei/jyohokokai/kaigikoukai/4/53024.html` | 令和8年度第3回 東部まちづくり審議会の会議資料のページ — `community.html` `#tobu-kousou` の出典行 **only** (added 2026-11-15 on the user's instruction; `CITY_PAGE_ONLY`). The PDFs attached to it stay forbidden |
| `.../soshiki/kyoiku/kyouikusoumu/303/shinooka_gsaihen/51199.html` | 「篠岡地区学校再編計画【こども版】」のページ — `about.html#kids-plan` **only** (added 2026-12-27 with the user's permission; `CITY_PAGE_ONLY`). The two PDFs on it (小学生向け / 中学生向け) are not linked directly |
| `.../soshiki/shicokoshitsu/kouhou/media/9/2/2881.html` | 市の歩み（2010年代）— `pubcom-trends.html` の「中央図書館のその後」の出典 **only** (added 2026-12-29 with the user's approval of the plan; `CITY_PAGE_ONLY`) |
| `.../soshiki/soumu/soumu/1/1_1/5369.html` | 住民投票条例の制定請求の経過 — 同上 |

**お店のページ（`shops.html` だけ。2026-12-30 ユーザー決定）**：`data/shops.json` の `web`（店か会社の公式ページ。口コミ・予約・地図・SNS のサイトは不可）と、商品券の案内 `https://komaki-navi.jp/premium/about/`、移動スーパーの紹介（愛知県）`https://www.pref.aichi.jp/soshiki/shogyo/katsudotaisho2024-komaki.html`（2027-01-02）。`auto_gates.py` は `LISTED_URLS` で台帳にある URL だけを許す — ほかの文書に1件ずつ書き足さなくてよい。

**「最近の動き」と「言葉のメモ」（2026-12-30 ユーザー決定）**：`data/trends.json` の `src` にある URL だけを、その話題を載せるページの中だけで許す。公的機関・公式発表・`hosts.press` の媒体の HTML のページだけ（PDF・SNS・個人ブログ・まとめサイト・AI の読み取りを断っている媒体は不可）。検査は check 38。

**地域のレガシーのカードの出典（2026-11-22 ユーザー指示、history.html だけ（2026-12-29 に community.html から節ごと移した））：市の4ページ shiteibunkazai/1/9109.html・shiteibunkazai/4/9128.html・sisetuunnei/2_1/3492.html・dragons/51869.html と、komakici.jp・dragons.jp・www.kashiwabara.co.jp・www.blue-style.com・komaki2.jp の各1〜2ページ（`LEGACY_SOURCES`）。PDF へは今までどおり直リンクしない。**

```bash
grep -rn "city\.komaki\.aichi\.jp" *.html js/*.js \
  | grep -v -e "303/index\.html" -e "sasaeai/3/3_2/index\.html" \
           -e "tobumachidukurisingikai/index\.html" -e "purattofo-mu/38222\.html" \
           -e "toshikeikaku/1/index\.html" -e "jp/shigikai/index\.html" \
           -e "shigikai/houkoku/43556\.html" -e "gikai/giji/2/3/53112\.html" -e "gikai/giji/2/9/1/30463\.html" -e "1/4/1_1/17640\.html" -e "shigikai/kaigiroku/11619\.html" -e "shigikai/bouchou/index\.html" -e "gikai/giji/2/6/4530\.html" -e "kyoiku/bunkazai/52305\.html" \
           -e "kaigikoukai/4/53024\.html" -e "shinooka_gsaihen/51199\.html" \
           -e "shiteibunkazai/1/9109\.html" \
           -e "shiteibunkazai/4/9128\.html" -e "sisetuunnei/2_1/3492\.html" -e "dragons/51869\.html"
# Any output = violation. Replace with one of the permitted URLs.
```

The same URLs are encoded in `PERMITTED_LINKS` (and `CITY_PATHS`) in `.github/scripts/auto_gates.py` — keep them in sync. The third one is matched with its `index.html` suffix on purpose, so the pages **under** it (`.../tobumachidukurisingikai/34277.html`, `.../toubumatidukurinyu-su/index.html`) stay forbidden. Adding another requires updating this file, `CONTRIBUTING.txt` rule 1, `README.md`, and that gate together.

**Headline links in the automatic lists (2026-11-27, user's instruction).** The headings of the 地域協議会のイベント, 東部まちづくりの動き, 都市計画の動き（東部地域）, パブリックコメント (community.html, 2026-12-02), 小牧市のほかの地区 and 春日井市 lists link straight to the official page each item came from — **only `.html` pages under** `…/kenkouikigai/sasaeai/3/3_2/` (`data/community_events.json`), `…/toubumachidukuri/tobumachidukurisingikai/` (`data/tobu_actions.json`), `…/toshiseisakubu/toshikeikaku/1/` (`data/toshikeikaku_east.json`), `…/admin/shisei/shisei/2/` (`data/pubcom.json` and, since 2026-12-29, `data/pubcom_history.json`), `…/kyoiku/kyouikusoumu/303/719/` (`data/nearby_komaki.json`) and Kasugai's `/kosodate/kyouiku/school/1009208/` (`data/kasugai_reorg.json`); never a PDF. The URL lives **only in the generated JSON's `url`** (the generators read it from line 1 of the snapshot — no extra HTTP), never in HTML, a dictionary or `js/main.js`, which draws it through `window.KomakiTitleLink()`. The scope is one table, `ARTICLE_SCOPES` in `.github/scripts/official_links.py`, used by the generators (`article_url()`) and by `auto_gates.py` check 6b. **The public-comment summary pages `pubcom/<ID>.html` (generated by `build_pubcom_pages.py`, 2026-12-06) may link to their own case page in the same `…/admin/shisei/shisei/2/` scope** (check 6b, `in_scope(…, "data/pubcom.json")`); never to the PDFs. The same `url` makes the matching headings link on `schedule.html` (the auto-added 協議会・桃花台を考える会・都市計画 items — hand-written items stay unlinked) and in 地域の取組 (the 桃花台を考える会 items link to their 協働提案事業 page, the council items to their article; the hand-maintained items' heading links to the 発信元 `source_url`, the 発信元 line and the mark stay).

**Kasugai City (2026-11-07, user's instruction):** one more government page, outside the nine above — `https://www.city.kasugai.lg.jp/kosodate/kyouiku/school/1009208/index.html` (春日井市「小中学校の適正規模等について」), confined to `about.html` / `js/main.js` (the 出典 line of the Kasugai list in `#nearby`, 「ほかの地区や、となりのまちでは？」) by `KASUGAI_PATHS` / `KASUGAI_PAGES` in `auto_gates.py`. The pages under it and its PDFs stay forbidden.

**How other cities and other countries do it (2026-12-29, user's instruction to research widely):** twelve public-body pages, on `nationwide.html` only (`NATION_SOURCES` / `NATION_HOSTS` in `auto_gates.py`; dictionaries may carry them too). Only HTML pages of a national / prefectural / municipal government, a foreign government or a public agency — never a PDF, a newspaper, a company or a person. Cities must be comparable to Komaki (100,000 people or more, new towns first). They are never evidence about the Komaki plan. The machine-readable sources behind them are in `data/watch_sources.json`; OECD's site refuses automated fetches, so it is named in text without a link.

- `https://www.city.kasugai.lg.jp/kosodate/kyouiku/school/1009208/1039815.html`
- `https://www.city.kakamigahara.lg.jp/shisei/shisaku/1008113/1008141/index.html`
- `https://www.city.nagoya.jp/kodomo/schools/1027693/1016995/1016810/1016833/1016852/1016854.html`
- `https://www.city.kyoto.lg.jp/kyoiku/page/0000254091.html`
- `https://www.city.osaka.lg.jp/kyoiku/page/0000619254.html`
- `https://www.city.yokohama.lg.jp/kosodate-kyoiku/kyoiku/sesaku/tekiseika/shokibo/kounantotsuka.html`
- `https://www.city.hitachi.lg.jp/kyouiku/gakkosaihen/1009854/1019269/index.html`
- `https://www.gov.scot/publications/schools-consultation-scotland-act-2010-statutory-guidance/pages/1/`
- `https://www.gov.uk/government/publications/school-organisation-maintained-schools`
- `https://www.korea.kr/news/policyNewsView.do`
- `https://stat.fi/en/publication/cmfqsoz6r1jdy08ulhvf63kc4`
- `https://www.ontario.ca/page/capital-resources-school-boards`

**Archived copies (2026-12-29, approved by the user with the public-comment plan):** two Internet Archive copies of city pages that no longer exist — `https://web.archive.org/web/20201126205005/https://www.city.komaki.aichi.jp/admin/shisei/shisei/2/7373.html` (平成19〜30年度の実施状況の一覧) and `https://web.archive.org/web/20201126215046/https://www.city.komaki.aichi.jp/admin/shisei/shisei/2/h30_1/index.html` (令和元年度の一覧) — are linked only from the source line of the past-cases list (`pubcom.html`, which the summary pages `pubcom/<ID>.html` copy) and from `pubcom-trends.html`. `ARCHIVE_URLS` / `ARCHIVE_PAGES` in `auto_gates.py` (check 6b). No other `web.archive.org` URL.

Several other domains are permitted and are outside this grep. The **eight target schools' own homepages** (`komaki-aic.ed.jp/<slug>/`) may be linked: they are a different domain run by the schools, and the URLs are stable. They appear in `map.html` (the 各校ホームページ block) and, via `data/school_news.json`, in the bottom section of `index.html`. The grep above does not cover them — when the set of schools changes, keep `SCHOOLS` in `fetch_schools.py` and the `map.html` block in sync. And **five MEXT pages** (`mext.go.jp`) are linked from `nationwide.html` only, as the sources for the nationwide figures and the national standards — see that page's section below. And **five Instagram accounts** — three resident-run (`instagram.com/arigato.ohshirosho`, `instagram.com/tokadaidancefestival`, `instagram.com/bamboo_installation_ookusa`) and two of the city's children's centres (`instagram.com/shinookajidoukan`, `instagram.com/warabekan`, added 2026-09-26) — plus `instagram.com/2525marche.komaki` (にこにこマルシェ, organiser of 大にこにこ祭り ニコサイ on 2026-12-05/06, a city-certified 東部地域トライアル活動; added 2026-11-15 on the user's instruction, content passed on by the user) and `instagram.com/clown_canon` (the account that shared the flyer of 「ありがとう篠岡小」, the 2027-01-09 closing event of 篠岡小・篠岡中, whose organiser has no website or account yet — so it is the entry's 参考 line (`ref_url`), never its 発信元; added 2026-12-18 on the user's instruction) — are linked from the 地域の取組 corner, which appears on `community.html` and — as the same list inside the 最新の動き group — on `index.html` — see `data/community_actions.json` below. The **PR card** of 桃花台を考える会 (2026-11-02 – 2026-12-12), with its Instagram account, was **removed on 2026-12-13** on the user's instruction; the account is no longer permitted. The template and the steps for a similar card are in `docs/claude/pr-card.md`. **Examples from other municipalities (2026-12-13, user's decision):** the official HTML pages listed as `src[].url` in `data/pubcom_examples.json` (national ministries, prefectures, the municipality itself) may be linked from the summary pages `pubcom/<ID>.html` and shown by the generator at runtime — nowhere else, never a PDF. Look for new-town examples first, then cities of 100,000 people or more; pages of depopulated-area towns are not used (see `docs/claude/pages-other.md`). `auto_gates.py` reads the permitted URLs from that file (6b) and check 34 limits them to official domains. The footer's 「参考リンク（住民有志）」 block (the four SNS accounts of 桃花台を考える会【新しいまちづくり】) was **removed on 2026-10-17** on the user's instruction; the footer now carries only 「参考リンク（公式）」. `PERMITTED_SNS` in `auto_gates.py` confines `x.com`, `facebook.com` and `tiktok.com` to the share endpoints (TikTok: nothing at all) and **one more: `facebook.com/city.komaki`** — the city's own Facebook, allowed on 2026-09-24 on the user's instruction so that a 地域の取組 item can link the city post its text relies on (the reader can then read that post themselves). That one **is** a city publication and may be cited; it is only ever the `ref_url` of an entry in `data/community_actions.json`. Finally, the **share buttons** at the bottom of every page point at eight sharing endpoints (`social-plugins.line.me` — `line.me/R/share` on phones, see below —, `x.com/intent/post`, `www.facebook.com/sharer/sharer.php`, `b.hatena.ne.jp/entry/panel/`, `note.com/intent/post` (added 2026-10-06; the official button script `cdn.st-note.com` is **not** loaded), `www.threads.net/intent/post`, `bsky.app/intent/compose`, `www.reddit.com/submit`), at whatever Mastodon server the reader names (`https://<host>/share`), and load one external script (`s.hatena.ne.jp/js/HatenaStar.js`) — see the SHARE BUTTONS section below. Those URLs are built in `js/main.js`, never written into HTML or a dictionary, and are **not sources**: nothing on the site may cite them. Two more (2026-10-24, user's instruction — see 「利用状況の計測・ハッシュタグ・声の窓口」 below): the **GitHub Issue form** `github.com/komaki-east-school-reorg/komaki-east-school-reorg.github.io/issues/new?template=feedback.yml`, linked from `site.html#feedback` only (`PERMITTED_GITHUB`), and its sibling `…/issues/new?template=translation.yml`, linked from `site.html#translation` only (added 2026-11-08), and — not a link — the cookie-free visit counter's endpoint `komaki-saihen.goatcounter.com/count`, written only in the COUNTER block of `js/main.js` (`PERMITTED_COUNTER`). And (2026-12-05, user's decision) `https://api.anthropic.com/v1/messages`, called from the browser **only** when a reader of `pubcom.html` enters their own Claude API key and presses the button (the generator's optional AI polish) — written only in `js/pubcom.js` (`PERMITTED_ANTHROPIC` / `ANTHROPIC_API_FILES`); the address and name are never sent.

```bash
grep -rn "mext\.go\.jp" *.html js/*.js data/i18n/*.json \
  | grep -v -e "tekisei/index\.htm" -e "tekisei/1413885_00007\.htm" \
           -e "zyosei/yoyuu_00002\.htm" -e "kihon/1267995\.htm" \
           -e "ikkan/2/1316125\.htm"
# Any output = violation. A hit in any page other than nationwide.html is also a violation.
```

`PERMITTED_MEXT_LINKS` and `MEXT_PAGES` in `auto_gates.py` enforce both halves of that rule, and the link check now also scans `data/i18n/*.json` — for non-Japanese readers the link that actually renders comes from the dictionary, not from the HTML.


**地域のレガシーの各カードの出典（2026-11-22 ユーザー指示。history.html だけ（2026-12-29 に community.html から節ごと移した））で追加した市のページ：**
- `event_1/midokoro/shiminshikinomori/16376.html`
- `event_1/midokoro/shiminshikinomori/16809.html`
- `soshiki/kyoiku/bunkazai/1_1/2/bunkazai/shiteibunkazai/2/9116.html`
- `soshiki/kyoiku/bunkazai/1_1/2/bunkazai/shiteibunkazai/3/9118.html`
- `soshiki/kyoiku/bunkazai/1_1/2/bunkazai/shiteibunkazai/4/9137.html`
- `soshiki/kyoiku/bunkazai/1_1/2/bunkazai/shiteibunkazai/4/9146.html`
- `soshiki/kyoiku/kyouikusoumu/303/52402.html`
- `soshiki/toshiseisakubu/kouen/1/8/1/35746.html`
- `soshiki/toshiseisakubu/kouen/1/8/1/tikukouen/22276.html`
- `soshiki/toshiseisakubu/toshikeikaku/1/1_1/toshikeikan/5901.html`
- `soshiki/toshiseisakubu/toubumachidukuri/tobumachidukurisingikai/46417.html`
- `soshiki/toshiseisakubu/toubumachidukuri/tobumachidukurisingikai/toubumatidukurinyu-su/35668.html`
- `soshiki/toshiseisakubu/toubumachidukuri/tobumachidukurisingikai/toubumatidukurinyu-su/45200.html`
- `soshiki/toshiseisakubu/toubumachidukuri/tobumachidukurisingikai/toubumatidukurinyu-su/51859.html`
- `soshiki/toshiseisakubu/toubumachidukuri/tobumachidukurisingikai/toubumatidukurinyu-su/kyoudouteianjigyou/index.html`
- `soshiki/toshiseisakubu/toubumachidukuri/tobumachidukurisingikai/toubumatidukurinyu-su/purattofo-mu/machidukurisemina/46283.html`
- `soshiki/toshiseisakubu/toubumachidukuri/tobumachidukurisingikai/toubumatidukurinyu-su/purattofo-mu/trial/reiwa4nendo/39361.html`
- `soshiki/toshiseisakubu/toubumachidukuri/tobumachidukurisingikai/toubumatidukurinyu-su/purattofo-mu/trial/reiwa4nendo/39418.html`
- `soshiki/toshiseisakubu/toubumachidukuri/tobumachidukurisingikai/toubumatidukurinyu-su/purattofo-mu/trial/reiwa5nendo/43097.html`
- `soshiki/toshiseisakubu/toubumachidukuri/tobumachidukurisingikai/toubumatidukurinyu-su/purattofo-mu/trial/reiwa6nendo/45800.html`
- `soshiki/toshiseisakubu/toubumachidukuri/tobumachidukurisingikai/toubumatidukurinyu-su/purattofo-mu/trial/reiwa6nendo/45889.html`
- `soshiki/toshiseisakubu/toubumachidukuri/tobumachidukurisingikai/toubumatidukurinyu-su/purattofo-mu/trial/reiwa6nendo/46053.html`
- `soshiki/toshiseisakubu/toubumachidukuri/tobumachidukurisingikai/toubumatidukurinyu-su/purattofo-mu/trial/reiwa6nendo/48386.html`
ほかに愛知県2ページ（旧桃花台線・風景群リスト）と葵エンジニアリング「地名の由来」9ページ（`LEGACY_SOURCES`）。PDF へは直リンクしない。新篠岡音頭の出典は YouTube の音源1本だけ（`https://www.youtube.com/watch?v=h_WC-X5YbuE`、2026-11-22 ユーザー指示。`YOUTUBE_LEGACY`、history.html と shinooka.html だけ）。作詞・作曲者や歌い手の名前は書かない。

- `kyoiku/bunkazai/1_1/2/bunkazai/shiteibunkazai/1/9103.html`（`shiteibunkazai/1/9103.html`、篠岡古窯跡群）と、国立国会図書館サーチの1件 `ndlsearch.ndl.go.jp/books/R100000001-I23111100253640`（『篠岡古窯址群』、昭和46〜47年。古窯のカードの出典、history.html だけ（2026-12-29 に community.html から節ごと移した））。

## 掲載の要望の窓口（2026-12-29 ユーザー指示）

- `clubs.html#request` と `community.html#request`（同じ部品、`js/main.js` の LISTING REQUEST）。宛先は `saihennavi@gmail.com`（ユーザーが公開してよいと決めた1つだけ。`site.html#feedback` にも出す）と GitHub の `club.yml`。送るまで入力は端末の外に出ない。
- 届いた Issue は `club-request.yml` が `club_request.py check` で確かめて返事をする。**運営者がラベル「掲載OK」を付けたときだけ** `data/listed_groups.json` に入り、`build_groups.py` が一覧に書く（名前・場所・URL と、辞書にある種類だけ。訳は要らない。**案内のURLは必須ではない** — 2026-12-30 ユーザー指示。無いときは、代わりに対象・曜日・費用を出す）。変更・取りやめも同じ印で行う。
- メールで届いたものは、運営者が窓口の欄に入れ直して GitHub で送る（**連絡先は書かない**）。もとから手で載せているクラブの変更は手で直す。
- `listed_groups.json` の URL は `auto_gates.py` の `LISTED_URLS` が、そのページにだけ許す。

- **ワクティブこまきの団体紹介**（`https://komakici.jp/2023/07/20/rapo-rureport/`、2026-12-29）：NPO「ラポール」の紹介の出典。`bus.html#rapport` だけ（`KOMAKICI_PATHS`）。
- **地図の出典**（`https://maps.gsi.go.jp/development/ichiran.html`、`https://www.gsi.go.jp/kibanjoho/mapinfo3D.html`、`https://www.mlit.go.jp/plateau/`、`https://www.city.kasugai.lg.jp/shisei/machi/toshikeikaku/1038352.html`、2026-12-29）：国土地理院の空中写真・3次元の地図、PLATEAU、春日井市の3D都市モデル。`map.html` だけ（`MAP_SOURCES`）。これとは別に、地図を押した場所の案内（`map.html`・`bus.html`）から、その場所を開く `https://maps.gsi.go.jp/#17/緯度/経度/` と `https://maps.google.co.jp/maps?q=緯度,経度` を `js/main.js` の MAP SPOT だけで組み立てる（2026-12-30。読者が押したときだけ開く）。
- **声の集め方の実例と子どもの窓口**（`https://www.cfa.go.jp/policies/iken-plus`、`https://www.city.kakogawa.lg.jp/soshikikarasagasu/kikakubu/jouhouseisakuka/ict_1/29446.html`、`https://www.seisakukikaku.metro.tokyo.lg.jp/basic-plan/choki-plan/ikenbosyu`、`https://dd2030.org/kouchou-ai/`、2026-12-29）：こども家庭庁・加古川市・東京都・デジタル民主主義2030（「広聴AI」の開発元）。`faq.html` だけ（`VOICE_SOURCES`）。渋谷区と田川市の例は、公式ページで確かめられなかったので載せていない。
