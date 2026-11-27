"""職員の業務画面（Django の管理画面）とカウンター（返却・到着・貸出）"""
from django.contrib import admin, messages
from django.db.models import Count, Q
from django.shortcuts import redirect
from django.template.response import TemplateResponse
from django.urls import path

from . import clock
from .models import Biblio, Branch, ClosedDay, Copy, Loan, Patron, Reservation
from .services import Refused, arrive, check_out, describe, md, return_copy

admin.site.site_header = "みほん市立図書館 業務システム"
admin.site.site_title = "みほん市立図書館"
admin.site.index_title = "業務メニュー"
admin.site.site_url = None


class CopyInline(admin.TabularInline):
    model = Copy
    fields = ["barcode", "home", "location", "status", "to_branch"]
    readonly_fields = fields
    extra = 0
    can_delete = False


class QueueInline(admin.TabularInline):
    """予約の待ち行列（予約日時の順）"""

    model = Reservation
    fields = ["patron", "pickup", "reserved_at", "status", "copy", "hold_until"]
    readonly_fields = fields
    extra = 0
    can_delete = False
    verbose_name_plural = "予約（予約日時の順）"

    def get_queryset(self, request):
        qs = super().get_queryset(request).exclude(status__in=["done", "cancelled"])
        return qs.order_by("reserved_at", "id")


@admin.register(Biblio)
class BiblioAdmin(admin.ModelAdmin):
    list_display = ["title", "author", "publisher", "year", "copies_count", "waiting_count"]
    search_fields = ["title", "author"]
    inlines = [CopyInline, QueueInline]

    def get_queryset(self, request):
        return super().get_queryset(request).annotate(
            n_copies=Count("copies", distinct=True),
            n_waiting=Count("reservations", filter=Q(reservations__status="waiting"), distinct=True),
        )

    @admin.display(description="所蔵", ordering="n_copies")
    def copies_count(self, obj):
        return obj.n_copies

    @admin.display(description="順番待ち", ordering="n_waiting")
    def waiting_count(self, obj):
        return obj.n_waiting


@admin.register(Copy)
class CopyAdmin(admin.ModelAdmin):
    list_display = ["barcode", "biblio", "home", "location", "status", "to_branch"]
    list_filter = ["status", "location", "biblio"]
    search_fields = ["barcode", "biblio__title"]
    list_select_related = ["biblio", "home", "location", "to_branch"]

    def get_urls(self):
        counter = path("counter/", self.admin_site.admin_view(self.counter), name="library_counter")
        return [counter, *super().get_urls()]

    def counter(self, request):
        """カウンター：返却・回送の到着・貸出（資料番号と利用者番号を読み取る）"""
        if request.method == "POST":
            at = Branch.objects.get(code=request.POST["branch"])
            request.session["branch"] = at.code
            barcode, card = request.POST["barcode"].strip(), request.POST.get("card", "").strip()
            today = clock.today()
            try:
                if "lend" in request.POST:
                    loan = check_out(card, barcode, at, today)
                    messages.success(request, f"貸出：{loan.copy}（返却期限 {md(loan.due_on)}）")
                else:
                    copy = Copy.objects.get(barcode=barcode)
                    if copy.status == Copy.Status.TRANSIT and copy.to_branch_id == at.id:
                        copy, res = arrive(barcode, at, today)
                        messages.success(request, f"到着：{copy} — {describe(copy, res)}")
                    else:
                        copy, res = return_copy(barcode, at, today)
                        messages.success(request, f"返却：{copy} — {describe(copy, res)}")
            except Refused as e:
                messages.error(request, str(e))
            except (Copy.DoesNotExist, Patron.DoesNotExist):
                messages.error(request, "資料番号または利用者番号が見つかりません")
            return redirect("admin:library_counter")
        context = {
            **self.admin_site.each_context(request),
            "title": "カウンター（返却・到着・貸出）",
            "branches": Branch.objects.all(),
            "branch": request.session.get("branch", "CEN"),
            "today": clock.today(),
        }
        return TemplateResponse(request, "admin/library/counter.html", context)


@admin.register(Reservation)
class ReservationAdmin(admin.ModelAdmin):
    list_display = ["id", "biblio", "patron", "pickup", "reserved_at", "status", "copy", "hold_until"]
    list_filter = ["status", "pickup", "biblio"]
    ordering = ["biblio", "reserved_at", "id"]
    list_select_related = ["biblio", "patron", "pickup", "copy"]


@admin.register(Loan)
class LoanAdmin(admin.ModelAdmin):
    list_display = ["copy", "patron", "branch", "loaned_on", "due_on", "returned_on", "is_late"]
    list_filter = ["branch", ("returned_on", admin.EmptyFieldListFilter)]
    list_select_related = ["copy__biblio", "patron", "branch"]

    @admin.display(description="延滞", boolean=True)
    def is_late(self, obj):
        return obj.returned_on is None and obj.due_on < clock.today()


@admin.register(Patron)
class PatronAdmin(admin.ModelAdmin):
    list_display = ["card", "name"]
    search_fields = ["card", "name"]


class ClosedDayInline(admin.TabularInline):
    model = ClosedDay
    extra = 0


@admin.register(Branch)
class BranchAdmin(admin.ModelAdmin):
    list_display = ["code", "name"]
    inlines = [ClosedDayInline]


@admin.register(ClosedDay)
class ClosedDayAdmin(admin.ModelAdmin):
    list_display = ["date", "branch", "reason"]
    list_filter = ["branch"]
    date_hierarchy = "date"
