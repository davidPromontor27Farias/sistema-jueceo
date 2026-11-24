-- DropIndex
DROP INDEX "registrations_correo_esPrueba_key";

-- AlterTable
ALTER TABLE "eventos" DROP COLUMN "modoPrueba";

-- AlterTable
ALTER TABLE "registrations" DROP COLUMN "esPrueba";

-- DropTable
DROP TABLE "configuracion_evento";

-- CreateIndex
CREATE UNIQUE INDEX "registrations_correo_key" ON "registrations"("correo");
