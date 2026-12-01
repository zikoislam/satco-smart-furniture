# SATCO AI Smart Furniture Platform
## Business Rules Addendum — Commercial Network, Colour Governance, Import Costing & Settlement

**Document Title:** Business Rules Addendum (Branch / Colour / Procurement / Settlement)  
**Target Path:** `docs/requirements/BUSINESS_RULES_ADDENDUM_2026_11.md`  
**Version:** 1.0 (Draft for stakeholder review)  
**Date:** 2026-11-29  
**Status:** Draft — Not yet approved  
**Parent baseline:** `PRD.md` Section 9 (Business Rules), `Requirements Validation.md` Section 3  
**Schema reference:** `prisma/schema.prisma` (models added 2026-11-29), `prisma/migrations_draft_2026-11-29_add_branch_colour_procurement.sql`

---

## 0. Scope note

This addendum adds rules for capabilities that were missing from the Release-1 baseline but are proven operational requirements in the Saudi wood/panel distribution market (branch network, colour swatch catalogue, container import costing, cheque settlement).

It **does not modify** any existing rule. All existing rules (`BR-PRICE-001…005`, `BR-SEC-001…005`, `BR-ORD-003/005`, `BR-CNC-001…005`, `BR-INS-001`, `BR-WAR-001`, `BR-SMP-001`, etc.) remain in force and take precedence where they overlap.

Numbering continues the existing scheme; `BR-MAT-002/003` are intentionally used because the existing register already uses `BR-MAT-001`.

---

## 1. Branch Network Rules

### `BR-BRN-001` — Branch-Scoped Stock Truth

**Statement.** Physical stock is owned by a `Branch`, never by the company as a whole. Every quantity shown to a customer for pickup, and every quantity promised for a Riyadh/Jeddah/Dammam delivery, must resolve to a `BranchStock` row for the serving branch. A company-level aggregate may be displayed only as an internal roll-up and must never be quoted as available.

**Enforcement.** Availability service must take `branchId` as a mandatory argument; absence of a branch context is a `400 Bad Request`, not a silent fallback to company totals.

**Validation.** Attempt to quote from `MaterialSheet.inStockSheets` (the legacy denormalised column) returns `BRANCH_CONTEXT_REQUIRED`.

**Rationale.** Without this, a Dammam customer reserves stock physically sitting in Tabuk and the delivery promise breaks.

---

### `BR-BRN-002` — Transfer Custody Chain

**Statement.** Stock may move between branches only through a `StockTransfer` record. A transfer must pass `DRAFT → PENDING_APPROVAL → APPROVED → IN_TRANSIT → RECEIVED` (or `PARTIALLY_RECEIVED`, `CANCELLED`). Source branch stock is decremented only at `IN_TRANSIT`; destination stock is incremented only at `RECEIVED`/`PARTIALLY_RECEIVED`. Direct adjustment of two branches to simulate a transfer is prohibited.

**Enforcement.** Database transaction touching both `BranchStock` rows; single-writer service `StockTransferService.dispatch()` / `.receive()`.

**Validation.** `sum(branch available qty)` may differ from company total while any transfer sits `IN_TRANSIT`; the difference must equal `sum(qty_in_transit)` exactly.

---

### `BR-BRN-003` — Pickup Promise Requires Local Availability

**Statement.** A branch may be offered as a pickup location for a colour swatch or material only if `BranchStock.available_qty > 0` at evaluation time **and** `Branch.supports_pickup = true`. Reservations must be created before the customer sees a pickup confirmation.

**Enforcement.** Checkout/pickup service re-checks availability inside the reserving transaction (`SELECT ... FOR UPDATE`), never from a cached page render.

**Validation.** Two concurrent pickup confirmations against the last unit: exactly one succeeds, the other receives `INSUFFICIENT_BRANCH_STOCK`.

---

### `BR-BRN-004` — Branch Authority Separation

**Statement.** A `Branch.manager_user_id` may mutate stock for that branch only (`inventory.branch.{id}`). Cross-branch transfers require approval by a user with company-level authority. Branch managers cannot alter financial rate cards (`BR-RTE-001` remains unchanged) and cannot approve their own transfer.

**Enforcement.** Server-side permission guard with tenant + branch scope; no client-supplied branch id is trusted (`BR-SAAS-001` applies to `branch_id` exactly as it applies to `company_id`).

---

## 2. Colour & Finish Governance Rules

### `BR-MAT-002` — Screen Colour Is Not an Approval

**Statement.** A colour displayed on any screen — catalogue image, configurator swatch, AI render, or AR preview — carries **zero** approval value. A customer configuration may be locked for production only after a `SampleApproval` row reaches `CUSTOMER_APPROVED` for the exact `colour_swatch_id` used in the configuration. A configuration referencing an unapproved or expired approval is blocked at order conversion.

**Enforcement.** Order/quotation conversion guard: `config.colourSwatchId` must resolve to a `SampleApproval` with `status = CUSTOMER_APPROVED` and `expires_at IS NULL OR expires_at > now()` for that customer.

**Validation.**
- Configuration with a swatch that has no approval row → `400 COLOUR_SAMPLE_NOT_APPROVED`.
- Approval belonging to a different customer → `403` and audit event.
- Approval expired → `409 COLOUR_SAMPLE_APPROVAL_EXPIRED`.

**Rationale.** Screen rendering, panel lighting, and phone colour profiles all distort finish. Custom panels are irreversible (`Architecture.md` irreversibility constraint). This rule converts a known industry dispute into a hard gate.

---

### `BR-MAT-003` — Catalogue Lineage and Availability

**Statement.** Every sellable finish must belong to a `ColourCatalogue` (`ETCO`, `FIVE_PLUS`, `SEVEN_PLUS`, `W_SERIES`, `PARTNER_BRAND`) and carry a unique `code` within that catalogue. A swatch with `available_for_sale = false` must not appear as selectable in the configurator. Catalogue → swatch → price tier → branch stock must form an unbroken chain; a swatch with no price tier for the applicable `PriceChannel` must return `REQUIRES_MANUAL_QUOTE` (per `BR-PRICE-003`) rather than a guessed price.

**Enforcement.** Configurator option loader filters on `available_for_sale AND is_active`; pricing engine raises `MissingPriceTierException`.

**Validation.** A newly added swatch with no tier must be blocked from instant pricing within one request cycle.

---

## 3. Procurement, Import & Costing Rules

### `BR-PRC-006` — Landed Cost Is the Only Valid Material Cost

**Statement.** The cost basis used by any pricing or margin calculation for an imported material must be its **landed cost**, defined as:

```
landed_unit_cost = (FOB unit price × FX rate)
                 + allocated freight
                 + allocated customs duty
                 + allocated clearance / port / inland transport
                 + allocated insurance / bank charges
```

Allocation must follow a declared `CostAllocationMethod` (`BY_QUANTITY`, `BY_WEIGHT`, `BY_VOLUME`, `BY_VALUE`) recorded on the `LandedCostAllocation` row. Using `MaterialSheet.cost_per_sheet_sar` as a standalone cost basis is prohibited once a shipment allocation exists for that material.

**Enforcement.** Cost resolver order: `LandedCostAllocation` (latest effective) → supplier invoice cost → `cost_per_sheet_sar` fallback, with a warning flag on the pricing snapshot recording which basis was used.

**Validation.** Every quote must store the cost basis used in `pricing_snapshot_json`; reconciliation report must prove FOB + allocations = recorded landed cost within ±0.01 SAR.

**Rationale.** FOB-only costing on a China-sourced container understates cost by the freight/duty component and silently destroys margin on high-volume panel sales.

---

### `BR-PRC-007` — FX Rate Provenance and Freezing

**Statement.** Any foreign-currency purchase, quote, or landed-cost allocation must reference an `FxRate` row for the company, currency pair, and effective date. Rates are append-only per effective date. A rate may not be edited after use; corrections require a new `FxRate` row. A quote or purchase order freezes the FX rate it was created with (`fx_rate_to_sar`), and later rate movement must not rewrite that document.

**Enforcement.** `FxRate` unique on `(company_id, base_currency, quote_currency, effective_from)`; service rejects update-in-place with `FX_RATE_IMMUTABLE`.

**Validation.** Change SAR/USD rate, reload an old purchase order — its `subtotal_sar` must not change.

---

### `BR-PRC-008` — Shipment Must Reconcile Before Stock Receipt

**Statement.** Stock may be received from a shipment only when the shipment's `ShipmentCostLine` total is non-zero and fully allocated across `ShipmentLine`s. Receiving without complete allocation is blocked, because receiving creates the landed cost that all future quotes depend on.

**Enforcement.** `ShipmentService.receive()` guard: `sum(cost_lines) > 0` and `sum(allocated_cost_sar) == sum(cost_lines.amount_sar)` within tolerance.

**Validation.** Attempt to receive a shipment with a single unallocated freight line → `422 SHIPMENT_COST_NOT_ALLOCATED`.

---

## 4. Commercial Pricing & Settlement Rules

### `BR-PRC-009` — Channel and Quantity Tiering Are Deterministic

**Statement.** The applicable unit price for a resale material is resolved by, in order: (1) matching `PriceChannel` (`RETAIL`, `WHOLESALE`, `PROJECT`, `CONTRACTOR`), (2) the highest `min_quantity` that does not exceed the ordered quantity, (3) the latest `effective_from` not in the future.

Two different things must not be confused, because they coexist on the same row:
- **Quantity tiers** (`min_quantity`) are *simultaneous* alternatives. Several rows may share the same effective window with different `min_quantity` values — that is exactly how a volume ladder works: qty 1 → 125 SAR, qty 20 → 118 SAR, both valid on the same date.
- **Effective windows** (`effective_from`/`effective_to`) are *sequential* versions. Two rows with the same `channel` + item + `min_quantity` may not overlap in time; a rate revision starts a new window instead of amending the old one.

**Enforcement.** `EXCLUDE USING gist` on `(channel, item_key, min_quantity, tstzrange(effective_from, effective_to, '[)'))` — overlapping windows are rejected at the database, while different quantity rungs in the same window are allowed. `price_tiers_effective_range_valid` rejects reversed and zero-length windows.

**Validation.** Quantity exactly at a tier boundary returns the tier price, not the lower rung. Re-issuing a rate for the same quantity rung with an overlapping window is rejected.

---

### `BR-FIN-001` — Settlement Instruments and Cheque Lifecycle

**Statement.** Customer money may arrive as `CHEQUE`, `BANK_TRANSFER`, `CASH`, `MADA`, `APPLE_PAY`, `POS`, or `OTHER`, recorded as a `PaymentSettlement`. Cheques follow `PENDING → DEPOSITED → CLEARED` or `PENDING → BOUNCED`. A settlement counts as collected **only** at `CLEARED`. `Order.paid_amount_sar` and `due_amount_sar` must be derived from settlements in `CLEARED` status only — pending cheques must never reduce the outstanding balance.

**Enforcement.** `SettlementService.recomputeOrderBalance()` is the **single write path** for `Order.paid_amount_sar` / `due_amount_sar`. It sums settlements with `status = CLEARED` and derives the due amount from it. Gateway webhooks (`PaymentService.handleWebhook`) also call it, after converting their capture into a `CLEARED` settlement — writing the order balance directly from a webhook would create a second writer and double-count the same money. A `BOUNCED` cheque recomputes the balance again and creates an audit record.

Status assignment on registration:

| Instrument | Initial status | Counts as collected |
| :--- | :--- | :--- |
| `CASH`, `POS`, `MADA`, `APPLE_PAY` | `CLEARED` | yes |
| `BANK_TRANSFER` | `CLEARED` | yes |
| `CHEQUE` with a future due date | `DEPOSITED` | no |
| `CHEQUE` due today or overdue | `PENDING` | no |

**Validation.**
- Order with a 50% cheque deposited but not cleared must still show full due balance and must remain blocked from production under `BR-SEC-005`. Covered by `src/modules/payments/__tests__/settlement.test.ts`.
- Bouncing a previously-cleared cheque must move the order back to `DISPATCH_HOLD`-eligible state if the due balance is again unpaid.
- A cheque with no `cheque_number` or `cheque_due_date` is rejected at the database (`payment_settlements_cheque_complete`) and by the API schema.

**Rationale.** `BR-SEC-005` gates production on "verified bank payment". A deposited-but-uncleared cheque is not verified money; treating it as verified reintroduces exactly the fake-order loss the platform exists to prevent.

---

### `BR-FIN-002` — Settlement Allocation Integrity

**Statement.** One settlement may allocate across multiple orders/invoices; the allocation must be stored in `allocation_json` and the sum of allocations must equal the settlement `amount_sar` exactly. Double-allocating the same amount to two orders is prohibited.

**Enforcement.** `SettlementService.record()` normalizes allocations: a single `orderId` becomes one allocation line; explicit `allocations[]` are accepted for multi-order cheques/transfers. The sum of `allocations[].amountSar` must equal `amountSar` exactly (Decimal compare). `allocation_json` is stored on the settlement row. On `CLEARED`, every affected order is recomputed through `recomputeOrderBalance()`. `PaymentSettlement` cannot be deleted once `CLEARED` (reverse with a contra settlement instead).

**Validation.** Covered by `src/modules/payments/__tests__/settlement.test.ts`: mismatched sum (5000 vs 4500) returns 422; exact 3000+2000 split records one settlement and recomputes both orders.

---

## 5. Traceability additions

| New Rule | Extends / Touches | Related Existing Rule |
| :--- | :--- | :--- |
| `BR-BRN-001` | `FR-INV-001`, `FR-INV-002` | `BR-INV-001` |
| `BR-BRN-002` | `FR-INV-001` | `BR-INV-001`, `BR-INV-002` |
| `BR-BRN-003` | `FR-SMP-001`, pickup flow | `BR-SMP-001` |
| `BR-BRN-004` | `FR-AUTH-002` | `BR-SEC-001`, `BR-SAAS-001` |
| `BR-MAT-002` | `FR-MAT-001`, `FR-CFG-001`, order conversion | `BR-MFG-005`, `BR-ORD-002` |
| `BR-MAT-003` | `FR-CAT-001`, `FR-CAT-003`, `FR-MAT-002` | `BR-PRICE-003`, `BR-MAT-001` |
| `BR-PRC-006` | `FR-PRC-001`, `FR-RTE-001` | `BR-PRICE-001`, `BR-PRICE-002` |
| `BR-PRC-007` | `FR-PRC-001` | `BR-PRICE-002` |
| `BR-PRC-008` | `FR-INV-001` | `BR-INV-001` |
| `BR-PRC-009` | `FR-PRC-001` | `BR-PRICE-001`, `BR-PRICE-003` |
| `BR-FIN-001` | `FR-ORD-004`, `FR-ORD-001` | `BR-SEC-005`, `BR-ORD-005` |
| `BR-FIN-002` | `FR-ORD-004` | `BR-SEC-002` |

### Where each rule is enforced in code

| Rule | Schema | DB constraint | Service | Test |
| :--- | :--- | :--- | :--- | :--- |
| `BR-BRN-001` | `BranchStock`, `Branch.stockBalances` | `branch_stocks_item_*` | `InventoryService`, `MaterialsService` | `catalog.test.ts` |
| `BR-BRN-002` | `StockTransfer` | `stock_transfers_no_self_transfer`, `quantity_positive` | `StockTransferService` | `stock-transfer.test.ts` |
| `BR-BRN-003` | `BranchStock(COLOUR_SWATCH)` | `branch_stocks_item_*` | `MaterialsService` | — |
| `BR-MAT-002` | `SampleApproval` | — | `SampleApprovalService` | `sample-approval.test.ts` |
| `BR-MAT-003` | `ColourCatalogue`, `ColourSwatch` | `colour_swatches_catalogue_id_code_key` | `MaterialsService` | — |
| `BR-PRC-006` | `LandedCostAllocation`, `ShipmentCostLine` | — | `LandedCostService` | `landed-cost.test.ts` |
| `BR-PRC-007` | `FxRate` | `fx_rates_company_id_base_currency_quote_currency_effective__key` | `FxRateService` | `fx-shipment.test.ts` |
| `BR-PRC-008` | `Shipment`, `ShipmentLine` | — | `ShipmentService` | `fx-shipment.test.ts` |
| `BR-PRC-009` | `PriceTier` | `price_tiers_no_overlapping_windows`, `effective_range_valid` | — | verified live in PostgreSQL |
| `BR-FIN-001` | `PaymentSettlement` | `payment_settlements_amount_positive`, `cheque_complete` | `SettlementService`, `PaymentService` | `settlement.test.ts` |
| `BR-FIN-002` | `PaymentSettlement.allocationJson` | — | `SettlementService` | `settlement.test.ts` |

Database-level constraints live in `prisma/constraints/integrity_constraints.sql` and
`prisma/constraints/append_only_ledgers.sql`.

---

## 6. Open decisions required before approval

| ID | Decision needed | Blocks | Owner |
| :--- | :--- | :--- | :--- |
| `DEC-B01` | Which branches own which stock classes (finished goods vs raw sheets vs swatches)? | `BR-BRN-001` | Operations |
| `DEC-B02` | Is sample approval mandatory for **all** finishes, or only for non-stock/imported finishes? | `BR-MAT-002` scope | Commercial |
| `DEC-B03` | Sample approval validity window (e.g. 90 days) and re-approval policy on catalogue revision | `BR-MAT-002` expiry | Commercial |
| `DEC-B04` | Default cost allocation method per cost type (freight by CBM vs by value) | `BR-PRC-006` | Finance |
| `DEC-B05` | FX rate source (SAMA / bank / manual) and refresh cadence | `BR-PRC-007` | Finance |
| `DEC-B06` | Cheque acceptance policy per customer risk score | `BR-FIN-001` | Finance |
| `DEC-B07` | Price channel assigned to walk-in vs contractor vs project accounts | `BR-PRC-009` | Commercial |

---

## 7. Status

All rules in this document are **Draft**. Per `Requirements Validation.md`, none may be marked Approved or Verified until the open decisions in Section 6 are resolved by the named owners and acceptance tests exist.
