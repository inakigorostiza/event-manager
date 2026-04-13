import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/db';
import { validate } from '../middleware/validate';

const router = Router();

const createSchema = z.object({
  name: z.string().min(1),
  hostname: z.string().min(1),
});

const updateSchema = z.object({
  name: z.string().min(1).optional(),
  hostname: z.string().min(1).optional(),
});

// List all domains
router.get('/', async (_req, res, next) => {
  try {
    const domains = await prisma.domain.findMany({ orderBy: { name: 'asc' } });
    res.json(domains);
  } catch (err) { next(err); }
});

// Get domain by id (with nested journeys > funnels > events)
router.get('/:id', async (req, res, next) => {
  try {
    const domain = await prisma.domain.findUnique({
      where: { id: req.params.id },
      include: {
        journeys: {
          orderBy: { position: 'asc' },
          include: {
            funnels: { orderBy: { position: 'asc' }, include: { events: { orderBy: { position: 'asc' } } } },
            events: { orderBy: { position: 'asc' } },
          },
        },
      },
    });
    if (!domain) { res.status(404).json({ error: 'Domain not found' }); return; }
    res.json(domain);
  } catch (err) { next(err); }
});

// Find domain by hostname (used by extension for auto-detect)
router.get('/by-hostname/:hostname', async (req, res, next) => {
  try {
    const domain = await prisma.domain.findUnique({ where: { hostname: req.params.hostname } });
    if (!domain) { res.status(404).json({ error: 'Domain not found' }); return; }
    res.json(domain);
  } catch (err) { next(err); }
});

// Create domain
router.post('/', validate(createSchema), async (req, res, next) => {
  try {
    const domain = await prisma.domain.create({ data: req.body });
    res.status(201).json(domain);
  } catch (err: any) {
    if (err.code === 'P2002') { res.status(409).json({ error: 'A domain with this hostname already exists' }); return; }
    next(err);
  }
});

// Update domain
router.put('/:id', validate(updateSchema), async (req, res, next) => {
  try {
    const domain = await prisma.domain.update({ where: { id: req.params.id }, data: req.body });
    res.json(domain);
  } catch (err) { next(err); }
});

// Delete domain (cascades journeys > funnels > events)
router.delete('/:id', async (req, res, next) => {
  try {
    await prisma.domain.delete({ where: { id: req.params.id } });
    res.status(204).end();
  } catch (err) { next(err); }
});

export default router;
