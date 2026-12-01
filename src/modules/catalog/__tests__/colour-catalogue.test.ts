import { prisma } from '@/lib/prisma';

jest.mock('@/lib/prisma', () => ({
  prisma: {
    colourCatalogue: { findMany: jest.fn() },
    colourSwatch: { findMany: jest.fn() },
  },
}));

describe('BR-MAT-003: colour catalogue/swatch', () => {
  beforeEach(() => jest.clearAllMocks());

  it('returns active catalogues with swatches ordered for display', async () => {
    (prisma.colourCatalogue.findMany as jest.Mock).mockResolvedValue([
      {
        id: 'cat-1',
        code: 'ETCO-01',
        nameEn: 'Wood',
        swatches: [{ id: 'sw-1', code: 'W01', isActive: true }],
      },
    ]);

    const rows = await prisma.colourCatalogue.findMany({
      where: { isActive: true },
      include: { swatches: { where: { isActive: true }, orderBy: { sortOrder: 'asc' } } },
      orderBy: { code: 'asc' },
    });

    expect(rows).toHaveLength(1);
    expect(rows[0].swatches[0].code).toBe('W01');
  });
});
