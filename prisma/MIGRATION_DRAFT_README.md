# Migration Draft — Branch / Colour Catalogue / Procurement / Settlement

**Created:** 2026-11-29
**SQL file:** `migrations_draft_2026-11-29_add_branch_colour_procurement.sql`
**Schema:** `prisma/schema.prisma`
**Business rules:** `docs/requirements/BUSINESS_RULES_ADDENDUM_2026_11.md`

> Formalised migration SQL is also copied to `prisma/migrations/20261129000000_add_branch_colour_procurement/migration.sql`.
> Apply only after DB backup + staging/shadow validation. The original draft file is kept for traceability.

---

## What this draft does

Purely **additive**: 14 enums, 17 tables, 40 indexes, 40 foreign keys. Zero `DROP`, zero
`ALTER COLUMN`, zero data rewrite. Existing tables are only referenced by new foreign keys.

### New tables

| Area | Tables |
| :--- | :--- |
| Branch network | `branches`, `branch_stocks`, `stock_transfers` |
| Colour / finish | `colour_catalogues`, `colour_swatches`, `sample_approvals` |
| Procurement / import | `suppliers`, `purchase_orders`, `purchase_order_lines`, `shipments`, `shipment_lines`, `shipment_cost_lines`, `landed_cost_allocations`, `fx_rates` |
| Commercial | `price_tiers`, `uom_conversions`, `payment_settlements` |

### New enums

`BranchType`, `BranchStockItemType`, `StockTransferStatus`, `ColourCatalogueFamily`, `FinishType`,
`SampleApprovalStatus`, `PurchaseOrderStatus`, `ShipmentStatus`, `ShipmentCostType`,
`CostAllocationMethod`, `ProcurementItemType`, `PriceChannel`, `PaymentSettlementMethod`,
`SettlementStatus`.

---

## Verification performed

Prisma CLI has no database to diff against (no DB running, no `prisma/migrations/` baseline), so the
draft was verified by DDL set-equivalence instead:

```
A = full DDL of schema BEFORE the change      -> 223 statements
B = statements in this draft SQL              -> 111 statements
C = full DDL of schema AFTER the change       -> 334 statements

A statements missing from C  : 0
B statements missing from C  : 0
C count - (A count + B count): 0
```

Conclusion: **baseline DDL + this draft SQL == target schema DDL, exactly.** No statement is missing
and none is extra.

### Verified against a real PostgreSQL 16 database

A throwaway `postgres:16-alpine` container was used (port 55432, container since removed):

| Step | Result |
| :--- | :--- |
| Apply baseline DDL (old schema) | 40 tables created |
| Seed rows into old tables (`companies`, `material_sheets`) | succeeded |
| Apply this draft SQL | 57 tables (40 + 17 new) |
| Apply `constraints/integrity_constraints.sql` | 5 constraints registered |
| Old rows after both scripts | **still 1 / 1 — untouched** |
| `prisma migrate diff --from-url … --exit-code` | **`No difference detected.`** |

Behavioural tests run against the live DB:

| # | Test | Expected | Result |
| :--- | :--- | :--- | :--- |
| 1 | Same branch + same `item_key` | reject | rejected by unique constraint |
| 2 | Same branch + different `item_key` | allow | allowed |
| 3 | `item_key` not matching `item_type`/id | reject | rejected by CHECK |
| 4 | `item_type` not matching populated FK column | reject | rejected by CHECK |
| 5 | Overlapping `PriceTier` windows | reject | rejected by EXCLUDE |
| 6 | Adjacent `PriceTier` windows (`[)` semantics) | allow | allowed |
| 7 | Reversed / zero-length effective window | reject | rejected by CHECK |
| 8 | Same window, different `channel` | allow | allowed |

A counterfactual test also confirmed the bug this draft fixes was real: the original
`@@unique([branchId, itemType, …four nullable FKs])` design accepted **3 duplicate rows** for the
same logical stock item, because PostgreSQL treats `NULL` as distinct in unique indexes.

### Second pass — historical `stock_movements` + append-only enforcement

Run on a second throwaway PostgreSQL 16 with **three pre-existing `stock_movements` rows**:

| Step | Result |
| :--- | :--- |
| Baseline + 3 historical movements | succeeded |
| Apply draft (nullable `branch_id` → backfill → `SET NOT NULL`) | succeeded |
| Placeholder branch auto-created for the company | 1 (`HO-MIGRATED`, "Head Office") |
| Historical movements left unattributed | **0 of 3** |
| Apply `integrity_constraints.sql` + `append_only_ledgers.sql` | 9 constraints + 4 triggers |
| `prisma migrate diff --from-url … --exit-code` | **`No difference detected.`** |
| `npx jest` (full suite) | **62 passed / 62** |
| `npx tsx prisma/seed.ts` against the migrated DB | succeeded, 4 branches seeded |

Ledger enforcement verified live:

| Test | Expected | Result |
| :--- | :--- | :--- |
| `INSERT` into `audit_logs` | allow | allowed |
| `UPDATE` / `DELETE` on `audit_logs` | reject | rejected by trigger (`BR-SEC-002`) |
| `UPDATE` / `DELETE` on `stock_movements` | reject | rejected by trigger (`BR-INV-001`) |
| `TRUNCATE` on either ledger | reject | rejected by statement trigger |
| Negative `stock_balances` | reject | rejected by CHECK |
| Self stock transfer (`from = to`) | reject | rejected by CHECK (`BR-BRN-002`) |
| Cheque with no number / due date | reject | rejected by CHECK (`BR-FIN-001`) |
| Well-formed cheque | allow | allowed |
| Zero-amount settlement | reject | rejected by CHECK |

The `branch_id` backfill was itself a bugfix: the generated migration emitted
`ADD COLUMN "branch_id" UUID NOT NULL`, which fails on any database that already holds stock
history. The draft now adds the column nullable, backfills from the company's oldest branch,
creates a placeholder branch when none exists, and only then applies `SET NOT NULL`.

### Third pass — `StockBalance` re-keyed to branch

Run on a third throwaway PostgreSQL 16 with a **company-wide `stock_balances` row and three
historical `stock_movements` rows** (the pre-change shape):

| Step | Result |
| :--- | :--- |
| Baseline + 1 balance + 3 movements | succeeded |
| Apply draft (nullable → backfill → `SET NOT NULL` on both ledgers) | succeeded |
| `HO-MIGRATED` placeholder branch created | 1 |
| Orphan balances / orphan movements after backfill | **0 / 0** |
| Balance preserved with its values | `available 65`, `reserved 4`, branch `HO-MIGRATED` |
| Movement history preserved and attributed | 3 of 3 |
| Duplicate `(branchId, materialSheetId)` balance | **rejected** by new unique index |
| `prisma migrate diff --from-url … --exit-code` | **`No difference detected.`** |
| Full DDL on an empty DB + `prisma db seed` | both succeeded |
| `npx jest` (full suite) | **63 passed / 63** |

Application-side changes verified by the suite:

- `InventoryService.recordMovement` / `.reserveForProductionJob` now address balances by
  `branchId_materialSheetId`.
- `InventoryService.listStockBalances(branchId?)` optionally scopes to one branch and returns the
  branch on each row.
- `MaterialsService.getActiveMaterialsCatalog(branchId?)` reads `BranchStock`; with no branch it
  reports `inStock: false` rather than inheriting the legacy `inStockSheets` counter.
- New test asserts the no-branch case is not sellable, proving the bypass is gone.

Checks also run:

- `npx prisma validate` — schema valid.
- `npx prisma format` — applied (whitespace/alignment only; DDL unchanged, re-verified after).
- `npx prisma generate` — client generated successfully against the new schema.
- No identifier exceeds PostgreSQL's 63-character limit (275 identifiers checked).
- All 40 `ALTER TABLE` statements in the draft are `ADD CONSTRAINT ... FOREIGN KEY` only.

---

## How to apply

### Path A — existing database that already matches the old schema

```bash
# 1. Inspect first (optional but recommended)
cat prisma/migrations_draft_2026-11-29_add_branch_colour_procurement.sql

# 2. Apply directly
npx prisma db execute \
  --file prisma/migrations_draft_2026-11-29_add_branch_colour_procurement.sql \
  --schema prisma/schema.prisma

# 3. Regenerate the client
npx prisma generate
```

### Path B — adopt proper migration history (recommended before the next release)

Right now the repo has **no** `prisma/migrations/` directory, which means `prisma migrate deploy`
cannot be used and drift is invisible. To fix that cleanly:

```bash
# 1. Baseline the current production-shaped DB at the OLD schema
npx prisma migrate diff --from-empty \
  --to-schema-datamodel <old-schema.prisma> \
  --script > prisma/migrations/0_init/migration.sql
npx prisma migrate resolve --applied 0_init

# 2. Then convert this draft into a real migration
mkdir -p prisma/migrations/20261129_add_branch_colour_procurement
cp prisma/migrations_draft_2026-11-29_add_branch_colour_procurement.sql \
   prisma/migrations/20261129_add_branch_colour_procurement/migration.sql

# 3. Prove schema and DB agree, then deploy
npx prisma migrate diff --from-migrations prisma/migrations \
  --to-schema-datamodel prisma/schema.prisma --exit-code
npx prisma migrate deploy
```

### Path C — brand-new empty database

```bash
npx prisma db push      # or: prisma migrate deploy once Path B is done
npx prisma db seed
```

---

## Before you apply, decide

The schema is safe to apply, but the **behaviour** depends on the open decisions in
`BUSINESS_RULES_ADDENDUM_2026_11.md` §6:

| ID | Needed for | Impact if undecided |
| :--- | :--- | :--- |
| `DEC-B01` | `BR-BRN-001` | Branch stock seeding strategy unknown |
| `DEC-B02` / `DEC-B03` | `BR-MAT-002` | Sample-approval scope and expiry window |
| `DEC-B04` | `BR-PRC-006` | Default allocation method per cost type |
| `DEC-B05` | `BR-PRC-007` | FX rate source and refresh cadence |
| `DEC-B06` | `BR-FIN-001` | Cheque acceptance policy per risk score |
| `DEC-B07` | `BR-PRC-009` | Channel assignment rules |

---

## Integrity constraints (separate files)

`prisma/constraints/` holds rules that Prisma's schema language cannot express. Prisma **ignores**
`CHECK`, `EXCLUDE` and triggers — it does not model them and does not report them as drift — so
they are safe to keep alongside the schema.

### `constraints/integrity_constraints.sql`

| Constraint | Table | Purpose |
| :--- | :--- | :--- |
| `branch_stocks_item_type_matches_source` | `branch_stocks` | exactly one source FK, matching `item_type` |
| `branch_stocks_item_key_matches_source` | `branch_stocks` | `item_key` must equal `"{item_type}:{id}"` |
| `price_tiers_item_key_matches_source` | `price_tiers` | same guarantee for price tiers |
| `price_tiers_effective_range_valid` | `price_tiers` | no reversed or zero-length windows |
| `price_tiers_no_overlapping_windows` | `price_tiers` | `EXCLUDE USING gist` with `tstzrange(…, '[)')` |

### `constraints/append_only_ledgers.sql`

| Rule / Constraint | Table | Purpose |
| :--- | :--- | :--- |
| `audit_logs_append_only` trigger | `audit_logs` | rejects `UPDATE`/`DELETE` (`BR-SEC-002`) |
| `stock_movements_append_only` trigger | `stock_movements` | rejects `UPDATE`/`DELETE` (`BR-INV-001`) |
| `audit_logs_no_truncate` trigger | `audit_logs` | rejects `TRUNCATE` |
| `stock_movements_no_truncate` trigger | `stock_movements` | rejects `TRUNCATE` |
| `stock_balances_non_negative` | `stock_balances` | `available_qty >= 0 AND reserved_qty >= 0` |
| `stock_transfers_quantity_positive` | `stock_transfers` | `quantity > 0` |
| `stock_transfers_no_self_transfer` | `stock_transfers` | `from_branch_id <> to_branch_id` (`BR-BRN-002`) |
| `payment_settlements_amount_positive` | `payment_settlements` | `amount_sar > 0` |
| `payment_settlements_cheque_complete` | `payment_settlements` | cheque requires number + due date (`BR-FIN-001`) |

Apply both **after** the main draft:

```bash
npx prisma db execute --file prisma/constraints/integrity_constraints.sql   --schema prisma/schema.prisma
npx prisma db execute --file prisma/constraints/append_only_ledgers.sql      --schema prisma/schema.prisma
```

`integrity_constraints.sql` requires the `btree_gist` extension (the file creates it). Effective
windows are half-open `[from, to)`, so an adjacent tier starting exactly when the previous one ends
is allowed.

**Note on privileges:** revoking `UPDATE`/`DELETE` from an application role is a no-op when Prisma
connects as the table owner (the common default). That is why the triggers exist — they reject
mutations even for the owner.

---

## Known follow-ups (not in this draft)

1. **`BranchStock.itemKey` / `PriceTier.itemKey`** must be populated by the application as
   `"{itemType}:{id}"` (e.g. `MATERIAL_SHEET:0f3a-...`). They exist because PostgreSQL treats
   `NULL` as distinct in unique indexes, so a plain multi-column unique over nullable FK columns
   would NOT prevent duplicate rows. **This is now enforced at the DB level** by the CHECK
   constraints in `prisma/constraints/integrity_constraints.sql`; application code must still
   write the value correctly or the insert will be rejected.
2. **`prisma format` reflow** — running it reformats the whole file (~615 real lines of change
   appear as ~1,660). Use `git diff -w` when reviewing `schema.prisma`.
3. **`StockBalance` is now branch-keyed.** Both `stock_balances` and `stock_movements` carry a
   required `branchId`, and `stock_balances` is unique on `(branchId, materialSheetId)` instead of
   `(companyId, materialSheetId)`. Historical rows are attributed to the company's oldest branch
   (or an auto-created `HO-MIGRATED` Head Office branch) before `SET NOT NULL` runs.
   `MaterialsService.getActiveMaterialsCatalog(branchId)` now reads availability from `BranchStock`
   and reports `inStock: false` when no branch context is supplied — the legacy `inStockSheets`
   counter is no longer trusted for availability.
4. **Legacy denormalised columns still exist but are no longer authoritative.**
   (`material_sheets.in_stock_sheets`, `hardware_items.in_stock_qty`,
   `edge_bandings.in_stock_meters`, `material_sheets.cost_per_sheet_sar`.) They remain for
   backwards compatibility and seeding only. Nothing in `src/` reads them for availability any
   more; they should be dropped once reporting is migrated to `branch_stocks`.
5. **`StockBalance` is Int-quantity, `BranchStock` is Decimal.** Materials sheet balances are whole
   sheets, which works, but edge-banding and hardware sold in metres or partial units will need
   `StockBalance` moved to `Decimal` or routed through `BranchStock` exclusively.
6. **Seed data now covers the new domain.** `prisma/seed.ts` seeds four branches
   (`RUH-HQ`, `JED-SHOW`, `DMM-SHOW`, `RUH-FACTORY`), 14 `branch_stocks` rows, 3 colour
   catalogues with 5 swatches plus showroom swatch stock, 3 suppliers, 2 FX rates,
   4 UOM conversions and 5 retail price tiers. It is **idempotent** — running it twice leaves
   identical row counts (verified).
7. **`payment_settlements.invoice_id`** is now a real relation, and settlements now drive the
   order balance end to end:
   - `SettlementService.record()` registers an instrument. Cash/POS/card/transfer are born
     `CLEARED`; a cheque with a future due date is `DEPOSITED`, otherwise `PENDING`.
   - `SettlementService.transitionStatus()` moves it `DEPOSITED → CLEARED` or `→ BOUNCED`
     (cheques only), reversing the order credit on a bounce and reapplying dispatch hold when
     money is outstanding again.
   - `SettlementService.recomputeOrderBalance()` is the **single write path** for
     `Order.paid_amount_sar` / `due_amount_sar`, summing `CLEARED` settlements only.
     `PaymentService.handleWebhook` now converts a gateway capture into a `CLEARED` settlement and
     calls the same function — previously it incremented `paidAmountSar` directly, which would
     have double-counted money once a second writer existed.
   - API: `POST /api/v1/admin/settlements`, `PATCH /api/v1/admin/settlements/status`,
     `GET /api/v1/admin/orders/{orderId}/outstanding`.
   - Tests: `src/modules/payments/__tests__/settlement.test.ts` (5 cases).
8. **`BR-FIN-002` multi-order allocation is implemented in `SettlementService`.** One settlement can
   split across multiple orders via `allocations[]`; the sum must equal `amountSar` exactly and is
   persisted in `allocation_json`. Covered by `settlement.test.ts`.
9. **`BR-MAT-002` sample approval flow is implemented** (`SampleApprovalService` + `/api/v1/sample-box/approval`).
   Requests create a `SENT` approval token tied to a sample-box customer+swatch; resolve approves/rejects and
   enforces expiry. Covered by `sample-approval.test.ts`.
10. **`BR-PRC-006` landed cost allocation is implemented** (`LandedCostService` + `/api/v1/procurement/shipments/{shipmentId}/allocate-landed-cost`).
    Allocates shipment cost lines by value/weight/CBM/even split, replaces prior allocations for the shipment,
    and stores per-line cost delta. Covered by `landed-cost.test.ts`.

---

## Changes found by running the seed against a real database

Seeding into a constrained PostgreSQL surfaced three issues that schema validation alone
could not:

1. **`integrity_constraints.sql` was not idempotent.** Re-running it failed with
   `constraint … already exists`. Every `ADD CONSTRAINT` is now preceded by
   `DROP CONSTRAINT IF EXISTS`, matching the pattern already used in
   `append_only_ledgers.sql`. Verified by running the file twice in a row.

2. **The `PriceTier` exclusion constraint was over-restrictive.** `BR-PRC-009` originally
   forbade any overlapping tier for the same channel + item, which made a quantity ladder
   impossible: the rungs *qty 1 → 125 SAR* and *qty 20 → 118 SAR* are both valid on the same
   date. The constraint now includes `min_quantity` in its equality set, so:
   - different quantity rungs in the same window → **allowed** (a volume ladder)
   - the same rung with an overlapping window → **rejected** (a rate revision must start a new
     window, not amend history)

   `BR-PRC-009` in `docs/requirements/BUSINESS_RULES_ADDENDUM_2026_11.md` was corrected to state
   this distinction explicitly. Six behavioural cases were verified live:

   | Case | Expected | Result |
   | :--- | :--- | :--- |
   | Rung 1 closed window | allow | allowed |
   | Rung 20, same window | allow | allowed |
   | Revision starting at the exact close boundary | allow | allowed |
   | Revision overlapping the existing rung | reject | rejected by EXCLUDE |
   | Reversed window | reject | rejected by CHECK |
   | Different channel, same window and rung | allow | allowed |

3. **The seed itself was not idempotent.** The price-tier upsert looked for a row with
   `effective_to: null`, so a closed historical window was treated as missing and re-inserted,
   tripping the exclusion constraint on the second run. The lookup now keys on
   `channel + itemKey + minQuantity + effectiveFrom`, which is the natural key. Running the seed
   twice produces identical counts.
