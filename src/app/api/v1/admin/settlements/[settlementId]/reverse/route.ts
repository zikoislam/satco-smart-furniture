export const dynamic = 'force-dynamic';
import { withAuth } from '@/lib/api/auth-guard';
import { successResponse } from '@/lib/api/response';
import { SettlementService } from '@/modules/payments/settlement.service';

export const POST = withAuth(
  async (req, context: { params: Promise<{ settlementId: string }> }) => {
    const { settlementId } = await context.params;
    const body = await req.json().catch(() => ({}));
    const result = await SettlementService.reverse(req.currentUser.sub, settlementId, body.reason);
    return successResponse(result, 'Settlement reversed with contra entry.', 200, 'SETTLEMENT_REVERSED');
  },
  { roles: ['SUPER_ADMIN', 'FACTORY_MANAGER'] }
);
