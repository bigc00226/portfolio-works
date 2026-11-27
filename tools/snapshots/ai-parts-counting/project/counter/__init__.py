"""部品トレイの個数カウント AI（自主開発）"""
CLASSES = ["bolt", "nut", "washer", "spring"]
NAMES_JA = ["ボルト", "ナット", "ワッシャー", "ばね"]
SET_A = {"bolt": 6, "nut": 6, "washer": 12, "spring": 3}    # 部品セット A（架空）の入り数
IMGSZ = 480                                                 # YOLO に入れる大きさ（トレイの画像は 480×360）
