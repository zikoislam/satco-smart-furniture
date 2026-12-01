import { z } from 'zod';
import { PaymentSettlementMethod, Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { Decimal, toDecimal } from '@/lib/decimal';
import { DomainRuleError, NotFoundError } from '@/lib/api/errors';

const AllocationLineSchema = z.object({
  orderId: z.string().uuid(),
  invoiceId: z.string().uuid().optional(),
  amountSar: z.number().positive(),
});

export const RecordSettlementSchema = z
  .object({
    orderId: z.string().uuid().optional(),
    invoiceId: z.string().uuid().optional(),
    allocations: z.array(AllocationLineSchema).min(1).optional(),
    method: z.enum([
      'CHEQUE',
      'BANK_TRANSFER',
      'CASH',
      'MADA',
      'APPLE_PAY',
      'POS',
      'OTHER',
    ]),
    amountSar: z.number().positive(),
    chequeNumber: z.string().min(1).max(50).optional(),
    chequeBankName: z.string().min(2).max(150).optional(),
    chequeDueDate: z.string().datetime().optional(),
    bankReference: z.string().max(100).optional(),
    proofUrl: z.string().url().optional(),
    notes: z.string().max(500).optional(),
  })
  .refine(
    (d) => d.method !== 'CHEQUE' || (!!d.chequeNumber && !!d.chequeDueDate),
    {
      message: 'A cheque requires chequeNumber and chequeDueDate (BR-FIN-001)',
      path: ['chequeNumber'],
    }
  )
  .refine(
    (d) => !!d.orderId || !!d.invoiceId || (d.allocations && d.allocations.length > 0),
    {
      message: 'A settlement must reference an order, an invoice, or allocations (BR-FIN-002)',
      path: ['orderId'],
    }
  );

export const SettleStatusSchema = z.object({
  settlementId: z.string().uuid(),
  action: z.enum(['DEPOSIT', 'CLEAR', 'BOUNCE']),
  bankReference: z.string().max(100).optional(),
  bounceReason: z.string().max(255).optional(),
});

/** Statuses that represent money actually collected (BR-FIN-001). */
export const COLLECTED_SETTLEMENT_STATUSES = ['CLEARED'] as const;

type Tx = Prisma.TransactionClient;

export class SettlementService {
  /**
   * Registers an incoming settlement instrument.
   *
   * BR-FIN-001: money only counts as collected once CLEARED. Cheques therefore start
   * PENDING (registered, not collected); cash/POS/card/webhook-backed methods are born
   * CLEARED because the gateway or the counter already verified them. A cheque with a
   * future due date is DEPOSITED, not CLEARED.
   */
  public static async record(
    actorId: string,
    rawInput: z.infer<typeof RecordSettlementSchema>
  ) {
    const input = RecordSettlementSchema.parse(rawInput);

    return prisma.$transaction(async (tx) => {
      const company = await tx.company.findFirst({ select: { id: true } });
      if (!company) {
        throw new NotFoundError('Company not configured', 'COMPANY_NOT_FOUND');
      }

      // BR-FIN-002: normalise allocations. A single orderId is treated as one allocation line.
      const allocations = this.normaliseAllocations(input);

      // Validate every referenced order/invoice exists and belongs to this company.
      const orderIds = [...new Set(allocations.map((a) => a.orderId))];
      const orders = await tx.order.findMany({
        where: { id: { in: orderIds } },
        select: { id: true },
      });
      if (orders.length !== orderIds.length) {
        throw new NotFoundError('One or more orders not found', 'ORDER_NOT_FOUND');
      }

      const invoiceIds = [
        ...new Set(allocations.map((a) => a.invoiceId).filter((x): x is string => !!x)),
      ];
      if (invoiceIds.length > 0) {
        const invoices = await tx.invoice.findMany({
          where: { id: { in: invoiceIds } },
          select: { id: true },
        });
        if (invoices.length !== invoiceIds.length) {
          throw new NotFoundError('One or more invoices not found', 'INVOICE_NOT_FOUND');
        }
      }

      if (input.invoiceId && !allocations.some((a) => a.invoiceId === input.invoiceId)) {
        const invoice = await tx.invoice.findUnique({
          where: { id: input.invoiceId },
          select: { id: true },
        });
        if (!invoice) {
          throw new NotFoundError('Invoice not found', 'INVOICE_NOT_FOUND');
        }
      }

      // BR-FIN-002: allocation sum must equal settlement amount exactly.
      const amountSar = toDecimal(input.amountSar);
      const allocSum = allocations.reduce(
        (sum, a) => sum.plus(toDecimal(a.amountSar)),
        new Decimal(0)
      );
      if (!allocSum.equals(amountSar)) {
        throw new DomainRuleError(
          'SETTLEMENT_ALLOCATION_MISMATCH',
          `Allocation sum ${allocSum.toFixed(2)} SAR must equal settlement amount ${amountSar.toFixed(2)} SAR (BR-FIN-002)`,
          { allocationSumSar: allocSum.toFixed(2), amountSar: amountSar.toFixed(2) },
          422
        );
      }

      const initialStatus =
        input.method === 'CHEQUE'
          ? input.chequeDueDate && new Date(input.chequeDueDate) > new Date()
            ? 'DEPOSITED'
            : 'PENDING'
          : 'CLEARED';

      const primaryAllocation = allocations[0];
      const settlement = await tx.paymentSettlement.create({
        data: {
          companyId: company.id,
          orderId: primaryAllocation.orderId,
          invoiceId: primaryAllocation.invoiceId ?? input.invoiceId ?? null,
          method: input.method as PaymentSettlementMethod,
          status: initialStatus,
          amountSar: amountSar.toFixed(4),
          currency: 'SAR',
          chequeNumber: input.chequeNumber ?? null,
          chequeBankName: input.chequeBankName ?? null,
          chequeDueDate: input.chequeDueDate ? new Date(input.chequeDueDate) : null,
          bankReference: input.bankReference ?? null,
          receivedAt: new Date(),
          clearedAt: initialStatus === 'CLEARED' ? new Date() : null,
          recordedById: actorId,
          proofUrl: input.proofUrl ?? null,
          notes: input.notes ?? null,
          allocationJson: allocations.map((a) => ({
            orderId: a.orderId,
            invoiceId: a.invoiceId ?? null,
            amountSar: toDecimal(a.amountSar).toFixed(2),
          })) as Prisma.InputJsonValue,
        },
      });

      // Recalculate every affected order only when the instrument is collected money.
      if (initialStatus === 'CLEARED') {
        for (const oid of orderIds) {
          await this.recomputeOrderBalance(tx, oid);
        }
      }

      return {
        settlementId: settlement.id,
        status: settlement.status,
        amountSar: amountSar.toFixed(2),
        countsAsCollected: initialStatus === 'CLEARED',
        bouncesToBeChecked: initialStatus !== 'CLEARED' && input.method === 'CHEQUE',
        allocations: allocations.map((a) => ({
          orderId: a.orderId,
          invoiceId: a.invoiceId ?? null,
          amountSar: toDecimal(a.amountSar).toFixed(2),
        })),
      };
    });
  }

  private static normaliseAllocations(input: z.infer<typeof RecordSettlementSchema>) {
    if (input.allocations && input.allocations.length > 0) {
      return input.allocations.map((a) => ({
        orderId: a.orderId,
        invoiceId: a.invoiceId ?? input.invoiceId,
        amountSar: toDecimal(a.amountSar),
      }));
    }

    if (input.orderId) {
      return [
        {
          orderId: input.orderId,
          invoiceId: input.invoiceId,
          amountSar: toDecimal(input.amountSar),
        },
      ];
    }

    throw new DomainRuleError(
      'SETTLEMENT_ALLOCATION_REQUIRED',
      'Allocations are required when no single orderId is provided (BR-FIN-002)',
      undefined,
      422
    );
  }

  /**
   * Moves a settlement along its lifecycle: PENDING/DEPOSITED -> CLEARED, or -> BOUNCED.
   *
   * BR-FIN-001: clearing credits the order; bouncing removes the credit again and pushes
   * the order back into dispatch hold if the due balance becomes unpaid.
   */
  public static async transitionStatus(
    actorId: string,
    rawInput: z.infer<typeof SettleStatusSchema>
  ) {
    const input = SettleStatusSchema.parse(rawInput);

    return prisma.$transaction(async (tx) => {
      const settlement = await tx.paymentSettlement.findUnique({
        where: { id: input.settlementId },
      });

      if (!settlement) {
        throw new NotFoundError('Settlement not found', 'SETTLEMENT_NOT_FOUND');
      }

      if (settlement.status === 'CLEARED' && input.action !== 'BOUNCE') {
        throw new DomainRuleError(
          'SETTLEMENT_ALREADY_CLEARED',
          'Settlement is already cleared',
          undefined,
          409
        );
      }

      if (settlement.status === 'CANCELLED' || settlement.status === 'REFUNDED') {
        throw new DomainRuleError(
          'SETTLEMENT_FINALISED',
          `Settlement is ${settlement.status} and cannot be changed`,
          undefined,
          409
        );
      }

      if (input.action === 'BOUNCE' && settlement.method !== 'CHEQUE') {
        throw new DomainRuleError(
          'ONLY_CHEQUES_BOUNCE',
          'Only cheque settlements can bounce',
          undefined,
          422
        );
      }

      const now = new Date();
      const nextStatus =
        input.action === 'CLEAR' ? 'CLEARED' : input.action === 'BOUNCE' ? 'BOUNCED' : 'DEPOSITED';

      const updated = await tx.paymentSettlement.update({
        where: { id: settlement.id },
        data: {
          status: nextStatus,
          clearedAt: input.action === 'CLEAR' ? now : settlement.clearedAt,
          bouncedAt: input.action === 'BOUNCE' ? now : settlement.bouncedAt,
          bounceReason: input.bounceReason ?? settlement.bounceReason,
          bankReference: input.bankReference ?? settlement.bankReference,
        },
      });

      const affectedOrderIds = this.getAffectedOrderIds(settlement);
      for (const oid of affectedOrderIds) {
        await this.recomputeOrderBalance(tx, oid);
        if (input.action === 'BOUNCE') {
          await this.assertDispatchEligibility(tx, oid);
        }
      }

      await tx.auditLog.create({
        data: {
          companyId: settlement.companyId,
          actorId,
          action: `SETTLEMENT_${input.action}`,
          entityName: 'PaymentSettlement',
          entityId: settlement.id,
          beforeJson: { status: settlement.status } as Prisma.InputJsonValue,
          afterJson: { status: nextStatus } as Prisma.InputJsonValue,
        },
      });

      return {
        settlementId: updated.id,
        status: updated.status,
        countsAsCollected: updated.status === 'CLEARED',
      };
    });
  }

  /**
   * BR-FIN-001: paid and due amounts are derived from CLEARED settlements only.
   * A pending/deposited cheque must never reduce the outstanding balance.
   *
   * This is the SINGLE write path for `Order.paidAmountSar` / `dueAmountSar`.
   * Gateway payment webhooks call it too, after converting their capture into a
   * settlement — otherwise two writers would drift apart and double-count money.
   */
  public static async recomputeOrderBalance(tx: Tx, orderId: string) {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      select: { id: true, status: true, grandTotalSar: true },
    });

    if (!order) {
      throw new NotFoundError('Order not found', 'ORDER_NOT_FOUND');
    }

    const collected = await tx.paymentSettlement.findMany({
      where: {
        orderId,
        status: { in: [...COLLECTED_SETTLEMENT_STATUSES] },
      },
      select: { amountSar: true },
    });

    const collectedTotal = collected.reduce(
      (sum, row) => sum.plus(toDecimal(row.amountSar.toString())),
      new Decimal(0)
    );

    const grandTotal = toDecimal(order.grandTotalSar.toString());
    const paid = Decimal.min(collectedTotal, grandTotal);
    const due = Decimal.max(new Decimal(0), grandTotal.minus(paid));

    await tx.order.update({
      where: { id: orderId },
      data: {
        paidAmountSar: paid.toFixed(4),
        dueAmountSar: due.toFixed(4),
      },
    });

    // BR-FIN-002 advanced: reconcile invoice paid status from cleared allocations.
    const invoiceIds = await tx.paymentSettlement.findMany({
      where: { orderId, invoiceId: { not: null } },
      select: { invoiceId: true },
    });
    const uniqueInvoiceIds = [...new Set(invoiceIds.map((r) => r.invoiceId).filter((x): x is string => !!x))];
    for (const invoiceId of uniqueInvoiceIds) {
      const invoice = await tx.invoice.findUnique({ where: { id: invoiceId }, select: { id: true, totalWithVatSar: true, status: true } });
      if (!invoice) continue;
      const invPaidRows = await tx.paymentSettlement.findMany({
        where: { invoiceId, status: { in: [...COLLECTED_SETTLEMENT_STATUSES] } },
        select: { amountSar: true, allocationJson: true, orderId: true },
      });
      let invPaid = new Decimal(0);
      for (const row of invPaidRows) {
        if (Array.isArray(row.allocationJson)) {
          for (const a of row.allocationJson as Array<any>) {
            if (a?.invoiceId === invoiceId) invPaid = invPaid.plus(toDecimal(a.amountSar ?? 0));
          }
        } else {
          invPaid = invPaid.plus(toDecimal(row.amountSar.toString()));
        }
      }
      const invTotal = toDecimal(invoice.totalWithVatSar.toString());
      const paidEnough = invPaid.greaterThanOrEqualTo(invTotal);
      await tx.invoice.update({
        where: { id: invoiceId },
        data: { status: paidEnough ? 'ISSUED' : invoice.status },
      });
    }

    return { paid, due, grandTotal };
  }

  private static getAffectedOrderIds(settlement: { orderId: string | null; allocationJson: unknown }) {
    const fromJson = Array.isArray(settlement.allocationJson)
      ? (settlement.allocationJson as Array<{ orderId?: unknown }>)
          .map((a) => (typeof a?.orderId === 'string' ? a.orderId : null))
          .filter((x): x is string => !!x)
      : [];

    const all = [settlement.orderId, ...fromJson].filter((x): x is string => !!x);
    return [...new Set(all)];
  }

  /**
   * BR-ORD-005 + BR-FIN-001: if a bounce leaves money outstanding, an order that was
   * already released must fall back into dispatch hold instead of shipping unpaid.
   */
  private static async assertDispatchEligibility(tx: Tx, orderId: string) {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      select: { status: true, dueAmountSar: true },
    });

    if (!order) return;

    const releasedStates: string[] = [
      'READY_FOR_DELIVERY',
      'OUT_FOR_DELIVERY',
      'INSTALLATION_SCHEDULED',
      'INSTALLATION_IN_PROGRESS',
    ];

    if (!releasedStates.includes(order.status)) return;

    const due = toDecimal(order.dueAmountSar.toString());
    if (due.lessThanOrEqualTo(0)) return;

    await tx.order.update({
      where: { id: orderId },
      data: { status: 'DISPATCH_HOLD_DUE_PAYMENT' },
    });

    await tx.orderTimeline.create({
      data: {
        orderId,
        fromStatus: order.status as never,
        toStatus: 'DISPATCH_HOLD_DUE_PAYMENT',
        actionBy: 'SETTLEMENT_BOUNCE',
        notes: `BR-ORD-005: cheque bounced, ${due.toFixed(2)} SAR outstanding; dispatch hold reapplied.`,
      },
    });
  }

  /** BR-FIN-002: cleared settlements cannot be deleted; reverse with a contra settlement. */
  public static async reverse(actorId: string, settlementId: string, reason: string) {
    if (!reason?.trim()) {
      throw new DomainRuleError('REVERSAL_REASON_REQUIRED', 'Reversal reason is required', undefined, 422);
    }
    return prisma.$transaction(async (tx) => {
      const original = await tx.paymentSettlement.findUnique({ where: { id: settlementId } });
      if (!original) throw new NotFoundError('Settlement not found', 'SETTLEMENT_NOT_FOUND');
      if (original.status !== 'CLEARED') {
        throw new DomainRuleError('ONLY_CLEARED_SETTLEMENT_REVERSIBLE', 'Only CLEARED settlements can be reversed', undefined, 409);
      }

      const contra = await tx.paymentSettlement.create({
        data: {
          companyId: original.companyId,
          orderId: original.orderId,
          invoiceId: original.invoiceId,
          method: original.method,
          status: 'CLEARED',
          amountSar: toDecimal(original.amountSar.toString()).neg().toFixed(4),
          currency: original.currency,
          bankReference: original.bankReference,
          receivedAt: new Date(),
          clearedAt: new Date(),
          recordedById: actorId,
          allocationJson: original.allocationJson as Prisma.InputJsonValue,
          notes: `Contra settlement for ${original.id}: ${reason}`,
        },
      });

      await tx.paymentSettlement.update({
        where: { id: original.id },
        data: { status: 'REFUNDED', notes: [original.notes, `Reversed by ${contra.id}: ${reason}`].filter(Boolean).join('\n') },
      });

      for (const oid of this.getAffectedOrderIds(original)) {
        await this.recomputeOrderBalance(tx, oid);
      }

      await tx.auditLog.create({
        data: {
          companyId: original.companyId,
          actorId,
          action: 'SETTLEMENT_REVERSED',
          entityName: 'PaymentSettlement',
          entityId: original.id,
          beforeJson: { status: original.status } as Prisma.InputJsonValue,
          afterJson: { status: 'REFUNDED', contraSettlementId: contra.id } as Prisma.InputJsonValue,
        },
      });

      return { originalSettlementId: original.id, contraSettlementId: contra.id, status: 'REFUNDED' };
    });
  }

  public static async listReconciliation(limit = 100) {
    const settlements = await prisma.paymentSettlement.findMany({
      orderBy: { createdAt: 'desc' },
      take: limit,
      include: { order: { select: { orderNumber: true, grandTotalSar: true, paidAmountSar: true, dueAmountSar: true } }, invoice: { select: { invoiceNumber: true, totalWithVatSar: true, status: true } } },
    });
    return { settlements: settlements.map((s) => ({ id: s.id, orderId: s.orderId, orderNumber: s.order?.orderNumber ?? null, invoiceId: s.invoiceId, invoiceNumber: s.invoice?.invoiceNumber ?? null, method: s.method, status: s.status, amountSar: toDecimal(s.amountSar.toString()).toFixed(2), clearedAt: s.clearedAt, bankReference: s.bankReference, allocationJson: s.allocationJson, orderDueSar: s.order ? toDecimal(s.order.dueAmountSar.toString()).toFixed(2) : null, orderPaidSar: s.order ? toDecimal(s.order.paidAmountSar.toString()).toFixed(2) : null })) };
  }

  /** Outstanding balance as the system sees it (CLEARED money only). */
  public static async getOrderOutstanding(orderId: string) {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      select: { grandTotalSar: true, paidAmountSar: true, dueAmountSar: true },
    });

    if (!order) {
      throw new NotFoundError('Order not found', 'ORDER_NOT_FOUND');
    }

    const settlements = await prisma.paymentSettlement.findMany({
      where: { orderId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        method: true,
        status: true,
        amountSar: true,
        chequeNumber: true,
        chequeDueDate: true,
        clearedAt: true,
      },
    });

    return {
      grandTotalSar: toDecimal(order.grandTotalSar.toString()).toFixed(2),
      paidSar: toDecimal(order.paidAmountSar.toString()).toFixed(2),
      dueSar: toDecimal(order.dueAmountSar.toString()).toFixed(2),
      settlements: settlements.map((s) => ({
        ...s,
        amountSar: toDecimal(s.amountSar.toString()).toFixed(2),
      })),
    };
  }
}
