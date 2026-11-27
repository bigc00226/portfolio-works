"""グラフはサーバーで SVG に（棒は下を基準に、文字は黒と灰色、色は 1 系列 1 色）"""
from markupsafe import Markup

W, H, L, B, T = 1180, 230, 46, 34, 14  # 幅・高さ・左の余白・下の余白・上の余白


def _axis(top, unit, ticks=4):
    out = []
    for i in range(ticks + 1):
        v = top * i / ticks
        y = H - B - (H - B - T) * i / ticks
        out.append(f'<line x1="{L}" x2="{W}" y1="{y:.1f}" y2="{y:.1f}" class="grid"/>'
                   f'<text x="{L - 6}" y="{y + 4:.1f}" class="tick" text-anchor="end">{v:,.0f}</text>')
    out.append(f'<text x="{L}" y="10" class="unit">{unit}</text>')
    return "".join(out)


def _nice(v):
    for step in (5, 10, 20, 25, 50, 100, 200, 250, 500, 1000):
        if v <= step * 4:
            return step * 4
    return v


def month(days, selected):
    """11 月の日ごとの予測（休日は薄く、選んだ日は枠）。棒は日のページへのリンク"""
    top = _nice(max(x["calls"] for x in days))
    bw = (W - L) / len(days)
    bars = []
    for i, x in enumerate(days):
        h = (H - B - T) * x["calls"] / top
        cls = "bar off" if x["off"] else "bar"
        sel = " sel" if x["day"] == selected else ""
        day = int(x["day"][8:])
        bars.append(f'<a href="/?day={x["day"]}"><title>{x["day"][5:].replace("-", "/")} {x["name"]} 予測 {x["calls"]:,} 件</title>'
                    f'<rect x="{L + i * bw + 2:.1f}" y="{H - B - h:.1f}" width="{bw - 4:.1f}" height="{h:.1f}" rx="3" class="{cls}{sel}"/>'
                    f'<text x="{L + i * bw + bw / 2:.1f}" y="{H - B + 14}" class="tick{sel}" text-anchor="middle">{day}</text>'
                    + (f'<text x="{L + i * bw + bw / 2:.1f}" y="{H - B + 28}" class="note" text-anchor="middle">{x["name"][:2]}</text>' if x["name"] else "")
                    + "</a>")
    return Markup(f'<svg viewBox="0 0 {W} {H}" class="chart">{_axis(top, "件／日")}{"".join(bars)}</svg>')


def slots(rows, key, unit, color, inner=None):
    """30 分ごとの棒（inner があれば、その値を内側に濃く重ねる：例 シフトの人数のうち電話に出る人数）"""
    top = _nice(max(r[key] for r in rows))
    bw = (W - L) / len(rows)
    out = []
    for i, r in enumerate(rows):
        x = L + i * bw + 3
        h = (H - B - T) * r[key] / top
        out.append(f'<rect x="{x:.1f}" y="{H - B - h:.1f}" width="{bw - 6:.1f}" height="{h:.1f}" rx="3" fill="{color}" opacity="{0.35 if inner else 1}"><title>{r["slot"]} {r[key]:,.0f}</title></rect>')
        if inner:
            hi = (H - B - T) * r[inner] / top
            out.append(f'<rect x="{x:.1f}" y="{H - B - hi:.1f}" width="{bw - 6:.1f}" height="{hi:.1f}" rx="3" fill="{color}"><title>{r["slot"]} 電話に出る {r[inner]} 人</title></rect>')
        if i % 2 == 0:
            out.append(f'<text x="{x + (bw - 6) / 2:.1f}" y="{H - B + 14}" class="tick" text-anchor="middle">{r["slot"]}</text>')
    return Markup(f'<svg viewBox="0 0 {W} {H}" class="chart">{_axis(top, unit)}{"".join(out)}</svg>')


def bias(b):
    """検証の平日の 30 分ごとのずれ（0 を中心に上下）"""
    items = list(b.items())
    lim = max(0.05, max(abs(v) for _, v in items))
    bw = (W - L) / len(items)
    mid = (H - B + T) / 2
    out = [f'<line x1="{L}" x2="{W}" y1="{mid}" y2="{mid}" class="base"/>',
           f'<text x="{L - 6}" y="{T + 4}" class="tick" text-anchor="end">+{lim:.0%}</text>',
           f'<text x="{L - 6}" y="{H - B + 4}" class="tick" text-anchor="end">−{lim:.0%}</text>']
    for i, (s, v) in enumerate(items):
        h = (mid - T) * abs(v) / lim
        y = mid - h if v > 0 else mid
        out.append(f'<rect x="{L + i * bw + 3:.1f}" y="{y:.1f}" width="{bw - 6:.1f}" height="{max(h, 1):.1f}" class="{"pos" if v > 0 else "neg"}"><title>{s} {v:+.1%}</title></rect>')
        if i % 2 == 0:
            out.append(f'<text x="{L + i * bw + bw / 2:.1f}" y="{H - B + 14}" class="tick" text-anchor="middle">{s}</text>')
    return Markup(f'<svg viewBox="0 0 {W} {H}" class="chart">{"".join(out)}</svg>')
