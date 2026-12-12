"""Cloud Run 関数 ingest-asn：取引先のファイルが gs://mihon-supplier-inbox に置かれたら、Eventarc が呼ぶ

イベントは google.cloud.storage.object.v1.finalized（data はオブジェクトのメタデータ）。
例外で 2xx を返さないと、Eventarc は時間をおいて同じイベントを送り直す。
"""
import functions_framework

from ingest.load import ingest_object


@functions_framework.cloud_event
def on_finalize(event):
    d = event.data
    ingest_object(d["bucket"], d["name"], int(d["generation"]), event_id=event["id"])
