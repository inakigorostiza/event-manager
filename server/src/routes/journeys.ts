// @ts-nocheck
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/db';
import { validate } from '../middleware/validate';

const router = Router();

function parseEventParams(event: any) {
  return { ...event, parameters: JSON.parse(event.parameters || '[]') };
}

// Recursively parse events inside journeys and their sub-journeys
function parseJourneyTree(journeys: any[]): any[] {
  return journeys.map((j) => ({
    ...j,
    events: (j.events || []).map(parseEventParams),
    funnels: (j.funnels || []).map((f: any) => ({
      ...f,
      events: (f.events || []).map(parseEventParams),
    })),
    subJourneys: j.subJourneys ? parseJourneyTree(j.subJourneys) : [],
  }));
}

// Nested include for 3 levels of sub-journeys
const journeyInclude = {
  funnels: { orderBy: { position: 'asc' as const }, include: { events: { orderBy: { position: 'asc' as const } } } },
  events: { orderBy: { position: 'asc' as const } },
  subJourneys: {
    orderBy: { position: 'asc' as const },
    include: {
      funnels: { orderBy: { position: 'asc' as const }, include: { events: { orderBy: { position: 'asc' as const } } } },
      events: { orderBy: { position: 'asc' as const } },
      subJourneys: {
        orderBy: { position: 'asc' as const },
        include: {
          funnels: { orderBy: { position: 'asc' as const }, include: { events: { orderBy: { position: 'asc' as const } } } },
          events: { orderBy: { position: 'asc' as const } },
          subJourneys: {
            orderBy: { position: 'asc' as const },
            include: {
              funnels: { orderBy: { position: 'asc' as const }, include: { events: { orderBy: { position: 'asc' as const } } } },
              events: { orderBy: { position: 'asc' as const } },
            },
          },
        },
      },
    },
  },
};

const createSchema = z.object({
  name: z.string().min(1),
  goalId: z.string().min(1),
  parentJourneyId: z.string().optional(),
  description: z.string().optional(),
  comment: z.string().optional(),
});

const updateSchema = z.object({
  name: z.string().min(1).optional(),
  description: z.string().nullable().optional(),
  screenshotUrl: z.string().nullable().optional(),
  comment: z.string().nullable().optional(),
});

const reorderSchema = z.object({
  items: z.array(z.object({ id: z.string(), position: z.number() })),
});

// List top-level journeys (filtered by goalId, excludes sub-journeys)
router.get('/', async (req, res, next) => {
  try {
    const goalId = req.query.goalId as string | undefined;
    const journeys = await prisma.journey.findMany({
      where: {
        ...(goalId ? { goalId } : {}),
        parentJourneyId: null,
      },
      orderBy: { position: 'asc' },
      include: journeyInclude,
    });
    res.json(parseJourneyTree(journeys));
  } catch (err) { next(err); }
});

// Get single journey
router.get('/:id', async (req, res, next) => {
  try {
    const journey = await prisma.journey.findUnique({
      where: { id: req.params.id },
      include: journeyInclude,
    });
    if (!journey) { res.status(404).json({ error: 'Journey not found' }); return; }
    res.json(parseJourneyTree([journey])[0]);
  } catch (err) { next(err); }
});

// Create journey (or sub-journey if parentJourneyId provided)
router.post('/', validate(createSchema), async (req, res, next) => {
  try {
    const { parentJourneyId, ...rest } = req.body;
    const where = parentJourneyId ? { parentJourneyId } : { goalId: rest.goalId, parentJourneyId: null };
    const maxPos = await prisma.journey.aggregate({ where, _max: { position: true } });
    const journey = await prisma.journey.create({
      data: {
        ...rest,
        parentJourneyId: parentJourneyId || null,
        position: (maxPos._max.position ?? -1) + 1,
      },
    });
    res.status(201).json(journey);
  } catch (err) { next(err); }
});

// Update journey
router.put('/:id', validate(updateSchema), async (req, res, next) => {
  try {
    const journey = await prisma.journey.update({ where: { id: req.params.id }, data: req.body });
    res.json(journey);
  } catch (err) { next(err); }
});

// Delete journey (cascades sub-journeys, funnels, events)
router.delete('/:id', async (req, res, next) => {
  try {
    await prisma.journey.delete({ where: { id: req.params.id } });
    res.status(204).end();
  } catch (err) { next(err); }
});

// Reorder journeys
router.put('/reorder', validate(reorderSchema), async (req, res, next) => {
  try {
    const ops = req.body.items.map((item: { id: string; position: number }) =>
      prisma.journey.update({ where: { id: item.id }, data: { position: item.position } })
    );
    await prisma.$transaction(ops);
    res.json({ ok: true });
  } catch (err) { next(err); }
});

export default router;
