-- AlterTable
ALTER TABLE "BranchLedgerBalance" ADD COLUMN     "openingGrossWeight" DECIMAL(15,3) NOT NULL DEFAULT 0,
ADD COLUMN     "openingNetWeight" DECIMAL(15,3) NOT NULL DEFAULT 0,
ADD COLUMN     "openingPureWeight" DECIMAL(15,3) NOT NULL DEFAULT 0,
ADD COLUMN     "openingStoneWeight" DECIMAL(15,3) NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "Ledger" ADD COLUMN     "openingGrossWeight" DECIMAL(15,3) NOT NULL DEFAULT 0,
ADD COLUMN     "openingNetWeight" DECIMAL(15,3) NOT NULL DEFAULT 0,
ADD COLUMN     "openingPureWeight" DECIMAL(15,3) NOT NULL DEFAULT 0,
ADD COLUMN     "openingStoneWeight" DECIMAL(15,3) NOT NULL DEFAULT 0;
