-- CreateEnum
CREATE TYPE "TipoParticipacion" AS ENUM ('COMPETIDOR', 'PUBLICO');

-- AlterTable
ALTER TABLE "categorias_evento" ADD COLUMN     "esOpenStyle" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "tipoParticipacion" "TipoParticipacion" NOT NULL DEFAULT 'COMPETIDOR';

-- AlterTable
ALTER TABLE "registrations" ADD COLUMN     "paqueteId" TEXT,
ALTER COLUMN "paqueteBase" DROP NOT NULL;

-- CreateTable
CREATE TABLE "paquetes_evento" (
    "id" TEXT NOT NULL,
    "eventoId" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "descripcion" TEXT NOT NULL,
    "tipoParticipacion" "TipoParticipacion" NOT NULL,
    "precioMXNCentavos" INTEGER NOT NULL,
    "incluyeWorkshops" BOOLEAN NOT NULL DEFAULT false,
    "esSoloWorkshops" BOOLEAN NOT NULL DEFAULT false,
    "elegiblePreventa" BOOLEAN NOT NULL DEFAULT false,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "activo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "paquetes_evento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "workshops_evento" (
    "id" TEXT NOT NULL,
    "eventoId" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "numero" INTEGER NOT NULL,
    "nombre" TEXT NOT NULL,
    "instructor" TEXT NOT NULL,
    "precioIndividualMXNCentavos" INTEGER NOT NULL,
    "orden" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "workshops_evento_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "paquetes_evento_eventoId_nombre_key" ON "paquetes_evento"("eventoId", "nombre");

-- CreateIndex
CREATE UNIQUE INDEX "workshops_evento_eventoId_tipo_numero_key" ON "workshops_evento"("eventoId", "tipo", "numero");

-- AddForeignKey
ALTER TABLE "paquetes_evento" ADD CONSTRAINT "paquetes_evento_eventoId_fkey" FOREIGN KEY ("eventoId") REFERENCES "eventos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workshops_evento" ADD CONSTRAINT "workshops_evento_eventoId_fkey" FOREIGN KEY ("eventoId") REFERENCES "eventos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registrations" ADD CONSTRAINT "registrations_paqueteId_fkey" FOREIGN KEY ("paqueteId") REFERENCES "paquetes_evento"("id") ON DELETE SET NULL ON UPDATE CASCADE;

