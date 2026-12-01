export const dynamic = 'force-dynamic';
import { withAuth } from '@/lib/api/auth-guard';
import { successResponse } from '@/lib/api/response';
import { SettlementService } from '@/modules/payments/settlement.service';

/**
 * BR-FIN-001: registers a settlement instrument (cheque, bank transfer, cash, POS).
 * Only CLEARED money reduces an order's outstanding balance.
 */
export const POST = withAuth(
  async (req) => {
    const body = await req.json();
    const result = await SettlementService.record(req.currentUser.sub, body);

    return successResponse(
      result,
      result.countsAsCollected
        ? `Settlement of ${result.amountSar} SAR recorded and collected.`
        : `Settlement of ${result.amountSar} SAR recorded (${result.status}); not yet counted as collected.`,
      201,
      'SETTLEMENT_RECORDED'
    );
  },
  { roles: ['SUPER_ADMIN', 'FACTORY_MANAGER'] }
);
