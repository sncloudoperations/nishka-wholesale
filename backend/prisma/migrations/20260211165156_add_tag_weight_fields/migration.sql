/*
  Warnings:

  - A unique constraint covering the columns `[employeeCode]` on the table `EmployeeProfile` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[barcode,branchId]` on the table `Product` will be added. If there are existing duplicate values, this will fail.

*/
-- DropIndex
DROP INDEX "Product_barcode_key";

-- AlterTable
ALTER TABLE "Category" ADD COLUMN     "unitType" TEXT;

-- AlterTable
ALTER TABLE "CompanyProfile" ADD COLUMN     "bankId" INTEGER,
ADD COLUMN     "billDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "dashboardImageUrl" TEXT,
ADD COLUMN     "defaultLabelTemplateId" INTEGER,
ADD COLUMN     "gradientType" TEXT NOT NULL DEFAULT 'linear',
ADD COLUMN     "primaryColor" TEXT NOT NULL DEFAULT '#10b981',
ADD COLUMN     "secondaryColor" TEXT NOT NULL DEFAULT '#059669',
ADD COLUMN     "showOnlyLogoOnDashboard" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "EmployeeProfile" ADD COLUMN     "accountNumber" TEXT,
ADD COLUMN     "bankName" TEXT,
ADD COLUMN     "branchName" TEXT,
ADD COLUMN     "dob" TIMESTAMP(3),
ADD COLUMN     "employeeCode" TEXT,
ADD COLUMN     "ifscCode" TEXT,
ADD COLUMN     "weddingDate" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "JournalEntry" ADD COLUMN     "bankDate" TIMESTAMP(3),
ADD COLUMN     "isReconciled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "reconRemarks" TEXT;

-- AlterTable
ALTER TABLE "Ledger" ADD COLUMN     "isSystem" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Payment" ADD COLUMN     "quotationId" INTEGER;

-- AlterTable
ALTER TABLE "Payroll" ADD COLUMN     "voucherId" INTEGER;

-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "baseTouch" DECIMAL(5,2) DEFAULT 0,
ADD COLUMN     "branchId" INTEGER,
ADD COLUMN     "grossWeight" DECIMAL(10,3),
ADD COLUMN     "huid" TEXT,
ADD COLUMN     "isTagWeightMandatory" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "isTagWeightSet" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "makingCharge" DECIMAL(10,2),
ADD COLUMN     "makingChargeType" TEXT DEFAULT 'per_gram',
ADD COLUMN     "maxTagWeight" DECIMAL(10,3) DEFAULT 0,
ADD COLUMN     "minTagWeight" DECIMAL(10,3) DEFAULT 0,
ADD COLUMN     "netWeight" DECIMAL(10,3),
ADD COLUMN     "purity" TEXT,
ADD COLUMN     "stoneCharges" DECIMAL(10,2),
ADD COLUMN     "stoneWeight" DECIMAL(10,3),
ADD COLUMN     "tagWeight" DECIMAL(10,3) DEFAULT 0,
ADD COLUMN     "unitQuantity" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "Purchase" ADD COLUMN     "purchaseTypeId" INTEGER,
ADD COLUMN     "roundOffAmount" DECIMAL(10,2) NOT NULL DEFAULT 0,
ADD COLUMN     "subTotal" DECIMAL(10,2) NOT NULL DEFAULT 0,
ADD COLUMN     "taxAmount" DECIMAL(10,2) NOT NULL DEFAULT 0,
ADD COLUMN     "transactionTypeId" INTEGER;

-- AlterTable
ALTER TABLE "PurchaseItem" ADD COLUMN     "barcodedGrossWeight" DECIMAL(10,3) NOT NULL DEFAULT 0,
ADD COLUMN     "barcodedQty" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "barcodedStoneWeight" DECIMAL(10,3) NOT NULL DEFAULT 0,
ADD COLUMN     "barcodedWeight" DECIMAL(10,3) NOT NULL DEFAULT 0,
ADD COLUMN     "grossWeight" DECIMAL(10,3),
ADD COLUMN     "lockedAt" TIMESTAMP(3),
ADD COLUMN     "lockedById" INTEGER,
ADD COLUMN     "makingCharges" DECIMAL(10,2),
ADD COLUMN     "netWeight" DECIMAL(10,3),
ADD COLUMN     "pureWeight" DECIMAL(10,3),
ADD COLUMN     "purity" DECIMAL(10,3),
ADD COLUMN     "stoneValue" DECIMAL(10,2),
ADD COLUMN     "stoneWeight" DECIMAL(10,3),
ADD COLUMN     "taxAmount" DECIMAL(10,2),
ADD COLUMN     "taxPercent" DECIMAL(5,2),
ADD COLUMN     "tdsAmount" DECIMAL(10,2),
ADD COLUMN     "tdsPercent" DECIMAL(5,2);

-- AlterTable
ALTER TABLE "SalaryAdvance" ADD COLUMN     "voucherId" INTEGER;

-- AlterTable
ALTER TABLE "Sale" ADD COLUMN     "isTaxInclusive" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "terminalId" INTEGER;

-- AlterTable
ALTER TABLE "SaleItem" ADD COLUMN     "grossWeight" DECIMAL(10,3),
ADD COLUMN     "makingCharge" DECIMAL(10,2),
ADD COLUMN     "makingChargeType" TEXT,
ADD COLUMN     "metalRate" DECIMAL(10,2),
ADD COLUMN     "netWeight" DECIMAL(10,3),
ADD COLUMN     "pureWeight" DECIMAL(10,3),
ADD COLUMN     "purity" TEXT,
ADD COLUMN     "stoneCharges" DECIMAL(10,2),
ADD COLUMN     "stoneWeight" DECIMAL(10,3);

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "isOnline" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "lastSeen" TIMESTAMP(3),
ADD COLUMN     "lastSessionId" TEXT,
ADD COLUMN     "profileImage" TEXT;

-- CreateTable
CREATE TABLE "Quotation" (
    "id" SERIAL NOT NULL,
    "quotationNumber" TEXT NOT NULL,
    "customerId" INTEGER,
    "quotationDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "validUntil" TIMESTAMP(3),
    "subTotal" DECIMAL(10,2) NOT NULL,
    "taxAmount" DECIMAL(10,2) NOT NULL,
    "totalAmount" DECIMAL(10,2) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "notes" TEXT,
    "terms" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "branchId" INTEGER NOT NULL,
    "isTaxInclusive" BOOLEAN NOT NULL DEFAULT false,
    "taxType" TEXT,

    CONSTRAINT "Quotation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QuotationItem" (
    "id" SERIAL NOT NULL,
    "quotationId" INTEGER NOT NULL,
    "productId" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unitPrice" DECIMAL(10,2) NOT NULL,
    "total" DECIMAL(10,2) NOT NULL,
    "taxAmount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "taxRate" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "discountAmount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "discountPercent" DECIMAL(5,2) NOT NULL DEFAULT 0,

    CONSTRAINT "QuotationItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TransactionPosting" (
    "id" SERIAL NOT NULL,
    "transactionType" TEXT NOT NULL,
    "label" TEXT,
    "targetTable" TEXT,
    "role" TEXT NOT NULL,
    "ledgerId" INTEGER NOT NULL,
    "side" TEXT NOT NULL DEFAULT 'CREDIT',
    "postingMethod" TEXT NOT NULL DEFAULT 'SUM',
    "amountField" TEXT,
    "customFormula" TEXT,
    "condition" TEXT,
    "isSystem" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TransactionPosting_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinancialYear" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "startDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3) NOT NULL,
    "isClosed" BOOLEAN NOT NULL DEFAULT false,
    "isLocked" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinancialYear_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Bank" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "accountNumber" TEXT,
    "ifscCode" TEXT,
    "branchName" TEXT,
    "address" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Bank_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WhatsAppSetting" (
    "id" SERIAL NOT NULL,
    "apiKey" TEXT,
    "apiUrl" TEXT NOT NULL DEFAULT 'http://whatsappapi.fastsmsindia.com/wapp/api/send',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "salesTemplate" TEXT,
    "quotationTemplate" TEXT,
    "paymentTemplate" TEXT,
    "creditTemplate" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WhatsAppSetting_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WhatsAppLog" (
    "id" SERIAL NOT NULL,
    "mobile" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'SENT',
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WhatsAppLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Terminal" (
    "id" SERIAL NOT NULL,
    "terminalCode" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "branchId" INTEGER,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "lastUsed" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ipAddress" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Terminal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SystemSetting" (
    "id" SERIAL NOT NULL,
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "description" TEXT,
    "category" TEXT NOT NULL DEFAULT 'GENERAL',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SystemSetting_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChatMessage" (
    "id" SERIAL NOT NULL,
    "senderId" INTEGER NOT NULL,
    "receiverId" INTEGER NOT NULL,
    "message" TEXT,
    "attachmentUrl" TEXT,
    "attachmentType" TEXT,
    "attachmentName" TEXT,
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChatMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'INFO',
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "link" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MetalPrice" (
    "id" SERIAL NOT NULL,
    "metalType" TEXT NOT NULL,
    "purity" TEXT,
    "rate" DECIMAL(10,2) NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MetalPrice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductModel" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "touchPercent" DECIMAL(5,2) NOT NULL,
    "touchCode" TEXT,
    "minTagWeight" DECIMAL(10,3) DEFAULT 0,
    "maxTagWeight" DECIMAL(10,3) DEFAULT 0,
    "imageUrl" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "categoryId" INTEGER NOT NULL,
    "branchId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProductModel_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PurchaseType" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "documentNumber" INTEGER NOT NULL DEFAULT 0,
    "prefix" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PurchaseType_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TransactionType" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "linkedType" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TransactionType_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OldGoldPurchase" (
    "id" SERIAL NOT NULL,
    "invoiceNumber" TEXT NOT NULL,
    "customerId" INTEGER,
    "purchaseDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "totalAmount" DECIMAL(15,2) NOT NULL,
    "pureWeight" DECIMAL(10,3) NOT NULL,
    "purityDiff" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "remarks" TEXT,
    "status" TEXT NOT NULL DEFAULT 'COMPLETED',
    "branchId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OldGoldPurchase_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OldGoldItem" (
    "id" SERIAL NOT NULL,
    "oldGoldPurchaseId" INTEGER NOT NULL,
    "description" TEXT,
    "grossWeight" DECIMAL(10,3) NOT NULL,
    "stoneWeight" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "netWeight" DECIMAL(10,3) NOT NULL,
    "touch" DECIMAL(5,2) NOT NULL,
    "pureWeight" DECIMAL(10,3) NOT NULL,
    "rate" DECIMAL(10,2) NOT NULL,
    "amount" DECIMAL(15,2) NOT NULL,

    CONSTRAINT "OldGoldItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StockApproval" (
    "id" SERIAL NOT NULL,
    "approvalNumber" TEXT NOT NULL,
    "customerId" INTEGER,
    "supplierId" INTEGER,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "remarks" TEXT,
    "totalWeight" DECIMAL(10,3) NOT NULL,
    "totalPureWeight" DECIMAL(10,3) NOT NULL,
    "branchId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StockApproval_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StockApprovalItem" (
    "id" SERIAL NOT NULL,
    "approvalId" INTEGER NOT NULL,
    "productId" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,
    "grossWeight" DECIMAL(10,3) NOT NULL,
    "netWeight" DECIMAL(10,3) NOT NULL,
    "pureWeight" DECIMAL(10,3) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',

    CONSTRAINT "StockApprovalItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BarcodeMaster" (
    "id" SERIAL NOT NULL,
    "barcodeNo" TEXT NOT NULL,
    "purchaseId" INTEGER,
    "purchaseItemId" INTEGER,
    "productId" INTEGER,
    "designId" INTEGER,
    "grossWeight" DECIMAL(10,3) NOT NULL,
    "stoneWeight" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "netWeight" DECIMAL(10,3) NOT NULL,
    "purchaseCost" DECIMAL(15,2),
    "touch" DECIMAL(10,3),
    "touchCode" TEXT,
    "stoneCharge" DECIMAL(10,2) DEFAULT 0,
    "tagWeight" DECIMAL(10,3) DEFAULT 0,
    "isTagWeightSet" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT NOT NULL DEFAULT 'Draft',
    "createdById" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BarcodeMaster_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StockLedger" (
    "id" SERIAL NOT NULL,
    "barcodeNo" TEXT NOT NULL,
    "inwardWt" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "outwardWt" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "balanceWt" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StockLedger_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LabelTemplate" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "widthMm" DOUBLE PRECISION NOT NULL DEFAULT 50,
    "heightMm" DOUBLE PRECISION NOT NULL DEFAULT 25,
    "gapMm" DOUBLE PRECISION NOT NULL DEFAULT 2,
    "printerDpi" INTEGER NOT NULL DEFAULT 203,
    "zplCode" TEXT,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LabelTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LabelElement" (
    "id" SERIAL NOT NULL,
    "templateId" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "fieldName" TEXT,
    "staticText" TEXT,
    "xPosition" DOUBLE PRECISION NOT NULL,
    "yPosition" DOUBLE PRECISION NOT NULL,
    "width" DOUBLE PRECISION,
    "height" DOUBLE PRECISION,
    "fontSize" INTEGER NOT NULL DEFAULT 12,
    "isBold" BOOLEAN NOT NULL DEFAULT false,
    "fontFamily" TEXT,
    "barcodeType" TEXT,
    "rotation" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "LabelElement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WeighingScaleSetting" (
    "id" SERIAL NOT NULL,
    "branchId" INTEGER NOT NULL,
    "baudRate" INTEGER NOT NULL DEFAULT 9600,
    "dataBits" INTEGER NOT NULL DEFAULT 8,
    "stopBits" INTEGER NOT NULL DEFAULT 1,
    "parity" TEXT NOT NULL DEFAULT 'none',
    "flowControl" TEXT NOT NULL DEFAULT 'none',
    "lineEnding" TEXT NOT NULL DEFAULT '\r\n',
    "weightRegex" TEXT NOT NULL DEFAULT '([\d.]+)',
    "weightUnit" TEXT NOT NULL DEFAULT 'g',
    "decimalPlaces" INTEGER NOT NULL DEFAULT 3,
    "captureMode" TEXT NOT NULL DEFAULT 'auto',
    "stabilityDelay" INTEGER NOT NULL DEFAULT 500,
    "autoFillField" TEXT NOT NULL DEFAULT 'grossWeight',
    "scaleName" TEXT,
    "scaleModel" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WeighingScaleSetting_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "_TerminalToUser" (
    "A" INTEGER NOT NULL,
    "B" INTEGER NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "Quotation_quotationNumber_key" ON "Quotation"("quotationNumber");

-- CreateIndex
CREATE UNIQUE INDEX "TransactionPosting_transactionType_role_key" ON "TransactionPosting"("transactionType", "role");

-- CreateIndex
CREATE UNIQUE INDEX "FinancialYear_name_key" ON "FinancialYear"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Bank_name_key" ON "Bank"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Terminal_terminalCode_key" ON "Terminal"("terminalCode");

-- CreateIndex
CREATE UNIQUE INDEX "SystemSetting_key_key" ON "SystemSetting"("key");

-- CreateIndex
CREATE UNIQUE INDEX "PurchaseType_name_key" ON "PurchaseType"("name");

-- CreateIndex
CREATE UNIQUE INDEX "TransactionType_name_key" ON "TransactionType"("name");

-- CreateIndex
CREATE UNIQUE INDEX "OldGoldPurchase_invoiceNumber_key" ON "OldGoldPurchase"("invoiceNumber");

-- CreateIndex
CREATE UNIQUE INDEX "StockApproval_approvalNumber_key" ON "StockApproval"("approvalNumber");

-- CreateIndex
CREATE UNIQUE INDEX "BarcodeMaster_barcodeNo_key" ON "BarcodeMaster"("barcodeNo");

-- CreateIndex
CREATE UNIQUE INDEX "LabelTemplate_name_key" ON "LabelTemplate"("name");

-- CreateIndex
CREATE UNIQUE INDEX "WeighingScaleSetting_branchId_key" ON "WeighingScaleSetting"("branchId");

-- CreateIndex
CREATE UNIQUE INDEX "_TerminalToUser_AB_unique" ON "_TerminalToUser"("A", "B");

-- CreateIndex
CREATE INDEX "_TerminalToUser_B_index" ON "_TerminalToUser"("B");

-- CreateIndex
CREATE UNIQUE INDEX "EmployeeProfile_employeeCode_key" ON "EmployeeProfile"("employeeCode");

-- CreateIndex
CREATE UNIQUE INDEX "Product_barcode_branchId_key" ON "Product"("barcode", "branchId");

-- AddForeignKey
ALTER TABLE "CompanyProfile" ADD CONSTRAINT "CompanyProfile_bankId_fkey" FOREIGN KEY ("bankId") REFERENCES "Bank"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CompanyProfile" ADD CONSTRAINT "CompanyProfile_defaultLabelTemplateId_fkey" FOREIGN KEY ("defaultLabelTemplateId") REFERENCES "LabelTemplate"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Product" ADD CONSTRAINT "Product_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Purchase" ADD CONSTRAINT "Purchase_purchaseTypeId_fkey" FOREIGN KEY ("purchaseTypeId") REFERENCES "PurchaseType"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Purchase" ADD CONSTRAINT "Purchase_transactionTypeId_fkey" FOREIGN KEY ("transactionTypeId") REFERENCES "TransactionType"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseItem" ADD CONSTRAINT "PurchaseItem_lockedById_fkey" FOREIGN KEY ("lockedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Sale" ADD CONSTRAINT "Sale_terminalId_fkey" FOREIGN KEY ("terminalId") REFERENCES "Terminal"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_quotationId_fkey" FOREIGN KEY ("quotationId") REFERENCES "Quotation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Quotation" ADD CONSTRAINT "Quotation_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Quotation" ADD CONSTRAINT "Quotation_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuotationItem" ADD CONSTRAINT "QuotationItem_quotationId_fkey" FOREIGN KEY ("quotationId") REFERENCES "Quotation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuotationItem" ADD CONSTRAINT "QuotationItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payroll" ADD CONSTRAINT "Payroll_voucherId_fkey" FOREIGN KEY ("voucherId") REFERENCES "Voucher"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SalaryAdvance" ADD CONSTRAINT "SalaryAdvance_voucherId_fkey" FOREIGN KEY ("voucherId") REFERENCES "Voucher"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransactionPosting" ADD CONSTRAINT "TransactionPosting_ledgerId_fkey" FOREIGN KEY ("ledgerId") REFERENCES "Ledger"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Terminal" ADD CONSTRAINT "Terminal_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChatMessage" ADD CONSTRAINT "ChatMessage_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChatMessage" ADD CONSTRAINT "ChatMessage_receiverId_fkey" FOREIGN KEY ("receiverId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductModel" ADD CONSTRAINT "ProductModel_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductModel" ADD CONSTRAINT "ProductModel_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OldGoldPurchase" ADD CONSTRAINT "OldGoldPurchase_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OldGoldPurchase" ADD CONSTRAINT "OldGoldPurchase_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OldGoldItem" ADD CONSTRAINT "OldGoldItem_oldGoldPurchaseId_fkey" FOREIGN KEY ("oldGoldPurchaseId") REFERENCES "OldGoldPurchase"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockApproval" ADD CONSTRAINT "StockApproval_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockApproval" ADD CONSTRAINT "StockApproval_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockApproval" ADD CONSTRAINT "StockApproval_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockApprovalItem" ADD CONSTRAINT "StockApprovalItem_approvalId_fkey" FOREIGN KEY ("approvalId") REFERENCES "StockApproval"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockApprovalItem" ADD CONSTRAINT "StockApprovalItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BarcodeMaster" ADD CONSTRAINT "BarcodeMaster_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES "Purchase"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BarcodeMaster" ADD CONSTRAINT "BarcodeMaster_purchaseItemId_fkey" FOREIGN KEY ("purchaseItemId") REFERENCES "PurchaseItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BarcodeMaster" ADD CONSTRAINT "BarcodeMaster_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BarcodeMaster" ADD CONSTRAINT "BarcodeMaster_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockLedger" ADD CONSTRAINT "StockLedger_barcodeNo_fkey" FOREIGN KEY ("barcodeNo") REFERENCES "BarcodeMaster"("barcodeNo") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LabelElement" ADD CONSTRAINT "LabelElement_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "LabelTemplate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WeighingScaleSetting" ADD CONSTRAINT "WeighingScaleSetting_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_TerminalToUser" ADD CONSTRAINT "_TerminalToUser_A_fkey" FOREIGN KEY ("A") REFERENCES "Terminal"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_TerminalToUser" ADD CONSTRAINT "_TerminalToUser_B_fkey" FOREIGN KEY ("B") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
