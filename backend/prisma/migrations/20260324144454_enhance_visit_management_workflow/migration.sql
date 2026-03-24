-- AlterTable
ALTER TABLE "CRMVisit" ADD COLUMN     "categoryId" INTEGER,
ADD COLUMN     "remarks" TEXT,
ALTER COLUMN "status" SET DEFAULT 'ASSIGNED';

-- CreateTable
CREATE TABLE "CRMVisitLog" (
    "id" SERIAL NOT NULL,
    "visitId" INTEGER NOT NULL,
    "action" TEXT NOT NULL,
    "from" TEXT,
    "to" TEXT,
    "notes" TEXT,
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CRMVisitLog_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "CRMVisit" ADD CONSTRAINT "CRMVisit_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CRMVisitLog" ADD CONSTRAINT "CRMVisitLog_visitId_fkey" FOREIGN KEY ("visitId") REFERENCES "CRMVisit"("id") ON DELETE CASCADE ON UPDATE CASCADE;
