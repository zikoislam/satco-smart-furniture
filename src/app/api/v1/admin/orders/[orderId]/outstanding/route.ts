export const dynamic = 'force-dynamic';
import { withAuth } from '@/lib/api/auth-guard';
import { successResponse } from '@/lib/api/response';
import { SettlementService } from '@/modules/payments/settlement.service';

/**
 * Outstanding balance as the system sees it: CLEARED settlements only (BR-FIN-001).
 * Pending and deposited cheques are listed but excluded from `paidSar`.
 */
export const GET = withAuth(
  async (_req, context: { params: Promise<{ orderId: string }> }) => {
    const { orderId } = await context.params;
    const result = await SettlementService.getOrderOutstanding(orderId);

    return successResponse(result, 'Order outstanding balance retrieved.', 200, 'OUTSTANDING_RETRIEVED');
  },
  { roles: ['SUPER_ADMIN', 'FACTORY_MANAGER'] }
);
