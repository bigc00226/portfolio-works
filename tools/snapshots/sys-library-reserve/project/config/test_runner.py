"""テスト用の PostgreSQL：メモリ上の PGlite を 4712 番で起動して使い、終わったら止める。

pglite-server はデータベース名を区別しないので、Django がテスト用のデータベースを作っても
開発用のデータと同じところに入ってしまう。テストは別のサーバー（メモリ上・毎回空）で動かす。
"""
import socket
import subprocess
import time

from django.conf import settings
from django.test.runner import DiscoverRunner

PORT = 4712
SERVER = settings.BASE_DIR / "node_modules/@electric-sql/pglite-socket/dist/scripts/server.js"


class PGliteTestRunner(DiscoverRunner):
    def setup_databases(self, **kwargs):
        self.pglite = subprocess.Popen(
            ["node", str(SERVER), f"--port={PORT}", "--max-connections=16"],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        for _ in range(150):
            try:
                socket.create_connection(("127.0.0.1", PORT), timeout=0.2).close()
                break
            except OSError:
                time.sleep(0.1)
        for db in settings.DATABASES.values():
            db["PORT"] = str(PORT)
        return super().setup_databases(**kwargs)

    def teardown_databases(self, old_config, **kwargs):
        try:
            super().teardown_databases(old_config, **kwargs)
        finally:
            self.pglite.terminate()
            self.pglite.wait()
