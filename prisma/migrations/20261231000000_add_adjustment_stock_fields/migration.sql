ALTER TABLE "inventory_adjustments"
  ADD COLUMN IF NOT EXISTS "currentStockQuantity" INTEGER,
  ADD COLUMN IF NOT EXISTS "requestedStockQuantity" INTEGER;
