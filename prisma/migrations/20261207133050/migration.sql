/*
  Warnings:

  - You are about to drop the `forecasts` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "forecasts" DROP CONSTRAINT "forecasts_product_id_fkey";

-- DropTable
DROP TABLE "forecasts";

-- CreateTable
CREATE TABLE "Forecasts" (
    "id" TEXT NOT NULL,
    "productId" UUID NOT NULL,
    "tanggalPrediksi" DATE NOT NULL,
    "stokSaatIni" INTEGER NOT NULL,
    "prediksi7Hari" INTEGER NOT NULL,
    "leadTimeHari" INTEGER NOT NULL DEFAULT 1,
    "safetyStock" INTEGER NOT NULL DEFAULT 0,
    "saranRestock" INTEGER NOT NULL,
    "status" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Forecasts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Forecasts_productId_tanggalPrediksi_key" ON "Forecasts"("productId", "tanggalPrediksi");

-- AddForeignKey
ALTER TABLE "Forecasts" ADD CONSTRAINT "Forecasts_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;
