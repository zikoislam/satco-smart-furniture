import { z } from 'zod';
import { CostAllocationMethod } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { Decimal, toDecimal } from '@/lib/decimal';
import { DomainRuleError, NotFoundError } from '@/lib/api/errors';

export const AllocateLandedCostSchema = z.object({
  shipmentId: z.string().uuid(),
  allocationMethod: z.enum(['BY_VALUE', 'BY_WEIGHT', 'BY_CBM', 'EVEN_SPLIT']).default('BY_VALUE'),
  applyToMaterialCost: z.boolean().default(false),
});

export class LandedCostService {
  /**
   * BR-PRC-006: allocate shipment cost lines across shipment lines and persist
   * `landed_cost_allocations`. Re-running replaces prior allocations for the shipment.
   */
  public static async allocate(rawInput: z.infer<typeof AllocateLandedCostSchema>) {
    const input = AllocateLandedCostSchema.parse(rawInput);

    return prisma.$transaction(async (tx) => {
      const shipment = await tx.shipment.findUnique({
        where: { id: input.shipmentId },
        include: { lines: true, costLines: true },
      });
      if (!shipment) {
        throw new NotFoundError('Shipment not found', 'SHIPMENT_NOT_FOUND');
      }
      if (shipment.lines.length === 0) {
        throw new DomainRuleError('SHIPMENT_HAS_NO_LINES', 'Shipment has no lines to allocate to', undefined, 422);
      }
      if (shipment.costLines.length === 0) {
        throw new DomainRuleError('SHIPMENT_HAS_NO_COSTS', 'Shipment has no cost lines to allocate', undefined, 422);
      }

      const totalCost = shipment.costLines.reduce(
        (sum, c) => sum.plus(toDecimal(c.amountSar.toString())),
        new Decimal(0)
      );

      const weights = shipment.lines.map((line) => this.weightFor(line, input.allocationMethod));
      const weightSum = weights.reduce((s, w) => s.plus(w), new Decimal(0));
      if (weightSum.lessThanOrEqualTo(0)) {
        throw new DomainRuleError(
          'ALLOCATION_BASIS_ZERO',
          `Cannot allocate by ${input.allocationMethod}: total basis is zero`,
          undefined,
          422
        );
      }

      await tx.landedCostAllocation.deleteMany({ where: { shipmentId: shipment.id } });

      let allocatedSoFar = new Decimal(0);
      const rows = shipment.lines.map((line, idx) => {
        const w = weights[idx];
        const isLast = idx === shipment.lines.length - 1;
        const share = isLast ? totalCost.minus(allocatedSoFar) : totalCost.mul(w).div(weightSum);
        allocatedSoFar = allocatedSoFar.plus(share);
        const qty = toDecimal(line.quantity.toString());
        const unitDelta = qty.greaterThan(0) ? share.div(qty) : new Decimal(0);

        return {
          companyId: shipment.companyId,
          shipmentId: shipment.id,
          shipmentLineId: line.id,
          materialSheetId: line.materialSheetId,
          allocationMethod: input.allocationMethod as CostAllocationMethod,
          allocatedCostSar: share.toFixed(4),
          unitCostDeltaSar: unitDelta.toFixed(4),
        };
      });

      await tx.landedCostAllocation.createMany({ data: rows });

      if (input.applyToMaterialCost) {
        for (const row of rows) {
          if (!row.materialSheetId) continue;
          const sheet = await tx.materialSheet.findUnique({ where: { id: row.materialSheetId }, select: { id: true, costPerSheetSar: true } });
          if (!sheet) continue;
          const next = toDecimal(sheet.costPerSheetSar.toString()).plus(toDecimal(row.unitCostDeltaSar));
          await tx.materialSheet.update({ where: { id: sheet.id }, data: { costPerSheetSar: next.toFixed(4) } });
        }
      }

      return {
        shipmentId: shipment.id,
        allocationMethod: input.allocationMethod,
        totalCostSar: totalCost.toFixed(2),
        allocations: rows.map((r) => ({
          shipmentLineId: r.shipmentLineId,
          allocatedCostSar: toDecimal(r.allocatedCostSar).toFixed(2),
          unitCostDeltaSar: toDecimal(r.unitCostDeltaSar).toFixed(4),
        })),
      };
    });
  }

  private static weightFor(
    line: { declaredValueSar: unknown; weightKg: unknown; cbm: unknown },
    method: string
  ): Decimal {
    switch (method) {
      case 'BY_WEIGHT':
        return toDecimal((line.weightKg as any)?.toString?.() ?? '0');
      case 'BY_CBM':
        return toDecimal((line.cbm as any)?.toString?.() ?? '0');
      case 'EVEN_SPLIT':
        return new Decimal(1);
      case 'BY_VALUE':
      default:
        return toDecimal((line.declaredValueSar as any)?.toString?.() ?? '0');
    }
  }
}
