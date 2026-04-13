// @ts-nocheck
import express from 'express';
import { PrismaClient } from '@prisma/client';
import cors from 'cors';

const prisma = new PrismaClient();
const app = express();

app.use(cors({ origin: true }));
app.use(express.json());

app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));

// Domains
app.get('/api/domains', async (_req, res) => {
  const domains = await prisma.domain.findMany({ orderBy: { name: 'asc' } });
  res.json(domains);
});

app.get('/api/domains/by-hostname/:hostname', async (req, res) => {
  const domain = await prisma.domain.findUnique({ where: { hostname: req.params.hostname } });
  if (!domain) { res.status(404).json({ error: 'Not found' }); return; }
  res.json(domain);
});

app.post('/api/domains', async (req, res) => {
  try {
    const domain = await prisma.domain.create({ data: req.body });
    res.status(201).json(domain);
  } catch (err: any) {
    if (err.code === 'P2002') { res.status(409).json({ error: 'Hostname already exists' }); return; }
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/domains/:id', async (req, res) => {
  const domain = await prisma.domain.update({ where: { id: req.params.id }, data: req.body });
  res.json(domain);
});

app.delete('/api/domains/:id', async (req, res) => {
  await prisma.domain.delete({ where: { id: req.params.id } });
  res.status(204).end();
});

// Goals
app.get('/api/goals', async (req, res) => {
  const domainId = req.query.domainId as string;
  const goals = await prisma.goal.findMany({ where: domainId ? { domainId } : undefined, orderBy: { position: 'asc' } });
  res.json(goals);
});

app.post('/api/goals', async (req, res) => {
  const maxPos = await prisma.goal.aggregate({ where: { domainId: req.body.domainId }, _max: { position: true } });
  const goal = await prisma.goal.create({ data: { ...req.body, position: (maxPos._max?.position ?? -1) + 1 } });
  res.status(201).json(goal);
});

app.put('/api/goals/:id', async (req, res) => {
  const goal = await prisma.goal.update({ where: { id: req.params.id }, data: req.body });
  res.json(goal);
});

app.delete('/api/goals/:id', async (req, res) => {
  await prisma.goal.delete({ where: { id: req.params.id } });
  res.status(204).end();
});

// Journeys
function parseEvent(e: any) { return { ...e, parameters: JSON.parse(e.parameters || '[]') }; }
function parseTree(journeys: any[]): any[] {
  return journeys.map((j) => ({
    ...j,
    events: (j.events || []).map(parseEvent),
    funnels: (j.funnels || []).map((f: any) => ({ ...f, events: (f.events || []).map(parseEvent) })),
    subJourneys: j.subJourneys ? parseTree(j.subJourneys) : [],
  }));
}

const journeyInclude: any = {
  funnels: { orderBy: { position: 'asc' }, include: { events: { orderBy: { position: 'asc' } } } },
  events: { orderBy: { position: 'asc' } },
  subJourneys: {
    orderBy: { position: 'asc' },
    include: {
      funnels: { orderBy: { position: 'asc' }, include: { events: { orderBy: { position: 'asc' } } } },
      events: { orderBy: { position: 'asc' } },
      subJourneys: {
        orderBy: { position: 'asc' },
        include: {
          funnels: { orderBy: { position: 'asc' }, include: { events: { orderBy: { position: 'asc' } } } },
          events: { orderBy: { position: 'asc' } },
        },
      },
    },
  },
};

app.get('/api/journeys', async (req, res) => {
  const goalId = req.query.goalId as string;
  const journeys = await prisma.journey.findMany({
    where: { ...(goalId ? { goalId } : {}), parentJourneyId: null },
    orderBy: { position: 'asc' }, include: journeyInclude,
  });
  res.json(parseTree(journeys));
});

app.get('/api/journeys/:id', async (req, res) => {
  const journey = await prisma.journey.findUnique({ where: { id: req.params.id }, include: journeyInclude });
  if (!journey) { res.status(404).json({ error: 'Not found' }); return; }
  res.json(parseTree([journey])[0]);
});

app.post('/api/journeys', async (req, res) => {
  const { parentJourneyId, ...rest } = req.body;
  const where = parentJourneyId ? { parentJourneyId } : { goalId: rest.goalId, parentJourneyId: null };
  const maxPos = await prisma.journey.aggregate({ where, _max: { position: true } });
  const journey = await prisma.journey.create({ data: { ...rest, parentJourneyId: parentJourneyId || null, position: (maxPos._max?.position ?? -1) + 1 } });
  res.status(201).json(journey);
});

app.put('/api/journeys/:id', async (req, res) => {
  const journey = await prisma.journey.update({ where: { id: req.params.id }, data: req.body });
  res.json(journey);
});

app.delete('/api/journeys/:id', async (req, res) => {
  await prisma.journey.delete({ where: { id: req.params.id } });
  res.status(204).end();
});

app.put('/api/journeys/reorder', async (req, res) => {
  const ops = req.body.items.map((i: any) => prisma.journey.update({ where: { id: i.id }, data: { position: i.position } }));
  await prisma.$transaction(ops);
  res.json({ ok: true });
});

// Funnels
app.post('/api/funnels/journey/:journeyId', async (req, res) => {
  const maxPos = await prisma.funnel.aggregate({ where: { journeyId: req.params.journeyId }, _max: { position: true } });
  const funnel = await prisma.funnel.create({ data: { journeyId: req.params.journeyId, ...req.body, position: (maxPos._max?.position ?? -1) + 1 } });
  res.status(201).json(funnel);
});

app.put('/api/funnels/:id', async (req, res) => {
  const funnel = await prisma.funnel.update({ where: { id: req.params.id }, data: req.body });
  res.json(funnel);
});

app.delete('/api/funnels/:id', async (req, res) => {
  await prisma.funnel.delete({ where: { id: req.params.id } });
  res.status(204).end();
});

// Events
app.post('/api/events', async (req, res) => {
  const { parameters, position, ...rest } = req.body;
  let pos = position;
  if (pos === undefined) {
    const where = rest.funnelId ? { funnelId: rest.funnelId } : { journeyId: rest.journeyId };
    const maxPos = await prisma.event.aggregate({ where, _max: { position: true } });
    pos = (maxPos._max?.position ?? -1) + 1;
  }
  if (rest.funnelId) {
    const funnel = await prisma.funnel.findUnique({ where: { id: rest.funnelId } });
    if (!funnel) { res.status(404).json({ error: 'Funnel not found' }); return; }
    const count = await prisma.event.count({ where: { funnelId: rest.funnelId } });
    if (count >= funnel.eventCount) { res.status(400).json({ error: 'Funnel full' }); return; }
  }
  const event = await prisma.event.create({ data: { ...rest, parameters: JSON.stringify(parameters || []), position: pos } });
  res.status(201).json({ ...event, parameters: JSON.parse(event.parameters) });
});

app.put('/api/events/:id', async (req, res) => {
  const { parameters, ...rest } = req.body;
  const data: any = { ...rest };
  if (parameters !== undefined) data.parameters = JSON.stringify(parameters);
  const event = await prisma.event.update({ where: { id: req.params.id }, data });
  res.json({ ...event, parameters: JSON.parse(event.parameters) });
});

app.delete('/api/events/:id', async (req, res) => {
  await prisma.event.delete({ where: { id: req.params.id } });
  res.status(204).end();
});

app.put('/api/events/reorder', async (req, res) => {
  const ops = req.body.items.map((i: any) => prisma.event.update({ where: { id: i.id }, data: { position: i.position } }));
  await prisma.$transaction(ops);
  res.json({ ok: true });
});

// GA4 Events
app.get('/api/ga4-events', async (req, res) => {
  const q = req.query.q as string;
  const where: any = {};
  if (q) where.name = { contains: q };
  const events = await prisma.ga4Event.findMany({ where, orderBy: [{ eventType: 'asc' }, { name: 'asc' }] });
  res.json(events.map((e) => ({ ...e, parameters: JSON.parse(e.parameters) })));
});

app.get('/api/ga4-events/custom/list', async (_req, res) => {
  const events = await prisma.customEventLibrary.findMany({ orderBy: { name: 'asc' } });
  res.json(events.map((e) => ({ ...e, parameters: JSON.parse(e.parameters) })));
});

app.post('/api/ga4-events/custom', async (req, res) => {
  const { name, parameters = [] } = req.body;
  const event = await prisma.customEventLibrary.upsert({
    where: { name },
    update: { parameters: JSON.stringify(parameters) },
    create: { name, parameters: JSON.stringify(parameters) },
  });
  res.status(201).json({ ...event, parameters: JSON.parse(event.parameters) });
});

app.get('/api/ga4-events/:name', async (req, res) => {
  const event = await prisma.ga4Event.findUnique({ where: { name: req.params.name } });
  if (!event) { res.status(404).json({ error: 'Not found' }); return; }
  res.json({ ...event, parameters: JSON.parse(event.parameters) });
});

// Upload stub (no filesystem on Vercel)
app.post('/api/upload', (_req, res) => res.status(501).json({ error: 'Upload not available in serverless mode' }));

export default app;
