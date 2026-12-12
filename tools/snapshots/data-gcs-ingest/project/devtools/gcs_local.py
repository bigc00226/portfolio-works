"""開発用：Cloud Storage と Eventarc の代わり（ファイルは data/gcs、イベントはローカルの関数へ）

  python -m devtools.gcs_local upload samples/sup-a/asn_20261114.csv
      取引先のアップロード：data/gcs/<バケット>/sup-a/asn_20261114.csv#<世代> に置き、
      object.v1.finalized の CloudEvent を関数（.env の FUNCTION_URL）へ送る
  python -m devtools.gcs_local retry       2xx が返らなかったイベントを送り直す（Eventarc の再送）
  python -m devtools.gcs_local redeliver   最後のイベントを、同じ ID でもう一度送る

Eventarc は 2xx が返るまで、間隔を 10 秒から 600 秒まで延ばしながら最大 24 時間送り直す（ここでは retry で 1 回ずつ）。
届け方は「少なくとも 1 回」なので、2xx を返したイベントがもう一度届くこともある（redeliver）。
"""
import base64
import datetime as dt
import hashlib
import json
import os
import sys
import urllib.error
import urllib.request
import zlib
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from ingest.config import BUCKET, ROOT  # noqa: E402

GCS = ROOT / "data" / "gcs"
EVENTS = GCS / "_events.json"
URL = os.environ.get("FUNCTION_URL", "http://127.0.0.1:8080/")
GREEN, RED, YELLOW, END = "\033[32m", "\033[31m", "\033[33m", "\033[0m"


def now() -> dt.datetime:
    """ローカルの時計：tools/bq_local と同じ（BQ_NOW か BQ_NOW_FILE。なければ今の時刻）"""
    s = os.environ.get("BQ_NOW")
    f = os.environ.get("BQ_NOW_FILE")
    if not s and f and os.path.exists(f):
        s = Path(f).read_text(encoding="utf-8").strip()
    return dt.datetime.fromisoformat(s) if s else dt.datetime.now(dt.timezone.utc)


def stamp(t: dt.datetime) -> str:
    return t.astimezone(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.%f")[:-3] + "Z"


def load_events() -> list:
    return json.loads(EVENTS.read_text(encoding="utf-8")) if EVENTS.exists() else []


def save_events(events: list):
    EVENTS.write_text(json.dumps(events, ensure_ascii=False, indent=1), encoding="utf-8")


def upload(path: str):
    src = Path(path)
    name = src.resolve().relative_to(ROOT / "samples").as_posix()  # samples/<取引先>/… → <取引先>/…
    data = src.read_bytes()
    t = now()
    generation = int(t.timestamp()) * 1_000_000 + zlib.crc32(name.encode()) % 1_000_000  # GCS の世代は作成時刻（マイクロ秒）
    dest = GCS / BUCKET / f"{name}#{generation}"
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_bytes(data)
    print(f"アップロード：gs://{BUCKET}/{name}（世代 {generation}・{len(data):,} バイト）")
    obj = {
        "kind": "storage#object", "id": f"{BUCKET}/{name}/{generation}", "name": name, "bucket": BUCKET,
        "generation": str(generation), "metageneration": "1", "contentType": "text/csv", "size": str(len(data)),
        "md5Hash": base64.b64encode(hashlib.md5(data).digest()).decode(), "storageClass": "STANDARD",
        "timeCreated": stamp(t), "updated": stamp(t),
    }
    event_id = str(10**16 + int(hashlib.sha1(f"{name}#{generation}".encode()).hexdigest(), 16) % (9 * 10**16))  # Pub/Sub のメッセージ ID の形
    ev = {"id": event_id, "time": stamp(t), "data": obj, "status": None}
    events = load_events()
    events.append(ev)
    send(ev)
    save_events(events)


def send(ev: dict):
    """CloudEvent（バイナリモード：属性は ce- のヘッダー、data は本文の JSON）"""
    name = ev["data"]["name"]
    req = urllib.request.Request(URL, data=json.dumps(ev["data"]).encode(), method="POST", headers={
        "Content-Type": "application/json",
        "ce-id": ev["id"],
        "ce-specversion": "1.0",
        "ce-type": "google.cloud.storage.object.v1.finalized",
        "ce-source": f"//storage.googleapis.com/projects/_/buckets/{BUCKET}",
        "ce-subject": f"objects/{name}",
        "ce-time": ev["time"],
    })
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            ev["status"] = r.status
    except urllib.error.HTTPError as e:
        ev["status"] = e.code
    ok = 200 <= ev["status"] < 300
    color = GREEN if ok else RED
    print(f"イベント {ev['id']}（object.v1.finalized・{name}）→ {color}{ev['status']}{END}")
    if not ok:
        print(f"{YELLOW}  2xx 以外：Eventarc は時間をおいて、同じイベントを送り直す（retry で送り直す）{END}")


def main(argv=None):
    args = argv if argv is not None else sys.argv[1:]
    if args[:1] == ["upload"] and len(args) == 2:
        upload(args[1])
    elif args == ["retry"]:
        events = load_events()
        waiting = [e for e in events if not 200 <= (e["status"] or 0) < 300]
        if not waiting:
            print("送り直すイベントはない")
        for ev in waiting:
            send(ev)
        save_events(events)
    elif args == ["redeliver"]:
        events = load_events()
        print("同じイベントをもう一度（Eventarc の届け方は「少なくとも 1 回」）")
        send(events[-1])
        save_events(events)
    else:
        sys.exit(__doc__)


if __name__ == "__main__":
    main()
