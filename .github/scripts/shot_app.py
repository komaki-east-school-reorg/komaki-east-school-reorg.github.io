#!/usr/bin/env python3
"""「ホーム画面に追加」の案内に出る見本画像（img/app/*.webp）を、実際の画面から撮り直す（2026-12-27）。手元で使う道具。

リポジトリの根で  python3 -m http.server 8123  を動かしてから
  python3 .github/scripts/shot_app.py <chromium の実体>
絵文字の字体が無い環境では □ になるので、FONTCONFIG_FILE で絵文字の字体を読ませること。撮ったら画像を目で見る。
"""
import asyncio
import io
import os
import sys

from PIL import Image
from playwright.async_api import async_playwright

OUT = "img/app"
HIDE = ".share-sticky,.to-top,.feature-cutin,.mine-notice{display:none!important}"   # 画面に重なる帯は外す
SHOTS = (("home", "index.html", 390, 693, 2, ""), ("map", "map.html", 390, 693, 2, "#town-lookup"),
         ("quiz", "quiz.html", 390, 693, 2, "main section:nth-of-type(2)"), ("wide", "map.html", 1280, 720, 1, "#town-lookup"))


async def main():
    os.makedirs(OUT, exist_ok=True)
    async with async_playwright() as pw:
        b = await pw.chromium.launch(executable_path=sys.argv[1], args=["--no-sandbox", "--disable-gpu"])
        for lang in ("ja", "en"):
            for name, url, w, h, scale, at in SHOTS:
                c = await b.new_context(timezone_id="Asia/Tokyo", locale="ja-JP", service_workers="block",
                                        viewport={"width": w, "height": h}, device_scale_factor=scale)
                p = await c.new_page()
                await p.goto(f"http://localhost:8123/{url}?lang={lang}", wait_until="load")
                await p.add_style_tag(content=HIDE)
                await p.wait_for_timeout(1500)
                if at:
                    await p.evaluate("q=>{const e=document.querySelector(q);window.scrollTo(0,e.getBoundingClientRect().top+scrollY-70)}", at)
                    await p.wait_for_timeout(500)
                Image.open(io.BytesIO(await p.screenshot())).convert("RGB").save(f"{OUT}/{name}-{lang}.webp", quality=82, method=6)
                await c.close()
        await b.close()


asyncio.run(main())
