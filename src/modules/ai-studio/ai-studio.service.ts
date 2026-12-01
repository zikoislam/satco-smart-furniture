import {
  GenerateConceptInput,
  GeneratedConceptResult,
  RoomMeasurementConfirmation,
  MatchedCatalogItem,
} from './ai-studio.types';
import {
  detectVisionClientConfig,
  generateOrEditImageViaCloudflare,
  generateOrEditImageViaGateway,
  generateOrEditImageViaGemini,
  generateOrEditImageViaOpenAI,
  refineConceptCommandViaGateway,
  AIVisionClientConfig,
} from './ai-gateway.client';
import {
  parseDesignCommand,
  applyCommandToFurnitureItems,
  ParsedCommandDirectives,
} from './command-parser';
import crypto from 'crypto';

export type { AIVisionClientConfig };

export interface AIServiceInterface {
  generateRoomConcept(
    input: GenerateConceptInput,
    companyId?: string
  ): Promise<GeneratedConceptResult>;
  confirmRoomMeasurements(
    input: RoomMeasurementConfirmation,
    customerId: string
  ): Promise<{
    confirmationId: string;
    conceptId: string;
    verifiedForQuotation: boolean;
    confirmedAt: string;
  }>;
}

export class GenerativeAIService implements AIServiceInterface {
  private inMemoryConceptStore = new Map<string, GeneratedConceptResult>();
  private inMemoryConfirmations = new Map<string, RoomMeasurementConfirmation>();

  public getVisionClientConfig(): AIVisionClientConfig {
    return detectVisionClientConfig();
  }

  async generateRoomConcept(
    input: GenerateConceptInput,
    _companyId?: string,
    runtimeOidcToken?: string
  ): Promise<GeneratedConceptResult> {
    const conceptId = crypto.randomUUID();
    const config = this.getVisionClientConfig();

    // 1. Parse natural-language command & room dimensions into real joinery directives
    const parsedCommand = parseDesignCommand(input.userPrompt, input.roomDimensions);

    // 2. Build base furniture items for ALL room types, then apply parsed user command overrides
    const baseItems = this.buildMatchedFurniture(
      input.roomType,
      input.interiorStyle,
      input.budgetTier
    );
    const matchedItems = applyCommandToFurnitureItems(
      baseItems,
      parsedCommand,
      input.roomType,
      input.interiorStyle,
      input.budgetTier
    );

    const estimatedTotal = matchedItems.reduce(
      (sum, item) => sum + item.estimatedBasePriceSar,
      0
    );

    // 3. Get style metadata for ALL styles (including Scandinavian, Japandi, Luxury, Najdi)
    let { titleAr, titleEn, descAr, descEn, palette } = this.getStyleMetadata(
      input.interiorStyle,
      input.roomType
    );

    if (parsedCommand.finishColorHex && palette.length > 0) {
      palette = [
        { name: parsedCommand.normalizedPromptSummaryEn.split(' • ')[0] || 'Custom Finish', hex: parsedCommand.finishColorHex },
        ...palette.slice(1),
      ];
    }

    const primaryItem = matchedItems[0];
    let visualPrompt = [
      `Photorealistic 8k architectural interior photograph of a luxury ${input.roomType.replace(/_/g, ' ')} in Riyadh Saudi Arabia.`,
      `Style: ${input.interiorStyle.replace(/_/g, ' ')}.`,
      `Custom bespoke joinery: ${primaryItem?.nameEn || 'fitted cabinetry'} (${primaryItem?.suggestedWidthMm || 2400}mm wide x ${primaryItem?.suggestedHeightMm || 2600}mm high), crafted in ${primaryItem?.recommendedMaterial || 'Egger Halifax Oak'}.`,
      `Rehau seamless laser edge banding, recessed warm 2700K/4000K architectural LED profile strips, ultra-realistic lighting, crisp photography.`,
      input.userPrompt ? `Client requirement: ${input.userPrompt}.` : '',
    ]
      .filter(Boolean)
      .join(' ');

    // 4. Optional LLM refinement via AI Gateway for richer bilingual specs & visual prompt
    if (config.provider === 'AI_GATEWAY' && config.apiKey && process.env.NODE_ENV !== 'test') {
      const refined = await refineConceptCommandViaGateway(config.apiKey, {
        roomType: input.roomType,
        interiorStyle: input.interiorStyle,
        budgetTier: input.budgetTier,
        userPrompt: input.userPrompt,
        widthMm: primaryItem?.suggestedWidthMm,
        heightMm: primaryItem?.suggestedHeightMm,
        materialSummary: primaryItem?.recommendedMaterial,
      });
      if (refined?.titleEn) titleEn = refined.titleEn;
      if (refined?.titleAr) titleAr = refined.titleAr;
      if (refined?.descriptionEn) descEn = refined.descriptionEn;
      if (refined?.descriptionAr) descAr = refined.descriptionAr;
      if (refined?.visualPrompt) visualPrompt = refined.visualPrompt;
    } else if (input.userPrompt) {
      descEn = `${descEn} Tailored request: ${parsedCommand.normalizedPromptSummaryEn}.`;
      descAr = `${descAr} التخصيص المطلوب: ${parsedCommand.normalizedPromptSummaryAr}.`;
    }

    // 5. Generate live photorealistic visual OR dynamic architectural fallback
    let visualizationUri: string | null = null;
    let providerUsed = config.provider;
    let fallbackReason: string | undefined;

    if (process.env.NODE_ENV !== 'test' && (config.apiKey || runtimeOidcToken)) {
      if (config.provider === 'CLOUDFLARE' && config.accountId && config.apiKey) {
        const res = await generateOrEditImageViaCloudflare(config.accountId, config.apiKey, {
          prompt: visualPrompt,
          roomPhotoBase64: input.base64RoomPhoto,
        });
        visualizationUri = res.imageUri;
        providerUsed = res.providerUsed;
        fallbackReason = res.fallbackReason;
      } else if (config.provider === 'AI_GATEWAY' || (!config.apiKey && runtimeOidcToken)) {
        const res = await generateOrEditImageViaGateway(config.apiKey || runtimeOidcToken || '', {
          prompt: visualPrompt,
          roomPhotoBase64: input.base64RoomPhoto,
          runtimeOidcToken,
        });
        visualizationUri = res.imageUri;
        providerUsed = res.providerUsed;
        fallbackReason = res.fallbackReason;
      } else if (config.provider === 'OPENAI' && config.apiKey) {
        const res = await generateOrEditImageViaOpenAI(config.apiKey, { prompt: visualPrompt });
        visualizationUri = res.imageUri;
        providerUsed = res.providerUsed;
        fallbackReason = res.fallbackReason;
      } else if (config.provider === 'GEMINI' && config.apiKey) {
        const res = await generateOrEditImageViaGemini(config.apiKey, {
          prompt: visualPrompt,
          roomPhotoBase64: input.base64RoomPhoto,
        });
        visualizationUri = res.imageUri;
        providerUsed = res.providerUsed;
        fallbackReason = res.fallbackReason;
      }
    }

    const renderMode = visualizationUri ? 'PHOTOREALISTIC_AI' : 'ARCHITECTURAL_FALLBACK';
    if (!visualizationUri) {
      providerUsed = 'FALLBACK';
      const svgConcept = this.generateWatermarkedConceptVisual(
        input.interiorStyle,
        input.roomType,
        palette,
        matchedItems,
        parsedCommand
      );
      visualizationUri = `data:image/svg+xml;utf8,${encodeURIComponent(svgConcept)}`;
    }

    const result: GeneratedConceptResult = {
      conceptId,
      roomType: input.roomType,
      interiorStyle: input.interiorStyle,
      titleAr,
      titleEn,
      descriptionAr: descAr,
      descriptionEn: descEn,
      advisoryDisclaimerAr:
        'مفهوم تصميم استشاري بالذكاء الاصطناعي - يتطلب قياسات دقيقة على أرض الواقع قبل التعميد والتصنيع.',
      advisoryDisclaimerEn:
        'Advisory AI concept suggestion - requires confirmed physical room measurements prior to binding fabrication.',
      watermarkText: 'SATCO AI STUDIO — ADVISORY CONCEPT ONLY',
      colorPalette: palette,
      visualizationImageUri: visualizationUri,
      matchedFurnitureItems: matchedItems,
      estimatedTotalSar: estimatedTotal,
      mandatoryMeasurementConfirmationRequired: true,
      providerUsed,
      renderMode,
      appliedCommandSummaryEn: parsedCommand.normalizedPromptSummaryEn,
      appliedCommandSummaryAr: parsedCommand.normalizedPromptSummaryAr,
      fallbackReason,
      createdAt: new Date().toISOString(),
    };

    this.inMemoryConceptStore.set(conceptId, result);
    return result;
  }

  async confirmRoomMeasurements(
    input: RoomMeasurementConfirmation,
    _customerId: string
  ): Promise<{
    confirmationId: string;
    conceptId: string;
    verifiedForQuotation: boolean;
    confirmedAt: string;
  }> {
    const confirmationId = crypto.randomUUID();
    this.inMemoryConfirmations.set(confirmationId, input);

    return {
      confirmationId,
      conceptId: input.conceptId,
      verifiedForQuotation: true,
      confirmedAt: new Date().toISOString(),
    };
  }

  getConceptById(conceptId: string): GeneratedConceptResult | undefined {
    return this.inMemoryConceptStore.get(conceptId);
  }

  private buildMatchedFurniture(
    roomType: string,
    style: string,
    tier: 'ECONOMY' | 'PREMIUM' | 'LUXURY'
  ): MatchedCatalogItem[] {
    const multiplier = tier === 'LUXURY' ? 1.5 : tier === 'ECONOMY' ? 0.8 : 1.0;

    if (roomType === 'BEDROOM' || roomType === 'WALK_IN_CLOSET') {
      return [
        {
          nameAr: 'خزانة ملابس جدارية متكاملة ٤ أبواب',
          nameEn: '4-Door Integrated Full-Wall Wardrobe',
          category: 'WARDROBE',
          suggestedWidthMm: 2400,
          suggestedHeightMm: 2600,
          suggestedDepthMm: 600,
          recommendedMaterial:
            style === 'CONTEMPORARY_LUXURY'
              ? 'Egger H1180 Natural Oak + Bronze Fluted Glass'
              : 'Egger H3303 Natural Halifax Oak 18mm',
          finishColorHex: '#B59477',
          estimatedBasePriceSar: Math.round(4850 * multiplier),
          parametricConfigUrl: '/configurator?template=wardrobe-4door',
        },
        {
          nameAr: 'طاولة تزيين معلقة مع مرآة ذكية LED',
          nameEn: 'Suspended Vanity Desk with Smart LED Mirror',
          category: 'DRESSING_TABLE',
          suggestedWidthMm: 1200,
          suggestedHeightMm: 750,
          suggestedDepthMm: 450,
          recommendedMaterial: 'Egger W1000 Premium White Matt',
          finishColorHex: '#F4F4F4',
          estimatedBasePriceSar: Math.round(1650 * multiplier),
        },
      ];
    }

    if (roomType === 'KITCHEN') {
      return [
        {
          nameAr: 'كاونتر مطبخ ألماني مع خزائن علوية وأنظمة Blum',
          nameEn: 'Modular German Kitchen Pantry & Upper Cabinets (Blum Aventos)',
          category: 'KITCHEN_PANTRY',
          suggestedWidthMm: 3600,
          suggestedHeightMm: 2400,
          suggestedDepthMm: 600,
          recommendedMaterial: 'Egger W1100 Alpine White Moisture-Resistant + Quartz Top',
          finishColorHex: '#EFECE6',
          estimatedBasePriceSar: Math.round(9200 * multiplier),
          parametricConfigUrl: '/configurator?cat=kitchens',
        },
        {
          nameAr: 'جزيرة تحضير وسطية مع أدراج Blum Tandembox',
          nameEn: 'Kitchen Prep Island with Blum Tandembox Drawers',
          category: 'CABINET',
          suggestedWidthMm: 1800,
          suggestedHeightMm: 900,
          suggestedDepthMm: 800,
          recommendedMaterial: 'Egger H1180 Halifax Oak & Matte Anthracite',
          finishColorHex: '#3B3F46',
          estimatedBasePriceSar: Math.round(3800 * multiplier),
        },
      ];
    }

    if (roomType === 'MAJLIS' || roomType === 'LIVING_ROOM') {
      return [
        {
          nameAr: 'وحدة تلفزيون جدارية فاخرة مع رفوف مخفية',
          nameEn: 'Luxury Wall-Mounted TV Entertainment Unit',
          category: 'TV_UNIT',
          suggestedWidthMm: 2800,
          suggestedHeightMm: 2200,
          suggestedDepthMm: 400,
          recommendedMaterial: 'Egger U999 Black Matt & Bronze Profile',
          finishColorHex: '#222222',
          estimatedBasePriceSar: Math.round(3900 * multiplier),
          parametricConfigUrl: '/configurator?template=tv-unit-majlis',
        },
        {
          nameAr: 'خزانة عرض كونسول كلاسيكي مع إنارة خطية',
          nameEn: 'Classic Console Display Cabinet with Linear LED',
          category: 'CABINET',
          suggestedWidthMm: 1800,
          suggestedHeightMm: 900,
          suggestedDepthMm: 450,
          recommendedMaterial: 'Egger H1180 Natural Halifax Oak',
          finishColorHex: '#8C6D4F',
          estimatedBasePriceSar: Math.round(2300 * multiplier),
        },
      ];
    }

    if (roomType === 'HOME_OFFICE') {
      return [
        {
          nameAr: 'مكتبة جدارية تنفيذية مع إضاءة LED مدمجة',
          nameEn: 'Executive Floor-to-Ceiling Bookshelf & Storage Wall',
          category: 'BOOKSHELF',
          suggestedWidthMm: 2800,
          suggestedHeightMm: 2600,
          suggestedDepthMm: 400,
          recommendedMaterial: 'Egger H3730 Natural Hickory + Matte Black Frame',
          finishColorHex: '#6F543D',
          estimatedBasePriceSar: Math.round(4200 * multiplier),
        },
        {
          nameAr: 'مكتب تنفيذي بتمرير كابلات مخفي',
          nameEn: 'Executive Desk with Concealed Cable Management',
          category: 'CABINET',
          suggestedWidthMm: 1800,
          suggestedHeightMm: 750,
          suggestedDepthMm: 750,
          recommendedMaterial: 'Egger U999 PerfectSense Matt Black',
          finishColorHex: '#1F242B',
          estimatedBasePriceSar: Math.round(2150 * multiplier),
        },
      ];
    }

    if (roomType === 'DINING_ROOM') {
      return [
        {
          nameAr: 'بوفيه طعام فاخر مع واجهة زجاج برونزي وإنارة دافئة',
          nameEn: 'Luxury Dining Sideboard & Bronze Glass Crockery Vitrine',
          category: 'CABINET',
          suggestedWidthMm: 2400,
          suggestedHeightMm: 2200,
          suggestedDepthMm: 450,
          recommendedMaterial: 'Egger H1180 Oak + Bronze Fluted Glass',
          finishColorHex: '#8C6239',
          estimatedBasePriceSar: Math.round(4450 * multiplier),
        },
      ];
    }

    return [
      {
        nameAr: 'خزانة تخزين ذكية متعددة الاستخدامات',
        nameEn: 'Smart Multipurpose Storage Cabinet',
        category: 'CABINET',
        suggestedWidthMm: 1800,
        suggestedHeightMm: 2200,
        suggestedDepthMm: 500,
        recommendedMaterial: 'Egger U708 Light Grey',
        finishColorHex: '#CCCCCC',
        estimatedBasePriceSar: Math.round(2750 * multiplier),
      },
    ];
  }

  private getStyleMetadata(style: string, roomType: string) {
    const cleanRoom = roomType.replace(/_/g, ' ');
    switch (style) {
      case 'NEOCLASSICAL_SAUDI':
        return {
          titleAr: `تصميم ${cleanRoom} نيوكلاسيكي سعودي فاخر`,
          titleEn: `Luxury Saudi Neoclassical ${cleanRoom} Concept`,
          descAr:
            'مزيج بين الفخامة المعاصرة واللمسات التراثية النجدية مع خطوط زخرفية متناسقة وخشب السنديان الطبيعي.',
          descEn:
            'Harmonious fusion of modern luxury and heritage Najdi warmth, featuring natural oak tones and bronze accents.',
          palette: [
            { name: 'Desert Sand Warm Oak', hex: '#C2A382' },
            { name: 'Pure Al-Diriyah Cream', hex: '#F5EFEB' },
            { name: 'Bronze Trim', hex: '#8C6239' },
            { name: 'Deep Espresso', hex: '#2A1E17' },
          ],
        };
      case 'CONTEMPORARY_LUXURY':
        return {
          titleAr: `تصميم ${cleanRoom} فخامة معاصرة مع زجاج برونزي و LED`,
          titleEn: `Contemporary Luxury ${cleanRoom} with Bronze Glass & LED`,
          descAr:
            'واجهة معمارية راقية بزجاج برونزي مضلع وإضاءة LED دافئة مدمجة مع ألواح PerfectSense المقاومة للبصمات.',
          descEn:
            'Architectural showcase featuring bronze fluted glass vitrines, warm recessed LED profiles, and anti-fingerprint PerfectSense surfaces.',
          palette: [
            { name: 'PerfectSense Charcoal', hex: '#23272F' },
            { name: 'Brushed Champagne Gold', hex: '#D4AF37' },
            { name: 'Bronze Fluted Tint', hex: '#78512A' },
            { name: 'Warm Alabaster', hex: '#EAE5DC' },
          ],
        };
      case 'JAPANDI':
        return {
          titleAr: `تصميم ${cleanRoom} ياباندي هادئ بلمسات طبيعية`,
          titleEn: `Serene Japandi Calm ${cleanRoom} Concept`,
          descAr:
            'توازن متناغم بين البساطة اليابانية والدفء الاسكندنافي باستخدام شرائح الخشب الطبيعي وألوان الرمال الهادئة.',
          descEn:
            'Zen balance of Japanese minimalism and organic timber slats in muted sand and warm oak tones.',
          palette: [
            { name: 'Natural Ash Timber', hex: '#C7B299' },
            { name: 'Washi Linen White', hex: '#F4F1EA' },
            { name: 'Pebble Stone', hex: '#8A857C' },
            { name: 'Charcoal Slat', hex: '#2C2A27' },
          ],
        };
      case 'SCANDINAVIAN':
        return {
          titleAr: `تصميم ${cleanRoom} اسكندنافي مشرق وعملي`,
          titleEn: `Warm Nordic Scandinavian ${cleanRoom} Concept`,
          descAr:
            'إضاءة طبيعية مشرقة مع أخشاب البلوط الفاتحة وتوزيع ذكي للمساحات التخزينية بأسلوب عملي حديث.',
          descEn:
            'Airy Nordic brightness pairing light oak carcasses with crisp alpine white shutters and ergonomic storage bays.',
          palette: [
            { name: 'Nordic Light Oak', hex: '#D1B38F' },
            { name: 'Fjord White Matt', hex: '#F7F8FA' },
            { name: 'Mist Grey', hex: '#AEB6BF' },
            { name: 'Slate Accent', hex: '#34495E' },
          ],
        };
      case 'TRADITIONAL_NAJDI_FUSION':
        return {
          titleAr: `تصميم ${cleanRoom} نجدي تراثي مطور`,
          titleEn: `Modern Najdi Heritage Fusion ${cleanRoom} Concept`,
          descAr:
            'تفاصيل هندسية مستوحاة من العمارة النجدية الأصيلة ممزوجة بتقنية التقطيع الألماني CNC وحلول التخزين الذكية.',
          descEn:
            'Geometric Najdi architectural motifs crafted via precision German CNC joinery with warm desert limestone hues.',
          palette: [
            { name: 'Riyadh Limestone', hex: '#D8C7B2' },
            { name: 'Aged Cedar Oak', hex: '#8D603C' },
            { name: 'Heritage Brass', hex: '#C59B49' },
            { name: 'Saddle Umber', hex: '#3F2D21' },
          ],
        };
      case 'MODERN_MINIMALIST':
      default:
        return {
          titleAr: `تصميم ${cleanRoom} عصري تبسيطي ذكي`,
          titleEn: `Modern Minimalist Smart ${cleanRoom} Concept`,
          descAr:
            'تصميم انسيابي يركز على استغلال المساحات بأبواب بدون مقابض وإنارة مدمجة لراحة وهدوء بصري.',
          descEn:
            'Clean architectural lines with handle-less push-to-open doors, concealed LED lighting, and optimal spatial efficiency.',
          palette: [
            { name: 'Titanium Grey', hex: '#4A4F55' },
            { name: 'Matt Pure White', hex: '#FFFFFF' },
            { name: 'Halifax Natural Oak', hex: '#B59477' },
            { name: 'Anthracite Shadow', hex: '#212529' },
          ],
        };
    }
  }

  private generateWatermarkedConceptVisual(
    style: string,
    roomType: string,
    palette: { name: string; hex: string }[],
    items: MatchedCatalogItem[],
    parsed: ParsedCommandDirectives
  ): string {
    const primary = items[0];
    const p1 = primary?.finishColorHex || palette[0]?.hex || '#B59477';
    const p2 = palette[1]?.hex || '#F5EFEB';
    const p3 = palette[2]?.hex || '#8C6239';
    const bays = Math.min(8, Math.max(2, parsed.doorCount || Math.floor((primary?.suggestedWidthMm || 2400) / 600)));
    const unitWidthPx = 420;
    const bayWidth = unitWidthPx / bays;
    const hasLed = parsed.features.includes('RECESSED_LED') || style === 'CONTEMPORARY_LUXURY';

    const doorDividers = Array.from({ length: bays - 1 }, (_, idx) => {
      const x = Math.round((idx + 1) * bayWidth);
      return `
        <line x1="${x}" y1="0" x2="${x}" y2="320" stroke="#18120d" stroke-width="2.5" />
        <rect x="${x - 6}" y="125" width="3" height="65" rx="1.5" fill="#d4af37" />
        <rect x="${x + 3}" y="125" width="3" height="65" rx="1.5" fill="#d4af37" />
      `;
    }).join('');

    const dimLabel = `${primary?.suggestedWidthMm || 2400} x ${primary?.suggestedHeightMm || 2600} mm`;

    return `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 650" width="100%" height="100%" style="background:#0B1120; font-family:system-ui, -apple-system, sans-serif;">
  <defs>
    <linearGradient id="wallGrad" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#1a2234" />
      <stop offset="100%" stop-color="#0f1523" />
    </linearGradient>
    <linearGradient id="floorGrad" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#2a241f" />
      <stop offset="100%" stop-color="#14110f" />
    </linearGradient>
    <linearGradient id="woodFinish" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${p1}" />
      <stop offset="100%" stop-color="${p3}" />
    </linearGradient>
    <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="8" result="blur" />
      <feComposite in="SourceGraphic" in2="blur" operator="over" />
    </filter>
  </defs>

  <polygon points="0,0 1000,0 850,430 150,430" fill="url(#wallGrad)" />
  <polygon points="0,0 150,430 0,650" fill="#131926" opacity="0.95" />
  <polygon points="1000,0 850,430 1000,650" fill="#0d121c" opacity="0.95" />
  <polygon points="0,650 150,430 850,430 1000,650" fill="url(#floorGrad)" />

  <line x1="190" y1="55" x2="810" y2="55" stroke="${hasLed ? '#fde68a' : '#bae6fd'}" stroke-width="4" filter="url(#glow)" opacity="0.85" />

  <!-- Parametric Cabinetry Unit Scaled to Commanded Bays -->
  <g transform="translate(210, 140)">
    <rect x="0" y="0" width="${unitWidthPx}" height="320" rx="5" fill="url(#woodFinish)" stroke="#443224" stroke-width="3" />
    ${doorDividers}
    <line x1="0" y1="320" x2="${unitWidthPx}" y2="320" stroke="#fbbf24" stroke-width="${hasLed ? 7 : 4}" filter="url(#glow)" opacity="0.9" />
    <!-- Dimension Callout Line -->
    <line x1="0" y1="-22" x2="${unitWidthPx}" y2="-22" stroke="#38bdf8" stroke-width="1.5" stroke-dasharray="4 3" />
    <rect x="${unitWidthPx / 2 - 75}" y="-34" width="150" height="22" rx="11" fill="#0f172a" stroke="#38bdf8" stroke-width="1" />
    <text x="${unitWidthPx / 2}" y="-19" text-anchor="middle" fill="#7dd3fc" font-size="11" font-weight="700">${dimLabel} · ${bays} Bays</text>
  </g>

  <!-- Secondary Piece / Side Console -->
  <g transform="translate(670, 240)">
    <rect x="0" y="0" width="160" height="190" rx="5" fill="${p2}" opacity="0.92" stroke="#64748b" stroke-width="1.5" />
    <circle cx="80" cy="-32" r="46" fill="none" stroke="#d4af37" stroke-width="3" filter="url(#glow)" />
    <line x1="0" y1="64" x2="160" y2="64" stroke="#94a3b8" stroke-width="1" />
    <line x1="0" y1="128" x2="160" y2="128" stroke="#94a3b8" stroke-width="1" />
  </g>

  <rect x="30" y="25" width="380" height="72" rx="10" fill="#000000" fill-opacity="0.72" stroke="#38bdf8" stroke-width="1.5" />
  <text x="46" y="50" fill="#38bdf8" font-size="12" font-weight="800" letter-spacing="1.4">SATCO AI VISION · PARAMETRIC ARCHITECTURAL PREVIEW</text>
  <text x="46" y="75" fill="#ffffff" font-size="14" font-weight="700">${roomType} · ${style.replace(/_/g, ' ')} · ${bays} Bays</text>

  <g transform="translate(30, 555)">
    <rect x="0" y="0" width="220" height="48" rx="24" fill="#000000" fill-opacity="0.75" />
    ${palette
      .map(
        (c, idx) =>
          `<circle cx="${32 + idx * 36}" cy="24" r="12" fill="${c.hex}" stroke="#fff" stroke-width="1.5" />`
      )
      .join('')}
  </g>

  <g transform="translate(500, 330) rotate(-20)">
    <text text-anchor="middle" fill="#ffffff" fill-opacity="0.12" font-size="32" font-weight="900" letter-spacing="4">
      ADVISORY CONCEPT ONLY · NOT FOR DIRECT FABRICATION
    </text>
    <text y="38" text-anchor="middle" fill="#ffffff" fill-opacity="0.09" font-size="20" font-weight="800">
      SATCO SMART FURNITURE · MUST CONFIRM ROOM DIMENSIONS
    </text>
  </g>

  <rect x="0" y="618" width="1000" height="32" fill="#78350f" fill-opacity="0.92" />
  <text x="500" y="639" text-anchor="middle" fill="#fef3c7" font-size="12" font-weight="600">
    تنبيه نظامي: مفهوم استشاري مقترح - يلزم تأكيد مقاسات الجدران الفعلية قبل إصدار أمر التصنيع المعتمد
  </text>
</svg>
    `.trim();
  }
}

export const aiService = new GenerativeAIService();
