import pandas as pd
import pytest

from churn.data import Data

T = pd.Timestamp


@pytest.fixture
def tiny():
    """3 人だけのデータ。スナップショット 2026-06-01 の前と後に出来事がある"""
    members = pd.DataFrame({
        "member_id": ["A", "B", "C"],
        "signup_date": [T("2025-01-10"), T("2026-03-20"), T("2026-02-01")],
        "plan": ["basic", "premium", "basic"], "channel": ["ad", "organic", "referral"], "campaign": [0, 1, 0],
        "cancel_date": [T("2026-06-12"), pd.NaT, T("2026-05-20")], "cancel_type": ["voluntary", "", "voluntary"],
    })
    usage = pd.DataFrame({
        "member_id": ["A", "A", "B", "B", "A"],
        "week": [T("2026-04-27"), T("2026-05-25"), T("2026-05-18"), T("2026-06-01"), T("2026-06-08")],
        "minutes": [120, 15, 60, 80, 5], "sessions": [5, 1, 3, 4, 1],
    })
    support = pd.DataFrame({"member_id": ["A", "A"], "date": [T("2026-05-02"), T("2026-06-05")], "category": ["playback", "cancel"]})
    payments = pd.DataFrame({
        "member_id": ["A", "B", "B"], "date": [T("2026-05-10"), T("2026-05-20"), T("2026-06-20")],
        "amount": [1480, 1490, 1490], "status": ["paid", "paid", "failed"],
    })
    web = pd.DataFrame({"member_id": ["A", "A", "B"], "date": [T("2026-05-15"), T("2026-06-10"), T("2026-06-03")], "page": ["cancel", "cancel", "help"]})
    return Data(members, usage, support, payments, web)
