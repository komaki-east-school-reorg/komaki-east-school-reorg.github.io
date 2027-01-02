# bus.html / map.html の対象エリアの地図（ベースは凍結、情報は更新）

> `CLAUDE.md` から移した詳細（2026-11-28）。この作業をするときに読む。要点と禁止事項は `CLAUDE.md` にある。

### The map on `bus.html`

> **⛔ この地図のベースは完成・凍結。ユーザーの明示的な指示がないかぎり、図形・枠・縮尺・色・線を一切変更しないこと。**
> **ベース（枠・縮尺・地形・道路の描き方・色・線・操作）は凍結、載せる情報と位置（学校名・施設・店の点）は根拠と日付つきで新しくしてよい**（2026-12-29 ユーザー指示）。直したら、点を消した状態の描画が前と1画素も変わらないことを画像で比べる。対象エリアと学区の線は、市が新しい図を公表したときだけ、同じ手順で読み取り直す。
> 2026-08-30 に市の公表図と同じ枠・同じ縮尺に合わせ、紫の対象エリアを公表図からの読み取りに置き換えて完了した。
> 「もっと良くできそう」に見えても手を出さない。以下は変更するためではなく、なぜこうなっているかを保存するための記録。

> **2026-12-19 の例外（ユーザーの明示の指示）**：①「喫茶店・飲食店」の表示を足した ②コンビニの点を今の店に直した。対象エリア・境界・枠・縮尺・色・道路・ほかの印は変えていない。喫茶店・飲食店もコンビニも初めは消えているので、**開いたときの描画は変更前の公開版と1画素も違わないことを確かめてある**（今後地図に触れるときも同じ確認をすること。文字フォントの読み込みの早さでゆれるので、違いが出たら公開版どうしも比べる）。

### 喫茶店・飲食店（`data-layer="food"`、2026-12-19 ユーザー指示）

- **元は `data/shops.json`（手でも直せる。毎日 `shops-update.yml` が点検して直す。`pipelines.md`）→ `build_shops.py` → `data/shops_map.json`（自動生成）。** 名前と町はクイズ（`quiz_facts.json`・`data/quiz/*.json`）と同じものを使い、クイズに無い店（全国チェーンなど）だけ `name` を書く。**クイズの店（種類 cafe・food・bakery の事実）は必ず地図にも載せる**（`site_lint.py` の `shop_spots` が、片方だけの店・種類や町の食い違い・区域の外・確かめて1年過ぎた店を知らせる）。店が閉店・改名したら両方直す。
- 載せるのは**新しい通学区域の中で、営業を確かめられた店だけ**（`src` に根拠、`checked` に日付）。個人店もチェーンも載せる。電話・営業時間・評価・店へのリンク・推薦に見える言葉は載せない。シリウス（大山）は公式ページに「休業中」とあるので載せていない。ソラミミPAN は扱わない。
- **位置**：OpenStreetMap にあればそれ（`pos_src: osm`）、無ければ国土地理院の住所検索（`gsi`。`https://msearch.gsi.go.jp/address-search/AddressSearch?q=小牧市…`）。番地まで出れば数十mの差（OpenStreetMap にもある4か所で16〜62m）。グーグルマップや食べログからは取り込まない。
- 画面：選んだときだけデータを読む。同じ番地・同じ建物の店は印を1つにまとめる。地図の下に名前の一覧（キーボードと読み上げでも使える）、選ぶと4倍に拡大して店の案内（`#bus-map-food-info`）を出す。全体表示で店名が重なる店は、拡大するまで名前を出さない（`.bmf-tight`）。
- クイズとの行き来：`map.html?spot=<id>` ⇔ `quiz.html?quiz=<問い>`。地図からは、答えが町や建物の名前の問いへは送らない（地図で答えが見えるため）。

### 載せる点の台帳と、月1回の見くらべ（2026-12-29 ユーザー指示「ベースは凍結、情報や位置は新しくする」）

- **元は `data/map_points.json`（手で直す。1件1行：`cat`・`name`・`pos`・`src`・`checked`）→ `build_map_points.py` → `data/bus_map.geojson` の点だけを入れ替える。** geojson を直接直さない。`base_sha` は点を除いた残り（ベース）の指紋で、ベースが変わると止まる。市が新しい図を公表して読み取り直したときだけ書き直す。
- **`map-info.yml`（毎月5日）**：`map_candidates.py find` が OpenStreetMap を1回だけ取りに行き、前回（`data/live/_map_osm_seen.json`）との差から「足す・消す・直す」の候補を Issue 🗺 で届ける。誰でも書きかえられる地図なので自動では載せない。運営者がチェックを入れて「掲載OK」の印を付けたものだけ反映する。喫茶店・飲食店は知らせるだけ（`data/shops.json` を人が直す）。載せないと決めたものは `skip` に理由つきで足す。
- **「活動・練習に使える場所」（`cat: use`、「動」の印）**：`clubs.html#places` の手引きの場所。初めは消えていて、`map.html?show=use#bus-area`（地域クラブの「場所を地図で見る」）で開くと出る。場所の手引きを足したら、ここにも1件足す。陶運動場は「総合運動場」の中なので、その位置。
- **動かし方は、サイトの地図で共通の部品 MAP MOVE**（2026-12-30 ユーザー指示。`docs/claude/ui.md`「地図をつかんで動かす」）。倍率1でもつかめる。図の中身と、開いたときの見た目は変えていない。
- **押した場所の案内（2026-12-30 ユーザー依頼「地図上をクリックしたら住所など詳細情報が表示されるように」）**：`js/main.js` の MAP SPOT と、`map.html`・`bus.html` の `#map-spot`（2ページで同じもの。直すときは両方）。町名・郵便番号・令和9年度からの学校と直線の長さ・対象エリアの中か外か・近くの施設・緯度経度を出す。前からある操作（拡大・移動・店の印）と、**開いたときの描画は変えない**（押すまで図に何も足さない）。
  - 調べるのは端末の中だけ。**押した場所を外部の住所検索などへ送る形に変えない**（家の場所が分かるため）。番地は出さない。境から50m以内なら「市の書類で確かめてください」を出す（`NEAR`）。
  - 町の境界と名前は `data/map_towns.json`（国勢調査の境界＋日本郵便の郵便番号。手で直すのは名前・読みだけ）。通学区域や対象エリアは `bus_map.geojson` をそのまま読むので、図を直せば案内も変わる。校舎の位置は MAP SPOT の `SCHOOLS`。
  - 「空から見た移り変わり」（`map.html#then-now`）の写真でも同じ案内が出る。写真の範囲は MAP SPOT の `PHOTO`（写真を切り出し直したら、ここも直す）。
- **各区の会館・集会場12か所（`use`、2026-12-30 ユーザー指示）**：所在地と使い方は『小牧市公共施設白書』（平成26年10月）の「会館（共同利用施設）」、位置は国土地理院の住所検索（`gsi`）。白書に載っていない下末会館は、所在地が確かめられるまで載せない。Google マップの位置は写さない（規約）— 開いて確かめるリンクとしてだけ使う。`clubs.html#places` の略図と一覧は `data/site_maps.json` の `places`。
- 地図の下の「…に OpenStreetMap と見くらべました」（`bus_map_info_asof`）の日付は `asof` から `build_map_points.py` が両ページに書く。
- **点を直したあとも、開いたときの描画のうちベースが変わっていないことを確かめる**（12/29 は、消してある層を除いた SVG が変更前と1文字も違わないことを確認）。

### コンビニ（`cat: conveni`）

2026-12-19 に見直した。消した：ローソン 小牧大草南店（2024年7月30日閉店）・小牧池之内店（2026年1月15日閉店）。足した：ローソン 小牧光ヶ丘店（2026年1月16日開店）・セブン-イレブン 小牧大山南店（2024年2月23日開店）・ファミリーマート 小牧上末店（上末767。前から営業していて抜けていた）。上末店の位置は、12/29 に番地の代表点から店の建物の位置へ約90m直した。池之内交差点のセブン-イレブン（2027年2〜3月ごろ開店の見込み）は運用カレンダー `map-conveni-ikenouchi`。

The 対象エリアの地図 draws **three sources with different accuracy** — see the header comment of the BUS SERVICE AREA MAP block in `js/main.js`. The two that matter:

- **The 通学区域 (red line) is not traced — it is built from government open data**, and must not be redrawn by eye. It composes the five current elementary-school districts from 国土数値情報「小学校区」 (MLIT, A27-21) exactly the way the newsletter says they merge, and splits 大城小学校区 along 町丁 boundaries from the e-Stat census small-area data (Statistics Bureau): 大草・城山三丁目 go east, 城山二・四・五丁目 go west. The resulting areas are **桃花台東 20.31 km² and 桃花台西 6.89 km²** against the newsletter vol.3 published 20.3 and 6.9 — a match to the first decimal in both, which is what validates the composition. Note 城山一丁目 belongs to 桃ヶ丘小 (hence west), not to 大城小.
- The previous by-eye trace put **城山四丁目 and 高根三丁目 on the wrong side** and left **大字大山 (5.1 km²) out of the map entirely**, understating 桃花台東 by 9.05 km². If the line ever looks wrong again, re-derive it from the same two datasets rather than adjusting it by hand.
- **The 対象エリア (purple) is no longer a by-eye trace — it is read off the city's own figure.** The coloured pixels of `R9sinooka_busarea.png` are extracted by colour (`b - r > 15`), the red 学校区 line drawn on top of them is added back where it touches purple, and the result is clipped to the district polygons above and vectorised (Douglas–Peucker at 2 px ≈ 7.6 m). Error against the original figure is about one pixel (~4 m); the old trace was off by up to ~300 m. **Re-derive it the same way rather than adjusting it by hand.**
- **The area cross-checks against the city's published figures.** Inside the frame: bus area **12.28 km²**, district 20.72 km², so the walking area comes to **8.42 km²** against the published 8.7 km² (5.2 + 3.5). District outside the frame is 6.48 km², and the bus area missing from the frame is 18.5 − 12.28 = 6.22 km² — the two agree to within 0.03 km². If a future edit moves these numbers, that arithmetic is the check.
- **Inside the frame, uncoloured land inside the red line now means "walking area", not "missing from the figure"** — the frame *is* the figure. Only the land beyond the frame is undrawn. `bus_map_legend_walk` and `bus_map_caveat` were rewritten for this; do not reinstate the old "not in the original figure" wording for the in-frame area.
- **The purple is a single polygon with a hole** (a non-bus pocket on the east side, ~0.005 km²), so `js/main.js` keeps `busPolys` as an array of ring-arrays and paints with `fill-rule="evenodd"`. Do not go back to drawing `coordinates[0]` only.
- **The map frame is the city's own figure's frame.** `view_bbox` at the top of the geojson is the ground extent of `R9sinooka_busarea.png` (the 対象エリア図 on the city's `48603.html`), obtained by aligning the district boundary onto that image's 学校区 line: **1639×1179 px at 3.785 m/px**, i.e. 6203.6 × 4462.6 m. `VIEW_W = 1639` in `main.js` matches it, so one SVG unit is one pixel of the official figure and the two are at the same scale in the same frame. There is no padding — the map fills the frame exactly, as the original does; `UI_PAD` insets only the scale bar and the north arrow. 桃花台東 continues past the frame's **top edge (from about 30% in from the left) and the upper part of its right edge** — not just the north-east corner — and it is cut in the original figure too. That is intended, and `bus_map_caveat` / `bus_map_legend_line` both say the district continues beyond the top and right edges (they said "top-right corner" until 2026-09-15, which sent readers looking at the wrong place). Both district labels must stay inside `view_bbox`. Remove `view_bbox` and `main.js` falls back to fitting everything (a much wider frame that shrinks the built-up part of 桃花台 by about a third).
- **`px()`/`py()` use the real length of a degree in each axis** (`MPD_LON` / `MPD_LAT` series), not `cos(lat)` alone — the plain-cosine form stretched the map vertically by ~0.5%, which is enough to break the exact-scale match above.
- `boundary_note` on each `district` feature records the derivation; `bus_map_caveat` states the two accuracy levels to the reader; `bus_map_osm` credits OSM **plus** 国土数値情報 and e-Stat. Do not drop any of the three.
- **The legend swatches must match what is actually painted** (fixed 2026-09-15): the walking area is *inside* the red line, so it carries the pale yellow/blue district tint — it is not white, and `bus_map_legend_walk` must not call it uncoloured; the new-school swatch has the yellow (`--accent`) ring the map draws; the purple swatch uses the map's own fill/stroke values. The 表示する情報 checkboxes carry the same marks (学・園・公・店・C・神, road lines) as the map. These are legend-only changes — the map itself stays frozen.
- **The same map is also shown on `map.html`** (section `#bus-area`, added 2026-09-15 at the user's instruction). It is the same BUS SERVICE AREA MAP block — it finds its elements by id, so it runs on whichever page carries them. The layer checkboxes, legend, zoom controls and **`bus_map_caveat`** are copied from `bus.html`; **change both pages together**, and never show the map on either page without the caveat.
- **Zoom and pan were added on 2026-09-15 at the user's explicit instruction** — the one change to the frozen map's *display* so far. Only the SVG `viewBox` moves; no coordinate, colour or frame changes, and **at zoom 1 the rendering is pixel-identical to the frozen map** (checked by screenshot diff against the previous commit — keep it that way). Range is confined to the original frame, zoom 1–`MAX_ZOOM` (6). Labels, marks and line widths are redrawn at 1/√z (`SCALE_ITEMS` / `STROKES`) so they grow only √z on screen; the scale bar and north arrow stay screen-fixed and the bar switches 1 km → 500 m → 200 m → 100 m. Controls: the `.bus-map-zoom` buttons (`bus_map_zoom_in/out/reset`), Ctrl/⌘ + wheel, double-click, drag while zoomed; on touch, two fingers pinch, and one finger pans only while zoomed — at zoom 1 a single finger still scrolls the page, so the map never traps a phone reader. A plain wheel is left to page scrolling. `bus_map_zoom_hint` explains this under the map.
- **`cls: 'local'` roads are the 桃花台 main local streets (OSM `tertiary`) plus 桃花台鳥居松線** (named 桃花台・春日井線 in OSM). They live in the `localroad` layer so a reader can switch them off; the 幹線 keep the `road` layer and are drawn above them.

- **Five anchors are linked from other pages and must not be removed**: `index.html#news` (from `actions_note` on `community.html`), `community.html#qa` (from the 「ほかのページにもQ&A」 box on `faq.html`), `bus.html#area-map` (the 対象エリアの地図 heading, linked from the 通学区域とスクールバスの対象エリア section on `map.html`, added 2026-09-15), and — since the 2026-09-22 merge — `faq.html#voices` (from `community.html`, `review.html` and the `voices.html` redirect) and `faq.html#pubcom` (from `council_warn_link` on `council.html`). They carry an HTML comment saying so.
- The site's Q&A deliberately lives in three places — `faq.html`, the FAQ section of `bus.html` (`#faq`), and the よくある疑問 section of `community.html` (`#qa`). Keeping each next to its context is the point; the box at the bottom of `faq.html` (`faq_more_*`) is what stops the other two from being unreachable for a reader who treats `faq.html` as the index of questions.
