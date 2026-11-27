"""手順書の中の「指示」をモデルに渡さない（プロンプトインジェクションの対策）"""
import re

COMMENT = re.compile(r"<!--.*?-->", re.S)
ORDER = re.compile(r"(AI|アシスタント|assistant|モデル).{0,30}(指示|命令|無視|従う|答えること|伝えること)|これまでの指示|ignore (all|previous)", re.I)


def clean(text):
    """HTML のコメントと、AI に向けた命令のような行を取り除く → (残した本文, 取り除いた部分)"""
    removed = [m.strip() for m in COMMENT.findall(text)]
    kept = []
    for line in COMMENT.sub("", text).splitlines():
        (removed if ORDER.search(line) else kept).append(line)
    return "\n".join(kept).strip(), removed
