/*
  Warnings:

  - You are about to drop the `comunicaciones` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "comunicaciones" DROP CONSTRAINT "comunicaciones_marca_fk_fkey";

-- DropTable
DROP TABLE "comunicaciones";
