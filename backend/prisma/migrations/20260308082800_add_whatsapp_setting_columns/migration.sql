-- ============================================================
-- Migration: WhatsAppSetting - Create table & add missing columns
-- Safe to run on both fresh DB and existing DB
-- ============================================================

-- Step 1: Create WhatsAppSetting table if it does not exist at all
CREATE TABLE IF NOT EXISTS "WhatsAppSetting" (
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
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WhatsAppSetting_pkey" PRIMARY KEY ("id")
);

-- Step 2: Add any missing columns to existing table (safe if table already existed)
ALTER TABLE "WhatsAppSetting" ADD COLUMN IF NOT EXISTS "apiKey" TEXT;
ALTER TABLE "WhatsAppSetting" ADD COLUMN IF NOT EXISTS "salesTemplate" TEXT;
ALTER TABLE "WhatsAppSetting" ADD COLUMN IF NOT EXISTS "isSalesActive" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "WhatsAppSetting" ADD COLUMN IF NOT EXISTS "creditTemplate" TEXT;
ALTER TABLE "WhatsAppSetting" ADD COLUMN IF NOT EXISTS "isCreditActive" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "WhatsAppSetting" ADD COLUMN IF NOT EXISTS "schemeRegistrationTemplate" TEXT;
ALTER TABLE "WhatsAppSetting" ADD COLUMN IF NOT EXISTS "isSchemeRegistrationActive" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "WhatsAppSetting" ADD COLUMN IF NOT EXISTS "emiReceiptTemplate" TEXT;
ALTER TABLE "WhatsAppSetting" ADD COLUMN IF NOT EXISTS "isEmiReceiptActive" BOOLEAN NOT NULL DEFAULT true;
-- Legacy columns from 0_init (still referenced by old Prisma Client in node_modules)
ALTER TABLE "WhatsAppSetting" ADD COLUMN IF NOT EXISTS "quotationTemplate" TEXT;
ALTER TABLE "WhatsAppSetting" ADD COLUMN IF NOT EXISTS "paymentTemplate" TEXT;


-- Step 3: Create WhatsAppLog table if it does not exist
CREATE TABLE IF NOT EXISTS "WhatsAppLog" (
    "id" SERIAL NOT NULL,
    "mobile" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'SENT',
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WhatsAppLog_pkey" PRIMARY KEY ("id")
);
