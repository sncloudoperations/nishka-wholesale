-- AlterTable
ALTER TABLE "Purchase" ADD COLUMN     "voucherId" INTEGER;

-- AlterTable
ALTER TABLE "RetailPurchase" ADD COLUMN     "voucherId" INTEGER;

-- AddForeignKey
ALTER TABLE "Purchase" ADD CONSTRAINT "Purchase_voucherId_fkey" FOREIGN KEY ("voucherId") REFERENCES "Voucher"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RetailPurchase" ADD CONSTRAINT "RetailPurchase_voucherId_fkey" FOREIGN KEY ("voucherId") REFERENCES "Voucher"("id") ON DELETE SET NULL ON UPDATE CASCADE;
