"""基幹（MySQL）の接続先（読み取り専用のユーザー）"""
import os

from dotenv import load_dotenv

from .secrets import get_secret

load_dotenv()

MYSQL_HOST = os.environ.get("MYSQL_HOST", "10.10.0.5")
MYSQL_USER = "etl_reader"
MYSQL_PASSWORD = get_secret("mysql-etl-password")
MYSQL_DB = "mihon_core"
