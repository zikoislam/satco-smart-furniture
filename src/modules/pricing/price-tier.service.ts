import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { Decimal, toDecimal } from '@/lib/decimal';
import { NotFoundError } from '@/lib/api/errors';

export const ResolvePriceTierSchema = z.object({
  channel: z.enum(['RETAIL', 'WHOLESALE', 'CONTRACTOR', 'PROJECT']),
  itemKey: z.string().min(1),
  quantity: z.number().positive().default(1),
  at: z.string().datetime().optional(),
});

export class PriceTierService {
  /** BR-PRC-009: resolve best active tier for channel/item/qty at time. */
  public static async resolve(rawInput: z.infer<typeof ResolvePriceTierSchema>) {
    const input = ResolvePriceTierSchema.parse(rawInput);
    const at = input.at ? new Date(input.at) : new Date();
    const qty = toDecimal(input.quantity);

    const tiers = await prisma.priceTier.findMany({
      where: {
        channel: input.channel,
        itemKey: input.itemKey,
        isActive: true,
        effectiveFrom: { lte: at },
        OR: [{ effectiveTo: null }, { effectiveTo: { gte: at } }],
      },
      orderBy: [{ minQuantity: 'desc' }, { effectiveFrom: 'desc' }],
    });

    const match = tiers.find((t) => qty.greaterThanOrEqualTo(toDecimal(t.minQuantity.toString())));
    if (!match) throw new NotFoundError('No price tier found', 'PRICE_TIER_NOT_FOUND');

    return {
      priceTierId: match.id,
      channel: match.channel,
      itemKey: match.itemKey,
      minQuantity: toDecimal(match.minQuantity.toString()).toFixed(2),
      pricePerUnitSar: toDecimal(match.pricePerUnitSar.toString()).toFixed(4),
      uomCode: match.uomCode,
    };
  }
}
