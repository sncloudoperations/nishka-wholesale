-- AlterTable
ALTER TABLE "BarcodeMaster" ADD COLUMN     "certificationCharge" DECIMAL(10,2) DEFAULT 0,
ADD COLUMN     "grandTotal" DECIMAL(15,2) DEFAULT 0,
ADD COLUMN     "hmCharge" DECIMAL(10,2) DEFAULT 0;
