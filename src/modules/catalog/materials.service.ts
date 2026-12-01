import { prisma } from '@/lib/prisma';

export class MaterialsService {
  /**
   * Returns active Egger/Kronospan material sheets, Rehau edge-bandings,
   * and Blum/Hafele hardware items for the 3D configurator.
   *
   * Availability comes from `BranchStock`, never from the legacy denormalised
   * counters on the material rows (BR-BRN-001). Without a branch context the
   * catalogue still renders, but every item is reported as not sellable
   * instead of inheriting a company-wide number.
   */
  public static async getActiveMaterialsCatalog(branchId?: string) {
    const [materialSheets, edgeBandings, hardwareItems, branchStocks] = await Promise.all([
      prisma.materialSheet.findMany({
        where: { isActive: true },
        orderBy: [{ brand: 'asc' }, { nameEn: 'asc' }],
      }),
      prisma.edgeBanding.findMany({
        where: { isActive: true },
        orderBy: { code: 'asc' },
      }),
      prisma.hardwareItem.findMany({
        where: { isActive: true },
        orderBy: [{ brand: 'asc' }, { nameEn: 'asc' }],
      }),
      branchId
        ? prisma.branchStock.findMany({
            where: { branchId },
            select: {
              itemType: true,
              materialSheetId: true,
              hardwareItemId: true,
              edgeBandingId: true,
              availableQty: true,
            },
          })
        : Promise.resolve([]),
    ]);

    const sheetQty = new Map<string, number>();
    const edgeQty = new Map<string, number>();
    const hardwareQty = new Map<string, number>();

    for (const row of branchStocks) {
      const qty = Number(row.availableQty);
      if (row.itemType === 'MATERIAL_SHEET' && row.materialSheetId) {
        sheetQty.set(row.materialSheetId, qty);
      } else if (row.itemType === 'EDGE_BANDING' && row.edgeBandingId) {
        edgeQty.set(row.edgeBandingId, qty);
      } else if (row.itemType === 'HARDWARE' && row.hardwareItemId) {
        hardwareQty.set(row.hardwareItemId, qty);
      }
    }

    return {
      materialSheets: materialSheets.map((s) => ({
        id: s.id,
        code: s.code,
        brand: s.brand,
        finishCode: s.finishCode,
        nameAr: s.nameAr,
        nameEn: s.nameEn,
        thicknessMm: s.thicknessMm.toFixed(2),
        lengthMm: s.lengthMm.toFixed(2),
        widthMm: s.widthMm.toFixed(2),
        coreType: s.coreType,
        sellingPricePerSqmSar: s.sellingPricePerSqmSar.toFixed(4),
        textureUrl: s.textureUrl,
        roughness: s.roughness ? Number(s.roughness) : 0.4,
        availableQty: sheetQty.get(s.id) ?? 0,
        inStock: (sheetQty.get(s.id) ?? 0) > 0,
      })),
      edgeBandings: edgeBandings.map((e) => ({
        id: e.id,
        code: e.code,
        materialType: e.materialType,
        thicknessMm: e.thicknessMm.toFixed(2),
        widthMm: e.widthMm.toFixed(2),
        finishCodeMatch: e.finishCodeMatch,
        sellingPricePerMeterSar: e.sellingPricePerMeterSar.toFixed(4),
        availableQty: edgeQty.get(e.id) ?? 0,
        inStock: (edgeQty.get(e.id) ?? 0) > 0,
      })),
      hardwareItems: hardwareItems.map((h) => ({
        id: h.id,
        sku: h.sku,
        brand: h.brand,
        nameAr: h.nameAr,
        nameEn: h.nameEn,
        unitType: h.unitType,
        sellingPriceSar: h.sellingPriceSar.toFixed(4),
        availableQty: hardwareQty.get(h.id) ?? 0,
        inStock: (hardwareQty.get(h.id) ?? 0) > 0,
      })),
    };
  }
}
