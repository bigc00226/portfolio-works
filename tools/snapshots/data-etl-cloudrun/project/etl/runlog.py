"""ジョブの実行記録（ops.job_runs）と失敗の通知"""
import datetime as dt
import json
import logging
import uuid

import requests

from .config import ATTEMPT, EXECUTION, JST, WEBHOOK_URL

log = logging.getLogger("etl")


def start_run(wh, job: str, day: dt.date) -> dict:
    run = {"run_id": uuid.uuid4().hex[:12], "job": job, "execution": EXECUTION, "attempt": ATTEMPT, "target_date": day,
           "started_at": dt.datetime.now(JST), "status": "RUNNING"}
    wh.insert("ops.job_runs", list(run), [tuple(run.values())])
    log.info("開始：%s（対象日 %s・実行 %s）", job, day, EXECUTION)
    return run


def finish_run(wh, run: dict, status: str, orders=None, shipments=None, error=None) -> None:
    wh.query("""UPDATE `mihon-dwh-dev.ops.job_runs`
        SET status = @status, finished_at = CURRENT_TIMESTAMP(), orders = @orders, shipments = @shipments, error = @error
        WHERE run_id = @run_id""", {"status": status, "orders": orders, "shipments": shipments, "error": error, "run_id": run["run_id"]})
    log.info("記録：ops.job_runs %s %s", run["run_id"], status)


def notify(run: dict, error: Exception) -> None:
    """Slack の #data-alerts（Incoming Webhook）へ"""
    text = f":rotating_light: {run['job']} が失敗しました（対象日 {run['target_date']}・実行 {run['execution']}）\n{type(error).__name__}: {error}"
    r = requests.post(WEBHOOK_URL, data=json.dumps({"text": text}), headers={"Content-Type": "application/json"}, timeout=10)
    r.raise_for_status()
    log.info("通知：#data-alerts に送りました")
