-- AlterTable
ALTER TABLE "eventos" ADD COLUMN     "heroBullets" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "heroImagenUrl" TEXT,
ADD COLUMN     "heroTitulo" TEXT;
