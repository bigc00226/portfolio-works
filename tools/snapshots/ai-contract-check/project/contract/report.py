"""HTML のレポート：個人情報を隠した条文と、注意する条項の目印（法的な助言ではない）

    python -m contract.report data/contracts/system_hoshu.txt   → reports/system_hoshu.html
"""
import html
import sys
from pathlib import Path

from . import mask
from .checks import CHECKS, check
from .split import split

REPORTS = Path(__file__).resolve().parent.parent / "reports"
NOTE = "この結果は、契約書を読むときの確認の補助です。法的な助言ではありません。判断は、契約の内容を確かめたうえで人（必要なら専門家）が行ってください。"
CSS = """
body { margin: 0; background: #f9f9f9; color: #191919; font: 15px/1.75 "Noto Sans JP", "Yu Gothic UI", "Meiryo", sans-serif; }
main { max-width: 1040px; margin: 0 auto; padding: 28px 32px 48px; }
h1 { font-size: 22px; margin: 0 0 4px; }
.sub { color: #666; font-size: 13px; margin: 0 0 16px; }
.note { border: 1px solid #f2a600; background: #fff8e6; border-radius: 8px; padding: 10px 14px; font-size: 13.5px; margin-bottom: 18px; }
.sum { display: flex; gap: 10px; flex-wrap: wrap; margin-bottom: 18px; }
.sum div { background: #fff; border: 1px solid rgba(11,11,11,.10); border-radius: 8px; padding: 8px 14px; font-size: 13px; color: #666; }
.sum b { display: block; color: #191919; font-size: 20px; }
.art { background: #fff; border: 1px solid rgba(11,11,11,.10); border-radius: 10px; padding: 12px 18px; margin-bottom: 10px; }
.art h2 { font-size: 15.5px; margin: 0 0 6px; }
.p { display: grid; grid-template-columns: 34px 1fr; gap: 4px 8px; padding: 4px 0; }
.p .no { color: #666; text-align: right; }
.p.flag { background: #fff3f3; border-left: 4px solid #dc3c3d; margin-left: -18px; padding-left: 14px; border-radius: 2px; }
.items { margin: 4px 0 0; padding-left: 0; list-style: none; }
.items li { padding-left: 2.6em; text-indent: -2.6em; }
.badge { display: inline-block; font-size: 12.5px; font-weight: 700; color: #fff; background: #dc3c3d; border-radius: 999px; padding: 0 10px; margin: 2px 6px 2px 0; }
.pii { background: #191919; color: #fff; border-radius: 3px; padding: 0 3px; font-size: 13px; }
"""


def masked(text):
    return html.escape(mask.mask(text)).replace("［", '<span class="pii">［').replace("］", "］</span>")


def build(path):
    text = Path(path).read_text(encoding="utf-8")
    arts = split(text)
    title = text.strip().splitlines()[0]
    flags, rows = {}, []
    for a in arts:
        ps = []
        for p in a.paragraphs:
            got = check(p.full())
            for c in got:
                flags[c] = flags.get(c, 0) + 1
            badges = "".join(f'<span class="badge">{CHECKS[c]}</span>' for c in got)
            items = "".join(f"<li>（{i.no}）{masked(i.text)}</li>" for i in p.items)
            ps.append(f'<div class="p{" flag" if got else ""}"><span class="no">{p.no}</span><div>{badges}{masked(p.text)}'
                      f'{f"<ul class=items>{items}</ul>" if items else ""}</div></div>')
        rows.append(f'<section class="art"><h2>第{a.no}条（{html.escape(a.title)}）</h2>{"".join(ps)}</section>')
    total = sum(flags.values())
    summary = "".join(f"<div>{CHECKS[c]}<b>{flags.get(c, 0)}</b></div>" for c in CHECKS)
    return (f'<!DOCTYPE html><html lang="ja"><head><meta charset="utf-8"><title>{html.escape(title)} — 確認レポート</title>'
            f"<style>{CSS}</style></head><body><main><h1>{html.escape(title)} — 確認レポート</h1>"
            f'<p class="sub">{Path(path).name}・{len(arts)} 条・目印 {total} 件（個人情報と金額は［種類］に置き換え）</p>'
            f'<div class="note">⚠ {NOTE}</div><div class="sum">{summary}</div>{"".join(rows)}</main></body></html>')


def main(paths):
    REPORTS.mkdir(exist_ok=True)
    for path in paths:
        out = REPORTS / (Path(path).stem + ".html")
        out.write_text(build(path), encoding="utf-8")
        print(f"レポート → reports/{out.name}")


if __name__ == "__main__":
    main(sys.argv[1:])
