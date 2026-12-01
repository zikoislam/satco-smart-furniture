import { ShipmentService } from '../shipment.service';

const mockTx: any = {
  shipment: { findUnique: jest.fn(), update: jest.fn() },
  branch: { findUnique: jest.fn() },
  branchStock: { findFirst: jest.fn(), update: jest.fn(), create: jest.fn() },
};

jest.mock('@/lib/prisma', () => ({
  prisma: { $transaction: jest.fn(async (cb: any) => cb(mockTx)) },
}));

describe('BR-PRC-008 hardening: shipment receive', () => {
  beforeEach(() => jest.clearAllMocks());

  it('receives shipment and increments branch stock', async () => {
    mockTx.shipment.findUnique.mockResolvedValue({ id: 's1', status: 'CUSTOMS_CLEARANCE', arrivedAt: null, lines: [{ itemType: 'MATERIAL_SHEET', materialSheetId: 'm1', hardwareItemId: null, edgeBandingId: null, quantity: '5.00' }] });
    mockTx.branch.findUnique.mockResolvedValue({ id: 'b1', isActive: true });
    mockTx.branchStock.findFirst.mockResolvedValue(null);
    mockTx.branchStock.create.mockResolvedValue({});
    mockTx.shipment.update.mockResolvedValue({ id: 's1', status: 'RECEIVED_IN_WAREHOUSE' });

    const res = await ShipmentService.receiveToWarehouse({ shipmentId: '11111111-1111-4111-8111-111111111111', branchId: '22222222-2222-4222-8222-222222222222', actorId: '33333333-3333-4333-8333-333333333333' });
    expect(res.status).toBe('RECEIVED_IN_WAREHOUSE');
    expect(mockTx.branchStock.create).toHaveBeenCalled();
  });
});
