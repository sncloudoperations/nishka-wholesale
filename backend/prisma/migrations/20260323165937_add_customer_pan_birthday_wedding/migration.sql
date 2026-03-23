-- AlterTable
ALTER TABLE "Customer" ADD COLUMN     "birthday" TIMESTAMP(3),
ADD COLUMN     "panNumber" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "weddingDate" TIMESTAMP(3);
