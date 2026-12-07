-- CreateEnum
CREATE TYPE "EstatusCuotaAnticipo" AS ENUM ('PENDIENTE', 'PAGADO');

-- CreateEnum
CREATE TYPE "MetodoPagoCuota" AS ENUM ('STRIPE', 'MANUAL');

-- AlterTable
ALTER TABLE "categorias_evento" ADD COLUMN     "permiteAnticipo" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "registrations" ADD COLUMN     "esAnticipo" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "cuotas_anticipo" (
    "id" TEXT NOT NULL,
    "registrationId" TEXT NOT NULL,
    "numero" INTEGER NOT NULL,
    "montoMXNCentavos" INTEGER NOT NULL,
    "estatus" "EstatusCuotaAnticipo" NOT NULL DEFAULT 'PENDIENTE',
    "pagadoEn" TIMESTAMP(3),
    "metodoPago" "MetodoPagoCuota",
    "stripeSessionId" TEXT,
    "stripePaymentIntentId" TEXT,
    "notas" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cuotas_anticipo_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "cuotas_anticipo_stripeSessionId_key" ON "cuotas_anticipo"("stripeSessionId");

-- CreateIndex
CREATE UNIQUE INDEX "cuotas_anticipo_registrationId_numero_key" ON "cuotas_anticipo"("registrationId", "numero");

-- AddForeignKey
ALTER TABLE "cuotas_anticipo" ADD CONSTRAINT "cuotas_anticipo_registrationId_fkey" FOREIGN KEY ("registrationId") REFERENCES "registrations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
