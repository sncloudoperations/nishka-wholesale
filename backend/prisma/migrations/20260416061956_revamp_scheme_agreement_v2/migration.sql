/*
  Warnings:

  - You are about to drop the column `bonusCalculationLogic` on the `SchemeAgreement` table. All the data in the column will be lost.
  - You are about to drop the column `bonusType` on the `SchemeAgreement` table. All the data in the column will be lost.
  - You are about to drop the column `bonusValue` on the `SchemeAgreement` table. All the data in the column will be lost.
  - You are about to drop the column `diamondBonusPercent` on the `SchemeAgreement` table. All the data in the column will be lost.
  - You are about to drop the column `fullVA` on the `SchemeAgreement` table. All the data in the column will be lost.
  - You are about to drop the column `installmentCount` on the `SchemeAgreement` table. All the data in the column will be lost.
  - You are about to drop the column `installmentDuration` on the `SchemeAgreement` table. All the data in the column will be lost.
  - You are about to drop the column `installmentDurationUnit` on the `SchemeAgreement` table. All the data in the column will be lost.
  - You are about to drop the column `minimumCompletionDays` on the `SchemeAgreement` table. All the data in the column will be lost.
  - You are about to drop the column `minimumInstallments` on the `SchemeAgreement` table. All the data in the column will be lost.
  - You are about to drop the column `requireFullDuration` on the `SchemeAgreement` table. All the data in the column will be lost.
  - You are about to drop the column `weightBookingApplicable` on the `SchemeAgreement` table. All the data in the column will be lost.
  - You are about to drop the column `agreementId` on the `SchemeMaster` table. All the data in the column will be lost.
  - Added the required column `schemeId` to the `SchemeAgreement` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE "SchemeMaster" DROP CONSTRAINT "SchemeMaster_agreementId_fkey";

-- DropIndex
DROP INDEX "SchemeMaster_agreementId_idx";

-- AlterTable
ALTER TABLE "SchemeAgreement" DROP COLUMN "bonusCalculationLogic",
DROP COLUMN "bonusType",
DROP COLUMN "bonusValue",
DROP COLUMN "diamondBonusPercent",
DROP COLUMN "fullVA",
DROP COLUMN "installmentCount",
DROP COLUMN "installmentDuration",
DROP COLUMN "installmentDurationUnit",
DROP COLUMN "minimumCompletionDays",
DROP COLUMN "minimumInstallments",
DROP COLUMN "requireFullDuration",
DROP COLUMN "weightBookingApplicable",
ADD COLUMN     "schemeId" INTEGER NOT NULL;

-- AlterTable
ALTER TABLE "SchemeMaster" DROP COLUMN "agreementId";

-- CreateTable
CREATE TABLE "SchemeAgreementRule" (
    "id" SERIAL NOT NULL,
    "agreementId" INTEGER NOT NULL,
    "installments" INTEGER NOT NULL,
    "days" INTEGER NOT NULL DEFAULT 0,
    "bonusType" TEXT NOT NULL,
    "bonusValue" DECIMAL(15,2) NOT NULL,
    "note" TEXT,

    CONSTRAINT "SchemeAgreementRule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "_CategoryToSchemeAgreement" (
    "A" INTEGER NOT NULL,
    "B" INTEGER NOT NULL,

    CONSTRAINT "_CategoryToSchemeAgreement_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE INDEX "_CategoryToSchemeAgreement_B_index" ON "_CategoryToSchemeAgreement"("B");

-- AddForeignKey
ALTER TABLE "SchemeAgreement" ADD CONSTRAINT "SchemeAgreement_schemeId_fkey" FOREIGN KEY ("schemeId") REFERENCES "SchemeMaster"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SchemeAgreementRule" ADD CONSTRAINT "SchemeAgreementRule_agreementId_fkey" FOREIGN KEY ("agreementId") REFERENCES "SchemeAgreement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_CategoryToSchemeAgreement" ADD CONSTRAINT "_CategoryToSchemeAgreement_A_fkey" FOREIGN KEY ("A") REFERENCES "Category"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_CategoryToSchemeAgreement" ADD CONSTRAINT "_CategoryToSchemeAgreement_B_fkey" FOREIGN KEY ("B") REFERENCES "SchemeAgreement"("id") ON DELETE CASCADE ON UPDATE CASCADE;
