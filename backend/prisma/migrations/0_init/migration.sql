-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "SchemeEMIType" AS ENUM ('FIXED', 'FLEXIBLE', 'MULTIPLIER');

-- CreateEnum
CREATE TYPE "SchemeBonusType" AS ENUM ('PERCENTAGE');

-- CreateTable
CREATE TABLE "User" (
    "id" SERIAL NOT NULL,
    "username" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'user',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "weekOffDay" INTEGER DEFAULT 0,
    "allowedModules" JSONB,
    "name" TEXT,
    "branchId" INTEGER,
    "incentivePercentage" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "profileImage" TEXT,
    "isOnline" BOOLEAN NOT NULL DEFAULT false,
    "lastSeen" TIMESTAMP(3),
    "lastSessionId" TEXT,
    "themeColor" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Branch" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'BRANCH',
    "address" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "cashLimit" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "refundLimit" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "state" TEXT,
    "country" TEXT DEFAULT 'India',
    "currencySymbol" TEXT DEFAULT 'â‚¹',
    "defaultBankId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "storeNumber" TEXT,
    "gstin" TEXT,
    "currentFinancialYearId" INTEGER,
    "invoiceSettings" JSONB,
    "calculationProfileId" INTEGER,
    "billDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ownGoldCashPercent" DECIMAL(5,2) DEFAULT 0,
    "otherGoldCashPercent" DECIMAL(5,2) DEFAULT 0,
    "finessDeductPercent" DECIMAL(5,2) DEFAULT 0,
    "insuranceLimit" DECIMAL(15,2) DEFAULT 0,
    "barcodePrinter" TEXT,
    "insuranceLogoUrl" TEXT,
    "planetTaxEnabled" BOOLEAN NOT NULL DEFAULT false,
    "oldAutoCalculation" BOOLEAN NOT NULL DEFAULT false,
    "settlementApproval" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Branch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CalculationProfile" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CalculationProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ModuleFormula" (
    "id" SERIAL NOT NULL,
    "profileId" INTEGER NOT NULL,
    "moduleName" TEXT NOT NULL,
    "formulas" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ModuleFormula_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Order" (
    "id" SERIAL NOT NULL,
    "orderNumber" TEXT NOT NULL,
    "orderDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "branchId" INTEGER NOT NULL,
    "targetBranchId" INTEGER,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "totalItems" INTEGER NOT NULL DEFAULT 0,
    "totalWeight" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "remarks" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Order_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrderItem" (
    "id" SERIAL NOT NULL,
    "orderId" INTEGER NOT NULL,
    "modelId" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,
    "expectedWeight" DECIMAL(10,3),

    CONSTRAINT "OrderItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CompanyProfile" (
    "id" SERIAL NOT NULL,
    "companyName" TEXT NOT NULL,
    "address" TEXT,
    "city" TEXT,
    "state" TEXT,
    "pincode" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "website" TEXT,
    "registrationNumber" TEXT,
    "logoUrl" TEXT,
    "dashboardImageUrl" TEXT,
    "showOnlyLogoOnDashboard" BOOLEAN NOT NULL DEFAULT true,
    "currencyCode" TEXT NOT NULL DEFAULT 'INR',
    "currencySymbol" TEXT NOT NULL DEFAULT 'â‚¹',
    "country" TEXT NOT NULL DEFAULT 'India',
    "taxSystem" TEXT NOT NULL DEFAULT 'GST',
    "primaryColor" TEXT NOT NULL DEFAULT '#0f172a',
    "secondaryColor" TEXT NOT NULL DEFAULT '#334155',
    "gradientType" TEXT NOT NULL DEFAULT 'linear',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "invoiceSettings" JSONB,
    "bankId" INTEGER,
    "defaultLabelTemplateId" INTEGER,
    "dailyRate" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "defaultConv" DECIMAL(5,2) NOT NULL DEFAULT 99.5,

    CONSTRAINT "CompanyProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TaxFreeTransaction" (
    "id" SERIAL NOT NULL,
    "invoiceId" INTEGER NOT NULL,
    "touristId" INTEGER NOT NULL,
    "totalAmount" DECIMAL(15,2) NOT NULL,
    "vatAmount" DECIMAL(15,2) NOT NULL,
    "refundEligibleAmount" DECIMAL(15,2) NOT NULL,
    "planetReferenceNumber" TEXT,
    "status" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TaxFreeTransaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlanetConfig" (
    "id" SERIAL NOT NULL,
    "merchantId" TEXT NOT NULL,
    "terminalId" TEXT NOT NULL,
    "apiKey" TEXT NOT NULL,
    "outletId" TEXT NOT NULL,
    "countryCode" TEXT NOT NULL,
    "vatRate" DECIMAL(5,2) NOT NULL,
    "serviceFee" DECIMAL(10,2),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlanetConfig_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "State" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT,
    "country" TEXT NOT NULL DEFAULT 'India',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "State_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProcessType" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProcessType_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Customer" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "email" TEXT,
    "address" TEXT,
    "city" TEXT,
    "state" TEXT,
    "pincode" TEXT,
    "gstin" TEXT,
    "partyType" TEXT NOT NULL DEFAULT 'B2C',
    "area" TEXT,
    "nationality" TEXT,
    "community" TEXT,
    "language" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "branchId" INTEGER,
    "priceLevelId" INTEGER,

    CONSTRAINT "Customer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TouristCustomer" (
    "id" SERIAL NOT NULL,
    "fullName" TEXT NOT NULL,
    "nationality" TEXT NOT NULL,
    "passportNumber" TEXT NOT NULL,
    "passportExpiry" TIMESTAMP(3),
    "dateOfBirth" TIMESTAMP(3),
    "gender" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TouristCustomer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Supplier" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "email" TEXT,
    "address" TEXT,
    "state" TEXT,
    "gstNumber" TEXT,
    "contactPerson" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "tdsId" INTEGER,
    "panNumber" TEXT,

    CONSTRAINT "Supplier_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Category" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "unitType" TEXT,
    "labelTemplateId" INTEGER,

    CONSTRAINT "Category_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SubCategory" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "categoryId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SubCategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Product" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "categoryId" INTEGER,
    "categoryName" TEXT,
    "price" DECIMAL(10,2) NOT NULL,
    "costPrice" DECIMAL(10,2),
    "taxRate" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "taxPercent" DECIMAL(5,2),
    "taxType" TEXT,
    "isTaxInclusive" BOOLEAN NOT NULL DEFAULT false,
    "hsnCode" TEXT,
    "warranty" INTEGER,
    "description" TEXT,
    "barcode" TEXT,
    "hasBarcode" BOOLEAN NOT NULL DEFAULT false,
    "isOldStock" BOOLEAN NOT NULL DEFAULT false,
    "minStockLevel" INTEGER NOT NULL DEFAULT 5,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "maxDiscount" DECIMAL(5,2),
    "minDiscount" DECIMAL(5,2),
    "imageUrl" TEXT,
    "grossWeight" DECIMAL(10,3),
    "netWeight" DECIMAL(10,3),
    "stoneWeight" DECIMAL(10,3),
    "purity" TEXT,
    "karat" TEXT,
    "sku" TEXT,
    "salePrice" DECIMAL(10,2),
    "branchId" INTEGER,
    "baseTouch" DECIMAL(5,2) DEFAULT 0,
    "unitQuantity" INTEGER NOT NULL DEFAULT 1,
    "makingCharge" DECIMAL(10,2),
    "makingChargeType" TEXT DEFAULT 'per_gram',
    "stoneCharges" DECIMAL(10,2),
    "huid" TEXT,
    "minTagWeight" DECIMAL(10,3) DEFAULT 0,
    "maxTagWeight" DECIMAL(10,3) DEFAULT 0,
    "tagWeight" DECIMAL(10,3) DEFAULT 0,
    "isTagWeightSet" BOOLEAN NOT NULL DEFAULT false,
    "isTagWeightMandatory" BOOLEAN NOT NULL DEFAULT false,
    "brandId" INTEGER,

    CONSTRAINT "Product_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Brand" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Brand_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductStock" (
    "id" SERIAL NOT NULL,
    "branchId" INTEGER NOT NULL,
    "productId" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ProductStock_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Purchase" (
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

    CONSTRAINT "Purchase_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PurchaseItem" (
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

    CONSTRAINT "PurchaseItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Sale" (
    "id" SERIAL NOT NULL,
    "invoiceNumber" TEXT NOT NULL,
    "customerId" INTEGER,
    "saleDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "subTotal" DECIMAL(10,2) NOT NULL,
    "taxAmount" DECIMAL(10,2) NOT NULL,
    "totalAmount" DECIMAL(10,2) NOT NULL,
    "roundOffAmount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "paymentMethod" TEXT,
    "status" TEXT NOT NULL DEFAULT 'completed',
    "isReturn" BOOLEAN NOT NULL DEFAULT false,
    "returnReason" TEXT,
    "originalInvoice" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "balanceAmount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "paidAmount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "cancelledAt" TIMESTAMP(3),
    "cancelledBy" TEXT,
    "cancelReason" TEXT,
    "branchId" INTEGER NOT NULL,
    "salesmanId" INTEGER,
    "incentiveAmount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "oldGoldAmount" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "redeemedVouchers" JSONB,
    "transactionTypeId" INTEGER,
    "taxableAmount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "cgstAmount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "sgstAmount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "igstAmount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "cessAmount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "discountAmount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "discountNarrative" TEXT,
    "otherCharges" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "otherChargeDetails" JSONB,
    "grossWeight" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "netWeight" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "stoneWeight" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "isB2B" BOOLEAN NOT NULL DEFAULT false,
    "placeOfSupply" TEXT,
    "ewayBillNumber" TEXT,
    "ewayBillDate" TIMESTAMP(3),
    "transportMode" TEXT,
    "vehicleNumber" TEXT,
    "transporterName" TEXT,
    "transporterId" TEXT,
    "isTaxInclusive" BOOLEAN NOT NULL DEFAULT false,
    "terminalId" INTEGER,
    "globalGstRate" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "gstRule" TEXT,
    "boardRate" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "useTouchCalculation" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Sale_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SaleItem" (
    "id" SERIAL NOT NULL,
    "saleId" INTEGER NOT NULL,
    "productId" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unitPrice" DECIMAL(10,2) NOT NULL,
    "total" DECIMAL(10,2) NOT NULL,
    "discountAmount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "discountPercent" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "taxAmount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "taxRate" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "grossWeight" DECIMAL(10,3),
    "netWeight" DECIMAL(10,3),
    "stoneWeight" DECIMAL(10,3),
    "purity" TEXT,
    "karat" TEXT,
    "sku" TEXT,
    "makingCharge" DECIMAL(10,2),
    "makingChargeType" TEXT,
    "stoneCharges" DECIMAL(10,2),
    "pureWeight" DECIMAL(10,3),
    "metalRate" DECIMAL(10,2),
    "productTouch" DECIMAL(5,2) DEFAULT 0,
    "salesTouch" DECIMAL(5,2) DEFAULT 0,
    "mcPerGramValue" DECIMAL(10,2) DEFAULT 0,
    "boardRate" DECIMAL(10,2) DEFAULT 0,
    "makingChargePercent" DECIMAL(5,2) DEFAULT 0,
    "makingChargeFixed" DECIMAL(10,2) DEFAULT 0,
    "mrpRate" DECIMAL(10,2) DEFAULT 0,
    "isMrpTaxInclusive" BOOLEAN NOT NULL DEFAULT true,
    "useTouchCalculation" BOOLEAN NOT NULL DEFAULT true,
    "barcodeId" INTEGER,

    CONSTRAINT "SaleItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SaleEditRequest" (
    "id" SERIAL NOT NULL,
    "saleId" INTEGER NOT NULL,
    "requestedById" INTEGER NOT NULL,
    "adminId" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "reason" TEXT,
    "adminNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SaleEditRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PosEditRequest" (
    "id" SERIAL NOT NULL,
    "barcodeNo" TEXT NOT NULL,
    "requestedById" INTEGER NOT NULL,
    "adminId" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "reason" TEXT,
    "proposedRate" DECIMAL(10,2),
    "proposedMaking" JSONB,
    "branchId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PosEditRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Expense" (
    "id" SERIAL NOT NULL,
    "title" TEXT NOT NULL,
    "amount" DECIMAL(10,2) NOT NULL,
    "category" TEXT,
    "description" TEXT,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "branchId" INTEGER NOT NULL,

    CONSTRAINT "Expense_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Payment" (
    "id" SERIAL NOT NULL,
    "type" TEXT NOT NULL,
    "amount" DECIMAL(10,2) NOT NULL,
    "mode" TEXT NOT NULL DEFAULT 'CASH',
    "reference" TEXT,
    "description" TEXT,
    "paymentDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "customerId" INTEGER,
    "saleId" INTEGER,
    "supplierId" INTEGER,
    "branchId" INTEGER NOT NULL,
    "bankId" INTEGER,
    "quotationId" INTEGER,
    "customerAdvanceId" INTEGER,
    "schemeRegistrationId" INTEGER,

    CONSTRAINT "Payment_pkey" PRIMARY KEY ("id")
);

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
CREATE TABLE "StockTransfer" (
    "id" SERIAL NOT NULL,
    "transferNo" TEXT,
    "fromBranchId" INTEGER NOT NULL,
    "toBranchId" INTEGER NOT NULL,
    "transferType" TEXT NOT NULL DEFAULT 'NORMAL',
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "transferDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "remarks" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdById" INTEGER,
    "approvedById" INTEGER,
    "approvedAt" TIMESTAMP(3),
    "dispatchedAt" TIMESTAMP(3),
    "receivedById" INTEGER,
    "receivedAt" TIMESTAMP(3),
    "totalGrossWt" DECIMAL(10,3),
    "totalNetWt" DECIMAL(10,3),
    "totalStoneWt" DECIMAL(10,3),
    "totalValue" DECIMAL(15,2),

    CONSTRAINT "StockTransfer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StockTransferItem" (
    "id" SERIAL NOT NULL,
    "transferId" INTEGER NOT NULL,
    "productId" INTEGER,
    "barcodeId" INTEGER,
    "barcodeNo" TEXT,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "unitCost" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "taxPercent" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "taxAmount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "totalCost" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "grossWeight" DECIMAL(10,3),
    "netWeight" DECIMAL(10,3),
    "stoneWeight" DECIMAL(10,3),
    "metalCost" DECIMAL(12,2),
    "stoneCost" DECIMAL(12,2),
    "makingCost" DECIMAL(12,2),
    "salePrice" DECIMAL(12,2),
    "purity" TEXT,
    "designCode" TEXT,
    "modelName" TEXT,
    "categoryName" TEXT,

    CONSTRAINT "StockTransferItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BarcodeSetting" (
    "id" SERIAL NOT NULL,
    "branchId" INTEGER NOT NULL,
    "nameFontSize" INTEGER NOT NULL DEFAULT 20,
    "priceFontSize" INTEGER NOT NULL DEFAULT 16,
    "barcodeWidth" DOUBLE PRECISION NOT NULL DEFAULT 2,
    "barcodeHeight" INTEGER NOT NULL DEFAULT 100,
    "barcodeFontSize" INTEGER NOT NULL DEFAULT 18,
    "alignment" TEXT NOT NULL DEFAULT 'center',
    "showName" BOOLEAN NOT NULL DEFAULT true,
    "showPrice" BOOLEAN NOT NULL DEFAULT true,
    "showBarcodeValue" BOOLEAN NOT NULL DEFAULT true,
    "paperSize" TEXT NOT NULL DEFAULT 'Single',
    "columns" INTEGER NOT NULL DEFAULT 1,
    "margin" INTEGER NOT NULL DEFAULT 10,
    "labelWidth" DOUBLE PRECISION NOT NULL DEFAULT 40,
    "labelHeight" DOUBLE PRECISION NOT NULL DEFAULT 20,
    "paperWidth" DOUBLE PRECISION NOT NULL DEFAULT 210,
    "columnGap" DOUBLE PRECISION NOT NULL DEFAULT 5,
    "rowGap" DOUBLE PRECISION NOT NULL DEFAULT 5,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BarcodeSetting_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PosterTemplate" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "data" JSONB NOT NULL,
    "previewUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "isSystem" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "PosterTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmployeeProfile" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "employeeCode" TEXT,
    "designationId" INTEGER,
    "departmentId" INTEGER,
    "joiningDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "basicSalary" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "labourRule" TEXT,
    "nationalId" TEXT,
    "bankName" TEXT,
    "accountNumber" TEXT,
    "ifscCode" TEXT,
    "branchName" TEXT,
    "address" TEXT,
    "email" TEXT,
    "dob" TIMESTAMP(3),
    "weddingDate" TIMESTAMP(3),
    "biometricId" TEXT,
    "familyDetails" JSONB,
    "documents" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EmployeeProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BiometricMachine" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "ip" TEXT NOT NULL,
    "port" INTEGER NOT NULL DEFAULT 4370,
    "branchId" INTEGER,
    "lastSync" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isOnline" BOOLEAN,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BiometricMachine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BiometricLog" (
    "id" SERIAL NOT NULL,
    "biometricId" INTEGER NOT NULL,
    "userId" INTEGER,
    "timestamp" TIMESTAMP(3) NOT NULL,
    "machineId" TEXT,
    "status" TEXT,
    "synced" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BiometricLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Designation" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Designation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Department" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Department_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Attendance" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "checkIn" TIMESTAMP(3),
    "checkOut" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'PRESENT',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Attendance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeaveRequest" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "startDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3) NOT NULL,
    "reason" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "approvedById" INTEGER,
    "leaveTypeId" INTEGER,
    "isHalfDay" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LeaveRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeaveType" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "isPaid" BOOLEAN NOT NULL DEFAULT true,
    "color" TEXT NOT NULL DEFAULT '#3B82F6',
    "monthlyLimit" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LeaveType_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Payroll" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "month" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "basicSalary" DECIMAL(10,2) NOT NULL,
    "allowances" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "deductions" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "netSalary" DECIMAL(10,2) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'GENERATED',
    "fromDate" TIMESTAMP(3),
    "toDate" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "voucherId" INTEGER,

    CONSTRAINT "Payroll_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Lead" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "company" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "source" TEXT,
    "status" TEXT NOT NULL DEFAULT 'NEW',
    "assignedTo" INTEGER,
    "notes" TEXT,
    "visitedDate" TIMESTAMP(3),
    "marriageDate" TIMESTAMP(3),
    "weightInGrams" DECIMAL(10,3),
    "religion" TEXT,
    "gender" TEXT,
    "customerType" TEXT,
    "dateNotFixed" BOOLEAN NOT NULL DEFAULT false,
    "sourceOfAddress" TEXT,
    "areaName" TEXT,
    "locationName" TEXT,
    "response" TEXT,
    "address" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "branchId" INTEGER,

    CONSTRAINT "Lead_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CRMStage" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "color" TEXT NOT NULL DEFAULT 'bg-blue-500',
    "order" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CRMStage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Deal" (
    "id" SERIAL NOT NULL,
    "title" TEXT NOT NULL,
    "value" DECIMAL(15,2) NOT NULL,
    "stage" TEXT NOT NULL DEFAULT 'PROSPECTING',
    "stageId" INTEGER,
    "closeDate" TIMESTAMP(3),
    "probability" INTEGER NOT NULL DEFAULT 0,
    "leadId" INTEGER,
    "assignedTo" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "branchId" INTEGER,

    CONSTRAINT "Deal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CRMTask" (
    "id" SERIAL NOT NULL,
    "title" TEXT NOT NULL,
    "dueDate" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "priority" TEXT NOT NULL DEFAULT 'MEDIUM',
    "description" TEXT,
    "leadId" INTEGER,
    "dealId" INTEGER,
    "assignedTo" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "branchId" INTEGER,

    CONSTRAINT "CRMTask_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MissPunchRequest" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "checkInTime" TEXT,
    "checkOutTime" TEXT,
    "reason" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "reviewedBy" INTEGER,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MissPunchRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SalaryAdvance" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "amount" DECIMAL(10,2) NOT NULL,
    "reason" TEXT NOT NULL,
    "requestDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "approvedBy" INTEGER,
    "approvedAt" TIMESTAMP(3),
    "deductedInPayroll" BOOLEAN NOT NULL DEFAULT false,
    "payrollId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "voucherId" INTEGER,

    CONSTRAINT "SalaryAdvance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AccountGroup" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "groupType" TEXT NOT NULL,
    "parentId" INTEGER,
    "isSystem" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AccountGroup_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Ledger" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "groupId" INTEGER NOT NULL,
    "openingBalance" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "balanceType" TEXT NOT NULL DEFAULT 'DEBIT',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isSystem" BOOLEAN NOT NULL DEFAULT false,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Ledger_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BranchLedgerBalance" (
    "id" SERIAL NOT NULL,
    "branchId" INTEGER NOT NULL,
    "ledgerId" INTEGER NOT NULL,
    "openingBalance" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "balanceType" TEXT NOT NULL DEFAULT 'DEBIT',

    CONSTRAINT "BranchLedgerBalance_pkey" PRIMARY KEY ("id")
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
    "categoryId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TransactionPosting_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Voucher" (
    "id" SERIAL NOT NULL,
    "voucherNumber" TEXT NOT NULL,
    "voucherType" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "narration" TEXT,
    "totalAmount" DECIMAL(15,2) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'POSTED',
    "reference" TEXT,
    "createdBy" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "entryType" TEXT,
    "partyId" INTEGER,
    "orgInvoiceNo" TEXT,
    "orgInvoiceDate" TIMESTAMP(3),
    "placeOfSupply" TEXT,
    "isReverseCharge" BOOLEAN NOT NULL DEFAULT false,
    "taxableAmount" DECIMAL(15,2),
    "taxAmount" DECIMAL(15,2),
    "pinCode" TEXT,
    "partyGstin" TEXT,
    "paymentMode" TEXT,
    "paymentRef" TEXT,
    "isInterstate" BOOLEAN NOT NULL DEFAULT false,
    "tdsId" INTEGER,
    "tdsRate" DECIMAL(5,2),
    "tdsAmount" DECIMAL(15,2),
    "branchId" INTEGER,

    CONSTRAINT "Voucher_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JournalEntry" (
    "id" SERIAL NOT NULL,
    "voucherId" INTEGER NOT NULL,
    "debitLedgerId" INTEGER,
    "creditLedgerId" INTEGER,
    "amount" DECIMAL(15,2) NOT NULL,
    "description" TEXT,
    "isReconciled" BOOLEAN NOT NULL DEFAULT false,
    "bankDate" TIMESTAMP(3),
    "reconRemarks" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "JournalEntry_pkey" PRIMARY KEY ("id")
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
CREATE TABLE "GSTSettings" (
    "id" SERIAL NOT NULL,
    "ewayBillUsername" TEXT,
    "ewayBillPassword" TEXT,
    "ewayBillClientId" TEXT,
    "ewayBillClientSecret" TEXT,
    "ewayBillThreshold" DECIMAL(10,2) NOT NULL DEFAULT 50000,
    "autoGenerateEwayBill" BOOLEAN NOT NULL DEFAULT false,
    "einvoiceUsername" TEXT,
    "einvoicePassword" TEXT,
    "einvoiceClientId" TEXT,
    "einvoiceClientSecret" TEXT,
    "autoGenerateEinvoice" BOOLEAN NOT NULL DEFAULT false,
    "gspName" TEXT DEFAULT 'CDSL',
    "apiMode" TEXT NOT NULL DEFAULT 'SANDBOX',
    "defaultPlaceOfSupply" TEXT,
    "invoicePrefix" TEXT NOT NULL DEFAULT 'INV',
    "challanPrefix" TEXT NOT NULL DEFAULT 'DC',
    "termsAndConditions" TEXT,
    "bankDetails" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GSTSettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DeliveryChallan" (
    "id" SERIAL NOT NULL,
    "challanNumber" TEXT NOT NULL,
    "customerId" INTEGER,
    "challanDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "transportMode" TEXT,
    "vehicleNumber" TEXT,
    "transporterName" TEXT,
    "transporterId" TEXT,
    "reasonForMovement" TEXT,
    "placeOfSupply" TEXT,
    "dispatchFrom" TEXT,
    "dispatchTo" TEXT,
    "ewayBillNumber" TEXT,
    "ewayBillDate" TIMESTAMP(3),
    "branchId" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DeliveryChallan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DeliveryChallanItem" (
    "id" SERIAL NOT NULL,
    "challanId" INTEGER NOT NULL,
    "productId" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,
    "hsnCode" TEXT,
    "description" TEXT,

    CONSTRAINT "DeliveryChallanItem_pkey" PRIMARY KEY ("id")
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
    "isSalesActive" BOOLEAN NOT NULL DEFAULT true,
    "creditTemplate" TEXT,
    "isCreditActive" BOOLEAN NOT NULL DEFAULT true,
    "schemeRegistrationTemplate" TEXT,
    "isSchemeRegistrationActive" BOOLEAN NOT NULL DEFAULT true,
    "emiReceiptTemplate" TEXT,
    "isEmiReceiptActive" BOOLEAN NOT NULL DEFAULT true,
    "schemeCloseOtpTemplate" TEXT,
    "isSchemeCloseOtpActive" BOOLEAN NOT NULL DEFAULT true,
    "managementPhone" TEXT,
    "branchId" INTEGER,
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
    "imageUrl2" TEXT,
    "imageUrl3" TEXT,
    "size" TEXT,
    "designCode" TEXT,
    "makingChargePercent" DECIMAL(5,2) DEFAULT 0,
    "makingChargePerGram" DECIMAL(10,2) DEFAULT 0,
    "makingChargeFixed" DECIMAL(10,2) DEFAULT 0,
    "mrpRate" DECIMAL(10,2) DEFAULT 0,
    "isMrpTaxInclusive" BOOLEAN NOT NULL DEFAULT true,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "useTouchCalculation" BOOLEAN NOT NULL DEFAULT true,
    "categoryId" INTEGER NOT NULL,
    "branchId" INTEGER,
    "brandId" INTEGER,
    "subCategoryId" INTEGER,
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
    "categoryId" INTEGER,

    CONSTRAINT "OldGoldItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OldGoldSale" (
    "id" SERIAL NOT NULL,
    "invoiceNumber" TEXT NOT NULL,
    "customerId" INTEGER,
    "supplierId" INTEGER,
    "saleDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "totalAmount" DECIMAL(15,2) NOT NULL,
    "totalPureWeight" DECIMAL(10,3) NOT NULL,
    "remarks" TEXT,
    "status" TEXT NOT NULL DEFAULT 'COMPLETED',
    "branchId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OldGoldSale_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OldGoldSaleItem" (
    "id" SERIAL NOT NULL,
    "oldGoldSaleId" INTEGER NOT NULL,
    "barcodeId" INTEGER,
    "description" TEXT,
    "grossWeight" DECIMAL(10,3) NOT NULL,
    "stoneWeight" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "netWeight" DECIMAL(10,3) NOT NULL,
    "touch" DECIMAL(5,2) NOT NULL,
    "pureWeight" DECIMAL(10,3) NOT NULL,
    "rate" DECIMAL(10,2) NOT NULL,
    "amount" DECIMAL(15,2) NOT NULL,
    "categoryId" INTEGER,

    CONSTRAINT "OldGoldSaleItem_pkey" PRIMARY KEY ("id")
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

-- CreateTable
CREATE TABLE "BarcodeMaster" (
    "id" SERIAL NOT NULL,
    "barcodeNo" TEXT NOT NULL,
    "purchaseId" INTEGER,
    "purchaseItemId" INTEGER,
    "purchaseReturnId" INTEGER,
    "productId" INTEGER,
    "designId" INTEGER,
    "designCode" TEXT,
    "huid" TEXT,
    "purity" TEXT,
    "grossWeight" DECIMAL(10,3) NOT NULL,
    "stoneWeight" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "netWeight" DECIMAL(10,3) NOT NULL,
    "platinumWeight" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "purchaseCost" DECIMAL(15,2),
    "touch" DECIMAL(10,3),
    "touchCode" TEXT,
    "stoneCharge" DECIMAL(10,2) DEFAULT 0,
    "metalCost" DECIMAL(15,2) DEFAULT 0,
    "makingCost" DECIMAL(15,2) DEFAULT 0,
    "stoneCost" DECIMAL(15,2) DEFAULT 0,
    "platinumCost" DECIMAL(15,2) DEFAULT 0,
    "otherCost" DECIMAL(15,2) DEFAULT 0,
    "priceSpec" TEXT,
    "mcPercent" DECIMAL(5,2) DEFAULT 0,
    "mcPerGram" DECIMAL(10,2) DEFAULT 0,
    "pieceRate" DECIMAL(10,2) DEFAULT 0,
    "mrp" DECIMAL(10,2) DEFAULT 0,
    "isMrpTaxInclusive" BOOLEAN NOT NULL DEFAULT true,
    "tagWeight" DECIMAL(10,3) DEFAULT 0,
    "isTagWeightSet" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT NOT NULL DEFAULT 'Draft',
    "createdById" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "branchId" INTEGER,
    "saleId" INTEGER,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "isLocked" BOOLEAN NOT NULL DEFAULT false,
    "lockedById" INTEGER,
    "lockedAt" TIMESTAMP(3),

    CONSTRAINT "BarcodeMaster_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BarcodeReversal" (
    "id" SERIAL NOT NULL,
    "barcodeNo" TEXT NOT NULL,
    "purchaseId" INTEGER,
    "purchaseItemId" INTEGER,
    "productId" INTEGER,
    "productName" TEXT,
    "categoryName" TEXT,
    "supplierName" TEXT,
    "grossWeight" DECIMAL(10,3) NOT NULL,
    "stoneWeight" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "netWeight" DECIMAL(10,3) NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "reversalDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reversalById" INTEGER NOT NULL,
    "reversalType" TEXT NOT NULL DEFAULT 'NORMAL',
    "branchId" INTEGER,
    "purchaseInvoice" TEXT,
    "designId" INTEGER,
    "designCode" TEXT,

    CONSTRAINT "BarcodeReversal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BarcodeHistory" (
    "id" SERIAL NOT NULL,
    "barcodeId" INTEGER NOT NULL,
    "action" TEXT NOT NULL,
    "details" TEXT,
    "userId" INTEGER,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BarcodeHistory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BarcodeEditRequest" (
    "id" SERIAL NOT NULL,
    "barcodeId" INTEGER NOT NULL,
    "requestedById" INTEGER NOT NULL,
    "adminId" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "reason" TEXT,
    "adminNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BarcodeEditRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StockLedger" (
    "id" SERIAL NOT NULL,
    "barcodeId" INTEGER NOT NULL,
    "barcodeNo" TEXT,
    "inwardWt" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "outwardWt" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "balanceWt" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "quantity" INTEGER NOT NULL DEFAULT 0,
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
CREATE TABLE "TDS" (
    "id" SERIAL NOT NULL,
    "sectionCode" TEXT NOT NULL,
    "description" TEXT,
    "thresholdSingle" DECIMAL(15,2) DEFAULT 0,
    "thresholdAggregate" DECIMAL(15,2) DEFAULT 0,
    "rateWithPan" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "rateWithoutPan" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "ledgerId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TDS_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PurchaseReturn" (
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

    CONSTRAINT "PurchaseReturn_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PurchaseReturnItem" (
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
    "barcodeId" INTEGER,

    CONSTRAINT "PurchaseReturnItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StoneType" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StoneType_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StoneCut" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StoneCut_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StoneColor" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StoneColor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StoneClarity" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StoneClarity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StoneMaster" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "typeId" INTEGER,
    "defaultRate" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "cutId" INTEGER,
    "colorId" INTEGER,
    "clarityId" INTEGER,
    "caratRange" TEXT,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StoneMaster_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PurchaseItemStone" (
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

    CONSTRAINT "PurchaseItemStone_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BarcodeStone" (
    "id" SERIAL NOT NULL,
    "barcodeId" INTEGER NOT NULL,
    "stoneId" INTEGER NOT NULL,
    "pieces" INTEGER NOT NULL DEFAULT 0,
    "weight" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "rate" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "amount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "description" TEXT,
    "unit" TEXT NOT NULL DEFAULT 'ct',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BarcodeStone_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SaleItemStone" (
    "id" SERIAL NOT NULL,
    "saleItemId" INTEGER NOT NULL,
    "stoneId" INTEGER NOT NULL,
    "pieces" INTEGER NOT NULL DEFAULT 0,
    "weight" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "rate" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "amount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "description" TEXT,
    "unit" TEXT NOT NULL DEFAULT 'ct',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SaleItemStone_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PurchaseItemPlatinum" (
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

    CONSTRAINT "PurchaseItemPlatinum_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BarcodePlatinum" (
    "id" SERIAL NOT NULL,
    "barcodeId" INTEGER NOT NULL,
    "pieces" INTEGER NOT NULL DEFAULT 0,
    "weight" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "rate" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "amount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "purity" TEXT NOT NULL DEFAULT 'PT950',
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BarcodePlatinum_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OtherCharge" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "hsnCode" TEXT,
    "gstPercent" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "defaultRate" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "ledgerId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OtherCharge_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NoteItem" (
    "id" SERIAL NOT NULL,
    "voucherId" INTEGER NOT NULL,
    "description" TEXT NOT NULL,
    "hsnCode" TEXT,
    "quantity" DECIMAL(10,2) NOT NULL DEFAULT 1,
    "rate" DECIMAL(15,2) NOT NULL,
    "amount" DECIMAL(15,2) NOT NULL,
    "gstPercent" DECIMAL(5,2) NOT NULL,
    "gstAmount" DECIMAL(15,2) NOT NULL,
    "totalAmount" DECIMAL(15,2) NOT NULL,
    "otherChargeId" INTEGER,
    "ledgerId" INTEGER,
    "tdsId" INTEGER,
    "tdsRate" DECIMAL(5,2),
    "tdsAmount" DECIMAL(15,2),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "NoteItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SqlQueryLog" (
    "id" SERIAL NOT NULL,
    "query" TEXT NOT NULL,
    "userId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" TEXT NOT NULL DEFAULT 'SUCCESS',
    "errorMessage" TEXT,

    CONSTRAINT "SqlQueryLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IntegrationConfig" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL DEFAULT 'Default Connection',
    "dbPath" TEXT NOT NULL,
    "password" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "IntegrationConfig_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SyncHistory" (
    "id" SERIAL NOT NULL,
    "configId" INTEGER,
    "type" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "message" TEXT,
    "recordsProcessed" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SyncHistory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StickyNote" (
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

-- CreateTable
CREATE TABLE "VoucherSequence" (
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

-- CreateTable
CREATE TABLE "WholesalePriceLevel" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WholesalePriceLevel_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WholesaleRateMaster" (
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

-- CreateTable
CREATE TABLE "WholesaleInvoice" (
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
    "rate995" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "totalGrossWeight" DECIMAL(15,3) NOT NULL DEFAULT 0,
    "totalNetWeight" DECIMAL(15,3) NOT NULL DEFAULT 0,
    "totalItems" INTEGER NOT NULL DEFAULT 0,
    "subTotal" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "billDiscount" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "totalTax" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "roundOff" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "grandTotal" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "oldGoldAmount" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "branchId" INTEGER NOT NULL,
    "createdById" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WholesaleInvoice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WholesaleInvoiceItem" (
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
    "rate995" DECIMAL(15,2),
    "sku" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WholesaleInvoiceItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PosLegacySaleItem" (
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

-- CreateTable
CREATE TABLE "PosLegacySale" (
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

-- CreateTable
CREATE TABLE "PosLegacyPayment" (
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

-- CreateTable
CREATE TABLE "StockVerification" (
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

-- CreateTable
CREATE TABLE "StockVerificationItem" (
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

-- CreateTable
CREATE TABLE "AdvancePlanMaster" (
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

-- CreateTable
CREATE TABLE "CustomerAdvance" (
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

-- CreateTable
CREATE TABLE "JobCard" (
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

-- CreateTable
CREATE TABLE "ProductionIssue" (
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

-- CreateTable
CREATE TABLE "ProductionIssueItem" (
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

-- CreateTable
CREATE TABLE "ProductionReceipt" (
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

-- CreateTable
CREATE TABLE "ProductionReceiptItem" (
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

-- CreateTable
CREATE TABLE "MeltingVoucher" (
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

-- CreateTable
CREATE TABLE "MeltingVoucherItem" (
    "id" SERIAL NOT NULL,
    "meltingId" INTEGER NOT NULL,
    "productId" INTEGER,
    "weight" DECIMAL(10,3) NOT NULL,
    "purity" TEXT,
    "pureWeight" DECIMAL(10,3) NOT NULL DEFAULT 0,

    CONSTRAINT "MeltingVoucherItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StoneSettingVoucher" (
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

-- CreateTable
CREATE TABLE "PolishingVoucher" (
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

-- CreateTable
CREATE TABLE "SchemeMaster" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "durationMonths" INTEGER NOT NULL,
    "emiType" "SchemeEMIType" NOT NULL DEFAULT 'FIXED',
    "emiAmount" DECIMAL(15,2) NOT NULL,
    "bonusType" "SchemeBonusType" NOT NULL DEFAULT 'PERCENTAGE',
    "bonusValue" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "allowGoldWeight" BOOLEAN NOT NULL DEFAULT false,
    "branchId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "appNumberPrefix" TEXT,
    "appNumberStarting" INTEGER NOT NULL DEFAULT 1,
    "emiReceiptPrefix" TEXT,
    "emiReceiptStarting" INTEGER NOT NULL DEFAULT 1,
    "includeFYInAppNumber" BOOLEAN NOT NULL DEFAULT true,
    "includeFYInEMIReceipt" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "SchemeMaster_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SchemeRegistration" (
    "id" SERIAL NOT NULL,
    "accountNumber" TEXT NOT NULL,
    "customerId" INTEGER NOT NULL,
    "schemeId" INTEGER NOT NULL,
    "startDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "totalPaidAmount" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "totalGoldWeight" DECIMAL(15,3) NOT NULL DEFAULT 0,
    "remarks" TEXT,
    "branchId" INTEGER NOT NULL,
    "salesmanId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "bankAccountNo" TEXT,
    "bankBranch" TEXT,
    "bankIfsc" TEXT,
    "bankName" TEXT,
    "guardianName" TEXT,
    "guardianRelation" TEXT,
    "idProofNumber" TEXT,
    "idProofType" TEXT,
    "idProofUrl" TEXT,
    "isMinor" BOOLEAN NOT NULL DEFAULT false,
    "nomineeName" TEXT,
    "nomineePhone" TEXT,
    "nomineeRelation" TEXT,
    "customerPhotoUrl" TEXT,
    "closeOtp" TEXT,
    "closeOtpExpiresAt" TIMESTAMP(3),

    CONSTRAINT "SchemeRegistration_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SchemeEMI" (
    "id" SERIAL NOT NULL,
    "registrationId" INTEGER NOT NULL,
    "emiNumber" INTEGER NOT NULL,
    "amount" DECIMAL(15,2) NOT NULL,
    "goldWeight" DECIMAL(15,3),
    "goldRate" DECIMAL(15,2),
    "paymentDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "paymentId" INTEGER,
    "remarks" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "receiptNumber" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PAID',

    CONSTRAINT "SchemeEMI_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SchemeCancellationRequest" (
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

-- CreateTable
CREATE TABLE "CustomerFeedback" (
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
    "branchId" INTEGER,

    CONSTRAINT "CustomerFeedback_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Module" (
    "id" SERIAL NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "group" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Module_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StockReceipt" (
    "id" SERIAL NOT NULL,
    "receiptNo" TEXT NOT NULL,
    "receiptDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "receiptType" TEXT NOT NULL DEFAULT 'PURCHASE',
    "supplierId" INTEGER,
    "branchId" INTEGER NOT NULL,
    "fromBranchId" INTEGER,
    "jobCardId" INTEGER,
    "invoiceNo" TEXT,
    "invoiceDate" TIMESTAMP(3),
    "receivedById" INTEGER NOT NULL,
    "remarks" TEXT,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "totalGrossWt" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "totalStoneWt" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "totalNetWt" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "totalValue" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StockReceipt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StockReceiptItem" (
    "id" SERIAL NOT NULL,
    "receiptId" INTEGER NOT NULL,
    "skuCode" TEXT NOT NULL,
    "barcodeId" INTEGER,
    "productId" INTEGER,
    "modelId" INTEGER,
    "modelName" TEXT,
    "categoryName" TEXT,
    "purity" TEXT,
    "grossWeight" DECIMAL(10,3) NOT NULL,
    "stoneWeight" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "netWeight" DECIMAL(10,3) NOT NULL,
    "makingCharge" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "goldRate" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "goldCost" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "stoneCost" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "makingCost" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "otherCharges" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "totalCost" DECIMAL(15,2) NOT NULL,
    "salePrice" DECIMAL(15,2),
    "purityVerified" BOOLEAN NOT NULL DEFAULT false,
    "weightVerified" BOOLEAN NOT NULL DEFAULT false,
    "stoneVerified" BOOLEAN NOT NULL DEFAULT false,
    "hallmarkVerified" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "StockReceiptItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StockReceiptStone" (
    "id" SERIAL NOT NULL,
    "receiptItemId" INTEGER NOT NULL,
    "stoneType" TEXT NOT NULL,
    "pieces" INTEGER NOT NULL DEFAULT 1,
    "weight" DECIMAL(10,3) NOT NULL,
    "rate" DECIMAL(10,2) NOT NULL,
    "amount" DECIMAL(15,2) NOT NULL,

    CONSTRAINT "StockReceiptStone_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OnlineSale" (
    "id" SERIAL NOT NULL,
    "transferNo" TEXT,
    "fromBranchId" INTEGER NOT NULL,
    "toBranchId" INTEGER NOT NULL,
    "transferType" TEXT NOT NULL DEFAULT 'NORMAL',
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "transferDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "remarks" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdById" INTEGER,
    "approvedById" INTEGER,
    "approvedAt" TIMESTAMP(3),
    "dispatchedAt" TIMESTAMP(3),
    "receivedById" INTEGER,
    "receivedAt" TIMESTAMP(3),
    "totalGrossWt" DECIMAL(10,3),
    "totalNetWt" DECIMAL(10,3),
    "totalStoneWt" DECIMAL(10,3),
    "totalValue" DECIMAL(15,2),

    CONSTRAINT "OnlineSale_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OnlineSaleItem" (
    "id" SERIAL NOT NULL,
    "transferId" INTEGER NOT NULL,
    "productId" INTEGER,
    "barcodeId" INTEGER,
    "barcodeNo" TEXT,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "unitCost" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "taxPercent" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "taxAmount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "totalCost" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "grossWeight" DECIMAL(10,3),
    "netWeight" DECIMAL(10,3),
    "stoneWeight" DECIMAL(10,3),
    "metalCost" DECIMAL(12,2),
    "stoneCost" DECIMAL(12,2),
    "makingCost" DECIMAL(12,2),
    "salePrice" DECIMAL(12,2),
    "purity" TEXT,
    "designCode" TEXT,
    "modelName" TEXT,
    "categoryName" TEXT,

    CONSTRAINT "OnlineSaleItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OnlineSaleReceive" (
    "id" SERIAL NOT NULL,
    "receiptNo" TEXT NOT NULL,
    "receiptDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "receiptType" TEXT NOT NULL DEFAULT 'PURCHASE',
    "supplierId" INTEGER,
    "branchId" INTEGER NOT NULL,
    "fromBranchId" INTEGER,
    "jobCardId" INTEGER,
    "invoiceNo" TEXT,
    "invoiceDate" TIMESTAMP(3),
    "receivedById" INTEGER NOT NULL,
    "remarks" TEXT,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "totalGrossWt" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "totalStoneWt" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "totalNetWt" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "totalValue" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OnlineSaleReceive_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OnlineSaleReceiveItem" (
    "id" SERIAL NOT NULL,
    "receiptId" INTEGER NOT NULL,
    "skuCode" TEXT NOT NULL,
    "barcodeId" INTEGER,
    "productId" INTEGER,
    "modelId" INTEGER,
    "modelName" TEXT,
    "categoryName" TEXT,
    "purity" TEXT,
    "grossWeight" DECIMAL(10,3) NOT NULL,
    "stoneWeight" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "netWeight" DECIMAL(10,3) NOT NULL,
    "makingCharge" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "goldRate" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "goldCost" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "stoneCost" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "makingCost" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "otherCharges" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "totalCost" DECIMAL(15,2) NOT NULL,
    "salePrice" DECIMAL(15,2),
    "purityVerified" BOOLEAN NOT NULL DEFAULT false,
    "weightVerified" BOOLEAN NOT NULL DEFAULT false,
    "stoneVerified" BOOLEAN NOT NULL DEFAULT false,
    "hallmarkVerified" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "OnlineSaleReceiveItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OnlineSaleReceiveStone" (
    "id" SERIAL NOT NULL,
    "receiptItemId" INTEGER NOT NULL,
    "stoneType" TEXT NOT NULL,
    "pieces" INTEGER NOT NULL DEFAULT 1,
    "weight" DECIMAL(10,3) NOT NULL,
    "rate" DECIMAL(10,2) NOT NULL,
    "amount" DECIMAL(15,2) NOT NULL,

    CONSTRAINT "OnlineSaleReceiveStone_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomerRepair" (
    "id" SERIAL NOT NULL,
    "repairNo" TEXT NOT NULL,
    "customerId" INTEGER NOT NULL,
    "branchId" INTEGER NOT NULL,
    "receivedById" INTEGER NOT NULL,
    "receivedDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expectedDeliveryDate" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'RECEIVED',
    "totalEstimatedCost" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "totalFinalCost" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "advancePaid" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "remarks" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CustomerRepair_pkey" PRIMARY KEY ("id")
);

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

-- CreateTable
CREATE TABLE "CustomerRepairItem" (
    "id" SERIAL NOT NULL,
    "repairId" INTEGER NOT NULL,
    "itemName" TEXT NOT NULL,
    "description" TEXT,
    "repairType" TEXT,
    "grossWeight" DECIMAL(10,3),
    "netWeight" DECIMAL(10,3),
    "purity" TEXT,
    "condition" TEXT,
    "issues" TEXT,
    "estimatedCost" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "finalCost" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "images" JSONB,

    CONSTRAINT "CustomerRepairItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExternalIntegration" (
    "id" SERIAL NOT NULL,
    "provider" TEXT NOT NULL,
    "branchId" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "iconUrl" TEXT,
    "clientId" TEXT,
    "clientSecret" TEXT,
    "terminalCode" TEXT,
    "merchandiseCode" TEXT,
    "isSandbox" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "config" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ExternalIntegration_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomerKYC" (
    "id" SERIAL NOT NULL,
    "customerId" INTEGER NOT NULL,
    "fullName" TEXT NOT NULL,
    "nationality" TEXT NOT NULL,
    "emiratesId" TEXT,
    "passportNumber" TEXT,
    "dateOfBirth" TIMESTAMP(3),
    "riskLevel" TEXT NOT NULL DEFAULT 'LOW',
    "pepFlag" BOOLEAN NOT NULL DEFAULT false,
    "sanctionsStatus" TEXT NOT NULL DEFAULT 'CLEAN',
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "verifiedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CustomerKYC_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AMLTransactionCheck" (
    "id" SERIAL NOT NULL,
    "transactionId" INTEGER NOT NULL,
    "transactionType" TEXT NOT NULL,
    "customerId" INTEGER,
    "transactionAmount" DECIMAL(20,2) NOT NULL,
    "riskScore" INTEGER NOT NULL,
    "flagged" BOOLEAN NOT NULL DEFAULT false,
    "reason" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "approvedBy" INTEGER,
    "approvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AMLTransactionCheck_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SuspiciousTransactionReport" (
    "id" SERIAL NOT NULL,
    "transactionId" INTEGER NOT NULL,
    "customerId" INTEGER,
    "reportReason" TEXT NOT NULL,
    "reported" BOOLEAN NOT NULL DEFAULT false,
    "reportedAt" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SuspiciousTransactionReport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AMLAuditLog" (
    "id" SERIAL NOT NULL,
    "action" TEXT NOT NULL,
    "userId" INTEGER NOT NULL,
    "details" TEXT,
    "ipAddress" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AMLAuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VoucherOtpRequest" (
    "id" SERIAL NOT NULL,
    "customerId" INTEGER NOT NULL,
    "branchId" INTEGER NOT NULL,
    "requestedById" INTEGER NOT NULL,
    "verifiedById" INTEGER,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "otp" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "amount" DECIMAL(15,2),
    "weight" DECIMAL(10,3),
    "metalRate" DECIMAL(15,2),
    "dueDate" TIMESTAMP(3),
    "planName" TEXT,
    "identifiers" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VoucherOtpRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "_CategoryAllowedBranches" (
    "A" INTEGER NOT NULL,
    "B" INTEGER NOT NULL,

    CONSTRAINT "_CategoryAllowedBranches_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateTable
CREATE TABLE "_ModelAllowedBranches" (
    "A" INTEGER NOT NULL,
    "B" INTEGER NOT NULL,

    CONSTRAINT "_ModelAllowedBranches_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateTable
CREATE TABLE "_ProductModelsToProducts" (
    "A" INTEGER NOT NULL,
    "B" INTEGER NOT NULL,

    CONSTRAINT "_ProductModelsToProducts_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateTable
CREATE TABLE "_TerminalToUser" (
    "A" INTEGER NOT NULL,
    "B" INTEGER NOT NULL,

    CONSTRAINT "_TerminalToUser_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateTable
CREATE TABLE "_AdvancePlanAllowedBranches" (
    "A" INTEGER NOT NULL,
    "B" INTEGER NOT NULL,

    CONSTRAINT "_AdvancePlanAllowedBranches_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");

-- CreateIndex
CREATE UNIQUE INDEX "CalculationProfile_name_key" ON "CalculationProfile"("name");

-- CreateIndex
CREATE UNIQUE INDEX "ModuleFormula_profileId_moduleName_key" ON "ModuleFormula"("profileId", "moduleName");

-- CreateIndex
CREATE UNIQUE INDEX "Order_orderNumber_key" ON "Order"("orderNumber");

-- CreateIndex
CREATE UNIQUE INDEX "State_name_key" ON "State"("name");

-- CreateIndex
CREATE UNIQUE INDEX "ProcessType_name_key" ON "ProcessType"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Customer_phone_key" ON "Customer"("phone");

-- CreateIndex
CREATE INDEX "Customer_branchId_idx" ON "Customer"("branchId");

-- CreateIndex
CREATE UNIQUE INDEX "Category_name_key" ON "Category"("name");

-- CreateIndex
CREATE UNIQUE INDEX "SubCategory_name_categoryId_key" ON "SubCategory"("name", "categoryId");

-- CreateIndex
CREATE UNIQUE INDEX "Product_barcode_key" ON "Product"("barcode");

-- CreateIndex
CREATE UNIQUE INDEX "Product_sku_key" ON "Product"("sku");

-- CreateIndex
CREATE INDEX "Product_categoryId_idx" ON "Product"("categoryId");

-- CreateIndex
CREATE INDEX "Product_brandId_idx" ON "Product"("brandId");

-- CreateIndex
CREATE UNIQUE INDEX "Brand_name_key" ON "Brand"("name");

-- CreateIndex
CREATE UNIQUE INDEX "ProductStock_branchId_productId_key" ON "ProductStock"("branchId", "productId");

-- CreateIndex
CREATE INDEX "Purchase_branchId_idx" ON "Purchase"("branchId");

-- CreateIndex
CREATE INDEX "Purchase_purchaseDate_idx" ON "Purchase"("purchaseDate");

-- CreateIndex
CREATE INDEX "Purchase_supplierId_idx" ON "Purchase"("supplierId");

-- CreateIndex
CREATE INDEX "PurchaseItem_purchaseId_idx" ON "PurchaseItem"("purchaseId");

-- CreateIndex
CREATE INDEX "PurchaseItem_productId_idx" ON "PurchaseItem"("productId");

-- CreateIndex
CREATE UNIQUE INDEX "Sale_invoiceNumber_key" ON "Sale"("invoiceNumber");

-- CreateIndex
CREATE INDEX "Sale_branchId_idx" ON "Sale"("branchId");

-- CreateIndex
CREATE INDEX "Sale_saleDate_idx" ON "Sale"("saleDate");

-- CreateIndex
CREATE INDEX "Sale_status_idx" ON "Sale"("status");

-- CreateIndex
CREATE INDEX "Sale_salesmanId_idx" ON "Sale"("salesmanId");

-- CreateIndex
CREATE INDEX "SaleItem_saleId_idx" ON "SaleItem"("saleId");

-- CreateIndex
CREATE INDEX "SaleItem_productId_idx" ON "SaleItem"("productId");

-- CreateIndex
CREATE INDEX "Payment_saleId_idx" ON "Payment"("saleId");

-- CreateIndex
CREATE INDEX "Payment_customerId_idx" ON "Payment"("customerId");

-- CreateIndex
CREATE INDEX "Payment_supplierId_idx" ON "Payment"("supplierId");

-- CreateIndex
CREATE INDEX "Payment_branchId_idx" ON "Payment"("branchId");

-- CreateIndex
CREATE UNIQUE INDEX "Quotation_quotationNumber_key" ON "Quotation"("quotationNumber");

-- CreateIndex
CREATE UNIQUE INDEX "StockTransfer_transferNo_key" ON "StockTransfer"("transferNo");

-- CreateIndex
CREATE UNIQUE INDEX "BarcodeSetting_branchId_key" ON "BarcodeSetting"("branchId");

-- CreateIndex
CREATE UNIQUE INDEX "EmployeeProfile_userId_key" ON "EmployeeProfile"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "EmployeeProfile_employeeCode_key" ON "EmployeeProfile"("employeeCode");

-- CreateIndex
CREATE UNIQUE INDEX "EmployeeProfile_biometricId_key" ON "EmployeeProfile"("biometricId");

-- CreateIndex
CREATE UNIQUE INDEX "Designation_name_key" ON "Designation"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Department_name_key" ON "Department"("name");

-- CreateIndex
CREATE INDEX "Lead_branchId_idx" ON "Lead"("branchId");

-- CreateIndex
CREATE UNIQUE INDEX "CRMStage_name_key" ON "CRMStage"("name");

-- CreateIndex
CREATE INDEX "Deal_branchId_idx" ON "Deal"("branchId");

-- CreateIndex
CREATE INDEX "CRMTask_branchId_idx" ON "CRMTask"("branchId");

-- CreateIndex
CREATE UNIQUE INDEX "AccountGroup_name_key" ON "AccountGroup"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Ledger_name_key" ON "Ledger"("name");

-- CreateIndex
CREATE UNIQUE INDEX "BranchLedgerBalance_branchId_ledgerId_key" ON "BranchLedgerBalance"("branchId", "ledgerId");

-- CreateIndex
CREATE UNIQUE INDEX "TransactionPosting_transactionType_role_categoryId_key" ON "TransactionPosting"("transactionType", "role", "categoryId");

-- CreateIndex
CREATE UNIQUE INDEX "Voucher_voucherNumber_key" ON "Voucher"("voucherNumber");

-- CreateIndex
CREATE INDEX "Voucher_reference_idx" ON "Voucher"("reference");

-- CreateIndex
CREATE INDEX "Voucher_branchId_idx" ON "Voucher"("branchId");

-- CreateIndex
CREATE INDEX "Voucher_date_idx" ON "Voucher"("date");

-- CreateIndex
CREATE UNIQUE INDEX "FinancialYear_name_key" ON "FinancialYear"("name");

-- CreateIndex
CREATE UNIQUE INDEX "DeliveryChallan_challanNumber_key" ON "DeliveryChallan"("challanNumber");

-- CreateIndex
CREATE UNIQUE INDEX "Bank_name_key" ON "Bank"("name");

-- CreateIndex
CREATE UNIQUE INDEX "WhatsAppSetting_branchId_key" ON "WhatsAppSetting"("branchId");

-- CreateIndex
CREATE UNIQUE INDEX "Terminal_terminalCode_key" ON "Terminal"("terminalCode");

-- CreateIndex
CREATE UNIQUE INDEX "SystemSetting_key_key" ON "SystemSetting"("key");

-- CreateIndex
CREATE UNIQUE INDEX "ProductModel_designCode_key" ON "ProductModel"("designCode");

-- CreateIndex
CREATE UNIQUE INDEX "PurchaseType_name_key" ON "PurchaseType"("name");

-- CreateIndex
CREATE UNIQUE INDEX "TransactionType_name_key" ON "TransactionType"("name");

-- CreateIndex
CREATE UNIQUE INDEX "OldGoldPurchase_invoiceNumber_key" ON "OldGoldPurchase"("invoiceNumber");

-- CreateIndex
CREATE UNIQUE INDEX "OldGoldSale_invoiceNumber_key" ON "OldGoldSale"("invoiceNumber");

-- CreateIndex
CREATE UNIQUE INDEX "StockApproval_approvalNumber_key" ON "StockApproval"("approvalNumber");

-- CreateIndex
CREATE UNIQUE INDEX "ApprovalVoucher_voucherNumber_key" ON "ApprovalVoucher"("voucherNumber");

-- CreateIndex
CREATE INDEX "ApprovalVoucher_branchId_idx" ON "ApprovalVoucher"("branchId");

-- CreateIndex
CREATE INDEX "ApprovalVoucher_date_idx" ON "ApprovalVoucher"("date");

-- CreateIndex
CREATE INDEX "BarcodeMaster_productId_idx" ON "BarcodeMaster"("productId");

-- CreateIndex
CREATE INDEX "BarcodeMaster_status_idx" ON "BarcodeMaster"("status");

-- CreateIndex
CREATE INDEX "BarcodeMaster_branchId_idx" ON "BarcodeMaster"("branchId");

-- CreateIndex
CREATE UNIQUE INDEX "BarcodeMaster_barcodeNo_branchId_key" ON "BarcodeMaster"("barcodeNo", "branchId");

-- CreateIndex
CREATE INDEX "BarcodeReversal_branchId_idx" ON "BarcodeReversal"("branchId");

-- CreateIndex
CREATE INDEX "BarcodeReversal_reversalDate_idx" ON "BarcodeReversal"("reversalDate");

-- CreateIndex
CREATE INDEX "BarcodeEditRequest_barcodeId_idx" ON "BarcodeEditRequest"("barcodeId");

-- CreateIndex
CREATE INDEX "BarcodeEditRequest_status_idx" ON "BarcodeEditRequest"("status");

-- CreateIndex
CREATE UNIQUE INDEX "LabelTemplate_name_key" ON "LabelTemplate"("name");

-- CreateIndex
CREATE UNIQUE INDEX "WeighingScaleSetting_branchId_key" ON "WeighingScaleSetting"("branchId");

-- CreateIndex
CREATE UNIQUE INDEX "TDS_sectionCode_key" ON "TDS"("sectionCode");

-- CreateIndex
CREATE UNIQUE INDEX "PurchaseReturn_returnNumber_key" ON "PurchaseReturn"("returnNumber");

-- CreateIndex
CREATE UNIQUE INDEX "PurchaseReturnItem_barcodeId_key" ON "PurchaseReturnItem"("barcodeId");

-- CreateIndex
CREATE UNIQUE INDEX "StoneType_name_key" ON "StoneType"("name");

-- CreateIndex
CREATE UNIQUE INDEX "StoneCut_name_key" ON "StoneCut"("name");

-- CreateIndex
CREATE UNIQUE INDEX "StoneColor_name_key" ON "StoneColor"("name");

-- CreateIndex
CREATE UNIQUE INDEX "StoneClarity_name_key" ON "StoneClarity"("name");

-- CreateIndex
CREATE UNIQUE INDEX "StoneMaster_name_key" ON "StoneMaster"("name");

-- CreateIndex
CREATE UNIQUE INDEX "OtherCharge_name_key" ON "OtherCharge"("name");

-- CreateIndex
CREATE UNIQUE INDEX "VoucherSequence_branchId_type_key" ON "VoucherSequence"("branchId", "type");

-- CreateIndex
CREATE UNIQUE INDEX "WholesalePriceLevel_name_key" ON "WholesalePriceLevel"("name");

-- CreateIndex
CREATE UNIQUE INDEX "WholesaleInvoice_invoiceNo_key" ON "WholesaleInvoice"("invoiceNo");

-- CreateIndex
CREATE UNIQUE INDEX "StockVerificationItem_verificationId_barcode_key" ON "StockVerificationItem"("verificationId", "barcode");

-- CreateIndex
CREATE UNIQUE INDEX "AdvancePlanMaster_planName_key" ON "AdvancePlanMaster"("planName");

-- CreateIndex
CREATE UNIQUE INDEX "CustomerAdvance_advanceNumber_key" ON "CustomerAdvance"("advanceNumber");

-- CreateIndex
CREATE INDEX "CustomerAdvance_customerId_idx" ON "CustomerAdvance"("customerId");

-- CreateIndex
CREATE INDEX "CustomerAdvance_branchId_idx" ON "CustomerAdvance"("branchId");

-- CreateIndex
CREATE INDEX "CustomerAdvance_salesmanId_idx" ON "CustomerAdvance"("salesmanId");

-- CreateIndex
CREATE UNIQUE INDEX "JobCard_jobCardNumber_key" ON "JobCard"("jobCardNumber");

-- CreateIndex
CREATE UNIQUE INDEX "ProductionIssue_issueNumber_key" ON "ProductionIssue"("issueNumber");

-- CreateIndex
CREATE UNIQUE INDEX "ProductionReceipt_receiptNumber_key" ON "ProductionReceipt"("receiptNumber");

-- CreateIndex
CREATE UNIQUE INDEX "MeltingVoucher_voucherNumber_key" ON "MeltingVoucher"("voucherNumber");

-- CreateIndex
CREATE UNIQUE INDEX "StoneSettingVoucher_voucherNumber_key" ON "StoneSettingVoucher"("voucherNumber");

-- CreateIndex
CREATE UNIQUE INDEX "PolishingVoucher_voucherNumber_key" ON "PolishingVoucher"("voucherNumber");

-- CreateIndex
CREATE UNIQUE INDEX "SchemeMaster_name_key" ON "SchemeMaster"("name");

-- CreateIndex
CREATE INDEX "SchemeMaster_branchId_idx" ON "SchemeMaster"("branchId");

-- CreateIndex
CREATE UNIQUE INDEX "SchemeRegistration_accountNumber_key" ON "SchemeRegistration"("accountNumber");

-- CreateIndex
CREATE INDEX "SchemeRegistration_customerId_idx" ON "SchemeRegistration"("customerId");

-- CreateIndex
CREATE INDEX "SchemeRegistration_branchId_idx" ON "SchemeRegistration"("branchId");

-- CreateIndex
CREATE INDEX "SchemeRegistration_schemeId_idx" ON "SchemeRegistration"("schemeId");

-- CreateIndex
CREATE INDEX "SchemeEMI_registrationId_idx" ON "SchemeEMI"("registrationId");

-- CreateIndex
CREATE INDEX "CustomerFeedback_customerId_idx" ON "CustomerFeedback"("customerId");

-- CreateIndex
CREATE INDEX "CustomerFeedback_saleId_idx" ON "CustomerFeedback"("saleId");

-- CreateIndex
CREATE INDEX "CustomerFeedback_branchId_idx" ON "CustomerFeedback"("branchId");

-- CreateIndex
CREATE UNIQUE INDEX "Module_key_key" ON "Module"("key");

-- CreateIndex
CREATE UNIQUE INDEX "StockReceipt_receiptNo_key" ON "StockReceipt"("receiptNo");

-- CreateIndex
CREATE UNIQUE INDEX "OnlineSale_transferNo_key" ON "OnlineSale"("transferNo");

-- CreateIndex
CREATE UNIQUE INDEX "OnlineSaleReceive_receiptNo_key" ON "OnlineSaleReceive"("receiptNo");

-- CreateIndex
CREATE UNIQUE INDEX "CustomerRepair_repairNo_key" ON "CustomerRepair"("repairNo");

-- CreateIndex
CREATE UNIQUE INDEX "HallmarkIssue_issueNo_key" ON "HallmarkIssue"("issueNo");

-- CreateIndex
CREATE UNIQUE INDEX "HallmarkReceipt_receiptNo_key" ON "HallmarkReceipt"("receiptNo");

-- CreateIndex
CREATE UNIQUE INDEX "ExternalIntegration_provider_branchId_key" ON "ExternalIntegration"("provider", "branchId");

-- CreateIndex
CREATE UNIQUE INDEX "CustomerKYC_customerId_key" ON "CustomerKYC"("customerId");

-- CreateIndex
CREATE INDEX "VoucherOtpRequest_customerId_idx" ON "VoucherOtpRequest"("customerId");

-- CreateIndex
CREATE INDEX "VoucherOtpRequest_branchId_idx" ON "VoucherOtpRequest"("branchId");

-- CreateIndex
CREATE INDEX "VoucherOtpRequest_status_idx" ON "VoucherOtpRequest"("status");

-- CreateIndex
CREATE INDEX "_CategoryAllowedBranches_B_index" ON "_CategoryAllowedBranches"("B");

-- CreateIndex
CREATE INDEX "_ModelAllowedBranches_B_index" ON "_ModelAllowedBranches"("B");

-- CreateIndex
CREATE INDEX "_ProductModelsToProducts_B_index" ON "_ProductModelsToProducts"("B");

-- CreateIndex
CREATE INDEX "_TerminalToUser_B_index" ON "_TerminalToUser"("B");

-- CreateIndex
CREATE INDEX "_AdvancePlanAllowedBranches_B_index" ON "_AdvancePlanAllowedBranches"("B");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Branch" ADD CONSTRAINT "Branch_calculationProfileId_fkey" FOREIGN KEY ("calculationProfileId") REFERENCES "CalculationProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Branch" ADD CONSTRAINT "Branch_currentFinancialYearId_fkey" FOREIGN KEY ("currentFinancialYearId") REFERENCES "FinancialYear"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Branch" ADD CONSTRAINT "Branch_defaultBankId_fkey" FOREIGN KEY ("defaultBankId") REFERENCES "Bank"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ModuleFormula" ADD CONSTRAINT "ModuleFormula_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "CalculationProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_targetBranchId_fkey" FOREIGN KEY ("targetBranchId") REFERENCES "Branch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_modelId_fkey" FOREIGN KEY ("modelId") REFERENCES "ProductModel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CompanyProfile" ADD CONSTRAINT "CompanyProfile_bankId_fkey" FOREIGN KEY ("bankId") REFERENCES "Bank"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CompanyProfile" ADD CONSTRAINT "CompanyProfile_defaultLabelTemplateId_fkey" FOREIGN KEY ("defaultLabelTemplateId") REFERENCES "LabelTemplate"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaxFreeTransaction" ADD CONSTRAINT "TaxFreeTransaction_touristId_fkey" FOREIGN KEY ("touristId") REFERENCES "TouristCustomer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaxFreeTransaction" ADD CONSTRAINT "TaxFreeTransaction_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "Sale"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Customer" ADD CONSTRAINT "Customer_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Customer" ADD CONSTRAINT "Customer_priceLevelId_fkey" FOREIGN KEY ("priceLevelId") REFERENCES "WholesalePriceLevel"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Supplier" ADD CONSTRAINT "Supplier_tdsId_fkey" FOREIGN KEY ("tdsId") REFERENCES "TDS"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Category" ADD CONSTRAINT "Category_labelTemplateId_fkey" FOREIGN KEY ("labelTemplateId") REFERENCES "LabelTemplate"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SubCategory" ADD CONSTRAINT "SubCategory_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Product" ADD CONSTRAINT "Product_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Product" ADD CONSTRAINT "Product_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "Brand"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Product" ADD CONSTRAINT "Product_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductStock" ADD CONSTRAINT "ProductStock_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductStock" ADD CONSTRAINT "ProductStock_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Purchase" ADD CONSTRAINT "Purchase_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Purchase" ADD CONSTRAINT "Purchase_purchaseTypeId_fkey" FOREIGN KEY ("purchaseTypeId") REFERENCES "PurchaseType"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Purchase" ADD CONSTRAINT "Purchase_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Purchase" ADD CONSTRAINT "Purchase_transactionTypeId_fkey" FOREIGN KEY ("transactionTypeId") REFERENCES "TransactionType"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseItem" ADD CONSTRAINT "PurchaseItem_lockedById_fkey" FOREIGN KEY ("lockedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseItem" ADD CONSTRAINT "PurchaseItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseItem" ADD CONSTRAINT "PurchaseItem_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES "Purchase"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Sale" ADD CONSTRAINT "Sale_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Sale" ADD CONSTRAINT "Sale_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Sale" ADD CONSTRAINT "Sale_salesmanId_fkey" FOREIGN KEY ("salesmanId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Sale" ADD CONSTRAINT "Sale_terminalId_fkey" FOREIGN KEY ("terminalId") REFERENCES "Terminal"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Sale" ADD CONSTRAINT "Sale_transactionTypeId_fkey" FOREIGN KEY ("transactionTypeId") REFERENCES "TransactionType"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SaleItem" ADD CONSTRAINT "SaleItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SaleItem" ADD CONSTRAINT "SaleItem_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "Sale"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SaleItem" ADD CONSTRAINT "SaleItem_barcodeId_fkey" FOREIGN KEY ("barcodeId") REFERENCES "BarcodeMaster"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SaleEditRequest" ADD CONSTRAINT "SaleEditRequest_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SaleEditRequest" ADD CONSTRAINT "SaleEditRequest_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SaleEditRequest" ADD CONSTRAINT "SaleEditRequest_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "Sale"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PosEditRequest" ADD CONSTRAINT "PosEditRequest_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PosEditRequest" ADD CONSTRAINT "PosEditRequest_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PosEditRequest" ADD CONSTRAINT "PosEditRequest_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Expense" ADD CONSTRAINT "Expense_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_bankId_fkey" FOREIGN KEY ("bankId") REFERENCES "Bank"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_customerAdvanceId_fkey" FOREIGN KEY ("customerAdvanceId") REFERENCES "CustomerAdvance"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_schemeRegistrationId_fkey" FOREIGN KEY ("schemeRegistrationId") REFERENCES "SchemeRegistration"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_quotationId_fkey" FOREIGN KEY ("quotationId") REFERENCES "Quotation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "Sale"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Quotation" ADD CONSTRAINT "Quotation_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Quotation" ADD CONSTRAINT "Quotation_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuotationItem" ADD CONSTRAINT "QuotationItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuotationItem" ADD CONSTRAINT "QuotationItem_quotationId_fkey" FOREIGN KEY ("quotationId") REFERENCES "Quotation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockTransfer" ADD CONSTRAINT "StockTransfer_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockTransfer" ADD CONSTRAINT "StockTransfer_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockTransfer" ADD CONSTRAINT "StockTransfer_fromBranchId_fkey" FOREIGN KEY ("fromBranchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockTransfer" ADD CONSTRAINT "StockTransfer_receivedById_fkey" FOREIGN KEY ("receivedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockTransfer" ADD CONSTRAINT "StockTransfer_toBranchId_fkey" FOREIGN KEY ("toBranchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockTransferItem" ADD CONSTRAINT "StockTransferItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockTransferItem" ADD CONSTRAINT "StockTransferItem_transferId_fkey" FOREIGN KEY ("transferId") REFERENCES "StockTransfer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BarcodeSetting" ADD CONSTRAINT "BarcodeSetting_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeProfile" ADD CONSTRAINT "EmployeeProfile_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeProfile" ADD CONSTRAINT "EmployeeProfile_designationId_fkey" FOREIGN KEY ("designationId") REFERENCES "Designation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeProfile" ADD CONSTRAINT "EmployeeProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BiometricMachine" ADD CONSTRAINT "BiometricMachine_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BiometricLog" ADD CONSTRAINT "BiometricLog_biometricId_fkey" FOREIGN KEY ("biometricId") REFERENCES "BiometricMachine"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BiometricLog" ADD CONSTRAINT "BiometricLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Attendance" ADD CONSTRAINT "Attendance_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeaveRequest" ADD CONSTRAINT "LeaveRequest_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeaveRequest" ADD CONSTRAINT "LeaveRequest_leaveTypeId_fkey" FOREIGN KEY ("leaveTypeId") REFERENCES "LeaveType"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeaveRequest" ADD CONSTRAINT "LeaveRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payroll" ADD CONSTRAINT "Payroll_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payroll" ADD CONSTRAINT "Payroll_voucherId_fkey" FOREIGN KEY ("voucherId") REFERENCES "Voucher"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_assignedTo_fkey" FOREIGN KEY ("assignedTo") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Deal" ADD CONSTRAINT "Deal_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Deal" ADD CONSTRAINT "Deal_assignedTo_fkey" FOREIGN KEY ("assignedTo") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Deal" ADD CONSTRAINT "Deal_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Deal" ADD CONSTRAINT "Deal_stageId_fkey" FOREIGN KEY ("stageId") REFERENCES "CRMStage"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CRMTask" ADD CONSTRAINT "CRMTask_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CRMTask" ADD CONSTRAINT "CRMTask_assignedTo_fkey" FOREIGN KEY ("assignedTo") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CRMTask" ADD CONSTRAINT "CRMTask_dealId_fkey" FOREIGN KEY ("dealId") REFERENCES "Deal"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CRMTask" ADD CONSTRAINT "CRMTask_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MissPunchRequest" ADD CONSTRAINT "MissPunchRequest_reviewedBy_fkey" FOREIGN KEY ("reviewedBy") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MissPunchRequest" ADD CONSTRAINT "MissPunchRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SalaryAdvance" ADD CONSTRAINT "SalaryAdvance_approvedBy_fkey" FOREIGN KEY ("approvedBy") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SalaryAdvance" ADD CONSTRAINT "SalaryAdvance_payrollId_fkey" FOREIGN KEY ("payrollId") REFERENCES "Payroll"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SalaryAdvance" ADD CONSTRAINT "SalaryAdvance_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SalaryAdvance" ADD CONSTRAINT "SalaryAdvance_voucherId_fkey" FOREIGN KEY ("voucherId") REFERENCES "Voucher"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AccountGroup" ADD CONSTRAINT "AccountGroup_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "AccountGroup"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ledger" ADD CONSTRAINT "Ledger_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "AccountGroup"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BranchLedgerBalance" ADD CONSTRAINT "BranchLedgerBalance_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BranchLedgerBalance" ADD CONSTRAINT "BranchLedgerBalance_ledgerId_fkey" FOREIGN KEY ("ledgerId") REFERENCES "Ledger"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransactionPosting" ADD CONSTRAINT "TransactionPosting_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransactionPosting" ADD CONSTRAINT "TransactionPosting_ledgerId_fkey" FOREIGN KEY ("ledgerId") REFERENCES "Ledger"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Voucher" ADD CONSTRAINT "Voucher_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Voucher" ADD CONSTRAINT "Voucher_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Voucher" ADD CONSTRAINT "Voucher_tdsId_fkey" FOREIGN KEY ("tdsId") REFERENCES "TDS"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JournalEntry" ADD CONSTRAINT "JournalEntry_creditLedgerId_fkey" FOREIGN KEY ("creditLedgerId") REFERENCES "Ledger"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JournalEntry" ADD CONSTRAINT "JournalEntry_debitLedgerId_fkey" FOREIGN KEY ("debitLedgerId") REFERENCES "Ledger"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JournalEntry" ADD CONSTRAINT "JournalEntry_voucherId_fkey" FOREIGN KEY ("voucherId") REFERENCES "Voucher"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeliveryChallan" ADD CONSTRAINT "DeliveryChallan_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeliveryChallan" ADD CONSTRAINT "DeliveryChallan_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeliveryChallanItem" ADD CONSTRAINT "DeliveryChallanItem_challanId_fkey" FOREIGN KEY ("challanId") REFERENCES "DeliveryChallan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeliveryChallanItem" ADD CONSTRAINT "DeliveryChallanItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WhatsAppSetting" ADD CONSTRAINT "WhatsAppSetting_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Terminal" ADD CONSTRAINT "Terminal_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChatMessage" ADD CONSTRAINT "ChatMessage_receiverId_fkey" FOREIGN KEY ("receiverId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChatMessage" ADD CONSTRAINT "ChatMessage_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductModel" ADD CONSTRAINT "ProductModel_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductModel" ADD CONSTRAINT "ProductModel_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "Brand"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductModel" ADD CONSTRAINT "ProductModel_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductModel" ADD CONSTRAINT "ProductModel_subCategoryId_fkey" FOREIGN KEY ("subCategoryId") REFERENCES "SubCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OldGoldPurchase" ADD CONSTRAINT "OldGoldPurchase_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OldGoldPurchase" ADD CONSTRAINT "OldGoldPurchase_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OldGoldItem" ADD CONSTRAINT "OldGoldItem_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OldGoldItem" ADD CONSTRAINT "OldGoldItem_oldGoldPurchaseId_fkey" FOREIGN KEY ("oldGoldPurchaseId") REFERENCES "OldGoldPurchase"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OldGoldSale" ADD CONSTRAINT "OldGoldSale_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OldGoldSale" ADD CONSTRAINT "OldGoldSale_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OldGoldSale" ADD CONSTRAINT "OldGoldSale_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OldGoldSaleItem" ADD CONSTRAINT "OldGoldSaleItem_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OldGoldSaleItem" ADD CONSTRAINT "OldGoldSaleItem_oldGoldSaleId_fkey" FOREIGN KEY ("oldGoldSaleId") REFERENCES "OldGoldSale"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OldGoldSaleItem" ADD CONSTRAINT "OldGoldSaleItem_barcodeId_fkey" FOREIGN KEY ("barcodeId") REFERENCES "BarcodeMaster"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockApproval" ADD CONSTRAINT "StockApproval_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockApproval" ADD CONSTRAINT "StockApproval_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockApproval" ADD CONSTRAINT "StockApproval_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockApprovalItem" ADD CONSTRAINT "StockApprovalItem_approvalId_fkey" FOREIGN KEY ("approvalId") REFERENCES "StockApproval"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockApprovalItem" ADD CONSTRAINT "StockApprovalItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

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

-- AddForeignKey
ALTER TABLE "BarcodeMaster" ADD CONSTRAINT "BarcodeMaster_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BarcodeMaster" ADD CONSTRAINT "BarcodeMaster_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BarcodeMaster" ADD CONSTRAINT "BarcodeMaster_designId_fkey" FOREIGN KEY ("designId") REFERENCES "ProductModel"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BarcodeMaster" ADD CONSTRAINT "BarcodeMaster_lockedById_fkey" FOREIGN KEY ("lockedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BarcodeMaster" ADD CONSTRAINT "BarcodeMaster_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BarcodeMaster" ADD CONSTRAINT "BarcodeMaster_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES "Purchase"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BarcodeMaster" ADD CONSTRAINT "BarcodeMaster_purchaseItemId_fkey" FOREIGN KEY ("purchaseItemId") REFERENCES "PurchaseItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BarcodeMaster" ADD CONSTRAINT "BarcodeMaster_purchaseReturnId_fkey" FOREIGN KEY ("purchaseReturnId") REFERENCES "PurchaseReturn"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BarcodeMaster" ADD CONSTRAINT "BarcodeMaster_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "Sale"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BarcodeReversal" ADD CONSTRAINT "BarcodeReversal_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BarcodeReversal" ADD CONSTRAINT "BarcodeReversal_designId_fkey" FOREIGN KEY ("designId") REFERENCES "ProductModel"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BarcodeReversal" ADD CONSTRAINT "BarcodeReversal_reversalById_fkey" FOREIGN KEY ("reversalById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BarcodeHistory" ADD CONSTRAINT "BarcodeHistory_barcodeId_fkey" FOREIGN KEY ("barcodeId") REFERENCES "BarcodeMaster"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BarcodeHistory" ADD CONSTRAINT "BarcodeHistory_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BarcodeEditRequest" ADD CONSTRAINT "BarcodeEditRequest_barcodeId_fkey" FOREIGN KEY ("barcodeId") REFERENCES "BarcodeMaster"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BarcodeEditRequest" ADD CONSTRAINT "BarcodeEditRequest_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BarcodeEditRequest" ADD CONSTRAINT "BarcodeEditRequest_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockLedger" ADD CONSTRAINT "StockLedger_barcodeId_fkey" FOREIGN KEY ("barcodeId") REFERENCES "BarcodeMaster"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LabelElement" ADD CONSTRAINT "LabelElement_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "LabelTemplate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WeighingScaleSetting" ADD CONSTRAINT "WeighingScaleSetting_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TDS" ADD CONSTRAINT "TDS_ledgerId_fkey" FOREIGN KEY ("ledgerId") REFERENCES "Ledger"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseReturn" ADD CONSTRAINT "PurchaseReturn_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseReturn" ADD CONSTRAINT "PurchaseReturn_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES "Purchase"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseReturn" ADD CONSTRAINT "PurchaseReturn_purchaseTypeId_fkey" FOREIGN KEY ("purchaseTypeId") REFERENCES "PurchaseType"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseReturn" ADD CONSTRAINT "PurchaseReturn_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseReturn" ADD CONSTRAINT "PurchaseReturn_transactionTypeId_fkey" FOREIGN KEY ("transactionTypeId") REFERENCES "TransactionType"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseReturnItem" ADD CONSTRAINT "PurchaseReturnItem_barcodeId_fkey" FOREIGN KEY ("barcodeId") REFERENCES "BarcodeMaster"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseReturnItem" ADD CONSTRAINT "PurchaseReturnItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseReturnItem" ADD CONSTRAINT "PurchaseReturnItem_purchaseReturnId_fkey" FOREIGN KEY ("purchaseReturnId") REFERENCES "PurchaseReturn"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StoneMaster" ADD CONSTRAINT "StoneMaster_clarityId_fkey" FOREIGN KEY ("clarityId") REFERENCES "StoneClarity"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StoneMaster" ADD CONSTRAINT "StoneMaster_colorId_fkey" FOREIGN KEY ("colorId") REFERENCES "StoneColor"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StoneMaster" ADD CONSTRAINT "StoneMaster_cutId_fkey" FOREIGN KEY ("cutId") REFERENCES "StoneCut"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StoneMaster" ADD CONSTRAINT "StoneMaster_typeId_fkey" FOREIGN KEY ("typeId") REFERENCES "StoneType"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseItemStone" ADD CONSTRAINT "PurchaseItemStone_purchaseItemId_fkey" FOREIGN KEY ("purchaseItemId") REFERENCES "PurchaseItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseItemStone" ADD CONSTRAINT "PurchaseItemStone_stoneId_fkey" FOREIGN KEY ("stoneId") REFERENCES "StoneMaster"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BarcodeStone" ADD CONSTRAINT "BarcodeStone_barcodeId_fkey" FOREIGN KEY ("barcodeId") REFERENCES "BarcodeMaster"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BarcodeStone" ADD CONSTRAINT "BarcodeStone_stoneId_fkey" FOREIGN KEY ("stoneId") REFERENCES "StoneMaster"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SaleItemStone" ADD CONSTRAINT "SaleItemStone_saleItemId_fkey" FOREIGN KEY ("saleItemId") REFERENCES "SaleItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SaleItemStone" ADD CONSTRAINT "SaleItemStone_stoneId_fkey" FOREIGN KEY ("stoneId") REFERENCES "StoneMaster"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseItemPlatinum" ADD CONSTRAINT "PurchaseItemPlatinum_purchaseItemId_fkey" FOREIGN KEY ("purchaseItemId") REFERENCES "PurchaseItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BarcodePlatinum" ADD CONSTRAINT "BarcodePlatinum_barcodeId_fkey" FOREIGN KEY ("barcodeId") REFERENCES "BarcodeMaster"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OtherCharge" ADD CONSTRAINT "OtherCharge_ledgerId_fkey" FOREIGN KEY ("ledgerId") REFERENCES "Ledger"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NoteItem" ADD CONSTRAINT "NoteItem_ledgerId_fkey" FOREIGN KEY ("ledgerId") REFERENCES "Ledger"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NoteItem" ADD CONSTRAINT "NoteItem_otherChargeId_fkey" FOREIGN KEY ("otherChargeId") REFERENCES "OtherCharge"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NoteItem" ADD CONSTRAINT "NoteItem_tdsId_fkey" FOREIGN KEY ("tdsId") REFERENCES "TDS"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NoteItem" ADD CONSTRAINT "NoteItem_voucherId_fkey" FOREIGN KEY ("voucherId") REFERENCES "Voucher"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SqlQueryLog" ADD CONSTRAINT "SqlQueryLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SyncHistory" ADD CONSTRAINT "SyncHistory_configId_fkey" FOREIGN KEY ("configId") REFERENCES "IntegrationConfig"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StickyNote" ADD CONSTRAINT "StickyNote_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VoucherSequence" ADD CONSTRAINT "VoucherSequence_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WholesaleInvoice" ADD CONSTRAINT "WholesaleInvoice_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WholesaleInvoice" ADD CONSTRAINT "WholesaleInvoice_partyId_fkey" FOREIGN KEY ("partyId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WholesaleInvoice" ADD CONSTRAINT "WholesaleInvoice_priceLevelId_fkey" FOREIGN KEY ("priceLevelId") REFERENCES "WholesalePriceLevel"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WholesaleInvoice" ADD CONSTRAINT "WholesaleInvoice_rateMasterId_fkey" FOREIGN KEY ("rateMasterId") REFERENCES "WholesaleRateMaster"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WholesaleInvoice" ADD CONSTRAINT "WholesaleInvoice_salesmanId_fkey" FOREIGN KEY ("salesmanId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WholesaleInvoiceItem" ADD CONSTRAINT "WholesaleInvoiceItem_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "WholesaleInvoice"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WholesaleInvoiceItem" ADD CONSTRAINT "WholesaleInvoiceItem_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "Product"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockVerification" ADD CONSTRAINT "StockVerification_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockVerification" ADD CONSTRAINT "StockVerification_verifiedById_fkey" FOREIGN KEY ("verifiedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockVerificationItem" ADD CONSTRAINT "StockVerificationItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockVerificationItem" ADD CONSTRAINT "StockVerificationItem_verificationId_fkey" FOREIGN KEY ("verificationId") REFERENCES "StockVerification"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdvancePlanMaster" ADD CONSTRAINT "AdvancePlanMaster_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerAdvance" ADD CONSTRAINT "CustomerAdvance_advancePlanId_fkey" FOREIGN KEY ("advancePlanId") REFERENCES "AdvancePlanMaster"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerAdvance" ADD CONSTRAINT "CustomerAdvance_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerAdvance" ADD CONSTRAINT "CustomerAdvance_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerAdvance" ADD CONSTRAINT "CustomerAdvance_salesmanId_fkey" FOREIGN KEY ("salesmanId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobCard" ADD CONSTRAINT "JobCard_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobCard" ADD CONSTRAINT "JobCard_modelId_fkey" FOREIGN KEY ("modelId") REFERENCES "ProductModel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductionIssue" ADD CONSTRAINT "ProductionIssue_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductionIssue" ADD CONSTRAINT "ProductionIssue_jobCardId_fkey" FOREIGN KEY ("jobCardId") REFERENCES "JobCard"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductionIssue" ADD CONSTRAINT "ProductionIssue_processTypeId_fkey" FOREIGN KEY ("processTypeId") REFERENCES "ProcessType"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductionIssue" ADD CONSTRAINT "ProductionIssue_workerId_fkey" FOREIGN KEY ("workerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductionIssueItem" ADD CONSTRAINT "ProductionIssueItem_issueId_fkey" FOREIGN KEY ("issueId") REFERENCES "ProductionIssue"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductionIssueItem" ADD CONSTRAINT "ProductionIssueItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductionIssueItem" ADD CONSTRAINT "ProductionIssueItem_stoneId_fkey" FOREIGN KEY ("stoneId") REFERENCES "StoneMaster"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductionReceipt" ADD CONSTRAINT "ProductionReceipt_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductionReceipt" ADD CONSTRAINT "ProductionReceipt_issueId_fkey" FOREIGN KEY ("issueId") REFERENCES "ProductionIssue"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductionReceipt" ADD CONSTRAINT "ProductionReceipt_jobCardId_fkey" FOREIGN KEY ("jobCardId") REFERENCES "JobCard"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductionReceipt" ADD CONSTRAINT "ProductionReceipt_workerId_fkey" FOREIGN KEY ("workerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductionReceiptItem" ADD CONSTRAINT "ProductionReceiptItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductionReceiptItem" ADD CONSTRAINT "ProductionReceiptItem_receiptId_fkey" FOREIGN KEY ("receiptId") REFERENCES "ProductionReceipt"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MeltingVoucher" ADD CONSTRAINT "MeltingVoucher_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MeltingVoucher" ADD CONSTRAINT "MeltingVoucher_jobCardId_fkey" FOREIGN KEY ("jobCardId") REFERENCES "JobCard"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MeltingVoucher" ADD CONSTRAINT "MeltingVoucher_workerId_fkey" FOREIGN KEY ("workerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MeltingVoucherItem" ADD CONSTRAINT "MeltingVoucherItem_meltingId_fkey" FOREIGN KEY ("meltingId") REFERENCES "MeltingVoucher"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MeltingVoucherItem" ADD CONSTRAINT "MeltingVoucherItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StoneSettingVoucher" ADD CONSTRAINT "StoneSettingVoucher_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StoneSettingVoucher" ADD CONSTRAINT "StoneSettingVoucher_jobCardId_fkey" FOREIGN KEY ("jobCardId") REFERENCES "JobCard"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StoneSettingVoucher" ADD CONSTRAINT "StoneSettingVoucher_workerId_fkey" FOREIGN KEY ("workerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PolishingVoucher" ADD CONSTRAINT "PolishingVoucher_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PolishingVoucher" ADD CONSTRAINT "PolishingVoucher_jobCardId_fkey" FOREIGN KEY ("jobCardId") REFERENCES "JobCard"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PolishingVoucher" ADD CONSTRAINT "PolishingVoucher_workerId_fkey" FOREIGN KEY ("workerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SchemeMaster" ADD CONSTRAINT "SchemeMaster_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SchemeRegistration" ADD CONSTRAINT "SchemeRegistration_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SchemeRegistration" ADD CONSTRAINT "SchemeRegistration_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SchemeRegistration" ADD CONSTRAINT "SchemeRegistration_salesmanId_fkey" FOREIGN KEY ("salesmanId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SchemeRegistration" ADD CONSTRAINT "SchemeRegistration_schemeId_fkey" FOREIGN KEY ("schemeId") REFERENCES "SchemeMaster"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SchemeEMI" ADD CONSTRAINT "SchemeEMI_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "Payment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SchemeEMI" ADD CONSTRAINT "SchemeEMI_registrationId_fkey" FOREIGN KEY ("registrationId") REFERENCES "SchemeRegistration"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SchemeCancellationRequest" ADD CONSTRAINT "SchemeCancellationRequest_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SchemeCancellationRequest" ADD CONSTRAINT "SchemeCancellationRequest_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SchemeCancellationRequest" ADD CONSTRAINT "SchemeCancellationRequest_emiId_fkey" FOREIGN KEY ("emiId") REFERENCES "SchemeEMI"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerFeedback" ADD CONSTRAINT "CustomerFeedback_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerFeedback" ADD CONSTRAINT "CustomerFeedback_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerFeedback" ADD CONSTRAINT "CustomerFeedback_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "Sale"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerFeedback" ADD CONSTRAINT "CustomerFeedback_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerFeedback" ADD CONSTRAINT "CustomerFeedback_salesmanId_fkey" FOREIGN KEY ("salesmanId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockReceipt" ADD CONSTRAINT "StockReceipt_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockReceipt" ADD CONSTRAINT "StockReceipt_fromBranchId_fkey" FOREIGN KEY ("fromBranchId") REFERENCES "Branch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockReceipt" ADD CONSTRAINT "StockReceipt_jobCardId_fkey" FOREIGN KEY ("jobCardId") REFERENCES "JobCard"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockReceipt" ADD CONSTRAINT "StockReceipt_receivedById_fkey" FOREIGN KEY ("receivedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockReceipt" ADD CONSTRAINT "StockReceipt_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockReceiptItem" ADD CONSTRAINT "StockReceiptItem_receiptId_fkey" FOREIGN KEY ("receiptId") REFERENCES "StockReceipt"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockReceiptItem" ADD CONSTRAINT "StockReceiptItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockReceiptItem" ADD CONSTRAINT "StockReceiptItem_modelId_fkey" FOREIGN KEY ("modelId") REFERENCES "ProductModel"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockReceiptStone" ADD CONSTRAINT "StockReceiptStone_receiptItemId_fkey" FOREIGN KEY ("receiptItemId") REFERENCES "StockReceiptItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OnlineSale" ADD CONSTRAINT "OnlineSale_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OnlineSale" ADD CONSTRAINT "OnlineSale_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OnlineSale" ADD CONSTRAINT "OnlineSale_fromBranchId_fkey" FOREIGN KEY ("fromBranchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OnlineSale" ADD CONSTRAINT "OnlineSale_receivedById_fkey" FOREIGN KEY ("receivedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OnlineSale" ADD CONSTRAINT "OnlineSale_toBranchId_fkey" FOREIGN KEY ("toBranchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OnlineSaleItem" ADD CONSTRAINT "OnlineSaleItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OnlineSaleItem" ADD CONSTRAINT "OnlineSaleItem_transferId_fkey" FOREIGN KEY ("transferId") REFERENCES "OnlineSale"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OnlineSaleReceive" ADD CONSTRAINT "OnlineSaleReceive_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OnlineSaleReceive" ADD CONSTRAINT "OnlineSaleReceive_fromBranchId_fkey" FOREIGN KEY ("fromBranchId") REFERENCES "Branch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OnlineSaleReceive" ADD CONSTRAINT "OnlineSaleReceive_jobCardId_fkey" FOREIGN KEY ("jobCardId") REFERENCES "JobCard"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OnlineSaleReceive" ADD CONSTRAINT "OnlineSaleReceive_receivedById_fkey" FOREIGN KEY ("receivedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OnlineSaleReceive" ADD CONSTRAINT "OnlineSaleReceive_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OnlineSaleReceiveItem" ADD CONSTRAINT "OnlineSaleReceiveItem_receiptId_fkey" FOREIGN KEY ("receiptId") REFERENCES "OnlineSaleReceive"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OnlineSaleReceiveItem" ADD CONSTRAINT "OnlineSaleReceiveItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OnlineSaleReceiveItem" ADD CONSTRAINT "OnlineSaleReceiveItem_modelId_fkey" FOREIGN KEY ("modelId") REFERENCES "ProductModel"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OnlineSaleReceiveStone" ADD CONSTRAINT "OnlineSaleReceiveStone_receiptItemId_fkey" FOREIGN KEY ("receiptItemId") REFERENCES "OnlineSaleReceiveItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerRepair" ADD CONSTRAINT "CustomerRepair_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerRepair" ADD CONSTRAINT "CustomerRepair_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerRepair" ADD CONSTRAINT "CustomerRepair_receivedById_fkey" FOREIGN KEY ("receivedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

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

-- AddForeignKey
ALTER TABLE "CustomerRepairItem" ADD CONSTRAINT "CustomerRepairItem_repairId_fkey" FOREIGN KEY ("repairId") REFERENCES "CustomerRepair"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExternalIntegration" ADD CONSTRAINT "ExternalIntegration_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerKYC" ADD CONSTRAINT "CustomerKYC_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AMLTransactionCheck" ADD CONSTRAINT "AMLTransactionCheck_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SuspiciousTransactionReport" ADD CONSTRAINT "SuspiciousTransactionReport_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VoucherOtpRequest" ADD CONSTRAINT "VoucherOtpRequest_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VoucherOtpRequest" ADD CONSTRAINT "VoucherOtpRequest_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VoucherOtpRequest" ADD CONSTRAINT "VoucherOtpRequest_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VoucherOtpRequest" ADD CONSTRAINT "VoucherOtpRequest_verifiedById_fkey" FOREIGN KEY ("verifiedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_CategoryAllowedBranches" ADD CONSTRAINT "_CategoryAllowedBranches_A_fkey" FOREIGN KEY ("A") REFERENCES "Branch"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_CategoryAllowedBranches" ADD CONSTRAINT "_CategoryAllowedBranches_B_fkey" FOREIGN KEY ("B") REFERENCES "Category"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_ModelAllowedBranches" ADD CONSTRAINT "_ModelAllowedBranches_A_fkey" FOREIGN KEY ("A") REFERENCES "Branch"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_ModelAllowedBranches" ADD CONSTRAINT "_ModelAllowedBranches_B_fkey" FOREIGN KEY ("B") REFERENCES "ProductModel"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_ProductModelsToProducts" ADD CONSTRAINT "_ProductModelsToProducts_A_fkey" FOREIGN KEY ("A") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_ProductModelsToProducts" ADD CONSTRAINT "_ProductModelsToProducts_B_fkey" FOREIGN KEY ("B") REFERENCES "ProductModel"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_TerminalToUser" ADD CONSTRAINT "_TerminalToUser_A_fkey" FOREIGN KEY ("A") REFERENCES "Terminal"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_TerminalToUser" ADD CONSTRAINT "_TerminalToUser_B_fkey" FOREIGN KEY ("B") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_AdvancePlanAllowedBranches" ADD CONSTRAINT "_AdvancePlanAllowedBranches_A_fkey" FOREIGN KEY ("A") REFERENCES "AdvancePlanMaster"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_AdvancePlanAllowedBranches" ADD CONSTRAINT "_AdvancePlanAllowedBranches_B_fkey" FOREIGN KEY ("B") REFERENCES "Branch"("id") ON DELETE CASCADE ON UPDATE CASCADE;

