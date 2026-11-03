'use client';

import clsx from 'clsx';
import Link from 'next/link';
import { useParams, usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { useT } from '@/components/providers';
import { Alert, buttonClass, Spinner } from '@/components/ui';
import { errorCode, useCapabilitiesQuery } from '@/lib/api/api';
import { SECTIONS, visibleSections } from '@/lib/navigation';

export default function OrganizationLayout({ children }: { children: ReactNode }) {
  const { t } = useT();
  const { organizationId } = useParams<{ organizationId: string }>();
  const pathname = usePathname();
  const { data: capabilities, error, isLoading } = useCapabilitiesQuery(organizationId);

  if (isLoading) return <Spinner label={t('common.loading')} />;
  if (!capabilities) {
    return (
      <div className="flex flex-col gap-3">
        <Alert>{t(errorCode(error) === 'ACCESS_DENIED' ? 'errors.accessDenied' : 'errors.generic')}</Alert>
        <Link href="/organisations" className={buttonClass('secondary')}>
          {t('nav.switchOrg')}
        </Link>
      </div>
    );
  }

  const base = `/o/${organizationId}`;
  const items = [
    { href: base, label: t('nav.dashboard') },
    ...visibleSections(capabilities).map((section) => ({ href: `${base}/${section}`, label: t(SECTIONS[section].label) })),
  ];

  return (
    <div className="flex flex-col gap-4 md:flex-row md:items-start">
      <nav aria-label={t('app.name')} className="-mx-4 overflow-x-auto px-4 md:mx-0 md:w-52 md:shrink-0 md:px-0">
        <ul className="flex gap-1 md:flex-col">
          {items.map((item) => {
            const active = item.href === base ? pathname === base : pathname.startsWith(item.href);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={clsx(
                    'block whitespace-nowrap rounded-lg px-3 py-2 text-sm',
                    active ? 'bg-brand-700 font-semibold text-white' : 'text-ink hover:bg-brand-50',
                  )}
                >
                  {item.label}
                </Link>
              </li>
            );
          })}
          <li className="md:mt-2 md:border-t md:border-line md:pt-2">
            <Link href="/organisations" className="block whitespace-nowrap rounded-lg px-3 py-2 text-sm text-muted hover:bg-brand-50">
              {t('nav.switchOrg')}
            </Link>
          </li>
        </ul>
      </nav>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
