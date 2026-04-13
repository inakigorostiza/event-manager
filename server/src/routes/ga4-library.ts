// @ts-nocheck
import { Router } from 'express';
import { prisma } from '../lib/db';

const router = Router();

// List GA4 events (supports ?q= search and ?type= filter)
router.get('/', async (req, res, next) => {
  try {
    const q = req.query.q as string | undefined;
    const type = req.query.type as string | undefined;

    const where: Record<string, unknown> = {};
    if (q) where.name = { contains: q };
    if (type) where.eventType = type;

    const events = await prisma.ga4Event.findMany({
      where,
      orderBy: [{ eventType: 'asc' }, { name: 'asc' }],
    });

    res.json(events.map((e) => ({ ...e, parameters: JSON.parse(e.parameters) })));
  } catch (err) { next(err); }
});

// Get single GA4 event by name
router.get('/:name', async (req, res, next) => {
  try {
    const event = await prisma.ga4Event.findUnique({ where: { name: req.params.name } });
    if (!event) { res.status(404).json({ error: 'GA4 event not found' }); return; }
    res.json({ ...event, parameters: JSON.parse(event.parameters) });
  } catch (err) { next(err); }
});

// Custom event library
router.get('/custom/list', async (_req, res, next) => {
  try {
    const events = await prisma.customEventLibrary.findMany({ orderBy: { name: 'asc' } });
    res.json(events.map((e) => ({ ...e, parameters: JSON.parse(e.parameters) })));
  } catch (err) { next(err); }
});

router.post('/custom', async (req, res, next) => {
  try {
    const { name, parameters = [] } = req.body;
    const event = await prisma.customEventLibrary.upsert({
      where: { name },
      update: { parameters: JSON.stringify(parameters) },
      create: { name, parameters: JSON.stringify(parameters) },
    });
    res.status(201).json({ ...event, parameters: JSON.parse(event.parameters) });
  } catch (err) { next(err); }
});

export default router;
