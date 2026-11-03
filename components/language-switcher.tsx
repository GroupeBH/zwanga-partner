'use client';

import { useRouter } from 'next/navigation';
import { useLocale, useT } from '@/components/providers';
import { isLocale, LOCALE_COOKIE, LOCALE_LABELS, LOCALES } from '@/lib/i18n';

export function LanguageSwitcher() {
  const locale = useLocale();
  const router = useRouter();
  const { t } = useT();
  return (
    <label className="flex items-center gap-1 text-sm">
      <span className="sr-only">{t('common.language')}</span>
      <select
        value={locale}
        onChange={(event) => {
          const next = event.target.value;
          if (!isLocale(next)) return;
          document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
          router.refresh();
        }}
        className="min-h-9 rounded-md border border-line bg-surface px-2"
      >
        {LOCALES.map((code) => (
          <option key={code} value={code}>
            {LOCALE_LABELS[code]}
          </option>
        ))}
      </select>
    </label>
  );
}
