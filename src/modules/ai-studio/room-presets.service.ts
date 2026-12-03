import { z } from 'zod';
import crypto from 'crypto';
import { prisma } from '@/lib/prisma';
import { InteriorStyleEnum, RoomTypeEnum } from './ai-studio.types';
import { POPULAR_3D_DESIGNS, Room3DDesignPreset } from './popular-designs';

export type { Room3DDesignPreset };
export { POPULAR_3D_DESIGNS };

export const Custom3DDesignPresetInputSchema = z.object({
  nameEn: z.string().min(2).max(180),
  nameAr: z.string().min(2).max(180),
  roomType: RoomTypeEnum.default('BEDROOM'),
  interiorStyle: InteriorStyleEnum.default('CONTEMPORARY_LUXURY'),
  widthMm: z.number().int().min(1000).max(6000).default(3200),
  heightMm: z.number().int().min(1200).max(3200).default(2700),
  depthMm: z.number().int().min(350).max(900).default(600),
  doorsCount: z.number().int().min(1).max(8).default(5),
  drawersCount: z.number().int().min(0).max(6).default(2),
  carcassColor: z.string().regex(/^#([A-Fa-f0-9]{6})$/).default('#b68b5a'),
  shutterColor: z.string().regex(/^#([A-Fa-f0-9]{6})$/).default('#c2a382'),
  hasIsland: z.boolean().default(false),
  hasTvUnit: z.boolean().default(false),
  promptText: z.string().min(4).max(600),
  basePriceSar: z.number().positive().optional(),
  previewImageUri: z.string().optional(),
});

export type Custom3DDesignPresetInput = z.infer<typeof Custom3DDesignPresetInputSchema>;

const globalStore = globalThis as typeof globalThis & {
  __satcoCustom3DPresets?: Room3DDesignPreset[];
};
if (!globalStore.__satcoCustom3DPresets) {
  globalStore.__satcoCustom3DPresets = [];
}

const CUSTOM_CAT_SLUG = 'ai-studio-custom-3d';

export class Room3DPresetsService {
  /**
   * Lists curated popular 3D room designs alongside admin-uploaded custom 3D designs.
   * Reads from PostgreSQL ProductTemplate records when available, with resilient in-memory merge.
   */
  public static async listDesigns(): Promise<{
    popularDesigns: Room3DDesignPreset[];
    customDesigns: Room3DDesignPreset[];
    designs: Room3DDesignPreset[];
  }> {
    const customMap = new Map<string, Room3DDesignPreset>();

    for (const mem of globalStore.__satcoCustom3DPresets || []) {
      customMap.set(mem.id, mem);
    }

    if (process.env.NODE_ENV !== 'test') {
      try {
        const dbRows = await prisma.productTemplate.findMany({
          where: {
            isActive: true,
            category: { slug: CUSTOM_CAT_SLUG },
          },
          orderBy: { createdAt: 'desc' },
          take: 50,
        });

        for (const row of dbRows) {
          const rules = (row.parametricRules || {}) as Record<string, any>;
          if (!rules.aiPreset) continue;
          customMap.set(row.id, {
            id: row.id,
            source: 'ADMIN_CUSTOM',
            nameEn: row.nameEn,
            nameAr: row.nameAr,
            roomType: rules.roomType || 'BEDROOM',
            interiorStyle: rules.interiorStyle || 'CONTEMPORARY_LUXURY',
            widthMm: row.defaultWidthMm,
            heightMm: row.defaultHeightMm,
            depthMm: row.defaultDepthMm,
            doorsCount: Number(rules.doorsCount || 4),
            drawersCount: Number(rules.drawersCount ?? 2),
            carcassColor: rules.carcassColor || '#b68b5a',
            shutterColor: rules.shutterColor || '#c2a382',
            hasIsland: Boolean(rules.hasIsland),
            hasTvUnit: Boolean(rules.hasTvUnit),
            promptText: rules.promptText || row.nameEn,
            basePriceSar: Number(row.basePriceSar.toString()) || undefined,
            previewImageUri: rules.previewImageUri || undefined,
            createdAt: row.createdAt.toISOString(),
          });
        }
      } catch {
        // DB unavailable in offline/demo environment — in-memory custom designs remain active
      }
    }

    const customDesigns = Array.from(customMap.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    return {
      popularDesigns: POPULAR_3D_DESIGNS,
      customDesigns,
      designs: [...customDesigns, ...POPULAR_3D_DESIGNS],
    };
  }

  /**
   * Saves a custom 3D room design uploaded by Admin into DB (when connected) + in-memory registry.
   */
  public static async createCustomDesign(
    rawInput: Custom3DDesignPresetInput
  ): Promise<Room3DDesignPreset> {
    const input = Custom3DDesignPresetInputSchema.parse(rawInput);
    const id = crypto.randomUUID();
    const createdAt = new Date().toISOString();

    const preset: Room3DDesignPreset = {
      ...input,
      id,
      source: 'ADMIN_CUSTOM',
      createdAt,
    };

    if (process.env.NODE_ENV !== 'test') {
      try {
        const category = await prisma.category.upsert({
          where: { slug: CUSTOM_CAT_SLUG },
          update: { isActive: true },
          create: {
            slug: CUSTOM_CAT_SLUG,
            nameEn: 'AI Studio Custom 3D Designs',
            nameAr: 'تصاميم 3D مخصصة من الإدارة',
            sortOrder: 99,
            isActive: true,
          },
        });

        const safeSlug = `ai-3d-${id.slice(0, 8)}-${input.nameEn
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '')
          .slice(0, 50)}`;

        const created = await prisma.productTemplate.create({
          data: {
            id,
            categoryId: category.id,
            slug: safeSlug || `ai-3d-${id.slice(0, 12)}`,
            nameEn: input.nameEn,
            nameAr: input.nameAr,
            minWidthMm: 800,
            maxWidthMm: Math.max(3600, input.widthMm),
            defaultWidthMm: input.widthMm,
            minHeightMm: 1000,
            maxHeightMm: Math.max(3200, input.heightMm),
            defaultHeightMm: input.heightMm,
            minDepthMm: 350,
            maxDepthMm: Math.max(900, input.depthMm),
            defaultDepthMm: input.depthMm,
            basePriceSar: (input.basePriceSar ?? 6500).toFixed(4),
            isActive: true,
            parametricRules: {
              aiPreset: true,
              roomType: input.roomType,
              interiorStyle: input.interiorStyle,
              doorsCount: input.doorsCount,
              drawersCount: input.drawersCount,
              carcassColor: input.carcassColor,
              shutterColor: input.shutterColor,
              hasIsland: input.hasIsland,
              hasTvUnit: input.hasTvUnit,
              promptText: input.promptText,
              previewImageUri: input.previewImageUri,
            },
          },
        });
        preset.id = created.id;
      } catch {
        // Fallback cleanly to in-memory preset storage if DB is offline
      }
    }

    globalStore.__satcoCustom3DPresets = [
      preset,
      ...(globalStore.__satcoCustom3DPresets || []).filter((p) => p.id !== preset.id),
    ];

    return preset;
  }

  public static async deleteCustomDesign(id: string): Promise<boolean> {
    globalStore.__satcoCustom3DPresets = (globalStore.__satcoCustom3DPresets || []).filter(
      (p) => p.id !== id
    );

    if (process.env.NODE_ENV !== 'test') {
      try {
        await prisma.productTemplate.updateMany({
          where: { id },
          data: { isActive: false },
        });
      } catch {
        // Ignore DB error when offline
      }
    }

    return true;
  }
}
