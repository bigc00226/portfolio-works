"""取り置き：期限（受取館の開館日で 7 日目）・到着・期限切れ"""
from datetime import date

from django.test import TestCase

from library.services import arrive, expire_holds, return_copy

from .base import TODAY, LibraryData


class HoldTests(LibraryData, TestCase):
    def setUp(self):
        self.make_library()
        for copy in self.copies:
            self.lend(copy, self.patrons[5], due=TODAY)

    def test_hold_counts_open_days(self):
        """取り置き期限は、受取館の開館日で 7 日目（休館日は数えない）"""
        a = self.reserve(self.patrons[0], "10/12 09:30", pickup=self.cen)
        b = self.reserve(self.patrons[1], "10/13 09:30", pickup=self.kit)
        return_copy(self.copies[0].barcode, self.cen, TODAY)  # 中央館で返却 → a の取り置き
        return_copy(self.copies[1].barcode, self.kit, TODAY)  # 北分館で返却 → b の取り置き
        a.refresh_from_db()
        b.refresh_from_db()
        self.assertEqual(a.hold_until, date(2026, 11, 12), "中央館：9 日（月）は休館")
        self.assertEqual(b.hold_until, date(2026, 11, 13), "北分館：6 日（館内整理日）と 9 日（月）は休館")

    def test_arrival_starts_hold(self):
        """回送の資料は、受取館に着いた日から取り置き（期限は受取館の休館日で数える）"""
        r = self.reserve(self.patrons[0], "10/12 09:30", pickup=self.eki)
        return_copy(self.copies[0].barcode, self.cen, TODAY)  # 中央館で返却 → 駅前分館へ回送
        arrive(self.copies[0].barcode, self.eki, date(2026, 11, 6))  # 6 日（金）に着いた
        r.refresh_from_db()
        self.assertEqual((r.status, r.hold_until), ("held", date(2026, 11, 14)), "駅前分館：12 日（木）は休館")

    def test_expired_hold_goes_to_next(self):
        """期限を過ぎた取り置きは、翌朝の日次処理で期限切れにして次の予約へ（受取館が違えば回送）"""
        first = self.reserve(self.patrons[0], "10/12 09:30", pickup=self.cen)
        second = self.reserve(self.patrons[1], "10/13 09:30", pickup=self.kit)
        return_copy(self.copies[0].barcode, self.cen, TODAY)  # first：期限 11/12
        expire_holds(date(2026, 11, 12))  # 期限の当日はまだ受け取れる
        first.refresh_from_db()
        self.assertEqual(first.status, "held", "期限の当日（11/12）はまだ期限切れではない")
        expire_holds(date(2026, 11, 13))
        first.refresh_from_db()
        second.refresh_from_db()
        self.assertEqual(first.status, "expired")
        self.assertEqual((second.status, second.copy), ("transit", self.copies[0]))
