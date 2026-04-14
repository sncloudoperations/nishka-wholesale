-- AlterTable
ALTER TABLE "OnlineSaleItem" ADD COLUMN     "cgstAmount" DECIMAL(15,2),
ADD COLUMN     "hsnCode" TEXT,
ADD COLUMN     "igstAmount" DECIMAL(15,2),
ADD COLUMN     "sgstAmount" DECIMAL(15,2);
