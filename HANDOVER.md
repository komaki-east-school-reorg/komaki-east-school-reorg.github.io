# 運営の引き継ぎ（最低限これだけ）

このサイト（小牧市東部（篠岡地区）学校再編ナビ）を、ほかの人が運営を引き継ぐときに読む1枚です。2026-11-08 作成。
細かい決まりはすべて `CLAUDE.md`（正本）にあります。ここには「毎週なにを見て、なにをすればよいか」だけを書きます。

## 1. 運営の方針

- 運営者は「これがまちつくサイトの解。」THE UNIT（住民有志）。小牧市・教育委員会とは関係のない非公式のサイトです。
- 事実は**行政が公表した資料だけ**を出典にします。市の資料の文面は写さず、当サイトの言葉で書き直します。個人名・政党名は書きません。
- 当サイトの考え（🔎 検証・💡 提案）を書くのは `review.html` / `analysis.html` の2ページだけです。
- **2027年4月（第1期再編）以降**も、実際の学校の状況を見守りながら、**第2期再編（東と西の学校をそれぞれ1校にまとめる計画）を避けるためのサイト運営**を続けます（2026-11-08 運営者決定）。事実と考えを分ける書き方は変えません。

## 2. 毎日・毎週、自動で届くもの

GitHub の Issue（通知メールが届きます）と、メールで届きます。**届いたら、その週のうちに片付けて閉じる**のが目安です。

| 届くもの | いつ | 何をするか |
|---|---|---|
| 📡 公式ページ更新検知 | 市のページが変わった日 | 自動更新（AI の起案→機械検査→監査→自動マージ）が動きます。合格すれば自動で閉じます。**開いたまま残っていたら**自動更新が失敗しているので、差分を読んで手で直します |
| 📝 パブコメ要約の自動作成に失敗 | 要約ページを自動で作れなかった日 | 意見募集の案件ごとの要約ページ（`pubcom/<ID>.html`）は、Actions の「Public Comment Summary」が AI の起案→機械検査→監査→自動マージで作ります。失敗の理由（機械検査の NG・監査の差し戻し・PR のリンク）を読み、PR があれば中身を確かめてマージするか閉じます。直せないときは Issue を閉じてから Actions で `id` を入れて実行し直します。**開いている間、その案件は自動では選ばれません** |
| 📝 パブコメ結果の要約の自動作成に失敗 | 市が意見募集の結果を公表したあと、結果の要約を自動で作れなかった日 | 要約ページの「意見募集の結果」（`pubcom/<ID>.html#result`）は、Actions の「Public Comment Result」が作ります。Issue の理由と Artifacts（`pubcom-result-<ID>`）を見て直し、Issue を閉じてから id を入れて実行し直します。`trial` に印を付けると、公開せずに試せます。結果の PDF がまだ載っていないだけなら、載ってから実行し直します |
| 📝 パブコメジェネレータの中身の自動作成に失敗 | 募集中の案件の「箇所の中身」を自動で作れなかった日 | `data/pubcom_gen/cases/<ID>.json` は「Public Comment Summary」の2つ目のジョブが1日1件作ります。Issue の理由と Artifacts（`pubcom-gen-<ID>`）を見て直し、Issue を閉じてから id を入れて実行し直します。`trial` に印を付けると、公開せずに試せます。無くても、その案件は共通の質問だけで使えます |
| 📝 「その後」の自動更新に失敗 | 市の資料が変わったのに、その後の一覧を自動で直せなかった日 | `data/followups.json` と辞書（`council_fu_*`・`faq_fu_*`・`nw_fu_*`・`rev_fu_*`）を手で直すか、そのまま閉じます（閉じると次の日にもう一度試します）。開いている間は動きません |
| 📝 「最近の動き」の自動更新に失敗 | 新しい話題さがしが途中で止まった日 | サイトは前のまま正しく動いています。書かれた理由を読んで閉じると、次の日にもう一度試します。開いている間は動きません |
| 📝 お店の一覧の自動点検に失敗 | お店の一覧（`shops.html`）の毎日の点検が途中で止まった日 | サイトは前のまま正しく動いています。書かれた理由を読んで閉じると、次の日にもう一度試します。開いている間は動きません |
| 🏪 お店の一覧で、人の手が要ること | クイズに出てくる店が閉まった、番地の位置が機械では分からない など | 書いてある出典を開いて確かめ、`data/shops.json` を直して `build_shops.py` を回します。クイズの店は、先に `data/quiz_facts.json` の問いを直します。直したら閉じます |
| 🔎 ページの総点検 | 水曜（気づいた点があるとき） | AI が1ページを公式資料と照らして見つけた点です。サイトは変わっていません。もとの資料で確かめ、要るものだけ直して閉じます |
| 🧭 新しい情報源と要請の候補 | 毎月2日 | 使うものだけ `data/watch_sources.json`（出どころ）・`data/needs.json`（時代の要請）に足して閉じます |
| 🗺 地図の点の候補 | 毎月5日（変化があったとき） | 店や施設の公式の案内で確かめ、載せるものにチェックを入れて「掲載OK」の印を付けると、地図の点だけが直ります。使わないものはそのまま閉じます |
| 📋 3か月のふりかえり | 1・4・7・10月の1日 | 読むだけです。止まっている自動処理と古くなった節があれば直して閉じます |
| 🔑 AI の処理が止まっています | AI の手順が2回続けて失敗したとき、または3日間一度も成功しないとき（毎日10:20確認） | 多くは `CLAUDE_CODE_OAUTH_TOKEN` の期限切れです。Issue に書いた手順で `claude setup-token` の値を Secrets に入れ直します。直ると、翌日の点検で自動的に閉じます |
| 📚 パブコメの実例を足したい主題 | 新しい案件の要約で、合う「ほかの市の実例」が一覧に無かったとき | 急ぎません。まずニュータウンの例を探し、無ければ人口10万人以上の都市から選びます（過疎の市町村は使わない）。国・県・その市の公式ページで例を確かめ、`data/pubcom_examples.json` に足して、その案件の `ties` に id を入れます（書き方は `docs/claude/pages-other.md` の「場面のカード」）。 |
| 🌐 訳の取り込みに失敗 | 日本語・英語で先に公開した文や、更新履歴の新しい行（毎日の取得のあとに自動で訳す）の訳が検査に落ちた日 | サイトは止まっていません（その言語には英語が出ています）。Issue のログの不合格の行を見て、手元で `python3 .github/scripts/i18n_job.py collect --pending-only` → 訳を書く → `python3 .github/scripts/i18n_job.py apply <訳のファイル>` で入れます。直したら閉じます |
| 🔖 バージョンの自動更新に失敗 | 予定の日（`.github/version_next.json` の `date`）になったのに、検査に落ちてサイトのバージョンを上げられなかった日 | サイトは止まっていません（前のバージョンのままです）。手元で `python3 .github/scripts/apply_version.py` を動かし、出た指摘を直してコミットします |
| 🏫 春日井市 学校再編ページ更新検知 | 春日井市のページが変わった日 | `about.html#nearby` の説明と時点表記（`about_nearby_asof`）を13辞書で直します（自動では直りません） |
| ⚠️ 自動取得の停止 | 取得が止まった日（毎日10:20確認） | Actions の「Fetch Official News」の結果を見ます。相手のサーバの不調なら翌日に直ることもあります |
| ⏰ 運用作業の期限 | 期限の数日前（毎日10:20確認） | 書いてある作業をします。一覧は `python3 .github/scripts/check_ops_calendar.py --list`。一度きりの作業は済んだら `data/ops_calendar.json` から消します |
| ☎️ 担当部署の連絡先に変化 | 月曜 | 番号は自動で直っています。部署名・所在地の変化は、公表ページで確かめてから `data/contacts.json`・掲載ページ・13辞書を手で直します。**取得の一時的な失敗のこともある**ので、まず出所ページを開いて確かめます |
| 🔗 外部リンク切れ | 月曜（2週続けて開けないとき） | リンク先を開いて確かめます。移転先が発信元の公表で分かれば差し替え、分からなければリンクを外します（推測で URL を作らない） |
| 🧹 サイトの点検 | 月曜（気になる所があるとき） | 急ぎません。書いてある所を手の空いたときに直し、直したら閉じます（使われていない辞書のキー、訳の抜け、古い「時点」表記、文中の数と実数の食い違いなど）。手元では `python3 .github/scripts/site_lint.py` |
| 🧩 クイズの問題の候補 | 木曜（候補があるとき） | 出どころを開いて確かめ、採用するものだけ日本語・こどもむけ・英語（`data/quiz/` の ja・ja-kids・en）と `data/quiz_meta.json`（難しさとつながり）に足し、残りの言語は `python3 .github/scripts/i18n_job.py collect` → 訳 → `apply` で `data/quiz/` の15枚にそろえます。お店を足す・消すときは、地図と共通の `data/shops.json` も直して `python3 .github/scripts/build_shops.py` を回します。不要なら閉じます。自動では公開されません |
| 💡 新機能アイデア（メール） | 毎朝 | 採用するものだけ実装します。採用しなければ何もしなくてよい |
| 【ご意見】【翻訳】 | 読者が送ったとき | ご意見は読んで閉じます。翻訳の修正提案は、その言語のそのキーを直し、**同じキーを英語でも確かめます**（誤りは英語から広がるため）。表記の決まりなら `data/term_rules.json` に1行足します。 |

## 3. 人の手でしか直せないこと

- **期限つきの作業**は `data/ops_calendar.json`（PR カードを載せているときはその期限、4月の `BASE_FY`、4月の組織改編、第1期の開校、月初の点検）。HTML の `data-expires` と辞書の `data-until` は自動で拾われます。
- **「いまの状況」**（トップの `now_text`）は、状況が動いたら13辞書で書き直します（`CLAUDE.md` の「いまの状況」の節）。
- **市議会だより**は画像の PDF なので、`council.html` は人が紙面を読んで書き起こします。
- **Instagram**（地域の取組）は機械で読むことが禁じられているので、人が見て反映します。
- **パブコメジェネレータの箇所の中身**（`data/pubcom_gen/cases/<ID>.json`）：新しい意見募集が拾われたら、Actions の「Public Comment Summary」の `gen_case` が自動で作ります（書き方は `docs/claude/pubcom-gen-brief.md`）。手で直すときも同じ書き方で、`check_pubcom_gen.py` を通します。無くても共通の質問だけで動きます。

- **これまでの意見募集の一覧**（`data/pubcom_past.json`）：令和7年度からの案件は自動で足されます。年度が終わって市の案件ページが消えても記録は残ります。市が年度ごとの実施状況のページを作ったら、`year_pages` に1行足すとリンクがそこへ向きます。
- **パブコメの傾向**（`pubcom-trends.html`）：案件の数・人数・結果までの日数・新しい案件の回答の分かれ方は自動で変わります。人の手が要るのは、`data/pubcom_outcomes.json`（話題のまとめ・計画が直った所）と、年1回の `data/pubcom_buzz.json`（新聞・SNSの話題の数。⏰ の Issue で知らせます）です。

## 4. 直すときの手順

```bash
python3 -m http.server 8000          # 手元で表示（http://localhost:8000/）
# 直したあと、触ったものに応じて生成物を作り直す
python3 .github/scripts/build_page_dicts.py      # 辞書や data-i18n を触ったとき
python3 .github/scripts/build_search_index.py    # 辞書や HTML の文を触ったとき
python3 .github/scripts/build_event_pages.py     # schedule.html の予定を触ったとき
python3 .github/scripts/build_qa_pages.py        # Q&A（faq_q* / bus_faq_q* と答え）を触ったとき
python3 .github/scripts/build_pubcom_pages.py    # パブコメの要約（data/pubcom_summary/）や pubcom.html の枠を触ったとき
python3 .github/scripts/build_pubcom_trends.py   # パブコメの傾向のデータ（pubcom_outcomes / pubcom_buzz）や pct_* の文を触ったとき
python3 .github/scripts/build_feed.py            # 更新履歴などを触ったとき
python3 .github/scripts/build_calendar.py        # events.json を触ったとき
python3 .github/scripts/build_crosslinks.py      # 検索の索引を作り直したあと（関連リンク）
python3 .github/scripts/build_llms.py            # 検索の索引を作り直したあと（生成AI向けの llms.txt / llms-full.txt）
python3 .github/scripts/build_static_seo.py      # 題名・説明文・パンくず・faq_q*/faq_a* を触ったとき（各ページの静的な構造化データ）
python3 .github/scripts/site_lint.py             # サイトの点検（止めない検査。気になる所の一覧）
python3 .github/scripts/auto_gates.py            # 全体の検査（「許可されていないファイル」「evidence.json」の NG は人の変更では出てよい。それ以外の NG を無くす）
```

辞書（`data/i18n/*.json`）は14言語＋こどもむけの15枚。新しい文言は最低でも `ja` と `en` に入れます。

**訳は辞書を開かずに入れます**（2026-12-18〜）：`ja` と `en` を直したら `python3 .github/scripts/i18n_job.py collect` で訳が要る文だけを `auto_i18n/job.json` に抜き出し、訳を `{"items": {キー: {言語: 訳}}}` の形で書いて `python3 .github/scripts/i18n_job.py apply <ファイル>`。検査・14辞書への書き込み・生成物の作り直し・全体の検査まで一度に済みます。急ぐときは `python3 .github/scripts/i18n_job.py pending <キー>` で残りの言語に英語を仮に入れて先に公開すると、`translate-i18n.yml` が GitHub で訳して取り込みます。

## 5. 触ってはいけないもの

- `bus.html` / `map.html` の**対象エリアの地図のベース**（枠・縮尺・色・線。店や施設の点は新しくしてよい）。
- **自動生成のファイル**（`data/news.json`・`data/school_news.json`・`data/official_pages/`・`data/pubcom.json`（パブリックコメント、2026-12-02）・`data/i18n/pages/`・`data/search/`・`events/`・`qa/`・`pubcom/`・`data/pubcom_summary/`（要約は AI が書き、機械検査と監査を通ったもの。誤りに気づいたら JSON を直して `build_pubcom_pages.py` と `check_pubcom_summary.py`）・`feed.xml`・`calendar.*.ics`・`qr/`・`llms.txt`・`llms-full.txt`・各ページの `SEO:BEGIN〜END` など）。手で直さず、生成スクリプトを回します。
- **外部リンク**は許可されたものだけ（`CLAUDE.md` の表と `auto_gates.py`）。市の個別記事や PDF へ直接リンクしません。
- 非公式の旨の表示（ページ上部の帯・`rev_stance` など）。

## 6. 外部サービスと設定（GitHub の Settings → Secrets / Variables）

| 名前 | 何に使うか | 無いとき |
|---|---|---|
| `CLAUDE_CODE_OAUTH_TOKEN` | 自動更新・見出しの翻訳・先に公開した文の翻訳・新機能アイデア・パブコメの要約の AI | AI の手順だけ飛ばされます（検知 Issue は立つ）。毎日の点検が Issue「🔑 AI の処理が止まっています」で知らせます。**切れたら `claude setup-token` で作り直し、Secrets に入れ直す**（直ると、翌日の点検で Issue は閉じます） |
| `SMTP_HOST` / `SMTP_USER` / `SMTP_PASS`（任意 `SMTP_PORT` / `MAIL_TO` / `MAIL_FROM`） | 毎朝の新機能アイデアのメール | Issue で届きます |
| `GOATCOUNTER_TOKEN` | 手で動かす利用状況の報告（`check-reach.yml`）の閲覧数 | 閲覧数を省いて報告します |
| 変数 `AUTO_MERGE` | `false` で自動マージを止める | 未設定＝マージする |

ほか：GitHub Pages（公開）、GoatCounter（`komaki-saihen`、閲覧数。週報のメールは 2026-12-29 に廃止し、数字は GoatCounter の画面で見ます）、はてなスター。

## 7. 困ったとき

- まず `CLAUDE.md` を検索します（節ごとに「なぜそうしているか」が書いてあります）。
- 公開中のサイトが壊れたら、直前のコミットを `git revert` して push すれば戻ります。
- 市の計画そのものへの質問は、サイトではなく市の窓口（教育総務課 学校再編推進係 0568-39-5261）へ案内します。

## 📈 グラフと公式資料の確認（2026-12-29 から）

毎日のグラフの更新（`live-update.yml`）で、機械では直せなかったものの知らせ。もとの資料を開き、新しい版の数字なら図と文を直す。変わりがなければ閉じるだけでよい。

## 【掲載の要望】（クラブ・団体を載せてほしい）

案内のページがあれば開き、条件（東部で活動か東部から通える・営利だけの宣伝や政治・宗教の勧誘でない）を確かめる。案内のURLは必須ではなく、無いときは対象・曜日・費用が一覧に載る（必要なら Issue で活動の様子をたずねる）。よければ Issue にラベル「掲載OK」を付けると、数分でサイトに載って Issue が閉じる。載せないときは、返事を書いて閉じる。メールで届いた要望は、サイトの「掲載を要望する」の欄に入れ直して GitHub で送り、同じ印を付ける（相手の連絡先は書かない）。
