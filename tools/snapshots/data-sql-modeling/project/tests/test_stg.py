"""stg：raw と件数が同じで、値が読めていること"""
from conftest import one


def test_counts_match_raw(bq):
    assert one(bq, """SELECT
      (SELECT COUNT(*) FROM `mihon-dwh-dev.stg.pos_cards`) - (SELECT COUNT(*) FROM `mihon-dwh-dev.raw_pos.cards`),
      (SELECT COUNT(*) FROM `mihon-dwh-dev.stg.ec_members`) - (SELECT COUNT(*) FROM `mihon-dwh-dev.raw_ec.members`)""") == (0, 0)


def test_pos_cards_registered_on(bq):
    missing, total = one(bq, "SELECT COUNTIF(registered_on IS NULL), COUNT(*) FROM `mihon-dwh-dev.stg.pos_cards`")
    assert missing == 0, f"発行日が読めないカード：{missing:,} 枚（全 {total:,} 枚）"
