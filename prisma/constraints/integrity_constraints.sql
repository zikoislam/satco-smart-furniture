-- -------------------------------------------------------------
-- Integrity constraints that Prisma cannot express in schema.prisma
-- (Prisma ignores CHECK and EXCLUDE constraints; it will not report
--  them as drift, so they are safe to keep.)
--
-- Generated and tested against PostgreSQL 16, 2026-11-29.
-- Idempotent: safe to re-run.
-- -------------------------------------------------------------

-- Requires btree_gist for the tstzrange exclusion below.
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- -------------------------------------------------------------
-- 1. BranchStock: item_key must match item_type + populated FK
--    Rationale: PostgreSQL treats NULLs as distinct in unique
--    indexes, so @@unique([branchId, itemKey]) is only trustworthy
--    if itemKey is guaranteed consistent and a source id exists.
-- -------------------------------------------------------------

ALTER TABLE "branch_stocks"
  DROP CONSTRAINT IF EXISTS "branch_stocks_item_type_matches_source";
ALTER TABLE "branch_stocks"
  ADD CONSTRAINT "branch_stocks_item_type_matches_source" CHECK (
       (item_type = 'MATERIAL_SHEET' AND material_sheet_id IS NOT NULL)
    OR (item_type = 'HARDWARE'       AND hardware_item_id  IS NOT NULL)
    OR (item_type = 'EDGE_BANDING'   AND edge_banding_id   IS NOT NULL)
    OR (item_type = 'COLOUR_SWATCH'  AND colour_swatch_id  IS NOT NULL)
  );

ALTER TABLE "branch_stocks"
  DROP CONSTRAINT IF EXISTS "branch_stocks_item_key_matches_source";
ALTER TABLE "branch_stocks"
  ADD CONSTRAINT "branch_stocks_item_key_matches_source" CHECK (
    item_key = item_type || ':' ||
      coalesce(material_sheet_id, hardware_item_id, edge_banding_id, colour_swatch_id)::text
  );

-- -------------------------------------------------------------
-- 2. PriceTier: no overlapping effective windows per
--    (channel, item) — BR-PRC-009 enforced in the database,
--    not only in the service layer.
--
--    PriceTier has four nullable item columns, so a single
--    exclusion constraint cannot cover them. item_key is the
--    discriminator used instead (it is also in schema.prisma).
-- -------------------------------------------------------------

ALTER TABLE "price_tiers"
  ADD COLUMN IF NOT EXISTS "item_key" VARCHAR(120);

-- Backfill existing rows (no-op on an empty table).
UPDATE "price_tiers"
SET "item_key" = coalesce(
      'MATERIAL_SHEET:' || material_sheet_id::text,
      'HARDWARE:'       || hardware_item_id::text,
      'EDGE_BANDING:'   || edge_banding_id::text,
      'COLOUR_SWATCH:'  || colour_swatch_id::text
    )
WHERE "item_key" IS NULL;

ALTER TABLE "price_tiers" ALTER COLUMN "item_key" SET NOT NULL;

ALTER TABLE "price_tiers"
  DROP CONSTRAINT IF EXISTS "price_tiers_item_key_matches_source";
ALTER TABLE "price_tiers"
  ADD CONSTRAINT "price_tiers_item_key_matches_source" CHECK (
    "item_key" = CASE
      WHEN material_sheet_id IS NOT NULL THEN 'MATERIAL_SHEET:' || material_sheet_id::text
      WHEN hardware_item_id  IS NOT NULL THEN 'HARDWARE:'       || hardware_item_id::text
      WHEN edge_banding_id   IS NOT NULL THEN 'EDGE_BANDING:'   || edge_banding_id::text
      WHEN colour_swatch_id  IS NOT NULL THEN 'COLOUR_SWATCH:'  || colour_swatch_id::text
      ELSE NULL
    END
  );

ALTER TABLE "price_tiers"
  DROP CONSTRAINT IF EXISTS "price_tiers_effective_range_valid";
ALTER TABLE "price_tiers"
  ADD CONSTRAINT "price_tiers_effective_range_valid" CHECK (
    effective_to IS NULL OR effective_to > effective_from
  );

ALTER TABLE "price_tiers"
  DROP CONSTRAINT IF EXISTS "price_tiers_no_overlapping_windows";
ALTER TABLE "price_tiers"
  ADD CONSTRAINT "price_tiers_no_overlapping_windows" EXCLUDE USING gist (
    channel WITH =,
    item_key WITH =,
    min_quantity WITH =,
    tstzrange(effective_from, effective_to, '[)') WITH &&
  );
