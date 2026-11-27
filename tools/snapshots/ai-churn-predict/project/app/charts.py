"""ダッシュボードのグラフ（サーバーで SVG を作る）。色：系列 1 = 青、系列 2 = オレンジ、解約の方向 = 赤 / 継続の方向 = 青"""
from html import escape

import numpy as np

BLUE, ORANGE, RED, GRID, AXIS, INK2 = "#257de0", "#f47230", "#ec4647", "#ececec", "#c4c4c4", "#666666"
W, H, L, R, T, B = 560, 300, 52, 18, 16, 44


def gains(y, p, points=40):
    """確率の高い順に連絡したとき：連絡した割合 → 見つけた解約者の割合"""
    y = np.asarray(y)[np.argsort(-np.asarray(p), kind="stable")]
    return [(x, y[: int(round(len(y) * x))].sum() / y.sum()) for x in np.linspace(0, 1, points + 1)]


def calibration(y, p, bins=10):
    """確率の順に 10 等分：予測した確率の平均と、実際の解約率"""
    y, p = np.asarray(y), np.asarray(p)
    return [(p[i].mean(), y[i].mean()) for i in np.array_split(np.argsort(p, kind="stable"), bins)]


def _frame(xlabel, ylabel, ticks=(0, 0.25, 0.5, 0.75, 1)):
    sx = lambda v: L + v * (W - L - R)
    sy = lambda v: H - B - v * (H - T - B)
    g = []
    for t in ticks:
        g.append(f'<line x1="{L}" x2="{W - R}" y1="{sy(t):.1f}" y2="{sy(t):.1f}" stroke="{GRID}"/>')
        g.append(f'<text x="{L - 8}" y="{sy(t) + 4:.1f}" text-anchor="end" class="tk">{t:.0%}</text>')
        g.append(f'<text x="{sx(t):.1f}" y="{H - B + 18}" text-anchor="middle" class="tk">{t:.0%}</text>')
    g.append(f'<line x1="{L}" x2="{W - R}" y1="{H - B}" y2="{H - B}" stroke="{AXIS}"/>')
    g.append(f'<text x="{(L + W - R) / 2}" y="{H - 6}" text-anchor="middle" class="ax">{escape(xlabel)}</text>')
    g.append(f'<text x="14" y="{(T + H - B) / 2}" text-anchor="middle" class="ax" transform="rotate(-90 14 {(T + H - B) / 2})">{escape(ylabel)}</text>')
    return sx, sy, g


def _svg(parts, label):
    return f'<svg viewBox="0 0 {W} {H}" role="img" aria-label="{escape(label)}" class="chart">{"".join(parts)}</svg>'


def _path(pts, sx, sy):
    return "M" + " L".join(f"{sx(x):.1f},{sy(y):.1f}" for x, y in pts)


def gains_chart(series):
    """series: [(名前, 色, [(x, y)…])]。対角線 = ランダムに連絡した場合"""
    sx, sy, g = _frame("連絡した会員の割合（確率の高い順）", "見つけた解約者の割合")
    g.append(f'<line x1="{sx(0)}" y1="{sy(0)}" x2="{sx(1)}" y2="{sy(1)}" stroke="#9c9c9c" stroke-width="1.5" stroke-dasharray="5 4"/>')
    g.append(f'<line x1="{sx(0.1):.1f}" x2="{sx(0.1):.1f}" y1="{T}" y2="{H - B}" stroke="#bdbdbd" stroke-dasharray="2 3"/>')
    g.append(f'<text x="{sx(0.1) + 4:.1f}" y="{T + 10}" class="tk">上位 10%</text>')
    for name, color, pts in series:
        g.append(f'<path d="{_path(pts, sx, sy)}" fill="none" stroke="{color}" stroke-width="2"/>')
        x10, y10 = min(pts, key=lambda q: abs(q[0] - 0.1))
        g.append(f'<circle cx="{sx(x10):.1f}" cy="{sy(y10):.1f}" r="4.5" fill="{color}" stroke="#fff" stroke-width="2"><title>{escape(name)}：上位 10% で {y10:.1%}</title></circle>')
    return _svg(g, "累積ゲイン")


def calibration_chart(series):
    """series: [(名前, 色, [(予測, 実際)…])]。対角線 = 予測どおり"""
    sx, sy, g = _frame("予測した解約確率（10 等分の平均）", "実際の解約率")
    g.append(f'<line x1="{sx(0)}" y1="{sy(0)}" x2="{sx(1)}" y2="{sy(1)}" stroke="#9c9c9c" stroke-width="1.5" stroke-dasharray="5 4"/>')
    for name, color, pts in series:
        g.append(f'<path d="{_path(pts, sx, sy)}" fill="none" stroke="{color}" stroke-width="2"/>')
        for x, y in pts:
            g.append(f'<circle cx="{sx(x):.1f}" cy="{sy(y):.1f}" r="4" fill="{color}" stroke="#fff" stroke-width="2"><title>{escape(name)}：予測 {x:.1%} → 実際 {y:.1%}</title></circle>')
    return _svg(g, "確率の校正")


def bars(items, labels, color=BLUE, width=560, fmt="{:.2f}"):
    """横棒：items = [(特徴量, 値)]（値は 0 以上）"""
    row, left, right = 26, 220, 56
    h = row * len(items) + 8
    top = max(v for _, v in items) or 1
    g = []
    for i, (name, v) in enumerate(items):
        y = 4 + i * row
        w = max(2, (width - left - right) * v / top)
        g.append(f'<text x="{left - 10}" y="{y + 16}" text-anchor="end" class="lb">{escape(labels.get(name, name))}</text>')
        g.append(f'<rect x="{left}" y="{y + 5}" width="{w:.1f}" height="14" rx="4" fill="{color}"><title>{escape(name)} {fmt.format(v)}</title></rect>')
        g.append(f'<text x="{left + w + 6:.1f}" y="{y + 16}" class="tk">{fmt.format(v)}</text>')
    return f'<svg viewBox="0 0 {width} {h}" role="img" aria-label="SHAP" class="chart">{"".join(g)}</svg>'


def contributions(items, labels, width=760):
    """1 人の SHAP：items = [(説明, 寄与)]。右（赤）= 解約の方向、左（青）= 継続の方向"""
    row, left, mid = 28, 300, 300 + (width - 300) / 2
    h = row * len(items) + 30
    top = max(abs(v) for _, v in items) or 1
    half = (width - left) / 2 - 50
    g = [f'<line x1="{mid}" x2="{mid}" y1="0" y2="{h - 24}" stroke="{AXIS}"/>',
         f'<text x="{mid + 8}" y="{h - 6}" class="tk">解約の方向 →</text>',
         f'<text x="{mid - 8}" y="{h - 6}" text-anchor="end" class="tk">← 継続の方向</text>']
    for i, (name, v) in enumerate(items):
        y = 2 + i * row
        w = max(2, half * abs(v) / top)
        x = mid if v > 0 else mid - w
        g.append(f'<text x="{left - 12}" y="{y + 17}" text-anchor="end" class="lb">{escape(labels.get(name, name))}</text>')
        g.append(f'<rect x="{x:.1f}" y="{y + 6}" width="{w:.1f}" height="15" rx="4" fill="{RED if v > 0 else BLUE}"><title>{v:+.3f}</title></rect>')
        tx = x + w + 6 if v > 0 else x - 6
        g.append(f'<text x="{tx:.1f}" y="{y + 17}" text-anchor="{"start" if v > 0 else "end"}" class="tk">{v:+.2f}</text>')
    return f'<svg viewBox="0 0 {width} {h}" role="img" aria-label="SHAP" class="chart">{"".join(g)}</svg>'
