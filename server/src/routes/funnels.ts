// @ts-nocheck
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/db';
import { validate } from '../middleware/validate';

const router = Router();

const createSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  comment: z.string().optional(),
  eventCount: z.number().int().min(1).max(20),
});

// Update schema intentionally excludes eventCount (immutable after creation)
const updateSchema = z.object({
  name: z.string().min(1).optional(),
  description: z.string().nullable().optional(),
  screenshotUrl: z.string().nullable().optional(),
  comment: z.string().nullable().optional(),
});

// Create funnel for a journey
router.post('/journey/:journeyId', validate(createSchema), async (req, res, next) => {
  try {
    const maxPos = await prisma.funnel.aggregate({
      where: { journeyId: req.params.journeyId },
      _max: { position: true },
    });
    const funnel = await prisma.funnel.create({
      data: {
        journeyId: req.params.journeyId,
        name: req.body.name,
        description: req.body.description,
        comment: req.body.comment,
        eventCount: req.body.eventCount,
        position: (maxPos._max.position ?? -1) + 1,
      },
    });
    res.status(201).json(funnel);
  } catch (err) { next(err); }
});

// Update funnel
router.put('/:id', validate(updateSchema), async (req, res, next) => {
  try {
    const funnel = await prisma.funnel.update({
      where: { id: req.params.id },
      data: req.body,
    });
    res.json(funnel);
  } catch (err) { next(err); }
});

// Delete funnel
router.delete('/:id', async (req, res, next) => {
  try {
    await prisma.funnel.delete({ where: { id: req.params.id } });
    res.status(204).end();
  } catch (err) { next(err); }
});

// Reorder funnels
router.put('/reorder', async (req, res, next) => {
  try {
    const { items } = req.body as { items: { id: string; position: number }[] };
    const ops = items.map((item) =>
      prisma.funnel.update({ where: { id: item.id }, data: { position: item.position } })
    );
    await prisma.$transaction(ops);
    res.json({ ok: true });
  } catch (err) { next(err); }
});

export default router;
