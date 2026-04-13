-- AlterTable
ALTER TABLE "OnlineSale" ADD COLUMN     "cgstAmount" DECIMAL(15,2),
ADD COLUMN     "globalMetalRate" DECIMAL(15,2),
ADD COLUMN     "igstAmount" DECIMAL(15,2),
ADD COLUMN     "roundOff" DECIMAL(15,2) DEFAULT 0,
ADD COLUMN     "sgstAmount" DECIMAL(15,2),
ADD COLUMN     "totalTaxAmount" DECIMAL(15,2);
