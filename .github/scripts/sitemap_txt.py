#!/usr/bin/env python3
"""sitemap.txt（URL だけを1行に1つ並べた軽いサイトマップ）を sitemap.xml から作る（2026-12-29 ユーザー指示）。

sitemap.xml は言語別の URL を全部持つので重い。検索エンジンに読まれやすいよう、
各 <url> の <loc>（日本語版の URL）だけを同じ順で並べたものを別に置く。
sitemap.xml を書き換える build_event_pages.py・build_qa_pages.py・build_pubcom_pages.py が
この render() で一緒に書き出すので、ふだんは単独で回さなくてよい。
sitemap.xml を手で直したとき（ルート直下のページを足した・消した）は単独で実行する。

使い方:  python3 .github/scripts/sitemap_txt.py          # 書き出す
         python3 .github/scripts/sitemap_txt.py --check  # 古ければ exit 1（auto_gates.py check 12）
"""
import os
import re
import sys

OUT = "sitemap.txt"


def render(xml):
    return "\n".join(re.findall(r"<loc>([^<]+)</loc>", xml)) + "\n"


def main():
    with open("sitemap.xml", encoding="utf-8") as f:
        text = render(f.read())
    old = open(OUT, encoding="utf-8").read() if os.path.exists(OUT) else None
    if "--check" in sys.argv:
        if old != text:
            print("NG: sitemap.txt が sitemap.xml と合わない → python3 .github/scripts/sitemap_txt.py を実行すること")
            sys.exit(1)
        print("OK: sitemap.txt は最新")
        return
    if old != text:
        with open(OUT, "w", encoding="utf-8") as f:
            f.write(text)
    print(f"sitemap.txt: {text.count(chr(10))} 件")


if __name__ == "__main__":
    main()
