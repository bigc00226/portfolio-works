"""貸出・返却・予約の処理（職員のカウンター・自動返却機の API・日次処理から呼ぶ）"""
from datetime import date, timedelta

from django.db import transaction
from django.db.models import Q

from .models import Branch, Copy, Loan, Patron, Reservation
from .opening import add_open_days, next_open_day

HOLD_DAYS = 7  # 取り置き：受取館の開館日で 7 日
LOAN_DAYS = 14  # 貸出期間
LOAN_LIMIT = 10  # 1 人 10 冊まで

S, R = Copy.Status, Reservation.Status


class Refused(Exception):
    """処理できない理由（画面にそのまま出す）"""


def md(d: date) -> str:
    return f"{d.month}/{d.day}"


def hold_deadline(branch: Branch, start: date) -> date:
    """取り置き期限：取り置きを始めた日の翌日から、受取館の開館日で 7 日目"""
    return add_open_days(branch, start, HOLD_DAYS)


def allocate(copy: Copy, at: Branch, today: date) -> Reservation | None:
    """手元に来た資料を予約の先頭に割り当てる（受取館が違えば回送）。予約がなければ所蔵館へ"""
    res = (
        Reservation.objects.select_for_update()
        .filter(biblio_id=copy.biblio_id, status=R.WAITING)
        .order_by("reserved_at", "id")  # 予約日時の順（受付番号の順ではない）
        .first()
    )
    copy.location = at
    if res is None:
        copy.status, copy.to_branch = (S.SHELF, None) if at.id == copy.home_id else (S.TRANSIT, copy.home)
        copy.save()
        return None
    res.copy = copy
    if res.pickup_id == at.id:
        res.status, res.hold_until = R.HELD, hold_deadline(at, today)
        copy.status, copy.to_branch = S.HELD, None
    else:
        res.status, res.hold_until = R.TRANSIT, None
        copy.status, copy.to_branch = S.TRANSIT, res.pickup
    copy.save()
    res.save()
    return res


@transaction.atomic
def return_copy(barcode: str, at: Branch, today: date) -> tuple[Copy, Reservation | None]:
    """返却（どの館でも）：貸出を閉じて、予約の先頭へ"""
    copy = Copy.objects.select_for_update().get(barcode=barcode)
    if copy.status != S.LOANED:
        raise Refused(f"{barcode} は貸出中ではありません（{copy.get_status_display()}）")
    Loan.objects.filter(copy=copy, returned_on=None).update(returned_on=today)
    return copy, allocate(copy, at, today)


@transaction.atomic
def arrive(barcode: str, at: Branch, today: date) -> tuple[Copy, Reservation | None]:
    """回送の到着：予約の受取館なら、着いた日から取り置き。所蔵館なら書架へ"""
    copy = Copy.objects.get(barcode=barcode)
    if copy.status != S.TRANSIT or copy.to_branch_id != at.id:
        raise Refused(f"{barcode} は {at} 宛ての回送ではありません")
    res = copy.reservations.filter(status=R.TRANSIT).first()
    copy.location, copy.to_branch = at, None
    if res is None:
        copy.status = S.SHELF
    else:
        copy.status = S.HELD
        res.status, res.hold_until = R.HELD, hold_deadline(at, today)
        res.save()
    copy.save()
    return copy, res


@transaction.atomic
def check_out(card: str, barcode: str, at: Branch, today: date) -> Loan:
    """貸出：延滞中の利用者・冊数の上限・ほかの人の取り置きは断る"""
    patron = Patron.objects.get(card=card)
    copy = Copy.objects.get(barcode=barcode)
    loans = Loan.objects.filter(patron=patron, returned_on=None)
    late = loans.filter(due_on__lt=today).select_related("copy__biblio").order_by("due_on").first()
    if late:
        raise Refused(f"延滞中の資料があるため貸出できません（『{late.copy.biblio}』返却期限 {md(late.due_on)}）")
    if loans.count() >= LOAN_LIMIT:
        raise Refused(f"貸出は 1 人 {LOAN_LIMIT} 冊までです")
    if copy.status == S.HELD:
        res = copy.reservations.filter(status=R.HELD).first()
        if res is None or res.patron_id != patron.id:
            raise Refused(f"{barcode} はほかの利用者の取り置き中です")
        res.status = R.DONE
        res.save()
    elif copy.status != S.SHELF:
        raise Refused(f"{barcode} は貸出できません（{copy.get_status_display()}）")
    copy.status, copy.location = S.LOANED, at
    copy.save()
    due = next_open_day(at, today + timedelta(days=LOAN_DAYS))
    return Loan.objects.create(copy=copy, patron=patron, branch=at, loaned_on=today, due_on=due)


@transaction.atomic
def expire_holds(today: date) -> list[tuple[Reservation, Reservation | None]]:
    """日次処理：取り置き期限を過ぎた予約を期限切れにして、資料を次の予約へ"""
    done = []
    held = Reservation.objects.filter(status=R.HELD, hold_until__lt=today)
    for res in held.select_related("copy", "pickup", "biblio").order_by("hold_until", "id"):
        res.status = R.EXPIRED
        res.save()
        done.append((res, allocate(res.copy, res.pickup, today)))
    return done


def describe(copy: Copy, res: Reservation | None) -> str:
    """割り当ての結果（画面・日次処理の表示）"""
    if res is None:
        return "予約なし：書架へ" if copy.status == S.SHELF else f"予約なし：所蔵館（{copy.to_branch}）へ回送"
    if res.status == R.HELD:
        return f"予約 #{res.pk}：{res.pickup}で取り置き（期限 {md(res.hold_until)}）"
    return f"予約 #{res.pk}：{res.pickup}へ回送"


def queue_position(res: Reservation) -> int:
    """順番待ちの何番目か（予約日時の順）"""
    ahead = Reservation.objects.filter(biblio_id=res.biblio_id, status=R.WAITING).filter(
        Q(reserved_at__lt=res.reserved_at) | Q(reserved_at=res.reserved_at, id__lt=res.id)
    )
    return ahead.count() + 1
