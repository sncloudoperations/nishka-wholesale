-- AlterTable
ALTER TABLE "ExternalIntegration" ADD COLUMN     "iconUrl" TEXT;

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

-- CreateIndex
CREATE UNIQUE INDEX "CustomerKYC_customerId_key" ON "CustomerKYC"("customerId");
