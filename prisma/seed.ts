import { PrismaClient, UserRole } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting SATCO Saudi Furniture Platform Database Seeding...');

  // 1. Company
  const company = await prisma.company.upsert({
    where: { crNumber: '1010884920' },
    update: {},
    create: {
      legalNameAr: 'شركة ساتكو للصناعات الخشبية الذكية المحدودة',
      legalNameEn: 'SATCO Smart Wood Industries LLC',
      crNumber: '1010884920',
      vatRegistrationNumber: '310294857200003',
      headquartersAddress: 'Al-Kharj Industrial City, Phase 2, Jeddah, KSA',
      phone: '+966114928000',
      email: 'operations@satco.sa',
    },
  });
  console.log('✅ Company created/updated:', company.legalNameEn);

  // 2. Super Admin User
  const adminUser = await prisma.user.upsert({
    where: { phone: '+966500000001' },
    update: {},
    create: {
      companyId: company.id,
      phone: '+966500000001',
      email: 'admin@satco.sa',
      fullName: 'Tariq Al-Otaibi',
      role: UserRole.SUPER_ADMIN,
      preferredLocale: 'ar',
      isActive: true,
    },
  });

  // 3. In-House Field Installer / Technician
  const installerUser = await prisma.user.upsert({
    where: { phone: '+966555123456' },
    update: {},
    create: {
      companyId: company.id,
      phone: '+966555123456',
      email: 'installer.riyadh1@satco.sa',
      fullName: 'Sultan Mansoor',
      role: UserRole.INSTALLER_TECHNICIAN,
      preferredLocale: 'ar',
      isActive: true,
    },
  });
  console.log('✅ Users seeded: Super Admin & Installer Technician');

  // 4. Categories
  const catWardrobes = await prisma.category.upsert({
    where: { slug: 'custom-wardrobes' },
    update: {},
    create: {
      slug: 'custom-wardrobes',
      nameAr: 'خزائن ملابس مخصصة',
      nameEn: 'Custom Built-in Wardrobes',
      description: 'Floor-to-ceiling modern luxury wardrobes built with German joinery standards.',
      sortOrder: 1,
    },
  });

  const catKitchens = await prisma.category.upsert({
    where: { slug: 'modular-kitchens' },
    update: {},
    create: {
      slug: 'modular-kitchens',
      nameAr: 'مطابخ حديثة',
      nameEn: 'Modern Modular Kitchens',
      description: 'Water-resistant, moisture-tested high pressure laminate kitchen cabinets.',
      sortOrder: 2,
    },
  });
  console.log('✅ Categories seeded: Wardrobes & Kitchens');

  // 5. Material Sheets (Egger / Kronospan)
  const matOak = await prisma.materialSheet.upsert({
    where: { code: 'EGG-H1180-ST37' },
    update: {},
    create: {
      code: 'EGG-H1180-ST37',
      brand: 'Egger',
      finishCode: 'H1180 ST37 Natural Halifax Oak',
      nameAr: 'خشب إيجر هاليفاكس أوك طبيعي 18 ملم',
      nameEn: 'Egger Natural Halifax Oak 18mm MFC',
      thicknessMm: 18.00,
      lengthMm: 2440.00,
      widthMm: 1220.00,
      coreType: 'MDF / Chipboard CARB2 Moisture Resistant',
      costPerSheetSar: 165.0000,
      sellingPricePerSqmSar: 125.0000,
      inStockSheets: 450,
      roughness: 0.35,
    },
  });

  const matGlossWhite = await prisma.materialSheet.upsert({
    where: { code: 'EGG-W1000-PM' },
    update: {},
    create: {
      code: 'EGG-W1000-PM',
      brand: 'Egger',
      finishCode: 'W1000 PM Premium White Matt',
      nameAr: 'خشب إيجر أبيض ناصع مات بريميوم 18 ملم',
      nameEn: 'Egger Premium White Matt 18mm Lacquered',
      thicknessMm: 18.00,
      lengthMm: 2440.00,
      widthMm: 1220.00,
      coreType: 'E1 MDF',
      costPerSheetSar: 195.0000,
      sellingPricePerSqmSar: 145.0000,
      inStockSheets: 320,
      roughness: 0.15,
    },
  });

  const matBacking = await prisma.materialSheet.upsert({
    where: { code: 'EGG-W980-08MM' },
    update: {},
    create: {
      code: 'EGG-W980-08MM',
      brand: 'Egger',
      finishCode: 'W980 White Backing Panel',
      nameAr: 'لوح ظهر أبيض 8 ملم',
      nameEn: 'Egger White Backing Panel 8mm',
      thicknessMm: 8.00,
      lengthMm: 2440.00,
      widthMm: 1220.00,
      coreType: 'HDF High Density Backing',
      costPerSheetSar: 75.0000,
      sellingPricePerSqmSar: 55.0000,
      inStockSheets: 600,
      roughness: 0.20,
    },
  });
  console.log('✅ Material Sheets seeded: Egger Oak, White Matt & Backing');

  // 6. Hardware Items (Blum / Hafele)
  const hwHinge = await prisma.hardwareItem.upsert({
    where: { sku: 'BLUM-CLIP-110-SOFT' },
    update: {},
    create: {
      sku: 'BLUM-CLIP-110-SOFT',
      brand: 'Blum',
      nameAr: 'مفصلة بلوم كليب توب 110 درجة هيدروليك إغلاق ناعم',
      nameEn: 'Blum CLIP top BLUMOTION 110 Degree Soft-Close Hinge',
      unitType: 'PIECE',
      costPriceSar: 14.5000,
      sellingPriceSar: 26.0000,
      inStockQty: 2500,
    },
  });

  const hwRunner = await prisma.hardwareItem.upsert({
    where: { sku: 'BLUM-MOVENTO-500' },
    update: {},
    create: {
      sku: 'BLUM-MOVENTO-500',
      brand: 'Blum',
      nameAr: 'سكة درج بلوم موفينتو 500 ملم مخفية إغلاق ناعم',
      nameEn: 'Blum MOVENTO 500mm Concealed Soft-Close Drawer Runner',
      unitType: 'PAIR',
      costPriceSar: 78.0000,
      sellingPriceSar: 135.0000,
      inStockQty: 800,
    },
  });
  console.log('✅ Hardware seeded: Blum Hinges & Concealed Runners');

  // 7. Edge Banding
  const edgeOak = await prisma.edgeBanding.upsert({
    where: { code: 'REHAU-H1180-22X1' },
    update: {},
    create: {
      code: 'REHAU-H1180-22X1',
      materialType: 'ABS',
      thicknessMm: 1.00,
      widthMm: 22.00,
      finishCodeMatch: 'H1180 ST37 Natural Halifax Oak',
      costPerMeterSar: 1.2000,
      sellingPricePerMeterSar: 3.5000,
      inStockMeters: 5000.00,
    },
  });

  const edgeWhite = await prisma.edgeBanding.upsert({
    where: { code: 'REHAU-W1000-22X1' },
    update: {},
    create: {
      code: 'REHAU-W1000-22X1',
      materialType: 'ABS',
      thicknessMm: 1.00,
      widthMm: 22.00,
      finishCodeMatch: 'W1000 PM Premium White Matt',
      costPerMeterSar: 0.9500,
      sellingPricePerMeterSar: 2.8000,
      inStockMeters: 7500.00,
    },
  });
  console.log('✅ Edge Banding seeded: Rehau ABS 1mm');

  // 8. Product Template: Luxury 2-Door Parametric Wardrobe
  const templateWardrobe = await prisma.productTemplate.upsert({
    where: { slug: 'luxury-2door-wardrobe' },
    update: {},
    create: {
      categoryId: catWardrobes.id,
      slug: 'luxury-2door-wardrobe',
      nameAr: 'خزانة ملابس مودرن درفتين مخصصة',
      nameEn: 'Luxury 2-Door Custom Modular Wardrobe',
      minWidthMm: 800,
      maxWidthMm: 2400,
      minHeightMm: 1800,
      maxHeightMm: 3000,
      minDepthMm: 450,
      maxDepthMm: 750,
      defaultWidthMm: 1200,
      defaultHeightMm: 2400,
      defaultDepthMm: 600,
      basePriceSar: 1850.0000,
      parametricRules: {
        shelvesCalculation: "Math.floor(heightMm / 400) - 1",
        hingesPerDoor: "heightMm > 2200 ? 5 : (heightMm > 1600 ? 4 : 3)",
        recommendedHangingRodWidth: "widthMm - 36",
        backPanelGrooveDepthMm: 8,
      },
      isActive: true,
    },
  });

  // Map Blum Hinge to Template
  await prisma.templateHardwareMap.upsert({
    where: {
      templateId_hardwareId: {
        templateId: templateWardrobe.id,
        hardwareId: hwHinge.id,
      },
    },
    update: {},
    create: {
      templateId: templateWardrobe.id,
      hardwareId: hwHinge.id,
      formulaRule: "doorsCount * (heightMm > 2200 ? 5 : 4)",
      defaultQty: 8,
    },
  });
  console.log('✅ Product Template seeded: 2-Door Custom Wardrobe');

  // 9. Pricing Rule: Official 2026 Production Rule (ZATCA 15%)
  const pricingRule = await prisma.pricingRule.create({
    data: {
      companyId: company.id,
      version: 1,
      ruleName: 'SATCO Jeddah Standard 2026 Rate Card',
      cuttingPerMeterSar: 1.5000,
      edgeBandingPerMeterSar: 3.5000,
      cncPerHoleSar: 0.3500,
      laborMarkupRate: 0.1800, // 18% Factory assembly labor
      marginRate: 0.2200,      // 22% Gross commercial margin
      vatPercentage: 15.0000,  // Exact 15.0000% ZATCA VAT
      effectiveFrom: new Date('2026-01-01T00:00:00Z'),
      createdById: adminUser.id,
    },
  });
  console.log('✅ Active Pricing Rule created with 15% ZATCA VAT');

  // 10. Branches (BR-BRN-001: stock movements must be attributable to a branch)
  const branchDefs = [
    { code: 'RUH-HQ', nameAr: 'الرياض - الإدارة العامة', nameEn: 'Riyadh Head Office',
      city: 'Riyadh', branchType: 'SALES_OFFICE' as const, phone: '+966114928000' },
    { code: 'JED-SHOW', nameAr: 'جدة - المعرض', nameEn: 'Jeddah Showroom',
      city: 'Jeddah', branchType: 'SHOWROOM' as const, phone: '+966555833550' },
    { code: 'DMM-SHOW', nameAr: 'الدمام - المعرض', nameEn: 'Dammam Showroom',
      city: 'Dammam', branchType: 'SHOWROOM' as const, phone: '+966578894380' },
    { code: 'RUH-FACTORY', nameAr: 'الرياض - المصنع', nameEn: 'Riyadh Factory',
      city: 'Riyadh', branchType: 'FACTORY' as const, phone: '+966561111480' },
  ];

  const branches = [];
  for (const def of branchDefs) {
    const branch = await prisma.branch.upsert({
      where: { companyId_code: { companyId: company.id, code: def.code } },
      update: {},
      create: {
        companyId: company.id,
        code: def.code,
        nameAr: def.nameAr,
        nameEn: def.nameEn,
        branchType: def.branchType,
        city: def.city,
        phone: def.phone,
        whatsappNumber: def.phone,
        isActive: true,
      },
    });
    branches.push(branch);
  }
  console.log('✅ Branches seeded:', branches.map((b) => b.code).join(', '));

  // 11. Branch stock (BR-BRN-001: availability lives per branch, never company-wide).
  // item_key must equal "{itemType}:{id}" — the DB rejects anything else.
  type StockSeed = {
    branchCode: string;
    itemType: 'MATERIAL_SHEET' | 'HARDWARE' | 'EDGE_BANDING';
    id: string;
    qty: number;
    reorder: number;
  };

  const stockSeed: StockSeed[] = [
    { branchCode: 'RUH-FACTORY', itemType: 'MATERIAL_SHEET', id: matOak.id, qty: 260, reorder: 60 },
    { branchCode: 'RUH-FACTORY', itemType: 'MATERIAL_SHEET', id: matGlossWhite.id, qty: 180, reorder: 50 },
    { branchCode: 'RUH-FACTORY', itemType: 'MATERIAL_SHEET', id: matBacking.id, qty: 400, reorder: 100 },
    { branchCode: 'JED-SHOW', itemType: 'MATERIAL_SHEET', id: matOak.id, qty: 35, reorder: 10 },
    { branchCode: 'DMM-SHOW', itemType: 'MATERIAL_SHEET', id: matGlossWhite.id, qty: 28, reorder: 10 },
    { branchCode: 'RUH-FACTORY', itemType: 'HARDWARE', id: hwHinge.id, qty: 1800, reorder: 400 },
    { branchCode: 'RUH-FACTORY', itemType: 'HARDWARE', id: hwRunner.id, qty: 620, reorder: 150 },
    { branchCode: 'RUH-FACTORY', itemType: 'EDGE_BANDING', id: edgeOak.id, qty: 3200, reorder: 800 },
    { branchCode: 'RUH-FACTORY', itemType: 'EDGE_BANDING', id: edgeWhite.id, qty: 4800, reorder: 1000 },
  ];

  const branchByCode = new Map(branches.map((b) => [b.code, b]));
  for (const row of stockSeed) {
    const branch = branchByCode.get(row.branchCode);
    if (!branch) continue;

    const itemKey = `${row.itemType}:${row.id}`;
    const where =
      row.itemType === 'MATERIAL_SHEET'
        ? { materialSheetId: row.id }
        : row.itemType === 'HARDWARE'
          ? { hardwareItemId: row.id }
          : { edgeBandingId: row.id };

    await prisma.branchStock.upsert({
      where: { branchId_itemKey: { branchId: branch.id, itemKey } },
      update: {},
      create: {
        branchId: branch.id,
        itemType: row.itemType,
        itemKey,
        ...where,
        availableQty: row.qty,
        reorderLevel: row.reorder,
      },
    });
  }
  console.log(`✅ Branch stock seeded: ${stockSeed.length} rows across ${branchByCode.size} branches`);

  // 12. Colour catalogues + swatches (BR-MAT-003: catalogue -> swatch lineage)
  const catalogueDefs = [
    {
      code: 'ETCO',
      family: 'ETCO' as const,
      nameAr: 'كتالوج ETCO للرخام الصناعي',
      nameEn: 'ETCO Engineered Stone Catalogue',
    },
    {
      code: '5PLUS',
      family: 'FIVE_PLUS' as const,
      nameAr: 'كتالوج 5Plus',
      nameEn: '5Plus Catalogue',
    },
    {
      code: '7PLUS',
      family: 'SEVEN_PLUS' as const,
      nameAr: 'كتالوج 7Plus',
      nameEn: '7Plus Premium Catalogue',
    },
  ];

  const swatchDefs = [
    { catalogue: 'ETCO', code: 'E-408', nameAr: 'أبيض ناصع', nameEn: 'Clean White',
      finish: 'GLOSS' as const, hex: '#F7F7F5', sort: 1 },
    { catalogue: 'ETCO', code: 'E-403', nameAr: 'أبيض رمادي فاتح', nameEn: 'Light Grey White',
      finish: 'MATTE' as const, hex: '#E8E8E6', sort: 2 },
    { catalogue: 'ETCO', code: 'E-413', nameAr: 'خشبي فاتح', nameEn: 'Light Wood',
      finish: 'NATURAL_WOOD' as const, hex: '#D8C9B0', sort: 3 },
    { catalogue: '5PLUS', code: 'P5-101', nameAr: 'بيج رملي', nameEn: 'Sand Beige',
      finish: 'MATTE' as const, hex: '#DCCBB4', sort: 1 },
    { catalogue: '7PLUS', code: 'P7-201', nameAr: 'رخام أبيض فاخر', nameEn: 'Premium Calacatta',
      finish: 'STONE_EFFECT' as const, hex: '#F2F1EE', sort: 1 },
  ];

  const catalogues = new Map<string, { id: string }>();
  for (const def of catalogueDefs) {
    const catalogue = await prisma.colourCatalogue.upsert({
      where: { companyId_code: { companyId: company.id, code: def.code } },
      update: {},
      create: {
        companyId: company.id,
        code: def.code,
        family: def.family,
        nameAr: def.nameAr,
        nameEn: def.nameEn,
      },
    });
    catalogues.set(def.code, catalogue);
  }

  const swatchIds: Record<string, string> = {};
  for (const def of swatchDefs) {
    const catalogue = catalogues.get(def.catalogue);
    if (!catalogue) continue;

    const swatch = await prisma.colourSwatch.upsert({
      where: { catalogueId_code: { catalogueId: catalogue.id, code: def.code } },
      update: {},
      create: {
        catalogueId: catalogue.id,
        code: def.code,
        nameAr: def.nameAr,
        nameEn: def.nameEn,
        finishType: def.finish,
        hexApprox: def.hex,
        lengthMm: 2440,
        widthMm: 1220,
        thicknessMm: 12.00,
        pricePerSqmSar: 210.0000,
        availableForSale: true,
        sortOrder: def.sort,
      },
    });
    swatchIds[`${def.catalogue}/${def.code}`] = swatch.id;
  }
  console.log(`✅ Colour catalogues seeded: ${catalogues.size} catalogues, ${Object.keys(swatchIds).length} swatches`);

  // 13. Showroom swatch stock so BR-BRN-003 (pickup needs local stock) is satisfiable
  const swatchStock: Array<[string, string, number]> = [
    ['JED-SHOW', 'ETCO/E-408', 12],
    ['JED-SHOW', 'ETCO/E-403', 8],
    ['JED-SHOW', '7PLUS/P7-201', 4],
    ['DMM-SHOW', 'ETCO/E-408', 10],
    ['DMM-SHOW', '5PLUS/P5-101', 6],
  ];

  for (const [branchCode, swatchKey, qty] of swatchStock) {
    const branch = branchByCode.get(branchCode);
    const swatchId = swatchIds[swatchKey];
    if (!branch || !swatchId) continue;

    const itemKey = `COLOUR_SWATCH:${swatchId}`;
    await prisma.branchStock.upsert({
      where: { branchId_itemKey: { branchId: branch.id, itemKey } },
      update: {},
      create: {
        branchId: branch.id,
        itemType: 'COLOUR_SWATCH',
        itemKey,
        colourSwatchId: swatchId,
        availableQty: qty,
        reorderLevel: 3,
      },
    });
  }
  console.log(`✅ Swatch stock seeded at showrooms: ${swatchStock.length} rows`);

  // 14. Suppliers (import procurement origin for BR-PRC-006 landed cost)
  const supplierDefs = [
    { code: 'EGGER-CN', nameAr: 'إيجر الصين', nameEn: 'Egger Trading (Shanghai)',
      country: 'CN', currency: 'USD', leadTime: 45, terms: '30% advance, 70% against B/L' },
    { code: 'REHAU-IN', nameAr: 'ريهاو الهند', nameEn: 'Rehau Edgeband India',
      country: 'IN', currency: 'USD', leadTime: 30, terms: 'LC at sight' },
    { code: 'BLUM-AT', nameAr: 'بلوم النمسا', nameEn: 'Blum Austria',
      country: 'AT', currency: 'EUR', leadTime: 38, terms: 'Net 45' },
  ];

  for (const def of supplierDefs) {
    await prisma.supplier.upsert({
      where: { companyId_code: { companyId: company.id, code: def.code } },
      update: {},
      create: {
        companyId: company.id,
        code: def.code,
        nameAr: def.nameAr,
        nameEn: def.nameEn,
        country: def.country,
        defaultCurrency: def.currency,
        leadTimeDays: def.leadTime,
        paymentTerms: def.terms,
        isActive: true,
      },
    });
  }
  console.log(`✅ Suppliers seeded: ${supplierDefs.length}`);

  // 15. FX rates (BR-PRC-007: append-only, frozen per document)
  const fxDefs = [
    { base: 'USD', quote: 'SAR', rate: 3.750000, source: 'SAMA peg' },
    { base: 'EUR', quote: 'SAR', rate: 4.120000, source: 'SAMA indicative' },
  ];

  for (const def of fxDefs) {
    await prisma.fxRate.upsert({
      where: {
        companyId_baseCurrency_quoteCurrency_effectiveFrom: {
          companyId: company.id,
          baseCurrency: def.base,
          quoteCurrency: def.quote,
          effectiveFrom: new Date('2026-01-01T00:00:00Z'),
        },
      },
      update: {},
      create: {
        companyId: company.id,
        baseCurrency: def.base,
        quoteCurrency: def.quote,
        rate: def.rate,
        source: def.source,
        effectiveFrom: new Date('2026-01-01T00:00:00Z'),
      },
    });
  }
  console.log(`✅ FX rates seeded: ${fxDefs.map((f) => `${f.base}/${f.quote}`).join(', ')}`);

  // 16. UOM conversions (sheets -> sqm, rolls -> metres, boxes -> pieces)
  const uomDefs = [
    { category: 'SHEET', from: 'SHEET', to: 'SQM', factor: 2.97680000,
      notes: '2440 x 1220 mm sheet = 2.9768 m2' },
    { category: 'SHEET', from: 'SQM', to: 'SHEET', factor: 0.33593000,
      notes: 'Inverse of sheet -> m2' },
    { category: 'EDGE', from: 'ROLL', to: 'METER', factor: 200.00000000,
      notes: 'Standard 200 m Rehau reel' },
    { category: 'HARDWARE', from: 'BOX', to: 'PIECE', factor: 50.00000000,
      notes: 'Blum hinge box of 50' },
  ];

  for (const def of uomDefs) {
    await prisma.uomConversion.upsert({
      where: { category_fromUom_toUom: { category: def.category, fromUom: def.from, toUom: def.to } },
      update: {},
      create: {
        category: def.category,
        fromUom: def.from,
        toUom: def.to,
        factor: def.factor,
        notes: def.notes,
      },
    });
  }
  console.log(`✅ UOM conversions seeded: ${uomDefs.length}`);

  // 17. Retail price tiers (BR-PRC-009: no overlapping windows per channel+item)
  const tierSeed: Array<{ key: string; minQty: number; price: number; uom: string }> = [
    { key: `MATERIAL_SHEET:${matOak.id}`, minQty: 1, price: 125.0000, uom: 'SQM' },
    { key: `MATERIAL_SHEET:${matOak.id}`, minQty: 20, price: 118.0000, uom: 'SQM' },
    { key: `MATERIAL_SHEET:${matGlossWhite.id}`, minQty: 1, price: 145.0000, uom: 'SQM' },
    { key: `EDGE_BANDING:${edgeOak.id}`, minQty: 1, price: 3.5000, uom: 'METER' },
    { key: `HARDWARE:${hwHinge.id}`, minQty: 1, price: 26.0000, uom: 'PIECE' },
  ];

  for (const tier of tierSeed) {
    const [prefix, id] = tier.key.split(':');
    const where =
      prefix === 'MATERIAL_SHEET'
        ? { materialSheetId: id as string | null, hardwareItemId: null, edgeBandingId: null, colourSwatchId: null }
        : prefix === 'HARDWARE'
          ? { materialSheetId: null, hardwareItemId: id as string | null, edgeBandingId: null, colourSwatchId: null }
          : { materialSheetId: null, hardwareItemId: null, edgeBandingId: id as string | null, colourSwatchId: null };

    // Idempotency key: channel + item + rung + window start. A closed historical
    // window must not be mistaken for "missing", which would re-insert and trip
    // the exclusion constraint (BR-PRC-009).
    const effectiveFrom = new Date('2026-01-01T00:00:00Z');
    const existing = await prisma.priceTier.findFirst({
      where: {
        channel: 'RETAIL',
        itemKey: tier.key,
        minQuantity: tier.minQty,
        effectiveFrom,
        ...where,
      },
    });

    if (!existing) {
      await prisma.priceTier.create({
        data: {
          channel: 'RETAIL',
          itemKey: tier.key,
          ...where,
          minQuantity: tier.minQty,
          pricePerUnitSar: tier.price,
          uomCode: tier.uom,
          effectiveFrom,
        },
      });
    }
  }
  console.log(`✅ Retail price tiers seeded: ${tierSeed.length}`);

  console.log('🎉 Seeding successfully completed without error!');
}

main()
  .catch((e) => {
    console.error('❌ Error during seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
