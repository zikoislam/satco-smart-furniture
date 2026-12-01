export const dynamic = 'force-dynamic';
import { withAuth } from '@/lib/api/auth-guard';
import { successResponse } from '@/lib/api/response';
import { StockTransferService } from '@/modules/inventory/stock-transfer.service';

export const POST = withAuth(
  async (req) => {
    const body = await req.json();
    const result = await StockTransferService.create(req.currentUser.sub, body);
    return successResponse(result, 'Stock transfer created.', 201, 'STOCK_TRANSFER_CREATED');
  },
  { roles: ['SUPER_ADMIN', 'FACTORY_MANAGER'] }
);
