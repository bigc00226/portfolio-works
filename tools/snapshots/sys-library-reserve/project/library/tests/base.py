"""テストの共通データ：館 3・11 月の休館日・『星降る町の時計師』（中央館の 3 冊）・利用者 6 人"""
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

from library.models import Biblio, Branch, ClosedDay, Copy, Loan, Patron, Reservation

TODAY = date(2026, 11, 4)  # 水曜
# 11 月の休館日：中央館・北分館は月曜（23 日は祝日なので 24 日）、北分館は 6 日が館内整理日、駅前分館は木曜
CLOSED = {
    "CEN": [2, 9, 16, 24, 30],
    "KIT": [2, 6, 9, 16, 24, 30],
    "EKI": [5, 12, 19, 26],
}


def at(s: str) -> datetime:
    """'10/12 09:30' → 2026 年の日時（日本時間）"""
    return datetime.strptime(f"2026/{s}", "%Y/%m/%d %H:%M").replace(tzinfo=ZoneInfo("Asia/Tokyo"))


class LibraryData:
    def make_library(self):
        self.cen = Branch.objects.create(code="CEN", name="中央館")
        self.kit = Branch.objects.create(code="KIT", name="北分館")
        self.eki = Branch.objects.create(code="EKI", name="駅前分館")
        for b in (self.cen, self.kit, self.eki):
            for d in CLOSED[b.code]:
                ClosedDay.objects.create(branch=b, date=date(2026, 11, d), reason="休館日")
        self.book = Biblio.objects.create(title="星降る町の時計師", author="青井 ゆう", publisher="みほん書房", year=2026)
        self.copies = [
            Copy.objects.create(barcode=f"100010{n}", biblio=self.book, home=self.cen, location=self.cen) for n in (1, 2, 3)
        ]
        self.patrons = [Patron.objects.create(card=f"2001000{n}", name=f"利用者{'ABCDEF'[n - 1]}") for n in range(1, 7)]

    def lend(self, copy, patron, due):
        """貸出中にする（貸出日は返却期限の 14 日前）"""
        copy.status = Copy.Status.LOANED
        copy.save()
        return Loan.objects.create(copy=copy, patron=patron, branch=copy.home, loaned_on=due - timedelta(days=14), due_on=due)

    def reserve(self, patron, when, pickup=None):
        return Reservation.objects.create(biblio=self.book, patron=patron, pickup=pickup or self.cen, reserved_at=at(when))
