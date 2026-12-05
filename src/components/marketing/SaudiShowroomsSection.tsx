'use client';

import React from 'react';
import { MapPin, Star, MessageCircle, Clock, Navigation } from 'lucide-react';

interface SaudiShowroomsSectionProps {
  lang?: 'ar' | 'en';
}

const KSA_SHOWROOMS = [
  {
    id: 'riyadh-olaya',
    cityEn: 'Riyadh — Al-Olaya Showroom',
    cityAr: 'الرياض — معرض العليا الرئيسي',
    addressEn: 'King Fahd Rd, Al-Olaya District, Riyadh 12214, KSA',
    addressAr: 'طريق الملك فهد، حي العليا، الرياض 12214، المملكة العربية السعودية',
    hoursEn: 'Sat–Thu: 9:30 AM – 10:00 PM',
    hoursAr: 'السبت–الخميس: ٩:٣٠ ص – ١٠:٠٠ م',
    rating: '4.9',
    reviewsCount: 142,
    reviewEn: '"Best interior supplier in Riyadh for custom wardrobes & Egger finishes."',
    reviewAr: '"أفضل مورد ومصنع ديكور وخزائن في الرياض بدقة عالية."',
    whatsapp: '966500000001',
    photo: 'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?w=600&auto=format&fit=crop&q=80',
    mapUrl: 'https://maps.google.com/?q=Al+Olaya+Riyadh+Saudi+Arabia',
  },
  {
    id: 'jeddah-factory',
    cityEn: 'Jeddah — CNC Factory & Showroom',
    cityAr: 'جدة — مصنع CNC والمعرض',
    addressEn: 'Industrial City Phase 2, Al-Rawdah / South Jeddah, KSA',
    addressAr: 'المدينة الصناعية الثانية، جدة، المملكة العربية السعودية',
    hoursEn: 'Sat–Thu: 8:30 AM – 9:30 PM',
    hoursAr: 'السبت–الخميس: ٨:٣٠ ص – ٩:٣٠ م',
    rating: '4.9',
    reviewsCount: 198,
    reviewEn: '"Visited their Jeddah CNC factory — German Homag machines & fast delivery."',
    reviewAr: '"زرنا مصنع جدة، ماكينات هومج الألمانية والتسليم في الموعد."',
    whatsapp: '966500000002',
    photo: 'https://images.unsplash.com/photo-1556911220-e15b29be8c8f?w=600&auto=format&fit=crop&q=80',
    mapUrl: 'https://maps.google.com/?q=Jeddah+Saudi+Arabia',
  },
  {
    id: 'dammam-khobar',
    cityEn: 'Dammam & Al-Khobar — Eastern Hub',
    cityAr: 'الدمام والخبر — فرع المنطقة الشرقية',
    addressEn: 'King Faisal Rd, Al-Rakah, Dammam / Al-Khobar, KSA',
    addressAr: 'طريق الملك فيصل، الراكة، الدمام / الخبر، السعودية',
    hoursEn: 'Sat–Thu: 9:30 AM – 10:00 PM',
    hoursAr: 'السبت–الخميس: ٩:٣٠ ص – ١٠:٠٠ م',
    rating: '4.8',
    reviewsCount: 96,
    reviewEn: '"Top interior supplier for Eastern Province villas, kitchens & offices."',
    reviewAr: '"مورد ممتاز لفلل ومطابخ ومكاتب المنطقة الشرقية."',
    whatsapp: '966500000003',
    photo: 'https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?w=600&auto=format&fit=crop&q=80',
    mapUrl: 'https://maps.google.com/?q=Al+Khobar+Dammam+Saudi+Arabia',
  },
  {
    id: 'makkah-madinah',
    cityEn: 'Makkah & Madinah — Hospitality & Project Office',
    cityAr: 'مكة والمدينة — مكتب مشاريع الفنادق والضيافة',
    addressEn: 'Al-Aziziyah Project Hub, Makkah & Madinah, KSA',
    addressAr: 'مركز مشاريع العزيزية، مكة المكرمة والمدينة المنورة',
    hoursEn: 'Sat–Thu: 9:00 AM – 9:00 PM',
    hoursAr: 'السبت–الخميس: ٩:٠٠ ص – ٩:٠٠ م',
    rating: '4.9',
    reviewsCount: 74,
    reviewEn: '"Trusted supplier for hotel fit-outs, backlit onyx & fire-rated joinery."',
    reviewAr: '"مورد موثوق لتجهيز الفنادق والأونيكس المضيء."',
    whatsapp: '966500000004',
    photo: 'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=600&auto=format&fit=crop&q=80',
    mapUrl: 'https://maps.google.com/?q=Makkah+Saudi+Arabia',
  },
];

export const SaudiShowroomsSection: React.FC<SaudiShowroomsSectionProps> = ({ lang = 'en' }) => {
  const isAr = lang === 'ar';

  const localBusinessSchema = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'SATCO Smart Furniture & Interior Supplier KSA',
    url: 'https://satco-smart-furniture-cywd.vercel.app',
    description:
      'Custom wardrobes, German kitchens, Artificial Marble, Formica, Backlit Onyx & interior supplier across Riyadh, Jeddah, Dammam, Makkah & Madinah.',
    department: KSA_SHOWROOMS.map((s) => ({
      '@type': 'FurnitureStore',
      name: `SATCO — ${s.cityEn}`,
      address: {
        '@type': 'PostalAddress',
        streetAddress: s.addressEn,
        addressCountry: 'SA',
      },
      telephone: `+${s.whatsapp}`,
      aggregateRating: {
        '@type': 'AggregateRating',
        ratingValue: s.rating,
        reviewCount: s.reviewsCount,
      },
    })),
  };

  return (
    <section
      dir={isAr ? 'rtl' : 'ltr'}
      className="w-full rounded-3xl border border-stone-200 bg-white p-6 md:p-8 shadow-sm space-y-6"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(localBusinessSchema) }}
      />

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-stone-100 pb-4">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black bg-sky-50 text-sky-700 border border-sky-200">
            <MapPin className="w-3.5 h-3.5" />
            <span>
              {isAr ? 'فروعنا ومعارضنا في جميع أنحاء المملكة' : 'All-Saudi Showrooms & Project Offices'}
            </span>
          </span>
          <h2 className="text-xl md:text-2xl font-black text-stone-900 mt-2">
            {isAr
              ? 'الرياض، جدة، الدمام ومكة — تواصل مباشرة مع أقرب فرع'
              : 'Riyadh, Jeddah, Dammam & Makkah — Interior Supplier Near You'}
          </h2>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        {KSA_SHOWROOMS.map((s) => (
          <div
            key={s.id}
            className="rounded-2xl border border-stone-200 overflow-hidden bg-stone-50 flex flex-col justify-between hover:shadow-md transition"
          >
            <div>
              <div className="relative h-40 overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={s.photo}
                  alt={isAr ? s.cityAr : s.cityEn}
                  className="w-full h-full object-cover"
                />
                <span className="absolute top-2.5 end-2.5 flex items-center gap-1 rounded-full bg-black/80 px-2.5 py-0.5 text-[11px] font-bold text-amber-300">
                  <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                  <span>{s.rating}</span>
                  <span className="text-stone-300">({s.reviewsCount})</span>
                </span>
              </div>

              <div className="p-4 space-y-2">
                <h3 className="text-sm font-black text-stone-900">{isAr ? s.cityAr : s.cityEn}</h3>
                <p className="text-[11px] text-stone-600 leading-relaxed">
                  {isAr ? s.addressAr : s.addressEn}
                </p>
                <div className="flex items-center gap-1.5 text-[10px] text-stone-500">
                  <Clock className="w-3 h-3 shrink-0" />
                  <span>{isAr ? s.hoursAr : s.hoursEn}</span>
                </div>
                <p className="text-[11px] italic text-stone-700 bg-white rounded-xl p-2 border border-stone-200/80">
                  {isAr ? s.reviewAr : s.reviewEn}
                </p>
              </div>
            </div>

            <div className="p-4 pt-0 flex gap-2">
              <a
                href={`https://wa.me/${s.whatsapp}?text=${encodeURIComponent(
                  isAr ? `مرحباً، أريد التواصل مع ${s.cityAr}` : `Hello, contacting ${s.cityEn}`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white py-2 px-3 text-[11px] font-bold transition"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>WhatsApp</span>
              </a>
              <a
                href={s.mapUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1 rounded-xl border border-stone-300 bg-white hover:bg-stone-100 text-stone-800 py-2 px-3 text-[11px] font-bold transition"
              >
                <Navigation className="w-3.5 h-3.5" />
                <span>{isAr ? 'خريطة' : 'Map'}</span>
              </a>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};
