import { z } from 'zod';
import { Prisma, ShipmentStatus } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { DomainRuleError, NotFoundError } from '@/lib/api/errors';

export const UpdateShipmentStatusSchema = z.object({
  shipmentId: z.string().uuid(),
  status: z.enum([
    'PLANNED', 'BOOKED', 'IN_TRANSIT', 'ARRIVED_AT_PORT', 'CUSTOMS_CLEARANCE',
    'RECEIVED_IN_WAREHOUSE', 'CLOSED', 'CANCELLED',
  ]),
});

const allowed: Record<ShipmentStatus, ShipmentStatus[]> = {
  PLANNED: ['BOOKED', 'CANCELLED'],
  BOOKED: ['IN_TRANSIT', 'CANCELLED'],
  IN_TRANSIT: ['ARRIVED_AT_PORT', 'CUSTOMS_CLEARANCE', 'RECEIVED_IN_WAREHOUSE'],
  ARRIVED_AT_PORT: ['CUSTOMS_CLEARANCE', 'RECEIVED_IN_WAREHOUSE'],
  CUSTOMS_CLEARANCE: ['RECEIVED_IN_WAREHOUSE'],
  RECEIVED_IN_WAREHOUSE: ['CLOSED'],
  CLOSED: [],
  CANCELLED: [],
};

export class ShipmentService {
  /** BR-PRC-008: controlled shipment lifecycle transitions. */
  public static async updateStatus(rawInput: z.infer<typeof UpdateShipmentStatusSchema>) {
    const input = UpdateShipmentStatusSchema.parse(rawInput);
    const shipment = await prisma.shipment.findUnique({ where: { id: input.shipmentId } });
    if (!shipment) throw new NotFoundError('Shipment not found', 'SHIPMENT_NOT_FOUND');

    const next = input.status as ShipmentStatus;
    if (!(allowed[shipment.status] ?? []).includes(next)) {
      throw new DomainRuleError(
        'SHIPMENT_STATUS_TRANSITION_INVALID',
        `Cannot move shipment from ${shipment.status} to ${next}`,
        { from: shipment.status, to: next },
        409
      );
    }

    const updated = await prisma.shipment.update({
      where: { id: shipment.id },
      data: {
        status: next,
        arrivedAt: next === 'RECEIVED_IN_WAREHOUSE' ? new Date() : shipment.arrivedAt,
      },
    });

    return { shipmentId: updated.id, status: updated.status };
  }
  /** BR-PRC-008: receive shipment into warehouse and increment branch stock. */
  public static async receiveToWarehouse(rawInput: { shipmentId: string; branchId: string; actorId: string }) {
    const input = z.object({ shipmentId: z.string().uuid(), branchId: z.string().uuid(), actorId: z.string().uuid() }).parse(rawInput);
    return prisma.$transaction(async (tx) => {
      const shipment = await tx.shipment.findUnique({ where: { id: input.shipmentId }, include: { lines: true } });
      if (!shipment) throw new NotFoundError('Shipment not found', 'SHIPMENT_NOT_FOUND');
      const branch = await tx.branch.findUnique({ where: { id: input.branchId }, select: { id: true, isActive: true } });
      if (!branch?.isActive) throw new NotFoundError('Branch not found', 'BRANCH_NOT_FOUND');
      const next: ShipmentStatus = 'RECEIVED_IN_WAREHOUSE';
      if (!(allowed[shipment.status] ?? []).includes(next) && shipment.status !== 'RECEIVED_IN_WAREHOUSE') {
        throw new DomainRuleError('SHIPMENT_STATUS_TRANSITION_INVALID', `Cannot receive shipment from ${shipment.status}`, { from: shipment.status, to: next }, 409);
      }
      for (const line of shipment.lines) {
        const qty = Number(line.quantity.toString());
        const where: Prisma.BranchStockWhereInput = { branchId: input.branchId, itemType: line.itemType as any, materialSheetId: line.materialSheetId, hardwareItemId: line.hardwareItemId, edgeBandingId: line.edgeBandingId, colourSwatchId: null };
        const existing = await tx.branchStock.findFirst({ where });
        if (existing) {
          await tx.branchStock.update({ where: { id: existing.id }, data: { availableQty: (Number(existing.availableQty.toString()) + qty).toFixed(2), version: { increment: 1 } } });
        } else {
          const ref = line.materialSheetId ?? line.hardwareItemId ?? line.edgeBandingId ?? line.id;
          await tx.branchStock.create({ data: { branchId: input.branchId, itemType: line.itemType as any, itemKey: `${line.itemType}:${ref}`, materialSheetId: line.materialSheetId, hardwareItemId: line.hardwareItemId, edgeBandingId: line.edgeBandingId, availableQty: qty.toFixed(2), reservedQty: '0.00' } });
        }
      }
      const updated = await tx.shipment.update({ where: { id: shipment.id }, data: { status: 'RECEIVED_IN_WAREHOUSE', arrivedAt: shipment.arrivedAt ?? new Date() } });
      return { shipmentId: updated.id, status: updated.status, receivedLines: shipment.lines.length };
    });
  }
}
