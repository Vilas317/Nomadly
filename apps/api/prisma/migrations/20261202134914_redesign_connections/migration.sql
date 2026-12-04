/*
  Warnings:

  - You are about to drop the column `receiverId` on the `Connection` table. All the data in the column will be lost.
  - You are about to drop the column `senderId` on the `Connection` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[userAId,userBId]` on the table `Connection` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `requestedById` to the `Connection` table without a default value. This is not possible if the table is not empty.
  - Added the required column `userAId` to the `Connection` table without a default value. This is not possible if the table is not empty.
  - Added the required column `userBId` to the `Connection` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE "Connection" DROP CONSTRAINT "Connection_receiverId_fkey";

-- DropForeignKey
ALTER TABLE "Connection" DROP CONSTRAINT "Connection_senderId_fkey";

-- DropIndex
DROP INDEX "Connection_receiverId_status_idx";

-- DropIndex
DROP INDEX "Connection_senderId_receiverId_key";

-- AlterTable
ALTER TABLE "Connection" DROP COLUMN "receiverId",
DROP COLUMN "senderId",
ADD COLUMN     "requestedById" TEXT NOT NULL,
ADD COLUMN     "respondedAt" TIMESTAMP(3),
ADD COLUMN     "userAId" TEXT NOT NULL,
ADD COLUMN     "userBId" TEXT NOT NULL;

-- CreateIndex
CREATE INDEX "Connection_userAId_status_idx" ON "Connection"("userAId", "status");

-- CreateIndex
CREATE INDEX "Connection_userBId_status_idx" ON "Connection"("userBId", "status");

-- CreateIndex
CREATE INDEX "Connection_requestedById_status_idx" ON "Connection"("requestedById", "status");

-- CreateIndex
CREATE UNIQUE INDEX "Connection_userAId_userBId_key" ON "Connection"("userAId", "userBId");

-- AddForeignKey
ALTER TABLE "Connection" ADD CONSTRAINT "Connection_userAId_fkey" FOREIGN KEY ("userAId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Connection" ADD CONSTRAINT "Connection_userBId_fkey" FOREIGN KEY ("userBId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
