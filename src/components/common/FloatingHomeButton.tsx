'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useLocale } from 'next-intl';
import { Home } from 'lucide-react';

export function FloatingHomeButton() {
  const pathname = usePathname();
  const locale = useLocale();

  const isHome = pathname === `/${locale}` || pathname === `/${locale}/` || pathname === '/';
  if (isHome) return null;

  const isArabic = locale === 'ar';

  return (
    <Link
      href={`/${locale}`}
      aria-label={isArabic ? 'العودة إلى الرئيسية' : 'Back to Home'}
      className={`fixed bottom-5 z-50 inline-flex items-center gap-2 rounded-full border border-stone-200 bg-stone-900/95 px-4 py-2.5 text-xs font-semibold text-white shadow-lg backdrop-blur-sm transition hover:bg-stone-800 ${
        isArabic ? 'left-5' : 'right-5'
      }`}
    >
      <Home className="h-4 w-4 text-amber-400" />
      <span>{isArabic ? 'الرئيسية' : 'Home'}</span>
    </Link>
  );
}
