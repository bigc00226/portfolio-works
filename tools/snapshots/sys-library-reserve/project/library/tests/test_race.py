"""同時の返却：本物のスレッドと DB の接続で、同じ本の 3 冊を同時に返却する"""
import threading

from django.db import connection
from django.test import TransactionTestCase

from library.models import Reservation
from library.services import return_copy

from .base import TODAY, LibraryData


class RaceTests(LibraryData, TransactionTestCase):
    def setUp(self):
        self.make_library()
        for copy, patron in zip(self.copies, self.patrons[3:]):
            self.lend(copy, patron, due=TODAY)
        self.queue = [self.reserve(self.patrons[i], f"10/{12 + i} 09:30") for i in range(3)]

    def test_simultaneous_returns(self):
        """中央館の自動返却機 3 台から同時に返却しても、3 件の予約に 1 冊ずつ"""
        start, errors = threading.Barrier(3), []

        def run(barcode):
            try:
                start.wait()
                return_copy(barcode, self.cen, TODAY)
            except Exception as e:  # noqa: BLE001
                errors.append(e)
            finally:
                connection.close()

        threads = [threading.Thread(target=run, args=(c.barcode,)) for c in self.copies]
        for t in threads:
            t.start()
        for t in threads:
            t.join()
        self.assertEqual(errors, [])
        got = Reservation.objects.filter(status="held").order_by("id")
        self.assertEqual([r.id for r in got], [r.id for r in self.queue], "3 件の予約に 1 冊ずつ")
        self.assertEqual(len({r.copy_id for r in got}), 3)
