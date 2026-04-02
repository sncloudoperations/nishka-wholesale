-- AlterTable
ALTER TABLE "JobWorkIssue" ADD COLUMN     "deliveredBy" TEXT,
ADD COLUMN     "transactionMode" TEXT,
ADD COLUMN     "vehicleNumber" TEXT;

-- AlterTable
ALTER TABLE "JobWorkIssueItem" ADD COLUMN     "gstAmount" DECIMAL(15,2) NOT NULL DEFAULT 0;
