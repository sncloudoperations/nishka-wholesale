/*
  Warnings:

  - A unique constraint covering the columns `[branchId,voucherNumber]` on the table `ApprovalVoucher` will be added. If there are existing duplicate values, this will fail.

*/
-- DropIndex
DROP INDEX "ApprovalVoucher_voucherNumber_key";

-- CreateIndex
CREATE UNIQUE INDEX "ApprovalVoucher_branchId_voucherNumber_key" ON "ApprovalVoucher"("branchId", "voucherNumber");
