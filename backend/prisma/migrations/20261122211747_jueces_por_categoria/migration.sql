-- CreateTable
CREATE TABLE "jueces_categoria" (
    "id" TEXT NOT NULL,
    "juezId" TEXT NOT NULL,
    "categoriaId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "jueces_categoria_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "jueces_categoria_juezId_categoriaId_key" ON "jueces_categoria"("juezId", "categoriaId");

-- AddForeignKey
ALTER TABLE "jueces_categoria" ADD CONSTRAINT "jueces_categoria_juezId_fkey" FOREIGN KEY ("juezId") REFERENCES "admin_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "jueces_categoria" ADD CONSTRAINT "jueces_categoria_categoriaId_fkey" FOREIGN KEY ("categoriaId") REFERENCES "categorias_evento"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
