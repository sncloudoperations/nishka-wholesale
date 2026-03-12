-- AlterTable
ALTER TABLE "Branch" ALTER COLUMN "currencySymbol" SET DEFAULT '₹';

-- AlterTable
ALTER TABLE "CompanyProfile" ALTER COLUMN "currencySymbol" SET DEFAULT '₹';

-- CreateTable
CREATE TABLE "ApprovalVoucher" (
    "id" SERIAL NOT NULL,
    "voucherNumber" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "type" TEXT NOT NULL,
    "branchId" INTEGER NOT NULL,
    "customerId" INTEGER,
    "supplierId" INTEGER,
    "subTotal" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "taxAmount" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "grandTotal" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "otherCharges" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "roundOffAmount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "boardRate" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "remarks" TEXT,
    "status" TEXT NOT NULL DEFAULT 'COMPLETED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ApprovalVoucher_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ApprovalVoucherItem" (
    "id" SERIAL NOT NULL,
    "voucherId" INTEGER NOT NULL,
    "categoryId" INTEGER,
    "productName" TEXT,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "grossWeight" DECIMAL(10,3) NOT NULL,
    "stoneWeight" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "netWeight" DECIMAL(10,3) NOT NULL,
    "purity" TEXT,
    "metalRate" DECIMAL(10,2) NOT NULL,
    "metalValue" DECIMAL(15,2) NOT NULL,
    "taxPercent" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "taxAmount" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "otherCharges" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "totalAmount" DECIMAL(15,2) NOT NULL,

    CONSTRAINT "ApprovalVoucherItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ApprovalVoucher_voucherNumber_key" ON "ApprovalVoucher"("voucherNumber");

-- CreateIndex
CREATE INDEX "ApprovalVoucher_branchId_idx" ON "ApprovalVoucher"("branchId");

-- CreateIndex
CREATE INDEX "ApprovalVoucher_date_idx" ON "ApprovalVoucher"("date");

-- AddForeignKey
ALTER TABLE "ApprovalVoucher" ADD CONSTRAINT "ApprovalVoucher_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ApprovalVoucher" ADD CONSTRAINT "ApprovalVoucher_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ApprovalVoucher" ADD CONSTRAINT "ApprovalVoucher_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ApprovalVoucherItem" ADD CONSTRAINT "ApprovalVoucherItem_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ApprovalVoucherItem" ADD CONSTRAINT "ApprovalVoucherItem_voucherId_fkey" FOREIGN KEY ("voucherId") REFERENCES "ApprovalVoucher"("id") ON DELETE CASCADE ON UPDATE CASCADE;
