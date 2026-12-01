export const dynamic = 'force-dynamic';
import { withAuth } from '@/lib/api/auth-guard';
import { successResponse } from '@/lib/api/response';
import { PriceTierService } from '@/modules/pricing/price-tier.service';

export const POST = withAuth(
  async (req) => {
    const body = await req.json();
    const result = await PriceTierService.resolve(body);
    return successResponse(result, 'Price tier resolved.', 200, 'PRICE_TIER_RESOLVED');
  },
  { roles: ['SUPER_ADMIN', 'FACTORY_MANAGER', 'CUSTOMER'] }
);
