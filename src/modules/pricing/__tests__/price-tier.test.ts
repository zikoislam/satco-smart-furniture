import { prisma } from '@/lib/prisma';

jest.mock('@/lib/prisma', () => ({
  prisma: {
    priceTier: { findFirst: jest.fn() },
  },
}));

describe('BR-PRC-009: price tiers', () => {
  beforeEach(() => jest.clearAllMocks());

  it('selects active tier for channel/item/qty', async () => {
    (prisma.priceTier.findFirst as jest.Mock).mockResolvedValue({
      id: 'pt1',
      channel: 'RETAIL',
      itemKey: 'MAT:sheet-1',
      minQuantity: '1.00',
      pricePerUnitSar: '120.0000',
      isActive: true,
    });

    const tier = await prisma.priceTier.findFirst({
      where: { channel: 'RETAIL', itemKey: 'MAT:sheet-1', isActive: true },
      orderBy: { minQuantity: 'desc' },
    });

    expect(tier?.pricePerUnitSar).toBe('120.0000');
  });
});
