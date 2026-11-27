"""合成データ：部品トレイの画像をコードで描き、YOLO 用の正解の枠を自動で書き出す（実在の写真は使っていない）

トレイ（300×225 mm）を真上から見た 480×360 の画像に、ボルト・ナット・ワッシャー・ばねを置く（接触・重なりあり）。
枠は描いた部品の位置から作る。カメラの画像（800×600）は、同じトレイを斜め上から撮った形に変形したもの。

    python scripts/render.py               → data/images・data/labels（train / val / test_a / test_b / station）
    python scripts/render.py --randomize   学習用の照明をランダムに（ドメインランダム化）
"""
import argparse
import json
import math
import shutil
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
W, H, PX = 480, 360, 1.6            # トレイを真上から見た画像（1 mm = 1.6 px）
SS = 4                              # 4 倍の大きさで描いて縮める（ふちを滑らかに）
CLASSES = ["bolt", "nut", "washer", "spring"]       # ボルト M5×16・ナット M5・ワッシャー M3・ばね
SET_A = {"bolt": 6, "nut": 6, "washer": 12, "spring": 3}   # 部品セット A（架空）の入り数
SPLITS = {"train": 160, "val": 40, "test_a": 40, "test_b": 40, "station": 8}


def light_of(split, rng, randomize):
    """照明：1 番ライン（学習・検証・テスト A）は上からの柔らかい光。テスト B と検品ステーションは 2 番ラインの照明（窓の光と白熱灯）"""
    if split in ("test_b", "station"):
        return dict(temp=0.55, grad=0.35, angle=math.pi * 0.95, shadow=0.5, offset=7, glare=2, exposure=0.92, noise=2.5)
    if randomize and split in ("train", "val"):
        return dict(temp=rng.uniform(-0.7, 0.7), grad=rng.uniform(0, 0.45), angle=rng.uniform(0, 2 * math.pi),
                    shadow=rng.uniform(0.15, 0.6), offset=rng.uniform(1, 9), glare=int(rng.integers(0, 4)),
                    exposure=rng.uniform(0.8, 1.15), noise=rng.uniform(1, 4))
    return dict(temp=0.0, grad=0.06, angle=math.pi * 1.25, shadow=0.25, offset=2, glare=0, exposure=1.0, noise=1.5)


def shade(size, rng, base):
    """金属の明るさ：左上が明るいグラデーション＋細かいむら"""
    yy, xx = np.mgrid[0:size[0], 0:size[1]].astype(np.float32)
    g = 1.05 - 0.35 * (xx / size[1] + yy / size[0]) / 2
    g = g + rng.normal(0, 0.02, size).astype(np.float32)
    return np.clip(np.array(base, np.float32)[None, None, :] * g[..., None], 0, 255)


def sprite(cls, rng):
    """部品 1 個の絵（BGRA、4 倍の大きさ）。真上から見た形"""
    s = SS * PX
    if cls == "washer":
        r_out, r_in = 3.5 * s * rng.uniform(0.96, 1.04), 1.65 * s
        n = int(2 * r_out + 6)
        a = np.zeros((n, n), np.uint8)
        cv2.circle(a, (n // 2, n // 2), int(r_out), 255, -1, cv2.LINE_AA)
        cv2.circle(a, (n // 2, n // 2), int(r_in), 0, -1, cv2.LINE_AA)
        img = shade((n, n), rng, (190, 188, 182))
        cv2.circle(img, (n // 2, n // 2), int(r_out * 0.78), (215, 214, 210), max(1, int(s * 0.6)), cv2.LINE_AA)
    elif cls == "nut":
        af = 8 * s * rng.uniform(0.97, 1.03)
        n = int(af * 1.25 + 6)
        a = np.zeros((n, n), np.uint8)
        r = af / math.sqrt(3)
        pts = np.array([[n / 2 + r * math.cos(k * math.pi / 3), n / 2 + r * math.sin(k * math.pi / 3)] for k in range(6)], np.int32)
        cv2.fillPoly(a, [pts], 255, cv2.LINE_AA)
        cv2.circle(a, (n // 2, n // 2), int(2.5 * s), 0, -1, cv2.LINE_AA)
        img = shade((n, n), rng, (170, 172, 176))
        cv2.circle(img, (n // 2, n // 2), int(3.6 * s), (205, 206, 208), max(1, int(s * 0.7)), cv2.LINE_AA)
        cv2.polylines(img, [pts], True, (120, 122, 126), max(1, int(s * 0.5)), cv2.LINE_AA)
    elif cls == "bolt":
        af, length, d = 8 * s, 16 * s * rng.uniform(0.97, 1.03), 5 * s
        n = int(length + af + 10)
        a = np.zeros((n, n), np.uint8)
        c = n / 2
        x0 = c - (length + af * 0.7) / 2
        r = af / math.sqrt(3)
        head = np.array([[x0 + af * 0.35 + r * 0.55 * math.cos(k * math.pi / 3), c + r * math.sin(k * math.pi / 3)] for k in range(6)], np.int32)
        cv2.fillPoly(a, [head], 255, cv2.LINE_AA)
        cv2.rectangle(a, (int(x0 + af * 0.55), int(c - d / 2)), (int(x0 + af * 0.55 + length), int(c + d / 2)), 255, -1)
        img = shade((n, n), rng, (165, 168, 172))
        for k in range(int(length / (0.8 * s))):                # ねじ山
            x = int(x0 + af * 0.75 + k * 0.8 * s)
            cv2.line(img, (x, int(c - d / 2)), (x + int(0.3 * s), int(c + d / 2)), (125, 128, 132), max(1, int(s * 0.25)), cv2.LINE_AA)
        cv2.fillPoly(img, [head], (185, 188, 192), cv2.LINE_AA)
        cv2.polylines(img, [head], True, (120, 122, 126), max(1, int(s * 0.5)), cv2.LINE_AA)
    else:  # spring
        length, dia = 14 * s * rng.uniform(0.95, 1.05), 6 * s
        n = int(length + 10)
        a = np.zeros((n, n), np.uint8)
        img = np.zeros((n, n, 3), np.float32)
        c = n / 2
        turns = 7
        for k in range(turns + 1):                              # 巻き線（横から見た楕円の半分ずつ）
            x = int(c - length / 2 + k * length / turns)
            cv2.ellipse(a, (x, int(c)), (int(length / turns * 0.55), int(dia / 2)), 0, 0, 360, 255, max(2, int(s * 0.9)), cv2.LINE_AA)
            cv2.ellipse(img, (x, int(c)), (int(length / turns * 0.55), int(dia / 2)), 0, 0, 360, (88, 90, 94), max(2, int(s * 0.9)), cv2.LINE_AA)
            cv2.ellipse(img, (x, int(c)), (int(length / turns * 0.55), int(dia / 2)), 0, 200, 300, (150, 152, 156), max(1, int(s * 0.4)), cv2.LINE_AA)
    rot = rng.uniform(0, 360)
    M = cv2.getRotationMatrix2D((n / 2, n / 2), rot, 1.0)
    a = cv2.warpAffine(a, M, (n, n), flags=cv2.INTER_LINEAR)
    img = cv2.warpAffine(img, M, (n, n), flags=cv2.INTER_LINEAR)
    return img, a.astype(np.float32) / 255


def tray(rng):
    """トレイ（白っぽい樹脂）：わずかなむらと、ふちの影"""
    t = np.full((H * SS, W * SS, 3), (196, 199, 201), np.float32)
    t += cv2.resize(rng.normal(0, 3, (H // 8, W // 8)).astype(np.float32), (W * SS, H * SS))[..., None]
    rim = np.zeros((H * SS, W * SS), np.float32)
    cv2.rectangle(rim, (0, 0), (W * SS - 1, H * SS - 1), 1.0, int(10 * SS))
    rim = cv2.GaussianBlur(rim, (0, 0), 6 * SS)
    return t * (1 - 0.25 * rim[..., None])


def place(counts, rng, lt):
    """部品を順に置く。3 割ほどは前の部品に接する位置に（トレイの中でくっつく・重なる）。隠れすぎる置き方はやり直す"""
    img = tray(rng)
    occ = np.zeros((H * SS, W * SS), np.float32)
    boxes = []
    order = [c for c in CLASSES for _ in range(counts[c])]
    rng.shuffle(order)
    dx, dy = lt["offset"] * SS * math.cos(lt["angle"]), lt["offset"] * SS * math.sin(lt["angle"])
    for cls in order:
        spr, a = sprite(cls, rng)
        n = a.shape[0]
        for _ in range(60):
            if boxes and rng.random() < 0.3:                    # 前の部品にくっつける
                bx = boxes[int(rng.integers(len(boxes)))]
                ang = rng.uniform(0, 2 * math.pi)
                dist = (max(bx[3] - bx[1], bx[4] - bx[2]) * SS + n * 0.6) / 2 * rng.uniform(0.75, 1.0)
                cx, cy = (bx[1] + bx[3]) / 2 * SS + dist * math.cos(ang), (bx[2] + bx[4]) / 2 * SS + dist * math.sin(ang)
            else:
                cx, cy = rng.uniform(14 * SS, (W - 14) * SS), rng.uniform(14 * SS, (H - 14) * SS)
            x0, y0 = int(cx - n / 2), int(cy - n / 2)
            if x0 < 8 * SS or y0 < 8 * SS or x0 + n > (W - 8) * SS or y0 + n > (H - 8) * SS:
                continue
            area = a.sum()
            if (occ[y0:y0 + n, x0:x0 + n] * a).sum() > 0.25 * area:   # 4 分の 1 以上隠れる置き方はやめる
                continue
            # 影（光の向きと反対にずらしてぼかす）→ 部品
            sh = cv2.GaussianBlur(a, (0, 0), 1.5 * SS) * lt["shadow"]
            sx, sy = int(x0 - dx), int(y0 - dy)
            if 0 <= sx and 0 <= sy and sx + n <= W * SS and sy + n <= H * SS:
                img[sy:sy + n, sx:sx + n] *= (1 - sh[..., None])
            img[y0:y0 + n, x0:x0 + n] = img[y0:y0 + n, x0:x0 + n] * (1 - a[..., None]) + spr * a[..., None]
            occ[y0:y0 + n, x0:x0 + n] = np.maximum(occ[y0:y0 + n, x0:x0 + n], a)
            ys, xs = np.nonzero(a > 0.3)
            boxes.append((CLASSES.index(cls), (x0 + xs.min()) / SS, (y0 + ys.min()) / SS, (x0 + xs.max() + 1) / SS, (y0 + ys.max() + 1) / SS))
            break
    return img, boxes


def lighting(img, rng, lt):
    """照明：明るさの傾き・色温度・てかり（反射）・露出・ノイズ"""
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    ux, uy = math.cos(lt["angle"]), math.sin(lt["angle"])
    proj = ((xx / W - 0.5) * ux + (yy / H - 0.5) * uy)
    field = 1 + lt["grad"] * proj * 2
    out = img * field[..., None] * lt["exposure"]
    out *= np.array([1 - 0.12 * lt["temp"], 1 - 0.02 * lt["temp"], 1 + 0.10 * lt["temp"]], np.float32)   # BGR：暖色は赤を強く
    for _ in range(lt["glare"]):
        gx, gy = rng.uniform(40, W - 40), rng.uniform(40, H - 40)
        g = np.exp(-(((xx - gx) / rng.uniform(10, 26)) ** 2 + ((yy - gy) / rng.uniform(5, 12)) ** 2))
        out += 120 * g[..., None]
    out += rng.normal(0, lt["noise"], out.shape)
    return np.clip(out, 0, 255).astype(np.uint8)


def camera(top, rng):
    """カメラの画像（800×600）：作業台の上のトレイを斜め上から撮った形に変形（位置合わせの確かめに使う）"""
    bench = np.clip(np.array([58, 60, 64], np.float32) + rng.normal(0, 4, (600, 800, 3)), 0, 255).astype(np.uint8)
    src = np.float32([[0, 0], [W, 0], [W, H], [0, H]])
    jit = rng.uniform(-28, 28, (4, 2)).astype(np.float32)
    dst = np.float32([[130, 95], [670, 95], [670, 505], [130, 505]]) + jit
    M = cv2.getPerspectiveTransform(src, dst)
    warped = cv2.warpPerspective(top, M, (800, 600), flags=cv2.INTER_LINEAR)
    mask = cv2.warpPerspective(np.full((H, W), 255, np.uint8), M, (800, 600))
    out = bench.copy()
    out[mask > 0] = warped[mask > 0]
    return out, dst


def render(split, i, rng, randomize):
    lt = light_of(split, rng, randomize)
    if split == "station":
        counts = dict(SET_A)
        k = int(rng.integers(0, 4))                             # 部品セット A：入れ忘れ・入れすぎがある箱も
        if k == 1:
            counts["washer"] -= 1
        elif k == 2:
            counts["nut"] += 1
    else:
        counts = {"bolt": int(rng.integers(2, 9)), "nut": int(rng.integers(2, 11)), "washer": int(rng.integers(4, 17)), "spring": int(rng.integers(1, 6))}
    img, boxes = place(counts, rng, lt)
    img = cv2.resize(img, (W, H), interpolation=cv2.INTER_AREA)
    top = lighting(img, rng, lt)
    return top, boxes, counts


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--randomize", action="store_true", help="学習・検証の照明をランダムに（ドメインランダム化）")
    args = ap.parse_args()
    for split, n in SPLITS.items():
        if args.randomize and split not in ("train", "val"):
            continue                                            # テストとラインの画像は描き直さない
        for d in ("images", "labels", "camera"):
            shutil.rmtree(DATA / d / split, ignore_errors=True)
            (DATA / d / split).mkdir(parents=True, exist_ok=True)
        seed = {"train": 1, "val": 2, "test_a": 3, "test_b": 4, "station": 5}[split] + (10 if args.randomize else 0)
        rng = np.random.default_rng([20261113, seed])
        total = np.zeros(len(CLASSES), int)
        for i in range(n):
            top, boxes, counts = render(split, i, rng, args.randomize)
            name = f"{split}_{i:03d}"
            cv2.imwrite(str(DATA / "images" / split / f"{name}.jpg"), top, [cv2.IMWRITE_JPEG_QUALITY, 92])
            with open(DATA / "labels" / split / f"{name}.txt", "w") as fp:
                for c, x0, y0, x1, y1 in boxes:
                    fp.write(f"{c} {(x0 + x1) / 2 / W:.6f} {(y0 + y1) / 2 / H:.6f} {(x1 - x0) / W:.6f} {(y1 - y0) / H:.6f}\n")
            if split in ("test_b", "station"):
                cam, corners = camera(top, rng)
                cv2.imwrite(str(DATA / "camera" / split / f"{name}.jpg"), cam, [cv2.IMWRITE_JPEG_QUALITY, 92])
                (DATA / "camera" / split / f"{name}.json").write_text(json.dumps({"corners": corners.tolist(), "counts": counts}))
            total += np.bincount([b[0] for b in boxes], minlength=len(CLASSES))
        print(f"{split:>8}  {n:>3} 枚  部品 {total.sum():>5} 個  （ボルト {total[0]}・ナット {total[1]}・ワッシャー {total[2]}・ばね {total[3]}）", flush=True)
    (DATA / "tray.yaml").write_text("path: " + str(DATA).replace("\\", "/") + "\ntrain: images/train\nval: images/val\nnames:\n"
                                    + "".join(f"  {i}: {c}\n" for i, c in enumerate(CLASSES)))
    print("→ data/images・data/labels（YOLO の形式）・data/tray.yaml")


if __name__ == "__main__":
    main()
