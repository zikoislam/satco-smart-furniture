export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';

const ACCESSORIES_CATALOG = [
  {
    sku: 'SATCO-BLUM-TBX-500',
    titleEn: 'Blum Tandembox Antaro Soft-Close Drawer Kit 500mm (Original Austrian)',
    titleAr: 'طقم درج بلوم تانديم بوكس ناعم الإغلاق 500 ملم (أصلي نمساوي)',
    category: 'Cabinet Hardware',
    priceSar: 245,
    wholesaleSar: 195,
    stock: 450,
    brand: 'Blum / SATCO',
  },
  {
    sku: 'SATCO-BLUM-AVF-HF',
    titleEn: 'Blum Aventos HF Bi-Fold Lift Mechanism Set for Upper Kitchen Cabinets',
    titleAr: 'مفصلات بلوم أفينتوس HF لرفع أبواب المطابخ العلوية',
    category: 'Kitchen Hardware',
    priceSar: 420,
    wholesaleSar: 340,
    stock: 220,
    brand: 'Blum / SATCO',
  },
  {
    sku: 'SATCO-LED-2700K-3M',
    titleEn: 'Recessed Warm 2700K Aluminum Wardrobe LED Profile 3m + Motion Sensor',
    titleAr: 'بروفايل ألمنيوم إنارة LED دافئة 2700K للخزائن 3 متر مع حساس حركة',
    category: 'Architectural Lighting',
    priceSar: 165,
    wholesaleSar: 120,
    stock: 600,
    brand: 'SATCO Smart',
  },
  {
    sku: 'SATCO-REHAU-PUR-50M',
    titleEn: 'Rehau 1mm Polyurethane Laser Edge-Banding Roll (50m) - Halifax Oak',
    titleAr: 'شريط حواف ريهاو 1 ملم بولي يوريثان ليزر (50 متر) - بلوط هاليفاكس',
    category: 'Edge Banding',
    priceSar: 185,
    wholesaleSar: 145,
    stock: 300,
    brand: 'Rehau / SATCO',
  },
  {
    sku: 'SATCO-SAMPLE-BOX-PRO',
    titleEn: 'SATCO Designer Sample Box (Egger Oak, Formica, Artificial Marble & Onyx)',
    titleAr: 'صندوق عينات ساتكو للمصممين (خشب إيجر، فورمايكا، رخام صناعي وأونيكس)',
    category: 'Design Samples',
    priceSar: 99,
    wholesaleSar: 75,
    stock: 1000,
    brand: 'SATCO',
  },
];

export async function GET(req: NextRequest) {
  const channel = (req.nextUrl.searchParams.get('channel') || 'amazon').toLowerCase();
  const format = (req.nextUrl.searchParams.get('format') || (channel === 'haraj' ? 'json' : 'csv')).toLowerCase();

  if (format === 'json') {
    return NextResponse.json({
      success: true,
      channel,
      currency: 'SAR',
      vatRate: '15%',
      items: ACCESSORIES_CATALOG.map((item) => ({
        ...item,
        priceWithVatSar: +(item.priceSar * 1.15).toFixed(2),
      })),
    });
  }

  const headers = ['sku', 'title_en', 'title_ar', 'brand', 'category', 'price_sar', 'price_with_vat_15_sar', 'wholesale_sar', 'stock_qty', 'channel'];
  const rows = ACCESSORIES_CATALOG.map((i) => [
    i.sku,
    `"${i.titleEn.replace(/"/g, '""')}"`,
    `"${i.titleAr.replace(/"/g, '""')}"`,
    `"${i.brand}"`,
    `"${i.category}"`,
    i.priceSar.toFixed(2),
    (i.priceSar * 1.15).toFixed(2),
    i.wholesaleSar.toFixed(2),
    i.stock,
    channel,
  ].join(','));

  const csv = [headers.join(','), ...rows].join('\n');
  return new NextResponse(csv, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="satco-${channel}-accessories-feed.csv"`,
    },
  });
}
