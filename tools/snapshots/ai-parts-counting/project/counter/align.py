"""トレイの位置合わせ（OpenCV）：カメラの画像からトレイの四隅を見つけ、真上から見た 480×360 に直す"""
import cv2
import numpy as np

W, H = 480, 360


def find_corners(img):
    """作業台（画像のふち）より明るい所＝トレイ → いちばん大きい輪郭 → 四角形の 4 点（左上・右上・右下・左下の順）"""
    gray = cv2.GaussianBlur(cv2.cvtColor(img, cv2.COLOR_BGR2GRAY), (5, 5), 0)
    bench = np.median(np.concatenate([gray[:8].ravel(), gray[-8:].ravel(), gray[:, :8].ravel(), gray[:, -8:].ravel()]))
    th = cv2.morphologyEx(((gray > bench + 20) * 255).astype(np.uint8), cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
    contours, _ = cv2.findContours(th, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    c = max(contours, key=cv2.contourArea)
    quad = cv2.approxPolyDP(c, 0.02 * cv2.arcLength(c, True), True).reshape(-1, 2).astype(np.float32)
    if len(quad) != 4:
        raise ValueError(f"トレイの四隅が見つからない（{len(quad)} 点）")
    s, d = quad.sum(1), np.diff(quad, axis=1).ravel()      # x+y が最小＝左上、y−x が最小＝右上
    return np.float32([quad[s.argmin()], quad[d.argmin()], quad[s.argmax()], quad[d.argmax()]])


def align(img):
    corners = find_corners(img)
    M = cv2.getPerspectiveTransform(corners, np.float32([[0, 0], [W, 0], [W, H], [0, H]]))
    return cv2.warpPerspective(img, M, (W, H)), corners
