"""データベース（PostgreSQL。開発は PGlite を pglite-server で起動：npm run db）"""
from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from .config import DATABASE_URL

# pglite-server は複数の接続を 1 つのセッションへ流すので、名前つきのプリペアドステートメントは使わない
engine = create_engine(
    DATABASE_URL,
    connect_args={"prepare_threshold": None, "sslmode": "disable", "gssencmode": "disable"},
    pool_size=8,
)
SessionLocal = sessionmaker(engine, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


def get_db():
    with SessionLocal() as db:
        yield db
