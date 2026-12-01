export const dynamic = 'force-dynamic';
import { withAuth } from '@/lib/api/auth-guard';
import { successResponse } from '@/lib/api/response';
import { SampleApprovalService } from '@/modules/sample-box/sample-approval.service';

export const POST = withAuth(
  async (req) => {
    const body = await req.json();
    const result = await SampleApprovalService.request(body);
    return successResponse(result, 'Sample approval requested.', 201, 'SAMPLE_APPROVAL_REQUESTED');
  },
  { roles: ['SUPER_ADMIN', 'FACTORY_MANAGER', 'CUSTOMER'] }
);

export const PATCH = withAuth(
  async (req) => {
    const body = await req.json();
    const result = await SampleApprovalService.resolve(body);
    return successResponse(result, `Sample approval ${result.status.toLowerCase()}.`, 200, 'SAMPLE_APPROVAL_UPDATED');
  },
  { roles: ['SUPER_ADMIN', 'FACTORY_MANAGER', 'CUSTOMER'] }
);
