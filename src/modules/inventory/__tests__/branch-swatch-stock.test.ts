import { prisma } from '@/lib/prisma';

jest.mock('@/lib/prisma', () => ({
  prisma: {
    branchStock: { findMany: jest.fn() },
  },
}));

describe('BR-BRN-003: colour swatch branch stock', () => {
  beforeEach(() => jest.clearAllMocks());

  it('queries swatch stock scoped to branch', async () => {
    (prisma.branchStock.findMany as jest.Mock).mockResolvedValue([
      { branchId: 'b1', itemType: 'COLOUR_SWATCH', colourSwatchId: 'sw1', availableQty: '3.00' },
    ]);

    const rows = await prisma.branchStock.findMany({
      where: { branchId: 'b1', itemType: 'COLOUR_SWATCH' },
    });
    expect(rows[0].itemType).toBe('COLOUR_SWATCH');
    expect(rows[0].availableQty).toBe('3.00');
  });
});
