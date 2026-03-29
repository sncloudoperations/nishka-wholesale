-- AlterTable
ALTER TABLE "CRMVisit" ADD COLUMN     "acceptedAt" TIMESTAMP(3),
ADD COLUMN     "createdBy" INTEGER,
ADD COLUMN     "lossReason" TEXT,
ADD COLUMN     "reassignReason" TEXT,
ALTER COLUMN "status" SET DEFAULT 'PENDING';

-- AddForeignKey
ALTER TABLE "CRMVisit" ADD CONSTRAINT "CRMVisit_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
