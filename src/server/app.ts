import Fastify, { type FastifyInstance } from 'fastify';
import fastifyStatic from '@fastify/static';
import { existsSync } from 'node:fs';
import { ZodError } from 'zod';
import type { DB } from './db/index.ts';
import { settingsRoutes } from './routes/settings.ts';
import { masterRoutes } from './routes/master.ts';
import { inventoryRoutes } from './routes/inventory.ts';
import { planRoutes } from './routes/plan.ts';
import { taskRoutes } from './routes/tasks.ts';
import { journalRoutes } from './routes/journal.ts';
import { planYearRoutes } from './routes/planYears.ts';
import { dataRoutes, type BackupConfig } from './routes/data.ts';
import { rejectReason } from './requestGuard.ts';

export interface AppOptions {
  db: DB;
  /** A lefordított kliens mappája; ha létezik, a szerver ezt is kiszolgálja. */
  clientDir?: string;
  /** A mentések helye (kézi mentéshez és visszatöltés előtti mentéshez) */
  backup?: BackupConfig;
  logger?: boolean;
  /** A futó verzió és a példány neve (pl. „teszt”); a /api/health adja vissza */
  info?: { version: string; environment?: string };
  /** A beépített otthoni címeken túl elfogadott gépnevek (KERT_HOSTS) */
  allowedHosts?: string[];
}

export function buildApp({ db, clientDir, backup, logger = false, info = { version: 'fejlesztői' }, allowedHosts = [] }: AppOptions): FastifyInstance {
  const app = Fastify({ logger });

  app.setErrorHandler((err, _req, reply) => {
    if (err instanceof ZodError) {
      return reply.status(400).send({
        error: 'Érvénytelen adat',
        issues: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
    }
    const status = (err as { statusCode?: number }).statusCode ?? 500;
    if (status >= 500) app.log.error(err);
    return reply.status(status).send({ error: (err as Error).message });
  });

  app.addHook('onRequest', async (req, reply) => {
    const reason = rejectReason(req.method, req.headers.host, req.headers.origin, allowedHosts);
    if (reason) return reply.status(403).send({ error: reason });
  });

  app.register(
    async (api) => {
      api.get('/health', async () => ({ ok: true, ...info }));
      await api.register(settingsRoutes(db));
      await api.register(masterRoutes(db));
      await api.register(inventoryRoutes(db));
      await api.register(planRoutes(db));
      await api.register(taskRoutes(db));
      await api.register(journalRoutes(db));
      await api.register(planYearRoutes(db));
      await api.register(dataRoutes(db, backup));
    },
    { prefix: '/api' },
  );

  if (clientDir && existsSync(clientDir)) {
    app.register(fastifyStatic, { root: clientDir, wildcard: false });
    // SPA: minden nem-API útvonal az index.html-t kapja
    app.setNotFoundHandler((req, reply) => {
      if (req.url.startsWith('/api/')) return reply.status(404).send({ error: 'Nem található' });
      return reply.sendFile('index.html');
    });
  }

  return app;
}
