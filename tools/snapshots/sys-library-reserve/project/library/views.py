"""利用者のマイページと、自動返却機（館の端末）の API"""
import json

from django.conf import settings
from django.contrib.auth.decorators import login_required
from django.http import JsonResponse
from django.shortcuts import render
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_POST

from . import clock
from .models import Branch
from .services import Refused, queue_position, return_copy


@login_required
def mypage(request):
    patron = request.user.patron
    today = clock.today()
    loans = list(patron.loans.filter(returned_on=None).select_related("copy__biblio").order_by("due_on"))
    reservations = list(
        patron.reservations.filter(status__in=["waiting", "transit", "held"])
        .select_related("biblio", "pickup")
        .order_by("reserved_at")
    )
    for r in reservations:
        r.position = queue_position(r) if r.status == "waiting" else None
    context = {
        "patron": patron,
        "today": today,
        "loans": loans,
        "late": any(loan.due_on < today for loan in loans),
        "reservations": reservations,
    }
    return render(request, "library/mypage.html", context)


@csrf_exempt
@require_POST
def api_return(request):
    """自動返却機からの返却。端末のトークンで確かめる"""
    if request.headers.get("Authorization") != f"Token {settings.COUNTER_TOKEN}":
        return JsonResponse({"error": "unauthorized"}, status=401)
    body = json.loads(request.body)
    at = Branch.objects.get(code=body["branch"])
    try:
        copy, res = return_copy(body["barcode"], at, clock.today())
    except Refused as e:
        return JsonResponse({"error": str(e)}, status=409)
    return JsonResponse(
        {
            "barcode": copy.barcode,
            "reservation": res.pk if res else None,
            "pickup": res.pickup.name if res else None,
            "hold_until": res.hold_until.isoformat() if res and res.hold_until else None,
        }
    )
