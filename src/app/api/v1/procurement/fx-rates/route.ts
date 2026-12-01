export const dynamic = 'force-dynamic';
import { withAuth } from '@/lib/api/auth-guard';
import { successResponse } from '@/lib/api/response';
import { FxRateService } from '@/modules/procurement/fx-rate.service';

export const POST = withAuth(
  async (req) => {
    const body = await req.json();
    const result = await FxRateService.upsert(req.currentUser.companyId ?? undefined, body);
    return successResponse(result, 'FX rate upserted.', 201, 'FX_RATE_UPSERTED');
  },
  { roles: ['SUPER_ADMIN', 'FACTORY_MANAGER'] }
);
