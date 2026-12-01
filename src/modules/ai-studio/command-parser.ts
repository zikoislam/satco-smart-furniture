import {
  FurnitureCategory,
  InteriorStyle,
  MatchedCatalogItem,
  RoomType,
} from './ai-studio.types';

export interface ParsedCommandDirectives {
  targetWidthMm?: number;
  targetHeightMm?: number;
  targetDepthMm?: number;
  doorCount?: number;
  recommendedMaterial?: string;
  finishColorHex?: string;
  requestedCategories: FurnitureCategory[];
  features: string[];
  normalizedPromptSummaryEn: string;
  normalizedPromptSummaryAr: string;
}

const MATERIAL_RULES: Array<{
  pattern: RegExp;
  material: string;
  hex: string;
  labelEn: string;
  labelAr: string;
}> = [
  {
    pattern: /bronze|fluted|برونز|مضلع/i,
    material: 'Egger H1180 Oak + Bronze Fluted Tempered Glass & Aluminium Frame',
    hex: '#8C6239',
    labelEn: 'Bronze Fluted Glass & Aluminium',
    labelAr: 'زجاج برونزي مضلع مع ألمنيوم',
  },
  {
    pattern: /marble|calacatta|رخام|كلكتا/i,
    material: 'Egger F206 Pietra Grigia / Calacatta Marble & Acoustic Slats',
    hex: '#D6D3CD',
    labelEn: 'Architectural Marble & Acoustic Slats',
    labelAr: 'رخام معماري مع شرائح صوتية',
  },
  {
    pattern: /black|anthracite|charcoal|u999|أسود|فحمي|انثراسيت/i,
    material: 'Egger U999 PM Black PerfectSense Matt + Rehau Laser Edge',
    hex: '#1F242B',
    labelEn: 'PerfectSense Matte Black',
    labelAr: 'أسود مطفي PerfectSense',
  },
  {
    pattern: /white|ivory|cream|w1000|أبيض|كريمي|عاجي/i,
    material: 'Egger W1000 PM Alpine White PerfectSense + Blum Soft-Close',
    hex: '#F3F1ED',
    labelEn: 'Alpine White Matte',
    labelAr: 'أبيض ألبين مطفي',
  },
  {
    pattern: /walnut|espresso|dark wood|جوز|بني داكن/i,
    material: 'Egger H3730 Natural Hickory / Dark Canaletto Walnut 18mm',
    hex: '#5C4033',
    labelEn: 'Dark Luxury Walnut',
    labelAr: 'خشب جوز فاخر داكن',
  },
  {
    pattern: /oak|halifax|wooden|خشب|بلوط|سنديان/i,
    material: 'Egger H1180 Natural Halifax Oak 18mm + Rehau 1mm PUR Edge',
    hex: '#B68B5A',
    labelEn: 'Halifax Natural Oak',
    labelAr: 'بلوط هاليفاكس طبيعي',
  },
];

/**
 * Parses bilingual (English & Arabic) natural-language design commands
 * into concrete millimeter dimensions, Egger material selections,
 * door counts, and hardware/lighting features.
 */
export function parseDesignCommand(
  userPrompt: string | undefined,
  roomDimensions?: { widthMm?: number; lengthMm?: number; heightMm?: number }
): ParsedCommandDirectives {
  const prompt = (userPrompt || '').trim();
  const features: string[] = [];
  const requestedCategories: FurnitureCategory[] = [];

  // 1. Extract explicit width/length in meters or millimeters if mentioned
  let targetWidthMm: number | undefined;
  let targetHeightMm: number | undefined;
  let targetDepthMm: number | undefined;

  const mmMatch = prompt.match(/(\d{3,4})\s*(?:mm|ملم)/i);
  if (mmMatch) {
    const val = Number(mmMatch[1]);
    if (val >= 600 && val <= 8000) targetWidthMm = val;
  } else {
    const meterMatch = prompt.match(/(\d+(?:\.\d+)?)\s*(?:m\b|meter|meters|متر)/i);
    if (meterMatch) {
      const valMm = Math.round(Number(meterMatch[1]) * 1000);
      if (valMm >= 600 && valMm <= 8000) targetWidthMm = valMm;
    }
  }

  // Fallback / ergonomic sizing from roomDimensions
  if (!targetWidthMm && roomDimensions) {
    const maxWall = Math.max(roomDimensions.widthMm || 0, roomDimensions.lengthMm || 0);
    if (maxWall >= 1800) {
      targetWidthMm = Math.min(5400, Math.max(1600, maxWall - 800));
    }
  }

  if (roomDimensions?.heightMm && roomDimensions.heightMm >= 2100) {
    targetHeightMm = Math.min(2900, roomDimensions.heightMm - 150);
  }
  if (/floor.?to.?ceiling|full.?height|للسقف|كامل الارتفاع/i.test(prompt)) {
    targetHeightMm = Math.min(
      3000,
      roomDimensions?.heightMm ? roomDimensions.heightMm - 50 : 2850
    );
    features.push('FLOOR_TO_CEILING');
  }

  // 2. Door / bay count
  let doorCount: number | undefined;
  const doorMatch = prompt.match(/(\d+)\s*(?:door|doors|bay|bays|أبواب|باب|درفة)/i);
  if (doorMatch) {
    const parsed = Number(doorMatch[1]);
    if (parsed >= 1 && parsed <= 12) doorCount = parsed;
  }

  // 3. Categories requested by prompt
  if (/wardrobe|closet|dressing|خزانة|دولاب|ملابس|دريسنج/i.test(prompt)) {
    requestedCategories.push('WARDROBE');
  }
  if (/tv|media|entertainment|تلفزيون|شاشة/i.test(prompt)) {
    requestedCategories.push('TV_UNIT');
  }
  if (/kitchen|pantry|counter|مطبخ|كاونتر/i.test(prompt)) {
    requestedCategories.push('KITCHEN_PANTRY');
  }
  if (/vanity|makeup|dressing table|تسريحة|تزيين/i.test(prompt)) {
    requestedCategories.push('DRESSING_TABLE');
  }
  if (/desk|book|shelf|library|مكتب|مكتبة|رفوف/i.test(prompt)) {
    requestedCategories.push('BOOKSHELF');
  }
  if (/shoe|أحذية|جزامة/i.test(prompt)) {
    requestedCategories.push('SHOE_RACK');
  }

  // 4. Hardware & luxury feature flags
  if (/led|light|ambient|warm|إنارة|ليد|إضاءة/i.test(prompt)) features.push('RECESSED_LED');
  if (/sliding|سحاب|منزلق/i.test(prompt)) features.push('SLIDING_SYSTEM');
  if (/island|جزيرة/i.test(prompt)) features.push('CENTER_ISLAND');
  if (/blum|corner|tandembox|aventos|زاوية|مفصلات/i.test(prompt)) {
    features.push('BLUM_PREMIUM_HARDWARE');
  }
  if (/acoustic|slat|شرائح|صوتية/i.test(prompt)) features.push('ACOUSTIC_SLATS');
  if (/mirror|مرآة/i.test(prompt)) features.push('SMART_MIRROR');

  // 5. Material detection
  const matchedMaterial = MATERIAL_RULES.find((r) => r.pattern.test(prompt));

  const summaryPartsEn: string[] = [];
  const summaryPartsAr: string[] = [];
  if (targetWidthMm) {
    summaryPartsEn.push(`${targetWidthMm}mm span`);
    summaryPartsAr.push(`عرض ${targetWidthMm} ملم`);
  }
  if (matchedMaterial) {
    summaryPartsEn.push(matchedMaterial.labelEn);
    summaryPartsAr.push(matchedMaterial.labelAr);
  }
  if (features.includes('RECESSED_LED')) {
    summaryPartsEn.push('Warm LED Profiles');
    summaryPartsAr.push('إنارة LED مخفية');
  }
  if (features.includes('SLIDING_SYSTEM')) {
    summaryPartsEn.push('Soft-Close Sliding');
    summaryPartsAr.push('أبواب سحاب ناعمة');
  }
  if (features.includes('CENTER_ISLAND')) {
    summaryPartsEn.push('Center Island');
    summaryPartsAr.push('جزيرة وسطية');
  }

  return {
    targetWidthMm,
    targetHeightMm,
    targetDepthMm,
    doorCount,
    recommendedMaterial: matchedMaterial?.material,
    finishColorHex: matchedMaterial?.hex,
    requestedCategories,
    features,
    normalizedPromptSummaryEn:
      summaryPartsEn.length > 0 ? summaryPartsEn.join(' • ') : 'Standard Parametric Joinery',
    normalizedPromptSummaryAr:
      summaryPartsAr.length > 0 ? summaryPartsAr.join(' • ') : 'تفصيل هندسي قياسي بالمليمتر',
  };
}

/**
 * Applies parsed user commands & room dimensions onto matched furniture pieces
 * so BOM, dimensions, materials, and SAR estimates respond dynamically to commands.
 */
export function applyCommandToFurnitureItems(
  baseItems: MatchedCatalogItem[],
  parsed: ParsedCommandDirectives,
  roomType: RoomType,
  style: InteriorStyle,
  tier: 'ECONOMY' | 'PREMIUM' | 'LUXURY'
): MatchedCatalogItem[] {
  const multiplier = tier === 'LUXURY' ? 1.5 : tier === 'ECONOMY' ? 0.8 : 1.0;
  const featureSurchargeFactor =
    1 +
    (parsed.features.includes('RECESSED_LED') ? 0.08 : 0) +
    (parsed.features.includes('FLOOR_TO_CEILING') ? 0.12 : 0) +
    (parsed.features.includes('SLIDING_SYSTEM') ? 0.1 : 0) +
    (parsed.features.includes('BLUM_PREMIUM_HARDWARE') ? 0.07 : 0);

  const updated = baseItems.map((item, idx) => {
    const isPrimary = idx === 0;
    const widthMm =
      isPrimary && parsed.targetWidthMm
        ? Math.min(6000, Math.max(600, parsed.targetWidthMm))
        : item.suggestedWidthMm;
    const heightMm =
      isPrimary && parsed.targetHeightMm
        ? Math.min(3200, Math.max(700, parsed.targetHeightMm))
        : item.suggestedHeightMm;

    const sizeRatio =
      (widthMm * heightMm) / Math.max(1, item.suggestedWidthMm * item.suggestedHeightMm);

    const adjustedPrice = Math.max(
      950,
      Math.round(item.estimatedBasePriceSar * (0.35 + 0.65 * sizeRatio) * featureSurchargeFactor)
    );

    const extraTagEn =
      isPrimary && parsed.doorCount ? ` (${parsed.doorCount}-Bay Custom)` : '';
    const extraTagAr =
      isPrimary && parsed.doorCount ? ` (${parsed.doorCount} أبواب مخصصة)` : '';

    return {
      ...item,
      nameEn: `${item.nameEn}${extraTagEn}`,
      nameAr: `${item.nameAr}${extraTagAr}`,
      suggestedWidthMm: widthMm,
      suggestedHeightMm: heightMm,
      recommendedMaterial:
        isPrimary && parsed.recommendedMaterial
          ? parsed.recommendedMaterial
          : item.recommendedMaterial,
      finishColorHex:
        isPrimary && parsed.finishColorHex ? parsed.finishColorHex : item.finishColorHex,
      estimatedBasePriceSar: adjustedPrice,
      parametricConfigUrl: `/configurator?w=${widthMm}&h=${heightMm}&d=${item.suggestedDepthMm}&doors=${parsed.doorCount || Math.max(2, Math.floor(widthMm / 600))}&cat=${roomType.toLowerCase()}`,
    };
  });

  // Add requested extra item if prompt explicitly asks for an island, TV unit, or vanity not yet present
  if (
    parsed.features.includes('CENTER_ISLAND') &&
    !updated.some((i) => i.nameEn.toLowerCase().includes('island'))
  ) {
    updated.push({
      nameAr: 'جزيرة وسطية فاخرة بأدراج زجاجية للمجوهرات والساعات',
      nameEn: 'Luxury Center Island with Glass Watch & Jewelry Drawers',
      category: 'CABINET',
      suggestedWidthMm: 1400,
      suggestedHeightMm: 900,
      suggestedDepthMm: 750,
      recommendedMaterial:
        parsed.recommendedMaterial || 'Egger H1180 Halifax Oak + Tempered Bronze Glass Top',
      finishColorHex: parsed.finishColorHex || '#8C6239',
      estimatedBasePriceSar: Math.round(3450 * multiplier),
      parametricConfigUrl: '/configurator?w=1400&h=900&d=750&doors=2',
    });
  }

  if (
    parsed.requestedCategories.includes('TV_UNIT') &&
    !updated.some((i) => i.category === 'TV_UNIT')
  ) {
    updated.push({
      nameAr: 'وحدة تلفزيون معلقة مع شرائح صوتية وإنارة محيطية',
      nameEn: 'Floating Architectural TV Unit with Acoustic Slats & LED',
      category: 'TV_UNIT',
      suggestedWidthMm: parsed.targetWidthMm ? Math.min(3600, parsed.targetWidthMm) : 2600,
      suggestedHeightMm: 2200,
      suggestedDepthMm: 400,
      recommendedMaterial:
        parsed.recommendedMaterial || 'Egger Pietra Grigia Marble & Walnut Acoustic Slats',
      finishColorHex: parsed.finishColorHex || '#2A2520',
      estimatedBasePriceSar: Math.round(3750 * multiplier),
      parametricConfigUrl: '/configurator?w=2600&h=2200&d=400&doors=3',
    });
  }

  if (
    style === 'CONTEMPORARY_LUXURY' &&
    !parsed.recommendedMaterial &&
    updated[0] &&
    !updated[0].recommendedMaterial.includes('LED')
  ) {
    updated[0].recommendedMaterial = `${updated[0].recommendedMaterial} + Integrated LED`;
  }

  return updated;
}
