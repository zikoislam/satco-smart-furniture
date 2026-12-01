import { z } from 'zod';
import { ShipmentStatus } from '@prisma/client';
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
}
