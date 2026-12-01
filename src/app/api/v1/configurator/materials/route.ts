export const dynamic = 'force-dynamic';
import { withErrorHandler } from '@/lib/api/middleware';
import { successResponse } from '@/lib/api/response';
import { MaterialsService } from '@/modules/catalog/materials.service';

export const GET = withErrorHandler(async (req) => {
  // Availability is branch-owned (BR-BRN-001); without ?branchId nothing is sellable.
  const branchId = req.nextUrl.searchParams.get('branchId') ?? undefined;
  const catalog = await MaterialsService.getActiveMaterialsCatalog(branchId);
  return successResponse(catalog, 'Materials catalog retrieved', 200, 'MATERIALS_FETCHED');
});
