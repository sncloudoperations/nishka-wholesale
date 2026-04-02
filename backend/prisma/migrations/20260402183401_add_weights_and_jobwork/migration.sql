-- AlterTable
ALTER TABLE "JournalEntry" ADD COLUMN     "grossWeight" DECIMAL(15,3),
ADD COLUMN     "netWeight" DECIMAL(15,3),
ADD COLUMN     "pureWeight" DECIMAL(15,3),
ADD COLUMN     "stoneWeight" DECIMAL(15,3),
ADD COLUMN     "touch" DECIMAL(10,2);

-- CreateTable
CREATE TABLE "JobWorkIssue" (
    "id" SERIAL NOT NULL,
    "issueNumber" TEXT NOT NULL,
    "issueDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "supplierId" INTEGER NOT NULL,
    "processTypeId" INTEGER,
    "totalAmount" DECIMAL(15,2) NOT NULL,
    "rateFixing" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "remarks" TEXT,
    "voucherId" INTEGER,
    "branchId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "JobWorkIssue_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JobWorkIssueItem" (
    "id" SERIAL NOT NULL,
    "jobWorkIssueId" INTEGER NOT NULL,
    "productId" INTEGER NOT NULL,
    "stockId" INTEGER,
    "barcodeNo" TEXT,
    "grossWeight" DECIMAL(15,3) NOT NULL,
    "stoneWeight" DECIMAL(15,3) NOT NULL DEFAULT 0,
    "netWeight" DECIMAL(15,3) NOT NULL,
    "pureWeight" DECIMAL(15,3) NOT NULL,
    "touch" DECIMAL(10,2) NOT NULL,
    "metalRate" DECIMAL(15,2) NOT NULL,
    "gstPercent" DECIMAL(5,2) NOT NULL DEFAULT 3,
    "totalAmount" DECIMAL(15,2) NOT NULL,

    CONSTRAINT "JobWorkIssueItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "JobWorkIssue_issueNumber_key" ON "JobWorkIssue"("issueNumber");

-- AddForeignKey
ALTER TABLE "JobWorkIssue" ADD CONSTRAINT "JobWorkIssue_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobWorkIssue" ADD CONSTRAINT "JobWorkIssue_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobWorkIssue" ADD CONSTRAINT "JobWorkIssue_processTypeId_fkey" FOREIGN KEY ("processTypeId") REFERENCES "ProcessType"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobWorkIssue" ADD CONSTRAINT "JobWorkIssue_voucherId_fkey" FOREIGN KEY ("voucherId") REFERENCES "Voucher"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobWorkIssueItem" ADD CONSTRAINT "JobWorkIssueItem_jobWorkIssueId_fkey" FOREIGN KEY ("jobWorkIssueId") REFERENCES "JobWorkIssue"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobWorkIssueItem" ADD CONSTRAINT "JobWorkIssueItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
