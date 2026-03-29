-- AlterTable
ALTER TABLE "EmployeeProfile" ADD COLUMN     "approvalManagerId" INTEGER;

-- AddForeignKey
ALTER TABLE "EmployeeProfile" ADD CONSTRAINT "EmployeeProfile_approvalManagerId_fkey" FOREIGN KEY ("approvalManagerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
