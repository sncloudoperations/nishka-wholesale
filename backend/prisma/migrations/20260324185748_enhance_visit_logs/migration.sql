-- AlterTable
ALTER TABLE "CRMVisitLog" ADD COLUMN     "actionType" TEXT,
ADD COLUMN     "fromStatus" TEXT,
ADD COLUMN     "performedBy" INTEGER,
ADD COLUMN     "toStatus" TEXT;

-- AddForeignKey
ALTER TABLE "CRMVisitLog" ADD CONSTRAINT "CRMVisitLog_performedBy_fkey" FOREIGN KEY ("performedBy") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
