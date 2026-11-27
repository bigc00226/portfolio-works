"""合成データ：選果ラインのカメラの代わりに、いちごの画像をコードで描く（実在の写真は使っていない）

果実ごとに形・着色・傷み・かびを決め、トレイの上の果実をローラーで回しながら 4 方向から撮った画像を描く。
等級は「みほん選果場の基準（架空）」で決まる（docs/plan.md）。

    python scripts/render.py   → data/images/*.jpg・data/labels.csv・data/masks/*.png・reports/samples.png
"""
import csv
import math
from multiprocessing import Pool
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parents[1]
DATA, REPORTS = ROOT / "data", ROOT / "reports"
SIZE = 256              # カメラの画像（果実のまわりを切り出した大きさ）
RS = 384                # 1.5 倍で描いて縮める（ふちを滑らかに）
VIEWS = 4               # 1 果につき 4 枚（ローラーで約 17 度ずつ回して撮る）
GRADES = ["秀", "優", "良", "規格外"]
# 収穫日ごとの果実の数：11/1〜11/3 は学習と検証、11/4 の朝はテスト、line は選果ラインの画面で流す分
DAYS = [("2026-11-01", 240), ("2026-11-02", 240), ("2026-11-03", 240), ("2026-11-04", 240), ("line", 24)]


def grade(f):
    """みほん選果場の基準（架空）"""
    if f["defect"] == "mold" or (f["defect"] == "bruise" and f["dsize"] >= 0.16) or f["deform"] >= 0.70 or f["color"] < 0.60:
        return "規格外"
    if f["defect"] == "bruise" or f["deform"] >= 0.45 or f["color"] < 0.75:
        return "良"
    if f["deform"] >= 0.25 or f["color"] < 0.90:
        return "優"
    return "秀"


def sample_fruit(rng, fid, day):
    f = {
        "fruit_id": fid, "day": day,
        "color": round(float(1 - 0.65 * rng.beta(1.0, 4.5)), 3),    # 着色度（表面の赤い部分の割合）
        "deform": round(float(0.95 * rng.beta(1.0, 3.6)), 3),       # 形の乱れ（0 = きれいな円すい形）
        "defect": "none", "dsize": 0.0,
    }
    u = rng.random()
    if u < 0.02:
        f["defect"], f["dsize"] = "mold", round(float(rng.uniform(0.10, 0.24)), 3)     # 灰色かび
    elif u < 0.09:
        f["defect"], f["dsize"] = "bruise", round(float(rng.uniform(0.08, 0.24)), 3)   # 傷み
    f["grade"] = grade(f)
    # 見た目の個体差（等級には関係しない）
    f["shape"] = dict(
        length=rng.uniform(1.20, 1.45), width=rng.uniform(0.62, 0.74), tip=rng.uniform(1.3, 2.3),
        shoulder=rng.uniform(0.22, 0.34), tint=rng.normal(0, 1), seed=int(rng.integers(1 << 30)),
        harm=rng.normal(0, 1, (3, 2)), bend=rng.uniform(-1, 1), leaves=int(rng.integers(8, 11)),
        dpos=(rng.uniform(0.35, 0.80), rng.uniform(-0.6, 0.6)),   # 傷・かびの位置（長さ方向・回転の角度）
    )
    return f


def smooth(a, b, x):
    k = np.clip((x - a) / (b - a), 0, 1)
    return k * k * (3 - 2 * k)


def hash2(i, j, s):
    return np.modf(np.abs(np.sin(i * 12.9898 + j * 78.233 + (s % 1000) * 0.37) * 43758.5453))[0]


def value_noise(rng, n, cells):
    """なめらかな乱数の模様（n×n、cells×cells の格子を補間）"""
    g = rng.random((cells + 2, cells + 2)).astype(np.float32)
    x = np.linspace(0, cells, n, dtype=np.float32)
    i = x.astype(int)
    k = smooth(0, 1, x - i)
    rows = g[i] * (1 - k)[:, None] + g[i + 1] * k[:, None]
    return rows[:, i] * (1 - k)[None, :] + rows[:, i + 1] * k[None, :]


def profile(t, sh):
    """縦の位置 t（0 = へた、1 = 先端）の太さ（0〜1）：肩は丸く、先端に向かって細くなる"""
    c = sh["shoulder"]
    t = np.clip(t, 0, 1)
    upper = (1 - np.clip((c - t) / c, 0, 1) ** 2.5) ** 0.5
    lower = (1 - np.clip((t - c) / (1 - c), 0, 1) ** sh["tip"]) ** 0.5
    return np.where(t < c, upper, lower)


def draw(f, view, rng):
    """1 枚の画像（RS×RS で描いて SIZE×SIZE に縮める）と、傷・かびが写っている所のマスク"""
    sh, n = f["shape"], RS
    yy, xx = np.mgrid[0:n, 0:n].astype(np.float32)
    u, v = xx / (n / 2) - 1, yy / (n / 2) - 1
    # 撮り方：トレイの上の向き・位置、ローラーで回した角度、照明は 1 枚ごとに変わる
    theta = rng.uniform(0, 2 * math.pi)
    phi = -0.45 + 0.30 * view + rng.uniform(-0.05, 0.05)
    cx, cy = rng.uniform(-0.05, 0.05), rng.uniform(-0.05, 0.05)
    scale, light, temp = rng.uniform(0.96, 1.04), rng.uniform(0.93, 1.07), rng.uniform(-1, 1)
    L, W = sh["length"] * scale, sh["width"] * sh["length"] * scale
    ct, st = math.cos(theta), math.sin(theta)
    X = (u - cx) * ct + (v - cy) * st                               # 果実の座標（Y：へた → 先端）
    Y = -(u - cx) * st + (v - cy) * ct
    t = (Y + L / 2) / L
    tc = np.clip(t, 0, 1)
    w = W / 2 * profile(tc, sh)
    dw = W / 2 * (profile(tc + 0.01, sh) - profile(tc - 0.01, sh)) / 0.02 / L

    # 変形：立体の半径を回転の角度 α の関数でゆがめる（どの向きから見ても同じ果実になる）
    d, hm = f["deform"], sh["harm"]

    def radius(alpha):
        g = (hm[0, 0] * np.cos(2 * alpha) + hm[0, 1] * np.sin(2 * alpha)) * (0.4 + tc) \
            + (hm[1, 0] * np.cos(3 * alpha + 6 * tc) + hm[1, 1] * np.sin(alpha)) * tc \
            + hm[2, 0] * np.sin(2 * math.pi * (2 + abs(hm[2, 1])) * tc + alpha) * tc * 0.6
        return w * (1 + 0.22 * d * g)

    bend = 2 * d * sh["bend"] * W * np.clip(tc - sh["shoulder"], 0, 1) ** 2
    xr, xl = bend + radius(phi + math.pi / 2), bend - radius(phi - math.pi / 2)
    inside = (t > 0) & (t < 1) & (X > xl) & (X < xr)
    s = np.clip(2 * (X - xl) / np.maximum(xr - xl, 1e-6) - 1, -1, 1)
    a = phi + np.arcsin(s)                                          # 表面の位置（回転の角度）
    z = np.sqrt(1 - s * s)

    # 光：左上から。回転体の法線で陰影、表面のつや（鏡面反射）
    nn = np.sqrt(s * s + dw * dw * 0.36 + z * z) + 1e-6
    nx, ny, nz = s / nn, -0.6 * dw / nn, z / nn
    ix, iy = nx * ct - ny * st, nx * st + ny * ct
    lam = np.clip(-0.45 * ix - 0.55 * iy + 0.70 * nz, 0, 1)
    spec = np.clip((-0.45 * ix - 0.55 * iy + 1.70 * nz) / 1.84, 0, 1) ** 38

    # 色：先端から赤くなる。赤くなりかけの所は朱色（熟していないほど広い）、着色度の残り（へたの側）は白〜黄緑
    col = f["color"]
    edge = value_noise(np.random.default_rng(sh["seed"]), n, 6)
    tb = (1 - col) * 1.3 - 0.02 + (edge - 0.5) * 0.10
    m = smooth(tb - 0.05, tb + 0.05, t)[..., None]
    ripe = min(max((col - 0.55) / 0.45, 0), 1)
    band = 0.10 + 0.25 * (1 - ripe)
    young = np.clip(1 - (t - tb) / band, 0, 1)[..., None] ** 1.5
    red = np.array([0.68 + 0.02 * sh["tint"], 0.04, 0.07], np.float32) * (1 - young) + np.array([0.90, 0.30, 0.20], np.float32) * young
    wz = np.clip(1 - t / max(float(tb.mean()), 0.05), 0, 1)[..., None] * 0.6
    pale = np.array([0.92, 0.91, 0.74], np.float32) * (1 - wz) + np.array([0.78, 0.86, 0.58], np.float32) * wz
    mid = np.exp(-((t - tb) / 0.04) ** 2)[..., None] * 0.45
    rgb = (pale * (1 - m) + red * m) * (1 - mid) + np.array([0.96, 0.62, 0.52], np.float32) * mid

    # 種（そう果）：表面の格子（縦 t × 回転 α）にくぼみと黄色の粒
    row = np.round(t / 0.052)
    per = np.maximum(6, np.round(30 * np.sqrt(np.clip(profile(row * 0.052, sh), 0, 1))))
    off = (row % 2) * 0.5
    colm = np.round(a / (2 * math.pi) * per - off)
    tcen = (row + 0.35 * (hash2(row, colm, sh["seed"]) - 0.5)) * 0.052
    acen = (colm + off + 0.35 * (hash2(colm, row, sh["seed"] + 7) - 0.5)) * 2 * math.pi / per
    dist = np.sqrt(((t - tcen) * L / 0.0105) ** 2 + ((a - acen) * radius(a) / (0.0072 * (0.55 + 0.45 * z))) ** 2)
    seeds = (dist < 1) & (tcen > 0.06) & (tcen < 0.97)
    pit = smooth(1.9, 1.0, dist) * (dist >= 1) * (tcen > 0.06)
    seedc = np.array([0.93, 0.78, 0.26], np.float32) * m + np.array([0.70, 0.76, 0.36], np.float32) * (1 - m)

    # 傷み・かび：果実の表面の位置（長さ方向・回転の角度）→ この向きで写る位置
    dmask = np.zeros((n, n), bool)
    gloss = 1.0
    if f["defect"] != "none":
        td, ad = sh["dpos"]
        r0 = f["dsize"] * W
        rd = np.sqrt(((t - td) * L) ** 2 + (np.angle(np.exp(1j * (a - ad))) * w) ** 2)
        rd = rd * (0.85 + 0.3 * value_noise(np.random.default_rng(sh["seed"] + 1), n, 9))
        if f["defect"] == "bruise":
            k = smooth(r0, r0 * 0.55, rd) * inside
            rgb = rgb * (1 - 0.85 * k[..., None]) + np.array([0.40, 0.12, 0.13], np.float32) * 0.85 * k[..., None]
            lam = lam * (1 - 0.25 * k)
        else:
            fuzz = value_noise(np.random.default_rng(sh["seed"] + 2), n, 60)
            k = smooth(r0, r0 * 0.7, rd) * inside
            rim = smooth(r0 * 1.35, r0, rd) * (1 - k) * inside
            mold = np.array([0.70, 0.69, 0.64], np.float32) * (0.8 + 0.4 * fuzz[..., None])
            rgb = rgb * (1 - 0.7 * rim[..., None]) + np.array([0.42, 0.20, 0.14], np.float32) * 0.7 * rim[..., None]
            rgb = rgb * (1 - k[..., None]) + mold * k[..., None]
            seeds &= k < 0.3
        gloss = 1 - 0.85 * k
        dmask = k > 0.5
    rgb = np.where(seeds[..., None], seedc, rgb * (1 - 0.35 * pit[..., None]))
    fruit = rgb * (0.32 + 0.78 * lam)[..., None] + (0.55 * spec * gloss * (0.6 + 0.4 * m[..., 0]))[..., None]

    # 背景：トレイ（白っぽい樹脂のくぼみ）と果実の影
    r2 = u * u + v * v
    tray = np.array([0.86, 0.87, 0.89], np.float32) * ((0.99 - 0.03 * r2) * (0.90 + 0.10 * smooth(0.92, 0.80, np.sqrt(r2))))[..., None]
    sm = Image.fromarray((inside * 255).astype(np.uint8)).resize((n // 4, n // 4), Image.BILINEAR)
    sm = sm.transform(sm.size, Image.AFFINE, (1, 0, -5, 0, 1, -6)).filter(ImageFilter.GaussianBlur(3)).resize((n, n), Image.BILINEAR)
    tray = tray * (1 - 0.30 * np.asarray(sm, np.float32)[..., None] / 255)
    out = np.where(inside[..., None], fruit, tray)

    # へた（がく）：上の端から放射状に広がる葉。手前の葉は肩にかかる。計算は根元のまわりだけ
    top = -L / 2 + 0.02
    px, py = (cx - top * st + 1) * n / 2, (cy + top * ct + 1) * n / 2
    R = int((0.55 * W + 0.10) * n / 2)                              # いちばん長い葉まで
    y0, y1, x0, x1 = max(0, int(py) - R), min(n, int(py) + R), max(0, int(px) - R), min(n, int(px) + R)
    if y1 > y0 and x1 > x0:
        Xw, Yw = X[y0:y1, x0:x1], Y[y0:y1, x0:x1] - top
        win = out[y0:y1, x0:x1]
        lr = np.random.default_rng(sh["seed"] + 3)
        leaves = [(2 * math.pi * (j + lr.uniform(-0.2, 0.2)) / sh["leaves"], lr.random()) for j in range(sh["leaves"])]
        calyx = np.zeros(win.shape[:2], bool)
        for beta, size in sorted(leaves, key=lambda b: math.cos(b[0] - phi)):   # 奥の葉から描く
            rel = math.atan2(math.sin(beta - phi), math.cos(beta - phi))
            front = math.cos(rel) > 0.25
            ang = (math.pi / 2 + 0.9 * math.sin(rel)) if front else (-math.pi / 2 + 1.25 * math.sin(rel))
            length = W * (0.36 + 0.16 * size) * (0.75 if front else 0.55 + 0.45 * abs(math.sin(rel)))
            dx, dy = math.cos(ang), math.sin(ang)
            q = (Xw * dx + Yw * dy) / length
            across = np.abs(-Xw * dy + Yw * dx)
            half = length * 0.34 * np.sqrt(np.clip(q * (1 - q), 0, 1))
            leaf = (q > 0) & (q < 1) & (across < half)
            g = np.array([0.20, 0.46, 0.14], np.float32) * (0.75 + 0.35 * q[..., None]) * (1 - 0.25 * (across < half * 0.12))[..., None]
            g = g * (0.65 + 0.35 * (1 - across / np.maximum(half, 1e-6)))[..., None] * light
            win[leaf] = g[leaf]
            calyx |= leaf
        stem = (np.abs(Xw + Yw * 0.15) < 0.018) & (Yw < 0) & (Yw > -0.09)
        win[stem] = np.array([0.36, 0.50, 0.20], np.float32)
        dmask[y0:y1, x0:x1] &= ~(calyx | stem)

    # カメラ：明るさ・色温度のゆらぎとノイズ
    out = np.clip(out * light * np.array([1 + 0.035 * temp, 1.0, 1 - 0.035 * temp], np.float32), 0, 1)
    im = Image.fromarray((out * 255).astype(np.uint8)).resize((SIZE, SIZE), Image.LANCZOS)
    arr = np.asarray(im, np.float32) + rng.normal(0, 1.6, (SIZE, SIZE, 3))
    im = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8))
    mask = Image.fromarray((dmask * 255).astype(np.uint8)).resize((SIZE, SIZE), Image.BILINEAR)
    return im, mask


def font(size):
    for p in ["C:/Windows/Fonts/YuGothM.ttc", "C:/Windows/Fonts/meiryo.ttc", "C:/Windows/Fonts/msgothic.ttc"]:
        if Path(p).exists():
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()


def contact_sheet(rows, path, per=8, cell=128):
    """等級ごとに per 果（1 枚目）を並べた見本"""
    sheet = Image.new("RGB", (96 + per * (cell + 6), 4 * (cell + 28) + 10), (30, 30, 30))
    dr = ImageDraw.Draw(sheet)
    for gi, g in enumerate(GRADES):
        pick = [r for r in rows if r["grade"] == g and r["view"] == "0" and r["day"] != "line"][:per]
        y = 10 + gi * (cell + 28)
        dr.text((12, y + cell // 2 - 16), g, fill=(240, 240, 240), font=font(26 if len(g) == 1 else 20))
        for k, r in enumerate(pick):
            x = 96 + k * (cell + 6)
            sheet.paste(Image.open(DATA / "images" / r["image"]).resize((cell, cell), Image.LANCZOS), (x, y))
            note = {"mold": "かび", "bruise": "傷み"}.get(r["defect"], f"着色 {float(r['color']):.0%}")
            dr.text((x + 2, y + cell + 4), f"{r['fruit_id']} {note}", fill=(200, 200, 200), font=font(14))
    path.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(path)


def render_fruit(job):
    """1 果ぶん（4 枚）。乱数は果実の番号から作るので、何度作っても同じ画像になる"""
    k, day = job
    rng = np.random.default_rng([20261104, k])
    f = sample_fruit(rng, f"F{k:04d}", day)
    rows = []
    for vw in range(VIEWS):
        name = f"{f['fruit_id']}_{vw}.jpg"
        im, mask = draw(f, vw, rng)
        im.save(DATA / "images" / name, quality=92)
        if f["defect"] != "none":
            mask.save(DATA / "masks" / name.replace(".jpg", ".png"))
        rows.append({"image": name, "fruit_id": f["fruit_id"], "view": vw, "day": day, "grade": f["grade"],
                     "color": f["color"], "deform": f["deform"], "defect": f["defect"], "dsize": f["dsize"]})
    return rows


def main():
    for d in ("images", "masks"):
        (DATA / d).mkdir(parents=True, exist_ok=True)
    jobs, k = [], 0
    for day, count in DAYS:
        jobs += [(k + i + 1, day) for i in range(count)]
        k += count
    rows = []
    with Pool(3) as pool:                                           # 3 プロセスで並べて描く
        for r in pool.imap(render_fruit, jobs, chunksize=6):
            rows += r
            if len(rows) // VIEWS in {c for c in np.cumsum([c for _, c in DAYS])}:
                day = r[0]["day"]
                print(f"{day:>10}  {dict(DAYS)[day]:>4} 果  {dict(DAYS)[day] * VIEWS:>5} 枚", flush=True)
    with open(DATA / "labels.csv", "w", newline="", encoding="utf-8") as fp:
        wr = csv.DictWriter(fp, fieldnames=list(rows[0]))
        wr.writeheader()
        wr.writerows(rows)
    fruits = {r["fruit_id"]: r for r in rows if r["day"] != "line"}
    print(f"合計 {len(fruits):,} 果・{len(fruits) * VIEWS:,} 枚（＋ライン用 {len(rows) // VIEWS - len(fruits)} 果）→ data/images/（{SIZE}×{SIZE} の JPEG）")
    for g in GRADES:
        nf = sum(1 for r in fruits.values() if r["grade"] == g)
        print(f"  {g}{'　' * (3 - len(g))} {nf:>4} 果  {nf / len(fruits):6.1%}")
    contact_sheet([{**r, "view": str(r["view"])} for r in rows], REPORTS / "samples.png")
    print("見本 → reports/samples.png")


if __name__ == "__main__":
    main()
