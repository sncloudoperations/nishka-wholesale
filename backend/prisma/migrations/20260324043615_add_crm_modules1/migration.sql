-- CreateTable
CREATE TABLE "CRMSegment" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "criteria" JSONB,
    "branchId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CRMSegment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CRMCampaign" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "type" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "scheduledAt" TIMESTAMP(3),
    "segmentId" INTEGER,
    "branchId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CRMCampaign_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CRMReminder" (
    "id" SERIAL NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "dueDate" TIMESTAMP(3) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "customerId" INTEGER,
    "staffId" INTEGER,
    "branchId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CRMReminder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "_CustomerSegments" (
    "A" INTEGER NOT NULL,
    "B" INTEGER NOT NULL,

    CONSTRAINT "_CustomerSegments_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE INDEX "CRMSegment_branchId_idx" ON "CRMSegment"("branchId");

-- CreateIndex
CREATE INDEX "CRMCampaign_branchId_idx" ON "CRMCampaign"("branchId");

-- CreateIndex
CREATE INDEX "CRMCampaign_segmentId_idx" ON "CRMCampaign"("segmentId");

-- CreateIndex
CREATE INDEX "CRMReminder_branchId_idx" ON "CRMReminder"("branchId");

-- CreateIndex
CREATE INDEX "CRMReminder_customerId_idx" ON "CRMReminder"("customerId");

-- CreateIndex
CREATE INDEX "CRMReminder_staffId_idx" ON "CRMReminder"("staffId");

-- CreateIndex
CREATE INDEX "_CustomerSegments_B_index" ON "_CustomerSegments"("B");

-- AddForeignKey
ALTER TABLE "CRMSegment" ADD CONSTRAINT "CRMSegment_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CRMCampaign" ADD CONSTRAINT "CRMCampaign_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CRMCampaign" ADD CONSTRAINT "CRMCampaign_segmentId_fkey" FOREIGN KEY ("segmentId") REFERENCES "CRMSegment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CRMReminder" ADD CONSTRAINT "CRMReminder_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CRMReminder" ADD CONSTRAINT "CRMReminder_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CRMReminder" ADD CONSTRAINT "CRMReminder_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_CustomerSegments" ADD CONSTRAINT "_CustomerSegments_A_fkey" FOREIGN KEY ("A") REFERENCES "CRMSegment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_CustomerSegments" ADD CONSTRAINT "_CustomerSegments_B_fkey" FOREIGN KEY ("B") REFERENCES "Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
