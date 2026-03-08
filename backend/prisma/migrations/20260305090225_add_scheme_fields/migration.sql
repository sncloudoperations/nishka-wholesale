-- AlterTable
ALTER TABLE "SchemeMaster" ADD COLUMN     "appNumberPrefix" TEXT,
ADD COLUMN     "appNumberStarting" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "emiReceiptPrefix" TEXT,
ADD COLUMN     "emiReceiptStarting" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "includeFYInAppNumber" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "includeFYInEMIReceipt" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "SchemeRegistration" ADD COLUMN     "bankAccountNo" TEXT,
ADD COLUMN     "bankBranch" TEXT,
ADD COLUMN     "bankIfsc" TEXT,
ADD COLUMN     "bankName" TEXT,
ADD COLUMN     "guardianName" TEXT,
ADD COLUMN     "guardianRelation" TEXT,
ADD COLUMN     "idProofNumber" TEXT,
ADD COLUMN     "idProofType" TEXT,
ADD COLUMN     "idProofUrl" TEXT,
ADD COLUMN     "isMinor" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "nomineeName" TEXT,
ADD COLUMN     "nomineePhone" TEXT,
ADD COLUMN     "nomineeRelation" TEXT;
