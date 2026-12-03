export const dynamic = 'force-dynamic';
import { NextRequest } from 'next/server';
import { withErrorHandler } from '@/lib/api/middleware';
import { withAuth } from '@/lib/api/auth-guard';
import { successResponse } from '@/lib/api/response';
import { ValidationError } from '@/lib/api/errors';
import {
  Custom3DDesignPresetInputSchema,
  Room3DPresetsService,
} from '@/modules/ai-studio/room-presets.service';

export const GET = withErrorHandler(async () => {
  const result = await Room3DPresetsService.listDesigns();
  return successResponse(result, '3D room design presets fetched successfully', 200);
});

export const POST = withAuth(
  async (req: NextRequest) => {
    const body = await req.json();
    const parsed = Custom3DDesignPresetInputSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError(
        'Invalid custom 3D design parameters',
        parsed.error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }))
      );
    }

    const created = await Room3DPresetsService.createCustomDesign(parsed.data);
    return successResponse({ design: created }, 'Custom 3D room design uploaded', 201);
  },
  { roles: ['SUPER_ADMIN', 'FACTORY_MANAGER', 'DESIGNER'] }
);

export const DELETE = withAuth(
  async (req: NextRequest) => {
    const id = req.nextUrl.searchParams.get('id');
    if (!id) {
      throw new ValidationError('Missing preset id query parameter');
    }
    await Room3DPresetsService.deleteCustomDesign(id);
    return successResponse({ deletedId: id }, 'Custom 3D design removed', 200);
  },
  { roles: ['SUPER_ADMIN', 'FACTORY_MANAGER', 'DESIGNER'] }
);
