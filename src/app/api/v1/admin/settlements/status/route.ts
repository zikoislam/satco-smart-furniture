export const dynamic = 'force-dynamic';
import { withAuth } from '@/lib/api/auth-guard';
import { successResponse } from '@/lib/api/response';
import { SettlementService } from '@/modules/payments/settlement.service';

/**
 * BR-FIN-001: moves a settlement along its lifecycle.
 *   DEPOSIT — cheque registered at the bank, still not collected
 *   CLEAR     — funds confirmed, order balance credited
 *   BOUNCE    — cheque rejected, credit reversed, dispatch hold reapplied if unpaid
 */
export const PATCH = withAuth(
  async (req) => {
    const body = await req.json();
    const result = await SettlementService.transitionStatus(req.currentUser.sub, body);

    return successResponse(
      result,
      `Settlement ${result.settlementId} is now ${result.status}.`,
      200,
      'SETTLEMENT_UPDATED'
    );
  },
  { roles: ['SUPER_ADMIN', 'FACTORY_MANAGER'] }
);
