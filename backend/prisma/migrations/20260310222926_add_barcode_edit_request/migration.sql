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
ALTER TABLE "BarcodeMaster" ADD COLUMN IF NOT EXISTS "priceSpec" TEXT;
CREATE INDEX IF NOT EXISTS "BarcodeEditRequest_barcodeId_idx" ON "BarcodeEditRequest"("barcodeId");
CREATE INDEX IF NOT EXISTS "BarcodeEditRequest_status_idx" ON "BarcodeEditRequest"("status");
ALTER TABLE "BarcodeEditRequest" ADD CONSTRAINT "BarcodeEditRequest_barcodeId_fkey" FOREIGN KEY ("barcodeId") REFERENCES "BarcodeMaster"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BarcodeEditRequest" ADD CONSTRAINT "BarcodeEditRequest_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "BarcodeEditRequest" ADD CONSTRAINT "BarcodeEditRequest_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;