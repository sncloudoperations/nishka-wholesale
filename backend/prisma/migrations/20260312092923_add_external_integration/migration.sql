-- CreateTable
CREATE TABLE "ExternalIntegration" (
    "id" SERIAL NOT NULL,
    "provider" TEXT NOT NULL,
    "title" TEXT NOT NULL,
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

-- CreateIndex
CREATE UNIQUE INDEX "ExternalIntegration_provider_key" ON "ExternalIntegration"("provider");
