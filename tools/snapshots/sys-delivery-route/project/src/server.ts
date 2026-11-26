import { createServer, type ServerResponse } from 'node:http';
import { loadMap, loadProblem } from './db.ts';
import { buildGraph } from './graph.ts';
import { makePlans } from './plan.ts';
import { addDays, today } from './time.ts';
import * as view from './views.ts';

const PORT = Number(process.env.PORT ?? 4630);

const send = (res: ServerResponse, status: number, body: string, type = 'text/html; charset=utf-8') => {
  res.writeHead(status, { 'content-type': type });
  res.end(body);
};

/** その日の注文と道路網から、配車を計算する */
async function build(day: string) {
  const [p, map] = await Promise.all([loadProblem(day), loadMap()]);
  return { today: today(), map, p, ...makePlans(p, buildGraph(map.nodes, map.roads)) };
}

const server = createServer(async (req, res) => {
  const t0 = performance.now();
  const url = new URL(req.url ?? '/', `http://${req.headers.host}`);
  const q = url.searchParams.get('day') ?? '';
  const day = /^\d{4}-\d{2}-\d{2}$/.test(q) ? q : addDays(today(), 1); // 既定は明日の夕方便
  try {
    if (url.pathname === '/') {
      res.writeHead(302, { location: `/plan?day=${day}` }).end();
    } else if (url.pathname === '/plan') {
      send(res, 200, view.planPage(await build(day), url.searchParams.get('mode') === 'manual' ? 'manual' : 'auto'));
    } else if (url.pathname.startsWith('/plan/')) {
      const b = await build(day);
      const route = b.improved.routes.find((r) => r.vehicle.id === url.pathname.slice('/plan/'.length));
      if (route) send(res, 200, view.vehiclePage(b, route));
      else send(res, 404, view.notFoundPage(b.today));
    } else {
      send(res, 404, view.notFoundPage(today()));
    }
  } catch (err) {
    console.error(err);
    if (!res.headersSent) send(res, 500, 'Internal Server Error', 'text/plain; charset=utf-8');
  } finally {
    console.log(`${req.method} ${url.pathname} ${res.statusCode} ${(performance.now() - t0).toFixed(0)}ms`);
  }
});

server.listen(PORT, () => console.log(`配車計画  http://localhost:${PORT}`));
