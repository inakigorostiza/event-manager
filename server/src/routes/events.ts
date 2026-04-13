// @ts-nocheck
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/db';
import { validate } from '../middleware/validate';

const router = Router();

const parameterSchema = z.object({
  name: z.string(),
  type: z.enum(['string', 'number', 'boolean', 'array']),
  required: z.union([z.boolean(), z.literal('rec')]),
  example_value: z.string(),
  description: z.string(),
  isPII: z.boolean().optional().default(false),
});

const createSchema = z.object({
  journeyId: z.string().optional(),
  funnelId: z.string().optional(),
  name: z.string().min(1),
  eventType: z.enum(['ENHANCED_MEASUREMENT', 'RECOMMENDED', 'CUSTOM']),
  parameters: z.array(parameterSchema).optional().default([]),
  position: z.number().optional(),
  comment: z.string().optional(),
  isNewCustom: z.boolean().optional().default(false),
  isKeyEvent: z.boolean().optional().default(false),
}).refine(
  (data) => (data.journeyId && !data.funnelId) || (!data.journeyId && data.funnelId),
  { message: 'Exactly one of journeyId or funnelId must be provided' }
);

const updateSchema = z.object({
  name: z.string().min(1).optional(),
  eventType: z.enum(['ENHANCED_MEASUREMENT', 'RECOMMENDED', 'CUSTOM']).optional(),
  parameters: z.array(parameterSchema).optional(),
  screenshotUrl: z.string().nullable().optional(),
  comment: z.string().nullable().optional(),
  isNewCustom: z.boolean().optional(),
  isKeyEvent: z.boolean().optional(),
});

const reorderSchema = z.object({
  items: z.array(z.object({ id: z.string(), position: z.number() })),
});

// Create event
router.post('/', validate(createSchema), async (req, res, next) => {
  try {
    const { parameters, position, ...rest } = req.body;

    // If position not specified, append at end
    let pos = position;
    if (pos === undefined) {
      const where = rest.funnelId ? { funnelId: rest.funnelId } : { journeyId: rest.journeyId };
      const maxPos = await prisma.event.aggregate({ where, _max: { position: true } });
      pos = (maxPos._max.position ?? -1) + 1;
    }

    // If event belongs to a funnel, check slot capacity
    if (rest.funnelId) {
      const funnel = await prisma.funnel.findUnique({ where: { id: rest.funnelId } });
      if (!funnel) { res.status(404).json({ error: 'Funnel not found' }); return; }
      const eventCount = await prisma.event.count({ where: { funnelId: rest.funnelId } });
      if (eventCount >= funnel.eventCount) {
        res.status(400).json({ error: 'Funnel is full — all slots are occupied' });
        return;
      }
    }

    const event = await prisma.event.create({
      data: {
        ...rest,
        parameters: JSON.stringify(parameters),
        position: pos,
      },
    });
    res.status(201).json({ ...event, parameters: JSON.parse(event.parameters) });
  } catch (err) { next(err); }
});

// Update event
router.put('/:id', validate(updateSchema), async (req, res, next) => {
  try {
    const { parameters, ...rest } = req.body;
    const data: Record<string, unknown> = { ...rest };
    if (parameters !== undefined) data.parameters = JSON.stringify(parameters);

    const event = await prisma.event.update({
      where: { id: req.params.id },
      data,
    });
    res.json({ ...event, parameters: JSON.parse(event.parameters) });
  } catch (err) { next(err); }
});

// Delete event
router.delete('/:id', async (req, res, next) => {
  try {
    await prisma.event.delete({ where: { id: req.params.id } });
    res.status(204).end();
  } catch (err) { next(err); }
});

// Reorder events
router.put('/reorder', validate(reorderSchema), async (req, res, next) => {
  try {
    const ops = req.body.items.map((item: { id: string; position: number }) =>
      prisma.event.update({ where: { id: item.id }, data: { position: item.position } })
    );
    await prisma.$transaction(ops);
    res.json({ ok: true });
  } catch (err) { next(err); }
});

export default router;
