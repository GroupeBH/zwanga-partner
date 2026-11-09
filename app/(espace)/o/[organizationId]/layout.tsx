'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import type { ReactNode } from 'react';
import { useT } from '@/components/providers';
import { Alert, buttonClass, Spinner } from '@/components/ui';
import { errorCode, useCapabilitiesQuery } from '@/lib/api/api';

/** Les rubriques de l'espace sont dans la barre latérale (AppShell) ; ici on vérifie seulement l'accès. */
export default function OrganizationLayout({ children }: { children: ReactNode }) {
  const { t } = useT();
  const { organizationId } = useParams<{ organizationId: string }>();
  const { data: capabilities, error, isLoading } = useCapabilitiesQuery(organizationId);

  if (isLoading) return <Spinner label={t('common.loading')} />;
  if (!capabilities) {
    return (
      <div className="flex flex-col gap-3">
        <Alert>{t(errorCode(error) === 'ACCESS_DENIED' ? 'errors.accessDenied' : 'errors.generic')}</Alert>
        <Link href="/organisations" className={buttonClass('secondary', 'w-fit')}>
          {t('nav.switchOrg')}
        </Link>
      </div>
    );
  }
  return children;
}
