-- CreateEnum
CREATE TYPE "EstatusEvento" AS ENUM ('BORRADOR', 'ACTIVO', 'FINALIZADO', 'ARCHIVADO');

-- AlterTable
ALTER TABLE "admin_users" ADD COLUMN     "eventoId" TEXT;

-- AlterTable
ALTER TABLE "enfrentamientos" ADD COLUMN     "categoriaId" TEXT,
ADD COLUMN     "eventoId" TEXT;

-- AlterTable
ALTER TABLE "escenarios" ADD COLUMN     "eventoId" TEXT;

-- AlterTable
ALTER TABLE "pantalla_estado" ADD COLUMN     "eventoId" TEXT;

-- AlterTable
ALTER TABLE "registrations" ADD COLUMN     "categoriaId" TEXT,
ADD COLUMN     "eventoId" TEXT;

-- CreateTable
CREATE TABLE "eventos" (
    "id" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "estatus" "EstatusEvento" NOT NULL DEFAULT 'BORRADOR',
    "fechaInicio" TIMESTAMP(3) NOT NULL,
    "fechaFin" TIMESTAMP(3) NOT NULL,
    "ubicacion" TEXT,
    "modoPrueba" BOOLEAN NOT NULL DEFAULT false,
    "preventaFechaInicio" TIMESTAMP(3),
    "preventaFechaFin" TIMESTAMP(3),
    "preventaCupoMaximo" INTEGER,
    "preventaPorcentajeDescuento" DOUBLE PRECISION,
    "precioWorkshopBundle3MXNCentavos" INTEGER,
    "precioOpenStyleAddonMXNCentavos" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "eventos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "categorias_evento" (
    "id" TEXT NOT NULL,
    "eventoId" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "comentario" TEXT,
    "minEdad" INTEGER,
    "maxEdad" INTEGER,
    "sexoPermitido" "Sexo"[],
    "usaPreseleccion" BOOLEAN NOT NULL DEFAULT true,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "estatus" "EstatusCompetencia" NOT NULL DEFAULT 'NO_INICIADA',
    "totalRondas" INTEGER,
    "preseleccionDosRondas" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "categorias_evento_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "eventos_slug_key" ON "eventos"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "categorias_evento_eventoId_nombre_key" ON "categorias_evento"("eventoId", "nombre");

-- CreateIndex
CREATE UNIQUE INDEX "pantalla_estado_eventoId_key" ON "pantalla_estado"("eventoId");

-- AddForeignKey
ALTER TABLE "categorias_evento" ADD CONSTRAINT "categorias_evento_eventoId_fkey" FOREIGN KEY ("eventoId") REFERENCES "eventos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admin_users" ADD CONSTRAINT "admin_users_eventoId_fkey" FOREIGN KEY ("eventoId") REFERENCES "eventos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "escenarios" ADD CONSTRAINT "escenarios_eventoId_fkey" FOREIGN KEY ("eventoId") REFERENCES "eventos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enfrentamientos" ADD CONSTRAINT "enfrentamientos_categoriaId_fkey" FOREIGN KEY ("categoriaId") REFERENCES "categorias_evento"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enfrentamientos" ADD CONSTRAINT "enfrentamientos_eventoId_fkey" FOREIGN KEY ("eventoId") REFERENCES "eventos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pantalla_estado" ADD CONSTRAINT "pantalla_estado_eventoId_fkey" FOREIGN KEY ("eventoId") REFERENCES "eventos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registrations" ADD CONSTRAINT "registrations_categoriaId_fkey" FOREIGN KEY ("categoriaId") REFERENCES "categorias_evento"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registrations" ADD CONSTRAINT "registrations_eventoId_fkey" FOREIGN KEY ("eventoId") REFERENCES "eventos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

