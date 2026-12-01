export const dynamic = 'force-dynamic';
import { withAuth } from '@/lib/api/auth-guard';
import { successResponse } from '@/lib/api/response';
import { StockTransferService } from '@/modules/inventory/stock-transfer.service';

export const POST = withAuth(
  async (req, context: { params: Promise<{ transferId: string }> }) => {
    const { transferId } = await context.params;
    const body = await req.json().catch(() => ({}));
    const result = await StockTransferService.receive(req.currentUser.sub, {
      ...body,
      transferId,
    });
    return successResponse(result, 'Stock transfer received.', 200, 'STOCK_TRANSFER_RECEIVED');
  },
  { roles: ['SUPER_ADMIN', 'FACTORY_MANAGER'] }
);
