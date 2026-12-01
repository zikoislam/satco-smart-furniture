import { LandedCostService } from '../landed-cost.service';

const mockTx: any = {
  shipment: { findUnique: jest.fn() },
  landedCostAllocation: { deleteMany: jest.fn(), createMany: jest.fn() },
};

jest.mock('@/lib/prisma', () => ({
  prisma: {
    $transaction: jest.fn(async (cb: any) => cb(mockTx)),
  },
}));

describe('BR-PRC-006: Landed cost allocation', () => {
  beforeEach(() => jest.clearAllMocks());

  it('allocates shipment costs by declared value and preserves total', async () => {
    mockTx.shipment.findUnique.mockResolvedValue({
      id: 'sh-1',
      companyId: 'co-1',
      lines: [
        { id: 'l1', materialSheetId: 'm1', quantity: '10.00', declaredValueSar: '1000.0000', weightKg: '100', cbm: '1' },
        { id: 'l2', materialSheetId: 'm2', quantity: '10.00', declaredValueSar: '3000.0000', weightKg: '100', cbm: '1' },
      ],
      costLines: [{ amountSar: '400.0000' }],
    });

    const result = await LandedCostService.allocate({
      shipmentId: '11111111-1111-4111-8111-111111111111',
      allocationMethod: 'BY_VALUE',
      applyToMaterialCost: false,
    });

    expect(result.totalCostSar).toBe('400.00');
    expect(result.allocations).toHaveLength(2);
    expect(result.allocations[0].allocatedCostSar).toBe('100.00');
    expect(result.allocations[1].allocatedCostSar).toBe('300.00');
    expect(mockTx.landedCostAllocation.deleteMany).toHaveBeenCalledWith({
      where: { shipmentId: 'sh-1' },
    });
  });

  it('rejects shipment with no cost lines', async () => {
    mockTx.shipment.findUnique.mockResolvedValue({
      id: 'sh-1',
      companyId: 'co-1',
      lines: [{ id: 'l1', quantity: '1', declaredValueSar: '100', weightKg: '1', cbm: '1' }],
      costLines: [],
    });

    await expect(
      LandedCostService.allocate({
        shipmentId: '11111111-1111-4111-8111-111111111111',
        allocationMethod: 'BY_VALUE',
        applyToMaterialCost: false,
      })
    ).rejects.toMatchObject({ code: 'SHIPMENT_HAS_NO_COSTS' });
  });
});
