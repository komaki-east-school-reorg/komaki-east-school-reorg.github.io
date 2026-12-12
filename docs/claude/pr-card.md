# PR カード（地域の団体のお知らせを載せるときのひな形）

2026-11-02〜12-12 に「桃花台を考える会」の仲間募集のカードを3ページに載せた。2026-12-13 にユーザー指示で削除し、同じような依頼があったときに使い回せるように、この手順を残した。

- 実物は git で見られる：最初の形は `4a8a6233`、最後の形（クリスマス版のポスター・14言語）は `306d5474`。例：`git show 306d5474:community.html`、`git show 306d5474:data/i18n/en.json`（キーは `pr_tk_*`）。
- **残してある共通の部品**：`css/style.css` の `.pr-card` 一式、期限の翌日に自動で隠す仕組み（`data-expires`、`js/main.js` の DATED TEXT）、期限切れの警告（`auto_gates.py` 10b、`check_ops_calendar.py`）。

## 守ること

- 載せる相手・ページ・期限は**ユーザーが決める**。頼まれていない団体のカードを作らない。
- **「PR」の印と断り書き（`_note`）を外さない。** スマートフォンでは、この2つが見出しとポスターより先に出る（CSS で並べ替え済み）。
- 更新履歴（`data/site-updates.json`）には載せない。
- Instagram は機械で読まない。ポスターの画像と内容はユーザーから受け取る。個人名・個人の住所は書かない。
- 画像の文字は、隣の文で読めるようにする。画像のリンクは本文のリンクと同じ行き先なので、読み上げと Tab から外してある。
- ポスターに書かれた催しは、カードとは別に予定としても載せる（`schedule.html`＋`data/events.json`。`docs/claude/pages-community.md`）。

## HTML

`xx` は団体の短い名前、`ACCOUNT` はリンク先のアカウント、日付は載せる最後の日。`index.html` と `community.html` では `#community-actions-container` の下に置く。

```html
<!-- PR（YYYY-MM-DD ユーザー指示）：◯◯の△△。ひな形と消すときの手順は docs/claude/pr-card.md -->
<aside class="pr-card" data-expires="YYYY-MM-DD">
  <a class="pr-card-pic" href="https://www.instagram.com/ACCOUNT/" target="_blank" rel="noopener" tabindex="-1" aria-hidden="true"><img src="img/pr-xx.webp" alt="" width="720" height="1018" loading="lazy" decoding="async"></a>
  <div class="pr-card-body">
    <span class="pr-badge">PR</span>
    <p class="pr-card-h" data-i18n="pr_xx_h">見出し（だれが、何を）</p>
    <p class="pr-card-p" data-i18n-html="pr_xx_p">どんな団体か。何を知らせたいか。日時と場所。</p>
    <p class="pr-card-link"><a href="https://www.instagram.com/ACCOUNT/" target="_blank" rel="noopener" data-i18n="pr_xx_link">Instagram（@ACCOUNT）を見る</a></p>
    <p class="pr-card-note" data-i18n="pr_xx_note">市民活動団体からのお知らせです。市の募集ではありません。</p>
  </div>
</aside>
```

`schedule.html` では、予定の一覧の節と「市公式サイト お知らせ」の節の間に、期限つきの節で囲んで置く（カードが隠れたあとに空の節が残らないように）。

```html
<section class="section pr-section" data-expires="YYYY-MM-DD">
  <div class="container">
    <!-- ここに上の aside.pr-card -->
  </div>
</section>
```

期限より先に古くなる一文は、`pr_xx_p` の中で `<span data-until="YYYY-MM-DD">…</span>` に入れると、その日の翌日に消える。

## 断り書き（`pr_xx_note`）の訳

募集でない知らせのときは「市の募集ではありません」を内容に合わせて直し、訳も直す。外国語の末尾の「日本語」は、リンク先が日本語であることの案内。

| 辞書 | 文 |
|---|---|
| `ja` | 市民活動団体からのお知らせです。市の募集ではありません。 |
| `ja-kids` | まちの 人の グループからの お知らせです。市の ぼしゅうでは ありません。 |
| `en` | A notice from a citizens’ group. This is not a city recruitment. (In Japanese) |
| `pt` | Aviso de um grupo de cidadãos. Não é um recrutamento da prefeitura. (Em japonês) |
| `vi` | Thông báo từ một nhóm người dân. Đây không phải đợt tuyển của thành phố. (Bằng tiếng Nhật) |
| `tl` | Paunawa mula sa isang grupo ng mga mamamayan. Hindi ito recruitment ng lungsod. (Sa Japanese) |
| `es` | Aviso de un grupo de ciudadanos. No es una convocatoria de la ciudad. (En japonés) |
| `zh` | 这是市民活动团体的通知，不是市里的招募。（日语） |
| `id` | Pemberitahuan dari kelompok warga. Ini bukan perekrutan oleh kota. (Dalam bahasa Jepang) |
| `ko` | 시민활동단체의 안내입니다. 시의 모집이 아닙니다. (일본어) |
| `ne` | नागरिक समूहको सूचना हो। यो सहरको भर्ती होइन। (जापानीमा) |
| `tr` | Bir vatandaş grubunun duyurusudur. Şehrin bir üye alımı değildir. (Japonca) |
| `my` | ပြည်သူ့အဖွဲ့တစ်ခု၏ အသိပေးချက်ဖြစ်သည်။ မြို့၏ ခေါ်ယူမှု မဟုတ်ပါ။ (ဂျပန်ဘာသာ) |
| `ur` | ایک شہری گروپ کا نوٹس۔ یہ شہر کی بھرتی نہیں۔ (جاپانی میں) |
| `th` | ประกาศจากกลุ่มพลเมือง ไม่ใช่การรับสมัครของเมือง (ภาษาญี่ปุ่น) |

## 載せるとき

1. 画像を幅720pxの webp にして `img/pr-xx.webp` に置き、HTML の `width`・`height` を実寸に合わせる。`files.txt` に1行足す。
2. `pr_xx_h`・`pr_xx_p`・`pr_xx_link`・`pr_xx_note` を、15の辞書（14言語と `ja-kids`）に足す。
3. リンク先を許可する：`.github/scripts/auto_gates.py` の `PERMITTED_INSTAGRAM`（アカウント → 載せるページ）、`docs/claude/links.md`、`CONTRIBUTING.txt` 規則1、`README.md`。Instagram 以外のサイトなら、同じファイルのほかの `PERMITTED_*` の表を使う。
4. カードを置き、`data-expires` を最後の日にする。
5. `data/ops_calendar.json` に1件足す（`due` は最後の日、`covers` は `auto-expires-YYYY-MM-DD`、`how` に「次の画像があれば差し替え、無ければ下の手順で消す」）。
6. `build_page_dicts.py` → `build_search_index.py` → `build_crosslinks.py` → `build_llms.py`。`auto_gates.py` と `site_lint.py` を通し、PC とスマートフォンの幅で見る。

## 終わったとき

次のものを消し、上の 6 をもう一度行う：3ページのカード（`schedule.html` は節ごと）、15の辞書の `pr_xx_*`、画像と `files.txt` の行、3 で足した許可、`data/ops_calendar.json` の項目。CSS とこのファイルは残す。予定として載せた催しの記録も残す。
