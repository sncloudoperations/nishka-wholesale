-- Add agreement-driven scheme configuration without changing existing scheme behavior.
CREATE TABLE "SchemeAgreement" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT,
    "description" TEXT,
    "installmentCount" INTEGER NOT NULL DEFAULT 11,
    "installmentDuration" INTEGER NOT NULL DEFAULT 1,
    "installmentDurationUnit" TEXT NOT NULL DEFAULT 'MONTHS',
    "bonusType" TEXT NOT NULL DEFAULT 'PERCENTAGE',
    "bonusValue" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "bonusCalculationLogic" TEXT NOT NULL DEFAULT 'SCHEME_PERCENT',
    "minimumInstallments" INTEGER NOT NULL DEFAULT 0,
    "minimumCompletionDays" INTEGER NOT NULL DEFAULT 0,
    "requireFullDuration" BOOLEAN NOT NULL DEFAULT false,
    "weightBookingApplicable" BOOLEAN NOT NULL DEFAULT false,
    "fullVA" BOOLEAN NOT NULL DEFAULT false,
    "diamondBonusPercent" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "notes" TEXT,
    "terms" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "SchemeAgreement_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SchemeAdvanceBookingRule" (
    "id" SERIAL NOT NULL,
    "agreementId" INTEGER,
    "name" TEXT NOT NULL,
    "bookingPercentage" DECIMAL(5,2) NOT NULL,
    "validityDays" INTEGER NOT NULL,
    "minAdvanceAmount" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "maxAdvanceAmount" DECIMAL(15,2),
    "postExpiryBehavior" TEXT NOT NULL DEFAULT 'NORMAL_RATE',
    "remarks" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "SchemeAdvanceBookingRule_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "SchemeMaster" ADD COLUMN "agreementId" INTEGER;

CREATE UNIQUE INDEX "SchemeAgreement_name_key" ON "SchemeAgreement"("name");
CREATE UNIQUE INDEX "SchemeAgreement_code_key" ON "SchemeAgreement"("code");
CREATE INDEX "SchemeMaster_agreementId_idx" ON "SchemeMaster"("agreementId");
CREATE INDEX "SchemeAdvanceBookingRule_agreementId_idx" ON "SchemeAdvanceBookingRule"("agreementId");

ALTER TABLE "SchemeMaster" ADD CONSTRAINT "SchemeMaster_agreementId_fkey" FOREIGN KEY ("agreementId") REFERENCES "SchemeAgreement"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "SchemeAdvanceBookingRule" ADD CONSTRAINT "SchemeAdvanceBookingRule_agreementId_fkey" FOREIGN KEY ("agreementId") REFERENCES "SchemeAgreement"("id") ON DELETE SET NULL ON UPDATE CASCADE;
