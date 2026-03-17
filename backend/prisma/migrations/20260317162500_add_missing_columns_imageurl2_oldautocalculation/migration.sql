-- AlterTable
ALTER TABLE "Branch" ADD COLUMN     "oldAutoCalculation" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "ProductModel" ADD COLUMN     "imageUrl2" TEXT,
ADD COLUMN     "imageUrl3" TEXT;
