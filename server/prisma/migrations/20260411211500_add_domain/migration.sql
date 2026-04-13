/*
  Warnings:

  - Added the required column `domain_id` to the `journeys` table without a default value. This is not possible if the table is not empty.

*/
-- CreateTable
CREATE TABLE "domains" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "hostname" TEXT NOT NULL,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_journeys" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "domain_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "screenshot_url" TEXT,
    "comment" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "journeys_domain_id_fkey" FOREIGN KEY ("domain_id") REFERENCES "domains" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_journeys" ("comment", "created_at", "description", "id", "name", "position", "screenshot_url", "updated_at") SELECT "comment", "created_at", "description", "id", "name", "position", "screenshot_url", "updated_at" FROM "journeys";
DROP TABLE "journeys";
ALTER TABLE "new_journeys" RENAME TO "journeys";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "domains_hostname_key" ON "domains"("hostname");
