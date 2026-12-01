-- -------------------------------------------------------------
-- Append-only enforcement for audit and inventory ledgers
--
-- Implements ADR-001 §4.3 and these business rules:
--   BR-SEC-002  Immutable Audit Trail
--   BR-INV-001  Auditable Stock Movements Only
--
-- Prisma cannot express database privileges, so this lives in SQL.
-- It is idempotent: safe to re-run.
--
-- IMPORTANT: replace :app_role with the actual PostgreSQL role your
-- application connects as (see DATABASE_URL). The default Prisma setup
-- often connects as the schema owner, in which case a REVOKE on that
-- role is a no-op because owners bypass grants. Create a dedicated
-- application role first if you want this to actually bite.
-- -------------------------------------------------------------

-- 1. Resolve the role that Prisma connects as, then revoke mutation rights.
--    Uncomment and set explicitly when running manually:
--
-- REVOKE UPDATE, DELETE, TRUNCATE ON TABLE "audit_logs"      FROM satco_app;
-- REVOKE UPDATE, DELETE, TRUNCATE ON TABLE "stock_movements" FROM satco_app;

-- 2. Belt-and-braces: a trigger that rejects mutation regardless of grants.
--    This works even when the application connects as the table owner,
--    which is the common Prisma default.

CREATE OR REPLACE FUNCTION satco_reject_mutation() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION
    'Table %.% is append-only (BR-SEC-002 / BR-INV-001); % is not permitted',
    TG_TABLE_SCHEMA, TG_TABLE_NAME, TG_OP
    USING ERRCODE = 'restrict_violation';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS audit_logs_append_only ON "audit_logs";
CREATE TRIGGER audit_logs_append_only
  BEFORE UPDATE OR DELETE ON "audit_logs"
  FOR EACH ROW EXECUTE FUNCTION satco_reject_mutation();

DROP TRIGGER IF EXISTS stock_movements_append_only ON "stock_movements";
CREATE TRIGGER stock_movements_append_only
  BEFORE UPDATE OR DELETE ON "stock_movements"
  FOR EACH ROW EXECUTE FUNCTION satco_reject_mutation();

-- TRUNCATE is not covered by row-level triggers; it needs a statement trigger.
CREATE OR REPLACE FUNCTION satco_reject_truncate() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION
    'Table %.% is append-only (BR-SEC-002 / BR-INV-001); TRUNCATE is not permitted',
    TG_TABLE_SCHEMA, TG_TABLE_NAME
    USING ERRCODE = 'restrict_violation';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS audit_logs_no_truncate ON "audit_logs";
CREATE TRIGGER audit_logs_no_truncate
  BEFORE TRUNCATE ON "audit_logs"
  FOR EACH STATEMENT EXECUTE FUNCTION satco_reject_truncate();

DROP TRIGGER IF EXISTS stock_movements_no_truncate ON "stock_movements";
CREATE TRIGGER stock_movements_no_truncate
  BEFORE TRUNCATE ON "stock_movements"
  FOR EACH STATEMENT EXECUTE FUNCTION satco_reject_truncate();

-- 3. Reinforce the existing no-negative-stock rule at the DB level (BR-INV-001).
ALTER TABLE "stock_balances"
  DROP CONSTRAINT IF EXISTS stock_balances_non_negative;
ALTER TABLE "stock_balances"
  ADD CONSTRAINT stock_balances_non_negative CHECK (
    available_qty >= 0 AND reserved_qty >= 0
  );

-- 4. Reinforce the physical-bounds rule for stock transfers (BR-BRN-002).
ALTER TABLE "stock_transfers"
  DROP CONSTRAINT IF EXISTS stock_transfers_quantity_positive;
ALTER TABLE "stock_transfers"
  ADD CONSTRAINT stock_transfers_quantity_positive CHECK (quantity > 0);

ALTER TABLE "stock_transfers"
  DROP CONSTRAINT IF EXISTS stock_transfers_no_self_transfer;
ALTER TABLE "stock_transfers"
  ADD CONSTRAINT stock_transfers_no_self_transfer CHECK (from_branch_id <> to_branch_id);

-- 5. Settlement amounts must be strictly positive (BR-FIN-001).
ALTER TABLE "payment_settlements"
  DROP CONSTRAINT IF EXISTS payment_settlements_amount_positive;
ALTER TABLE "payment_settlements"
  ADD CONSTRAINT payment_settlements_amount_positive CHECK (amount_sar > 0);

-- 6. A cheque must carry its number and due date (BR-FIN-001).
ALTER TABLE "payment_settlements"
  DROP CONSTRAINT IF EXISTS payment_settlements_cheque_complete;
ALTER TABLE "payment_settlements"
  ADD CONSTRAINT payment_settlements_cheque_complete CHECK (
    method <> 'CHEQUE'
    OR (cheque_number IS NOT NULL AND cheque_due_date IS NOT NULL)
  );
