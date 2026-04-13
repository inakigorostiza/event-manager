// @ts-nocheck
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/db';
import { validate } from '../middleware/validate';

const router = Router();

const createSchema = z.object({
  name: z.string().min(1),
  domainId: z.string().min(1),
  type: z.enum(['macro', 'micro']).default('macro'),
  description: z.string().optional(),
});

const updateSchema = z.object({
  name: z.string().min(1).optional(),
  type: z.enum(['macro', 'micro']).optional(),
  description: z.string().nullable().optional(),
});

// List goals for a domain
router.get('/', async (req, res, next) => {
  try {
    const domainId = req.query.domainId as string | undefined;
    const goals = await prisma.goal.findMany({
      where: domainId ? { domainId } : undefined,
      orderBy: { position: 'asc' },
    });
    res.json(goals);
  } catch (err) { next(err); }
});

// Get single goal
router.get('/:id', async (req, res, next) => {
  try {
    const goal = await prisma.goal.findUnique({ where: { id: req.params.id } });
    if (!goal) { res.status(404).json({ error: 'Goal not found' }); return; }
    res.json(goal);
  } catch (err) { next(err); }
});

// Create goal
router.post('/', validate(createSchema), async (req, res, next) => {
  try {
    const maxPos = await prisma.goal.aggregate({
      where: { domainId: req.body.domainId },
      _max: { position: true },
    });
    const goal = await prisma.goal.create({
      data: { ...req.body, position: (maxPos._max.position ?? -1) + 1 },
    });
    res.status(201).json(goal);
  } catch (err) { next(err); }
});

// Update goal
router.put('/:id', validate(updateSchema), async (req, res, next) => {
  try {
    const goal = await prisma.goal.update({ where: { id: req.params.id }, data: req.body });
    res.json(goal);
  } catch (err) { next(err); }
});

// Delete goal (cascades journeys)
router.delete('/:id', async (req, res, next) => {
  try {
    await prisma.goal.delete({ where: { id: req.params.id } });
    res.status(204).end();
  } catch (err) { next(err); }
});

export default router;
