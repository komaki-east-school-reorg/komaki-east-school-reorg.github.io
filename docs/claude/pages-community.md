# community.html の決まり（地域の取組・東部振興構想）と、地域のレガシー・クイズ（history.html）

> `CLAUDE.md` から移した詳細（2026-11-28）。この作業をするときに読む。要点と禁止事項は `CLAUDE.md` にある。

## ページの並びと、置き場所の決め方（2026-12-28 ユーザー決定「目的ごとにまとめ直す」）

ページは3つのまとまりの順に並べる（4つ目だった「地域のレガシー」は 2026-12-29 にユーザー決定で `history.html`「東部の記録を読む」の先頭へまるごと移した）。**節やコーナーを足すときは、どのまとまりに当たるかで置き場所を決める**（足した順に下へ積まない）。

| まとまり | 節（この順） |
|---|---|
| ① 地域協議会 | `#what` / `#schools` / `#changes` / `#qa` / 一般に言われていること |
| ② 参加できる催し | `#council-events`（協議会のイベント）→ `#community-actions`（地域の取組、`#past-events`） |
| ③ まちの計画と意見募集 | `#pubcom`（パブリックコメント）→ `#toshikeikaku`（都市計画の動き）→ `#tobu-machi`（東部まちづくりの動き、`#tobu-cases`、`#platform`）→ `#tobu-kousou` |

- **理由**：直す前はスマートフォンで約58画面分あり、22画面分のレガシーが中ほどにあったため、「地域の取組」は35画面目、「都市計画の動き」は49画面目だった。日付のある動きを先に、いつ読んでもよいものを後ろに置く（12/28）。それでも文字の約4割がレガシーで、同じ話題のページが別にあったので、翌日にページごと移した（12/29）。トップの帯の3つのジャンル（学校再編／地域の催し／まちの計画・意見募集）の行き先ともそろう。
- **パブリックコメントの一覧は `council.html` から移した**（募集しているのは議会ではなく市）。`council.html#council-voice` に案内の1行（`council_pc_moved`）があり、古い `council.html#pubcom` は MOVED ANCHORS の `RENAMED` が送る。
- **「東部まちづくりの動き」は「地域の取組」の下半分から独立した節（`#tobu-machi`、h2）にした。** `index.html` では今までどおり「地域の取組」の下に出る。`#tobu-actions-container` の id は変えていない。
- **「地域の取組」に自動で足すのは、協議会の催し（`council`）と桃花台を考える会の催し（`tokadai`）だけ**（COMMUNITY ACTIONS が種類を名指しで選ぶ）。市の日程（都市計画・意見募集・東部まちづくり）は入れない — 12/27 に東部まちづくりの日程を予定へ足したとき、市の委員公募などが「住民有志」として混ざったため、「外す種類」ではなく「出す種類」で選ぶ形に直した（2026-12-28）。
- **移した先への案内**：ページ冒頭の説明文の最後の一文（`community_p`）と2つのボタン（`.page-hero-quiz`：`rel_quiz_legacy`・`idx_quiz_jump`）、目次の下のカードの最後の1枚。外さない。
- 節の背景（`section-alt`）は1つおきに付ける。並べ替えたら付け直す。目次の下のカード（`.ill-steps`）もこの順。

**図（2026-12-29）**：`#g-working`（働く世代の割合の実績と目標。`#kz-vision`。53096 の要約ページにも同じ図が出る＝`data/pubcom_charts.json`）と `#g-councils`（5つの協議会の設立から今日まで。帯の右端は今日の線まで自動で伸びる）。協議会の設立日や見直しの数字を直したら、図も直す（部品の使い方は `ui.md`「グラフの部品」）。

## `data/community_actions.json` (地域の取組)

The **地域の取組 section on `community.html`**, directly below the 地域協議会のイベント案内 corner, lists things done in the district — resident-run events, council events, children's centres, temples and so on. Closing-school events are where it started, but it is not limited to them. A private organiser's personal details (e.g. where the head lives) are never written, even when they were the reason for the badge. An event not tied to one school district shows 「ALL」 on its 学校区 line. Hand-maintained; rendered by the COMMUNITY ACTIONS block in `js/main.js`. Past events drop off the list automatically (`date` compared with today).

- **Everything listed here must also be reflected in the schedule** — an `.event-item` in `schedule.html` (in `data-start` order, with `sched_date<N>`/`sched_desc<N>` keys in all 12 languages plus `ja-kids`) and an entry in `data/events.json` for the calendar. A reader who only looks at スケジュール must not miss an event that the 地域の取組 corner announces. When adding one, bump the count in `status_digest` (「全 N 件」) in every dictionary too, and give its `.event-item` the **`data-community`** attribute: on `schedule.html` an event of the 地域の取組 that is over (today later than its `data-event-date`) is hidden (PAST COMMUNITY EVENTS in `js/main.js`; 2026-11-05, user's instruction — only community efforts, the city's own events stay), and the auto-added 桃花台を考える会 / council events are not inserted once over (TOKADAI SCHEDULE). Standing instruction from the user (2026-09-03): check this every time this file changes.
- **終わった催しの記録は消さずに残す（2026-12-14 ユーザー指示「今までの地域の催しのページの履歴を残しておいてください」）。** 「地域の取組」の一覧のすぐ下の折りたたみ「これまでの地域の催し」（`community.html#past-events`、`actions_past_*`）に、終わった催しを新しい順に出す。開いたときの枠の高さは固定で、中身（`.past-ev-scroll`）だけがスクロールする（同日のユーザー指示）。
  - 記録は `data/community_history.json`（`build_community_history.py` の生成物、手で直さない）。元は `schedule.html` の `data-community` の予定（名前から個別ページ `events/*.html` へ。言語別の名前は `events.json` のラベル）と、自動で載る東部の地域協議会・桃花台を考える会の催し（市のページが消えるのでリンクは張らず、日時と会場だけ。訳は `headline_i18n.json`）。載った時点で書きとめ、終わってから出す。**一度載せたものは消さない。**
  - だから、**終わった催しを `schedule.html`・`data/events.json` から消さない**（スケジュールの画面では今までどおり自動で隠れる）。`data/community_actions.json` の終わった項目も残してよい。消すと `auto_gates.py` check 13c が止める。
  - 終わった催しの個別ページには「記録として残したもの」という断り（`event_page_over`）と `#past-events` への戻り先（`event_page_back_past`）を、見る人の今日の日付で出す（`js/main.js` の EVENT PAGE）。
  - 「東部まちづくりの動き」（2か月で入れ替わる市の動き）は対象外。
- **This is neither official information nor reporting — it is what residents themselves have posted.** Like newspaper reporting, it is never evidence for a claim made elsewhere on the site, and never a source for the plan's contents, figures or dates.
- An entry may also carry an optional **`ref_url` / `ref_label_<lang>`**, rendered as a separate 参考 line under 発信元 (added 2026-09-24). 発信元 is the organiser's own posting; 参考 is where a fact stated in the body comes from — **keep them on separate lines**, merging them would make a third party look like the organiser. The targets allowed there are the city's Facebook post (`PERMITTED_SNS`) and — **only when the organiser has no website or account of its own yet** — the Instagram account that shared the event's flyer: `clown_canon` for 「ありがとう篠岡小」 (2027-01-09, the closing event of 篠岡小・篠岡中; 2026-12-18, user's instruction). Its 発信元 line then names the flyer itself (`source_label` 「閉校記念イベントのチラシ」, no `source_url`), the same shape as a 回覧板 entry, so the account is never presented as the organiser.
- An entry may also carry an optional **`venue_url` / `venue_label_<lang>`**, rendered as a 会場の案内 line (added 2026-09-27 on the user's instruction). It is the **venue's own notice** of the event — today only ピアーレ桃花台's page for TOKADAI DANCE FESTIVAL (`peare-toukadai.jp/event_campaign/tokadai-dance-festival/`). It is neither the organiser (発信元) nor a source (参考), so it gets a line of its own; never evidence for anything. Adding another venue domain requires updating this file, `CONTRIBUTING.txt` rule 1 and `README.md` together.
- Every entry carries a badge and a 発信元 line linking the source. **Do not strip either** — they are what stops the corner reading as a city announcement. The badge follows who runs it: `citizen`（住民有志・既定）, `council`（地域協議会）, `facility`（児童館 — 2026-09-26 に篠岡児童館・大城児童館を載せたときに追加。市の施設に「住民有志」を付けると主催者を偽ることになる）, `foundation`（市民文化財団 — 2026-11-16、ユーザー決定。こまき市民文化財団のプラネタリウムが案内する 秋の「星を見る会」〈11/21、ピアーレ桃花台 屋上駐車場、問い合わせは小牧中部公民館〉を載せたときに追加。ラベルは `js/main.js` の COMMUNITY ACTIONS の辞書、スケジュールの予定名の括弧も同じ語）. `temple`（神社・仏閣 — 2026-11-22、ユーザー指示。福厳寺 あきば大祭。年中行事なので `data/ops_calendar.json` の `akiba-taisai` が毎年開催を確かめるよう知らせる。発信元 `akiba.busshin.or.jp/` は `AKIBA_PATHS` でトップだけ、`data/community_actions.json` だけ）. **この印はユーザーとの会話では「札」ではなく「マーク」と呼ぶ**（2026-11-16 ユーザー指示）.
- **`www.komaki-bunka.or.jp` は1ページだけ**（2026-11-16 ユーザー指示）：`/planet/news/3579.html`（星を見る会の案内）を、`data/community_actions.json` の `source_url`（発信元）としてだけ使う。`auto_gates.py` の `BUNKA_PATHS` / `BUNKA_PAGES` と `PERMITTED_HOSTS`。次の回の案内ページを載せるときは、このファイル・`CONTRIBUTING.txt` 規則1・`README.md`・そのゲートを一緒に直す。
- **An entry without `date` is a standing effort, not an event** (the two 児童館 — 2026-09-26). It never expires, is listed after the dated events, carries `data-standing` on its `.action-item`. Nothing goes on the schedule for it; the schedule rule above applies as soon as a date is known. バンブーインスタレーション in おおくさ was added undated and got its dates the same day (2026-11-13〜15, marché 11/14) — `date` is the **last** day, so the entry stays up until the event ends.
- **⛔ Instagram prohibits automated collection** (its `robots.txt`: no collection by automated means without written permission, and `ClaudeBot` is disallowed outright). Do not fetch Instagram with AI browsing tools or scripts, and do not build a workflow that scrapes these accounts. Their content is checked by a person: the user passes on what they see, and it is reflected by hand (2026-09-26 — the user chose not to add even a reminder workflow).
- Event names are **translated for non-Japanese readers** via `data/headline_i18n.json` (the script picks up `title_ja`); school names, dates and places come from the entry's own `school_<lang>` / `date_note_<lang>` / `place_<lang>` fields (falling back to `_en`). Labels use an inline dict in `js/main.js`.
- **It sits next to the council-events corner, not merged into it.** Both are things the district does for itself — the councils are the form the city gives that, this is what residents started on their own — so they read as a pair of adjacent sections with their own headings. Do not fold them into one list.
- `source_url` may only point at an account listed in `PERMITTED_INSTAGRAM` in `auto_gates.py`. That map is **account → the pages it may appear on**: `arigato.ohshirosho`, `tokadaidancefestival`, `bamboo_installation_ookusa`, `shinookajidoukan`, `warabekan`, `2525marche.komaki` and `clown_canon` (the 参考 line of 「ありがとう篠岡小」 only) are confined to `community.html` and `index.html` (the two pages that render this corner), while an account whose value is `None` may appear anywhere — that is what the footer links use. Adding an account, or another page that renders the corner, requires updating this file, `CONTRIBUTING.txt` rule 1, `README.md` and that gate together.
- Do not guess at Instagram handles — an account that turns out to be someone else's would be presented here as if it spoke for the school community.

## `history.html#legacy`（地域のレガシー。2026-12-29 に community.html から移した）

**id（`legacy-*`・`east-quiz`・`east-quiz-h`・`season-line`）は移したときのまま変えない。** 古いリンク `community.html#legacy-…` は `js/main.js` の MOVED ANCHORS（`MOVES.community`）が `?lang=` を保って送る。カードを足したら、その id は history.html だけにあればよい（送り先の表には足さない）。カードへ直接飛んだとき頭がヘッダに隠れないよう `.leg-cards > .card[id]` に `scroll-margin-top` がある。

2026-10-31 追加（ユーザー指示）。東部で学校とは別に受け継がれてきたものを、**事実だけ**で21枚のカードにして7つのまとまりで並べる：東部の歴史（大山廃寺跡と児神社・古窯と陶業の歴史・ピーチライナー〈2026-11-02 追加。出典は愛知県「旧桃花台線について」、市の年表・こまき検定・ピーチバスと旧車両基地用地のページ〉）／桃花台ニュータウン（桃花台中央公園・丘の上の給水塔・スカイステージ33・緑道と各地区の公園・音楽のまち。2026-11-02 ユーザー指示。出典は市の公園ページ・県の景観資源「桃花台ニュータウンのまちなみ」・『東部まちづくりニュース』・意見提出シートへの市の回答。**藤棚・桜はユーザーから伝えられた現地の様子で、公表資料では確かめていない。スカイステージ33（民間の集合住宅。見学できる施設ではないと書く）の竣工年・階数・高さ・戸数は、2026-11-22 にユーザーが示した改修会社の施工事例と建物情報サイトで一致を確かめたものだけを書く（竣工月は資料で6月と7月に分かれるので書かない。番地・「市内で最も高い」は書かない。リンクは張らない）** — 名前と存在だけを書き、**出典の行（`comm_leg_src`）の1文でだけ**そう断る（新篠岡音頭の由来も同じ1文。2026-11-05 にカードごとの断りを外してまとめた）。由来・本数・場所を推測で補わない）／祭りと芸能（棒の手・桃花台まつり・東部各地の祭り・新篠岡音頭〈挿絵は盆踊り〉・音楽のまち〈桃花台音楽まつり。出演者の個人名は書かない。2026-11-02 ユーザー指示で桃花台ニュータウンから移した〉）／特産物（桃・ぶどう・名古屋コーチン・小牧ワイナリー〈2026-11-02 追加。出典はワイナリー自身の公表＝社会福祉法人AJU自立の家が2015年4月に開設、と市の東部まちづくりのイベント情報・トライアル活動のページ。こどもむけでは「ワインは大人の飲み物」と添える〉）／自然（大山川のホタル・マメナシ）／公園とスポーツ（市民四季の森・市民球場〈総合運動場〉。2026-11-02 追加。出典は市の施設ページ・景観資源の指定ページ・市制70周年「小牧市のあゆみ」〈野球場の完成＝昭和63年〉。四季の森の開園年は公表ページで確かめられなかったので書いていない）／郷土カルタ（篠岡カルタ）。連絡先は community.html#contact に みどり公園課 花と緑推進係（四季の森）と総合運動場（市民球場）を足してある（`ct_w_midori` / `ct_w_stadium`）。キーは `comm_leg_*`、カードの id は `legacy-<キー>`。まとまりの見出しは `h3.leg-group-h`、カードの見出しは `h4`（`section-title` にしない — 目次と読み上げの単位を増やさないため）。

- **出典は市の公表**（文化財課・『こまき検定 問題一覧と解説文』・歴史民俗資料展示施設（仮称）の展示設計説明書・「美しい愛知づくり景観資源」の指定ページ・『東部まちづくりニュース』と東部地域トライアル活動）と、**学校自身の公表**（篠岡小HPの「篠岡カルタ」、各校の学校日記）。本文の最後に文字で書き、リンクは張らない。
- **新篠岡音頭**は公表資料に無く、動画投稿サイトに個人が上げたレコードの音源で「名前とレコードになったこと」だけを確かめた。出典としてその音源1本にリンクし（2026-11-22 ユーザー指示）、このカードには作詞・作曲者の個人名を書かない。由来と踊られている場は「確かめられていない」と書く。**歌詞は `shinooka.html#ondo` にだけ、解説に必要な数行を引用する**（下の shinooka.html の節）。カードからそこへ `comm_leg_ondo_more` でリンクする。
- 当サイトの考え（提案）は書かず、`comm_leg_more` で `analysis.html#rev-legacy` へ送る（事実のページに提案を混ぜない）。
- 中身を足したら `ql_history_p`（全辞書＋index.html）も直す。

### 季節めぐりと東部たんけんクイズ（2026-11-22）

日次アイデア 11/13・11/14（2件）・11/17 を統合。`#legacy` の冒頭に季節めぐり（`.leg-season`、文字はカードの見出し `comm_leg_*_h` を使い回す）、末尾にクイズ（QUIZ。問題は `data/quiz/<言語>.json`＝手で直す、120問・12テーマ〈歴史／桃花台のまち／祭りと伝統／特産物／自然と公園／地名と読み方／戦国と昔の村／川・道・産業と目じるし 各10問と、お店を1つにまとめて中身で分けたお店1（喫茶・カフェ）14問／お店2（パン・お菓子）9問／お店3（ごはん処）9問／お店4（農園・直売）5問＝2026-11-22 ユーザー指示。1回の出題ではお店全体を1つのまとまりとして偏りを見る〉、`o` の先頭が正解。1回5問を別々のテーマからランダムに出し、全テーマを一巡するまで同じテーマを選ばず、テーマの中で全問出るまで重複させない。難易度はかんたん（`lv: easy`＝このサイトのカードで答えを確かめられる問いだけ）／ふつう（全部）／むずかしい（それ以外）で、問いを足すときは `lv` を確かめる。`site_lint.py` の `quiz_data` が検査。**お店と新しいテーマの事実はクイズの中だけに置き**、出どころは公式に限らず地元の情報サイト・お店自身の案内でよい〈`src` に名前を文字で書き、リンクは張らない〉。お店は閉店・移転があるので見直す（桃源郷は閉店済みで載せない）。InstagramなどのSNSは機械で読まない。難易度の選択は問題の下に控えめに置き、初期値は「ふつう」。**新しいお店・テーマの候補は `.github/workflows/quiz-candidates.yml`（毎週木曜 7:40 JST）が AI に探させ、Issue「🧩 クイズの問題の候補」にするだけで、サイトは変更しない。** 運営者が承認した候補だけを人（かAI）が `data/quiz/` の15枚に足す。お店以外のテーマの問題数はそろえる。Issue の本文は `quiz_candidates.py` が整える（出どころの URL が無い候補と、SNS・地図サービスを根拠にした候補は落とす）。2026-11-22 ユーザー指示）。`#season-line`（トップと community.html の `#east-quiz` の見出しの中、クイズの下）は SEASON が今の季節の項目から、開くたびにランダムで1つ選ぶ（2026-11-22 ユーザー指示）。**季節は基本的にカードに時期が書いてあるものを置く**（例外はユーザー指示の冬の「初詣（地域内の神社・仏閣）」〈特定の寺社に限らない。飛び先は寺社のまとまり `#legacy-temples`〉と秋の「東部各地の祭り」で、秋の祭りが公表資料で確かめられていないことは `comm_leg_src` に書いてある。マメナシは春だけ。2026-11-22）。**もとの決まり：カードに時期が書いてあるものだけ、問いは地域のレガシーと東部の地名・歴史・雑学だけで、サイトのカードに書いてある事実から作る。**学校再編・行政の問いは出さない**（2026-11-22 ユーザー指示）**（新篠岡音頭は出題しない）。カードの時期や「5校→2校」が変わったら直す。**答えの記録はこの端末の `localStorage`（`komaki_quiz`）にだけ保存し、外へ送らない**（2026-11-22 ユーザー決定。集計は `quiz/finish`・`quiz/mode-*`・`quiz/theme`・`quiz/reset`・`quiz/page` の機能名だけ。説明は `privacy_li5`）。結果の共有は付けない。 クイズは `index.html` にも同じ枠で載せてある（2026-11-22 ユーザー指示）。問いは `data/quiz/` の15枚をそろえて直す。トップのページ冒頭の「このサイトについて」の右に、同じページのクイズの見出し `#east-quiz-h` へ飛ぶリンク `.hero-quiz-link`（`idx_quiz_jump`）がある。

### クイズの専用ページと、答えで変わる出題（`quiz.html`・`js/quiz.js`、2026-11-22）

ユーザー指示。トップと history.html（当時は community.html）の枠はそのままで、専用ページ `quiz.html`（テーマの制覇マップ・テーマ別の挑戦・記録を消すボタン）を足した。ヘッダのナビには足さず、導線はフッタと、トップ・history.html のクイズ枠の説明文の下のリンク（`ui.page`、集計 `quiz/page`）。3か所とも同じ `js/quiz.js` で、**先に5問を決めず1問ごとに次を選ぶ**。

- **つながりは `data/quiz_meta.json`（手で直す）**。`d`＝難しさ1〜5（`lv: easy` は1〜3、`hard` は3〜5）、`routes`＝同じ場所・話題の問いを**かんたん→むずかしいの順**に並べた道（`_` 始まりは名前を画面に出さない）、`hide`＝名前を出すと答えが分かる道。**問いを足すときは `data/quiz/` の15枚と、ここの `d`・`routes` にも足す**（`site_lint.py` の `quiz_data` が確かめる）。
- 正解すると同じ道を一段上へ、まちがえると一段下へ。正解率がおよそ7割になる難しさを狙い、同じテーマを続けず、1回3テーマ以上、4問目に未開拓のテーマ、前の回でまちがえた問いを1問までリベンジ。難易度ボタンは候補の範囲をしぼる。
- 一言・テーマ名・道の名前は `data/quiz/<言語>.json` の `ui`（ふだんの辞書に入れず、クイズを開いたときだけ読む）。
- **今日の1問・問題のリンク・まちがえた問題だけ**（2026-12-19、日次アイデアのまとめ）：その日の最初の1問は `KomakiQuizDaily()` が日本時間の日付から `lv: easy` の手書きの問いを1つ決める（だれでも同じ・次の日は別のテーマ・一巡するまで重ならない。「むずかしい」とテーマ別の挑戦では出さない。答えた日を `komaki_quiz` の `day` に持つ）。**新しい欄は作らず**、問いの上の一言（`br_daily`）で示す。答えたあとの「この問題を友だちに出す」（`ask`）は問いの文と `quiz.html?quiz=<id>` だけを送る — **成績・称号・答えは共有しない**（結果の共有は付けない決まり）。組み立てた問題には出さない。`?quiz=` は答えると URL から消える。集計は `quiz/ask`・`quiz/again` の名前だけ。**問いの id は公開した URL になるので変えない。**
- **お店の問題は地図とつながっている**（2026-12-19 ユーザー指示）：手書きの問いの店は `quiz_meta.json` の `spots`、組み立てた問題は正解の事実の id（`data/shops.json` と同じ）。答えたあとに「地図で見る →」（`ui.map`）を出す。**お店の問いや事実を足す・消すときは `data/shops.json` も直して `build_shops.py` を回す**（`docs/claude/bus-map.md`「喫茶店・飲食店」）。シンカフェは店名が「シンドットコーヒー」に変わったので、事実の名前と問い f07 を直した。
- **`#quiz-map`（制覇マップ）は `quiz.html` にしか無い。** `js/quiz.js` を直したら3ページとも表示されるかを `node .github/scripts/quiz_smoke.js` で確かめる（`site_lint.py` の `quiz_runs` も同じものを回す）。2026-12-15〜19、quiz.html だけを見て公開し、トップと community.html の枠が消えていた。
- `quiz.html` は連絡先の表を置かない（check 15 の対象外）。関連リンクの計算からも外してある（`SKIP_CALC_PAGES`）。

### 組み立てる問題（`data/quiz_facts.json`・QUIZ GEN、2026-11-28）

ユーザー指示「設問を増やす。5000問にするのと、挑戦のたびに生成するのと、効率的なほうで」。5000問を13言語で書くと6.5万の文になり、確かめた事実もそれほど無い。AI で毎回作るのはサーバが無く、外部への送信を増やさない方針にも反するので採らない。そこで**確かめた事実の表と型から、ブラウザの中で出題のたびに組み立てる**。

- 事実の表は `data/quiz_facts.json`（手で直す）：場所・お店（町と種類）、年のわかるできごと、月のわかる行事。名前は14言語＋こどもむけ（ur・th は 2026-12-18 にそろえた）。**町・種類・年・月はカード（`more`、町名や年がカードに書いてあるもの）か出どころ（`src`、既存の問題と同じ）で確かめたものだけ。** 福厳寺は**大草**（野口は前身の宝積寺）。町や種類が1つに決まらないもの（棒の手の町、スカイステージ33の「篠岡」など）は町を付けない。
- 野口の白山宮は現在「白山社」（郡誌 836 ページでも白山社）。表示は「白山宮（現在の白山社）」（2026-11-29 ユーザー指示）。
- 型は9つ（`tpl` の `gt_*`）：町はどこ／この町にあるのは／この町に無いのは／種類はどれ／種類でないのは／いちばん昔・最近のできごと（3つの年が3年以上離れているときだけ）／1年でいちばん早い・遅い月。選択肢は同じまとまり（場所どうし、お店どうし）からとる。
- 処理は `js/quiz.js` の QUIZ GEN（`Gen`）。id は「型＋正解の事実」（年・月は3つの組）で、選択肢の組み合わせは毎回変わる。手書きの問いにまだ見ていないものがあるうちは、組み立てた問題は1回に2問まで。テーマの制覇マップは手書きの120問だけを数える。組み立てた問題はリベンジに使わず、記録（`komaki_quiz` の `seen`）は新しい400件まで。
- 難しさ：カードで確かめられる事実だけの問いは `lv: easy`、お店などを含む問いは `hard`。
- **事実を足したら** `site_lint.py` の `quiz_data`（`quiz_gen_check`）が全言語のそろい・飛び先・出どころ・名前の重なりを確かめ、組み立てられる数を数える（2026-11-28 時点：問い 1,373、選択肢の組み合わせ 7,244。手書きの問いは別。いまの数は `quiz_gen_check` が返す）。
- 学校再編・行政の問いは出さない、新篠岡音頭は出題しない、の決まりは事実の表にも当てはまる（検査あり）。お店は閉店・移転があるので、手書きの問いと一緒に見直す。

### 福厳寺・大久佐八幡宮・ちごりんの里山・ファーム誘致（2026-11-22 ユーザー指示）

`history.html#legacy` に独立カード `legacy-fukugonji` / `legacy-okusa` / `legacy-chigorin` / `legacy-farm`（出典の行 `comm_leg_src2`）。福厳寺の火渡りは市のページで日付が分かれる（12月16日頃／第2日曜）ので「12月」とだけ書く。ちごりんの里山の出どころは小牧市市民活動センターで、代表者名と個人の電話番号は書かない。**ファーム誘致の事実は市の「中日ドラゴンズファーム本拠地移転に関する取組」と球団の公募の発表だけ**（リンクは張らない。報道は使わない。要望書を出した会派・議員の名前は書かない）。問題点は当サイトの考えなので `analysis.html#rev-l-f14`・`rev_l_v2`・`rev-l-p12`、問いは `rev_o44`〜`46` に置く。**優先交渉権者が決まったら（令和9年5月ごろ）これらと `council_r3_site_p` を直す。**

## `community.html#tobu-kousou`（東部振興構想の見直しと桃花台の土地利用）

2026-11-15 追加（ユーザー指示）。令和8年度第3回 東部まちづくり審議会（2026-11-12）の会議資料にもとづく**【事実】だけの節**（「東部まちづくりの動き」の次）。東部振興構想（2022〜2031年度）の中間見直し（案）と、桃花台の戸建て住宅地（地区計画のA・B地区）で開ける店の種類を広げる地区計画の変更（案）を、当サイトの言葉で書き直して載せる。**どちらも案の段階** — 時点 `comm_kz_asof`、「市の資料から」のマーク `comm_kz_tag`、緑の左帯。

- **出典は `data/official_pages/tobu_shingikai/`**（`fetch_pdf_docs.py` の `tobu-shingikai` 群。資料2〜9と参考資料だけを取り、**委員名簿（資料1）と次第は取り込まない** — 個人名の一覧のため）。図や地図の中の文字は読めていない（`comm_kz_src` に明記）。出典リンクは9本目の許可URL（会議資料のページ、このページ限定）。
- **当サイトの考えはここに書かない。** analysis.html の `#rev-e7`（検証「構想の中間見直し（案）で変わること・変わらないこと」）と `#rev-p8`（提案「県営住宅の空き住戸を、子育てを始める世帯の住まいにも」）、年表 `rev_y16`、質問集 `rev_o41`〜`43` に置き、節の末尾の `comm_kz_more` で送る。
- **意見募集の囲み（`.kz-pubcom`）とトップの案内の行（index.html の `.kz-line`、`idx_kz_line`）は `data-expires="2026-12-27"`** で、最終日のあと自動で隠れる。審議会資料では意見募集は 11/27〜12/27 の「予定」。**正式な案内が出るまでスケジュール（events.json・schedule.html）には載せない。** 合図は市の「パブリックコメント実施状況（令和8年度）」のページ（`fetch_news.py` の `WATCH_PAGES`、スラッグ `admin-shisei-shisei-2-R8zyoukyou-index`、年度が変わったら `R9zyoukyou`）で、`site-facts.json` が `calendar` / `key_events` / `tobu_kousou` を指し、自動更新の起案プロンプトにも手順がある。期限は `data/ops_calendar.json` の `tobu-pubcom-open`（11/27）と `tobu-pubcom-close`（12/27）。
- 地区計画の変更は別の手続き（2026年12月 公聴会 → 2027年6月 決定の予定、`comm_kz_tl_list`）。決まったら「案」を外す。「いま開けるもの／案で加わるもの」の対比（`.kz-compare`）は文字の入る図なので HTML＋CSS。
- キーは `comm_kz_*`。中身を変えたら `ql_community_p`、analysis の `rev_e7_*` / `rev_p8_*` も確かめる。

### かんたん＝地域のレガシーだけ・古い話の削除・記録の消去（2026-12-02 ユーザー指示）

- **「かんたん」は「地域のレガシー」（history.html#legacy の `legacy-*` カード）で答えを確かめられる問いだけ。** ほかのページのカード（history.html・clubs.html）で確かめられる問いは `lv: "normal"`（「ふつう」でだけ出る、難しさ 2〜4）。組み立てる問題も同じ（QUIZ GEN の `make()`：使った事実の `more` が全部 `legacy-` → easy、全部カードあり → normal、それ以外 → hard）。`site_lint.py` の `quiz_data` が確かめる。
- **大山峰正福寺（q06〜q08）と馬の塔（r04〜r09）の問いは出題しない**（古すぎるため。history.html の記述は残す）。年表の事実「1152 大山峰正福寺が焼ける」も外した。そのため郡誌2（q）は7問・郡誌3（r、名前を「山の産物」に）は4問で、テーマの数をそろえる検査から外してある。戻さないこと。
- **記録を消すボタンは専用ページのマップの下に加えて、トップと history.html の枠の難易度の行の右端にも小さく出す**（記録があるときだけ。`js/quiz.js` の `resetRecord()`、文言 `quiz_reset`）。
- `#legacy` の末尾に、同じページの郡誌の節（`#gunshi`）への控えめな1行リンク（`.leg-more-link`、キー `hy_rel`）。

### 学校の歩み・大学の歩み（2026-12-19 ユーザー指示）

東部にある・あった大学と小中学校の、昭和からあとの歴史。テーマ v（小中学校）・w（大学）の各10問と、年表の事実9件（`quiz_facts.json` の `years`）。全体で **23テーマ・218問**。

- 出どころは公表資料だけ：小牧市「小牧市の歩み」（年代別の年表）、「第5回こまき検定」の解説（8校すべての開校年）、篠岡小学校「学校の沿革」（2024年4月の版）、名古屋造形大学・愛知文教大学の自己点検評価書。こまき検定と篠岡小の沿革はいまのサイトから開けず、Internet Archive の保存版で読んだ。
- **「学校再編や行政の問いは出さない」は変わらない**：いまの再編・閉校、大学の学生募集の停止、校長などの個人名は出さない。問いは「〜年に開校した」「〜に移った」のように、あとで学校が無くなっても正しいままの書き方にする。
- 名古屋造形大学は外国語で Nagoya Zokei University。「Nagoya University of the Arts」は別の大学（名古屋芸術大学）の英語名なので使わない。
- 確かめ先のカードがサイトに無いので `lv: hard`（「ふつう」と「むずかしい」に出る）。

### 21テーマ210問への拡張（2026-11-30 ユーザー指示）

お店と歴史にかたよっていたので、m 地域クラブと活動／n 会社とものづくり／o 催しと地域の取組／p・q・r 郡誌1〜3／s・t 飛行船1・2／u 医療と健康 の9テーマ各10問を足した（お店4つは合わせて40問。2026-12-19 のユーザー指示でソラミミPAN の3問と事実1件を外し、37問になった。戻さないこと。`quiz-candidates.yml` の指示にも書いてある）。

- **飛び先 `more` は「id」なら history.html（地域のレガシーのカード。2026-12-29 までは community.html）、「ページ#id」ならそのページ**（`history.html#hy-fair`、`clubs.html#wide` など。`site_lint.py` の `quiz_more_ok` が実在を確かめる）。`history.html` のカードの id を変えない。
- 会社・医院は**その会社・医院自身の公表**（または市・商工会議所・医師会の公表）で確かめたものだけ。推薦に見える書き方をしない。診療時間や従業員数のように変わりやすいことは問わない。個人の名前・住まいは書かない（日本特殊陶業は社員寮の所在だけ）。
- **中日新聞・中部経済新聞は手がかりだけ**（どちらも robots.txt で AI の読み取りを断っている。記事を読みに行かない）。確かめるのは会社や団体の公表で。
- 情報誌「飛行船」（tokadai-center.jp、100〜139号と30周年記念誌）は読んで書き直す。人物紹介の記事の個人名は使わない。
- 組み立てる問題の種類に company（会社・工場）と clinic（医院）を足した。会社の移転や医院の閉院があるので、お店と同じく見直す。

## 東部の取組の例（`community.html#tobu-cases`）と、農地と給食の意見（`#kz-farm`）（2026-12-27）

- `#tobu-cases` は「東部まちづくりの動き」の自動の一覧の下。市の公表ページ（オープンファクトリー 52517、リユースバスケット 46271・49038）を読んで書き直した【事実】のカード2枚（`tobu_case_*`）。人数・日付は公表ページのとおり。**新しい実施結果が公表されても自動では増えない** — 自動の一覧に出たときに、足すかどうかを見る。会社の所在地の町名は、読みを確かめられないものは書かない。
- `#kz-farm`（`comm_kz_c5_*`、挿絵なし。`farm.svg` は野球のファームの絵なので使わない）は令和8年度第3回審議会（2026-11-12）の資料3にある、**第2回の会議で委員から出た意見と市の答え**。市の決定ではないと明記している。外さない。
