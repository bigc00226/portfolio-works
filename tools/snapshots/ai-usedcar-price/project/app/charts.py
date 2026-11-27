"""査定画面のグラフ（サーバーで SVG を作る）。青＝上がる・査定額、赤＝下がる、帯＝10〜90% の範囲"""
from html import escape

BLUE, RED, BAND, GRID, AXIS = "#257de0", "#ec4647", "#cce3fd", "#ececec", "#c4c4c4"


def curve(km, mid, lo, hi, at, width=640, height=300):
    """走行距離 → 査定額（中央値）と 10〜90% の範囲。● は入力した走行距離"""
    L, R, T, B = 58, 16, 14, 42
    top = max(hi) * 1.05
    sx = lambda v: L + v / km[-1] * (width - L - R)
    sy = lambda v: height - B - v / top * (height - T - B)
    g = []
    step = 50 if top > 300 else 25 if top > 120 else 10
    for t in range(0, int(top) + 1, step):
        g.append(f'<line x1="{L}" x2="{width - R}" y1="{sy(t):.1f}" y2="{sy(t):.1f}" stroke="{GRID}"/>')
        g.append(f'<text x="{L - 8}" y="{sy(t) + 4:.1f}" text-anchor="end" class="tk">{t}</text>')
    for k in range(0, int(km[-1]) + 1, 30000):
        g.append(f'<text x="{sx(k):.1f}" y="{height - B + 18}" text-anchor="middle" class="tk">{k // 10000} 万</text>')
    g.append(f'<line x1="{L}" x2="{width - R}" y1="{height - B}" y2="{height - B}" stroke="{AXIS}"/>')
    band = [f"{sx(k):.1f},{sy(v):.1f}" for k, v in zip(km, hi)] + [f"{sx(k):.1f},{sy(v):.1f}" for k, v in zip(km[::-1], lo[::-1])]
    g.append(f'<polygon points="{" ".join(band)}" fill="{BAND}" opacity="0.8"/>')
    g.append(f'<path d="M{" L".join(f"{sx(k):.1f},{sy(v):.1f}" for k, v in zip(km, mid))}" fill="none" stroke="{BLUE}" stroke-width="2"/>')
    i = min(range(len(km)), key=lambda j: abs(km[j] - at))
    g.append(f'<circle cx="{sx(at):.1f}" cy="{sy(mid[i]):.1f}" r="5" fill="{BLUE}" stroke="#fff" stroke-width="2"><title>{at:,} km：{mid[i]:.1f} 万円</title></circle>')
    g.append(f'<text x="{(L + width - R) / 2}" y="{height - 6}" text-anchor="middle" class="ax">走行距離（km）</text>')
    g.append(f'<text x="14" y="{(T + height - B) / 2}" text-anchor="middle" class="ax" transform="rotate(-90 14 {(T + height - B) / 2})">万円</text>')
    return f'<svg viewBox="0 0 {width} {height}" role="img" aria-label="走行距離と査定額" class="chart">{"".join(g)}</svg>'


def reasons(items, width=640):
    """根拠（SHAP）：items = [(説明, 倍率 − 1)]。右（青）＝上がる、左（赤）＝下がる"""
    row, left = 30, 250
    mid = left + (width - left) / 2
    h = row * len(items) + 8
    top = max(abs(v) for _, v in items) or 1
    half = (width - left) / 2 - 56
    g = [f'<line x1="{mid}" x2="{mid}" y1="0" y2="{h}" stroke="{AXIS}"/>']
    for i, (name, v) in enumerate(items):
        y = 4 + i * row
        w = max(2, half * abs(v) / top)
        x = mid if v > 0 else mid - w
        g.append(f'<text x="{left - 12}" y="{y + 17}" text-anchor="end" class="lb">{escape(name)}</text>')
        g.append(f'<rect x="{x:.1f}" y="{y + 6}" width="{w:.1f}" height="15" rx="4" fill="{BLUE if v > 0 else RED}"><title>{v:+.1%}</title></rect>')
        tx = x + w + 6 if v > 0 else x - 6
        g.append(f'<text x="{tx:.1f}" y="{y + 17}" text-anchor="{"start" if v > 0 else "end"}" class="tk">{v:+.0%}</text>')
    return f'<svg viewBox="0 0 {width} {h}" role="img" aria-label="査定の根拠" class="chart">{"".join(g)}</svg>'
