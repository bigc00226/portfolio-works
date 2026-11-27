"""貸出：延滞中は貸出しない・返却期限・冊数の上限・取り置き"""
from datetime import date

from django.test import TestCase

from library.models import Biblio, Copy
from library.services import LOAN_LIMIT, Refused, check_out, return_copy

from .base import TODAY, LibraryData


class LoanTests(LibraryData, TestCase):
    def setUp(self):
        self.make_library()
        other = Biblio.objects.create(title="雨の日の天気図ノート", author="川瀬 そら", publisher="サンプル社", year=2023)
        self.free = Copy.objects.create(barcode="1000401", biblio=other, home=self.cen, location=self.cen)

    def test_overdue_patron_cannot_borrow(self):
        """延滞中の資料があると、返却するまで新しく借りられない"""
        self.lend(self.copies[0], self.patrons[0], due=date(2026, 10, 28))
        with self.assertRaisesMessage(Refused, "延滞中の資料があるため貸出できません"):
            check_out(self.patrons[0].card, "1000401", self.cen, TODAY)

    def test_due_today_is_not_overdue(self):
        """返却期限の当日は、まだ延滞ではない"""
        self.lend(self.copies[0], self.patrons[0], due=TODAY)
        loan = check_out(self.patrons[0].card, "1000401", self.cen, TODAY)
        self.assertEqual(loan.due_on, date(2026, 11, 18))

    def test_due_date_skips_closed_day(self):
        """返却期限が休館日なら、次の開館日（11/24 は祝日の振替で休館）"""
        loan = check_out(self.patrons[0].card, "1000401", self.cen, date(2026, 11, 10))
        self.assertEqual(loan.due_on, date(2026, 11, 25))

    def test_loan_limit(self):
        """1 人 10 冊まで"""
        for n in range(LOAN_LIMIT):
            c = Copy.objects.create(barcode=f"90000{n:02d}", biblio=self.book, home=self.cen, location=self.cen)
            self.lend(c, self.patrons[0], due=date(2026, 11, 18))
        with self.assertRaisesMessage(Refused, "1 人 10 冊まで"):
            check_out(self.patrons[0].card, "1000401", self.cen, TODAY)

    def test_held_copy_only_for_that_patron(self):
        """取り置き中の資料は、その予約をした利用者にだけ貸出"""
        self.lend(self.copies[0], self.patrons[5], due=TODAY)
        r = self.reserve(self.patrons[0], "10/12 09:30")
        return_copy(self.copies[0].barcode, self.cen, TODAY)
        with self.assertRaisesMessage(Refused, "ほかの利用者の取り置き中"):
            check_out(self.patrons[1].card, self.copies[0].barcode, self.cen, TODAY)
        check_out(self.patrons[0].card, self.copies[0].barcode, self.cen, TODAY)
        r.refresh_from_db()
        self.assertEqual(r.status, "done")
