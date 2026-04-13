-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_journeys" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "domain_id" TEXT NOT NULL,
    "parent_journey_id" TEXT,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "screenshot_url" TEXT,
    "comment" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "journeys_domain_id_fkey" FOREIGN KEY ("domain_id") REFERENCES "domains" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "journeys_parent_journey_id_fkey" FOREIGN KEY ("parent_journey_id") REFERENCES "journeys" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_journeys" ("comment", "created_at", "description", "domain_id", "id", "name", "position", "screenshot_url", "updated_at") SELECT "comment", "created_at", "description", "domain_id", "id", "name", "position", "screenshot_url", "updated_at" FROM "journeys";
DROP TABLE "journeys";
ALTER TABLE "new_journeys" RENAME TO "journeys";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
