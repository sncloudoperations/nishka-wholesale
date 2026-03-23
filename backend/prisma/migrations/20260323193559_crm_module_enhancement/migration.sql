-- AlterTable
ALTER TABLE "CRMTask" ADD COLUMN     "customerId" INTEGER,
ADD COLUMN     "reminderDate" TIMESTAMP(3),
ADD COLUMN     "visitId" INTEGER;

-- AlterTable
ALTER TABLE "Customer" ADD COLUMN     "PanLink" TEXT,
ADD COLUMN     "alternatePhone" TEXT,
ADD COLUMN     "customerType" TEXT DEFAULT 'regular',
ADD COLUMN     "preferredCategory" TEXT,
ADD COLUMN     "whatsappNumber" TEXT;

-- AlterTable
ALTER TABLE "Lead" ADD COLUMN     "followUpDate" TIMESTAMP(3),
ADD COLUMN     "priority" TEXT DEFAULT 'MEDIUM';

-- CreateTable
CREATE TABLE "CRMVisit" (
    "id" SERIAL NOT NULL,
    "customerId" INTEGER,
    "visitorName" TEXT,
    "visitorPhone" TEXT,
    "purpose" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "notes" TEXT,
    "assignedTo" INTEGER,
    "branchId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CRMVisit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CRMInteraction" (
    "id" SERIAL NOT NULL,
    "customerId" INTEGER NOT NULL,
    "leadId" INTEGER,
    "dealId" INTEGER,
    "type" TEXT NOT NULL,
    "notes" TEXT,
    "staffId" INTEGER NOT NULL,
    "branchId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CRMInteraction_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CRMVisit_customerId_idx" ON "CRMVisit"("customerId");

-- CreateIndex
CREATE INDEX "CRMVisit_branchId_idx" ON "CRMVisit"("branchId");

-- CreateIndex
CREATE INDEX "CRMInteraction_customerId_idx" ON "CRMInteraction"("customerId");

-- CreateIndex
CREATE INDEX "CRMInteraction_branchId_idx" ON "CRMInteraction"("branchId");

-- AddForeignKey
ALTER TABLE "CRMTask" ADD CONSTRAINT "CRMTask_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CRMTask" ADD CONSTRAINT "CRMTask_visitId_fkey" FOREIGN KEY ("visitId") REFERENCES "CRMVisit"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CRMVisit" ADD CONSTRAINT "CRMVisit_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CRMVisit" ADD CONSTRAINT "CRMVisit_assignedTo_fkey" FOREIGN KEY ("assignedTo") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CRMVisit" ADD CONSTRAINT "CRMVisit_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CRMInteraction" ADD CONSTRAINT "CRMInteraction_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CRMInteraction" ADD CONSTRAINT "CRMInteraction_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CRMInteraction" ADD CONSTRAINT "CRMInteraction_dealId_fkey" FOREIGN KEY ("dealId") REFERENCES "Deal"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CRMInteraction" ADD CONSTRAINT "CRMInteraction_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CRMInteraction" ADD CONSTRAINT "CRMInteraction_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
