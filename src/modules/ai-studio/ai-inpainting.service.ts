import { z } from 'zod';
import { RoomTypeEnum, InteriorStyleEnum, MatchedCatalogItem } from './ai-studio.types';
import { aiService } from './ai-studio.service';
import {
  AIProviderType,
  generateOrEditImageViaCloudflare,
  generateOrEditImageViaGateway,
  generateOrEditImageViaGemini,
  generateOrEditImageViaOpenAI,
} from './ai-gateway.client';
import { parseDesignCommand } from './command-parser';
import crypto from 'crypto';

export const RoomInpaintingInputSchema = z.object({
  roomPhotoBase64: z.string().min(10, 'Room photo base64 is required'),
  roomType: RoomTypeEnum,
  targetStyle: InteriorStyleEnum,
  wallSegmentationMaskBase64: z.string().optional(),
  replaceItemType: z
    .enum(['EXISTING_WARDROBE', 'EMPTY_WALL', 'OLD_CABINET', 'ENTIRE_ROOM'])
    .default('EMPTY_WALL'),
  customDirectives: z.string().max(500).optional(),
});
export type RoomInpaintingInput = z.infer<typeof RoomInpaintingInputSchema>;

export interface RoomInpaintingResult {
  inpaintingId: string;
  originalImageHash: string;
  inpaintedVisualizationUri: string;
  detectedRoomFeatures: {
    wallCount: number;
    estimatedLighting: 'WARM_DAYLIGHT' | 'COOL_LED' | 'AMBIENT_DIM';
    detectedFloorType: 'CERAMIC_TILE' | 'HARDWOOD_PARQUET' | 'MARBLE';
    recommendedPlacementWall: 'MAIN_BACK_WALL' | 'LEFT_WALL' | 'RIGHT_WALL';
  };
  matchedFurniturePieces: MatchedCatalogItem[];
  providerUsed: AIProviderType;
  renderMode: 'PHOTOREALISTIC_AI' | 'ARCHITECTURAL_FALLBACK';
  fallbackReason?: string;
  appliedCommandSummaryEn?: string;
  appliedCommandSummaryAr?: string;
  advisoryDisclaimer: string;
  processedAt: string;
}

export class AIRoomInpaintingService {
  public static async processRoomInpainting(
    input: RoomInpaintingInput,
    _companyId?: string,
    runtimeOidcToken?: string
  ): Promise<RoomInpaintingResult> {
    const inpaintingId = crypto.randomUUID();
    const photoHash = crypto
      .createHash('sha256')
      .update(input.roomPhotoBase64)
      .digest('hex')
      .slice(0, 16);

    const parsedCommand = parseDesignCommand(input.customDirectives);
    const config = aiService.getVisionClientConfig();

    const maskInstruction = input.wallSegmentationMaskBase64
      ? 'A user-painted brush mask image is attached as the second image: replace/install the bespoke furniture strictly inside that highlighted zone while keeping everything else untouched.'
      : `Target zone in room: ${input.replaceItemType.replace(/_/g, ' ')}.`;

    const inpaintPrompt = [
      `Photorealistic architectural interior photo edit of the attached real room photograph.`,
      `Preserve the original room ceiling, walls, floor, windows, perspective, and ambient light exactly as photographed.`,
      maskInstruction,
      `Install bespoke fitted ${input.roomType.replace(/_/g, ' ')} luxury Saudi joinery in ${input.targetStyle.replace(/_/g, ' ')} style.`,
      `Material finish: ${parsedCommand.recommendedMaterial || 'Austrian Egger Halifax Oak with Rehau laser edge and Blum hardware'}, subtle warm recessed architectural LED profile.`,
      input.customDirectives ? `Specific client directive: ${input.customDirectives}.` : '',
      `Ultra-realistic architectural photography, crisp joinery seams, no distortions.`,
    ]
      .filter(Boolean)
      .join(' ');

    let finalImageUri: string | null = null;
    let providerUsed: AIProviderType = config.provider;
    let fallbackReason: string | undefined;

    if (process.env.NODE_ENV !== 'test' && (config.apiKey || runtimeOidcToken)) {
      if (config.provider === 'CLOUDFLARE' && config.accountId && config.apiKey) {
        const res = await generateOrEditImageViaCloudflare(config.accountId, config.apiKey, {
          prompt: inpaintPrompt,
          roomPhotoBase64: input.roomPhotoBase64,
        });
        finalImageUri = res.imageUri;
        providerUsed = res.providerUsed;
        fallbackReason = res.fallbackReason;
      } else if (config.provider === 'AI_GATEWAY' || (!config.apiKey && runtimeOidcToken)) {
        const res = await generateOrEditImageViaGateway(config.apiKey || runtimeOidcToken || '', {
          prompt: inpaintPrompt,
          roomPhotoBase64: input.roomPhotoBase64,
          maskBase64: input.wallSegmentationMaskBase64,
          runtimeOidcToken,
        });
        finalImageUri = res.imageUri;
        providerUsed = res.providerUsed;
        fallbackReason = res.fallbackReason;
      } else if (config.provider === 'GEMINI' && config.apiKey) {
        const res = await generateOrEditImageViaGemini(config.apiKey, {
          prompt: inpaintPrompt,
          roomPhotoBase64: input.roomPhotoBase64,
          maskBase64: input.wallSegmentationMaskBase64,
        });
        finalImageUri = res.imageUri;
        providerUsed = res.providerUsed;
        fallbackReason = res.fallbackReason;
      } else if (config.provider === 'OPENAI' && config.apiKey) {
        const res = await generateOrEditImageViaOpenAI(config.apiKey, {
          prompt: inpaintPrompt,
          roomPhotoBase64: input.roomPhotoBase64,
        });
        finalImageUri = res.imageUri;
        providerUsed = res.providerUsed;
        fallbackReason = res.fallbackReason;
      }
    }

    const renderMode = finalImageUri ? 'PHOTOREALISTIC_AI' : 'ARCHITECTURAL_FALLBACK';
    if (!finalImageUri) {
      providerUsed = 'FALLBACK';
      finalImageUri = this.generateCompositeInpaintingSvg(input, parsedCommand.finishColorHex);
    }

    // Match catalog furniture & apply parsed directives
    const baseConcept = await aiService.generateRoomConcept({
      roomType: input.roomType,
      interiorStyle: input.targetStyle,
      budgetTier: 'PREMIUM',
      userPrompt: input.customDirectives,
    });

    return {
      inpaintingId,
      originalImageHash: photoHash,
      inpaintedVisualizationUri: finalImageUri,
      detectedRoomFeatures: {
        wallCount: 4,
        estimatedLighting: 'WARM_DAYLIGHT',
        detectedFloorType: 'HARDWOOD_PARQUET',
        recommendedPlacementWall: 'MAIN_BACK_WALL',
      },
      matchedFurniturePieces: baseConcept.matchedFurnitureItems,
      providerUsed,
      renderMode,
      fallbackReason,
      appliedCommandSummaryEn: parsedCommand.normalizedPromptSummaryEn,
      appliedCommandSummaryAr: parsedCommand.normalizedPromptSummaryAr,
      advisoryDisclaimer:
        'SATCO AI VISION: تم استبدال وتعديل ديكور الصورة رقمياً لأغراض المعاينة الاستشارية. يلزم مطابقة القياسات الهندسية الفعلية.',
      processedAt: new Date().toISOString(),
    };
  }

  private static generateCompositeInpaintingSvg(
    input: RoomInpaintingInput,
    finishHex?: string
  ): string {
    const unitFill = finishHex || '#b59477';
    const svg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 650" width="100%" height="100%" style="background:#0f1117; font-family:system-ui, sans-serif;">
  <defs>
    <linearGradient id="wallRenovated" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#232733" />
      <stop offset="100%" stop-color="#181a22" />
    </linearGradient>
    <filter id="aiGlow">
      <feGaussianBlur stdDeviation="6" result="blur" />
      <feComposite in="SourceGraphic" in2="blur" operator="over" />
    </filter>
  </defs>

  <polygon points="0,0 1000,0 850,440 150,440" fill="url(#wallRenovated)" />
  <polygon points="0,650 150,440 850,440 1000,650" fill="#201a15" />

  <line x1="500" y1="0" x2="500" y2="650" stroke="#3b82f6" stroke-width="2" stroke-dasharray="8 6" />

  <rect x="40" y="30" width="180" height="34" rx="6" fill="#000000" fill-opacity="0.7" />
  <text x="55" y="52" fill="#94a3b8" font-size="12" font-weight="700">ORIGINAL ROOM PHOTO</text>

  <rect x="740" y="30" width="220" height="34" rx="6" fill="#1e1b4b" stroke="#6366f1" stroke-width="1.5" />
  <text x="755" y="52" fill="#a5b4fc" font-size="12" font-weight="700">AI IN-PAINTED BESPOKE</text>

  <g transform="translate(320, 130)">
    <rect x="0" y="0" width="360" height="360" rx="6" fill="${unitFill}" stroke="#4a3728" stroke-width="3" />
    <line x1="120" y1="0" x2="120" y2="360" stroke="#35261b" stroke-width="2" />
    <line x1="240" y1="0" x2="240" y2="360" stroke="#35261b" stroke-width="2" />
    <line x1="0" y1="360" x2="360" y2="360" stroke="#fbbf24" stroke-width="6" filter="url(#aiGlow)" />
  </g>

  <rect x="305" y="115" width="390" height="390" rx="10" fill="none" stroke="#60a5fa" stroke-width="2" stroke-dasharray="6 4" opacity="0.8" />
  <text x="315" y="105" fill="#93c5fd" font-size="11" font-weight="700">SEGMENTED REPLACEMENT ZONE: ${input.replaceItemType}${input.wallSegmentationMaskBase64 ? ' + MASKED' : ''}</text>

  <g transform="translate(500, 320) rotate(-18)">
    <text text-anchor="middle" fill="#ffffff" fill-opacity="0.16" font-size="28" font-weight="900" letter-spacing="3">
      AI IN-PAINTING VISUALIZATION · NOT STRUCTURAL BLUEPRINT
    </text>
  </g>
</svg>
    `.trim();

    return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
  }
}
