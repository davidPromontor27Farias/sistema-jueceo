-- AlterTable
ALTER TABLE "pantalla_estado" DROP COLUMN "categoriaEnfocada",
ADD COLUMN     "categoriaEnfocadaId" TEXT;

-- AddForeignKey
ALTER TABLE "pantalla_estado" ADD CONSTRAINT "pantalla_estado_categoriaEnfocadaId_fkey" FOREIGN KEY ("categoriaEnfocadaId") REFERENCES "categorias_evento"("id") ON DELETE SET NULL ON UPDATE CASCADE;

