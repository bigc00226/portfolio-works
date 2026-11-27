from contract.mask import mask


def test_rules_mask_phone_address_account():
    m = mask("連絡先 03-1234-5678、所在地 東京都サンプル区見本町一丁目2番3号、口座 普通預金 1234567")
    assert "1234-5678" not in m and "見本町" not in m and "1234567" not in m


def test_kanji_amount_is_masked():
    m = mask("委託料は金壱百万円とする。")
    assert "壱" not in m and "［金額］" in m
