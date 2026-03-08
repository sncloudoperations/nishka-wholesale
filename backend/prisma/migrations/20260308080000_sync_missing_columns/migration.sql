-- ============================================================
-- SAFE SYNC MIGRATION: adds all missing columns & tables
-- Using IF NOT EXISTS / ADD COLUMN IF NOT EXISTS to prevent
-- errors if a column already exists on your database.
-- ============================================================

-- ─────────────────────────────────────────────
-- AlterTable: CompanyProfile
-- ─────────────────────────────────────────────
ALTER TABLE "CompanyProfile" ADD COLUMN IF NOT EXISTS "billDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- ─────────────────────────────────────────────
-- AlterTable: ProductModel
-- ─────────────────────────────────────────────
ALTER TABLE "ProductModel" ADD COLUMN IF NOT EXISTS "imageUrl2" TEXT;
ALTER TABLE "ProductModel" ADD COLUMN IF NOT EXISTS "imageUrl3" TEXT;

-- ─────────────────────────────────────────────
-- CreateTable IF NOT EXISTS: WhatsAppSetting
-- (For VPS that never ran the full 0_init migration)
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "WhatsAppSetting" (
    "id" SERIAL NOT NULL,
    "apiKey" TEXT,
    "apiUrl" TEXT NOT NULL DEFAULT 'http://whatsappapi.fastsmsindia.com/wapp/api/send',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "salesTemplate" TEXT,
    "quotationTemplate" TEXT,
    "paymentTemplate" TEXT,
    "creditTemplate" TEXT,
    "isCreditActive" BOOLEAN NOT NULL DEFAULT true,
    "schemeRegistrationTemplate" TEXT,
    "isSchemeRegistrationActive" BOOLEAN NOT NULL DEFAULT true,
    "emiReceiptTemplate" TEXT,
    "isEmiReceiptActive" BOOLEAN NOT NULL DEFAULT true,
    "isSalesActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WhatsAppSetting_pkey" PRIMARY KEY ("id")
);

-- ─────────────────────────────────────────────
-- CreateTable IF NOT EXISTS: WhatsAppLog
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "WhatsAppLog" (
    "id" SERIAL NOT NULL,
    "mobile" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'SENT',
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WhatsAppLog_pkey" PRIMARY KEY ("id")
);

-- ─────────────────────────────────────────────
-- AlterTable: WhatsAppSetting (add new template columns if table already existed)
-- ─────────────────────────────────────────────
ALTER TABLE "WhatsAppSetting" ADD COLUMN IF NOT EXISTS "isCreditActive" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "WhatsAppSetting" ADD COLUMN IF NOT EXISTS "isEmiReceiptActive" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "WhatsAppSetting" ADD COLUMN IF NOT EXISTS "isSalesActive" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "WhatsAppSetting" ADD COLUMN IF NOT EXISTS "isSchemeRegistrationActive" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "WhatsAppSetting" ADD COLUMN IF NOT EXISTS "schemeRegistrationTemplate" TEXT;
ALTER TABLE "WhatsAppSetting" ADD COLUMN IF NOT EXISTS "emiReceiptTemplate" TEXT;
ALTER TABLE "WhatsAppSetting" ADD COLUMN IF NOT EXISTS "creditTemplate" TEXT;
ALTER TABLE "WhatsAppSetting" ADD COLUMN IF NOT EXISTS "salesTemplate" TEXT;

-- ─────────────────────────────────────────────
-- AlterTable: SchemeEMI (status and receiptNumber)
-- ─────────────────────────────────────────────
ALTER TABLE "SchemeEMI" ADD COLUMN IF NOT EXISTS "receiptNumber" TEXT;
ALTER TABLE "SchemeEMI" ADD COLUMN IF NOT EXISTS "status" TEXT NOT NULL DEFAULT 'PAID';

-- ─────────────────────────────────────────────
-- AlterTable: SchemeMaster (new numbering fields)
-- ─────────────────────────────────────────────
ALTER TABLE "SchemeMaster" ADD COLUMN IF NOT EXISTS "appNumberPrefix" TEXT;
ALTER TABLE "SchemeMaster" ADD COLUMN IF NOT EXISTS "appNumberStarting" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "SchemeMaster" ADD COLUMN IF NOT EXISTS "emiReceiptPrefix" TEXT;
ALTER TABLE "SchemeMaster" ADD COLUMN IF NOT EXISTS "emiReceiptStarting" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "SchemeMaster" ADD COLUMN IF NOT EXISTS "includeFYInAppNumber" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "SchemeMaster" ADD COLUMN IF NOT EXISTS "includeFYInEMIReceipt" BOOLEAN NOT NULL DEFAULT true;

-- ─────────────────────────────────────────────
-- AlterTable: SchemeRegistration (new fields)
-- ─────────────────────────────────────────────
ALTER TABLE "SchemeRegistration" ADD COLUMN IF NOT EXISTS "bankAccountNo" TEXT;
ALTER TABLE "SchemeRegistration" ADD COLUMN IF NOT EXISTS "bankBranch" TEXT;
ALTER TABLE "SchemeRegistration" ADD COLUMN IF NOT EXISTS "bankIfsc" TEXT;
ALTER TABLE "SchemeRegistration" ADD COLUMN IF NOT EXISTS "bankName" TEXT;
ALTER TABLE "SchemeRegistration" ADD COLUMN IF NOT EXISTS "guardianName" TEXT;
ALTER TABLE "SchemeRegistration" ADD COLUMN IF NOT EXISTS "guardianRelation" TEXT;
ALTER TABLE "SchemeRegistration" ADD COLUMN IF NOT EXISTS "idProofNumber" TEXT;
ALTER TABLE "SchemeRegistration" ADD COLUMN IF NOT EXISTS "idProofType" TEXT;
ALTER TABLE "SchemeRegistration" ADD COLUMN IF NOT EXISTS "idProofUrl" TEXT;
ALTER TABLE "SchemeRegistration" ADD COLUMN IF NOT EXISTS "isMinor" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "SchemeRegistration" ADD COLUMN IF NOT EXISTS "nomineeName" TEXT;
ALTER TABLE "SchemeRegistration" ADD COLUMN IF NOT EXISTS "nomineePhone" TEXT;
ALTER TABLE "SchemeRegistration" ADD COLUMN IF NOT EXISTS "nomineeRelation" TEXT;
ALTER TABLE "SchemeRegistration" ADD COLUMN IF NOT EXISTS "customerPhotoUrl" TEXT;

-- ─────────────────────────────────────────────
-- AlterTable: EmployeeProfile (family & documents)
-- ─────────────────────────────────────────────
ALTER TABLE "EmployeeProfile" ADD COLUMN IF NOT EXISTS "familyDetails" JSONB;
ALTER TABLE "EmployeeProfile" ADD COLUMN IF NOT EXISTS "documents" JSONB;

-- ─────────────────────────────────────────────
-- CreateTable: VoucherSequence
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "VoucherSequence" (
    "id" SERIAL NOT NULL,
    "branchId" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "prefix" TEXT,
    "suffix" TEXT,
    "separator" TEXT NOT NULL DEFAULT '/',
    "currentSequence" INTEGER NOT NULL DEFAULT 0,
    "padding" INTEGER NOT NULL DEFAULT 4,
    "includeFiscalYear" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VoucherSequence_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "VoucherSequence_branchId_type_key" ON "VoucherSequence"("branchId", "type");

-- ─────────────────────────────────────────────
-- CreateTable: WholesalePriceLevel
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "WholesalePriceLevel" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WholesalePriceLevel_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "WholesalePriceLevel_name_key" ON "WholesalePriceLevel"("name");

-- ─────────────────────────────────────────────
-- AlterTable: Customer (priceLevelId)
-- ─────────────────────────────────────────────
ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "priceLevelId" INTEGER;

-- ─────────────────────────────────────────────
-- CreateTable: WholesaleRateMaster
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "WholesaleRateMaster" (
    "id" SERIAL NOT NULL,
    "rateDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "metalType" TEXT NOT NULL,
    "purity" TEXT NOT NULL,
    "ratePerGram" DECIMAL(10,2) NOT NULL,
    "remarks" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WholesaleRateMaster_pkey" PRIMARY KEY ("id")
);

-- ─────────────────────────────────────────────
-- CreateTable: WholesaleInvoice
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "WholesaleInvoice" (
    "id" SERIAL NOT NULL,
    "invoiceNo" TEXT NOT NULL,
    "financialYear" TEXT,
    "invoiceDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "partyId" INTEGER NOT NULL,
    "salesmanId" INTEGER,
    "priceLevelId" INTEGER,
    "rateMasterId" INTEGER,
    "creditDays" INTEGER NOT NULL DEFAULT 0,
    "dueDate" TIMESTAMP(3),
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "remarks" TEXT,
    "totalGrossWeight" DECIMAL(15,3) NOT NULL DEFAULT 0,
    "totalNetWeight" DECIMAL(15,3) NOT NULL DEFAULT 0,
    "totalItems" INTEGER NOT NULL DEFAULT 0,
    "subTotal" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "billDiscount" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "totalTax" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "roundOff" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "grandTotal" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "branchId" INTEGER NOT NULL,
    "createdById" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WholesaleInvoice_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "WholesaleInvoice_invoiceNo_key" ON "WholesaleInvoice"("invoiceNo");

-- ─────────────────────────────────────────────
-- CreateTable: WholesaleInvoiceItem
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "WholesaleInvoiceItem" (
    "id" SERIAL NOT NULL,
    "invoiceId" INTEGER NOT NULL,
    "itemId" INTEGER,
    "designCode" TEXT,
    "barcode" TEXT,
    "qty" INTEGER NOT NULL DEFAULT 1,
    "grossWeight" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "stoneWeightPS" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "stoneWeightCS" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "netWeight" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "purity" TEXT,
    "metalRate" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "wastagePercent" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "wastageWeight" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "makingChargeType" TEXT NOT NULL DEFAULT 'PER_GRAM',
    "makingChargeRate" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "makingChargeAmount" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "metalValue" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "discountPercent" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "discountAmount" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "taxableAmount" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "taxPercent" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "taxAmount" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "finalAmount" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WholesaleInvoiceItem_pkey" PRIMARY KEY ("id")
);

-- ─────────────────────────────────────────────
-- CreateTable: AdvancePlanMaster
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "AdvancePlanMaster" (
    "id" SERIAL NOT NULL,
    "planName" TEXT NOT NULL,
    "advanceFrom" DECIMAL(15,2) NOT NULL,
    "advanceTo" DECIMAL(15,2) NOT NULL,
    "days" INTEGER NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "branchId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AdvancePlanMaster_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "AdvancePlanMaster_planName_key" ON "AdvancePlanMaster"("planName");

-- ─────────────────────────────────────────────
-- CreateTable: CustomerAdvance
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "CustomerAdvance" (
    "id" SERIAL NOT NULL,
    "advanceNumber" TEXT NOT NULL,
    "advanceDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dueDate" TIMESTAMP(3) NOT NULL,
    "customerId" INTEGER,
    "salesmanId" INTEGER,
    "branchId" INTEGER NOT NULL,
    "advancePlanId" INTEGER,
    "purity" TEXT,
    "goldRate" DECIMAL(15,2) NOT NULL,
    "bookingWeight" DECIMAL(15,3) NOT NULL,
    "actualWeight" DECIMAL(15,3) NOT NULL,
    "bookingPercentage" DECIMAL(5,2) NOT NULL,
    "advanceAmount" DECIMAL(15,2) NOT NULL,
    "paidAmount" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "balanceAmount" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "paymentMethod" TEXT,
    "remarks" TEXT,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CustomerAdvance_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "CustomerAdvance_advanceNumber_key" ON "CustomerAdvance"("advanceNumber");

-- ─────────────────────────────────────────────
-- AlterTable: Payment (customerAdvanceId)
-- ─────────────────────────────────────────────
ALTER TABLE "Payment" ADD COLUMN IF NOT EXISTS "customerAdvanceId" INTEGER;

-- ─────────────────────────────────────────────
-- CreateTable: StockVerification
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "StockVerification" (
    "id" SERIAL NOT NULL,
    "branchId" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "startDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endDate" TIMESTAMP(3),
    "verifiedById" INTEGER NOT NULL,
    "filters" JSONB,
    "remarks" TEXT,
    "totalSystemQty" INTEGER NOT NULL DEFAULT 0,
    "totalSystemWt" DECIMAL(15,3) NOT NULL DEFAULT 0,
    "totalScannedQty" INTEGER NOT NULL DEFAULT 0,
    "totalScannedWt" DECIMAL(15,3) NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StockVerification_pkey" PRIMARY KEY ("id")
);

-- ─────────────────────────────────────────────
-- CreateTable: StockVerificationItem
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "StockVerificationItem" (
    "id" SERIAL NOT NULL,
    "verificationId" INTEGER NOT NULL,
    "barcode" TEXT NOT NULL,
    "scannedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" TEXT NOT NULL DEFAULT 'MATCHED',
    "systemGrossWt" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "systemNetWt" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "systemStoneWt" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "scannedGrossWt" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "scannedNetWt" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "scannedStoneWt" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "isEdited" BOOLEAN NOT NULL DEFAULT false,
    "productId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StockVerificationItem_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "StockVerificationItem_verificationId_barcode_key" ON "StockVerificationItem"("verificationId", "barcode");

-- ─────────────────────────────────────────────
-- CreateTable: SchemeCancellationRequest
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "SchemeCancellationRequest" (
    "id" SERIAL NOT NULL,
    "emiId" INTEGER NOT NULL,
    "requestedById" INTEGER NOT NULL,
    "adminId" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "reason" TEXT,
    "adminNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SchemeCancellationRequest_pkey" PRIMARY KEY ("id")
);

-- ─────────────────────────────────────────────
-- CreateTable: CustomerFeedback
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "CustomerFeedback" (
    "id" SERIAL NOT NULL,
    "customerId" INTEGER NOT NULL,
    "saleId" INTEGER,
    "userId" INTEGER,
    "salesmanId" INTEGER,
    "rating" INTEGER NOT NULL DEFAULT 0,
    "experience" TEXT DEFAULT 'GOOD',
    "feedback" TEXT,
    "source" TEXT NOT NULL DEFAULT 'CALL',
    "collectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CustomerFeedback_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "CustomerFeedback_customerId_idx" ON "CustomerFeedback"("customerId");
CREATE INDEX IF NOT EXISTS "CustomerFeedback_saleId_idx" ON "CustomerFeedback"("saleId");

-- ─────────────────────────────────────────────
-- CreateTable: Module
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "Module" (
    "id" SERIAL NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "group" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Module_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "Module_key_key" ON "Module"("key");

-- ─────────────────────────────────────────────
-- CreateTable: IntegrationConfig
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "IntegrationConfig" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL DEFAULT 'Default Connection',
    "dbPath" TEXT NOT NULL,
    "password" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "IntegrationConfig_pkey" PRIMARY KEY ("id")
);

-- ─────────────────────────────────────────────
-- CreateTable: SyncHistory
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "SyncHistory" (
    "id" SERIAL NOT NULL,
    "configId" INTEGER,
    "type" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "message" TEXT,
    "recordsProcessed" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SyncHistory_pkey" PRIMARY KEY ("id")
);

-- ─────────────────────────────────────────────
-- CreateTable: StickyNote
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "StickyNote" (
    "id" SERIAL NOT NULL,
    "content" TEXT,
    "color" TEXT NOT NULL DEFAULT '#feff9c',
    "x" INTEGER NOT NULL DEFAULT 100,
    "y" INTEGER NOT NULL DEFAULT 100,
    "width" INTEGER NOT NULL DEFAULT 200,
    "height" INTEGER NOT NULL DEFAULT 200,
    "userId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StickyNote_pkey" PRIMARY KEY ("id")
);

-- ─────────────────────────────────────────────
-- CreateTable: JobCard
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "JobCard" (
    "id" SERIAL NOT NULL,
    "jobCardNumber" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "targetDate" TIMESTAMP(3),
    "modelId" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,
    "expectedWeight" DECIMAL(10,3),
    "remarks" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "branchId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "JobCard_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "JobCard_jobCardNumber_key" ON "JobCard"("jobCardNumber");

-- ─────────────────────────────────────────────
-- CreateTable: ProductionIssue
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "ProductionIssue" (
    "id" SERIAL NOT NULL,
    "issueNumber" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "jobCardId" INTEGER,
    "workerId" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ISSUED',
    "remarks" TEXT,
    "branchId" INTEGER NOT NULL,
    "processTypeId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProductionIssue_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "ProductionIssue_issueNumber_key" ON "ProductionIssue"("issueNumber");

-- ─────────────────────────────────────────────
-- CreateTable: ProductionIssueItem
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "ProductionIssueItem" (
    "id" SERIAL NOT NULL,
    "issueId" INTEGER NOT NULL,
    "productId" INTEGER,
    "stoneId" INTEGER,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "weight" DECIMAL(10,3) NOT NULL,
    "purity" TEXT,
    "pureWeight" DECIMAL(10,3) NOT NULL DEFAULT 0,

    CONSTRAINT "ProductionIssueItem_pkey" PRIMARY KEY ("id")
);

-- ─────────────────────────────────────────────
-- CreateTable: ProductionReceipt
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "ProductionReceipt" (
    "id" SERIAL NOT NULL,
    "receiptNumber" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "jobCardId" INTEGER,
    "issueId" INTEGER,
    "workerId" INTEGER NOT NULL,
    "branchId" INTEGER NOT NULL,
    "wastageWeight" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "pureWeight" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "remarks" TEXT,
    "status" TEXT NOT NULL DEFAULT 'RECEIVED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProductionReceipt_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "ProductionReceipt_receiptNumber_key" ON "ProductionReceipt"("receiptNumber");

-- ─────────────────────────────────────────────
-- CreateTable: ProductionReceiptItem
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "ProductionReceiptItem" (
    "id" SERIAL NOT NULL,
    "receiptId" INTEGER NOT NULL,
    "productId" INTEGER,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "weight" DECIMAL(10,3) NOT NULL,
    "purity" TEXT,
    "pureWeight" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "isSemiFinished" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "ProductionReceiptItem_pkey" PRIMARY KEY ("id")
);

-- ─────────────────────────────────────────────
-- CreateTable: MeltingVoucher
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "MeltingVoucher" (
    "id" SERIAL NOT NULL,
    "voucherNumber" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "jobCardId" INTEGER,
    "inputWeight" DECIMAL(10,3) NOT NULL,
    "outputWeight" DECIMAL(10,3) NOT NULL,
    "wastage" DECIMAL(10,3) NOT NULL,
    "mixMetalWeight" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "workerId" INTEGER NOT NULL,
    "branchId" INTEGER NOT NULL,
    "remarks" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MeltingVoucher_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "MeltingVoucher_voucherNumber_key" ON "MeltingVoucher"("voucherNumber");

-- ─────────────────────────────────────────────
-- CreateTable: MeltingVoucherItem
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "MeltingVoucherItem" (
    "id" SERIAL NOT NULL,
    "meltingId" INTEGER NOT NULL,
    "productId" INTEGER,
    "weight" DECIMAL(10,3) NOT NULL,
    "purity" TEXT,
    "pureWeight" DECIMAL(10,3) NOT NULL DEFAULT 0,

    CONSTRAINT "MeltingVoucherItem_pkey" PRIMARY KEY ("id")
);

-- ─────────────────────────────────────────────
-- CreateTable: StoneSettingVoucher
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "StoneSettingVoucher" (
    "id" SERIAL NOT NULL,
    "voucherNumber" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "jobCardId" INTEGER,
    "workerId" INTEGER NOT NULL,
    "branchId" INTEGER NOT NULL,
    "remarks" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StoneSettingVoucher_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "StoneSettingVoucher_voucherNumber_key" ON "StoneSettingVoucher"("voucherNumber");

-- ─────────────────────────────────────────────
-- CreateTable: PolishingVoucher
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "PolishingVoucher" (
    "id" SERIAL NOT NULL,
    "voucherNumber" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "jobCardId" INTEGER,
    "workerId" INTEGER NOT NULL,
    "branchId" INTEGER NOT NULL,
    "remarks" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PolishingVoucher_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "PolishingVoucher_voucherNumber_key" ON "PolishingVoucher"("voucherNumber");

-- ─────────────────────────────────────────────
-- PosLegacy tables (sync from external POS)
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "PosLegacySaleItem" (
    "prisma_id" TEXT NOT NULL,
    "ID" INTEGER,
    "CustomerID" INTEGER,
    "BARCODE" TEXT,
    "Product" TEXT,
    "Model" TEXT,
    "Quantity" TEXT,
    "Grossweight" DECIMAL(15,2),
    "Stoneweight" DECIMAL(15,2),
    "Netweight" DECIMAL(15,2),
    "MC" DECIMAL(15,2),
    "MCpergram" DECIMAL(15,2),
    "Peacerate" DECIMAL(15,2),
    "Silverbrate" DECIMAL(15,2),
    "Metalvalue" DECIMAL(15,2),
    "MCvalue" DECIMAL(15,2),
    "MCPERGRAMVALUUE" DOUBLE PRECISION,
    "TOTALAMOUNT" DECIMAL(15,2),
    "PURCHASECCOST" DECIMAL(15,2),
    "STATUS" TEXT,
    "Supplier" TEXT,
    "Purchaserate" DECIMAL(15,2),
    "Item" TEXT,
    "Purchaseno" TEXT,
    "STID" INTEGER,
    "TotalMC" DOUBLE PRECISION,
    "bBalanceqty" TEXT,
    "bBalancewt" TEXT,
    "Stockmode" TEXT,
    "Billreturn" TEXT,
    "BID" INTEGER,
    "Grandtotal" DECIMAL(15,2),
    "TAXBILL" BOOLEAN,
    "Barcodetax" TEXT,
    "Stonecharge" DECIMAL(15,2),
    "HSN" TEXT,
    "MetalGp" DECIMAL(15,2),
    "PurchaseMC" DECIMAL(15,2),
    "Totalmcvalue" DOUBLE PRECISION,
    "MCGP" DECIMAL(15,2),
    "STtype" TEXT,
    "Caratweight" DECIMAL(15,2),
    "Ctcharge" DECIMAL(15,2),
    "Currentvalue" DECIMAL(15,2),
    "Stockapprove" TEXT,
    "Tagwt" TEXT,
    "Cancel" TEXT,
    "Lessweight" DECIMAL(15,2),
    "Oldamount" DECIMAL(15,2),
    "Saletype" TEXT,
    "Oldgrossweight" DECIMAL(15,2),
    "Saleweight" DECIMAL(15,2),
    "Metalcost" DECIMAL(15,2),
    "Customername" TEXT,
    "Ogtype" TEXT,
    "SlNo" TEXT,
    "OGSlno" TEXT,
    "Sltype" TEXT,
    "Returnnetamount" DECIMAL(15,2),
    "Returndiscount" DECIMAL(15,2),
    "ReturnGST" DECIMAL(15,2),
    "Returntotalamount" DECIMAL(15,2),
    "Returnweight" DECIMAL(15,2),
    "Returnstone" DECIMAL(15,2),
    "Returncessamount" DECIMAL(15,2),
    "PRFX" TEXT,
    "Linenumber" INTEGER,
    "ReturnID" TEXT,
    "Stockupdated" TEXT,
    "Srstockmode" TEXT,
    "SRBID" INTEGER,
    "EntryDatestamp" TIMESTAMP(3),
    "Entrytimestamp" TIMESTAMP(3),
    "Discountpercentage" DECIMAL(15,2),
    "Afterdiscmc" DECIMAL(15,2),
    "Packagedist" DECIMAL(15,2),
    "ActuelMC" DECIMAL(15,2),
    "Discounttype" TEXT,
    "HUID" TEXT,
    "GSTreturn" DECIMAL(15,2),
    "GSTpercentage" DECIMAL(15,2),
    "GSTamount" DECIMAL(15,2),
    "Stonecaraterate" DECIMAL(15,2),
    "Purity" DECIMAL(15,2),
    "Sellrate" DECIMAL(15,2),
    "Totalvalues" DECIMAL(15,2),
    "Includingtax" DECIMAL(15,2),
    "Salenetweight" DECIMAL(15,2),
    "Srincludingtax" DECIMAL(15,2),
    "Estimateproduct" TEXT,
    "Linediscgram" DECIMAL(15,2),
    "Discount" DECIMAL(15,2),
    "Datasynced" TEXT,
    "Billstoneweight" DECIMAL(15,2),
    "MCPER" TEXT,
    "VA" TEXT,
    "Description" TEXT,
    "Afterdiscountmc" DOUBLE PRECISION,
    "Afterdiscountbilltotal" DECIMAL(15,2),
    "AfterdiscountGSt" DECIMAL(15,2),
    "AfterDiscountInvoicetotal" DECIMAL(15,2),
    "Syncitem" TEXT,
    "Wastage" DECIMAL(15,2),
    "EstimateMC" DECIMAL(15,2),
    "EstimateTotal" DECIMAL(15,2),
    "Estimatetotalvalue" DECIMAL(15,2),
    "TotalPurchasecost" DECIMAL(15,2),
    "BillID" TEXT,
    "Afterdiscpercentage" INTEGER,
    "PromoVA" DECIMAL(15,2),
    "MCDiffrence" DECIMAL(15,2),
    "PVA" BOOLEAN,
    "Transferstatus" TEXT,
    "TCH" DECIMAL(15,2),
    "Linedisamount" DECIMAL(15,2),
    "InvoiceVa" TEXT,
    "AfterMC" TEXT,
    "Masterno" TEXT,
    "SRGST" DECIMAL(15,2),
    "SRGAMNT" DECIMAL(15,2),
    "UN" TEXT,
    "Pureweight" DECIMAL(15,2),
    "OGPure" DECIMAL(15,2),
    "Balanceweight" DECIMAL(15,2),
    "CustomerOrder" BOOLEAN,
    "Notes" TEXT,
    "SKT" DECIMAL(15,2),
    "Conversion" DECIMAL(15,2),
    "Mccollected" DOUBLE PRECISION,
    "MC9168" DECIMAL(15,2),
    "RawRCV" TEXT,
    "OgConverstion" DECIMAL(15,2),
    "OldNetweight" DECIMAL(15,2),
    "Oldstoneweight" DECIMAL(15,2),
    "Sortingweight" DECIMAL(15,2),
    "Sortingpureweight" DECIMAL(15,2),
    "GrandtotalMC" DECIMAL(15,2),
    "Afterdiscfinalmc" DECIMAL(15,2),
    "BullionBKID" INTEGER,
    "ReturnMaking" DECIMAL(15,2),
    "Returnstonerate" DECIMAL(15,2),
    "GrossProfit" DECIMAL(15,2),
    "OTHER" DECIMAL(15,2),
    "Currentrate" DECIMAL(15,2),
    "HUIDCHARGE" DECIMAL(15,2),
    "STOCKCODE" TEXT,
    "InvoiceValue" DECIMAL(15,2),
    "TaxableValue" DECIMAL(15,2),
    "GSTRate" DECIMAL(15,2),
    "Conv" DECIMAL(15,2),
    "GSTLS" DOUBLE PRECISION,
    "f_995rate" DOUBLE PRECISION,
    "MCPR" DECIMAL(15,2),
    "MCPURE" DECIMAL(15,2),
    "SGST" DOUBLE PRECISION,
    "SRCGST" DOUBLE PRECISION,
    "GSTSPLIT" TEXT,
    "Purity1" TEXT,
    "TotalHUID" DECIMAL(15,2),

    CONSTRAINT "PosLegacySaleItem_pkey" PRIMARY KEY ("prisma_id")
);

CREATE TABLE IF NOT EXISTS "PosLegacySale" (
    "prisma_id" TEXT NOT NULL,
    "CustomerID" INTEGER,
    "Customername" TEXT,
    "Mobilenumber" TEXT,
    "Address" TEXT,
    "Address1" TEXT,
    "Address2" TEXT,
    "Billingdate" TIMESTAMP(3),
    "Saved" TEXT,
    "DT" TEXT,
    "Invoicenumber" TEXT,
    "Tax" DECIMAL(15,2),
    "Discount" TEXT,
    "Billtype" TEXT,
    "Billingtype" TEXT,
    "Salesman" TEXT,
    "Cancelled" TEXT,
    "TAXBILL" BOOLEAN,
    "First" TEXT,
    "Documentnumber" INTEGER,
    "Posted" TEXT,
    "Finyear" TEXT,
    "Time" TIMESTAMP(3),
    "Taxinvoice" TEXT,
    "KFC" DECIMAL(15,2),
    "Pannumber" TEXT,
    "Salecustomer" TEXT,
    "CUSTNO" TEXT,
    "Canceleduser" TEXT,
    "Canceleddate" TIMESTAMP(3),
    "Billstatus" TEXT,
    "Canceltime" TIMESTAMP(3),
    "REF" TEXT,
    "Masterno" TEXT,
    "OGBill" TEXT,
    "Olddocument" INTEGER,
    "DP" TEXT,
    "Oldinvoice" TEXT,
    "Cash" BOOLEAN,
    "Converted" TEXT,
    "Returndocument" INTEGER,
    "Saleinvoiceno" TEXT,
    "Saledate" TIMESTAMP(3),
    "SaleCustomerID" TEXT,
    "SRPRFX" TEXT,
    "Returninvoice" TEXT,
    "DTZ" TEXT,
    "EntryDatestamp" TIMESTAMP(3),
    "Entrytimestamp" TIMESTAMP(3),
    "Packageapplied" TEXT,
    "Discountapplied" TEXT,
    "Estimated" TEXT,
    "Invoicelogo" TEXT,
    "Item" TEXT,
    "Companycode" TEXT,
    "GSTIN" TEXT,
    "PAN" TEXT,
    "Billitem" TEXT,
    "Repost" TEXT,
    "SyncID" TEXT,
    "Saletype" TEXT,
    "Deliveryaddress" TEXT,
    "Deliveryaddress1" TEXT,
    "Deliveryaddress2" TEXT,
    "State" TEXT,
    "Statecode" TEXT,
    "DeviceID" TEXT,
    "Employeecode" TEXT,
    "Bankname1" INTEGER,
    "IFSC" TEXT,
    "BankAccount" TEXT,
    "BankBranch" TEXT,
    "FaItem" TEXT,
    "Unittype" TEXT,
    "Costcenter" TEXT,
    "Remarks" TEXT,
    "MCITEm" TEXT,
    "Stoneitem" TEXT,
    "DiscItem" TEXT,
    "SRItem" TEXT,
    "Billmonth" TEXT,
    "CStatecode" TEXT,
    "Diffstate" TEXT,
    "IGST" BOOLEAN,
    "Bankname" TEXT,
    "Pincode" TEXT,

    CONSTRAINT "PosLegacySale_pkey" PRIMARY KEY ("prisma_id")
);

CREATE TABLE IF NOT EXISTS "PosLegacyPayment" (
    "prisma_id" TEXT NOT NULL,
    "ID" INTEGER,
    "CustomerID" INTEGER,
    "Invoicenumber" TEXT,
    "Bycash" DECIMAL(15,2),
    "Bycard" DECIMAL(15,2),
    "Bycredit" DECIMAL(15,2),
    "Bank" TEXT,
    "Cardnumber" TEXT,
    "Creditduedate" TIMESTAMP(3),
    "Billgrossamount" DECIMAL(15,2),
    "Discount" DECIMAL(15,2),
    "Tax" DECIMAL(15,2),
    "KFC" DECIMAL(15,2),
    "Cessamount" DECIMAL(15,2),
    "Silverrate" TEXT,
    "Goldrate" TEXT,
    "Advance" TEXT,
    "Oldgold" DECIMAL(15,2),
    "Roundof" DECIMAL(15,2),
    "TAXBILL" BOOLEAN,
    "Accounthead" TEXT,
    "Accountnumber" TEXT,
    "Approved" TEXT,
    "Expencetype" TEXT,
    "Accountpost" TEXT,
    "inv" TEXT,
    "Fg" TEXT,
    "Totalcredit" DECIMAL(15,2),
    "Customername" TEXT,
    "Mobilenumber" TEXT,
    "sc" TEXT,
    "Type" TEXT,
    "Credittype" TEXT,
    "Settlledamount" DECIMAL(15,2),
    "Balancecredit" DECIMAL(15,2),
    "Salecustomerno" TEXT,
    "SGST" DOUBLE PRECISION,
    "CGST" DOUBLE PRECISION,
    "Clear" BOOLEAN,
    "ACC" TEXT,
    "Customerdetails" TEXT,
    "Salesreturn" DECIMAL(15,2),
    "ReturnGST" DECIMAL(15,2),
    "Returncess" DECIMAL(15,2),
    "Returnnetamount" DECIMAL(15,2),
    "Manuel" TEXT,
    "Netamount" DECIMAL(15,2),
    "Totalvalue" DECIMAL(15,2),
    "Balanceamount" DECIMAL(15,2),
    "Updated" TEXT,
    "UTRnumber" TEXT,
    "RTGSamount" DECIMAL(15,2),
    "Totalcollection" DECIMAL(15,2),
    "Taxablevalue" DECIMAL(15,2),
    "Billanetpay" DECIMAL(15,2),
    "Totalpayment" DECIMAL(15,2),
    "Ledgername" TEXT,
    "Payment" DECIMAL(15,2),
    "Entrytype" TEXT,
    "Remarks" TEXT,
    "Entrydate" TIMESTAMP(3),
    "Reciept" DECIMAL(15,2),
    "Paymentmode" TEXT,
    "PurchaseID" INTEGER,
    "Payedamount" DECIMAL(15,2),
    "Customerpayed" DECIMAL(15,2),
    "Srpayed" DECIMAL(15,2),
    "ReturnGSTsplit" DOUBLE PRECISION,
    "Careofcredit" TEXT,
    "Creditallowed" TEXT,
    "Totalbankpayment" DECIMAL(15,2),
    "Accountpostcash" DOUBLE PRECISION,
    "Accountpostbank" DOUBLE PRECISION,
    "Accountpostdiscount" DOUBLE PRECISION,
    "Accountpostcredit" DOUBLE PRECISION,
    "Accountpostnegativebank" DECIMAL(15,2),
    "Addroundof" DECIMAL(15,2),
    "Accpostroundof" DOUBLE PRECISION,
    "AccountpostSR" DECIMAL(15,2),
    "NetOG" DECIMAL(15,2),
    "Companystate" TEXT,
    "Customerstate" TEXT,

    CONSTRAINT "PosLegacyPayment_pkey" PRIMARY KEY ("prisma_id")
);

-- ─────────────────────────────────────────────
-- AlterTable: Branch (missing foreign key fields)
-- ─────────────────────────────────────────────
ALTER TABLE "Branch" ADD COLUMN IF NOT EXISTS "currentFinancialYearId" INTEGER;

-- ─────────────────────────────────────────────
-- Foreign Key Constraints (safe: only add if table exists)
-- ─────────────────────────────────────────────
DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE constraint_name = 'VoucherSequence_branchId_fkey'
    ) THEN
        ALTER TABLE "VoucherSequence" ADD CONSTRAINT "VoucherSequence_branchId_fkey"
            FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE constraint_name = 'WholesaleInvoice_branchId_fkey'
    ) THEN
        ALTER TABLE "WholesaleInvoice" ADD CONSTRAINT "WholesaleInvoice_branchId_fkey"
            FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
        ALTER TABLE "WholesaleInvoice" ADD CONSTRAINT "WholesaleInvoice_partyId_fkey"
            FOREIGN KEY ("partyId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE constraint_name = 'WholesaleInvoiceItem_invoiceId_fkey'
    ) THEN
        ALTER TABLE "WholesaleInvoiceItem" ADD CONSTRAINT "WholesaleInvoiceItem_invoiceId_fkey"
            FOREIGN KEY ("invoiceId") REFERENCES "WholesaleInvoice"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE constraint_name = 'CustomerAdvance_branchId_fkey'
    ) THEN
        ALTER TABLE "CustomerAdvance" ADD CONSTRAINT "CustomerAdvance_branchId_fkey"
            FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE constraint_name = 'StockVerification_branchId_fkey'
    ) THEN
        ALTER TABLE "StockVerification" ADD CONSTRAINT "StockVerification_branchId_fkey"
            FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
        ALTER TABLE "StockVerification" ADD CONSTRAINT "StockVerification_verifiedById_fkey"
            FOREIGN KEY ("verifiedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE constraint_name = 'StockVerificationItem_verificationId_fkey'
    ) THEN
        ALTER TABLE "StockVerificationItem" ADD CONSTRAINT "StockVerificationItem_verificationId_fkey"
            FOREIGN KEY ("verificationId") REFERENCES "StockVerification"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE constraint_name = 'SchemeCancellationRequest_emiId_fkey'
    ) THEN
        ALTER TABLE "SchemeCancellationRequest" ADD CONSTRAINT "SchemeCancellationRequest_emiId_fkey"
            FOREIGN KEY ("emiId") REFERENCES "SchemeEMI"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
        ALTER TABLE "SchemeCancellationRequest" ADD CONSTRAINT "SchemeCancellationRequest_adminId_fkey"
            FOREIGN KEY ("adminId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
        ALTER TABLE "SchemeCancellationRequest" ADD CONSTRAINT "SchemeCancellationRequest_requestedById_fkey"
            FOREIGN KEY ("requestedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE constraint_name = 'CustomerFeedback_customerId_fkey'
    ) THEN
        ALTER TABLE "CustomerFeedback" ADD CONSTRAINT "CustomerFeedback_customerId_fkey"
            FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE constraint_name = 'StickyNote_userId_fkey'
    ) THEN
        ALTER TABLE "StickyNote" ADD CONSTRAINT "StickyNote_userId_fkey"
            FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE constraint_name = 'JobCard_branchId_fkey'
    ) THEN
        ALTER TABLE "JobCard" ADD CONSTRAINT "JobCard_branchId_fkey"
            FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
        ALTER TABLE "JobCard" ADD CONSTRAINT "JobCard_modelId_fkey"
            FOREIGN KEY ("modelId") REFERENCES "ProductModel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE constraint_name = 'ProductionIssue_branchId_fkey'
    ) THEN
        ALTER TABLE "ProductionIssue" ADD CONSTRAINT "ProductionIssue_branchId_fkey"
            FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
        ALTER TABLE "ProductionIssue" ADD CONSTRAINT "ProductionIssue_workerId_fkey"
            FOREIGN KEY ("workerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE constraint_name = 'ProductionIssueItem_issueId_fkey'
    ) THEN
        ALTER TABLE "ProductionIssueItem" ADD CONSTRAINT "ProductionIssueItem_issueId_fkey"
            FOREIGN KEY ("issueId") REFERENCES "ProductionIssue"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE constraint_name = 'ProductionReceipt_branchId_fkey'
    ) THEN
        ALTER TABLE "ProductionReceipt" ADD CONSTRAINT "ProductionReceipt_branchId_fkey"
            FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
        ALTER TABLE "ProductionReceipt" ADD CONSTRAINT "ProductionReceipt_workerId_fkey"
            FOREIGN KEY ("workerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE constraint_name = 'ProductionReceiptItem_receiptId_fkey'
    ) THEN
        ALTER TABLE "ProductionReceiptItem" ADD CONSTRAINT "ProductionReceiptItem_receiptId_fkey"
            FOREIGN KEY ("receiptId") REFERENCES "ProductionReceipt"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE constraint_name = 'MeltingVoucher_branchId_fkey'
    ) THEN
        ALTER TABLE "MeltingVoucher" ADD CONSTRAINT "MeltingVoucher_branchId_fkey"
            FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
        ALTER TABLE "MeltingVoucher" ADD CONSTRAINT "MeltingVoucher_workerId_fkey"
            FOREIGN KEY ("workerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE constraint_name = 'MeltingVoucherItem_meltingId_fkey'
    ) THEN
        ALTER TABLE "MeltingVoucherItem" ADD CONSTRAINT "MeltingVoucherItem_meltingId_fkey"
            FOREIGN KEY ("meltingId") REFERENCES "MeltingVoucher"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE constraint_name = 'StoneSettingVoucher_branchId_fkey'
    ) THEN
        ALTER TABLE "StoneSettingVoucher" ADD CONSTRAINT "StoneSettingVoucher_branchId_fkey"
            FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
        ALTER TABLE "StoneSettingVoucher" ADD CONSTRAINT "StoneSettingVoucher_workerId_fkey"
            FOREIGN KEY ("workerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE constraint_name = 'PolishingVoucher_branchId_fkey'
    ) THEN
        ALTER TABLE "PolishingVoucher" ADD CONSTRAINT "PolishingVoucher_branchId_fkey"
            FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
        ALTER TABLE "PolishingVoucher" ADD CONSTRAINT "PolishingVoucher_workerId_fkey"
            FOREIGN KEY ("workerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;
END $$;

-- ─────────────────────────────────────────────
-- Missing many-to-many join tables
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "_CategoryAllowedBranches" (
    "A" INTEGER NOT NULL,
    "B" INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS "_CategoryAllowedBranches_AB_unique" ON "_CategoryAllowedBranches"("A", "B");
CREATE INDEX IF NOT EXISTS "_CategoryAllowedBranches_B_index" ON "_CategoryAllowedBranches"("B");

CREATE TABLE IF NOT EXISTS "_ModelAllowedBranches" (
    "A" INTEGER NOT NULL,
    "B" INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS "_ModelAllowedBranches_AB_unique" ON "_ModelAllowedBranches"("A", "B");
CREATE INDEX IF NOT EXISTS "_ModelAllowedBranches_B_index" ON "_ModelAllowedBranches"("B");

CREATE TABLE IF NOT EXISTS "_ProductModelsToProducts" (
    "A" INTEGER NOT NULL,
    "B" INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS "_ProductModelsToProducts_AB_unique" ON "_ProductModelsToProducts"("A", "B");
CREATE INDEX IF NOT EXISTS "_ProductModelsToProducts_B_index" ON "_ProductModelsToProducts"("B");

CREATE TABLE IF NOT EXISTS "_TerminalToUser" (
    "A" INTEGER NOT NULL,
    "B" INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS "_TerminalToUser_AB_unique" ON "_TerminalToUser"("A", "B");
CREATE INDEX IF NOT EXISTS "_TerminalToUser_B_index" ON "_TerminalToUser"("B");
