import { createServer, type ServerResponse } from 'node:http';
import { allocate } from './allocate.ts';
import { addBusinessDays, addDays, businessDaysBetween, daysBetween } from './calendar.ts';
import { today } from './clock.ts';
import * as repo from './db.ts';
import { purchaseOrderPdf } from './pdf.ts';
import { buildPurchaseOrders } from './purchase-order.ts';
import { arrivalDate, dailySeries, HISTORY_DAYS, suggest, usableQty } from './reorder.ts';
import type { ISODate } from './types.ts';
import * as view from './views.ts';

const PORT = Number(process.env.PORT ?? 8080);

/** 発注提案（今日の時点・納品は翌営業日から） */
async function reorderRows(day: ISODate): Promise<view.ReorderRow[]> {
  const delivery = addBusinessDays(day, 1);
  const [items, suppliers, lots, ships, onOrder] = await Promise.all([
    repo.items(), repo.suppliers(), repo.lots(), repo.shipments(addDays(day, -HISTORY_DAYS), day), repo.onOrder(),
  ]);
  return items.map((item) => {
    const supplier = suppliers.find((s) => s.id === item.supplierId)!;
    const s = suggest(item, dailySeries(ships.get(item.sku), day), usableQty(lots, item, delivery), onOrder.get(item.sku) ?? 0, supplier.leadDays);
    return { item, supplier, s, onOrder: onOrder.get(item.sku) ?? 0, arrival: arrivalDate(day, supplier.leadDays) };
  });
}

const send = (res: ServerResponse, status: number, body: string | Uint8Array, type = 'text/html; charset=utf-8') => {
  res.writeHead(status, { 'content-type': type });
  res.end(body);
};

const server = createServer(async (req, res) => {
  const t0 = performance.now();
  const url = new URL(req.url ?? '/', `http://${req.headers.host}`);
  const day = today();
  try {
    if (url.pathname === '/') {
      res.writeHead(302, { location: '/reorder' }).end();
    } else if (url.pathname === '/stock') {
      const delivery = addBusinessDays(day, 1);
      const [items, lots] = await Promise.all([repo.items(), repo.lots()]);
      const order = new Map(items.map((i) => {
        const mine = lots.filter((l) => l.sku === i.sku);
        return [i.sku, allocate(mine, mine.reduce((a, l) => a + l.qty, 0), delivery, i.minRemainDays).picks];
      }));
      send(res, 200, view.stockPage(day, delivery, items, lots, order, (l) => daysBetween(delivery, l.bestBefore)));
    } else if (url.pathname === '/reorder') {
      const days = businessDaysBetween(addDays(day, -HISTORY_DAYS), day).length;
      send(res, 200, view.reorderPage(day, days, await reorderRows(day)));
    } else if (url.pathname === '/purchase-orders' && req.method === 'POST') {
      let body = '';
      for await (const chunk of req) body += chunk;
      const picked = new URLSearchParams(body).getAll('sku');
      const rows = (await reorderRows(day)).filter((r) => picked.includes(r.item.sku));
      const pos = buildPurchaseOrders(rows.map((r) => r.s), rows.map((r) => r.item), await repo.suppliers(), day, (await repo.countOrders(day)) + 1);
      await repo.savePurchaseOrders(pos);
      res.writeHead(303, { location: `/purchase-orders?created=${pos.map((p) => p.poNo).join(',')}` }).end();
    } else if (url.pathname === '/purchase-orders') {
      const created = url.searchParams.get('created')?.split(',').filter(Boolean) ?? [];
      send(res, 200, view.purchaseOrdersPage(day, await repo.purchaseOrders(), created));
    } else if (url.pathname.startsWith('/purchase-orders/')) {
      const [, no = '', pdf] = /^\/purchase-orders\/(PO-\d{8}-\d{3})(\.pdf)?$/.exec(url.pathname) ?? [];
      const po = (await repo.purchaseOrders()).find((p) => p.poNo === no);
      if (!po) send(res, 404, view.notFoundPage(day));
      else if (pdf) {
        res.setHeader('content-disposition', `inline; filename="${po.poNo}.pdf"`);
        send(res, 200, await purchaseOrderPdf(po), 'application/pdf');
      } else send(res, 200, view.purchaseOrderPage(day, po));
    } else {
      send(res, 404, view.notFoundPage(day));
    }
  } catch (err) {
    console.error(err);
    if (!res.headersSent) send(res, 500, 'Internal Server Error', 'text/plain; charset=utf-8');
  } finally {
    console.log(`${req.method} ${url.pathname} ${res.statusCode} ${(performance.now() - t0).toFixed(0)}ms`);
  }
});

server.listen(PORT, () => console.log(`在庫・発注管理  http://localhost:${PORT}`));
