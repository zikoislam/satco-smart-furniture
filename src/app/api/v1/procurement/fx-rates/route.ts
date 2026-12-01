export const dynamic = 'force-dynamic';
import { withAuth } from '@/lib/api/auth-guard';
import { successResponse } from '@/lib/api/response';
import { FxRateService } from '@/modules/procurement/fx-rate.service';

export const POST = withAuth(
  async (req) => {
    const body = await req.json();
    const action = body.action === 'refresh' ? 'refresh' : 'upsert';
    const result = action === 'refresh'
      ? await FxRateService.refreshFromSource({ ...body, companyId: req.currentUser.companyId ?? undefined })
      : await FxRateService.upsert(req.currentUser.companyId ?? undefined, body);
    return successResponse(result, action === 'refresh' ? 'FX rate refreshed.' : 'FX rate upserted.', 201, action === 'refresh' ? 'FX_RATE_REFRESHED' : 'FX_RATE_UPSERTED');
  },
  { roles: ['SUPER_ADMIN', 'FACTORY_MANAGER'] }
);
