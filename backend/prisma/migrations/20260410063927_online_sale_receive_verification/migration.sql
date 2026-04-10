/*
  Warnings:

  - A unique constraint covering the columns `[originalTransferId]` on the table `OnlineSaleReceive` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "OnlineSaleReceive" ADD COLUMN     "originalTransferId" INTEGER;

-- AlterTable
ALTER TABLE "OnlineSaleReceiveItem" ADD COLUMN     "verificationStatus" TEXT NOT NULL DEFAULT 'PENDING';

-- CreateIndex
CREATE UNIQUE INDEX "OnlineSaleReceive_originalTransferId_key" ON "OnlineSaleReceive"("originalTransferId");
