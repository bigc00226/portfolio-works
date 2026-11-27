"""運用の画面：モデルの別名とドリフト（PSI）が出ること"""


def test_dashboard(api):
    r = api("canary", 0.1).get("/")
    assert r.status_code == 200
    assert "@champion" in r.text and "@challenger" in r.text
    assert "PSI" in r.text
