'use client';

import { useRouter } from 'next/navigation';
import { useLocale, useT } from '@/components/providers';
import { isLocale, LOCALE_COOKIE, LOCALE_LABELS, LOCALES } from '@/lib/i18n';

export function LanguageSwitcher({ inverse = false }: { inverse?: boolean }) {
  const locale = useLocale();
  const router = useRouter();
  const { t } = useT();
  return (
    <label className={inverse ? 'flex flex-1 items-center text-sm' : 'flex items-center gap-1 text-sm'}>
      <span className="sr-only">{t('common.language')}</span>
      <select
        value={locale}
        onChange={(event) => {
          const next = event.target.value;
          if (!isLocale(next)) return;
          document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
          router.refresh();
        }}
        className={inverse
          ? 'min-h-9 w-full rounded-lg border border-night-line bg-night-2 px-2 text-night-ink'
          : 'min-h-9 rounded-md border border-line bg-surface px-2'}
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
