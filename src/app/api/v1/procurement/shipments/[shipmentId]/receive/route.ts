export const dynamic = 'force-dynamic';
import { withAuth } from '@/lib/api/auth-guard';
import { successResponse } from '@/lib/api/response';
import { ShipmentService } from '@/modules/procurement/shipment.service';

export const POST = withAuth(async (req, ctx: { params: Promise<{ shipmentId: string }> }) => {
  const { shipmentId } = await ctx.params;
  const body = await req.json();
  const result = await ShipmentService.receiveToWarehouse({ shipmentId, branchId: body.branchId, actorId: req.currentUser.sub });
  return successResponse(result, 'Shipment received into warehouse.', 200, 'SHIPMENT_RECEIVED');
}, { roles: ['SUPER_ADMIN','FACTORY_MANAGER'] });
