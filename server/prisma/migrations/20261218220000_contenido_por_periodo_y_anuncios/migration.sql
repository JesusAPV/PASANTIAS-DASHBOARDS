-- Notas, textos editoriales y ubicaciones pasan a ser por período (mes).
-- Los registros existentes provienen del dashboard de agosto 2026.

-- DropIndex
DROP INDEX "notas_marca_fk_clave_key";

-- DropIndex
DROP INDEX "textos_editoriales_marca_fk_clave_key";

-- DropIndex
DROP INDEX "ubicaciones_marca_fk_tipo_nombre_key";

-- AlterTable
ALTER TABLE "metricas_cuenta" ADD COLUMN     "visualizaciones_posts" INTEGER,
ADD COLUMN     "visualizaciones_totales" INTEGER;

-- AlterTable
ALTER TABLE "notas" ADD COLUMN     "periodo" DATE NOT NULL DEFAULT '2026-08-01';
ALTER TABLE "notas" ALTER COLUMN "periodo" DROP DEFAULT;

-- AlterTable
ALTER TABLE "textos_editoriales" ADD COLUMN     "periodo" DATE NOT NULL DEFAULT '2026-08-01';
ALTER TABLE "textos_editoriales" ALTER COLUMN "periodo" DROP DEFAULT;

-- AlterTable
ALTER TABLE "ubicaciones" ADD COLUMN     "periodo" DATE NOT NULL DEFAULT '2026-08-01';
ALTER TABLE "ubicaciones" ALTER COLUMN "periodo" DROP DEFAULT;

-- CreateTable
CREATE TABLE "anuncios" (
    "id" UUID NOT NULL,
    "marca_fk" UUID NOT NULL,
    "fecha" DATE NOT NULL,
    "imagen_url" TEXT,
    "metricas" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "anuncios_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "anuncios_marca_fk_fecha_idx" ON "anuncios"("marca_fk", "fecha");

-- CreateIndex
CREATE UNIQUE INDEX "notas_marca_fk_periodo_clave_key" ON "notas"("marca_fk", "periodo", "clave");

-- CreateIndex
CREATE UNIQUE INDEX "textos_editoriales_marca_fk_periodo_clave_key" ON "textos_editoriales"("marca_fk", "periodo", "clave");

-- CreateIndex
CREATE UNIQUE INDEX "ubicaciones_marca_fk_periodo_tipo_nombre_key" ON "ubicaciones"("marca_fk", "periodo", "tipo", "nombre");

-- AddForeignKey
ALTER TABLE "anuncios" ADD CONSTRAINT "anuncios_marca_fk_fkey" FOREIGN KEY ("marca_fk") REFERENCES "marcas"("id") ON DELETE CASCADE ON UPDATE CASCADE;
