'use client';

import clsx from 'clsx';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowUpRight, Banknote, Check, ClipboardList, MapPinned, Route, UserPlus, Users, Wallet, type LucideIcon } from 'lucide-react';
import { useT } from '@/components/providers';
import { StatusBadge } from '@/components/status-badge';
import { Alert, Button, Card, PageHeader } from '@/components/ui';
import {
  useCapabilitiesQuery,
  useMockActivateOrganizationMutation,
  useMyOrganizationsQuery,
  useSessionQuery,
} from '@/lib/api/api';
import { isReadOnly, LIFECYCLE_STEPS, lifecycleIndex } from '@/lib/lifecycle';
import type { MessageKey } from '@/lib/i18n';
import type { Permission } from '@/lib/domain/catalog';
import { canOpen, isRegistryFleet, type Section } from '@/lib/navigation';
import { RegistryDashboard } from '@/components/registry-dashboard';
import { FieldPerformanceDashboard } from '@/components/field-performance';

const SUMMARY_CARDS: { label: MessageKey; anyOf: Permission[]; icon: LucideIcon }[] = [
  { label: 'dashboard.earnings', anyOf: ['earnings.read'], icon: Wallet },
  { label: 'dashboard.referrals', anyOf: ['referrals.read'], icon: UserPlus },
  { label: 'dashboard.withdraw', anyOf: ['payouts.request'], icon: Banknote },
];

const FIELD_SHORTCUTS: { section: Section; title: string; text: string; icon: LucideIcon }[] = [
  { section: 'terrain', title: 'Mes filleuls', text: 'Vos filleuls conducteurs, leurs trajets et vos gains.', icon: Route },
  { section: 'rapports', title: 'Rapport du jour', text: 'Déclarez vos contacts et vos difficultés.', icon: ClipboardList },
  { section: 'equipe', title: 'Mon équipe', text: 'Objectif collectif et performance des membres.', icon: Users },
  { section: 'zones', title: 'Zones affectées', text: 'Les quartiers qui vous sont confiés.', icon: MapPinned },
];

export default function DashboardPage() {
  const { t, td } = useT();
  const { organizationId } = useParams<{ organizationId: string }>();
  const { data: session } = useSessionQuery();
  const { data: capabilities } = useCapabilitiesQuery(organizationId, { pollingInterval: 60_000, refetchOnFocus: true });
  const { data: organizations } = useMyOrganizationsQuery(undefined, { pollingInterval: 60_000, refetchOnFocus: true });
  const [activate, { isLoading: activating }] = useMockActivateOrganizationMutation();

  if (!capabilities) return null;
  const organization = organizations?.items.find((o) => o.id === organizationId);
  const status = capabilities.organizationStatus;
  const step = lifecycleIndex(status);
  const granted = new Set(capabilities.permissions);
  const field = status === 'ACTIVE' && capabilities.activePartnerTypes.includes('FIELD_MARKETING');
  const fieldAgent = field && capabilities.roles.some(role => role === 'FIELD_AGENT' || role === 'FIELD_SUPERVISOR');
  const shortcuts = FIELD_SHORTCUTS.filter((shortcut) => canOpen(shortcut.section, capabilities));
  const fleet = canOpen('vehicules', capabilities);
  const summary = SUMMARY_CARDS.filter((card) => card.anyOf.some((p) => granted.has(p)));

  return (
    <main className="flex flex-col gap-6">
      <PageHeader
        eyebrow={t('dashboard.hello', { name: session?.identity.firstName ?? '' })}
        title={<span className="inline-flex flex-wrap items-center gap-3">{organization?.displayName}<StatusBadge status={status} /></span>}
        description={organization ? organization.partnerTypes.map((type) => td(`partnerType.${type.type}`)).join(' · ') : undefined}
      />

      {isReadOnly(status) && <Alert tone="warning">{t('dashboard.readOnly')}</Alert>}
      {status === 'REJECTED' && <Alert>{td('status.REJECTED')}</Alert>}

      {step !== null && status !== 'ACTIVE' && (
        <Card className="flex flex-col gap-6 sm:p-6">
          <div>
            <p className="text-sm font-medium text-brand-700">{t('dashboard.step', { current: step + 1, total: LIFECYCLE_STEPS.length })}</p>
            <p className="mt-1 text-sm text-muted">{t('dashboard.onboardingIntro')}</p>
          </div>
          <ol className="grid gap-4 sm:grid-cols-[repeat(auto-fit,minmax(0,1fr))]">
            {LIFECYCLE_STEPS.map((name, index) => (
              <li key={name} className="relative flex items-center gap-3 sm:flex-col sm:items-start sm:gap-2">
                {index < LIFECYCLE_STEPS.length - 1 && <span aria-hidden className={clsx('absolute left-8 top-4 hidden h-0.5 w-[calc(100%-2rem)] sm:block', index < step ? 'bg-brand-700' : 'bg-line')} />}
                <span aria-hidden className={clsx(
                  'relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold ring-4 ring-surface',
                  index < step && 'bg-brand-700 text-white',
                  index === step && 'bg-brand-50 text-brand-700 outline-2 outline-brand-600',
                  index > step && 'bg-canvas text-muted',
                )}>
                  {index < step ? <Check size={15} /> : index + 1}
                </span>
                <span className={clsx('text-sm', index === step ? 'font-semibold' : index > step && 'text-muted')}>
                  {td(`lifecycle.${name}`)}
                  {index === step && status === 'DOCUMENTS_REQUIRED' && <span className="block text-xs font-normal text-muted">{td('status.DOCUMENTS_REQUIRED')}</span>}
                </span>
              </li>
            ))}
          </ol>
          {session?.mock.partnersApi && (
            <Button variant="secondary" className="w-fit" disabled={activating} onClick={() => activate(organizationId)}>
              {activating ? t('mock.activating') : t('mock.activate')}
            </Button>
          )}
        </Card>
      )}

      {fieldAgent && <FieldPerformanceDashboard key={organizationId} organizationId={organizationId} />}
      {field && shortcuts.length > 0 && (
        <section aria-labelledby="field-shortcuts" className="relative overflow-hidden rounded-3xl bg-night p-6 text-night-ink sm:p-8">
          <div aria-hidden className="pointer-events-none absolute -right-20 -top-24 size-72 rounded-full bg-brand-600/30 blur-3xl" />
          <div className="relative">
            <h2 id="field-shortcuts" className="text-xl font-semibold">Votre espace terrain</h2>
            <p className="mt-1 text-sm text-night-muted">Accédez directement à ce dont vous avez besoin sur le terrain aujourd’hui.</p>
            <ul className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {shortcuts.map(({ section, title, text, icon: Icon }) => (
                <li key={section}>
                  <Link href={`/o/${organizationId}/${section}`} className="group flex h-full flex-col gap-3 rounded-2xl border border-white/10 bg-white/5 p-4 transition-colors hover:border-brand-500/60 hover:bg-white/10">
                    <span className="flex items-center justify-between">
                      <span className="flex size-10 items-center justify-center rounded-xl bg-brand-700 text-white"><Icon size={19} aria-hidden /></span>
                      <ArrowUpRight size={18} aria-hidden className="text-night-muted transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-night-ink" />
                    </span>
                    <span className="font-semibold">{title}</span>
                    <span className="text-sm text-night-muted">{text}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
      {fleet && isRegistryFleet(capabilities) && <RegistryDashboard organizationId={organizationId} capabilities={capabilities} />}
      {status === 'ACTIVE' && !field && !fleet && <p className="text-sm text-muted">{t('dashboard.activeIntro')}</p>}

      {!field && (status === 'ACTIVE' || isReadOnly(status)) && summary.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-3">
          {summary.map(({ label, icon: Icon }) => (
            <Card key={label} className="flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <h2 className="text-sm text-muted">{t(label)}</h2>
                <span aria-hidden className="flex size-9 items-center justify-center rounded-xl bg-brand-50 text-brand-700"><Icon size={18} /></span>
              </div>
              <p className="text-3xl font-semibold tracking-tight">—</p>
              <p className="text-xs text-muted">{t('dashboard.notYetAvailable')}</p>
            </Card>
          ))}
        </div>
      )}
    </main>
  );
}
