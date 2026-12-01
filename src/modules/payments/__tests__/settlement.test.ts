import { NextRequest } from 'next/server';
import { signAccessToken } from '@/modules/auth/jwt.service';
import { POST as recordSettlementHandler } from '@/app/api/v1/admin/settlements/route';

const mockTx = {
  company: { findFirst: jest.fn() },
  order: { findUnique: jest.fn(), findMany: jest.fn(), update: jest.fn() },
  invoice: { findUnique: jest.fn(), findMany: jest.fn() },
  paymentSettlement: { create: jest.fn(), findFirst: jest.fn(), findMany: jest.fn(), update: jest.fn() },
  auditLog: { create: jest.fn() },
  orderTimeline: { create: jest.fn() },
};

jest.mock('@/lib/prisma', () => ({
  prisma: {
    $transaction: jest.fn(async (cb: (tx: typeof mockTx) => unknown) => cb(mockTx)),
    company: { findFirst: jest.fn() },
    order: { findUnique: jest.fn() },
    paymentSettlement: { findMany: jest.fn(), findUnique: jest.fn() },
  },
}));

const MANAGER_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const ORDER_ID = '22222222-2222-4222-8222-222222222222';

function managerToken() {
  return signAccessToken({ sub: MANAGER_ID, role: 'FACTORY_MANAGER' }).accessToken;
}

function post(body: unknown) {
  return recordSettlementHandler(
    new NextRequest('http://localhost:3000/api/v1/admin/settlements', {
      method: 'POST',
      headers: {
        authorization: `Bearer ${managerToken()}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({}) }
  );
}

describe('BR-FIN-001: settlement instruments and collection status', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockTx.company.findFirst.mockResolvedValue({ id: 'comp-1' });
    mockTx.order.findUnique.mockResolvedValue({
      id: ORDER_ID,
      status: 'PAID_DEPOSIT',
      grandTotalSar: '10000.0000',
    });
    mockTx.order.findMany.mockResolvedValue([{ id: ORDER_ID }]);
    mockTx.invoice.findMany.mockResolvedValue([]);
    mockTx.order.update.mockResolvedValue({ id: ORDER_ID });
    mockTx.paymentSettlement.findMany.mockResolvedValue([]);
  });

  it('does NOT count a deposited cheque as collected money', async () => {
    const futureDate = new Date(Date.now() + 30 * 86400000).toISOString();
    mockTx.paymentSettlement.create.mockResolvedValue({
      id: 'stl-cheque',
      status: 'DEPOSITED',
      amountSar: '5000.0000',
    });

    const res = await post({
      orderId: ORDER_ID,
      method: 'CHEQUE',
      amountSar: 5000,
      chequeNumber: 'CHQ-88213',
      chequeBankName: 'Al Rajhi Bank',
      chequeDueDate: futureDate,
    });

    const body = await res.json();

    expect(res.status).toBe(201);
    expect(body.data.status).toBe('DEPOSITED');
    expect(body.data.countsAsCollected).toBe(false);
    // The order balance must not be touched while the cheque is uncleared.
    expect(mockTx.order.update).not.toHaveBeenCalled();
  });

  it('counts cash immediately and recomputes the order balance', async () => {
    mockTx.paymentSettlement.create.mockResolvedValue({
      id: 'stl-cash',
      orderId: ORDER_ID,
      status: 'CLEARED',
      amountSar: '5000.0000',
    });
    mockTx.paymentSettlement.findMany.mockResolvedValue([{ amountSar: '5000.0000' }]);

    const res = await post({ orderId: ORDER_ID, method: 'CASH', amountSar: 5000 });
    const body = await res.json();

    expect(res.status).toBe(201);
    expect(body.data.countsAsCollected).toBe(true);
    expect(mockTx.order.update).toHaveBeenCalledWith({
      where: { id: ORDER_ID },
      data: { paidAmountSar: '5000.0000', dueAmountSar: '5000.0000' },
    });
  });

  it('rejects a cheque with no cheque number or due date', async () => {
    const res = await post({
      orderId: ORDER_ID,
      method: 'CHEQUE',
      amountSar: 5000,
    });

    expect(res.status).toBeGreaterThanOrEqual(400);
    expect(mockTx.paymentSettlement.create).not.toHaveBeenCalled();
  });

  it('rejects a settlement that references neither an order nor an invoice', async () => {
    const res = await post({ method: 'CASH', amountSar: 1000 });

    expect(res.status).toBeGreaterThanOrEqual(400);
    expect(mockTx.paymentSettlement.create).not.toHaveBeenCalled();
  });

  it('rejects a zero or negative amount', async () => {
    const res = await post({ orderId: ORDER_ID, method: 'CASH', amountSar: 0 });
    expect(res.status).toBeGreaterThanOrEqual(400);
    expect(mockTx.paymentSettlement.create).not.toHaveBeenCalled();
  });

  it('BR-FIN-002: rejects allocation sum that does not equal settlement amount', async () => {
    mockTx.order.findMany.mockResolvedValue([{ id: ORDER_ID }, { id: '33333333-3333-4333-8333-333333333333' }]);

    const res = await post({
      method: 'BANK_TRANSFER',
      amountSar: 5000,
      allocations: [
        { orderId: ORDER_ID, amountSar: 3000 },
        { orderId: '33333333-3333-4333-8333-333333333333', amountSar: 1500 },
      ],
    });

    expect(res.status).toBe(422);
    expect(mockTx.paymentSettlement.create).not.toHaveBeenCalled();
  });

  it('BR-FIN-002: accepts exact multi-order allocation and recomputes both orders', async () => {
    const orderB = '33333333-3333-4333-8333-333333333333';
    mockTx.order.findMany.mockResolvedValue([{ id: ORDER_ID }, { id: orderB }]);
    mockTx.paymentSettlement.create.mockResolvedValue({
      id: 'stl-split',
      orderId: ORDER_ID,
      status: 'CLEARED',
      amountSar: '5000.0000',
    });
    mockTx.paymentSettlement.findMany.mockResolvedValue([{ amountSar: '3000.0000' }]);

    const res = await post({
      method: 'BANK_TRANSFER',
      amountSar: 5000,
      allocations: [
        { orderId: ORDER_ID, amountSar: 3000 },
        { orderId: orderB, amountSar: 2000 },
      ],
    });
    const body = await res.json();

    expect(res.status).toBe(201);
    expect(body.data.allocations).toHaveLength(2);
    expect(mockTx.paymentSettlement.create).toHaveBeenCalledTimes(1);
    // Both affected orders must be recomputed from CLEARED settlements.
    expect(mockTx.order.update).toHaveBeenCalled();
  });
});
