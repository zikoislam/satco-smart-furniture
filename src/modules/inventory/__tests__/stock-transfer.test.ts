import { StockTransferService } from '../stock-transfer.service';

const mockTx: any = {
  company: { findFirst: jest.fn().mockResolvedValue({ id: 'co1' }) },
  branch: { findUnique: jest.fn() },
  stockTransfer: { create: jest.fn(), findUnique: jest.fn(), update: jest.fn() },
  branchStock: { findFirst: jest.fn(), create: jest.fn(), update: jest.fn() },
  auditLog: { create: jest.fn() },
};

jest.mock('@/lib/prisma', () => ({
  prisma: { $transaction: jest.fn(async (cb: any) => cb(mockTx)) },
}));

describe('BR-BRN-002: stock transfer', () => {
  beforeEach(() => jest.clearAllMocks());

  it('creates a draft transfer', async () => {
    mockTx.branch.findUnique
      .mockResolvedValueOnce({ id: 'b1', isActive: true })
      .mockResolvedValueOnce({ id: 'b2', isActive: true });
    mockTx.stockTransfer.create.mockResolvedValue({ id: 't1', transferNumber: 'TRF-1', status: 'DRAFT' });

    const result = await StockTransferService.create('u1', {
      fromBranchId: '11111111-1111-4111-8111-111111111111',
      toBranchId: '22222222-2222-4222-8222-222222222222',
      itemType: 'MATERIAL_SHEET',
      materialSheetId: '33333333-3333-4333-8333-333333333333',
      quantity: 5,
    });

    expect(result.status).toBe('DRAFT');
    expect(mockTx.stockTransfer.create).toHaveBeenCalled();
  });

  it('rejects same source/destination branch', async () => {
    await expect(
      StockTransferService.create('u1', {
        fromBranchId: '11111111-1111-4111-8111-111111111111',
        toBranchId: '11111111-1111-4111-8111-111111111111',
        itemType: 'MATERIAL_SHEET',
        materialSheetId: '33333333-3333-4333-8333-333333333333',
        quantity: 1,
      })
    ).rejects.toThrow();
  });
});
