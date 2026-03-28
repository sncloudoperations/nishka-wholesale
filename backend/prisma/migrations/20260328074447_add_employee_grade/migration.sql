-- AlterTable
ALTER TABLE "EmployeeProfile" ADD COLUMN     "experienceYears" DOUBLE PRECISION DEFAULT 0,
ADD COLUMN     "grade" INTEGER;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "isBusy" BOOLEAN NOT NULL DEFAULT false;
