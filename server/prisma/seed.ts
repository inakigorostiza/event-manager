import { PrismaClient } from '@prisma/client';
import { GA4_EVENTS } from '@journey-map/shared';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding GA4 events...');

  for (const event of GA4_EVENTS) {
    await prisma.ga4Event.upsert({
      where: { name: event.name },
      update: {
        eventType: event.eventType,
        category: event.category ?? null,
        subcategory: event.subcategory ?? null,
        description: event.description ?? null,
        parameters: JSON.stringify(event.parameters),
      },
      create: {
        name: event.name,
        eventType: event.eventType,
        category: event.category ?? null,
        subcategory: event.subcategory ?? null,
        description: event.description ?? null,
        parameters: JSON.stringify(event.parameters),
      },
    });
  }

  const count = await prisma.ga4Event.count();
  console.log(`Seeded ${count} GA4 events.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
