import { SampleApprovalService } from '../sample-approval.service';

jest.mock('@/lib/prisma', () => ({
  prisma: {
    colourSwatch: { findUnique: jest.fn() },
    materialSampleBoxOrder: { findUnique: jest.fn() },
    sampleApproval: { findFirst: jest.fn(), create: jest.fn(), findUnique: jest.fn(), update: jest.fn() },
  },
}));

const { prisma: mockPrisma } = jest.requireMock('@/lib/prisma') as any;

describe('BR-MAT-002: Sample approval', () => {
  beforeEach(() => jest.clearAllMocks());

  it('creates a SENT approval with token and expiry', async () => {
    mockPrisma.colourSwatch.findUnique.mockResolvedValue({ id: 'sw-1', isActive: true });
    mockPrisma.materialSampleBoxOrder.findUnique
      .mockResolvedValueOnce({ id: 'box-1', userId: 'cust-1' })
      .mockResolvedValueOnce({ userId: 'cust-1' });
    mockPrisma.sampleApproval.findFirst.mockResolvedValue(null);
    mockPrisma.sampleApproval.create.mockResolvedValue({
      id: 'apr-1',
      status: 'SAMPLE_DISPATCHED',
      approvalToken: 'tok',
      expiresAt: new Date('2026-12-01T00:00:00Z'),
    });

    const result = await SampleApprovalService.request({
      colourSwatchId: '11111111-1111-4111-8111-111111111111',
      sampleBoxOrderId: '22222222-2222-4222-8222-222222222222',
      expiresInDays: 90,
    });

    expect(result.status).toBe('SAMPLE_DISPATCHED');
    expect(result.reused).toBe(false);
    expect(mockPrisma.sampleApproval.create).toHaveBeenCalled();
  });

  it('rejects approval without customer-identifying sample box', async () => {
    mockPrisma.colourSwatch.findUnique.mockResolvedValue({ id: 'sw-1', isActive: true });
    await expect(
      SampleApprovalService.request({ colourSwatchId: '11111111-1111-4111-8111-111111111111', expiresInDays: 90 })
    ).rejects.toMatchObject({ code: 'SAMPLE_APPROVAL_CUSTOMER_REQUIRED' });
  });

  it('resolves approval to APPROVED', async () => {
    mockPrisma.sampleApproval.findUnique.mockResolvedValue({
      id: 'apr-1',
      status: 'SAMPLE_DISPATCHED',
      expiresAt: new Date(Date.now() + 86400000),
    });
    mockPrisma.sampleApproval.update.mockResolvedValue({
      id: 'apr-1',
      status: 'CUSTOMER_APPROVED',
      approvedAt: new Date(),
    });

    const result = await SampleApprovalService.resolve({
      approvalId: '33333333-3333-4333-8333-333333333333',
      decision: 'APPROVE',
    });

    expect(result.status).toBe('CUSTOMER_APPROVED');
  });
});
