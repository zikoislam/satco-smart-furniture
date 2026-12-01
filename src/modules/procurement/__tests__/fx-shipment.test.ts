import { FxRateService } from '../fx-rate.service';
import { ShipmentService } from '../shipment.service';

jest.mock('@/lib/prisma', () => ({
  prisma: {
    company: { findFirst: jest.fn() },
    fxRate: { upsert: jest.fn(), findFirst: jest.fn() },
    shipment: { findUnique: jest.fn(), update: jest.fn() },
  },
}));

const { prisma: mockPrisma } = jest.requireMock('@/lib/prisma') as any;

describe('BR-PRC-007: FX rate', () => {
  beforeEach(() => jest.clearAllMocks());

  it('upserts an FX rate', async () => {
    mockPrisma.fxRate.upsert.mockResolvedValue({ id: 'fx1', rate: '3.750000' });
    const result = await FxRateService.upsert('co1', {
      companyId: '11111111-1111-4111-8111-111111111111',
      baseCurrency: 'USD',
      quoteCurrency: 'SAR',
      rate: 3.75,
      effectiveFrom: '2026-11-01T00:00:00.000Z',
    });
    expect(result.fxRateId).toBe('fx1');
  });
});

describe('BR-PRC-008: shipment lifecycle', () => {
  beforeEach(() => jest.clearAllMocks());

  it('rejects invalid transition', async () => {
    mockPrisma.shipment.findUnique.mockResolvedValue({ id: 's1', status: 'PLANNED' });
    await expect(
      ShipmentService.updateStatus({
        shipmentId: '11111111-1111-4111-8111-111111111111',
        status: 'RECEIVED_IN_WAREHOUSE',
      })
    ).rejects.toMatchObject({ code: 'SHIPMENT_STATUS_TRANSITION_INVALID' });
  });

  it('allows valid transition', async () => {
    mockPrisma.shipment.findUnique.mockResolvedValue({ id: 's1', status: 'BOOKED', arrivedAt: null });
    mockPrisma.shipment.update.mockResolvedValue({ id: 's1', status: 'IN_TRANSIT' });
    const result = await ShipmentService.updateStatus({
      shipmentId: '11111111-1111-4111-8111-111111111111',
      status: 'IN_TRANSIT',
    });
    expect(result.status).toBe('IN_TRANSIT');
  });
});
