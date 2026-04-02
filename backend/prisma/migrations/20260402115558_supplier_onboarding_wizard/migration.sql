-- AlterTable
ALTER TABLE "Supplier" ADD COLUMN     "approvalNote" TEXT,
ADD COLUMN     "approvalStatus" TEXT NOT NULL DEFAULT 'Pending',
ADD COLUMN     "assignedTo" INTEGER,
ADD COLUMN     "city" TEXT,
ADD COLUMN     "gstCertificate" TEXT,
ADD COLUMN     "idProof" TEXT,
ADD COLUMN     "isActive" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "panCard" TEXT,
ADD COLUMN     "pincode" TEXT;

-- AddForeignKey
ALTER TABLE "Supplier" ADD CONSTRAINT "Supplier_assignedTo_fkey" FOREIGN KEY ("assignedTo") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
