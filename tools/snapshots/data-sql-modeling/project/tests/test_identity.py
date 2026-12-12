"""名寄せ：アプリでカードを連携した組（本人が確かめた EC の会員と店舗のカード）が同じ顧客 ID になること"""
from conftest import one


def test_linked_cards_share_customer_id(bq):
    total, same = one(bq, """
        SELECT COUNT(*), COUNTIF(p.customer_id = e.customer_id)
        FROM `mihon-dwh-dev.raw_ec.card_links` AS l
        JOIN `mihon-dwh-dev.int.customer_map` AS p ON p.source = 'POS' AND p.source_id = l.card_no
        JOIN `mihon-dwh-dev.int.customer_map` AS e ON e.source = 'EC' AND e.source_id = l.member_id""")
    assert same == total, f"連携済みの {total:,} 組のうち、同じ顧客 ID は {same:,} 組（{same / total:.1%}）"


def test_family_sharing_a_phone_stays_apart(bq):
    """家の電話を家族で使っている（電話番号が同じで名前が違う）人は、別の顧客のまま"""
    (n,) = one(bq, """
        SELECT COUNT(*) FROM (
          SELECT customer_id FROM `mihon-dwh-dev.int.customer_map`
          GROUP BY customer_id HAVING COUNT(DISTINCT kana_norm) > 1)""")
    assert n == 0
