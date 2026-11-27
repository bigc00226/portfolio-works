"""日次処理（毎朝、開館前）：取り置きの期限切れ → 次の予約へ、延滞の一覧"""
from datetime import date

from django.core.management.base import BaseCommand

from library import clock
from library.models import Loan
from library.services import describe, expire_holds, md


class Command(BaseCommand):
    help = "日次処理：取り置きの期限切れ → 次の予約へ（受取館が違えば回送）、延滞の一覧"

    def add_arguments(self, parser):
        parser.add_argument("--date", type=date.fromisoformat, help="処理する日（既定はきょう）")

    def handle(self, *args, **options):
        today = options["date"] or clock.today()
        self.stdout.write(self.style.MIGRATE_HEADING(f"日次処理 {today:%Y-%m-%d}"))
        expired = expire_holds(today)
        self.stdout.write(f"取り置きの期限切れ：{len(expired)} 件")
        for res, nxt in expired:
            self.stdout.write(f"  予約 #{res.pk}『{res.biblio}』{res.pickup}・期限 {md(res.hold_until)} → 期限切れ")
            self.stdout.write(self.style.SUCCESS(f"    資料 {res.copy.barcode} → {describe(res.copy, nxt)}"))
        late = Loan.objects.filter(returned_on=None, due_on__lt=today)
        people = late.values("patron").distinct().count()
        self.stdout.write(self.style.WARNING(f"延滞：{late.count()} 冊（新しく借りられない利用者 {people} 人）"))
