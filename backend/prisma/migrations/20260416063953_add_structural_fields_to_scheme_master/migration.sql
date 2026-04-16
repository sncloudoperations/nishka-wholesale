-- AlterTable
ALTER TABLE "SchemeMaster" ADD COLUMN     "installmentDuration" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "installmentDurationUnit" TEXT NOT NULL DEFAULT 'MONTHS';
