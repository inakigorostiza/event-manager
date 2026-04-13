/*
  Warnings:

  - You are about to drop the column `domain_id` on the `journeys` table. All the data in the column will be lost.
  - Added the required column `goal_id` to the `journeys` table without a default value. This is not possible if the table is not empty.

*/
-- CreateTable
CREATE TABLE "goals" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "domain_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'macro',
    "description" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "goals_domain_id_fkey" FOREIGN KEY ("domain_id") REFERENCES "domains" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_events" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "journey_id" TEXT,
    "funnel_id" TEXT,
    "name" TEXT NOT NULL,
    "event_type" TEXT NOT NULL,
    "parameters" TEXT NOT NULL DEFAULT '[]',
    "position" INTEGER NOT NULL DEFAULT 0,
    "screenshot_url" TEXT,
    "comment" TEXT,
    "is_new_custom" BOOLEAN NOT NULL DEFAULT false,
    "is_key_event" BOOLEAN NOT NULL DEFAULT false,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "events_journey_id_fkey" FOREIGN KEY ("journey_id") REFERENCES "journeys" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "events_funnel_id_fkey" FOREIGN KEY ("funnel_id") REFERENCES "funnels" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_events" ("comment", "created_at", "event_type", "funnel_id", "id", "is_new_custom", "journey_id", "name", "parameters", "position", "screenshot_url") SELECT "comment", "created_at", "event_type", "funnel_id", "id", "is_new_custom", "journey_id", "name", "parameters", "position", "screenshot_url" FROM "events";
DROP TABLE "events";
ALTER TABLE "new_events" RENAME TO "events";
CREATE TABLE "new_journeys" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "goal_id" TEXT NOT NULL,
    "parent_journey_id" TEXT,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "screenshot_url" TEXT,
    "comment" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "journeys_goal_id_fkey" FOREIGN KEY ("goal_id") REFERENCES "goals" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "journeys_parent_journey_id_fkey" FOREIGN KEY ("parent_journey_id") REFERENCES "journeys" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_journeys" ("comment", "created_at", "description", "id", "name", "parent_journey_id", "position", "screenshot_url", "updated_at") SELECT "comment", "created_at", "description", "id", "name", "parent_journey_id", "position", "screenshot_url", "updated_at" FROM "journeys";
DROP TABLE "journeys";
ALTER TABLE "new_journeys" RENAME TO "journeys";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
