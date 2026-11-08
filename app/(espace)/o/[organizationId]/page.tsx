'use client';

import clsx from 'clsx';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useT } from '@/components/providers';
import { StatusBadge } from '@/components/status-badge';
import { Alert, Button, Card, buttonClass } from '@/components/ui';
import {
  useCapabilitiesQuery,
  useMockActivateOrganizationMutation,
  useMyOrganizationsQuery,
  useSessionQuery,
} from '@/lib/api/api';
import { isReadOnly, LIFECYCLE_STEPS, lifecycleIndex } from '@/lib/lifecycle';
import type { MessageKey } from '@/lib/i18n';
import type { Permission } from '@/lib/domain/catalog';

const SUMMARY_CARDS: { label: MessageKey; anyOf: Permission[] }[] = [
  { label: 'dashboard.earnings', anyOf: ['earnings.read', 'fleet_earnings.read'] },
  { label: 'dashboard.referrals', anyOf: ['referrals.read'] },
  { label: 'dashboard.withdraw', anyOf: ['payouts.request'] },
];

export default function DashboardPage() {
  const { t, td } = useT();
  const { organizationId } = useParams<{ organizationId: string }>();
  const { data: session } = useSessionQuery();
  const { data: capabilities } = useCapabilitiesQuery(organizationId);
  const { data: organizations } = useMyOrganizationsQuery();
  const [activate, { isLoading: activating }] = useMockActivateOrganizationMutation();

  if (!capabilities) return null;
  const organization = organizations?.items.find((o) => o.id === organizationId);
  const status = capabilities.organizationStatus;
  const step = lifecycleIndex(status);
  const granted = new Set(capabilities.permissions);

  return (
    <main className="flex flex-col gap-4">
      <div>
        <p className="text-sm text-muted">{t('dashboard.hello', { name: session?.identity.firstName ?? '' })}</p>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-semibold">{organization?.displayName}</h1>
          <StatusBadge status={status} />
        </div>
      </div>

      {isReadOnly(status) && <Alert tone="warning">{t('dashboard.readOnly')}</Alert>}
      {status === 'REJECTED' && <Alert>{td('status.REJECTED')}</Alert>}

      {step !== null && status !== 'ACTIVE' && (
        <Card className="flex flex-col gap-4">
          <div>
            <p className="text-sm text-muted">{t('dashboard.step', { current: step + 1, total: LIFECYCLE_STEPS.length })}</p>
            <p className="mt-1 text-sm">{t('dashboard.onboardingIntro')}</p>
          </div>
          <ol className="flex flex-col gap-2">
            {LIFECYCLE_STEPS.map((name, index) => (
              <li key={name} className="flex items-center gap-3 text-sm">
                <span
                  aria-hidden
                  className={clsx(
                    'flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold',
                    index < step && 'bg-brand-700 text-white',
                    index === step && 'border-2 border-brand-500 text-brand-700',
                    index > step && 'border border-line text-muted',
                  )}
                >
                  {index < step ? '✓' : index + 1}
                </span>
                <span className={clsx(index === step ? 'font-semibold' : index > step && 'text-muted')}>
                  {td(`lifecycle.${name}`)}
                  {index === step && status === 'DOCUMENTS_REQUIRED' && ` — ${td('status.DOCUMENTS_REQUIRED')}`}
                </span>
              </li>
            ))}
          </ol>
          {session?.mock.partnersApi && (
            <Button variant="secondary" disabled={activating} onClick={() => activate(organizationId)}>
              {activating ? t('mock.activating') : t('mock.activate')}
            </Button>
          )}
        </Card>
      )}

      {status === 'ACTIVE' && capabilities.activePartnerTypes.includes('FIELD_MARKETING') ? (
        <Card className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">Votre espace terrain</h2>
          <p className="text-sm text-muted">Suivez vos conducteurs démarchés, votre objectif du mois et vos tickets.</p>
          <Link href={`/o/${organizationId}/terrain`} className={buttonClass('primary', 'w-fit')}>Ouvrir le suivi terrain</Link>
        </Card>
      ) : status === 'ACTIVE' && <p className="text-sm text-muted">{t('dashboard.activeIntro')}</p>}

      {(status === 'ACTIVE' || isReadOnly(status)) && (
        <div className="grid gap-3 sm:grid-cols-3">
          {SUMMARY_CARDS.filter((card) => card.anyOf.some((p) => granted.has(p))).map((card) => (
            <Card key={card.label}>
              <h2 className="text-sm text-muted">{t(card.label)}</h2>
              <p className="mt-2 text-2xl font-semibold">—</p>
              <p className="mt-1 text-xs text-muted">{t('dashboard.notYetAvailable')}</p>
            </Card>
          ))}
        </div>
      )}
    </main>
  );
}
