export const dynamic = 'force-dynamic';
import { withAuth } from '@/lib/api/auth-guard';
import { successResponse } from '@/lib/api/response';
import { ShipmentService } from '@/modules/procurement/shipment.service';

export const PATCH = withAuth(
  async (req, context: { params: Promise<{ shipmentId: string }> }) => {
    const { shipmentId } = await context.params;
    const body = await req.json();
    const result = await ShipmentService.updateStatus({ ...body, shipmentId });
    return successResponse(result, 'Shipment status updated.', 200, 'SHIPMENT_STATUS_UPDATED');
  },
  { roles: ['SUPER_ADMIN', 'FACTORY_MANAGER'] }
);
