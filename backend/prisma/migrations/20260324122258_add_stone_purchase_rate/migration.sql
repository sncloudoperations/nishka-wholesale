-- AlterTable
ALTER TABLE "BarcodeStone" ADD COLUMN     "barcodeStoneAmount" DECIMAL(10,2) DEFAULT 0,
ADD COLUMN     "purchaseStoneRate" DECIMAL(10,2) NOT NULL DEFAULT 0;
