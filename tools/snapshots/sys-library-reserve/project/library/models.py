"""図書館の予約・貸出のデータ（館・休館日・書誌・資料・利用者・貸出・予約）"""
from django.conf import settings
from django.db import models
from django.db.models import Q


class Branch(models.Model):
    """館（中央館・分館）"""

    code = models.CharField("館コード", max_length=8, unique=True)
    name = models.CharField("館名", max_length=40)

    class Meta:
        verbose_name = verbose_name_plural = "館"
        ordering = ["id"]

    def __str__(self):
        return self.name


class ClosedDay(models.Model):
    """休館日（館ごと：定休日・祝日の振替・館内整理日・年末年始）"""

    branch = models.ForeignKey(Branch, models.CASCADE, related_name="closed_days", verbose_name="館")
    date = models.DateField("日付")
    reason = models.CharField("理由", max_length=40)

    class Meta:
        verbose_name = verbose_name_plural = "休館日"
        ordering = ["date", "branch"]
        constraints = [models.UniqueConstraint(fields=["branch", "date"], name="closed_day_unique")]

    def __str__(self):
        return f"{self.branch} {self.date:%m/%d} {self.reason}"


class Biblio(models.Model):
    """書誌（タイトル）。予約は書誌ごとの待ち行列"""

    title = models.CharField("タイトル", max_length=200)
    author = models.CharField("著者", max_length=100)
    publisher = models.CharField("出版者", max_length=100)
    year = models.PositiveSmallIntegerField("出版年")

    class Meta:
        verbose_name = verbose_name_plural = "書誌"
        ordering = ["id"]

    def __str__(self):
        return self.title


class Copy(models.Model):
    """所蔵（1 冊ごとの資料）"""

    class Status(models.TextChoices):
        SHELF = "shelf", "書架"
        LOANED = "loaned", "貸出中"
        TRANSIT = "transit", "回送中"
        HELD = "held", "取り置き中"

    barcode = models.CharField("資料番号", max_length=20, unique=True)
    biblio = models.ForeignKey(Biblio, models.PROTECT, related_name="copies", verbose_name="書誌")
    home = models.ForeignKey(Branch, models.PROTECT, related_name="+", verbose_name="所蔵館")
    location = models.ForeignKey(Branch, models.PROTECT, related_name="+", verbose_name="いまの館")
    to_branch = models.ForeignKey(Branch, models.PROTECT, null=True, blank=True, related_name="+", verbose_name="回送先")
    status = models.CharField("状態", max_length=10, choices=Status, default=Status.SHELF)

    class Meta:
        verbose_name = verbose_name_plural = "資料"
        ordering = ["barcode"]

    def __str__(self):
        return f"{self.barcode} {self.biblio}"


class Patron(models.Model):
    """利用者（利用者カード）。マイページは Django のユーザー（利用者番号）でログイン"""

    card = models.CharField("利用者番号", max_length=12, unique=True)
    name = models.CharField("氏名", max_length=40)
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, models.CASCADE, null=True, blank=True, related_name="patron", verbose_name="ログイン"
    )

    class Meta:
        verbose_name = verbose_name_plural = "利用者"
        ordering = ["card"]

    def __str__(self):
        return f"{self.card} {self.name}"


class Loan(models.Model):
    """貸出"""

    copy = models.ForeignKey(Copy, models.PROTECT, related_name="loans", verbose_name="資料")
    patron = models.ForeignKey(Patron, models.PROTECT, related_name="loans", verbose_name="利用者")
    branch = models.ForeignKey(Branch, models.PROTECT, related_name="+", verbose_name="貸出館")
    loaned_on = models.DateField("貸出日")
    due_on = models.DateField("返却期限")
    returned_on = models.DateField("返却日", null=True, blank=True)

    class Meta:
        verbose_name = verbose_name_plural = "貸出"
        ordering = ["-loaned_on", "id"]
        constraints = [
            models.UniqueConstraint(fields=["copy"], condition=Q(returned_on=None), name="one_open_loan_per_copy"),
        ]

    def __str__(self):
        return f"{self.copy}（返却期限 {self.due_on:%m/%d}）"


class Reservation(models.Model):
    """予約（書誌ごとの待ち行列。順番は予約日時）"""

    class Status(models.TextChoices):
        WAITING = "waiting", "順番待ち"
        TRANSIT = "transit", "回送中"
        HELD = "held", "取り置き中"
        DONE = "done", "貸出済み"
        EXPIRED = "expired", "期限切れ"
        CANCELLED = "cancelled", "取消"

    biblio = models.ForeignKey(Biblio, models.PROTECT, related_name="reservations", verbose_name="書誌")
    patron = models.ForeignKey(Patron, models.PROTECT, related_name="reservations", verbose_name="利用者")
    pickup = models.ForeignKey(Branch, models.PROTECT, related_name="+", verbose_name="受取館")
    reserved_at = models.DateTimeField("予約日時")
    status = models.CharField("状態", max_length=10, choices=Status, default=Status.WAITING)
    copy = models.ForeignKey(
        Copy, models.PROTECT, null=True, blank=True, related_name="reservations", verbose_name="割り当てた資料"
    )
    hold_until = models.DateField("取り置き期限", null=True, blank=True)

    class Meta:
        verbose_name = verbose_name_plural = "予約"
        constraints = [
            # 1 冊の資料は、回送中・取り置き中の予約 1 件にだけ
            models.UniqueConstraint(fields=["copy"], condition=Q(status__in=["transit", "held"]), name="one_hold_per_copy"),
        ]

    def __str__(self):
        return f"予約 #{self.pk} {self.biblio}"
