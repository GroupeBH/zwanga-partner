'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { useT } from '@/components/providers';
import { StatusBadge } from '@/components/status-badge';
import { ArrowRight, Building2, Plus } from 'lucide-react';
import { Alert, Button, buttonClass, Card, initials, PageHeader, Spinner } from '@/components/ui';
import { useMyOrganizationsQuery } from '@/lib/api/api';
import { fieldLandingPath, isFieldOnlyAccount } from '@/lib/field-routing';

export default function OrganisationsPage() {
  const { t, td } = useT();
  const router = useRouter();
  const { data, isLoading, isError, refetch } = useMyOrganizationsQuery(undefined, { pollingInterval: 60_000, refetchOnFocus: true });
  const fieldOnly = isFieldOnlyAccount(data?.items ?? []);
  const fieldPath = fieldOnly && data?.items.length === 1 ? fieldLandingPath(data.items) : null;
  const redirectingTo = useRef<string | null>(null);

  useEffect(() => {
    if (!fieldPath) {
      redirectingTo.current = null;
      return;
    }
    if (redirectingTo.current === fieldPath) return;
    redirectingTo.current = fieldPath;
    router.replace(fieldPath);
  }, [fieldPath, router]);

  if (fieldPath) return <Spinner label={t('common.loading')} />;

  return (
    <main className="flex flex-col gap-6">
      <PageHeader
        title={t('orgs.title')}
        description="Choisissez l’espace dans lequel vous voulez travailler."
        action={data && !fieldOnly && <Link href="/organisations/nouvelle" className={buttonClass('primary')}><Plus size={18} aria-hidden />{t('orgs.create')}</Link>}
      />

      {isLoading && <Spinner label={t('common.loading')} />}
      {isError && (
        <div className="flex flex-col gap-2">
          <Alert>{t('errors.generic')}</Alert>
          <Button variant="secondary" className="w-fit" onClick={() => refetch()}>
            {t('common.retry')}
          </Button>
        </div>
      )}
      {data?.items.length === 0 && (
        <Card className="flex flex-col items-center gap-2 border-dashed py-10 text-center">
          <span aria-hidden className="flex size-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-700"><Building2 size={22} /></span>
          <p className="font-medium">{t('orgs.empty')}</p>
          <p className="max-w-md text-sm text-muted">Si Zwanga vous a ajouté comme agent terrain, demandez à l’administrateur de vérifier que l’affectation correspond bien au compte connecté.</p>
        </Card>
      )}

      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {data?.items.map((org) => (
          <li key={org.id}>
            <Card className="flex h-full flex-col gap-4 transition-shadow hover:shadow-md">
              <div className="flex items-start gap-3">
                <span aria-hidden className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-night text-sm font-semibold text-night-ink">{initials(org.displayName)}</span>
                <div className="min-w-0 flex-1">
                  <h2 className="truncate font-semibold">{org.displayName}</h2>
                  <p className="truncate text-sm text-muted">{org.partnerTypes.map((p) => td(`partnerType.${p.type}`)).join(' · ')}</p>
                </div>
                <StatusBadge status={org.status} />
              </div>
              <p className="text-xs text-muted">{org.roles.map((r) => td(`role.${r}`)).join(', ')}</p>
              <div className="mt-auto">
                {org.membershipStatus === 'ACTIVE' ? (
                  <Link href={fieldLandingPath([org]) ?? `/o/${org.id}`} className={buttonClass('secondary', 'w-full justify-between')}>
                    {t('orgs.open')}<ArrowRight size={18} aria-hidden />
                  </Link>
                ) : (
                  <p className="rounded-xl bg-canvas px-3 py-2 text-sm text-muted">{t('orgs.invited')}</p>
                )}
              </div>
            </Card>
          </li>
        ))}
      </ul>
    </main>
  );
}
