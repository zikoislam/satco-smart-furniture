import { SettlementService } from '../settlement.service';

jest.mock('@/lib/prisma', () => ({
  prisma: {
    paymentSettlement: { findMany: jest.fn() },
  },
}));

const { prisma } = jest.requireMock('@/lib/prisma') as any;

describe('BR-FIN-002 hardening: reconciliation', () => {
  it('lists reconciliation rows', async () => {
    prisma.paymentSettlement.findMany.mockResolvedValue([
      { id: 's1', orderId: 'o1', invoiceId: 'i1', method: 'CASH', status: 'CLEARED', amountSar: '100.0000', clearedAt: new Date(), bankReference: null, allocationJson: null, order: { orderNumber: 'ORD-1', grandTotalSar: '100.0000', paidAmountSar: '100.0000', dueAmountSar: '0.0000' }, invoice: { invoiceNumber: 'INV-1', totalWithVatSar: '100.0000', status: 'ISSUED' } },
    ]);
    const result = await SettlementService.listReconciliation(10);
    expect(result.settlements).toHaveLength(1);
    expect(result.settlements[0].orderNumber).toBe('ORD-1');
  });
});
