-- AlterTable
ALTER TABLE "enfrentamientos" ADD COLUMN     "pausaAcumuladaMs" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "pausadoEn" TIMESTAMP(3);
