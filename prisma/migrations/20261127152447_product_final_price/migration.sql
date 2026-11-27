-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "finalPrice" DECIMAL(12,2) NOT NULL DEFAULT 0;

-- CreateIndex
CREATE INDEX "Product_finalPrice_idx" ON "Product"("finalPrice");

-- Keep "finalPrice" (what customers pay) consistent on every write path: sync, admin edits, raw bulk updates.
CREATE OR REPLACE FUNCTION nexora_product_final_price() RETURNS trigger AS $$
BEGIN
  NEW."finalPrice" := ROUND(NEW."price" * (100 - LEAST(GREATEST(NEW."discountPercent", 0), 95)) / 100, 2);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS product_final_price ON "Product";
CREATE TRIGGER product_final_price
  BEFORE INSERT OR UPDATE OF "price", "discountPercent" ON "Product"
  FOR EACH ROW EXECUTE FUNCTION nexora_product_final_price();

-- Backfill
UPDATE "Product" SET "finalPrice" = ROUND("price" * (100 - LEAST(GREATEST("discountPercent", 0), 95)) / 100, 2);
