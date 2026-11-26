import { createServer, type ServerResponse } from 'node:http';
import { today } from './clock.ts';
import { payrollCsv } from './payroll.ts';
import { monthReport } from './report.ts';
import { addMonths } from './time.ts';
import * as view from './views.ts';

const PORT = Number(process.env.PORT ?? 8080);

const send = (res: ServerResponse, status: number, body: string, type = 'text/html; charset=utf-8') => {
  res.writeHead(status, { 'content-type': type });
  res.end(body);
};

const server = createServer(async (req, res) => {
  const t0 = performance.now();
  const url = new URL(req.url ?? '/', `http://${req.headers.host}`);
  const day = today();
  const q = url.searchParams.get('month') ?? '';
  const month = /^\d{4}-\d{2}$/.test(q) ? q : addMonths(day.slice(0, 7), -1); // 既定は前の月（締めた月）
  try {
    if (url.pathname === '/') {
      res.writeHead(302, { location: `/attendance?month=${month}` }).end();
    } else if (url.pathname === '/attendance') {
      send(res, 200, view.monthPage(day, month, await monthReport(month)));
    } else if (url.pathname.startsWith('/attendance/')) {
      const row = (await monthReport(month)).find((r) => r.staff.id === url.pathname.slice('/attendance/'.length));
      if (row) send(res, 200, view.staffPage(day, month, row));
      else send(res, 404, view.notFoundPage(day));
    } else if (url.pathname === '/payroll.csv') {
      res.setHeader('content-disposition', `attachment; filename="payroll-${month}.csv"`);
      send(res, 200, payrollCsv(month, await monthReport(month)), 'text/csv; charset=utf-8');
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

server.listen(PORT, () => console.log(`勤怠・給与計算  http://localhost:${PORT}`));
