"""Cloud Storage から読む。ローカルの検証は data/gcs（devtools/gcs_local.py が置く。.env の GCS_LOCAL=1）"""
import os

from .config import ROOT


def read(bucket: str, name: str, generation: int) -> bytes:
    """イベントの世代を読む（そのあと同じ名前で置き直されても、届いたときのファイル）"""
    if os.environ.get("GCS_LOCAL") == "1":
        return (ROOT / "data" / "gcs" / bucket / f"{name}#{generation}").read_bytes()
    from google.cloud import storage  # pragma: no cover（Cloud Run のサービスアカウントで読む）
    return storage.Client().bucket(bucket).blob(name, generation=generation).download_as_bytes()
