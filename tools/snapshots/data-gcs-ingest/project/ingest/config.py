"""設定：取引先と取り込み先のスキーマは sources.yaml、ローカルの開発用の値は .env（本番の関数にはない）"""
from pathlib import Path

import yaml
from dotenv import load_dotenv

load_dotenv()

ROOT = Path(__file__).resolve().parents[1]
CONF = yaml.safe_load((ROOT / "sources.yaml").read_text(encoding="utf-8"))
PROJECT = CONF["project"]
BUCKET = CONF["bucket"]
SOURCES = CONF["sources"]
SCHEMAS = CONF["schemas"]


def source_of(name: str):
    """取引先：パスの最初のフォルダー（sup-a/asn_20261115.csv → sup-a）"""
    source = name.split("/", 1)[0]
    if source not in SOURCES:
        raise KeyError(f"sources.yaml にない取引先のフォルダー：{source}")
    return source, SOURCES[source]
