export const dynamic = 'force-dynamic';
import { withAuth } from '@/lib/api/auth-guard';
import { successResponse } from '@/lib/api/response';
import { StockTransferService } from '@/modules/inventory/stock-transfer.service';

export const POST = withAuth(
  async (req, context: { params: Promise<{ transferId: string }> }) => {
    const { transferId } = await context.params;
    const result = await StockTransferService.submit(req.currentUser.sub, transferId);
    return successResponse(result, 'Stock transfer submitted.', 200, 'STOCK_TRANSFER_SUBMITTED');
  },
  { roles: ['SUPER_ADMIN', 'FACTORY_MANAGER'] }
);
