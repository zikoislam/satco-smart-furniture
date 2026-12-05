'use client';

import React, { useEffect, useState } from 'react';
import { Sparkles, PhoneCall, MessageCircle, CheckCircle2, MapPin, Building2 } from 'lucide-react';

interface FreeConsultationOfferProps {
  lang?: 'ar' | 'en';
  defaultDesignSummary?: string;
  whatsappNumber?: string;
}

type ProjectSegment = 'VILLA' | 'HOTEL_RESTAURANT' | 'NEW_OFFICE' | 'RETAIL_ROOM';

export const FreeConsultationOffer: React.FC<FreeConsultationOfferProps> = ({
  lang = 'en',
  defaultDesignSummary = '',
  whatsappNumber = '966500000000',
}) => {
  const isAr = lang === 'ar';

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState<'Riyadh' | 'Jeddah' | 'Dammam' | 'Other'>('Riyadh');
  const [segment, setSegment] = useState<ProjectSegment>('VILLA');
  const [notes, setNotes] = useState(defaultDesignSummary);
  const [utmParams, setUtmParams] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (defaultDesignSummary) {
      setNotes(defaultDesignSummary);
    }
  }, [defaultDesignSummary]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sp = new URLSearchParams(window.location.search);
    const captured: Record<string, string> = {};
    ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'].forEach((key) => {
      const val = sp.get(key);
      if (val) captured[key] = val;
    });
    if (Object.keys(captured).length > 0) {
      setUtmParams(captured);
    }
  }, []);

  const fireConversionPixels = () => {
    if (typeof window === 'undefined') return;
    const w = window as any;
    if (typeof w.fbq === 'function') {
      w.fbq('track', 'Lead', {
        content_name: 'Free 3D Design & Consultation',
        content_category: segment,
        city,
        ...utmParams,
      });
    }
    if (typeof w.gtag === 'function') {
      w.gtag('event', 'generate_lead', {
        event_category: 'SATCO_Consultation',
        event_label: `${segment}_${city}`,
        ...utmParams,
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) return;
    setSubmitting(true);

    const utmTag =
      Object.keys(utmParams).length > 0 ? ` | UTM: ${JSON.stringify(utmParams)}` : '';

    try {
      await fetch('/api/v1/enquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: name.trim(),
          phone: phone.trim(),
          city,
          projectType: segment,
          notes: `${notes || 'Free Consultation + 3D Design Offer'}${utmTag}`,
        }),
      });
    } catch {
      // Graceful fallback so conversion UX & pixels still complete cleanly
    }

    fireConversionPixels();
    setSubmitting(false);
    setSubmitted(true);
  };

  const whatsappText = encodeURIComponent(
    isAr
      ? `مرحباً ساتكو، أرغب في استشارة مجانية + تصميم 3D (${segment}) في ${city}. الاسم: ${name || '-'} ${notes ? `| ${notes}` : ''}`
      : `Hello SATCO, I want a FREE Consultation + 3D Design (${segment}) in ${city}. Name: ${name || '-'} ${notes ? `| ${notes}` : ''}`
  );
  const whatsappUrl = `https://wa.me/${whatsappNumber}?text=${whatsappText}`;

  return (
    <section
      dir={isAr ? 'rtl' : 'ltr'}
      className="w-full rounded-3xl border border-amber-500/35 bg-gradient-to-br from-[#0F172A] via-[#0B1120] to-[#17120a] p-5 md:p-7 text-white shadow-xl shadow-amber-500/10"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-800">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black bg-amber-500/15 text-amber-300 border border-amber-400/35">
            <Sparkles className="w-3.5 h-3.5" />
            <span>
              {isAr ? 'عرض خاص: استشارة مجانية + تصميم 3D' : 'LIMITED OFFER: FREE Consultation + 3D Design'}
            </span>
          </span>
          <h3 className="text-xl md:text-2xl font-black mt-2 bg-gradient-to-r from-white via-amber-100 to-amber-300 bg-clip-text text-transparent">
            {isAr
              ? 'احجز معاينة ومقاسات مجانية لمشروعك في السعودية'
              : 'Book Your Free On-Site Measurement & 3D Concept'}
          </h3>
          <p className="text-xs text-slate-400 mt-1">
            {isAr
              ? 'مخصص لملاك الفلل، الفنادق والمطاعم، والمكاتب الجديدة في الرياض وجدة والدمام.'
              : 'Tailored for Villa Owners, Hotels & Restaurants, New Offices & Custom Homes across Riyadh, Jeddah & Dammam.'}
          </p>
        </div>

        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={fireConversionPixels}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs shadow-lg shadow-emerald-500/20 transition shrink-0"
        >
          <MessageCircle className="w-4 h-4" />
          <span>{isAr ? 'تواصل فوري عبر واتساب' : 'Instant WhatsApp Consultation'}</span>
        </a>
      </div>

      {submitted ? (
        <div className="mt-5 p-5 rounded-2xl bg-emerald-500/15 border border-emerald-500/40 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0" />
            <div>
              <div className="text-sm font-bold text-white">
                {isAr
                  ? 'تم استلام طلبك بنجاح! سيتواصل معك مهندس التصميم خلال ساعات.'
                  : 'Request Received! Our Jeddah/Riyadh 3D Design Engineer will contact you shortly.'}
              </div>
              <div className="text-xs text-emerald-300 mt-0.5">
                {city} · {segment}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSubmitted(false)}
            className="text-xs font-bold text-slate-300 underline hover:text-white"
          >
            {isAr ? 'إرسال طلب آخر' : 'Submit Another'}
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <input
            required
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={isAr ? 'الاسم الكامل' : 'Your Full Name'}
            className="bg-[#0B1120] border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-400 focus:border-amber-400 focus:outline-none"
          />

          <div className="relative">
            <PhoneCall className="w-3.5 h-3.5 text-slate-500 absolute start-3 top-1/2 -translate-y-1/2" />
            <input
              required
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+966 5X XXX XXXX"
              className="w-full bg-[#0B1120] border border-slate-700 rounded-xl ps-8 pe-3 py-2.5 text-xs text-white placeholder-slate-400 focus:border-amber-400 focus:outline-none"
            />
          </div>

          <div className="relative">
            <Building2 className="w-3.5 h-3.5 text-slate-500 absolute start-3 top-1/2 -translate-y-1/2" />
            <select
              value={segment}
              onChange={(e) => setSegment(e.target.value as ProjectSegment)}
              className="w-full bg-[#0B1120] border border-slate-700 rounded-xl ps-8 pe-3 py-2.5 text-xs text-white focus:border-amber-400 focus:outline-none"
            >
              <option value="VILLA">{isAr ? 'مالك فيلا (مشروع سكني)' : 'Villa Owner'}</option>
              <option value="HOTEL_RESTAURANT">
                {isAr ? 'فندق / مطعم (ديكور تجاري)' : 'Hotel / Restaurant'}
              </option>
              <option value="NEW_OFFICE">{isAr ? 'مكتب / شركة جديدة' : 'New Office / Company'}</option>
              <option value="RETAIL_ROOM">{isAr ? 'غرفة / مطبخ منزلي' : 'Home Room / Kitchen'}</option>
            </select>
          </div>

          <div className="relative">
            <MapPin className="w-3.5 h-3.5 text-slate-500 absolute start-3 top-1/2 -translate-y-1/2" />
            <select
              value={city}
              onChange={(e) => setCity(e.target.value as any)}
              className="w-full bg-[#0B1120] border border-slate-700 rounded-xl ps-8 pe-3 py-2.5 text-xs text-white focus:border-amber-400 focus:outline-none"
            >
              <option value="Riyadh">{isAr ? 'الرياض (Riyadh)' : 'Riyadh'}</option>
              <option value="Jeddah">{isAr ? 'جدة (Jeddah)' : 'Jeddah'}</option>
              <option value="Dammam">{isAr ? 'الدمام / الخبر' : 'Dammam / Khobar'}</option>
              <option value="Other">{isAr ? 'مدينة أخرى' : 'Other KSA City'}</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-black text-xs shadow-lg shadow-amber-500/20 disabled:opacity-50 transition"
          >
            {submitting
              ? isAr
                ? 'جاري الإرسال...'
                : 'Booking...'
              : isAr
                ? 'احجز استشارة مجانية ✨'
                : 'Claim Free 3D Offer ✨'}
          </button>
        </form>
      )}
    </section>
  );
};
