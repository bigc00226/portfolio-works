"""FileMaker Data API のクライアント（requests）。with で使う"""
import requests

from fmsync import config


class FileMakerError(Exception):
    def __init__(self, code: str, message: str, status: int):
        super().__init__(f"FileMaker のエラー {code}：{message}（HTTP {status}）")
        self.code = code


class FileMakerClient:
    def __init__(self, host=None, database=None, user=None, password=None):
        self.base = f"{host or config.FM_HOST}/fmi/data/vLatest/databases/{database or config.FM_DATABASE}"
        self.auth = (user or config.FM_USER, password if password is not None else config.FM_PASSWORD)
        self.http = requests.Session()
        self.token = None

    def __enter__(self):
        self.login()
        return self

    def __exit__(self, *exc):
        self.logout()

    def login(self):
        """ログインしてトークンを受け取る（トークンは、最後に使ってから 15 分で切れる）"""
        r = self.http.post(f"{self.base}/sessions", auth=self.auth, json={})
        self.token = self._check(r)["token"]

    def logout(self):
        """セッションを閉じる（FileMaker Server にセッションを残さない）"""
        if self.token:
            self.http.delete(f"{self.base}/sessions/{self.token}")
            self.token = None

    def _check(self, r: requests.Response) -> dict:
        body = r.json()
        msg = body["messages"][0]
        if msg["code"] != "0":
            raise FileMakerError(msg["code"], msg["message"], r.status_code)
        return body["response"]

    def _get(self, path: str, params: dict) -> dict:
        for retry in (False, True):
            r = self.http.get(self.base + path, params=params, headers={"Authorization": f"Bearer {self.token}"})
            try:
                return self._check(r)
            except FileMakerError as e:
                if e.code != "952" or retry:
                    raise
                self.login()  # トークンが切れた（952）ので、ログインし直して 1 回だけやり直す

    def get_records(self, layout: str, offset: int = 1, limit: int = 100) -> dict:
        """レコードの範囲（日付は ISO 8601：dateformats=2）"""
        return self._get(f"/layouts/{layout}/records", {"_offset": offset, "_limit": limit, "dateformats": 2})

    def iter_records(self, layout: str, page_size: int = config.PAGE_SIZE):
        """レイアウトのレコードを、すべてページ送りで取る"""
        offset = 1
        while True:
            res = self.get_records(layout, offset, page_size)
            yield from res["data"]
            offset += res["dataInfo"]["returnedCount"]
            if offset > res["dataInfo"]["foundCount"]:
                return
