/*
  Warnings:

  - You are about to drop the column `returnDate` on the `SalesReturn` table. All the data in the column will be lost.
  - Made the column `customerId` on table `SalesReturn` required. This step will fail if there are existing NULL values in that column.

*/
-- DropForeignKey
ALTER TABLE "SalesReturn" DROP CONSTRAINT "SalesReturn_createdById_fkey";

-- DropForeignKey
ALTER TABLE "SalesReturn" DROP CONSTRAINT "SalesReturn_customerId_fkey";

-- AlterTable
ALTER TABLE "SalesReturn" DROP COLUMN "returnDate",
ALTER COLUMN "customerId" SET NOT NULL,
ALTER COLUMN "totalAmount" SET DATA TYPE DECIMAL(15,2),
ALTER COLUMN "taxAmount" SET DATA TYPE DECIMAL(15,2),
ALTER COLUMN "discountAmount" SET DEFAULT 0,
ALTER COLUMN "discountAmount" SET DATA TYPE DECIMAL(15,2),
ALTER COLUMN "subTotal" SET DATA TYPE DECIMAL(15,2),
ALTER COLUMN "createdById" DROP NOT NULL;

-- AlterTable
ALTER TABLE "SalesReturnItem" ALTER COLUMN "originalRate" SET DATA TYPE DECIMAL(15,2),
ALTER COLUMN "discountShare" SET DATA TYPE DECIMAL(15,2),
ALTER COLUMN "effectiveRate" SET DATA TYPE DECIMAL(15,2),
ALTER COLUMN "taxAmount" SET DATA TYPE DECIMAL(15,2),
ALTER COLUMN "total" SET DATA TYPE DECIMAL(15,2);

-- AddForeignKey
ALTER TABLE "SalesReturn" ADD CONSTRAINT "SalesReturn_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SalesReturn" ADD CONSTRAINT "SalesReturn_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
