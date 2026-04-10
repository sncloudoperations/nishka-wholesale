-- AlterTable
ALTER TABLE "OnlineSale" ADD COLUMN     "isReceived" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "visibleInReceive" BOOLEAN NOT NULL DEFAULT false;

-- AddForeignKey
ALTER TABLE "OnlineSaleReceive" ADD CONSTRAINT "OnlineSaleReceive_originalTransferId_fkey" FOREIGN KEY ("originalTransferId") REFERENCES "OnlineSale"("id") ON DELETE SET NULL ON UPDATE CASCADE;
