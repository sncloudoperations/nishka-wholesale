-- CreateTable
CREATE TABLE "OnlineSaleCancelRequest" (
    "id" SERIAL NOT NULL,
    "onlineSaleId" INTEGER NOT NULL,
    "requestedById" INTEGER NOT NULL,
    "adminId" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "reason" TEXT,
    "adminNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OnlineSaleCancelRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "OnlineSaleCancelRequest_onlineSaleId_key" ON "OnlineSaleCancelRequest"("onlineSaleId");

-- CreateIndex
CREATE INDEX "OnlineSaleCancelRequest_onlineSaleId_idx" ON "OnlineSaleCancelRequest"("onlineSaleId");

-- CreateIndex
CREATE INDEX "OnlineSaleCancelRequest_status_idx" ON "OnlineSaleCancelRequest"("status");

-- AddForeignKey
ALTER TABLE "OnlineSaleCancelRequest" ADD CONSTRAINT "OnlineSaleCancelRequest_onlineSaleId_fkey" FOREIGN KEY ("onlineSaleId") REFERENCES "OnlineSale"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OnlineSaleCancelRequest" ADD CONSTRAINT "OnlineSaleCancelRequest_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OnlineSaleCancelRequest" ADD CONSTRAINT "OnlineSaleCancelRequest_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
