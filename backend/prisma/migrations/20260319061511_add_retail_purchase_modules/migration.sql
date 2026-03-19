-- AlterTable
ALTER TABLE "BarcodeMaster" ADD COLUMN     "retailPurchaseId" INTEGER,
ADD COLUMN     "retailPurchaseItemId" INTEGER,
ADD COLUMN     "retailPurchaseReturnId" INTEGER;

-- AlterTable
ALTER TABLE "Branch" ALTER COLUMN "currencySymbol" SET DEFAULT '₹';

-- AlterTable
ALTER TABLE "CompanyProfile" ALTER COLUMN "currencySymbol" SET DEFAULT '₹';

-- CreateTable
CREATE TABLE "RetailPurchase" (
    "id" SERIAL NOT NULL,
    "invoiceNumber" TEXT,
    "supplierId" INTEGER,
    "purchaseDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "subTotal" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "taxAmount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "totalAmount" DECIMAL(10,2) NOT NULL,
    "tdsAmount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'completed',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "paymentMethod" TEXT,
    "balanceAmount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "paidAmount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "roundOffAmount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "boardRate" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "otherCharges" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "otherChargeDetails" JSONB,
    "branchId" INTEGER NOT NULL,
    "purchaseTypeId" INTEGER,
    "transactionTypeId" INTEGER,

    CONSTRAINT "RetailPurchase_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RetailPurchaseItem" (
    "id" SERIAL NOT NULL,
    "purchaseId" INTEGER NOT NULL,
    "productId" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,
    "grossWeight" DECIMAL(10,3),
    "stoneWeight" DECIMAL(10,3),
    "netWeight" DECIMAL(10,3),
    "platinumWeight" DECIMAL(10,3) DEFAULT 0,
    "purity" DECIMAL(10,3),
    "pureWeight" DECIMAL(10,3),
    "makingCharges" DECIMAL(10,2),
    "stoneValue" DECIMAL(10,2),
    "otherCharges" DECIMAL(10,2),
    "taxPercent" DECIMAL(5,2),
    "taxAmount" DECIMAL(10,2),
    "tdsPercent" DECIMAL(5,2),
    "tdsAmount" DECIMAL(10,2),
    "unitCost" DECIMAL(10,2) NOT NULL,
    "boardRate" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "totalCost" DECIMAL(10,2) NOT NULL,
    "barcodedQty" INTEGER NOT NULL DEFAULT 0,
    "barcodedWeight" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "barcodedGrossWeight" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "barcodedStoneWeight" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "lockedAt" TIMESTAMP(3),
    "lockedById" INTEGER,

    CONSTRAINT "RetailPurchaseItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RetailPurchaseReturn" (
    "id" SERIAL NOT NULL,
    "returnNumber" TEXT NOT NULL,
    "purchaseId" INTEGER,
    "supplierId" INTEGER,
    "returnDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "subTotal" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "taxAmount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "totalAmount" DECIMAL(10,2) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'completed',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "paymentMethod" TEXT,
    "balanceAmount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "paidAmount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "roundOffAmount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "branchId" INTEGER NOT NULL,
    "purchaseTypeId" INTEGER,
    "transactionTypeId" INTEGER,

    CONSTRAINT "RetailPurchaseReturn_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RetailPurchaseReturnItem" (
    "id" SERIAL NOT NULL,
    "purchaseReturnId" INTEGER NOT NULL,
    "productId" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,
    "grossWeight" DECIMAL(10,3),
    "stoneWeight" DECIMAL(10,3),
    "netWeight" DECIMAL(10,3),
    "purity" DECIMAL(10,3),
    "pureWeight" DECIMAL(10,3),
    "makingCharges" DECIMAL(10,2),
    "stoneValue" DECIMAL(10,2),
    "taxPercent" DECIMAL(5,2),
    "taxAmount" DECIMAL(10,2),
    "unitCost" DECIMAL(10,2) NOT NULL,
    "totalCost" DECIMAL(10,2) NOT NULL,

    CONSTRAINT "RetailPurchaseReturnItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RetailPurchaseItemStone" (
    "id" SERIAL NOT NULL,
    "purchaseItemId" INTEGER NOT NULL,
    "stoneId" INTEGER NOT NULL,
    "pieces" INTEGER NOT NULL DEFAULT 0,
    "weight" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "rate" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "amount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "unit" TEXT NOT NULL DEFAULT 'ct',

    CONSTRAINT "RetailPurchaseItemStone_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RetailPurchaseItemPlatinum" (
    "id" SERIAL NOT NULL,
    "purchaseItemId" INTEGER NOT NULL,
    "pieces" INTEGER NOT NULL DEFAULT 0,
    "weight" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "rate" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "amount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "purity" TEXT NOT NULL DEFAULT 'PT950',
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RetailPurchaseItemPlatinum_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RetailPurchase_branchId_idx" ON "RetailPurchase"("branchId");

-- CreateIndex
CREATE INDEX "RetailPurchase_purchaseDate_idx" ON "RetailPurchase"("purchaseDate");

-- CreateIndex
CREATE INDEX "RetailPurchase_supplierId_idx" ON "RetailPurchase"("supplierId");

-- CreateIndex
CREATE INDEX "RetailPurchaseItem_purchaseId_idx" ON "RetailPurchaseItem"("purchaseId");

-- CreateIndex
CREATE INDEX "RetailPurchaseItem_productId_idx" ON "RetailPurchaseItem"("productId");

-- CreateIndex
CREATE UNIQUE INDEX "RetailPurchaseReturn_returnNumber_key" ON "RetailPurchaseReturn"("returnNumber");

-- AddForeignKey
ALTER TABLE "RetailPurchase" ADD CONSTRAINT "RetailPurchase_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RetailPurchase" ADD CONSTRAINT "RetailPurchase_purchaseTypeId_fkey" FOREIGN KEY ("purchaseTypeId") REFERENCES "PurchaseType"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RetailPurchase" ADD CONSTRAINT "RetailPurchase_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RetailPurchase" ADD CONSTRAINT "RetailPurchase_transactionTypeId_fkey" FOREIGN KEY ("transactionTypeId") REFERENCES "TransactionType"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RetailPurchaseItem" ADD CONSTRAINT "RetailPurchaseItem_lockedById_fkey" FOREIGN KEY ("lockedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RetailPurchaseItem" ADD CONSTRAINT "RetailPurchaseItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RetailPurchaseItem" ADD CONSTRAINT "RetailPurchaseItem_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES "RetailPurchase"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BarcodeMaster" ADD CONSTRAINT "BarcodeMaster_retailPurchaseId_fkey" FOREIGN KEY ("retailPurchaseId") REFERENCES "RetailPurchase"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BarcodeMaster" ADD CONSTRAINT "BarcodeMaster_retailPurchaseItemId_fkey" FOREIGN KEY ("retailPurchaseItemId") REFERENCES "RetailPurchaseItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BarcodeMaster" ADD CONSTRAINT "BarcodeMaster_retailPurchaseReturnId_fkey" FOREIGN KEY ("retailPurchaseReturnId") REFERENCES "RetailPurchaseReturn"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RetailPurchaseReturn" ADD CONSTRAINT "RetailPurchaseReturn_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RetailPurchaseReturn" ADD CONSTRAINT "RetailPurchaseReturn_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES "RetailPurchase"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RetailPurchaseReturn" ADD CONSTRAINT "RetailPurchaseReturn_purchaseTypeId_fkey" FOREIGN KEY ("purchaseTypeId") REFERENCES "PurchaseType"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RetailPurchaseReturn" ADD CONSTRAINT "RetailPurchaseReturn_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RetailPurchaseReturn" ADD CONSTRAINT "RetailPurchaseReturn_transactionTypeId_fkey" FOREIGN KEY ("transactionTypeId") REFERENCES "TransactionType"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RetailPurchaseReturnItem" ADD CONSTRAINT "RetailPurchaseReturnItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RetailPurchaseReturnItem" ADD CONSTRAINT "RetailPurchaseReturnItem_purchaseReturnId_fkey" FOREIGN KEY ("purchaseReturnId") REFERENCES "RetailPurchaseReturn"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RetailPurchaseItemStone" ADD CONSTRAINT "RetailPurchaseItemStone_purchaseItemId_fkey" FOREIGN KEY ("purchaseItemId") REFERENCES "RetailPurchaseItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RetailPurchaseItemStone" ADD CONSTRAINT "RetailPurchaseItemStone_stoneId_fkey" FOREIGN KEY ("stoneId") REFERENCES "StoneMaster"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RetailPurchaseItemPlatinum" ADD CONSTRAINT "RetailPurchaseItemPlatinum_purchaseItemId_fkey" FOREIGN KEY ("purchaseItemId") REFERENCES "RetailPurchaseItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
