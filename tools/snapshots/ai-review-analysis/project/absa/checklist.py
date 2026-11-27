"""否定の言い方のチェック（学習したモデル）：対になる短い文で、肯定と否定が入れ替わるか

    python -m absa.checklist
"""
from .predict import Analyzer

PAIRS = [
    ("このクリームはべたつく。", "使用感-"), ("このクリームはべたつかない。", "使用感+"),
    ("顔につけるとしみる。", "刺激-"), ("顔につけてもしみない。", "刺激+"),
    ("香りがきつい。", "香り-"), ("香りはきつくない。", "香り+"),
    ("夕方には乾燥する。", "保湿-"), ("夕方になっても乾燥しない。", "保湿+"),
    ("この量でこの値段は高い。", "価格-"), ("この量でこの値段なら高くない。", "価格+"),
    ("カバンの中で液漏れした。", "容器-"), ("カバンの中でも液漏れしなかった。", "容器+"),
    ("保湿力は良くない。", "保湿-"), ("保湿力は悪くない。", "保湿+"),
    ("泡立ちが良くない。", "使用感-"), ("泡立ちが良い。", "使用感+"),
]


def pad(s, width):
    """全角は 2 文字ぶんとして右を空白で埋める（ターミナルで列をそろえる）"""
    return s + " " * max(0, width - sum(2 if ord(c) > 0x2E80 else 1 for c in s))


def main():
    a = Analyzer()
    got = a.labels([t for t, _ in PAIRS])
    ok = 0
    print(f"否定の言い方のチェック（しきい値 {a.th}）")
    for (text, label), g in zip(PAIRS, got):
        other = label[:-1] + ("-" if label.endswith("+") else "+")
        hit = label in g and other not in g
        ok += hit
        print(f"  {'✓' if hit else '✗'}  {pad(text, 34)} 正解 {pad(label, 8)} 予測 {' '.join(sorted(g)) or 'なし'}")
    print(f"{len(PAIRS)} 文中 {ok} 文が正しい向き")


if __name__ == "__main__":
    main()
