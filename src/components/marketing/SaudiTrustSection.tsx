'use client';

import React, { useState } from 'react';
import { ShieldCheck, Award, PlayCircle, FileCheck2, Building, CheckCircle2, X } from 'lucide-react';

interface SaudiTrustSectionProps {
  lang?: 'ar' | 'en';
  crNumber?: string;
  vatNumber?: string;
}

const VIDEO_STORIES = [
  {
    id: 'review-riyadh',
    type: 'REVIEW',
    titleAr: 'رأي عميل فيلا الياسمين - الرياض (خزائن ملابس)',
    titleEn: 'Verified Villa Review — Al-Yasmin, Riyadh (Arabic)',
    quoteAr: '"التفصيل بالمليمتر والجودة الألمانية في التركيب فاقت توقعاتنا، والالتزام بالموعد ممتاز."',
    quoteEn: '"Millimeter precision and German CNC finishing exceeded expectations, delivered on time."',
    duration: '0:28',
    videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
    thumb: 'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?w=600&auto=format&fit=crop&q=80',
  },
  {
    id: 'review-jeddah',
    type: 'REVIEW',
    titleAr: 'رأي عميل مجلس ومطبخ - جدة (أونيكس وبلوط)',
    titleEn: 'Verified Majlis & Kitchen Review — Jeddah (Arabic)',
    quoteAr: '"خدمة التصميم 3D قبل التصنيع أعطتنا ثقة كاملة في الألوان والمساحات."',
    quoteEn: '"The 3D preview before factory cutting gave us 100% confidence in colors and sizing."',
    duration: '0:24',
    videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
    thumb: 'https://images.unsplash.com/photo-1556911220-e15b29be8c8f?w=600&auto=format&fit=crop&q=80',
  },
  {
    id: 'factory-visit',
    type: 'FACTORY',
    titleAr: 'جولة داخل مصنع ساتكو - خطوط قص Homag CNC جدة',
    titleEn: 'Jeddah Factory Visit — Homag CNC & Laser Edge Line',
    quoteAr: 'شاهد مراحل قص ألواح Egger النمساوية وتطبيق شريط الليزر Rehau 1mm قبل الشحن.',
    quoteEn: 'Watch Austrian Egger board nesting, Homag CNC cutting & Rehau 1mm laser edge-banding.',
    duration: '0:45',
    videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoy.mp4',
    thumb: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?w=600&auto=format&fit=crop&q=80',
  },
];

export const SaudiTrustSection: React.FC<SaudiTrustSectionProps> = ({
  lang = 'en',
  crNumber = '4030482910',
  vatNumber = '300000000000003',
}) => {
  const isAr = lang === 'ar';
  const [activeVideo, setActiveVideo] = useState<(typeof VIDEO_STORIES)[0] | null>(null);

  return (
    <section
      dir={isAr ? 'rtl' : 'ltr'}
      className="w-full rounded-3xl border border-stone-200 bg-white p-6 md:p-8 shadow-sm space-y-8"
    >
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-stone-100 pb-5">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black bg-emerald-50 text-emerald-700 border border-emerald-200">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>
              {isAr ? 'موثوقية وجودة معتمدة في المملكة العربية السعودية' : 'Certified Trust & Quality in Saudi Arabia'}
            </span>
          </span>
          <h2 className="text-xl md:text-2xl font-black text-stone-900 mt-2">
            {isAr
              ? 'شهادات الجودة، ضمان ١٠ سنوات، وتجارب عملائنا في المملكة'
              : 'SASO Quality, 10-Year Warranty & Real Saudi Client Reviews'}
          </h2>
        </div>

        {/* Official CR & ZATCA VAT Pill */}
        <div className="flex flex-wrap gap-2 text-xs">
          <div className="rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2">
            <span className="text-[10px] text-stone-500 block">
              {isAr ? 'السجل التجاري (CR)' : 'Commercial Reg (CR)'}
            </span>
            <strong className="font-mono text-stone-900">{crNumber}</strong>
          </div>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2">
            <span className="text-[10px] text-emerald-700 block">
              {isAr ? 'الرقم الضريبي (ZATCA VAT)' : 'ZATCA VAT Number'}
            </span>
            <strong className="font-mono text-emerald-900">{vatNumber}</strong>
          </div>
        </div>
      </div>

      {/* 1. Arabic Customer Review Videos + Factory Visit Video */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {VIDEO_STORIES.map((v) => (
          <div
            key={v.id}
            onClick={() => setActiveVideo(v)}
            className="group cursor-pointer rounded-2xl border border-stone-200 overflow-hidden bg-stone-950 text-white shadow-sm hover:shadow-lg transition"
          >
            <div className="relative aspect-video overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={v.thumb}
                alt={isAr ? v.titleAr : v.titleEn}
                className="w-full h-full object-cover opacity-80 group-hover:scale-105 transition duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
              <div className="absolute inset-0 flex items-center justify-center">
                <PlayCircle className="w-12 h-12 text-amber-400 drop-shadow-lg group-hover:scale-110 transition" />
              </div>
              <span className="absolute top-2.5 start-2.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-black/75 text-amber-300 border border-amber-400/40">
                {v.type === 'FACTORY'
                  ? isAr
                    ? '🏭 جولة المصنع'
                    : '🏭 Factory Visit'
                  : isAr
                    ? '🎥 فيديو عميل (عربي)'
                    : '🎥 Arabic Review'}
              </span>
              <span className="absolute bottom-2.5 end-2.5 px-2 py-0.5 rounded bg-black/80 text-[10px] font-mono">
                {v.duration}
              </span>
            </div>
            <div className="p-4 space-y-1.5">
              <h3 className="text-xs font-bold text-white">{isAr ? v.titleAr : v.titleEn}</h3>
              <p className="text-[11px] text-stone-300 leading-relaxed">
                {isAr ? v.quoteAr : v.quoteEn}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* 2. SASO, Quality Certificates & Clear 10-Year Warranty */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 rounded-2xl border border-stone-200 bg-stone-50 p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-black text-stone-900">
            <Award className="w-4 h-4 text-amber-600" />
            <span>
              {isAr ? 'الشهادات والاعتمادات الرسمية' : 'Official Certifications & Standards'}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-xl bg-white border border-stone-200 p-3">
              <div className="font-bold text-stone-900">SASO Certified</div>
              <div className="text-[11px] text-stone-500 mt-0.5">
                {isAr ? 'مطابق لمواصفات الهيئة السعودية' : 'Saudi Standards Compliant'}
              </div>
            </div>
            <div className="rounded-xl bg-white border border-stone-200 p-3">
              <div className="font-bold text-stone-900">ISO 9001 Quality</div>
              <div className="text-[11px] text-stone-500 mt-0.5">
                {isAr ? 'ضبط جودة خطوط CNC الألمانية' : 'German CNC QA Controlled'}
              </div>
            </div>
            <div className="rounded-xl bg-white border border-stone-200 p-3">
              <div className="font-bold text-stone-900">Egger & Blum Partner</div>
              <div className="text-[11px] text-stone-500 mt-0.5">
                {isAr ? 'خامات نمساوية أصلية ١٠٠٪' : '100% Authentic Austrian Specs'}
              </div>
            </div>
            <div className="rounded-xl bg-white border border-stone-200 p-3">
              <div className="font-bold text-stone-900">ZATCA Phase 2</div>
              <div className="text-[11px] text-stone-500 mt-0.5">
                {isAr ? 'فواتير إلكترونية معتمدة ١٥٪' : '15% VAT e-Invoicing Ready'}
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6 rounded-2xl border border-emerald-200 bg-emerald-50/50 p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-black text-emerald-950">
            <FileCheck2 className="w-4 h-4 text-emerald-700" />
            <span>
              {isAr ? 'سياسة الضمان المكتوب (SATCO Warranty)' : 'Clear Written Warranty Coverage'}
            </span>
          </div>
          <ul className="space-y-2 text-xs text-stone-700">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>
                <strong>{isAr ? 'ضمان ١٠ سنوات:' : '10-Year Structural Warranty:'}</strong>{' '}
                {isAr
                  ? 'على الهيكل الخشبي، التقطيع الهندسي، وثبات الألواح ضد الرطوبة.'
                  : 'Covers all Egger carcasses, CNC joinery, and Rehau laser edge-banding.'}
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>
                <strong>{isAr ? 'ضمان مدى الحياة على المفصلات:' : 'Lifetime Blum Hardware Guarantee:'}</strong>{' '}
                {isAr
                  ? 'استبدال مجاني لمفصلات وسكك Blum الأصلية الناعمة.'
                  : 'Free replacement on authentic Blum soft-close hinges and Tandembox runners.'}
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>
                <strong>{isAr ? 'ضمان سنتين على الإنارة:' : '2-Year LED & Electrical Warranty:'}</strong>{' '}
                {isAr
                  ? 'على بروفايلات LED، المحولات، وحساسات الحركة.'
                  : 'Covers recessed architectural LED strips, drivers, and motion sensors.'}
              </span>
            </li>
          </ul>
          <div className="pt-2 border-t border-emerald-200/70 flex items-center gap-2 text-[11px] text-emerald-900">
            <Building className="w-3.5 h-3.5 shrink-0" />
            <span>
              {isAr
                ? `مصنع وشركة ساتكو — السجل التجاري ${crNumber} | الرقم الضريبي ${vatNumber}`
                : `SATCO Smart Furniture KSA — CR: ${crNumber} | ZATCA VAT: ${vatNumber}`}
            </span>
          </div>
        </div>
      </div>

      {/* Video Story Preview Modal */}
      {activeVideo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-stone-950 border border-stone-800 rounded-3xl max-w-lg w-full overflow-hidden text-white shadow-2xl">
            <div className="relative aspect-video bg-black">
              <video
                src={activeVideo.videoUrl}
                poster={activeVideo.thumb}
                controls
                autoPlay
                playsInline
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={() => setActiveVideo(null)}
                className="absolute top-3 end-3 rounded-full bg-black/75 p-2 text-white hover:bg-black"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-2">
              <h4 className="font-bold text-sm">{isAr ? activeVideo.titleAr : activeVideo.titleEn}</h4>
              <p className="text-xs text-stone-300">{isAr ? activeVideo.quoteAr : activeVideo.quoteEn}</p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
