-- CreateTable
CREATE TABLE "extracted_facts" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "clientId" TEXT,
    "applicationId" TEXT,
    "rawText" TEXT NOT NULL,
    "rawJson" TEXT NOT NULL,
    "normalizedJson" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "extracted_facts_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "clients" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "extracted_facts_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "applications" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
