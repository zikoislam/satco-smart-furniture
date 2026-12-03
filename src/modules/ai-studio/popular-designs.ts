import { InteriorStyle, RoomType } from './ai-studio.types';

export interface Room3DDesignPreset {
  id: string;
  source: 'POPULAR' | 'ADMIN_CUSTOM';
  nameEn: string;
  nameAr: string;
  roomType: RoomType;
  interiorStyle: InteriorStyle;
  widthMm: number;
  heightMm: number;
  depthMm: number;
  doorsCount: number;
  drawersCount: number;
  carcassColor: string;
  shutterColor: string;
  hasIsland: boolean;
  hasTvUnit: boolean;
  promptText: string;
  basePriceSar?: number;
  previewImageUri?: string;
  createdAt: string;
}

export const POPULAR_3D_DESIGNS: Room3DDesignPreset[] = [
  {
    id: 'pop-jeddah-master-wardrobe',
    source: 'POPULAR',
    nameEn: 'Jeddah Master 6-Door Halifax Oak Wardrobe',
    nameAr: 'خزانة جدة الرئيسية ٦ أبواب بلوط هاليفاكس',
    roomType: 'BEDROOM',
    interiorStyle: 'MODERN_MINIMALIST',
    widthMm: 3600,
    heightMm: 2800,
    depthMm: 600,
    doorsCount: 6,
    drawersCount: 3,
    carcassColor: '#b68b5a',
    shutterColor: '#c2a382',
    hasIsland: false,
    hasTvUnit: false,
    promptText:
      '3.6m floor to ceiling Halifax oak wardrobe 6 doors with 3 soft-close Blum drawers and warm recessed LED',
    basePriceSar: 7450,
    createdAt: '2026-11-01T00:00:00.000Z',
  },
  {
    id: 'pop-riyadh-royal-walkin',
    source: 'POPULAR',
    nameEn: 'Riyadh Royal Boutique Walk-in Closet + Island',
    nameAr: 'غرفة ملابس الرياض الملكية مع جزيرة وسطية',
    roomType: 'WALK_IN_CLOSET',
    interiorStyle: 'CONTEMPORARY_LUXURY',
    widthMm: 4000,
    heightMm: 2850,
    depthMm: 650,
    doorsCount: 6,
    drawersCount: 4,
    carcassColor: '#7c532e',
    shutterColor: '#8c6239',
    hasIsland: true,
    hasTvUnit: false,
    promptText:
      '4m luxury walk-in wardrobe 6 doors in bronze fluted glass and Halifax oak, center island with glass watch drawers, warm 2700K LED',
    basePriceSar: 12900,
    createdAt: '2026-11-01T00:00:00.000Z',
  },
  {
    id: 'pop-majlis-tv-wall',
    source: 'POPULAR',
    nameEn: 'Diriyah Majlis Media & Marble Display Wall',
    nameAr: 'جدار تلفزيون وعرض لمجلس الدرعية بالرخام',
    roomType: 'MAJLIS',
    interiorStyle: 'NEOCLASSICAL_SAUDI',
    widthMm: 3400,
    heightMm: 2600,
    depthMm: 450,
    doorsCount: 4,
    drawersCount: 2,
    carcassColor: '#1f242b',
    shutterColor: '#5c4033',
    hasIsland: false,
    hasTvUnit: true,
    promptText:
      '3.4m luxury Saudi majlis media wall with TV unit, dark walnut acoustic slats, matte black U999 base and warm ambient LED',
    basePriceSar: 8200,
    createdAt: '2026-11-01T00:00:00.000Z',
  },
  {
    id: 'pop-alpine-kitchen-pantry',
    source: 'POPULAR',
    nameEn: 'Modern German Alpine White Kitchen + Island',
    nameAr: 'مطبخ ألماني حديث أبيض ألبين مع جزيرة',
    roomType: 'KITCHEN',
    interiorStyle: 'SCANDINAVIAN',
    widthMm: 3800,
    heightMm: 2650,
    depthMm: 600,
    doorsCount: 6,
    drawersCount: 4,
    carcassColor: '#d6d1c9',
    shutterColor: '#f3f1ed',
    hasIsland: true,
    hasTvUnit: false,
    promptText:
      '3.8m alpine white W1000 matte modular German kitchen pantry 6 doors with center prep island, Blum Aventos lift and LED',
    basePriceSar: 14500,
    createdAt: '2026-11-01T00:00:00.000Z',
  },
  {
    id: 'pop-living-lounge-suite',
    source: 'POPULAR',
    nameEn: 'Contemporary Matte Black Living Lounge & TV Wall',
    nameAr: 'صالة معيشة عصرية أسود مطفي مع وحدة تلفزيون',
    roomType: 'LIVING_ROOM',
    interiorStyle: 'CONTEMPORARY_LUXURY',
    widthMm: 3200,
    heightMm: 2500,
    depthMm: 450,
    doorsCount: 4,
    drawersCount: 2,
    carcassColor: '#1f242b',
    shutterColor: '#272c35',
    hasIsland: false,
    hasTvUnit: true,
    promptText:
      '3.2m matte black U999 PerfectSense living room storage and floating TV unit with bronze LED profiles',
    basePriceSar: 7900,
    createdAt: '2026-11-01T00:00:00.000Z',
  },
  {
    id: 'pop-executive-home-office',
    source: 'POPULAR',
    nameEn: 'Executive Dark Walnut Library & Study Wall',
    nameAr: 'مكتبة وجدار مكتب تنفيذي بخشب الجوز الداكن',
    roomType: 'HOME_OFFICE',
    interiorStyle: 'JAPANDI',
    widthMm: 3000,
    heightMm: 2700,
    depthMm: 450,
    doorsCount: 5,
    drawersCount: 3,
    carcassColor: '#5c4033',
    shutterColor: '#6e4e3d',
    hasIsland: false,
    hasTvUnit: false,
    promptText:
      '3m floor to ceiling dark walnut executive bookshelf and study wall 5 doors with concealed warm LED lighting',
    basePriceSar: 6850,
    createdAt: '2026-11-01T00:00:00.000Z',
  },
];
