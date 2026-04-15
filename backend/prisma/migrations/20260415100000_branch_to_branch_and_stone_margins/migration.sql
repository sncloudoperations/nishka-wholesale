-- AlterTable: preserve existing MarginMaster.branchId as both source and destination for legacy rows.
ALTER TABLE "MarginMaster" ADD COLUMN "fromBranchId" INTEGER;
ALTER TABLE "MarginMaster" ADD COLUMN "toBranchId" INTEGER;

UPDATE "MarginMaster"
SET "fromBranchId" = "branchId",
    "toBranchId" = "branchId";

ALTER TABLE "MarginMaster" ALTER COLUMN "fromBranchId" SET NOT NULL;
ALTER TABLE "MarginMaster" ALTER COLUMN "toBranchId" SET NOT NULL;

ALTER TABLE "MarginMaster" DROP CONSTRAINT IF EXISTS "MarginMaster_branchId_fkey";
DROP INDEX IF EXISTS "MarginMaster_branchId_categoryId_key";

ALTER TABLE "MarginMaster" DROP COLUMN "branchId";

CREATE UNIQUE INDEX "MarginMaster_fromBranchId_toBranchId_categoryId_key" ON "MarginMaster"("fromBranchId", "toBranchId", "categoryId");

ALTER TABLE "MarginMaster" ADD CONSTRAINT "MarginMaster_fromBranchId_fkey" FOREIGN KEY ("fromBranchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "MarginMaster" ADD CONSTRAINT "MarginMaster_toBranchId_fkey" FOREIGN KEY ("toBranchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AlterTable
ALTER TABLE "OnlineSaleItem" ADD COLUMN "metalMarginPercentage" DECIMAL(10,2);
ALTER TABLE "OnlineSaleItem" ADD COLUMN "metalMarginAmount" DECIMAL(15,2);
ALTER TABLE "OnlineSaleItem" ADD COLUMN "stoneMarginPercentage" DECIMAL(10,2);
ALTER TABLE "OnlineSaleItem" ADD COLUMN "stoneMarginAmount" DECIMAL(15,2);

-- CreateTable
CREATE TABLE "StoneMarginMaster" (
    "id" SERIAL NOT NULL,
    "fromBranchId" INTEGER NOT NULL,
    "toBranchId" INTEGER NOT NULL,
    "stoneId" INTEGER NOT NULL,
    "marginPercentage" DECIMAL(10,2) NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StoneMarginMaster_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "StoneMarginMaster_fromBranchId_toBranchId_stoneId_key" ON "StoneMarginMaster"("fromBranchId", "toBranchId", "stoneId");

-- AddForeignKey
ALTER TABLE "StoneMarginMaster" ADD CONSTRAINT "StoneMarginMaster_fromBranchId_fkey" FOREIGN KEY ("fromBranchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "StoneMarginMaster" ADD CONSTRAINT "StoneMarginMaster_toBranchId_fkey" FOREIGN KEY ("toBranchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "StoneMarginMaster" ADD CONSTRAINT "StoneMarginMaster_stoneId_fkey" FOREIGN KEY ("stoneId") REFERENCES "StoneMaster"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
