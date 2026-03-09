-- CreateTable
CREATE TABLE "HallmarkIssue" (
    "id" SERIAL NOT NULL,
    "issueNo" TEXT NOT NULL,
    "branchId" INTEGER NOT NULL,
    "supplierId" INTEGER NOT NULL,
    "issuedById" INTEGER NOT NULL,
    "issueDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expectedReturnDate" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'ISSUED',
    "totalGrossWt" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "totalNetWt" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "totalPieces" INTEGER NOT NULL DEFAULT 0,
    "remarks" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "categoryId" INTEGER,

    CONSTRAINT "HallmarkIssue_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HallmarkIssueItem" (
    "id" SERIAL NOT NULL,
    "hallmarkIssueId" INTEGER NOT NULL,
    "itemName" TEXT NOT NULL,
    "purity" TEXT NOT NULL,
    "grossWeight" DECIMAL(10,3) NOT NULL,
    "netWeight" DECIMAL(10,3) NOT NULL,
    "pieces" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "HallmarkIssueItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HallmarkReceipt" (
    "id" SERIAL NOT NULL,
    "receiptNo" TEXT NOT NULL,
    "branchId" INTEGER NOT NULL,
    "supplierId" INTEGER NOT NULL,
    "hallmarkIssueId" INTEGER NOT NULL,
    "receivedById" INTEGER NOT NULL,
    "receiptDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "totalHallmarkCharges" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "remarks" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "categoryId" INTEGER,

    CONSTRAINT "HallmarkReceipt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HallmarkReceiptItem" (
    "id" SERIAL NOT NULL,
    "hallmarkReceiptId" INTEGER NOT NULL,
    "hallmarkIssueItemId" INTEGER NOT NULL,
    "receivedGrossWt" DECIMAL(10,3) NOT NULL,
    "receivedNetWt" DECIMAL(10,3) NOT NULL,
    "receivedPieces" INTEGER NOT NULL DEFAULT 1,
    "huid" TEXT,
    "hallmarkCharge" DECIMAL(10,2) NOT NULL DEFAULT 0,

    CONSTRAINT "HallmarkReceiptItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "HallmarkIssue_issueNo_key" ON "HallmarkIssue"("issueNo");

-- CreateIndex
CREATE UNIQUE INDEX "HallmarkReceipt_receiptNo_key" ON "HallmarkReceipt"("receiptNo");

-- AddForeignKey
ALTER TABLE "HallmarkIssue" ADD CONSTRAINT "HallmarkIssue_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HallmarkIssue" ADD CONSTRAINT "HallmarkIssue_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HallmarkIssue" ADD CONSTRAINT "HallmarkIssue_issuedById_fkey" FOREIGN KEY ("issuedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HallmarkIssue" ADD CONSTRAINT "HallmarkIssue_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HallmarkIssueItem" ADD CONSTRAINT "HallmarkIssueItem_hallmarkIssueId_fkey" FOREIGN KEY ("hallmarkIssueId") REFERENCES "HallmarkIssue"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HallmarkReceipt" ADD CONSTRAINT "HallmarkReceipt_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HallmarkReceipt" ADD CONSTRAINT "HallmarkReceipt_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HallmarkReceipt" ADD CONSTRAINT "HallmarkReceipt_hallmarkIssueId_fkey" FOREIGN KEY ("hallmarkIssueId") REFERENCES "HallmarkIssue"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HallmarkReceipt" ADD CONSTRAINT "HallmarkReceipt_receivedById_fkey" FOREIGN KEY ("receivedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HallmarkReceipt" ADD CONSTRAINT "HallmarkReceipt_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HallmarkReceiptItem" ADD CONSTRAINT "HallmarkReceiptItem_hallmarkReceiptId_fkey" FOREIGN KEY ("hallmarkReceiptId") REFERENCES "HallmarkReceipt"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HallmarkReceiptItem" ADD CONSTRAINT "HallmarkReceiptItem_hallmarkIssueItemId_fkey" FOREIGN KEY ("hallmarkIssueItemId") REFERENCES "HallmarkIssueItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

