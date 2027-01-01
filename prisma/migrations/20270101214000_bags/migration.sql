CREATE TABLE "Bag" (
  "id" TEXT PRIMARY KEY,
  "beanId" TEXT NOT NULL REFERENCES "Bean"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "grams" INTEGER NOT NULL CHECK ("grams" > 0),
  "priceHaler" INTEGER CHECK ("priceHaler" >= 0),
  "openedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "frozen" BOOLEAN NOT NULL DEFAULT FALSE,
  "archived" BOOLEAN NOT NULL DEFAULT FALSE
);
CREATE INDEX "Bag_beanId_idx" ON "Bag"("beanId");
ALTER TABLE "Recipe" ADD COLUMN "bagId" TEXT REFERENCES "Bag"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX "Recipe_bagId_idx" ON "Recipe"("bagId");
CREATE UNIQUE INDEX "Bag_id_beanId_key" ON "Bag"("id", "beanId");
ALTER TABLE "Recipe" ADD CONSTRAINT "Recipe_bag_same_bean"
  FOREIGN KEY ("bagId", "beanId") REFERENCES "Bag"("id", "beanId")
  DEFERRABLE INITIALLY DEFERRED;
