'use client';

import React, { useState, useRef, useMemo, useEffect } from 'react';
import { useLocale } from 'next-intl';
import Link from 'next/link';
import { Room3DViewer, WallCladdingMode } from '@/components/3d/Room3DViewer';
import {
  Sparkles,
  UploadCloud,
  AlertTriangle,
  RefreshCw,
  Box,
  Ruler,
  Sun,
  Moon,
  Flame,
  Layers,
  Cpu,
  ShieldCheck,
  CreditCard,
  SlidersHorizontal,
  ArrowUpRight,
  Wrench,
  Paintbrush,
  Eraser,
  Wand2,
  History,
  CheckCircle2,
  Image as ImageIcon,
} from 'lucide-react';
import {
  RoomType,
  InteriorStyle,
  GeneratedConceptResult,
  MatchedCatalogItem,
} from '@/modules/ai-studio/ai-studio.types';
import { parseDesignCommand } from '@/modules/ai-studio/command-parser';
import { POPULAR_3D_DESIGNS, Room3DDesignPreset } from '@/modules/ai-studio/popular-designs';
import { FreeConsultationOffer } from '@/components/marketing/FreeConsultationOffer';

const EGGER_3D_SWATCHES = [
  { id: 'halifax', labelEn: 'Halifax Oak', labelAr: 'بلوط هاليفاكس', carcass: '#b68b5a', shutter: '#c2a382' },
  { id: 'bronze', labelEn: 'Bronze Fluted', labelAr: 'برونز مضلع', carcass: '#7c532e', shutter: '#8c6239' },
  { id: 'black', labelEn: 'Matte Black U999', labelAr: 'أسود مطفي', carcass: '#1f242b', shutter: '#272c35' },
  { id: 'white', labelEn: 'Alpine White', labelAr: 'أبيض ألبين', carcass: '#d6d1c9', shutter: '#f3f1ed' },
  { id: 'walnut', labelEn: 'Dark Walnut', labelAr: 'جوز داكن', carcass: '#5c4033', shutter: '#6e4e3d' },
  { id: 'formica', labelEn: 'Formica Stone', labelAr: 'فورمايكا حجري', carcass: '#64748b', shutter: '#94a3b8' },
  { id: 'marble', labelEn: 'Artificial Marble', labelAr: 'رخام صناعي', carcass: '#d6d3cd', shutter: '#eae7e0' },
  { id: 'onyx', labelEn: 'Onyx Resin', labelAr: 'أونيكس مضيء', carcass: '#b45309', shutter: '#d99b52' },
];

interface AIStudioStudioProps {
  onConceptConfirmed?: (
    concept: GeneratedConceptResult,
    dimensions: { widthMm: number; lengthMm: number; heightMm: number }
  ) => void;
}

type LightingMode = 'DAYLIGHT_4000K' | 'WARM_2700K' | 'BRONZE_ACCENT';

interface VersionSnapshot {
  id: string;
  mode: 'GENERATE' | 'INPAINT';
  label: string;
  imageUri: string;
  providerUsed?: string;
  renderMode?: string;
  concept: GeneratedConceptResult | null;
  inpaintData: any | null;
  promptUsed: string;
}

const QUICK_REFINE_PILLS = [
  { id: 'matte-black', en: 'Matte Black U999', ar: 'أسود مطفي U999' },
  { id: 'halifax-oak', en: 'Halifax Natural Oak', ar: 'بلوط هاليفاكس طبيعي' },
  { id: 'add-led', en: 'Add Warm 2700K LED', ar: 'إضافة إنارة LED دافئة' },
  { id: 'sliding-doors', en: 'Switch to Sliding Doors', ar: 'تغيير لأبواب سحاب' },
];

/**
 * Compresses & downscales large mobile photos client-side before sending JSON
 * so payloads stay well under serverless body limits while keeping crisp detail.
 */
async function compressImageFile(file: File, maxDim = 1280, quality = 0.85): Promise<string> {
  const rawUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      typeof reader.result === 'string'
        ? resolve(reader.result)
        : reject(new Error('Failed to read image'));
    reader.onerror = () => reject(new Error('Image read error'));
    reader.readAsDataURL(file);
  });

  return new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const targetW = Math.max(1, Math.round(img.width * scale));
      const targetH = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(rawUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, targetW, targetH);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => resolve(rawUrl);
    img.src = rawUrl;
  });
}

export const AIStudioStudio: React.FC<AIStudioStudioProps> = ({ onConceptConfirmed }) => {
  const currentLocale = useLocale();
  const [lang, setLang] = useState<'ar' | 'en'>(currentLocale === 'ar' ? 'ar' : 'en');
  const isAr = lang === 'ar';

  const [activeMode, setActiveMode] = useState<'GENERATE' | 'INPAINT'>('GENERATE');

  // Phase 1: Generation & Room Dimensions Auto-Calculator States
  const [roomType, setRoomType] = useState<RoomType>('BEDROOM');
  const [style, setStyle] = useState<InteriorStyle>('NEOCLASSICAL_SAUDI');
  const [prompt, setPrompt] = useState('');
  const [refineCommand, setRefineCommand] = useState('');
  const [budgetTier, setBudgetTier] = useState<'ECONOMY' | 'PREMIUM' | 'LUXURY'>('PREMIUM');
  const [roomWidthM, setRoomWidthM] = useState<number>(4.0);
  const [roomLengthM, setRoomLengthM] = useState<number>(5.0);
  const [ceilingHeightM, setCeilingHeightM] = useState<number>(3.0);
  const [lightingMode, setLightingMode] = useState<LightingMode>('DAYLIGHT_4000K');
  const [previewView, setPreviewView] = useState<'PHOTO' | '3D'>('3D');

  // Interactive 3D Room & Live Editor States (Synced with AI Commands & Room Dimensions)
  const [cabWidthMm, setCabWidthMm] = useState<number>(3200);
  const [cabHeightMm, setCabHeightMm] = useState<number>(2750);
  const [cabDepthMm, setCabDepthMm] = useState<number>(600);
  const [doorsCount, setDoorsCount] = useState<number>(5);
  const [drawersCount, setDrawersCount] = useState<number>(2);
  const [openDoors, setOpenDoors] = useState<boolean>(true);
  const [showDoors, setShowDoors] = useState<boolean>(true);
  const [carcassColor, setCarcassColor] = useState<string>('#b68b5a');
  const [shutterColor, setShutterColor] = useState<string>('#c2a382');
  const [hasIsland, setHasIsland] = useState<boolean>(false);
  const [hasTvUnit, setHasTvUnit] = useState<boolean>(false);
  const [wallCladdingMode, setWallCladdingMode] = useState<WallCladdingMode>('NONE');
  const [hasManual3DEdit, setHasManual3DEdit] = useState<boolean>(false);

  const [isLoading, setIsLoading] = useState(false);
  const [concept, setConcept] = useState<GeneratedConceptResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [versions, setVersions] = useState<VersionSnapshot[]>([]);

  // Popular + Admin-Uploaded Custom 3D Room Designs
  const [designPresets, setDesignPresets] = useState<Room3DDesignPreset[]>(POPULAR_3D_DESIGNS);
  const [selectedPresetId, setSelectedPresetId] = useState<string>('');

  useEffect(() => {
    fetch('/api/v1/ai-studio/presets')
      .then((r) => r.json())
      .then((res) => {
        if (res?.success && Array.isArray(res?.data?.designs) && res.data.designs.length > 0) {
          setDesignPresets(res.data.designs);
        }
      })
      .catch(() => {
        // Built-in popular designs remain ready
      });
  }, []);

  // Phase 3: In-Painting, Brush Masking & Before/After Slider States
  const [uploadedPhotoBase64, setUploadedPhotoBase64] = useState<string | null>(null);
  const [photoFileName, setPhotoFileName] = useState<string | null>(null);
  const [replaceTarget, setReplaceTarget] = useState<
    'EMPTY_WALL' | 'EXISTING_WARDROBE' | 'OLD_CABINET' | 'ENTIRE_ROOM'
  >('EMPTY_WALL');
  const [inpaintingResult, setInpaintingResult] = useState<any | null>(null);
  const [compareSlider, setCompareSlider] = useState<number>(55);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Brush Masking Canvas
  const [maskModeEnabled, setMaskModeEnabled] = useState(false);
  const [brushSize, setBrushSize] = useState(28);
  const [hasMaskStrokes, setHasMaskStrokes] = useState(false);
  const isDrawingRef = useRef(false);
  const maskCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Measurement confirmation modal (BR-AI-002)
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [wallWidth, setWallWidth] = useState(4000);
  const [wallLength, setWallLength] = useState(5000);
  const [ceilingHeight, setCeilingHeight] = useState(3000);
  const [isSubmittingConfirm, setIsSubmittingConfirm] = useState(false);
  const [confirmedSuccess, setConfirmedSuccess] = useState(false);

  // Reset mask canvas cleanly whenever a new photo is uploaded
  useEffect(() => {
    const canvas = maskCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasMaskStrokes(false);
  }, [uploadedPhotoBase64]);

  // Auto-calculated room layout recommendation
  const autoLayout = useMemo(() => {
    const safeW = Math.min(20, Math.max(1.5, Number(roomWidthM) || 4));
    const safeL = Math.min(20, Math.max(1.5, Number(roomLengthM) || 5));
    const safeH = Math.min(6, Math.max(2.0, Number(ceilingHeightM) || 3));
    const areaSqm = +(safeW * safeL).toFixed(1);

    const maxWallM = Math.max(safeW, safeL);
    const recommendedRunM = +(Math.max(1.8, maxWallM - 0.8)).toFixed(2);
    const recommendedRunMm = Math.round(recommendedRunM * 1000);
    const recommendedHeightMm = Math.min(2900, Math.round((safeH - 0.15) * 1000));
    const bayCount = Math.max(2, Math.min(8, Math.floor(recommendedRunM / 0.6)));

    let unitLabelEn = 'Custom Parametric Wardrobe';
    let unitLabelAr = 'خزانة ملابس مخصصة بالمليمتر';
    if (roomType === 'KITCHEN') {
      unitLabelEn = 'Modular Kitchen Counter & Pantry';
      unitLabelAr = 'كاونتر مطبخ ألماني مع خزائن علوية';
    } else if (roomType === 'LIVING_ROOM' || roomType === 'MAJLIS') {
      unitLabelEn = 'Floating TV & Architectural Wall Unit';
      unitLabelAr = 'وحدة تلفزيون معلقة وديكور جداري';
    } else if (roomType === 'HOME_OFFICE') {
      unitLabelEn = 'Executive Desk & Bookshelf Wall';
      unitLabelAr = 'مكتب تنفيذي مع مكتبة جدارية';
    }

    return {
      areaSqm,
      widthMm: Math.round(safeW * 1000),
      lengthMm: Math.round(safeL * 1000),
      heightMm: Math.round(safeH * 1000),
      recommendedRunM,
      recommendedRunMm,
      recommendedHeightMm,
      bayCount,
      unitLabelEn,
      unitLabelAr,
    };
  }, [roomWidthM, roomLengthM, ceilingHeightM, roomType]);

  // Live real-time command parser as the customer types in the prompt box
  const liveParsedPrompt = useMemo(
    () =>
      parseDesignCommand(prompt, {
        widthMm: autoLayout.widthMm,
        lengthMm: autoLayout.lengthMm,
        heightMm: autoLayout.heightMm,
      }),
    [prompt, autoLayout.widthMm, autoLayout.lengthMm, autoLayout.heightMm]
  );

  // Sync 3D Room live as the customer types prompt commands (before even clicking Generate!)
  useEffect(() => {
    if (!prompt.trim()) return;
    setHasManual3DEdit(false);
    if (liveParsedPrompt.targetWidthMm) setCabWidthMm(liveParsedPrompt.targetWidthMm);
    if (liveParsedPrompt.targetHeightMm) setCabHeightMm(liveParsedPrompt.targetHeightMm);
    if (liveParsedPrompt.doorCount) {
      setDoorsCount(Math.min(8, Math.max(2, liveParsedPrompt.doorCount)));
    }
    if (liveParsedPrompt.finishColorHex) {
      setCarcassColor(liveParsedPrompt.finishColorHex);
      setShutterColor(liveParsedPrompt.finishColorHex);
    }
    if (liveParsedPrompt.features.includes('CENTER_ISLAND')) setHasIsland(true);
    if (liveParsedPrompt.requestedCategories.includes('TV_UNIT')) setHasTvUnit(true);
  }, [prompt, liveParsedPrompt]);

  // Auto-sync 3D cabinetry dimensions with Room Auto-Calculator when user hasn't manually overridden 3D sliders
  useEffect(() => {
    if (hasManual3DEdit || concept || prompt.trim().length > 0) return;
    setCabWidthMm(autoLayout.recommendedRunMm);
    setCabHeightMm(autoLayout.recommendedHeightMm);
    setDoorsCount(autoLayout.bayCount);
    setHasTvUnit(roomType === 'LIVING_ROOM' || roomType === 'MAJLIS');
  }, [autoLayout, roomType, hasManual3DEdit, concept, prompt]);

  const sync3DFromMatchedItems = (items: MatchedCatalogItem[], promptText?: string) => {
    setHasManual3DEdit(false);
    const primary = items[0];
    if (primary) {
      setCabWidthMm(primary.suggestedWidthMm);
      setCabHeightMm(primary.suggestedHeightMm);
      setCabDepthMm(primary.suggestedDepthMm);
      const doorsFromTitle = primary.nameEn.match(/\((\d+)-Bay/i)?.[1];
      setDoorsCount(
        doorsFromTitle
          ? Math.min(8, Math.max(2, Number(doorsFromTitle)))
          : Math.min(8, Math.max(2, Math.floor(primary.suggestedWidthMm / 600)))
      );
      if (primary.finishColorHex) {
        setCarcassColor(primary.finishColorHex);
        setShutterColor(primary.finishColorHex);
      }
    }
    const lowerPrompt = (promptText || '').toLowerCase();
    setHasIsland(
      items.some((i) => i.nameEn.toLowerCase().includes('island')) ||
        lowerPrompt.includes('island') ||
        (promptText || '').includes('جزيرة')
    );
    setHasTvUnit(
      items.some((i) => i.category === 'TV_UNIT') ||
        roomType === 'LIVING_ROOM' ||
        roomType === 'MAJLIS'
    );
  };

  // Active matched items (works in BOTH Generate & Photo In-Paint mode!)
  const activeMatchedItems: MatchedCatalogItem[] = useMemo(() => {
    if (activeMode === 'INPAINT' && inpaintingResult?.matchedFurniturePieces?.length) {
      return inpaintingResult.matchedFurniturePieces;
    }
    return concept?.matchedFurnitureItems || [];
  }, [activeMode, inpaintingResult, concept]);

  // Automated Estimated BOM summary (updates live from manual 3D edits OR AI matched items)
  const estimatedBom = useMemo(() => {
    if (!hasManual3DEdit && activeMatchedItems.length > 0) {
      let totalBoardAreaSqm = 0;
      let totalEdgeMeters = 0;
      let totalHinges = 0;

      activeMatchedItems.forEach((item) => {
        const w = item.suggestedWidthMm / 1000;
        const h = item.suggestedHeightMm / 1000;
        const d = item.suggestedDepthMm / 1000;
        const itemArea = 2 * (w * h) + 2 * (h * d) + 4 * (w * d);
        totalBoardAreaSqm += itemArea;
        totalEdgeMeters += 2 * (w + h) * 3;
        const doorsEstimate = Math.max(2, Math.round(w / 0.5));
        totalHinges += doorsEstimate * 4;
      });

      const boardArea = +totalBoardAreaSqm.toFixed(1);
      const eggerSheets = Math.max(1, Math.ceil(boardArea / 5.2));
      return {
        boardAreaSqm: boardArea,
        eggerSheets,
        rehauEdgeMeters: Math.round(totalEdgeMeters),
        blumHinges: totalHinges,
      };
    }

    const w = cabWidthMm / 1000;
    const h = cabHeightMm / 1000;
    const d = cabDepthMm / 1000;
    const islandBonus = hasIsland ? 6.4 : 0;
    const boardArea = +(2 * (w * h) + 2 * (h * d) + 4 * (w * d) + islandBonus).toFixed(1);
    return {
      boardAreaSqm: boardArea,
      eggerSheets: Math.max(2, Math.ceil(boardArea / 5.2)),
      rehauEdgeMeters: Math.round(2 * (w + h) * 3 + (hasIsland ? 14 : 0)),
      blumHinges: doorsCount * 4 + (hasIsland ? 4 : 0),
    };
  }, [hasManual3DEdit, activeMatchedItems, cabWidthMm, cabHeightMm, cabDepthMm, doorsCount, hasIsland]);

  // ZATCA 15% VAT & 3-Stage Milestone Payment Breakdown
  const financialBreakdown = useMemo(() => {
    const tierFactor = budgetTier === 'LUXURY' ? 1.45 : budgetTier === 'ECONOMY' ? 0.8 : 1.0;
    const subtotal =
      !hasManual3DEdit && activeMatchedItems.length > 0
        ? activeMatchedItems.reduce((sum, item) => sum + item.estimatedBasePriceSar, 0)
        : Math.round(((cabWidthMm / 1000) * (cabHeightMm / 1000) * 860 + (hasIsland ? 3450 : 0)) * tierFactor);

    const vat15 = +(subtotal * 0.15).toFixed(2);
    const grandTotal = +(subtotal + vat15).toFixed(2);
    const stage1Deposit30 = +(grandTotal * 0.3).toFixed(2);
    const stage2PreDispatch40 = +(grandTotal * 0.4).toFixed(2);
    const stage3Handover30 = +(grandTotal - stage1Deposit30 - stage2PreDispatch40).toFixed(2);

    return {
      subtotal,
      vat15,
      grandTotal,
      stage1Deposit30,
      stage2PreDispatch40,
      stage3Handover30,
    };
  }, [hasManual3DEdit, activeMatchedItems, cabWidthMm, cabHeightMm, hasIsland, budgetTier]);

  // Dynamic 3D Configurator handoff URL carrying exact edited/AI dimensions
  const configuratorHref = useMemo(() => {
    const primary = !hasManual3DEdit ? activeMatchedItems[0] : undefined;
    const w = primary?.suggestedWidthMm || cabWidthMm;
    const h = primary?.suggestedHeightMm || cabHeightMm;
    const d = primary?.suggestedDepthMm || cabDepthMm;
    const doors = hasManual3DEdit ? doorsCount : Math.max(2, Math.min(8, Math.floor(w / 600)));
    const params = new URLSearchParams({
      w: String(w),
      h: String(h),
      d: String(d),
      doors: String(doors),
      cat: roomType.toLowerCase(),
      source: 'ai-studio',
    });
    return `/${lang}/configurator?${params.toString()}`;
  }, [hasManual3DEdit, activeMatchedItems, cabWidthMm, cabHeightMm, cabDepthMm, doorsCount, roomType, lang]);

  // Lighting simulator CSS overlay & filter
  const lightingConfig = useMemo(() => {
    switch (lightingMode) {
      case 'WARM_2700K':
        return {
          filterClass: 'brightness-90 sepia-[0.22] saturate-125 contrast-105',
          overlayClass: 'bg-amber-500/15 mix-blend-soft-light',
          badgeText: isAr ? 'إضاءة ليلية دافئة 2700K' : 'Warm Ambient 2700K',
          swatches: ['#1E1B18', '#B68B5A', '#F59E0B', '#3E2C1E'],
        };
      case 'BRONZE_ACCENT':
        return {
          filterClass: 'brightness-95 contrast-110 saturate-110',
          overlayClass: 'bg-gradient-to-tr from-amber-700/25 via-transparent to-orange-400/20',
          badgeText: isAr ? 'إضاءة بروفايل برونزية' : 'Bronze Accent LED',
          swatches: ['#0F172A', '#92400E', '#D97706', '#78350F'],
        };
      case 'DAYLIGHT_4000K':
      default:
        return {
          filterClass: 'brightness-105 contrast-100',
          overlayClass: 'bg-sky-200/5',
          badgeText: isAr ? 'إضاءة نهارية طبيعية 4000K' : 'Daylight 4000K',
          swatches: ['#F8FAFC', '#C7A97E', '#38BDF8', '#1E293B'],
        };
    }
  }, [lightingMode, isAr]);

  const handleSelectPopularDesign = (presetId: string) => {
    setSelectedPresetId(presetId);
    const chosen = designPresets.find((d) => d.id === presetId);
    if (!chosen) return;

    setRoomType(chosen.roomType);
    setStyle(chosen.interiorStyle);
    setHasManual3DEdit(true);
    setCabWidthMm(chosen.widthMm);
    setCabHeightMm(chosen.heightMm);
    setCabDepthMm(chosen.depthMm);
    setDoorsCount(chosen.doorsCount);
    setDrawersCount(chosen.drawersCount);
    setCarcassColor(chosen.carcassColor);
    setShutterColor(chosen.shutterColor);
    setHasIsland(chosen.hasIsland);
    setHasTvUnit(chosen.hasTvUnit);
    setPrompt(chosen.promptText);
    setPreviewView('3D');

    // Ensure room dimensions comfortably fit the chosen 3D showcase design
    setRoomWidthM((prev) => Math.max(prev, +(chosen.widthMm / 1000 + 0.6).toFixed(1)));
    setCeilingHeightM((prev) => Math.max(prev, +(chosen.heightMm / 1000 + 0.2).toFixed(1)));
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setPhotoFileName(file.name);
    setInpaintingResult(null);
    setErrorMessage(null);
    const compressed = await compressImageFile(file);
    setUploadedPhotoBase64(compressed);
  };

  // Canvas brush handlers for DecAI wall masking
  const getCanvasCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = maskCanvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const paintMaskPoint = (x: number, y: number) => {
    const canvas = maskCanvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.beginPath();
    ctx.arc(x, y, brushSize, 0, Math.PI * 2);
    ctx.fill();
    setHasMaskStrokes(true);
  };

  const clearMaskCanvas = () => {
    const canvas = maskCanvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasMaskStrokes(false);
  };

  const executeGeneration = async (customPromptOverride?: string) => {
    setIsLoading(true);
    setConfirmedSuccess(false);
    setErrorMessage(null);

    const activePrompt = customPromptOverride !== undefined ? customPromptOverride : prompt;

    try {
      const payload: any = {
        roomType,
        interiorStyle: style,
        budgetTier,
        roomDimensions: {
          widthMm: autoLayout.widthMm,
          lengthMm: autoLayout.lengthMm,
          heightMm: autoLayout.heightMm,
        },
      };
      if (activePrompt && activePrompt.trim().length > 0) {
        payload.userPrompt = activePrompt.trim();
      }

      const res = await fetch('/api/v1/ai-studio/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        const resultData: GeneratedConceptResult = data.data;
        setConcept(resultData);
        sync3DFromMatchedItems(resultData.matchedFurnitureItems, activePrompt);
        setWallWidth(autoLayout.widthMm);
        setWallLength(autoLayout.lengthMm);
        setCeilingHeight(autoLayout.heightMm);
        setVersions((prev) => [
          {
            id: resultData.conceptId,
            mode: 'GENERATE',
            label: `v${prev.length + 1}`,
            imageUri: resultData.visualizationImageUri,
            providerUsed: resultData.providerUsed,
            renderMode: resultData.renderMode,
            concept: resultData,
            inpaintData: null,
            promptUsed: activePrompt,
          },
          ...prev.slice(0, 5),
        ]);
      } else {
        setErrorMessage(
          data?.message || (isAr ? 'فشل توليد التصميم الذكي' : 'Failed to generate room concept')
        );
      }
    } catch (err: any) {
      setErrorMessage(
        err?.message ||
          (isAr ? 'خطأ في الاتصال بمحرك الذكاء الاصطناعي' : 'Network error connecting to SATCO AI Core')
      );
    } finally {
      setIsLoading(false);
    }
  };

  const executeInpaint = async (customPromptOverride?: string) => {
    if (!uploadedPhotoBase64) {
      setErrorMessage(
        isAr
          ? 'يرجى رفع صورة الغرفة أولاً لتطبيق التعديل الذكي'
          : 'Please upload a room photo first to apply AI in-painting'
      );
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);

    const activePrompt = customPromptOverride !== undefined ? customPromptOverride : prompt;
    const maskBase64 =
      hasMaskStrokes && maskCanvasRef.current
        ? maskCanvasRef.current.toDataURL('image/png')
        : undefined;

    try {
      const res = await fetch('/api/v1/ai-studio/inpaint', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomPhotoBase64: uploadedPhotoBase64,
          wallSegmentationMaskBase64: maskBase64,
          roomType,
          targetStyle: style,
          replaceItemType: replaceTarget,
          customDirectives: activePrompt?.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setInpaintingResult(data.data);
        if (data.data.matchedFurniturePieces?.length) {
          sync3DFromMatchedItems(data.data.matchedFurniturePieces, activePrompt);
        }
        setPreviewView('PHOTO');
        setMaskModeEnabled(false);
        setVersions((prev) => [
          {
            id: data.data.inpaintingId,
            mode: 'INPAINT',
            label: `v${prev.length + 1} Photo`,
            imageUri: data.data.inpaintedVisualizationUri,
            providerUsed: data.data.providerUsed,
            renderMode: data.data.renderMode,
            concept: null,
            inpaintData: data.data,
            promptUsed: activePrompt,
          },
          ...prev.slice(0, 5),
        ]);
      } else {
        setErrorMessage(data?.message || (isAr ? 'فشلت معالجة الصورة' : 'In-painting failed'));
      }
    } catch (err: any) {
      setErrorMessage(
        err?.message || (isAr ? 'حدث خطأ أثناء معالجة الصورة' : 'Network error during in-painting')
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    executeGeneration();
  };

  const handleInpaint = (e: React.FormEvent) => {
    e.preventDefault();
    executeInpaint();
  };

  const handleRefineApply = (pillText?: string) => {
    const addition = (pillText || refineCommand).trim();
    if (!addition) return;
    const combined = prompt.trim() ? `${prompt.trim()}, ${addition}` : addition;
    setPrompt(combined);
    if (!pillText) setRefineCommand('');

    if (activeMode === 'INPAINT' && uploadedPhotoBase64) {
      executeInpaint(combined);
    } else {
      executeGeneration(combined);
    }
  };

  const handleSelectVersion = (ver: VersionSnapshot) => {
    setActiveMode(ver.mode);
    setPrompt(ver.promptUsed);
    if (ver.mode === 'INPAINT' && ver.inpaintData) {
      setInpaintingResult(ver.inpaintData);
      if (ver.inpaintData.matchedFurniturePieces?.length) {
        sync3DFromMatchedItems(ver.inpaintData.matchedFurniturePieces, ver.promptUsed);
      }
      setPreviewView('PHOTO');
    } else if (ver.concept) {
      setConcept(ver.concept);
      sync3DFromMatchedItems(ver.concept.matchedFurnitureItems, ver.promptUsed);
    }
  };

  const handleConfirmMeasurements = async () => {
    if (!concept) return;
    setIsSubmittingConfirm(true);

    try {
      const token = localStorage.getItem('satco_access_token');
      if (token) {
        await fetch('/api/v1/ai-studio/confirm-measurements', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            conceptId: concept.conceptId,
            confirmedByCustomer: true,
            wallWidthMm: wallWidth,
            wallLengthMm: wallLength,
            ceilingHeightMm: ceilingHeight,
          }),
        });
      }
    } catch {
      // Graceful local pass
    }

    setIsSubmittingConfirm(false);
    setConfirmedSuccess(true);
    setShowConfirmModal(false);
    if (onConceptConfirmed) {
      onConceptConfirmed(concept, {
        widthMm: wallWidth,
        lengthMm: wallLength,
        heightMm: ceilingHeight,
      });
    }
  };

  const activeProviderUsed =
    activeMode === 'INPAINT' ? inpaintingResult?.providerUsed : concept?.providerUsed;
  const activeRenderMode =
    activeMode === 'INPAINT' ? inpaintingResult?.renderMode : concept?.renderMode;
  const activeFallbackReason =
    activeMode === 'INPAINT' ? inpaintingResult?.fallbackReason : concept?.fallbackReason;

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="w-full max-w-7xl mx-auto p-4 md:p-7 bg-[#0B1120] text-white rounded-3xl shadow-[0_0_60px_-15px_rgba(56,189,248,0.22)] border border-slate-800/90 relative overflow-hidden"
    >
      {/* Subtle Cyber-Gold & Neon Sky Ambient Glows */}
      <div className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-sky-500/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-amber-500/10 blur-3xl" />

      {/* Top Header & Language Toggle */}
      <div className="relative z-10 flex flex-col lg:flex-row items-start lg:items-center justify-between pb-6 border-b border-slate-800/80 gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-3 py-1 text-xs font-black tracking-wider bg-sky-500/15 text-sky-400 border border-sky-500/40 rounded-full flex items-center gap-1.5 shadow-sm backdrop-blur-md">
              <Sparkles className="w-3.5 h-3.5 text-sky-400 animate-pulse" />
              <span>SATCO AI VISION STUDIO</span>
            </span>
            <span className="text-xs text-amber-300 font-bold bg-amber-500/10 px-2.5 py-1 rounded-full border border-amber-400/30">
              {isAr ? '🇸🇦 هندسة CNC ألمانية — مصنع جدة' : '🇸🇦 German CNC Precision — Jeddah Hub'}
            </span>
          </div>

          <h2 className="text-2xl md:text-3xl font-black mt-2.5 tracking-tight bg-gradient-to-r from-white via-sky-100 to-amber-200 bg-clip-text text-transparent">
            {isAr ? 'استوديو التصميم الذكي للغرف والمفروشات' : 'AI Room Designer & Engineering Studio'}
          </h2>
          <p className="text-xs md:text-sm text-slate-400 mt-1">
            {isAr
              ? 'ريندر واقعي للغرف بالذكاء الاصطناعي + فرش الجدران الذكي + قائمة المواد والأسعار ZATCA ١٥٪'
              : 'DecAI-grade room visualization, interactive brush wall masking, Austrian Egger BOM & ZATCA 15% VAT.'}
          </p>
        </div>

        {/* Right Action: Language Switcher + Feature Mode Toggle */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 self-stretch lg:self-auto">
          <div className="flex items-center bg-[#0F172A]/90 backdrop-blur-md p-1 rounded-xl border border-slate-700/70 self-end sm:self-auto">
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black transition ${
                !isAr
                  ? 'bg-sky-500 text-white shadow-sm ring-1 ring-sky-400'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <span>🇬🇧</span>
              <span>English</span>
            </button>
            <button
              type="button"
              onClick={() => setLang('ar')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black transition ${
                isAr
                  ? 'bg-sky-500 text-white shadow-sm ring-1 ring-sky-400'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <span>🇸🇦</span>
              <span>العربية</span>
            </button>
          </div>

          <div className="flex items-center gap-1 bg-[#0F172A]/90 backdrop-blur-md p-1.5 rounded-2xl border border-slate-700/70">
            <button
              type="button"
              onClick={() => {
                setActiveMode('GENERATE');
                setErrorMessage(null);
              }}
              className={`flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition ${
                activeMode === 'GENERATE'
                  ? 'bg-gradient-to-r from-sky-500 to-indigo-600 text-white shadow-lg shadow-sky-500/25'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isAr ? 'توليد ذكي' : 'AI Generator'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveMode('INPAINT');
                setErrorMessage(null);
              }}
              className={`flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition ${
                activeMode === 'INPAINT'
                  ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-black shadow-lg shadow-amber-500/25'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <UploadCloud className="w-3.5 h-3.5" />
              <span>{isAr ? 'تعديل صورتك (In-Paint)' : 'Photo In-Paint'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Error Alert */}
      {errorMessage && (
        <div className="relative z-10 mt-4 p-4 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="text-rose-400 font-bold hover:text-white"
          >
            ✕
          </button>
        </div>
      )}

      {/* Main Dual Grid */}
      <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-7 mt-6">
        {/* Left Column: Controls, Dimensions Auto-Calculator & Shared Preset/Command Bar */}
        <div className="lg:col-span-5 space-y-4">
          {activeMode === 'GENERATE' ? (
            <form onSubmit={handleGenerate} className="space-y-4">
              {/* Room Type & Style */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                    {isAr ? 'نوع الغرفة' : 'Room Space'}
                  </label>
                  <select
                    value={roomType}
                    onChange={(e) => setRoomType(e.target.value as RoomType)}
                    className="w-full bg-[#0F172A]/90 border border-slate-700/80 rounded-xl px-3 py-2.5 text-xs font-semibold focus:ring-2 focus:ring-sky-500 focus:outline-none"
                  >
                    <option value="BEDROOM">{isAr ? 'غرفة نوم رئيسية' : 'Master Bedroom'}</option>
                    <option value="WALK_IN_CLOSET">{isAr ? 'غرفة ملابس فاخرة' : 'Walk-in Closet'}</option>
                    <option value="MAJLIS">{isAr ? 'مجلس سعودي' : 'Saudi Majlis'}</option>
                    <option value="LIVING_ROOM">{isAr ? 'صالة معيشة و TV' : 'Living Room & TV'}</option>
                    <option value="KITCHEN">{isAr ? 'مطبخ ألماني ذكي' : 'Modular Kitchen'}</option>
                    <option value="HOME_OFFICE">{isAr ? 'مكتب منزلي' : 'Home Office'}</option>
                    <option value="DINING_ROOM">{isAr ? 'غرفة طعام' : 'Dining Room'}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                    {isAr ? 'النمط المعماري' : 'Interior Style'}
                  </label>
                  <select
                    value={style}
                    onChange={(e) => setStyle(e.target.value as InteriorStyle)}
                    className="w-full bg-[#0F172A]/90 border border-slate-700/80 rounded-xl px-3 py-2.5 text-xs font-semibold focus:ring-2 focus:ring-sky-500 focus:outline-none"
                  >
                    <option value="NEOCLASSICAL_SAUDI">
                      {isAr ? 'نيوكلاسيكي سعودي فاخر' : 'Neoclassical Saudi'}
                    </option>
                    <option value="MODERN_MINIMALIST">
                      {isAr ? 'عصري انسيابي (H1180)' : 'Modern Minimalist'}
                    </option>
                    <option value="CONTEMPORARY_LUXURY">
                      {isAr ? 'فخامة معاصرة + LED' : 'Contemporary Luxury'}
                    </option>
                    <option value="JAPANDI">{isAr ? 'ياباندي هادئ' : 'Japandi Calm'}</option>
                    <option value="SCANDINAVIAN">
                      {isAr ? 'اسكندنافي دافئ' : 'Scandinavian Warm'}
                    </option>
                    <option value="TRADITIONAL_NAJDI_FUSION">
                      {isAr ? 'نجدي تراثي مطور' : 'Najdi Heritage Fusion'}
                    </option>
                  </select>
                </div>
              </div>

              {/* Phase 1: AI Room Dimensions Auto-Calculator */}
              <div className="p-4 rounded-2xl bg-[#0F172A]/80 backdrop-blur-xl border border-sky-500/30 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-sky-400 flex items-center gap-1.5">
                    <Ruler className="w-3.5 h-3.5" />
                    <span>
                      {isAr
                        ? 'حاسبة أبعاد الغرفة التلقائية (AI Auto-Fit)'
                        : 'AI Room Dimensions Auto-Calculator'}
                    </span>
                  </span>
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-sky-500/15 text-sky-300 border border-sky-500/30">
                    {autoLayout.areaSqm} m²
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">
                      {isAr ? 'العرض (متر)' : 'Width (m)'}
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min={1.5}
                      max={20}
                      value={roomWidthM}
                      onChange={(e) => setRoomWidthM(Number(e.target.value))}
                      className="w-full bg-[#0B1120] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-white focus:border-sky-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">
                      {isAr ? 'الطول (متر)' : 'Length (m)'}
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min={1.5}
                      max={20}
                      value={roomLengthM}
                      onChange={(e) => setRoomLengthM(Number(e.target.value))}
                      className="w-full bg-[#0B1120] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-white focus:border-sky-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">
                      {isAr ? 'الارتفاع (متر)' : 'Height (m)'}
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min={2.0}
                      max={6.0}
                      value={ceilingHeightM}
                      onChange={(e) => setCeilingHeightM(Number(e.target.value))}
                      className="w-full bg-[#0B1120] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-white focus:border-sky-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-400/25 text-[11px] text-amber-200 flex items-center justify-between gap-2">
                  <span>
                    <strong className="text-amber-400">
                      {isAr ? 'التوصية الذكية:' : 'AI Fit Suggestion:'}
                    </strong>{' '}
                    {isAr ? autoLayout.unitLabelAr : autoLayout.unitLabelEn}
                  </span>
                  <span className="font-mono font-bold text-amber-300 shrink-0">
                    {autoLayout.recommendedRunMm}×{autoLayout.recommendedHeightMm}mm ({autoLayout.bayCount}{' '}
                    {isAr ? 'أبواب' : 'bays'})
                  </span>
                </div>
              </div>

              {/* Budget Tier */}
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  {isAr ? 'فئة الميزانية والمواصفات' : 'Hardware & Finish Tier'}
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['ECONOMY', 'PREMIUM', 'LUXURY'] as const).map((tier) => (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => setBudgetTier(tier)}
                      className={`py-2 text-xs font-bold rounded-xl border transition ${
                        budgetTier === tier
                          ? 'bg-gradient-to-r from-amber-500 to-amber-400 border-amber-300 text-slate-950 shadow-lg shadow-amber-500/20'
                          : 'bg-[#0F172A]/80 border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      {tier === 'ECONOMY'
                        ? isAr
                          ? 'اقتصادي'
                          : 'Economy'
                        : tier === 'PREMIUM'
                          ? isAr
                            ? 'مميز'
                            : 'Premium'
                          : isAr
                            ? 'فاخر'
                            : 'Luxury'}
                    </button>
                  ))}
                </div>
              </div>
            </form>
          ) : (
            /* In-Painting Controls + Interactive Brush Wall Masking */
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-400 mb-1.5">
                  {isAr ? '١. ارفع صورة غرفتك الفارغة أو الحالية' : '1. Upload Room Photo'}
                </label>
                <input
                  type="file"
                  ref={fileInputRef}
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-slate-700 hover:border-amber-400 rounded-2xl p-4 text-center cursor-pointer bg-[#0F172A]/80 backdrop-blur-md transition"
                >
                  <UploadCloud className="w-7 h-7 text-amber-400 mx-auto mb-1.5" />
                  <div className="text-xs font-bold text-white">
                    {photoFileName
                      ? photoFileName
                      : isAr
                        ? 'اضغط لاختيار صورة (يتم ضغطها تلقائياً)'
                        : 'Click to upload room photo (auto-compressed)'}
                  </div>
                  <div className="text-[10px] text-slate-500 mt-0.5">PNG, JPG, WEBP</div>
                </div>
              </div>

              {/* DecAI-Style Interactive Brush Wall Masking Canvas */}
              {uploadedPhotoBase64 && (
                <div className="p-3 rounded-2xl bg-[#0F172A]/90 border border-sky-500/30 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setMaskModeEnabled((v) => !v)}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold border transition ${
                        maskModeEnabled
                          ? 'bg-sky-500 text-white border-sky-400 shadow-sm'
                          : 'bg-[#0B1120] text-sky-300 border-sky-500/40 hover:bg-sky-500/15'
                      }`}
                    >
                      <Paintbrush className="w-3.5 h-3.5" />
                      <span>
                        {maskModeEnabled
                          ? isAr
                            ? 'جاري الرسم: مرر على الجدار'
                            : 'Brush Active: Paint Target Wall'
                          : isAr
                            ? 'تحديد الجدار بالفرشاة (اختياري)'
                            : 'Brush Mask Target Wall (Optional)'}
                      </span>
                    </button>

                    {hasMaskStrokes && (
                      <button
                        type="button"
                        onClick={clearMaskCanvas}
                        className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold bg-rose-500/15 text-rose-300 border border-rose-500/30 hover:bg-rose-500/25"
                      >
                        <Eraser className="w-3 h-3" />
                        <span>{isAr ? 'مسح التحديد' : 'Clear Mask'}</span>
                      </button>
                    )}
                  </div>

                  {maskModeEnabled && (
                    <div className="flex items-center gap-2 text-[10px] text-slate-300">
                      <span>{isAr ? 'حجم الفرشاة:' : 'Brush Size:'}</span>
                      <input
                        type="range"
                        min={12}
                        max={64}
                        value={brushSize}
                        onChange={(e) => setBrushSize(Number(e.target.value))}
                        className="flex-1 accent-sky-400"
                      />
                      <span className="font-mono">{brushSize}px</span>
                    </div>
                  )}

                  <div className="relative rounded-xl overflow-hidden border border-slate-700 aspect-[16/10] bg-slate-950">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={uploadedPhotoBase64}
                      alt="Room base for masking"
                      className="w-full h-full object-cover select-none pointer-events-none"
                    />
                    <canvas
                      ref={maskCanvasRef}
                      width={640}
                      height={400}
                      onPointerDown={(e) => {
                        if (!maskModeEnabled) return;
                        isDrawingRef.current = true;
                        const { x, y } = getCanvasCoords(e);
                        paintMaskPoint(x, y);
                      }}
                      onPointerMove={(e) => {
                        if (!maskModeEnabled || !isDrawingRef.current) return;
                        const { x, y } = getCanvasCoords(e);
                        paintMaskPoint(x, y);
                      }}
                      onPointerUp={() => {
                        isDrawingRef.current = false;
                      }}
                      onPointerLeave={() => {
                        isDrawingRef.current = false;
                      }}
                      className={`absolute inset-0 w-full h-full touch-none ${
                        maskModeEnabled ? 'cursor-crosshair' : 'pointer-events-none'
                      }`}
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1.5">
                    {isAr ? 'الهدف المراد تعديله' : 'Replacement Target'}
                  </label>
                  <select
                    value={replaceTarget}
                    onChange={(e) => setReplaceTarget(e.target.value as any)}
                    className="w-full bg-[#0F172A] border border-slate-700 rounded-xl px-3 py-2.5 text-xs font-medium focus:ring-2 focus:ring-sky-500 focus:outline-none"
                  >
                    <option value="EMPTY_WALL">
                      {isAr ? 'جدار فارغ (تركيب خزانة)' : 'Empty Wall (Fitted Wardrobe)'}
                    </option>
                    <option value="EXISTING_WARDROBE">
                      {isAr ? 'استبدال دولاب قديم' : 'Replace Old Wardrobe'}
                    </option>
                    <option value="OLD_CABINET">
                      {isAr ? 'وحدة تلفزيون معلقة' : 'Floating TV Unit / Console'}
                    </option>
                    <option value="ENTIRE_ROOM">
                      {isAr ? 'إعادة تصميم الغرفة بالكامل' : 'Complete Room Makeover'}
                    </option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1.5">
                    {isAr ? 'النمط المفضل' : 'Target Luxury Style'}
                  </label>
                  <select
                    value={style}
                    onChange={(e) => setStyle(e.target.value as InteriorStyle)}
                    className="w-full bg-[#0F172A] border border-slate-700 rounded-xl px-3 py-2.5 text-xs font-medium focus:ring-2 focus:ring-sky-500 focus:outline-none"
                  >
                    <option value="NEOCLASSICAL_SAUDI">
                      {isAr ? 'نيوكلاسيكي سعودي فاخر' : 'Neoclassical Saudi'}
                    </option>
                    <option value="MODERN_MINIMALIST">
                      {isAr ? 'عصري انسيابي' : 'Modern Minimalist'}
                    </option>
                    <option value="CONTEMPORARY_LUXURY">
                      {isAr ? 'فخامة معاصرة + LED' : 'Contemporary Luxury'}
                    </option>
                    <option value="JAPANDI">{isAr ? 'ياباندي هادئ' : 'Japandi Calm'}</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* Popular & Admin Custom 3D Designs Dropdown + AI Command Box (Works in BOTH modes!) */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-amber-300">
                {isAr
                  ? 'تصاميم 3D جاهزة ومخصصة (اختر للعرض المباشر)'
                  : 'Popular & Custom 3D Room Designs'}
              </label>
              <Link
                href={`/${lang}/admin?tab=designs`}
                className="text-[10px] font-bold text-sky-400 hover:text-sky-300 underline"
              >
                {isAr ? '+ رفع تصميم من الإدارة' : '+ Admin Upload Design'}
              </Link>
            </div>

            <select
              value={selectedPresetId}
              onChange={(e) => handleSelectPopularDesign(e.target.value)}
              className="w-full bg-[#0F172A] border border-amber-500/40 rounded-xl px-3 py-2.5 text-xs font-semibold text-white focus:ring-2 focus:ring-amber-400 focus:outline-none"
            >
              <option value="">
                {isAr
                  ? '-- اختر تصميماً شائعاً أو مخصصاً للعرض بـ 3D --'
                  : '-- Select a Popular or Custom 3D Design to View --'}
              </option>
              {designPresets.some((d) => d.source === 'ADMIN_CUSTOM') && (
                <optgroup label={isAr ? '🏢 تصاميم الإدارة المخصصة' : '🏢 Admin Custom Uploaded 3D Designs'}>
                  {designPresets
                    .filter((d) => d.source === 'ADMIN_CUSTOM')
                    .map((d) => (
                      <option key={d.id} value={d.id}>
                        ★ {isAr ? d.nameAr : d.nameEn} ({d.widthMm}×{d.heightMm}mm · {d.doorsCount}D)
                      </option>
                    ))}
                </optgroup>
              )}
              <optgroup label={isAr ? '✨ التصاميم الشائعة (SATCO 3D)' : '✨ SATCO Popular 3D Showroom Designs'}>
                {designPresets
                  .filter((d) => d.source === 'POPULAR')
                  .map((d) => (
                    <option key={d.id} value={d.id}>
                      {isAr ? d.nameAr : d.nameEn} ({d.widthMm}×{d.heightMm}mm · {d.doorsCount}D)
                    </option>
                  ))}
              </optgroup>
            </select>

            <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                {isAr
                  ? 'أو اكتب تصميم غرفتك (معاينة فورية 3D + AI)'
                  : 'Or Describe Your Custom Room (Live 3D + AI)'}
              </label>
              <span className="text-[10px] font-semibold text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 rounded-full">
                {isAr ? '⚡ يتحدث الـ 3D أثناء الكتابة' : '⚡ Live 3D updates as you type'}
              </span>
            </div>

            <textarea
              rows={2}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={
                isAr
                  ? 'اكتب هنا ما تريده لرؤية المعاينة فوراً (مثال: خزانة 3.6 متر بلوط هاليفاكس 6 أبواب مع جزيرة وسطية وإنارة LED)...'
                  : 'Type what you want to see live preview (e.g. 3.6m bronze wardrobe 6 doors with center island and warm LED)...'
              }
              className="w-full bg-[#0F172A]/90 border border-slate-700/80 rounded-xl p-3 text-xs text-white placeholder-slate-400 focus:ring-2 focus:ring-sky-500 focus:outline-none"
            />

            <p className="text-[10px] text-slate-400 leading-relaxed">
              {isAr
                ? '💡 اكتب المقاس (مثل 3.6m)، اللون (oak / bronze / black / white)، عدد الأبواب (6 doors)، أو أضف (island / TV) لمشاهدة التعديل مباشرة، ثم اضغط الزر بالأسفل لعرض صورة AI الواقعية.'
                : '💡 Tip: Type size (e.g. 3.6m), color (oak, bronze, black, white), doors (6 doors), or island/TV to preview live in 3D — then click Generate below for the photorealistic AI photo & quote.'}
            </p>

            {prompt.trim().length > 0 && (
              <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-sky-500/10 border border-sky-500/25 text-[10px] text-sky-200">
                <CheckCircle2 className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                <span>
                  <strong className="text-sky-400">
                    {isAr ? 'معاينة الأمر المباشرة:' : 'Live Preview Parsed:'}
                  </strong>{' '}
                  {isAr
                    ? liveParsedPrompt.normalizedPromptSummaryAr
                    : liveParsedPrompt.normalizedPromptSummaryEn}
                </span>
              </div>
            )}
          </div>

          {/* Primary Action Button */}
          {activeMode === 'GENERATE' ? (
            <button
              type="button"
              disabled={isLoading}
              onClick={handleGenerate}
              className="w-full py-3.5 px-6 rounded-2xl font-black text-xs sm:text-sm bg-gradient-to-r from-sky-500 via-indigo-500 to-amber-500 hover:from-sky-400 hover:to-amber-400 text-white shadow-xl shadow-sky-500/25 transition duration-200 disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {isLoading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>
                    {isAr
                      ? 'جاري توليد المعاينة 3D وصورة AI...'
                      : 'Rendering Live 3D + AI Photo Preview...'}
                  </span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 text-amber-200 animate-pulse" />
                  <span>
                    {isAr ? 'توليد المعاينة 3D وصورة AI الواقعية ✨' : 'Generate 3D + AI Photo Preview ✨'}
                  </span>
                </>
              )}
            </button>
          ) : (
            <button
              type="button"
              disabled={isLoading || !uploadedPhotoBase64}
              onClick={handleInpaint}
              className="w-full py-3.5 px-6 rounded-2xl font-black text-xs sm:text-sm bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 shadow-xl shadow-amber-500/20 transition duration-200 disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {isLoading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>
                    {isAr ? 'جاري تركيب الأثاث على صورتك...' : 'Applying AI Furniture to Your Photo...'}
                  </span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>
                    {isAr
                      ? 'تطبيق الأثاث ومعاينة قبل/بعد 📸'
                      : 'Apply AI Furniture & Compare Before/After 📸'}
                  </span>
                </>
              )}
            </button>
          )}

          {/* Phase 2: German CNC & Austrian Egger Specification Cards */}
          <div className="p-4 rounded-2xl bg-[#0F172A]/80 backdrop-blur-xl border border-slate-700/70 space-y-2.5">
            <div className="text-[11px] font-black uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
              <Cpu className="w-3.5 h-3.5" />
              <span>
                {isAr
                  ? 'مواصفات التصنيع الألماني والخامات النمساوية'
                  : 'German CNC & Austrian Egger Specifications'}
              </span>
            </div>
            <div className="grid grid-cols-1 gap-2 text-[11px]">
              <div className="flex items-center justify-between gap-2 p-2 rounded-xl bg-[#0B1120]/90 border border-slate-800">
                <span className="text-slate-400 shrink-0">{isAr ? 'ألواح الخشب:' : 'Wood Panels:'}</span>
                <span className="font-bold text-white text-end truncate">
                  {activeMatchedItems[0]?.recommendedMaterial || 'Egger Halifax Oak / PerfectSense Matt'}
                </span>
              </div>
              <div className="flex items-center justify-between p-2 rounded-xl bg-[#0B1120]/90 border border-slate-800">
                <span className="text-slate-400">{isAr ? 'شريط الحواف:' : 'Edge-Banding:'}</span>
                <span className="font-bold text-sky-300">Rehau 1mm Polyurethane Laser Edge</span>
              </div>
              <div className="flex items-center justify-between p-2 rounded-xl bg-[#0B1120]/90 border border-slate-800">
                <span className="text-slate-400">{isAr ? 'المفصلات والسكك:' : 'Hardware:'}</span>
                <span className="font-bold text-amber-300">Blum Tandembox / Aventos HF Lift</span>
              </div>
            </div>
          </div>

          {/* Regulatory Advisory Note (BR-AI-001) */}
          <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/25 text-amber-300 text-[11px] leading-relaxed">
            <span className="font-bold">⚠️ {isAr ? 'معيار الامتثال BR-AI-001:' : 'Compliance BR-AI-001:'}</span>{' '}
            {isAr
              ? 'التصاميم استشارية وتتطلب تأكيد المقاسات الفعلية قبل التعميد.'
              : 'Advisory concepts require physical room measurement verification before CNC fabrication.'}
          </div>
        </div>

        {/* Right Column: Live Lighting Simulator, Before/After Canvas, Refine Chat, BOM & ZATCA */}
        <div className="lg:col-span-7 flex flex-col justify-between bg-[#0F172A]/80 backdrop-blur-xl rounded-3xl border border-slate-700/70 p-5 md:p-6 space-y-5">
          {/* Phase 1 & 3D: View Mode Bar (3D Interactive Room vs AI Photo) + Lighting Simulator */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center bg-[#0B1120] p-1 rounded-xl border border-slate-700/80">
                <button
                  type="button"
                  onClick={() => setPreviewView('3D')}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-black transition ${
                    previewView === '3D'
                      ? 'bg-gradient-to-r from-sky-500 to-indigo-500 text-white shadow'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Box className="w-3.5 h-3.5" />
                  <span>{isAr ? 'غرفة 3D تفاعلية' : '3D Interactive Room'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewView('PHOTO')}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-black transition ${
                    previewView === 'PHOTO'
                      ? 'bg-amber-500 text-slate-950 shadow'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>{isAr ? 'صورة AI واقعية' : 'AI Photo Render'}</span>
                </button>
              </div>

              <div className="flex items-center gap-1">
                <span className="text-[11px] font-bold text-slate-400 me-0.5 hidden sm:inline">
                  {isAr ? 'الإضاءة:' : 'Light:'}
                </span>
                <button
                  type="button"
                  onClick={() => setLightingMode('DAYLIGHT_4000K')}
                  className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold border transition ${
                    lightingMode === 'DAYLIGHT_4000K'
                      ? 'bg-sky-500/20 border-sky-400 text-sky-300'
                      : 'bg-[#0B1120] border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  <Sun className="w-3 h-3" />
                  <span>4000K</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLightingMode('WARM_2700K')}
                  className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold border transition ${
                    lightingMode === 'WARM_2700K'
                      ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                      : 'bg-[#0B1120] border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  <Moon className="w-3 h-3" />
                  <span>2700K</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLightingMode('BRONZE_ACCENT')}
                  className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold border transition ${
                    lightingMode === 'BRONZE_ACCENT'
                      ? 'bg-orange-500/20 border-orange-400 text-orange-300'
                      : 'bg-[#0B1120] border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  <Flame className="w-3 h-3" />
                  <span>{isAr ? 'برونز' : 'Bronze'}</span>
                </button>
              </div>
            </div>

            {/* Live Render Engine Indicator + Moodboard Swatches */}
            <div className="flex flex-wrap items-center gap-2">
              {activeRenderMode && (
                <span
                  className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                    activeRenderMode === 'PHOTOREALISTIC_AI'
                      ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-300'
                      : 'bg-sky-500/15 border-sky-400/40 text-sky-300'
                  }`}
                >
                  {activeRenderMode === 'PHOTOREALISTIC_AI'
                    ? `✨ ${activeProviderUsed} Live Render`
                    : '📐 Parametric Architectural Preview'}
                </span>
              )}
              <div className="flex items-center gap-1">
                {lightingConfig.swatches.map((hex) => (
                  <span
                    key={hex}
                    title={hex}
                    className="w-4 h-4 rounded-full border border-white/25 shadow-sm"
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Gateway diagnostic tip if fallback occurred despite key attempt */}
          {activeFallbackReason && (
            <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-400/30 text-[11px] text-amber-200 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                {activeFallbackReason.includes('credit card') || activeFallbackReason.includes('HTTP 403')
                  ? isAr
                    ? 'تم استخدام المخطط الهندسي التفاعلي — لتفعيل الصور الواقعية أضف مفاتيح Cloudflare Workers AI المجانية أو بطاقة في Vercel Billing.'
                    : 'Parametric blueprint active — add free Cloudflare Workers AI keys (CLOUDFLARE_ACCOUNT_ID + CLOUDFLARE_API_TOKEN) or a card in Vercel Billing for photorealistic renders.'
                  : isAr
                    ? `تم التبديل للمخطط الهندسي التفاعلي (${activeFallbackReason})`
                    : `Using parametric blueprint fallback (${activeFallbackReason})`}
              </span>
            </div>
          )}

          {/* 3D Interactive Room Studio + Live Parametric 3D Editor */}
          {previewView === '3D' ? (
            <div className="space-y-3.5">
              <Room3DViewer
                roomWidthM={roomWidthM}
                roomLengthM={roomLengthM}
                ceilingHeightM={ceilingHeightM}
                roomType={roomType}
                cabinetWidthMm={cabWidthMm}
                cabinetHeightMm={cabHeightMm}
                cabinetDepthMm={cabDepthMm}
                doorsCount={doorsCount}
                drawersCount={drawersCount}
                carcassColor={carcassColor}
                shutterColor={shutterColor}
                openDoors={openDoors}
                showDoors={showDoors}
                hasIsland={hasIsland}
                hasTvUnit={hasTvUnit}
                wallCladdingMode={wallCladdingMode}
                lightingMode={lightingMode}
                isAr={isAr}
                onToggleDoorOpen={() => setOpenDoors((v) => !v)}
                onToggleShowDoors={() => setShowDoors((v) => !v)}
              />

              {/* Live 3D Editor Panel */}
              <div className="p-3.5 rounded-2xl bg-[#0B1120]/95 border border-sky-500/25 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-black text-sky-400 flex items-center gap-1.5">
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    <span>
                      {isAr
                        ? 'محرر الغرفة والأثاث 3D المباشر (تعديل فوري)'
                        : 'Live 3D Parametric Room & Cabinetry Editor'}
                    </span>
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setHasManual3DEdit(true);
                        setHasIsland((v) => !v);
                      }}
                      className={`px-2.5 py-1 rounded-full text-[10px] font-bold border transition ${
                        hasIsland
                          ? 'bg-amber-500 text-slate-950 border-amber-300'
                          : 'bg-[#0F172A] text-slate-300 border-slate-700 hover:border-amber-400'
                      }`}
                    >
                      {hasIsland ? '✓ ' : '+ '}
                      {isAr ? 'جزيرة وسطية' : 'Center Island'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setHasManual3DEdit(true);
                        setHasTvUnit((v) => !v);
                      }}
                      className={`px-2.5 py-1 rounded-full text-[10px] font-bold border transition ${
                        hasTvUnit
                          ? 'bg-sky-500 text-slate-950 border-sky-300'
                          : 'bg-[#0F172A] text-slate-300 border-slate-700 hover:border-sky-400'
                      }`}
                    >
                      {hasTvUnit ? '✓ ' : '+ '}
                      {isAr ? 'وحدة تلفزيون' : 'TV Wall Unit'}
                    </button>
                  </div>
                </div>

                {/* Dimension & Door Sliders */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-[10px]">
                  <div className="bg-[#0F172A] p-2 rounded-xl border border-slate-800">
                    <div className="flex justify-between text-slate-400 mb-1">
                      <span>{isAr ? 'العرض' : 'Width'}</span>
                      <strong className="font-mono text-white">{cabWidthMm}mm</strong>
                    </div>
                    <input
                      type="range"
                      min={1200}
                      max={Math.max(2400, Math.round((roomWidthM - 0.2) * 1000))}
                      step={100}
                      value={cabWidthMm}
                      onChange={(e) => {
                        setHasManual3DEdit(true);
                        setCabWidthMm(Number(e.target.value));
                      }}
                      className="w-full accent-sky-400"
                    />
                  </div>

                  <div className="bg-[#0F172A] p-2 rounded-xl border border-slate-800">
                    <div className="flex justify-between text-slate-400 mb-1">
                      <span>{isAr ? 'الارتفاع' : 'Height'}</span>
                      <strong className="font-mono text-white">{cabHeightMm}mm</strong>
                    </div>
                    <input
                      type="range"
                      min={1800}
                      max={Math.min(3200, Math.round((ceilingHeightM - 0.05) * 1000))}
                      step={50}
                      value={cabHeightMm}
                      onChange={(e) => {
                        setHasManual3DEdit(true);
                        setCabHeightMm(Number(e.target.value));
                      }}
                      className="w-full accent-sky-400"
                    />
                  </div>

                  <div className="bg-[#0F172A] p-2 rounded-xl border border-slate-800">
                    <div className="flex justify-between text-slate-400 mb-1">
                      <span>{isAr ? 'العمق' : 'Depth'}</span>
                      <strong className="font-mono text-white">{cabDepthMm}mm</strong>
                    </div>
                    <input
                      type="range"
                      min={450}
                      max={800}
                      step={50}
                      value={cabDepthMm}
                      onChange={(e) => {
                        setHasManual3DEdit(true);
                        setCabDepthMm(Number(e.target.value));
                      }}
                      className="w-full accent-sky-400"
                    />
                  </div>

                  <div className="bg-[#0F172A] p-2 rounded-xl border border-slate-800">
                    <div className="flex justify-between text-slate-400 mb-1">
                      <span>{isAr ? 'الأبواب' : 'Doors'}</span>
                      <strong className="font-mono text-amber-300">{doorsCount}</strong>
                    </div>
                    <input
                      type="range"
                      min={2}
                      max={8}
                      step={1}
                      value={doorsCount}
                      onChange={(e) => {
                        setHasManual3DEdit(true);
                        setDoorsCount(Number(e.target.value));
                      }}
                      className="w-full accent-amber-400"
                    />
                  </div>

                  <div className="bg-[#0F172A] p-2 rounded-xl border border-slate-800">
                    <div className="flex justify-between text-slate-400 mb-1">
                      <span>{isAr ? 'الأدراج' : 'Drawers'}</span>
                      <strong className="font-mono text-amber-300">{drawersCount}</strong>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={6}
                      step={1}
                      value={drawersCount}
                      onChange={(e) => {
                        setHasManual3DEdit(true);
                        setDrawersCount(Number(e.target.value));
                      }}
                      className="w-full accent-amber-400"
                    />
                  </div>
                </div>

                {/* Live 3D Egger Finish Swatches */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-bold text-slate-400 me-1">
                    {isAr ? 'خامة الخشب 3D:' : '3D Egger Finish:'}
                  </span>
                  {EGGER_3D_SWATCHES.map((sw) => {
                    const selected = carcassColor.toLowerCase() === sw.carcass.toLowerCase();
                    return (
                      <button
                        key={sw.id}
                        type="button"
                        onClick={() => {
                          setHasManual3DEdit(true);
                          setCarcassColor(sw.carcass);
                          setShutterColor(sw.shutter);
                        }}
                        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold border transition ${
                          selected
                            ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                            : 'bg-[#0F172A] border-slate-800 text-slate-300 hover:border-slate-600'
                        }`}
                      >
                        <span
                          className="w-3 h-3 rounded-full border border-white/30"
                          style={{ backgroundColor: sw.shutter }}
                        />
                        <span>{isAr ? sw.labelAr : sw.labelEn}</span>
                      </button>
                    );
                  })}
                </div>

                {/* 3D Architectural Wall-Cladding Selector (Marble / Onyx / Fluted MDF) */}
                <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-800/80">
                  <span className="text-[10px] font-bold text-slate-400 me-1">
                    {isAr ? 'تكسية الجدار 3D:' : '3D Wall-Cladding:'}
                  </span>
                  {(
                    [
                      { id: 'NONE', en: 'Standard Wall', ar: 'جدار قياسي' },
                      { id: 'ARTIFICIAL_MARBLE', en: 'Artificial Marble', ar: 'رخام صناعي' },
                      { id: 'BACKLIT_ONYX', en: 'Backlit Onyx', ar: 'أونيكس مضيء' },
                      { id: 'FLUTED_MDF', en: 'Fluted MDF', ar: 'MDF مضلع' },
                    ] as const
                  ).map((wc) => (
                    <button
                      key={wc.id}
                      type="button"
                      onClick={() => setWallCladdingMode(wc.id)}
                      className={`px-2.5 py-1 rounded-full text-[10px] font-bold border transition ${
                        wallCladdingMode === wc.id
                          ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                          : 'bg-[#0F172A] border-slate-800 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      {isAr ? wc.ar : wc.en}
                    </button>
                  ))}
                </div>
              </div>

              {/* Companion AI Concept & Photorealistic Thumbnail Card (while staying inside 3D Room!) */}
              {concept && (
                <div className="p-3 rounded-2xl bg-[#0B1120]/90 border border-amber-500/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={concept.visualizationImageUri}
                      alt={isAr ? concept.titleAr : concept.titleEn}
                      onClick={() => setPreviewView('PHOTO')}
                      className="w-24 h-16 rounded-xl object-cover border border-slate-700 cursor-pointer hover:border-amber-400 transition shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">
                        {isAr ? concept.titleAr : concept.titleEn}
                      </div>
                      {(concept.appliedCommandSummaryEn || concept.appliedCommandSummaryAr) && (
                        <div className="text-[10px] text-sky-300 truncate mt-0.5">
                          ✓ {isAr ? concept.appliedCommandSummaryAr : concept.appliedCommandSummaryEn}
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => setPreviewView('PHOTO')}
                        className="mt-1.5 text-[10px] font-bold text-amber-300 hover:text-amber-200 underline"
                      >
                        {isAr ? 'عرض صورة AI بالحجم الكامل ←' : 'View Full AI Photo Render →'}
                      </button>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-[10px] text-slate-400 block">
                      {isAr ? 'الإجمالي (١٥٪ ضريبة)' : 'Total (15% VAT)'}
                    </span>
                    <span className="text-base font-black text-amber-400 font-mono">
                      {financialBreakdown.grandTotal.toLocaleString()} SAR
                    </span>
                  </div>
                </div>
              )}
            </div>
          ) : activeMode === 'INPAINT' && inpaintingResult && uploadedPhotoBase64 ? (
            <div className="space-y-4">
              <div
                dir="ltr"
                className="relative rounded-2xl overflow-hidden border border-slate-700 bg-slate-900 aspect-[16/10] select-none"
              >
                {/* After Image (Full Base) */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={inpaintingResult.inpaintedVisualizationUri}
                  alt="After AI In-Painting"
                  className={`w-full h-full object-cover transition-all duration-300 ${lightingConfig.filterClass}`}
                />
                <div className={`absolute inset-0 pointer-events-none ${lightingConfig.overlayClass}`} />

                {/* Before Image (Clipped by Slider) */}
                <div
                  className="absolute inset-0 overflow-hidden"
                  style={{ clipPath: `inset(0 ${100 - compareSlider}% 0 0)` }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={uploadedPhotoBase64}
                    alt="Before Original Room"
                    className="w-full h-full object-cover"
                  />
                </div>

                {/* Vertical Divider Line */}
                <div
                  className="absolute top-0 bottom-0 w-0.5 bg-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.9)] pointer-events-none"
                  style={{ left: `${compareSlider}%` }}
                >
                  <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-8 h-8 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center shadow-lg">
                    <SlidersHorizontal className="w-4 h-4" />
                  </div>
                </div>

                <span className="absolute top-3 left-3 bg-slate-950/85 text-slate-200 border border-slate-700 px-2.5 py-1 rounded-full text-[10px] font-bold">
                  {isAr ? 'قبل (الصورة الأصلية)' : 'BEFORE (Original)'}
                </span>
                <span className="absolute top-3 right-3 bg-amber-500/90 text-slate-950 px-2.5 py-1 rounded-full text-[10px] font-black">
                  {isAr ? 'بعد (SATCO AI)' : 'AFTER (SATCO AI)'}
                </span>
              </div>

              <div className="flex items-center gap-3 bg-[#0B1120] px-4 py-2.5 rounded-xl border border-slate-800">
                <span className="text-[11px] font-bold text-slate-400">
                  {isAr ? 'اسحب للمقارنة:' : 'Compare Slider:'}
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={compareSlider}
                  onChange={(e) => setCompareSlider(Number(e.target.value))}
                  className="flex-1 accent-amber-400 cursor-ew-resize"
                />
                <span className="text-xs font-mono text-amber-400 w-9 text-right">
                  {compareSlider}%
                </span>
              </div>
            </div>
          ) : concept ? (
            <div className="space-y-4">
              {/* Concept Visualization with Live Lighting Overlay */}
              <div className="relative rounded-2xl overflow-hidden border border-slate-700 bg-slate-900 aspect-[16/10]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={concept.visualizationImageUri}
                  alt={isAr ? concept.titleAr : concept.titleEn}
                  className={`w-full h-full object-cover transition-all duration-300 ${lightingConfig.filterClass}`}
                />
                <div className={`absolute inset-0 pointer-events-none ${lightingConfig.overlayClass}`} />
                <div className="absolute top-3 right-3 bg-slate-950/85 text-emerald-400 border border-emerald-500/40 px-2.5 py-1 rounded-full text-[10px] font-mono">
                  {lightingConfig.badgeText}
                </div>
              </div>

              {/* Applied Command Summary Pill */}
              {(concept.appliedCommandSummaryEn || concept.appliedCommandSummaryAr) && (
                <div className="flex items-center gap-2 text-[11px] px-3 py-1.5 rounded-xl bg-sky-500/10 border border-sky-500/25 text-sky-200">
                  <CheckCircle2 className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                  <span>
                    <strong className="text-sky-400">
                      {isAr ? 'تم تطبيق الأمر:' : 'Applied Directives:'}
                    </strong>{' '}
                    {isAr ? concept.appliedCommandSummaryAr : concept.appliedCommandSummaryEn}
                  </span>
                </div>
              )}

              {/* Title & Description */}
              <div className="flex justify-between items-start gap-4">
                <div>
                  <h3 className="text-lg font-bold text-white">
                    {isAr ? concept.titleAr : concept.titleEn}
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">
                    {isAr ? concept.descriptionAr : concept.descriptionEn}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <span className="text-[11px] text-slate-400 block">
                    {isAr ? 'الإجمالي شامل الضريبة ١٥٪' : 'Grand Total (15% VAT)'}
                  </span>
                  <span className="text-xl font-black text-amber-400 font-mono">
                    {financialBreakdown.grandTotal.toLocaleString()} SAR
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="min-h-[240px] flex flex-col items-center justify-center text-center p-6 border-2 border-dashed border-slate-800 rounded-2xl bg-[#0B1120]/50">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-sky-500/20 to-amber-500/20 border border-sky-500/30 flex items-center justify-center text-2xl mb-3">
                ✨
              </div>
              <h4 className="text-base font-bold text-white">
                {isAr ? 'في انتظار تشغيل المحرك الهندسي الذكي' : 'Ready for Intelligent AI Generation'}
              </h4>
              <p className="text-xs text-slate-400 max-w-md mt-1 leading-relaxed">
                {isAr
                  ? 'حدد أبعاد الغرفة أو اكتب طلبك (أو ارفع صورة غرفتك وحدد الجدار بالفرشاة) لتوليد التصميم فوراً.'
                  : 'Enter your command, select room dimensions, or upload a room photo with Brush Masking to render instantly.'}
              </p>
            </div>
          )}

          {/* DecAI-Style Iterative Command Refine Bar + Version History */}
          {(concept || inpaintingResult) && (
            <div className="p-3.5 rounded-2xl bg-[#0B1120]/95 border border-sky-500/25 space-y-2.5">
              <div className="flex items-center justify-between text-[11px] font-bold text-sky-300">
                <span className="flex items-center gap-1.5">
                  <Wand2 className="w-3.5 h-3.5" />
                  <span>
                    {isAr ? 'عدّل هذا التصميم بأمر جديد (DecAI Refine)' : 'Refine Current Design via Command'}
                  </span>
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {QUICK_REFINE_PILLS.map((pill) => (
                  <button
                    key={pill.id}
                    type="button"
                    disabled={isLoading}
                    onClick={() => handleRefineApply(isAr ? pill.ar : pill.en)}
                    className="text-[10px] px-2.5 py-1 rounded-full bg-[#0F172A] border border-slate-700 text-slate-300 hover:border-sky-400 hover:text-sky-200 transition disabled:opacity-50"
                  >
                    + {isAr ? pill.ar : pill.en}
                  </button>
                ))}
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={refineCommand}
                  onChange={(e) => setRefineCommand(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleRefineApply();
                    }
                  }}
                  placeholder={
                    isAr
                      ? 'اكتب تعديلاً فورياً (مثال: أضف جزيرة وسطية واجعلها 4 أمتار)...'
                      : 'Type instant tweak (e.g. Add center island, make 4m)...'
                  }
                  className="flex-1 bg-[#0F172A] border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
                />
                <button
                  type="button"
                  disabled={isLoading || !refineCommand.trim()}
                  onClick={() => handleRefineApply()}
                  className="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-black text-xs disabled:opacity-50 transition"
                >
                  {isAr ? 'تطبيق' : 'Apply'}
                </button>
              </div>

              {versions.length > 1 && (
                <div className="pt-2 border-t border-slate-800/80 flex items-center gap-2 overflow-x-auto">
                  <span className="text-[10px] text-slate-400 flex items-center gap-1 shrink-0">
                    <History className="w-3 h-3" />
                    <span>{isAr ? 'النسخ:' : 'History:'}</span>
                  </span>
                  {versions.map((ver) => (
                    <button
                      key={ver.id}
                      type="button"
                      onClick={() => handleSelectVersion(ver)}
                      className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[#0F172A] border border-slate-700 hover:border-amber-400 text-[10px] shrink-0"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={ver.imageUri} alt={ver.label} className="w-6 h-4 rounded object-cover" />
                      <span className="font-mono font-bold text-slate-200">{ver.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Matched Furniture Items Grid (Shown in BOTH modes when items exist) */}
          {activeMatchedItems.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {activeMatchedItems.map((item, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-xl bg-[#0B1120]/90 border border-slate-800 text-xs flex justify-between items-center"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-white truncate">
                      {isAr ? item.nameAr : item.nameEn}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5 font-mono">
                      {item.suggestedWidthMm} × {item.suggestedHeightMm} × {item.suggestedDepthMm} mm
                    </div>
                    <div className="text-[10px] text-sky-400 mt-0.5 font-medium truncate">
                      {item.recommendedMaterial}
                    </div>
                  </div>
                  <span className="font-bold text-amber-400 shrink-0 ms-2 font-mono">
                    {item.estimatedBasePriceSar.toLocaleString()} SAR
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Phase 2: Automated Estimated BOM & ZATCA 15% VAT 3-Stage Milestone Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Automated BOM Summary */}
            <div className="p-4 rounded-2xl bg-[#0B1120]/90 border border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-sky-400 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5" />
                  <span>{isAr ? 'ملخص قائمة المواد (Auto-BOM)' : 'Automated Estimated BOM'}</span>
                </span>
                <Wrench className="w-3.5 h-3.5 text-slate-500" />
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="p-2 rounded-xl bg-[#0F172A] border border-slate-800/80">
                  <span className="text-[10px] text-slate-400 block">
                    {isAr ? 'مساحة الألواح' : 'Board Area'}
                  </span>
                  <strong className="text-white font-mono">{estimatedBom.boardAreaSqm} m²</strong>
                </div>
                <div className="p-2 rounded-xl bg-[#0F172A] border border-slate-800/80">
                  <span className="text-[10px] text-slate-400 block">
                    {isAr ? 'ألواح Egger' : 'Egger Sheets'}
                  </span>
                  <strong className="text-amber-300 font-mono">
                    {estimatedBom.eggerSheets} {isAr ? 'لوح' : 'sheets'}
                  </strong>
                </div>
                <div className="p-2 rounded-xl bg-[#0F172A] border border-slate-800/80">
                  <span className="text-[10px] text-slate-400 block">
                    {isAr ? 'مفصلات Blum' : 'Blum Hinges'}
                  </span>
                  <strong className="text-sky-300 font-mono">{estimatedBom.blumHinges} pcs</strong>
                </div>
                <div className="p-2 rounded-xl bg-[#0F172A] border border-slate-800/80">
                  <span className="text-[10px] text-slate-400 block">
                    {isAr ? 'شريط Rehau' : 'Rehau Edge'}
                  </span>
                  <strong className="text-emerald-300 font-mono">
                    {estimatedBom.rehauEdgeMeters} m
                  </strong>
                </div>
              </div>
            </div>

            {/* ZATCA 15% VAT & 3-Stage Milestone Payment */}
            <div className="p-4 rounded-2xl bg-[#0B1120]/90 border border-amber-500/25 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-amber-400 flex items-center gap-1.5">
                  <CreditCard className="w-3.5 h-3.5" />
                  <span>{isAr ? 'الضريبة ١٥٪ والدفعات (ZATCA)' : 'ZATCA 15% VAT & 3 Milestones'}</span>
                </span>
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              </div>

              <div className="text-[11px] space-y-1 border-b border-slate-800 pb-2">
                <div className="flex justify-between text-slate-400">
                  <span>{isAr ? 'المبلغ الأساسي:' : 'Subtotal:'}</span>
                  <span className="font-mono text-white">
                    {financialBreakdown.subtotal.toLocaleString()} SAR
                  </span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>{isAr ? 'ضريبة القيمة المضافة (١٥٪):' : 'ZATCA VAT (15%):'}</span>
                  <span className="font-mono text-sky-300">
                    {financialBreakdown.vat15.toLocaleString()} SAR
                  </span>
                </div>
                <div className="flex justify-between font-bold text-amber-400">
                  <span>{isAr ? 'الإجمالي النهائي:' : 'Grand Total:'}</span>
                  <span className="font-mono">
                    {financialBreakdown.grandTotal.toLocaleString()} SAR
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-1.5 text-[10px]">
                <div className="p-1.5 rounded-lg bg-[#0F172A] text-center border border-slate-800">
                  <span className="text-slate-400 block">30% {isAr ? 'تقطيع' : 'Cut'}</span>
                  <strong className="text-emerald-400 font-mono">
                    {financialBreakdown.stage1Deposit30.toLocaleString()}
                  </strong>
                </div>
                <div className="p-1.5 rounded-lg bg-[#0F172A] text-center border border-slate-800">
                  <span className="text-slate-400 block">40% {isAr ? 'شحن' : 'Ship'}</span>
                  <strong className="text-sky-400 font-mono">
                    {financialBreakdown.stage2PreDispatch40.toLocaleString()}
                  </strong>
                </div>
                <div className="p-1.5 rounded-lg bg-[#0F172A] text-center border border-slate-800">
                  <span className="text-slate-400 block">30% {isAr ? 'تسليم' : 'Done'}</span>
                  <strong className="text-amber-400 font-mono">
                    {financialBreakdown.stage3Handover30.toLocaleString()}
                  </strong>
                </div>
              </div>
            </div>
          </div>

          {/* Phase 3: Connected 3D Parametric Configurator Handoff & Measurement Gate */}
          <div className="flex flex-col sm:flex-row gap-3 pt-1">
            <Link
              href={configuratorHref}
              className="flex-1 py-3.5 px-5 rounded-2xl font-black text-xs bg-gradient-to-r from-amber-400 via-amber-500 to-yellow-500 hover:from-amber-300 hover:to-yellow-400 text-slate-950 shadow-lg shadow-amber-500/25 transition flex items-center justify-center gap-2"
            >
              <Box className="w-4 h-4" />
              <span>
                {isAr
                  ? 'فتح بمقاساته في المصمم ثلاثي الأبعاد (3D)'
                  : 'Open in 3D Parametric Configurator'}
              </span>
              <ArrowUpRight className="w-4 h-4" />
            </Link>

            {concept &&
              (confirmedSuccess ? (
                <div className="flex-1 py-3 px-4 bg-emerald-500/20 border border-emerald-500/40 rounded-2xl text-center text-xs font-bold text-emerald-300 flex items-center justify-center">
                  {isAr
                    ? '✅ تم تأكيد المقاسات واعتماد التصميم!'
                    : '✅ Measurements Confirmed for Quotation!'}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowConfirmModal(true)}
                  className="flex-1 py-3.5 px-5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-2xl font-bold text-xs shadow-lg shadow-emerald-600/20 transition flex items-center justify-center gap-2"
                >
                  <Ruler className="w-4 h-4" />
                  <span>
                    {isAr ? 'تأكيد المقاسات الفعلية (BR-AI-002)' : 'Confirm Room Dimensions (Gate)'}
                  </span>
                </button>
              ))}
          </div>
        </div>
      </div>

      {/* Measurement Confirmation Modal (Gate BR-AI-002) */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-[#0B1120] border border-slate-700 rounded-3xl p-6 w-full max-w-md shadow-2xl">
            <h3 className="text-lg font-bold text-white mb-1.5 flex items-center gap-2">
              <Ruler className="w-5 h-5 text-emerald-400" />
              <span>
                {isAr ? 'تأكيد أبعاد الغرفة الفعلية (BR-AI-002)' : 'Confirm Room Dimensions (BR-AI-002)'}
              </span>
            </h3>
            <p className="text-xs text-slate-400 mb-4">
              {isAr
                ? 'لضمان دقة التصنيع الهندسي بآلات CNC في مصنع جدة، يرجى مراجعة الأبعاد بالمليمتر (mm).'
                : 'To ensure precision German CNC fabrication in our Jeddah factory, please verify dimensions in millimeters (mm).'}
            </p>

            <div className="space-y-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  {isAr ? 'عرض الجدار الرئيسي (mm)' : 'Main Wall Width (mm)'}
                </label>
                <input
                  type="number"
                  value={wallWidth}
                  onChange={(e) => setWallWidth(Number(e.target.value))}
                  className="w-full bg-[#0F172A] border border-slate-700 rounded-xl p-2.5 text-xs sm:text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  {isAr ? 'طول الغرفة (mm)' : 'Room Length (mm)'}
                </label>
                <input
                  type="number"
                  value={wallLength}
                  onChange={(e) => setWallLength(Number(e.target.value))}
                  className="w-full bg-[#0F172A] border border-slate-700 rounded-xl p-2.5 text-xs sm:text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  {isAr ? 'ارتفاع السقف (mm)' : 'Ceiling Height (mm)'}
                </label>
                <input
                  type="number"
                  value={ceilingHeight}
                  onChange={(e) => setCeilingHeight(Number(e.target.value))}
                  className="w-full bg-[#0F172A] border border-slate-700 rounded-xl p-2.5 text-xs sm:text-sm text-white"
                />
              </div>
            </div>

            <div className="flex gap-2 mt-6">
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                className="flex-1 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-semibold"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={isSubmittingConfirm}
                onClick={handleConfirmMeasurements}
                className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold shadow-lg shadow-emerald-600/30"
              >
                {isSubmittingConfirm
                  ? isAr
                    ? 'جاري الاعتماد...'
                    : 'Confirming...'
                  : isAr
                    ? 'تأكيد واعتماد المقاسات'
                    : 'Confirm Measurements'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Free Consultation + 3D Design Lead Capture (Villa / Hotel / Office / Retail + UTM + WhatsApp + Pixels) */}
      <div className="relative z-10 mt-8">
        <FreeConsultationOffer
          lang={lang}
          defaultDesignSummary={`${roomType} (${cabWidthMm}x${cabHeightMm}x${cabDepthMm}mm, ${doorsCount} Doors${hasIsland ? ' + Island' : ''})`}
        />
      </div>
    </div>
  );
};
