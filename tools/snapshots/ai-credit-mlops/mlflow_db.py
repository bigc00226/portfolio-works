"""Capture only (not part of the project): MLflow's sqlite database for the MLflow screens of the video.

    python mlflow_db.py copy <db> <copy>
        a consistent copy while the tracking server runs (sqlite's backup API): the state shown at that moment
    python mlflow_db.py retime <db> <anchors.json> <work folder> <shown folder>
        moves every epoch-ms timestamp from the capture's clock to the video's clock. anchors: [[real_ms, video_ms], …];
        a timestamp t becomes video_ms + (t - real_ms) of the last anchor at or before t (the first anchor for earlier
        ones), so durations stay real. The runs' source path (tag mlflow.source.name) shows the working folder as the
        video shows it (C:\\dev\\credit-mlops).
"""
import json
import sqlite3
import sys


def copy(src, dst):
    a, b = sqlite3.connect(src), sqlite3.connect(dst)
    a.backup(b)
    b.close()
    a.close()


def retime(db, anchors_file, work, shown):
    with open(anchors_file, encoding="utf-8") as f:
        anchors = sorted(json.load(f))

    def shift(t):
        a = anchors[0]
        for x in anchors:
            if x[0] <= t:
                a = x
        return a[1] + (t - a[0])

    con = sqlite3.connect(db)
    n = 0
    for (table,) in con.execute("select name from sqlite_master where type = 'table'").fetchall():
        for col in [r[1] for r in con.execute(f'pragma table_info("{table}")') if "time" in r[1].lower()]:
            rows = con.execute(f'select rowid, "{col}" from "{table}" where typeof("{col}") = \'integer\' and "{col}" > 1600000000000').fetchall()
            for rowid, t in rows:
                con.execute(f'update "{table}" set "{col}" = ? where rowid = ?', (shift(t), rowid))
                n += 1
    m = con.execute("update tags set value = replace(value, ?, ?) where key = 'mlflow.source.name'", (work, shown)).rowcount
    con.commit()
    con.close()
    print(f"retimed {n} timestamps, {m} source paths")


if __name__ == "__main__":
    if sys.argv[1] == "copy":
        copy(sys.argv[2], sys.argv[3])
    else:
        retime(*sys.argv[2:6])
