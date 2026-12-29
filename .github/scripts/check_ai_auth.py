#!/usr/bin/env python3
"""AI（Claude）を使う処理が続けて失敗していないかを確かめる（2026-12-27）。

使い方:
  python3 .github/scripts/check_ai_auth.py --report /tmp/ai.md   （GitHub Actions。GH_TOKEN と GITHUB_REPOSITORY が要る）
  python3 .github/scripts/check_ai_auth.py --selftest            （判定だけを作り物の記録で試す）

終了コード: 0=問題なし / 3=知らせることがある（報告を書いた）/ 1=記録を読めなかった

・`CLAUDE_CODE_OAUTH_TOKEN` が切れると、見出しの翻訳・新機能アイデア・パブコメの要約など AI の処理が気づかれずに止まる。
  AI を余分に呼んで確かめることはしない。毎日の処理の「AI の手順」の成否（GitHub の実行の記録）を読むだけ。
・毎日必ず AI を呼ぶのは「Daily Feature Ideas」。ほかは仕事がある日だけなので、手順が飛ばされていても異常とはみなさない。
・1回だけの失敗（混み合い・時間切れ）では知らせない。新しい順に2回続けて失敗したとき、または3日のあいだ
  一度も成功していないときに知らせる。
"""
import argparse
import datetime
import json
import os
import subprocess
import sys

WORKFLOWS = ("feature-ideas.yml", "translate-headlines.yml", "translate-i18n.yml", "fetch-news.yml",
             "pubcom-summary.yml", "pubcom-result.yml", "quiz-candidates.yml",
             "site-review.yml", "followup-update.yml")
DAYS = 3
MARK = "claude"     # AI の手順の名前に必ず入れている語（Post … は後片づけなので数えない）


def gh(path):
    r = subprocess.run(["gh", "api", path], capture_output=True, text=True, timeout=60)
    if r.returncode:
        raise RuntimeError(r.stderr.strip()[:300])
    return json.loads(r.stdout)


def collect(now):
    """新しい順の [(終わった時刻, 処理の名前, 手順の名前, 結果, 実行のURL)]"""
    repo, since = os.environ["GITHUB_REPOSITORY"], now - datetime.timedelta(days=DAYS)
    out = []
    for wf in WORKFLOWS:
        runs = gh(f"repos/{repo}/actions/workflows/{wf}/runs?status=completed&per_page=5"
                  f"&created=%3E%3D{since:%Y-%m-%dT%H:%M:%SZ}")["workflow_runs"]
        for run in runs:
            for job in gh(f"repos/{repo}/actions/runs/{run['id']}/jobs")["jobs"]:
                for st in job.get("steps") or []:
                    n = st["name"]
                    if MARK in n.lower() and not n.startswith("Post ") and st.get("conclusion") in ("success", "failure"):
                        out.append((st.get("completed_at") or run["updated_at"], run["name"], n, st["conclusion"], run["html_url"]))
    return sorted(out, reverse=True)


def judge(steps):
    """問題があれば理由の文、無ければ None"""
    if not any(s[3] == "success" for s in steps):
        if not steps:
            return f"この{DAYS}日間、AI の手順が一度も動いていません（トークンが登録されていないか、毎日の処理が止まっています）。"
        return f"この{DAYS}日間、AI の手順が一度も成功していません。"
    if len(steps) >= 2 and steps[0][3] == steps[1][3] == "failure":
        return "AI の手順が、新しい順に2回続けて失敗しています。"
    return None


def report(reason, steps):
    rows = "\n".join(f"- {'✅' if s[3] == 'success' else '❌'} {s[0]}　[{s[1]}]({s[4]})：{s[2]}" for s in steps[:8]) or "- （記録なし）"
    return f"""{reason}

いちばん多い原因は、`CLAUDE_CODE_OAUTH_TOKEN` の期限切れです。止まるのは、見出しの翻訳・先に公開した文の訳・新機能アイデア・市の情報が変わったときの自動更新・パブコメの要約（募集中と結果）・クイズの候補です。サイトの表示と、市のページの毎日の取得は動いています。

**確かめることと直し方**
1. 下の ❌ の実行を開き、記録に `401`・`authentication`・`expired` があれば期限切れです。`limit`・`overloaded` なら混み合いや使用量の上限なので、待てば戻ります。
2. 期限切れなら、手元の端末で `claude setup-token` を実行し、出てきた値を GitHub の Settings → Secrets and variables → Actions の `CLAUDE_CODE_OAUTH_TOKEN` に入れ直します（**値はこの Issue に書かないでください**）。
3. Actions から「Daily Feature Ideas」を手で1回動かし、成功すればよいです。この Issue は、翌日の点検で自動的に閉じます。

**最近の AI の手順（新しい順）**
{rows}
"""


def selftest():
    def s(*rs):
        return [(f"2026-12-{27 - i:02d}", "w", "x (Claude)", r, "u") for i, r in enumerate(rs)]
    ok, ng = "success", "failure"
    cases = [((ok, ok), False), ((ng, ok), False), ((ng, ng, ok), True), ((ng, ng), True), ((ng,), True), ((), True), ((ok, ng, ng), False)]
    bad = [c for c, want in cases if bool(judge(s(*c))) != want]
    print("OK" if not bad else f"NG {bad}")
    return 1 if bad else 0


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--report")
    ap.add_argument("--selftest", action="store_true")
    a = ap.parse_args()
    if a.selftest:
        return selftest()
    try:
        steps = collect(datetime.datetime.now(datetime.timezone.utc))
    except Exception as e:      # 記録を読めない日は知らせない（次の日にまた見る）
        print(f"::warning::AI の実行の記録を読めませんでした: {e}")
        return 1
    reason = judge(steps)
    print(f"AI の手順 {len(steps)} 件（成功 {sum(s[3] == 'success' for s in steps)}）: {reason or '問題なし'}")
    if not reason:
        return 0
    if a.report:
        with open(a.report, "w", encoding="utf-8") as f:
            f.write(report(reason, steps))
    return 3


if __name__ == "__main__":
    sys.exit(main())
