-- AlterTable
ALTER TABLE "OnlineSaleItem" ADD COLUMN     "marginAmount" DECIMAL(15,2),
ADD COLUMN     "marginPercentage" DECIMAL(10,2);

-- CreateTable
CREATE TABLE "MarginMaster" (
    "id" SERIAL NOT NULL,
    "branchId" INTEGER NOT NULL,
    "categoryId" INTEGER NOT NULL,
    "marginPercentage" DECIMAL(10,2) NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MarginMaster_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "MarginMaster_branchId_categoryId_key" ON "MarginMaster"("branchId", "categoryId");

-- AddForeignKey
ALTER TABLE "MarginMaster" ADD CONSTRAINT "MarginMaster_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MarginMaster" ADD CONSTRAINT "MarginMaster_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
