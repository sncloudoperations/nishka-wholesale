-- AlterTable
ALTER TABLE "CustomerFeedback" ADD COLUMN     "visitId" INTEGER;

-- AddForeignKey
ALTER TABLE "CustomerFeedback" ADD CONSTRAINT "CustomerFeedback_visitId_fkey" FOREIGN KEY ("visitId") REFERENCES "CRMVisit"("id") ON DELETE SET NULL ON UPDATE CASCADE;
