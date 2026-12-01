-- CreateEnum
CREATE TYPE "BranchType" AS ENUM ('SHOWROOM', 'FACTORY', 'WAREHOUSE', 'DISTRIBUTION_CENTER', 'SALES_OFFICE');

-- CreateEnum
CREATE TYPE "BranchStockItemType" AS ENUM ('MATERIAL_SHEET', 'HARDWARE', 'EDGE_BANDING', 'COLOUR_SWATCH');

-- CreateEnum
CREATE TYPE "StockTransferStatus" AS ENUM ('DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'IN_TRANSIT', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ColourCatalogueFamily" AS ENUM ('ETCO', 'FIVE_PLUS', 'SEVEN_PLUS', 'W_SERIES', 'PARTNER_BRAND');

-- CreateEnum
CREATE TYPE "FinishType" AS ENUM ('GLOSS', 'MATTE', 'TEXTURED', 'NATURAL_WOOD', 'STONE_EFFECT', 'SOLID');

-- CreateEnum
CREATE TYPE "SampleApprovalStatus" AS ENUM ('REQUESTED', 'SAMPLE_DISPATCHED', 'CUSTOMER_APPROVED', 'CUSTOMER_REJECTED', 'EXPIRED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "PurchaseOrderStatus" AS ENUM ('DRAFT', 'SENT_TO_SUPPLIER', 'CONFIRMED', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CLOSED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ShipmentStatus" AS ENUM ('PLANNED', 'BOOKED', 'IN_TRANSIT', 'CUSTOMS_CLEARANCE', 'ARRIVED_AT_PORT', 'RECEIVED_IN_WAREHOUSE', 'CLOSED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ShipmentCostType" AS ENUM ('FREIGHT', 'INSURANCE', 'CUSTOMS_DUTY', 'CLEARANCE_FEES', 'INLAND_TRANSPORT', 'PORT_CHARGES', 'INSPECTION', 'BANK_CHARGES', 'OTHER');

-- CreateEnum
CREATE TYPE "CostAllocationMethod" AS ENUM ('BY_QUANTITY', 'BY_WEIGHT', 'BY_VOLUME', 'BY_VALUE');

-- CreateEnum
CREATE TYPE "ProcurementItemType" AS ENUM ('MATERIAL_SHEET', 'HARDWARE', 'EDGE_BANDING', 'COLOUR_SWATCH');

-- CreateEnum
CREATE TYPE "PriceChannel" AS ENUM ('RETAIL', 'WHOLESALE', 'PROJECT', 'CONTRACTOR');

-- CreateEnum
CREATE TYPE "PaymentSettlementMethod" AS ENUM ('CHEQUE', 'BANK_TRANSFER', 'CASH', 'MADA', 'APPLE_PAY', 'POS', 'OTHER');

-- CreateEnum
CREATE TYPE "SettlementStatus" AS ENUM ('PENDING', 'DEPOSITED', 'CLEARED', 'BOUNCED', 'CANCELLED', 'REFUNDED');

-- DropIndex
DROP INDEX "stock_balances_company_id_material_sheet_id_key";

-- AlterTable
--
-- BR-BRN-001: stock is branch-owned. Both branches of the ledger gain branch_id,
-- added nullable here and tightened at the END of this script (branches must exist
-- and historical rows must be attributed before SET NOT NULL can succeed).
ALTER TABLE "stock_balances" ADD COLUMN     "branch_id" UUID;

-- AlterTable
ALTER TABLE "stock_movements" ADD COLUMN     "branch_id" UUID;

-- CreateTable
CREATE TABLE "branches" (
    "id" UUID NOT NULL,
    "company_id" UUID NOT NULL,
    "code" VARCHAR(32) NOT NULL,
    "name_ar" VARCHAR(255) NOT NULL,
    "name_en" VARCHAR(255) NOT NULL,
    "branch_type" "BranchType" NOT NULL DEFAULT 'SHOWROOM',
    "city" VARCHAR(64) NOT NULL,
    "district" VARCHAR(128),
    "address_line" VARCHAR(255),
    "national_address_short_code" VARCHAR(16),
    "latitude" DECIMAL(10,8),
    "longitude" DECIMAL(11,8),
    "phone" VARCHAR(20),
    "whatsapp_number" VARCHAR(20),
    "email" VARCHAR(255),
    "manager_user_id" UUID,
    "opening_hours_json" JSONB,
    "supports_pickup" BOOLEAN NOT NULL DEFAULT true,
    "supports_delivery" BOOLEAN NOT NULL DEFAULT true,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "branches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "branch_stocks" (
    "id" UUID NOT NULL,
    "branch_id" UUID NOT NULL,
    "item_type" "BranchStockItemType" NOT NULL,
    "item_key" VARCHAR(120) NOT NULL,
    "material_sheet_id" UUID,
    "hardware_item_id" UUID,
    "edge_banding_id" UUID,
    "colour_swatch_id" UUID,
    "available_qty" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "reserved_qty" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "reorder_level" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "version" INTEGER NOT NULL DEFAULT 1,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "branch_stocks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_transfers" (
    "id" UUID NOT NULL,
    "transfer_number" VARCHAR(50) NOT NULL,
    "from_branch_id" UUID NOT NULL,
    "to_branch_id" UUID NOT NULL,
    "item_type" "BranchStockItemType" NOT NULL,
    "material_sheet_id" UUID,
    "hardware_item_id" UUID,
    "edge_banding_id" UUID,
    "colour_swatch_id" UUID,
    "quantity" DECIMAL(12,2) NOT NULL,
    "qty_in_transit" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "qty_received" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "status" "StockTransferStatus" NOT NULL DEFAULT 'DRAFT',
    "requested_by_id" UUID NOT NULL,
    "approved_by_id" UUID,
    "dispatched_at" TIMESTAMPTZ(6),
    "received_at" TIMESTAMPTZ(6),
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "stock_transfers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "colour_catalogues" (
    "id" UUID NOT NULL,
    "company_id" UUID NOT NULL,
    "code" VARCHAR(32) NOT NULL,
    "family" "ColourCatalogueFamily" NOT NULL DEFAULT 'ETCO',
    "name_ar" VARCHAR(255) NOT NULL,
    "name_en" VARCHAR(255) NOT NULL,
    "description_ar" TEXT,
    "description_en" TEXT,
    "cover_image_url" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "colour_catalogues_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "colour_swatches" (
    "id" UUID NOT NULL,
    "catalogue_id" UUID NOT NULL,
    "code" VARCHAR(32) NOT NULL,
    "name_ar" VARCHAR(255) NOT NULL,
    "name_en" VARCHAR(255) NOT NULL,
    "finish_type" "FinishType" NOT NULL DEFAULT 'GLOSS',
    "image_url" TEXT,
    "thumbnail_url" TEXT,
    "hex_approx" VARCHAR(9),
    "texture_url" TEXT,
    "length_mm" INTEGER,
    "width_mm" INTEGER,
    "thickness_mm" DECIMAL(6,2),
    "price_per_sqm_sar" DECIMAL(12,4),
    "available_for_sale" BOOLEAN NOT NULL DEFAULT true,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "colour_swatches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sample_approvals" (
    "id" UUID NOT NULL,
    "customer_id" UUID NOT NULL,
    "colour_swatch_id" UUID NOT NULL,
    "sample_box_order_id" UUID,
    "status" "SampleApprovalStatus" NOT NULL DEFAULT 'REQUESTED',
    "requested_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "approved_at" TIMESTAMPTZ(6),
    "rejected_reason" TEXT,
    "approval_token" VARCHAR(128),
    "expires_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "sample_approvals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "suppliers" (
    "id" UUID NOT NULL,
    "company_id" UUID NOT NULL,
    "code" VARCHAR(32) NOT NULL,
    "name_ar" VARCHAR(255) NOT NULL,
    "name_en" VARCHAR(255) NOT NULL,
    "country" VARCHAR(2) NOT NULL DEFAULT 'CN',
    "contact_name" VARCHAR(255),
    "phone" VARCHAR(20),
    "email" VARCHAR(255),
    "vat_number" VARCHAR(50),
    "payment_terms" VARCHAR(100),
    "default_currency" VARCHAR(3) NOT NULL DEFAULT 'USD',
    "lead_time_days" INTEGER,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "suppliers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "purchase_orders" (
    "id" UUID NOT NULL,
    "company_id" UUID NOT NULL,
    "supplier_id" UUID NOT NULL,
    "po_number" VARCHAR(50) NOT NULL,
    "status" "PurchaseOrderStatus" NOT NULL DEFAULT 'DRAFT',
    "currency" VARCHAR(3) NOT NULL DEFAULT 'USD',
    "fx_rate_to_sar" DECIMAL(12,6) NOT NULL DEFAULT 3.7500,
    "subtotal_foreign" DECIMAL(14,4) NOT NULL,
    "subtotal_sar" DECIMAL(14,4) NOT NULL,
    "expected_arrival" TIMESTAMPTZ(6),
    "notes" TEXT,
    "created_by_id" UUID NOT NULL,
    "approved_by_id" UUID,
    "approved_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "purchase_orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "purchase_order_lines" (
    "id" UUID NOT NULL,
    "purchase_order_id" UUID NOT NULL,
    "item_type" "ProcurementItemType" NOT NULL,
    "material_sheet_id" UUID,
    "hardware_item_id" UUID,
    "edge_banding_id" UUID,
    "description" VARCHAR(255),
    "quantity" DECIMAL(12,2) NOT NULL,
    "uom_code" VARCHAR(16) NOT NULL,
    "unit_price_foreign" DECIMAL(14,4) NOT NULL,
    "line_total_foreign" DECIMAL(14,4) NOT NULL,
    "received_qty" DECIMAL(12,2) NOT NULL DEFAULT 0,

    CONSTRAINT "purchase_order_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shipments" (
    "id" UUID NOT NULL,
    "company_id" UUID NOT NULL,
    "purchase_order_id" UUID,
    "shipment_number" VARCHAR(50) NOT NULL,
    "container_number" VARCHAR(50),
    "container_type" VARCHAR(20),
    "status" "ShipmentStatus" NOT NULL DEFAULT 'PLANNED',
    "origin_country" VARCHAR(2) NOT NULL DEFAULT 'CN',
    "port_of_loading" VARCHAR(100),
    "port_of_discharge" VARCHAR(100),
    "carrier_name" VARCHAR(150),
    "bill_of_lading_no" VARCHAR(64),
    "etd" TIMESTAMPTZ(6),
    "eta" TIMESTAMPTZ(6),
    "arrived_at" TIMESTAMPTZ(6),
    "total_cbm" DECIMAL(12,4),
    "total_weight_kg" DECIMAL(12,4),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "shipments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shipment_lines" (
    "id" UUID NOT NULL,
    "shipment_id" UUID NOT NULL,
    "purchase_order_line_id" UUID,
    "item_type" "ProcurementItemType" NOT NULL,
    "material_sheet_id" UUID,
    "hardware_item_id" UUID,
    "edge_banding_id" UUID,
    "quantity" DECIMAL(12,2) NOT NULL,
    "uom_code" VARCHAR(16) NOT NULL,
    "cbm" DECIMAL(12,4),
    "weight_kg" DECIMAL(12,4),
    "declared_value_sar" DECIMAL(14,4),

    CONSTRAINT "shipment_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shipment_cost_lines" (
    "id" UUID NOT NULL,
    "shipment_id" UUID NOT NULL,
    "cost_type" "ShipmentCostType" NOT NULL,
    "amount_sar" DECIMAL(14,4) NOT NULL,
    "currency" VARCHAR(3) NOT NULL DEFAULT 'SAR',
    "amount_foreign" DECIMAL(14,4),
    "fx_rate_to_sar" DECIMAL(12,6),
    "vendor_name" VARCHAR(150),
    "reference_no" VARCHAR(64),
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "shipment_cost_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "landed_cost_allocations" (
    "id" UUID NOT NULL,
    "company_id" UUID NOT NULL,
    "shipment_id" UUID NOT NULL,
    "shipment_line_id" UUID,
    "material_sheet_id" UUID,
    "allocation_method" "CostAllocationMethod" NOT NULL DEFAULT 'BY_VALUE',
    "allocated_cost_sar" DECIMAL(14,4) NOT NULL,
    "unit_cost_delta_sar" DECIMAL(14,4) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "landed_cost_allocations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fx_rates" (
    "id" UUID NOT NULL,
    "company_id" UUID NOT NULL,
    "base_currency" VARCHAR(3) NOT NULL,
    "quote_currency" VARCHAR(3) NOT NULL,
    "rate" DECIMAL(14,6) NOT NULL,
    "effective_from" TIMESTAMPTZ(6) NOT NULL,
    "source" VARCHAR(100),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fx_rates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "price_tiers" (
    "id" UUID NOT NULL,
    "channel" "PriceChannel" NOT NULL DEFAULT 'RETAIL',
    "item_key" VARCHAR(120) NOT NULL,
    "material_sheet_id" UUID,
    "hardware_item_id" UUID,
    "edge_banding_id" UUID,
    "colour_swatch_id" UUID,
    "min_quantity" DECIMAL(12,2) NOT NULL DEFAULT 1,
    "price_per_unit_sar" DECIMAL(12,4) NOT NULL,
    "uom_code" VARCHAR(16) NOT NULL,
    "effective_from" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "effective_to" TIMESTAMPTZ(6),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "price_tiers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "uom_conversions" (
    "id" UUID NOT NULL,
    "category" VARCHAR(32) NOT NULL,
    "from_uom" VARCHAR(16) NOT NULL,
    "to_uom" VARCHAR(16) NOT NULL,
    "factor" DECIMAL(18,8) NOT NULL,
    "notes" VARCHAR(255),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "uom_conversions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_settlements" (
    "id" UUID NOT NULL,
    "company_id" UUID NOT NULL,
    "order_id" UUID,
    "invoice_id" UUID,
    "method" "PaymentSettlementMethod" NOT NULL,
    "status" "SettlementStatus" NOT NULL DEFAULT 'PENDING',
    "amount_sar" DECIMAL(12,4) NOT NULL,
    "currency" VARCHAR(3) NOT NULL DEFAULT 'SAR',
    "cheque_number" VARCHAR(50),
    "cheque_bank_name" VARCHAR(150),
    "cheque_due_date" TIMESTAMPTZ(6),
    "bank_reference" VARCHAR(100),
    "received_at" TIMESTAMPTZ(6),
    "cleared_at" TIMESTAMPTZ(6),
    "bounced_at" TIMESTAMPTZ(6),
    "bounce_reason" VARCHAR(255),
    "allocation_json" JSONB,
    "recorded_by_id" UUID NOT NULL,
    "proof_url" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "payment_settlements_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "branches_company_id_city_idx" ON "branches"("company_id", "city");

-- CreateIndex
CREATE INDEX "branches_is_active_idx" ON "branches"("is_active");

-- CreateIndex
CREATE UNIQUE INDEX "branches_company_id_code_key" ON "branches"("company_id", "code");

-- CreateIndex
CREATE INDEX "branch_stocks_branch_id_item_type_idx" ON "branch_stocks"("branch_id", "item_type");

-- CreateIndex
CREATE UNIQUE INDEX "branch_stocks_branch_id_item_key_key" ON "branch_stocks"("branch_id", "item_key");

-- CreateIndex
CREATE UNIQUE INDEX "stock_transfers_transfer_number_key" ON "stock_transfers"("transfer_number");

-- CreateIndex
CREATE INDEX "stock_transfers_from_branch_id_status_idx" ON "stock_transfers"("from_branch_id", "status");

-- CreateIndex
CREATE INDEX "stock_transfers_to_branch_id_status_idx" ON "stock_transfers"("to_branch_id", "status");

-- CreateIndex
CREATE INDEX "stock_transfers_created_at_idx" ON "stock_transfers"("created_at");

-- CreateIndex
CREATE INDEX "colour_catalogues_company_id_family_is_active_idx" ON "colour_catalogues"("company_id", "family", "is_active");

-- CreateIndex
CREATE UNIQUE INDEX "colour_catalogues_company_id_code_key" ON "colour_catalogues"("company_id", "code");

-- CreateIndex
CREATE INDEX "colour_swatches_catalogue_id_finish_type_is_active_idx" ON "colour_swatches"("catalogue_id", "finish_type", "is_active");

-- CreateIndex
CREATE UNIQUE INDEX "colour_swatches_catalogue_id_code_key" ON "colour_swatches"("catalogue_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "sample_approvals_approval_token_key" ON "sample_approvals"("approval_token");

-- CreateIndex
CREATE INDEX "sample_approvals_customer_id_status_idx" ON "sample_approvals"("customer_id", "status");

-- CreateIndex
CREATE INDEX "sample_approvals_colour_swatch_id_idx" ON "sample_approvals"("colour_swatch_id");

-- CreateIndex
CREATE INDEX "suppliers_company_id_is_active_idx" ON "suppliers"("company_id", "is_active");

-- CreateIndex
CREATE UNIQUE INDEX "suppliers_company_id_code_key" ON "suppliers"("company_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "purchase_orders_po_number_key" ON "purchase_orders"("po_number");

-- CreateIndex
CREATE INDEX "purchase_orders_company_id_status_idx" ON "purchase_orders"("company_id", "status");

-- CreateIndex
CREATE INDEX "purchase_orders_supplier_id_idx" ON "purchase_orders"("supplier_id");

-- CreateIndex
CREATE INDEX "purchase_order_lines_purchase_order_id_idx" ON "purchase_order_lines"("purchase_order_id");

-- CreateIndex
CREATE UNIQUE INDEX "shipments_shipment_number_key" ON "shipments"("shipment_number");

-- CreateIndex
CREATE INDEX "shipments_company_id_status_idx" ON "shipments"("company_id", "status");

-- CreateIndex
CREATE INDEX "shipments_eta_idx" ON "shipments"("eta");

-- CreateIndex
CREATE INDEX "shipment_lines_shipment_id_idx" ON "shipment_lines"("shipment_id");

-- CreateIndex
CREATE INDEX "shipment_cost_lines_shipment_id_cost_type_idx" ON "shipment_cost_lines"("shipment_id", "cost_type");

-- CreateIndex
CREATE INDEX "landed_cost_allocations_company_id_shipment_id_idx" ON "landed_cost_allocations"("company_id", "shipment_id");

-- CreateIndex
CREATE INDEX "fx_rates_company_id_effective_from_idx" ON "fx_rates"("company_id", "effective_from");

-- CreateIndex
CREATE UNIQUE INDEX "fx_rates_company_id_base_currency_quote_currency_effective__key" ON "fx_rates"("company_id", "base_currency", "quote_currency", "effective_from");

-- CreateIndex
CREATE INDEX "price_tiers_channel_is_active_idx" ON "price_tiers"("channel", "is_active");

-- CreateIndex
CREATE INDEX "price_tiers_channel_item_key_effective_from_idx" ON "price_tiers"("channel", "item_key", "effective_from");

-- CreateIndex
CREATE INDEX "price_tiers_material_sheet_id_min_quantity_idx" ON "price_tiers"("material_sheet_id", "min_quantity");

-- CreateIndex
CREATE INDEX "price_tiers_hardware_item_id_min_quantity_idx" ON "price_tiers"("hardware_item_id", "min_quantity");

-- CreateIndex
CREATE INDEX "price_tiers_edge_banding_id_min_quantity_idx" ON "price_tiers"("edge_banding_id", "min_quantity");

-- CreateIndex
CREATE INDEX "price_tiers_colour_swatch_id_min_quantity_idx" ON "price_tiers"("colour_swatch_id", "min_quantity");

-- CreateIndex
CREATE UNIQUE INDEX "uom_conversions_category_from_uom_to_uom_key" ON "uom_conversions"("category", "from_uom", "to_uom");

-- CreateIndex
CREATE INDEX "payment_settlements_company_id_status_idx" ON "payment_settlements"("company_id", "status");

-- CreateIndex
CREATE INDEX "payment_settlements_order_id_idx" ON "payment_settlements"("order_id");

-- CreateIndex
CREATE INDEX "payment_settlements_invoice_id_idx" ON "payment_settlements"("invoice_id");

-- CreateIndex
CREATE INDEX "payment_settlements_cheque_due_date_idx" ON "payment_settlements"("cheque_due_date");

-- CreateIndex
CREATE INDEX "payment_settlements_method_status_idx" ON "payment_settlements"("method", "status");

-- CreateIndex
CREATE INDEX "stock_balances_company_id_material_sheet_id_idx" ON "stock_balances"("company_id", "material_sheet_id");

-- CreateIndex
CREATE UNIQUE INDEX "stock_balances_branch_id_material_sheet_id_key" ON "stock_balances"("branch_id", "material_sheet_id");

-- CreateIndex
CREATE INDEX "stock_movements_branch_id_created_at_idx" ON "stock_movements"("branch_id", "created_at");

-- AddForeignKey
ALTER TABLE "stock_balances" ADD CONSTRAINT "stock_balances_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "branches" ADD CONSTRAINT "branches_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "branches" ADD CONSTRAINT "branches_manager_user_id_fkey" FOREIGN KEY ("manager_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "branch_stocks" ADD CONSTRAINT "branch_stocks_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "branch_stocks" ADD CONSTRAINT "branch_stocks_material_sheet_id_fkey" FOREIGN KEY ("material_sheet_id") REFERENCES "material_sheets"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "branch_stocks" ADD CONSTRAINT "branch_stocks_hardware_item_id_fkey" FOREIGN KEY ("hardware_item_id") REFERENCES "hardware_items"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "branch_stocks" ADD CONSTRAINT "branch_stocks_edge_banding_id_fkey" FOREIGN KEY ("edge_banding_id") REFERENCES "edge_bandings"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "branch_stocks" ADD CONSTRAINT "branch_stocks_colour_swatch_id_fkey" FOREIGN KEY ("colour_swatch_id") REFERENCES "colour_swatches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_transfers" ADD CONSTRAINT "stock_transfers_from_branch_id_fkey" FOREIGN KEY ("from_branch_id") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_transfers" ADD CONSTRAINT "stock_transfers_to_branch_id_fkey" FOREIGN KEY ("to_branch_id") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_transfers" ADD CONSTRAINT "stock_transfers_requested_by_id_fkey" FOREIGN KEY ("requested_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "colour_swatches" ADD CONSTRAINT "colour_swatches_catalogue_id_fkey" FOREIGN KEY ("catalogue_id") REFERENCES "colour_catalogues"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sample_approvals" ADD CONSTRAINT "sample_approvals_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sample_approvals" ADD CONSTRAINT "sample_approvals_colour_swatch_id_fkey" FOREIGN KEY ("colour_swatch_id") REFERENCES "colour_swatches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "suppliers" ADD CONSTRAINT "suppliers_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_supplier_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "suppliers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_order_lines" ADD CONSTRAINT "purchase_order_lines_purchase_order_id_fkey" FOREIGN KEY ("purchase_order_id") REFERENCES "purchase_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_order_lines" ADD CONSTRAINT "purchase_order_lines_material_sheet_id_fkey" FOREIGN KEY ("material_sheet_id") REFERENCES "material_sheets"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_order_lines" ADD CONSTRAINT "purchase_order_lines_hardware_item_id_fkey" FOREIGN KEY ("hardware_item_id") REFERENCES "hardware_items"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_order_lines" ADD CONSTRAINT "purchase_order_lines_edge_banding_id_fkey" FOREIGN KEY ("edge_banding_id") REFERENCES "edge_bandings"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipments" ADD CONSTRAINT "shipments_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipments" ADD CONSTRAINT "shipments_purchase_order_id_fkey" FOREIGN KEY ("purchase_order_id") REFERENCES "purchase_orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipment_lines" ADD CONSTRAINT "shipment_lines_shipment_id_fkey" FOREIGN KEY ("shipment_id") REFERENCES "shipments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipment_lines" ADD CONSTRAINT "shipment_lines_purchase_order_line_id_fkey" FOREIGN KEY ("purchase_order_line_id") REFERENCES "purchase_order_lines"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipment_lines" ADD CONSTRAINT "shipment_lines_material_sheet_id_fkey" FOREIGN KEY ("material_sheet_id") REFERENCES "material_sheets"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipment_lines" ADD CONSTRAINT "shipment_lines_hardware_item_id_fkey" FOREIGN KEY ("hardware_item_id") REFERENCES "hardware_items"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipment_lines" ADD CONSTRAINT "shipment_lines_edge_banding_id_fkey" FOREIGN KEY ("edge_banding_id") REFERENCES "edge_bandings"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipment_cost_lines" ADD CONSTRAINT "shipment_cost_lines_shipment_id_fkey" FOREIGN KEY ("shipment_id") REFERENCES "shipments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "landed_cost_allocations" ADD CONSTRAINT "landed_cost_allocations_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "landed_cost_allocations" ADD CONSTRAINT "landed_cost_allocations_shipment_id_fkey" FOREIGN KEY ("shipment_id") REFERENCES "shipments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "landed_cost_allocations" ADD CONSTRAINT "landed_cost_allocations_shipment_line_id_fkey" FOREIGN KEY ("shipment_line_id") REFERENCES "shipment_lines"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "landed_cost_allocations" ADD CONSTRAINT "landed_cost_allocations_material_sheet_id_fkey" FOREIGN KEY ("material_sheet_id") REFERENCES "material_sheets"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fx_rates" ADD CONSTRAINT "fx_rates_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "price_tiers" ADD CONSTRAINT "price_tiers_material_sheet_id_fkey" FOREIGN KEY ("material_sheet_id") REFERENCES "material_sheets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "price_tiers" ADD CONSTRAINT "price_tiers_hardware_item_id_fkey" FOREIGN KEY ("hardware_item_id") REFERENCES "hardware_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "price_tiers" ADD CONSTRAINT "price_tiers_edge_banding_id_fkey" FOREIGN KEY ("edge_banding_id") REFERENCES "edge_bandings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "price_tiers" ADD CONSTRAINT "price_tiers_colour_swatch_id_fkey" FOREIGN KEY ("colour_swatch_id") REFERENCES "colour_swatches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_settlements" ADD CONSTRAINT "payment_settlements_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_settlements" ADD CONSTRAINT "payment_settlements_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_settlements" ADD CONSTRAINT "payment_settlements_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "invoices"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_settlements" ADD CONSTRAINT "payment_settlements_recorded_by_id_fkey" FOREIGN KEY ("recorded_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- -------------------------------------------------------------
-- BR-BRN-001 — attribute the existing ledger to a branch, then
-- enforce NOT NULL. Runs last so `branches` exists.
-- -------------------------------------------------------------

-- Companies that already hold stock but have no branch get a placeholder
-- "Head Office" branch, so their ledger stays attributable instead of being
-- guessed or dropped.
INSERT INTO "branches" (
  "id", "company_id", "code", "name_ar", "name_en", "branch_type", "city",
  "supports_pickup", "supports_delivery", "is_active", "created_at", "updated_at"
)
SELECT
  gen_random_uuid(), c."id", 'HO-MIGRATED', 'الإدارة العامة', 'Head Office',
  'SALES_OFFICE', 'Riyadh', false, true, true, now(), now()
FROM "companies" c
WHERE (
    EXISTS (SELECT 1 FROM "stock_movements" sm WHERE sm."company_id" = c."id")
    OR EXISTS (SELECT 1 FROM "stock_balances" sb WHERE sb."company_id" = c."id")
  )
  AND NOT EXISTS (SELECT 1 FROM "branches" b WHERE b."company_id" = c."id");

-- stock_movements: attribute historical rows to the company's oldest branch.
UPDATE "stock_movements" sm
SET "branch_id" = (
  SELECT b."id"
  FROM "branches" b
  WHERE b."company_id" = sm."company_id"
  ORDER BY b."created_at" ASC
  LIMIT 1
)
WHERE sm."branch_id" IS NULL;

-- stock_balances: same. A company-wide balance is physically ambiguous, so the
-- whole quantity is attributed to the oldest branch rather than split arbitrarily.
UPDATE "stock_balances" sb
SET "branch_id" = (
  SELECT b."id"
  FROM "branches" b
  WHERE b."company_id" = sb."company_id"
  ORDER BY b."created_at" ASC
  LIMIT 1
)
WHERE sb."branch_id" IS NULL;

-- Fail with a readable message instead of a bare NOT NULL violation.
DO $$
DECLARE
  orphan_movements INT;
  orphan_balances  INT;
BEGIN
  SELECT count(*) INTO orphan_movements FROM "stock_movements" WHERE "branch_id" IS NULL;
  SELECT count(*) INTO orphan_balances  FROM "stock_balances"  WHERE "branch_id" IS NULL;

  IF orphan_movements > 0 OR orphan_balances > 0 THEN
    RAISE EXCEPTION
      'Cannot attribute % stock_movements row(s) and % stock_balances row(s) to a branch. Create at least one branch per affected company, then re-run (BR-BRN-001).',
      orphan_movements, orphan_balances;
  END IF;
END $$;

ALTER TABLE "stock_movements" ALTER COLUMN "branch_id" SET NOT NULL;
ALTER TABLE "stock_balances"  ALTER COLUMN "branch_id" SET NOT NULL;
