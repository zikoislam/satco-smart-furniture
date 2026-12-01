export const dynamic = 'force-dynamic';
import { withAuth } from '@/lib/api/auth-guard';
import { successResponse } from '@/lib/api/response';
import { SettlementService } from '@/modules/payments/settlement.service';

export const GET = withAuth(async () => {
  const data = await SettlementService.listReconciliation(100);
  return successResponse(data, 'Settlement reconciliation loaded.', 200, 'SETTLEMENT_RECONCILIATION');
}, { roles: ['SUPER_ADMIN','FACTORY_MANAGER'] });
