"""返却：予約の先頭への割り当てと回送"""
from django.test import TestCase

from library.services import return_copy

from .base import TODAY, LibraryData


class ReturnTests(LibraryData, TestCase):
    def setUp(self):
        self.make_library()
        self.lend(self.copies[0], self.patrons[5], due=TODAY)

    def test_first_in_queue_gets_copy(self):
        """返却された資料は、予約日時がいちばん早い予約へ（移行データは受付番号の順と違う）"""
        later = self.reserve(self.patrons[0], "10/20 10:10")  # 受付番号が先（旧システムからの移行分）
        first = self.reserve(self.patrons[1], "10/12 09:30")
        _, res = return_copy(self.copies[0].barcode, self.cen, TODAY)
        self.assertEqual(res, first, "予約日時 10/12 09:30 の予約が先頭")

    def test_other_branch_goes_to_transit(self):
        """受取館でない館で返却 → 受取館へ回送（取り置きは着いてから）"""
        r = self.reserve(self.patrons[0], "10/12 09:30", pickup=self.kit)
        copy, res = return_copy(self.copies[0].barcode, self.cen, TODAY)
        self.assertEqual((res, res.status, res.hold_until), (r, "transit", None))
        self.assertEqual((copy.status, copy.to_branch), ("transit", self.kit))

    def test_no_reservation_goes_home(self):
        """予約がなければ所蔵館へ（ほかの館で返却されたら回送）"""
        copy, res = return_copy(self.copies[0].barcode, self.kit, TODAY)
        self.assertIsNone(res)
        self.assertEqual((copy.status, copy.to_branch), ("transit", self.cen))
