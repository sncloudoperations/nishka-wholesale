-- AlterTable
ALTER TABLE "Customer" ADD COLUMN     "accountManagerId" INTEGER,
ADD COLUMN     "lastInteraction" TIMESTAMP(3),
ADD COLUMN     "notes" TEXT;

-- AddForeignKey
ALTER TABLE "Customer" ADD CONSTRAINT "Customer_accountManagerId_fkey" FOREIGN KEY ("accountManagerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
