export const dynamic = 'force-dynamic';
import { withAuth } from '@/lib/api/auth-guard';
import { successResponse } from '@/lib/api/response';
import { LandedCostService } from '@/modules/procurement/landed-cost.service';

export const POST = withAuth(
  async (req, context: { params: Promise<{ shipmentId: string }> }) => {
    const { shipmentId } = await context.params;
    const body = await req.json().catch(() => ({}));
    const result = await LandedCostService.allocate({
      ...body,
      shipmentId,
    });
    return successResponse(result, 'Landed cost allocated.', 200, 'LANDED_COST_ALLOCATED');
  },
  { roles: ['SUPER_ADMIN', 'FACTORY_MANAGER'] }
);
