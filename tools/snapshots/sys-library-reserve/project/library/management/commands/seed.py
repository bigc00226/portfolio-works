"""開発用データを入れ直す（館・休館日・書誌・資料・利用者・貸出・予約）。名前・書名はすべて架空"""
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

from django.contrib.auth.hashers import make_password
from django.contrib.auth.models import User
from django.core.management.base import BaseCommand
from django.db import connection, transaction

from library import clock
from library.models import Biblio, Branch, ClosedDay, Copy, Loan, Patron, Reservation

JST = ZoneInfo("Asia/Tokyo")
HOLIDAYS = {date(2026, 10, 12), date(2026, 11, 3), date(2026, 11, 23), date(2027, 1, 1), date(2027, 1, 11)}
FIRST, LAST = date(2026, 10, 1), date(2027, 1, 31)

# 館：コード・名前・定休日（0＝月曜、3＝木曜）・館内整理日
BRANCHES = [
    ("CEN", "中央館", 0, []),
    ("KIT", "北分館", 0, [date(2026, 10, 2), date(2026, 11, 6), date(2026, 12, 4), date(2027, 1, 8)]),
    ("EKI", "駅前分館", 3, []),
]
# 書誌：タイトル・著者・出版者・出版年・資料（資料番号・所蔵館）
BOOKS = [
    ("星降る町の時計師", "青井 ゆう", "みほん書房", 2026, [("1000101", "CEN"), ("1000102", "KIT"), ("1000103", "EKI")]),
    ("潮見坂の喫茶室", "森川 しおり", "サンプル社", 2025, [("1000201", "CEN"), ("1000202", "KIT")]),
    ("はじめての家庭菜園ノート", "野田 みのる", "みほん書房", 2024, [("1000301", "KIT")]),
    ("雨の日の天気図ノート", "川瀬 そら", "サンプル社", 2023, [("1000401", "CEN")]),
]
PATRONS = [
    ("20010001", "山田 花子"),
    ("20010002", "佐藤 健"),
    ("20010003", "鈴木 美咲"),
    ("20010004", "高橋 誠"),
    ("20010005", "田中 陽菜"),
    ("20010006", "伊藤 大輔"),
    ("20010007", "渡辺 さくら"),
    ("20010008", "中村 翔"),
]
# 貸出中：資料番号・利用者番号・貸出日・返却期限
LOANS = [
    ("1000101", "20010007", "10/21", "11/04"),
    ("1000102", "20010008", "10/23", "11/06"),
    ("1000103", "20010005", "10/25", "11/08"),
    ("1000202", "20010006", "10/27", "11/10"),
    ("1000301", "20010003", "10/14", "10/28"),  # 延滞中
]
# 『星降る町の時計師』の予約：旧システムから移行した分（受付番号は移行した順で、予約日時の順とは違う）
QUEUE = [
    ("20010004", "10/20 10:10", "CEN"),
    ("20010001", "10/12 09:30", "CEN"),
    ("20010005", "10/26 19:55", "CEN"),
    ("20010002", "10/12 18:05", "KIT"),
    ("20010003", "10/15 12:40", "EKI"),
    ("20010006", "11/01 08:30", "KIT"),
]


def day(s: str) -> date:
    return datetime.strptime(f"2026/{s}", "%Y/%m/%d").date()


def at(s: str) -> datetime:
    return datetime.strptime(f"2026/{s}", "%Y/%m/%d %H:%M").replace(tzinfo=JST)


def closed_days(weekday: int, extra: list[date]) -> dict[date, str]:
    """定休日（祝日なら開館して、次の平日を休館に）・館内整理日・年末年始"""
    out, d = {}, FIRST
    while d <= LAST:
        if d.weekday() == weekday:
            moved = d
            while moved in HOLIDAYS or moved.weekday() >= 5:
                moved += timedelta(days=1)
            out[moved] = "休館日" if moved == d else "休館日（祝日の振替）"
        d += timedelta(days=1)
    for d in extra:
        out[d] = "館内整理日"
    for i in range(6):
        out[date(2026, 12, 29) + timedelta(days=i)] = "年末年始"
    return out


class Command(BaseCommand):
    help = "開発用データを入れ直す（館・休館日・書誌・資料・利用者・貸出・予約）"

    @transaction.atomic
    def handle(self, *args, **options):
        with connection.cursor() as c:
            c.execute(
                "TRUNCATE library_reservation, library_loan, library_copy, library_patron, "
                "library_biblio, library_closedday, library_branch RESTART IDENTITY CASCADE"
            )
        User.objects.filter(is_staff=False).delete()
        if not User.objects.filter(username="staff").exists():
            User.objects.create_superuser("staff", password="staff-dev-pass")

        branch = {}
        for code, name, weekday, extra in BRANCHES:
            branch[code] = Branch.objects.create(code=code, name=name)
            for d, reason in sorted(closed_days(weekday, extra).items()):
                ClosedDay.objects.create(branch=branch[code], date=d, reason=reason)

        books, copy = [], {}
        for title, author, publisher, year, copies in BOOKS:
            b = Biblio.objects.create(title=title, author=author, publisher=publisher, year=year)
            books.append(b)
            for barcode, home in copies:
                copy[barcode] = Copy.objects.create(barcode=barcode, biblio=b, home=branch[home], location=branch[home])

        password = make_password("library-dev")  # 開発用（全員同じ）
        patron = {}
        for card, name in PATRONS:
            user = User.objects.create(username=card, password=password)
            patron[card] = Patron.objects.create(card=card, name=name, user=user)

        for barcode, card, loaned, due in LOANS:
            c = copy[barcode]
            c.status = Copy.Status.LOANED
            c.save()
            Loan.objects.create(copy=c, patron=patron[card], branch=c.home, loaned_on=day(loaned), due_on=day(due))

        for card, when, pickup in QUEUE:
            Reservation.objects.create(biblio=books[0], patron=patron[card], pickup=branch[pickup], reserved_at=at(when))
        # 『潮見坂の喫茶室』：中央館で取り置き中（期限 11/3）、次は北分館で受け取る予約
        held = copy["1000201"]
        held.status = Copy.Status.HELD
        held.save()
        Reservation.objects.create(
            biblio=books[1], patron=patron["20010007"], pickup=branch["CEN"], reserved_at=at("10/18 14:20"),
            status=Reservation.Status.HELD, copy=held, hold_until=day("11/03"),
        )
        Reservation.objects.create(biblio=books[1], patron=patron["20010008"], pickup=branch["KIT"], reserved_at=at("10/22 11:00"))
        Reservation.objects.create(biblio=books[1], patron=patron["20010002"], pickup=branch["CEN"], reserved_at=at("10/30 20:15"))

        counts = [
            ("館", Branch), ("休館日", ClosedDay), ("書誌", Biblio), ("資料", Copy),
            ("利用者", Patron), ("貸出", Loan), ("予約", Reservation),
        ]
        self.stdout.write(self.style.SUCCESS(f"開発用データを入れ直しました（きょう {clock.today():%Y-%m-%d}）"))
        self.stdout.write("  " + "・".join(f"{label} {model.objects.count()}" for label, model in counts))
