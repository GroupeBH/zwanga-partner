'use client';

import Link from 'next/link';
import { useT } from '@/components/providers';
import { StatusBadge } from '@/components/status-badge';
import { Alert, Button, buttonClass, Card, Spinner } from '@/components/ui';
import { useMyOrganizationsQuery } from '@/lib/api/api';

export default function OrganisationsPage() {
  const { t, td } = useT();
  const { data, isLoading, isError, refetch } = useMyOrganizationsQuery();

  return (
    <main className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold">{t('orgs.title')}</h1>
        <Link href="/organisations/nouvelle" className={buttonClass('primary')}>
          {t('orgs.create')}
        </Link>
      </div>

      {isLoading && <Spinner label={t('common.loading')} />}
      {isError && (
        <div className="flex flex-col gap-2">
          <Alert>{t('errors.generic')}</Alert>
          <Button variant="secondary" onClick={() => refetch()}>
            {t('common.retry')}
          </Button>
        </div>
      )}
      {data?.items.length === 0 && (
        <Card>
          <p className="text-sm text-muted">{t('orgs.empty')}</p>
        </Card>
      )}

      <ul className="grid gap-3 sm:grid-cols-2">
        {data?.items.map((org) => (
          <li key={org.id}>
            <Card className="flex h-full flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <h2 className="font-semibold">{org.displayName}</h2>
                <StatusBadge status={org.status} />
              </div>
              <p className="text-sm text-muted">
                {org.partnerTypes.map((p) => td(`partnerType.${p.type}`)).join(' · ')}
              </p>
              <p className="text-xs text-muted">{org.roles.map((r) => td(`role.${r}`)).join(', ')}</p>
              <div className="mt-auto">
                {org.membershipStatus === 'ACTIVE' ? (
                  <Link href={`/o/${org.id}`} className={buttonClass('secondary', 'w-full')}>
                    {t('orgs.open')}
                  </Link>
                ) : (
                  <p className="text-sm text-muted">{t('orgs.invited')}</p>
                )}
              </div>
            </Card>
          </li>
        ))}
      </ul>
    </main>
  );
}
