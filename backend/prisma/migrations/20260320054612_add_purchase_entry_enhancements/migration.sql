-- AlterTable
ALTER TABLE "Purchase" ADD COLUMN     "taxFree" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "touchwise" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "PurchaseItem" ADD COLUMN     "makingGram" DOUBLE PRECISION,
ADD COLUMN     "makingPercentage" DOUBLE PRECISION,
ADD COLUMN     "mrpRateType" TEXT,
ADD COLUMN     "pieceRate" DOUBLE PRECISION;

-- AlterTable
ALTER TABLE "RetailPurchase" ADD COLUMN     "taxFree" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "touchwise" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "RetailPurchaseItem" ADD COLUMN     "makingGram" DOUBLE PRECISION,
ADD COLUMN     "makingPercentage" DOUBLE PRECISION,
ADD COLUMN     "mrpRateType" TEXT,
ADD COLUMN     "pieceRate" DOUBLE PRECISION;
