import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { toDecimal } from '@/lib/decimal';
import { NotFoundError } from '@/lib/api/errors';

export const UpsertFxRateSchema = z.object({
  companyId: z.string().uuid().optional(),
  baseCurrency: z.string().length(3),
  quoteCurrency: z.string().length(3),
  rate: z.number().positive(),
  effectiveFrom: z.string().datetime(),
  source: z.string().max(100).optional(),
});

export class FxRateService {
  /** BR-PRC-007: store FX rate as a point-in-time fact. */
  public static async upsert(actorCompanyId: string | undefined, rawInput: z.infer<typeof UpsertFxRateSchema>): Promise<{ fxRateId: string; rate: string }> {
    const input = UpsertFxRateSchema.parse(rawInput);
    let companyId = input.companyId ?? actorCompanyId;
    if (!companyId) {
      const company = await prisma.company.findFirst({ select: { id: true } });
      if (!company) throw new NotFoundError('Company not configured', 'COMPANY_NOT_FOUND');
      companyId = company.id;
    }

    const record = await prisma.fxRate.upsert({
      where: {
        companyId_baseCurrency_quoteCurrency_effectiveFrom: {
          companyId,
          baseCurrency: input.baseCurrency.toUpperCase(),
          quoteCurrency: input.quoteCurrency.toUpperCase(),
          effectiveFrom: new Date(input.effectiveFrom),
        },
      },
      update: {
        rate: toDecimal(input.rate).toFixed(6),
        source: input.source ?? null,
      },
      create: {
        companyId,
        baseCurrency: input.baseCurrency.toUpperCase(),
        quoteCurrency: input.quoteCurrency.toUpperCase(),
        rate: toDecimal(input.rate).toFixed(6),
        effectiveFrom: new Date(input.effectiveFrom),
        source: input.source ?? null,
      },
    });

    return { fxRateId: record.id, rate: toDecimal(record.rate.toString()).toFixed(6) };
  }

  public static async getLatest(companyId: string, baseCurrency: string, quoteCurrency: string) {
    const record = await prisma.fxRate.findFirst({
      where: { companyId, baseCurrency: baseCurrency.toUpperCase(), quoteCurrency: quoteCurrency.toUpperCase() },
      orderBy: { effectiveFrom: 'desc' },
    });
    if (!record) throw new NotFoundError('FX rate not found', 'FX_RATE_NOT_FOUND');
    return { fxRateId: record.id, rate: toDecimal(record.rate.toString()).toFixed(6), effectiveFrom: record.effectiveFrom };
  }
  /** BR-PRC-007: manual/ops refresh hook. Real provider integration is env-driven later. */
  public static async refreshFromSource(rawInput: { companyId?: string; baseCurrency: string; quoteCurrency: string; rate: number; source?: string }) {
    return this.upsert(rawInput.companyId, { ...rawInput, effectiveFrom: new Date().toISOString() });
  }
}
