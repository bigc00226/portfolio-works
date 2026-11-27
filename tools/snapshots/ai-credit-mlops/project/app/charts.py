"""運用の画面のグラフ（サーバーで SVG にする）"""
from markupsafe import Markup

BLUE, ORANGE, GREY = "#2563eb", "#f59e0b", "#cbd5e1"


def daily(days, w=640, h=180):
    """日ごとの申込：champion（青）と challenger（橙）の積み上げ"""
    top = max((a + b for _, a, b in days), default=1)
    bw = (w - 20) / max(len(days), 1)
    out = []
    for i, (d, a, b) in enumerate(days):
        x = 10 + i * bw
        ha, hb = (h - 34) * a / top, (h - 34) * b / top
        out.append(f'<rect x="{x + 4:.1f}" y="{h - 20 - ha:.1f}" width="{bw - 8:.1f}" height="{ha:.1f}" fill="{BLUE}"/>')
        out.append(f'<rect x="{x + 4:.1f}" y="{h - 20 - ha - hb:.1f}" width="{bw - 8:.1f}" height="{hb:.1f}" fill="{ORANGE}"/>')
        out.append(f'<text x="{x + bw / 2:.1f}" y="{h - 5}" text-anchor="middle">{d}</text>')
    return Markup(f'<svg viewBox="0 0 {w} {h}" class="chart">{"".join(out)}</svg>')


def bins(ref, cur, w=320, h=120):
    """PSI のビンごとの割合：基準（灰）と本番（青）。左ほど値が小さい"""
    top = max(max(ref), max(cur))
    bw = (w - 10) / len(ref)
    out = []
    for i, (p, q) in enumerate(zip(ref, cur)):
        x = 5 + i * bw
        hp, hq = (h - 24) * p / top, (h - 24) * q / top
        out.append(f'<rect x="{x + 2:.1f}" y="{h - 18 - hp:.1f}" width="{bw / 2 - 2:.1f}" height="{hp:.1f}" fill="{GREY}"/>')
        out.append(f'<rect x="{x + bw / 2:.1f}" y="{h - 18 - hq:.1f}" width="{bw / 2 - 2:.1f}" height="{hq:.1f}" fill="{BLUE}"/>')
    out.append(f'<line x1="0" y1="{h - 18}" x2="{w}" y2="{h - 18}" stroke="#94a3b8"/>')
    out.append(f'<text x="4" y="{h - 4}">小さい</text><text x="{w - 4}" y="{h - 4}" text-anchor="end">大きい</text>')
    return Markup(f'<svg viewBox="0 0 {w} {h}" class="chart">{"".join(out)}</svg>')
