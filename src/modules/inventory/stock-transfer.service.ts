import { z } from 'zod';
import { BranchStockItemType, Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { Decimal, toDecimal } from '@/lib/decimal';
import { DomainRuleError, NotFoundError } from '@/lib/api/errors';

const itemRef = {
  materialSheetId: z.string().uuid().optional(),
  hardwareItemId: z.string().uuid().optional(),
  edgeBandingId: z.string().uuid().optional(),
  colourSwatchId: z.string().uuid().optional(),
};

export const CreateStockTransferSchema = z.object({
  fromBranchId: z.string().uuid(),
  toBranchId: z.string().uuid(),
  itemType: z.enum(['MATERIAL_SHEET', 'HARDWARE', 'EDGE_BANDING', 'COLOUR_SWATCH']),
  quantity: z.number().positive(),
  notes: z.string().max(500).optional(),
  ...itemRef,
}).refine((d) => d.fromBranchId !== d.toBranchId, {
  message: 'fromBranchId and toBranchId must differ (BR-BRN-002)',
  path: ['toBranchId'],
});

export const ReceiveStockTransferSchema = z.object({
  transferId: z.string().uuid(),
  receivedQty: z.number().positive(),
});

type Tx = Prisma.TransactionClient;

function itemWhere(input: z.infer<typeof CreateStockTransferSchema>) {
  return {
    materialSheetId: input.materialSheetId ?? null,
    hardwareItemId: input.hardwareItemId ?? null,
    edgeBandingId: input.edgeBandingId ?? null,
    colourSwatchId: input.colourSwatchId ?? null,
  };
}

const TRANSITIONS: Record<string, string[]> = {
  DRAFT: ['PENDING_APPROVAL', 'CANCELLED'],
  PENDING_APPROVAL: ['APPROVED', 'CANCELLED'],
  APPROVED: ['IN_TRANSIT', 'CANCELLED'],
  IN_TRANSIT: ['PARTIALLY_RECEIVED', 'RECEIVED', 'CANCELLED'],
  PARTIALLY_RECEIVED: ['PARTIALLY_RECEIVED', 'RECEIVED', 'CANCELLED'],
  RECEIVED: [],
  CANCELLED: [],
};

export class StockTransferService {
  /** BR-BRN-002: creates a DRAFT transfer; stock is not moved until dispatch/receive. */
  public static async create(actorId: string, rawInput: z.infer<typeof CreateStockTransferSchema>) {
    const input = CreateStockTransferSchema.parse(rawInput);
    this.assertItemRef(input.itemType as BranchStockItemType, input);

    return prisma.$transaction(async (tx) => {
      const [from, to] = await Promise.all([
        tx.branch.findUnique({ where: { id: input.fromBranchId }, select: { id: true, isActive: true } }),
        tx.branch.findUnique({ where: { id: input.toBranchId }, select: { id: true, isActive: true } }),
      ]);
      if (!from?.isActive) throw new NotFoundError('Source branch not found', 'BRANCH_NOT_FOUND');
      if (!to?.isActive) throw new NotFoundError('Destination branch not found', 'BRANCH_NOT_FOUND');

      const transferNumber = `TRF-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      const transfer = await tx.stockTransfer.create({
        data: {
          transferNumber,
          fromBranchId: input.fromBranchId,
          toBranchId: input.toBranchId,
          itemType: input.itemType as BranchStockItemType,
          ...itemWhere(input),
          quantity: toDecimal(input.quantity).toFixed(2),
          status: 'DRAFT',
          requestedById: actorId,
          notes: input.notes ?? null,
        },
      });
      await this.audit(tx, actorId, transfer.id, 'CREATE', null, 'DRAFT');
      return { transferId: transfer.id, transferNumber: transfer.transferNumber, status: transfer.status };
    });
  }

  public static async submit(actorId: string, transferId: string) {
    return this.simpleTransition(actorId, transferId, 'PENDING_APPROVAL');
  }

  public static async approve(actorId: string, transferId: string) {
    return prisma.$transaction(async (tx) => {
      const t = await this.getAndAssert(tx, transferId, 'APPROVED');
      const updated = await tx.stockTransfer.update({
        where: { id: t.id },
        data: { status: 'APPROVED', approvedById: actorId },
      });
      await this.audit(tx, actorId, t.id, 'APPROVE', t.status, 'APPROVED');
      return { transferId: updated.id, status: updated.status };
    });
  }

  public static async cancel(actorId: string, transferId: string, reason?: string) {
    return prisma.$transaction(async (tx) => {
      const t = await tx.stockTransfer.findUnique({ where: { id: transferId } });
      if (!t) throw new NotFoundError('Stock transfer not found', 'STOCK_TRANSFER_NOT_FOUND');
      this.assertTransition(t.status, 'CANCELLED');

      // If already in transit, return remaining in-transit qty back to source available.
      const inTransit = toDecimal(t.qtyInTransit.toString());
      if ((t.status === 'IN_TRANSIT' || t.status === 'PARTIALLY_RECEIVED') && inTransit.greaterThan(0)) {
        await this.adjustBranchStock(tx, t.fromBranchId, t, inTransit, new Decimal(0));
      }

      const updated = await tx.stockTransfer.update({
        where: { id: t.id },
        data: {
          status: 'CANCELLED',
          qtyInTransit: '0.00',
          notes: reason ? [t.notes, `Cancelled: ${reason}`].filter(Boolean).join('\n') : t.notes,
        },
      });
      await this.audit(tx, actorId, t.id, 'CANCEL', t.status, 'CANCELLED', reason);
      return { transferId: updated.id, status: updated.status };
    });
  }

  /** Dispatch: moves quantity from available to in-transit at source branch. */
  public static async dispatch(actorId: string, transferId: string) {
    return prisma.$transaction(async (tx) => {
      const t = await this.getAndAssert(tx, transferId, 'IN_TRANSIT');

      const qty = toDecimal(t.quantity.toString());
      await this.adjustBranchStock(tx, t.fromBranchId, t, qty.neg(), new Decimal(0));

      const updated = await tx.stockTransfer.update({
        where: { id: t.id },
        data: {
          status: 'IN_TRANSIT',
          approvedById: t.approvedById ?? actorId,
          dispatchedAt: new Date(),
          qtyInTransit: qty.toFixed(2),
        },
      });
      await this.audit(tx, actorId, t.id, 'DISPATCH', t.status, 'IN_TRANSIT');
      return { transferId: updated.id, status: updated.status };
    });
  }

  /** Receive: moves in-transit into destination available; supports partial receive. */
  public static async receive(actorId: string, rawInput: z.infer<typeof ReceiveStockTransferSchema>) {
    const input = ReceiveStockTransferSchema.parse(rawInput);
    return prisma.$transaction(async (tx) => {
      const t = await tx.stockTransfer.findUnique({ where: { id: input.transferId } });
      if (!t) throw new NotFoundError('Stock transfer not found', 'STOCK_TRANSFER_NOT_FOUND');
      if (t.status !== 'IN_TRANSIT' && t.status !== 'PARTIALLY_RECEIVED') {
        throw new DomainRuleError('TRANSFER_NOT_RECEIVABLE', `Transfer is ${t.status}`, undefined, 409);
      }

      const recv = toDecimal(input.receivedQty);
      const remaining = toDecimal(t.qtyInTransit.toString());
      if (recv.greaterThan(remaining)) {
        throw new DomainRuleError('RECEIVE_QTY_EXCEEDS_IN_TRANSIT', 'Received qty exceeds in-transit qty', undefined, 422);
      }

      await this.adjustBranchStock(tx, t.toBranchId, t, recv, new Decimal(0));

      const newReceived = toDecimal(t.qtyReceived.toString()).plus(recv);
      const newInTransit = remaining.minus(recv);
      const done = newInTransit.lessThanOrEqualTo(0);
      const nextStatus = done ? 'RECEIVED' : 'PARTIALLY_RECEIVED';

      const updated = await tx.stockTransfer.update({
        where: { id: t.id },
        data: {
          status: nextStatus,
          qtyReceived: newReceived.toFixed(2),
          qtyInTransit: Decimal.max(new Decimal(0), newInTransit).toFixed(2),
          receivedAt: done ? new Date() : t.receivedAt,
        },
      });
      await this.audit(tx, actorId, t.id, 'RECEIVE', t.status, nextStatus, `receivedQty=${recv.toFixed(2)}`);
      return { transferId: updated.id, status: updated.status, receivedQty: newReceived.toFixed(2) };
    });
  }

  private static async simpleTransition(actorId: string, transferId: string, next: 'PENDING_APPROVAL') {
    return prisma.$transaction(async (tx) => {
      const t = await this.getAndAssert(tx, transferId, next);
      const updated = await tx.stockTransfer.update({ where: { id: t.id }, data: { status: next } });
      await this.audit(tx, actorId, t.id, next, t.status, next);
      return { transferId: updated.id, status: updated.status };
    });
  }

  private static async getAndAssert(tx: Tx, transferId: string, next: string) {
    const t = await tx.stockTransfer.findUnique({ where: { id: transferId } });
    if (!t) throw new NotFoundError('Stock transfer not found', 'STOCK_TRANSFER_NOT_FOUND');
    this.assertTransition(t.status, next);
    return t;
  }

  private static assertTransition(from: string, to: string) {
    const allowed = TRANSITIONS[from] ?? [];
    if (!allowed.includes(to)) {
      throw new DomainRuleError('TRANSFER_STATUS_TRANSITION_INVALID', `Cannot move transfer from ${from} to ${to}`, { from, to }, 409);
    }
  }

  private static async audit(tx: Tx, actorId: string, entityId: string, action: string, from: string | null, to: string, note?: string) {
    const company = await tx.company.findFirst({ select: { id: true } });
    if (!company) return;
    await tx.auditLog.create({
      data: {
        companyId: company.id,
        actorId,
        action: `STOCK_TRANSFER_${action}`,
        entityName: 'StockTransfer',
        entityId,
        beforeJson: from ? ({ status: from } as Prisma.InputJsonValue) : undefined,
        afterJson: ({ status: to, note } as Prisma.InputJsonValue),
      },
    });
  }

  private static assertItemRef(type: BranchStockItemType, input: any) {
    const map: Record<BranchStockItemType, string> = {
      MATERIAL_SHEET: 'materialSheetId',
      HARDWARE: 'hardwareItemId',
      EDGE_BANDING: 'edgeBandingId',
      COLOUR_SWATCH: 'colourSwatchId',
    };
    const key = map[type];
    if (!input[key]) {
      throw new DomainRuleError('TRANSFER_ITEM_REF_REQUIRED', `${key} is required for ${type}`, undefined, 422);
    }
  }

  private static async adjustBranchStock(
    tx: Tx,
    branchId: string,
    t: { itemType: BranchStockItemType; materialSheetId: string | null; hardwareItemId: string | null; edgeBandingId: string | null; colourSwatchId: string | null },
    availableDelta: Decimal,
    reservedDelta: Decimal
  ) {
    const where: Prisma.BranchStockWhereInput = {
      branchId,
      itemType: t.itemType,
      materialSheetId: t.materialSheetId,
      hardwareItemId: t.hardwareItemId,
      edgeBandingId: t.edgeBandingId,
      colourSwatchId: t.colourSwatchId,
    };
    const existing = await tx.branchStock.findFirst({ where });
    if (!existing) {
      if (availableDelta.lessThan(0) || reservedDelta.lessThan(0)) {
        throw new DomainRuleError('INSUFFICIENT_BRANCH_STOCK', 'No branch stock row to debit', undefined, 422);
      }
      await tx.branchStock.create({
        data: {
          branchId,
          itemType: t.itemType,
          materialSheetId: t.materialSheetId,
          hardwareItemId: t.hardwareItemId,
          edgeBandingId: t.edgeBandingId,
          colourSwatchId: t.colourSwatchId,
          itemKey: [t.itemType, t.materialSheetId ?? t.hardwareItemId ?? t.edgeBandingId ?? t.colourSwatchId ?? 'UNKNOWN'].join(':'),
          availableQty: availableDelta.toFixed(2),
          reservedQty: reservedDelta.toFixed(2),
        },
      });
      return;
    }

    const nextAvailable = toDecimal(existing.availableQty.toString()).plus(availableDelta);
    const nextReserved = toDecimal(existing.reservedQty.toString()).plus(reservedDelta);
    if (nextAvailable.lessThan(0) || nextReserved.lessThan(0)) {
      throw new DomainRuleError('INSUFFICIENT_BRANCH_STOCK', 'Branch stock cannot go negative', undefined, 422);
    }

    await tx.branchStock.update({
      where: { id: existing.id },
      data: {
        availableQty: nextAvailable.toFixed(2),
        reservedQty: nextReserved.toFixed(2),
      },
    });
  }
}
