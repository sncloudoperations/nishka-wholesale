/*
  Warnings:

  - You are about to drop the column `purity` on the `MeltingVoucherItem` table. All the data in the column will be lost.
  - You are about to drop the column `purity` on the `ProductionIssueItem` table. All the data in the column will be lost.
  - You are about to drop the column `purity` on the `ProductionReceiptItem` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "MeltingVoucherItem" DROP COLUMN "purity",
ADD COLUMN     "baseTouch" TEXT;

-- AlterTable
ALTER TABLE "ProductionIssueItem" DROP COLUMN "purity",
ADD COLUMN     "baseTouch" TEXT;

-- AlterTable
ALTER TABLE "ProductionReceiptItem" DROP COLUMN "purity",
ADD COLUMN     "baseTouch" TEXT;
