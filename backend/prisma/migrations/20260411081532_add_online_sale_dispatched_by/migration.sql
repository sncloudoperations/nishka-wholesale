-- AlterTable
ALTER TABLE "OnlineSale" ADD COLUMN     "dispatchedById" INTEGER;

-- AddForeignKey
ALTER TABLE "OnlineSale" ADD CONSTRAINT "OnlineSale_dispatchedById_fkey" FOREIGN KEY ("dispatchedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
