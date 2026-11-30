import {
  ArrowRight,
  Building2,
  Car,
  Check,
  Coins,
  Landmark,
  Languages,
  Megaphone,
  Plane,
  ReceiptText,
  ShieldCheck,
  Smartphone,
  UsersRound,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { BrandLockup, BrandMark } from '@/components/brand';
import { LanguageSwitcher } from '@/components/language-switcher';
import { buttonClass } from '@/components/ui';
import type { MessageKey } from '@/lib/i18n';
import { getServerT } from '@/lib/i18n/server';

/** Connexion, puis création de l'espace avec l'activité déjà cochée. */
function joinHref(type?: 'FLEET_OWNER' | 'AFFILIATE'): string {
  return `/connexion?suite=${encodeURIComponent(type ? `/organisations/nouvelle?type=${type}` : '/organisations/nouvelle')}`;
}

type Profile = {
  key: 'fleet' | 'affiliate' | 'field';
  icon: LucideIcon;
  tint: string;
  href: string;
  /** Inscription en ligne, ou compte créé par Zwanga (terrain). */
  access: 'open' | 'invite';
};

// Catégories du MVP (§1.2). Les équipes terrain sont créées par Zwanga ; les autres se demandent en ligne.
const PROFILES: Profile[] = [
  { key: 'fleet', icon: Car, tint: 'bg-brand-50 text-brand-800', href: joinHref('FLEET_OWNER'), access: 'open' },
  { key: 'affiliate', icon: UsersRound, tint: 'bg-lime-100 text-lime-900', href: joinHref('AFFILIATE'), access: 'open' },
  { key: 'field', icon: Megaphone, tint: 'bg-accent-50 text-accent-800', href: '/connexion', access: 'invite' },
];

// Phases 2 et 3 (§1.2) : annoncées, pas encore ouvertes.
const NEXT: { key: 'corporate' | 'travel' | 'government'; icon: LucideIcon }[] = [
  { key: 'corporate', icon: Building2 },
  { key: 'travel', icon: Plane },
  { key: 'government', icon: Landmark },
];

const BENEFITS: { key: string; icon: LucideIcon }[] = [
  { key: 'mobileMoney', icon: Wallet },
  { key: 'currency', icon: Coins },
  { key: 'transparency', icon: ReceiptText },
  { key: 'security', icon: ShieldCheck },
  { key: 'phone', icon: Smartphone },
  { key: 'language', icon: Languages },
];

const STEPS = ['s1', 's2', 's3', 's4', 's5'] as const;

export default async function PresentationPage() {
  const t = await getServerT();
  const k = (key: string) => t(key as MessageKey);

  const chips: { href: string; label: MessageKey; icon: LucideIcon }[] = [
    { href: '#profil-fleet', label: 'landing.hero.chipFleet', icon: Car },
    { href: '#profil-affiliate', label: 'landing.hero.chipAffiliate', icon: UsersRound },
    { href: '#profil-field', label: 'landing.hero.chipField', icon: Megaphone },
  ];

  const activity: { icon: LucideIcon; tint: string; label: MessageKey; value: MessageKey }[] = [
    { icon: Car, tint: 'bg-brand-50 text-brand-800', label: 'landing.preview.vehicles', value: 'landing.preview.vehiclesValue' },
    { icon: UsersRound, tint: 'bg-lime-100 text-lime-900', label: 'landing.preview.referrals', value: 'landing.preview.referralsValue' },
    { icon: Megaphone, tint: 'bg-accent-50 text-accent-800', label: 'landing.preview.leads', value: 'landing.preview.leadsValue' },
  ];

  return (
    <>
      <a
        href="#contenu"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-4 focus:py-2"
      >
        {t('landing.skip')}
      </a>

      <header className="sticky top-0 z-40 border-b border-line/70 bg-canvas/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <Link href="/" aria-label={t('app.name')} className="flex min-h-11 shrink-0 items-center">
            {/* max-sm:hidden et non « hidden sm:… » : le lockup porte déjà inline-flex, qui l'emporterait. */}
            <BrandMark size={36} className="sm:hidden" />
            <BrandLockup size={36} className="max-sm:hidden" />
          </Link>
          <nav aria-label={t('app.name')} className="hidden items-center gap-6 text-sm font-medium lg:flex">
            <a href="#partenaires" className="hover:text-brand-700">{t('landing.nav.partners')}</a>
            <a href="#fonctionnement" className="hover:text-brand-700">{t('landing.nav.how')}</a>
            <a href="#avantages" className="hover:text-brand-700">{t('landing.nav.benefits')}</a>
          </nav>
          <div className="flex items-center gap-2">
            <LanguageSwitcher />
            <Link href="/connexion" className={buttonClass('secondary')}>
              {t('landing.nav.login')}
            </Link>
            <Link href={joinHref()} className={buttonClass('primary', 'max-sm:hidden')}>
              {t('landing.nav.join')}
            </Link>
          </div>
        </div>
      </header>

      <main id="contenu">
        {/* Accroche */}
        <section className="relative overflow-hidden">
          <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 size-80 rounded-full bg-brand-100 blur-3xl" />
          <div aria-hidden className="pointer-events-none absolute -bottom-32 -left-24 size-80 rounded-full bg-lime-100 blur-3xl" />
          <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 pb-16 pt-10 md:grid-cols-2 md:pt-16">
            <div className="flex flex-col gap-5">
              <p className="inline-flex w-fit items-center gap-2 rounded-full bg-accent-50 px-3 py-1 text-xs font-semibold text-accent-800">
                <span className="size-1.5 rounded-full bg-accent-600" aria-hidden />
                {t('landing.hero.eyebrow')}
              </p>
              <h1 className="text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">
                {t('landing.hero.title')}
              </h1>
              <p className="max-w-xl text-lg text-muted">{t('landing.hero.subtitle')}</p>
              <div className="flex flex-col gap-3 sm:flex-row">
                <Link href={joinHref()} className={buttonClass('primary', 'min-h-12 px-6 text-base')}>
                  {t('landing.hero.cta')}
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
                <Link href="/connexion" className={buttonClass('secondary', 'min-h-12 px-6 text-base')}>
                  {t('landing.hero.secondary')}
                </Link>
              </div>
              <p className="text-sm text-muted">{t('landing.hero.note')}</p>

              <div className="flex flex-col gap-2 border-t border-line pt-5">
                <p className="text-sm font-medium">{t('landing.hero.youAre')}</p>
                <ul className="flex flex-wrap gap-2">
                  {chips.map(({ href, label, icon: Icon }) => (
                    <li key={href}>
                      <a href={href} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-surface px-4 text-sm font-medium transition-colors hover:border-brand-200 hover:bg-brand-50">
                        <Icon className="size-4 text-brand-700" aria-hidden />
                        {t(label)}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Aperçu : les couches reprennent celles du logo (anis, bleu, orange). */}
            <div className="relative mx-auto w-full max-w-sm" aria-hidden>
              <div className="absolute inset-0 translate-x-5 translate-y-6 -rotate-6 rounded-[2rem] bg-lime-400" />
              <div className="absolute inset-0 translate-x-2 translate-y-3 -rotate-3 rounded-[2rem] bg-accent-600" />
              <div className="relative flex flex-col gap-3 rounded-[2rem] bg-brand-500 p-5 shadow-xl">
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-brand-800">
                    {t('landing.preview.label')}
                  </span>
                  <span className="flex size-10 items-center justify-center rounded-full bg-white">
                    <BrandMark size={28} />
                  </span>
                </div>
                <div className="rounded-2xl bg-white p-4 text-ink">
                  <p className="text-xs font-medium text-muted">{t('landing.preview.space')}</p>
                  <div className="mt-2 flex items-end justify-between gap-3">
                    <div>
                      <p className="text-sm text-muted">{t('landing.preview.earnings')}</p>
                      <p className="text-2xl font-bold tabular-nums">185 000 CDF</p>
                      <p className="text-xs text-muted">{t('landing.preview.period')}</p>
                    </div>
                    <div className="flex h-14 w-28 items-end gap-1">
                      {[35, 55, 40, 70, 60, 85, 100].map((h, i) => (
                        <span key={i} className={i === 6 ? 'flex-1 rounded-t bg-brand-500' : 'flex-1 rounded-t bg-brand-100'} style={{ height: `${h}%` }} />
                      ))}
                    </div>
                  </div>
                  <ul className="mt-4 flex flex-col divide-y divide-line">
                    {activity.map(({ icon: Icon, tint, label, value }) => (
                      <li key={label} className="flex items-center gap-3 py-2">
                        <span className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${tint}`}>
                          <Icon className="size-4" />
                        </span>
                        <span className="flex-1 text-sm">{t(label)}</span>
                        <span className="text-sm font-semibold tabular-nums">{t(value)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="flex items-center gap-2 rounded-2xl bg-white px-3 py-2.5 text-xs font-semibold text-brand-800">
                  <ShieldCheck className="size-5 shrink-0" />
                  {t('landing.preview.withdraw')}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Profils partenaires (§1.2) */}
        <section id="partenaires" className="scroll-mt-20 bg-surface py-16">
          <div className="mx-auto max-w-6xl px-4">
            <div className="max-w-2xl">
              <h2 className="text-3xl font-bold tracking-tight">{t('landing.partners.title')}</h2>
              <p className="mt-3 text-muted">{t('landing.partners.intro')}</p>
            </div>
            <ul className="mt-10 grid gap-5 md:grid-cols-3">
              {PROFILES.map(({ key, icon: Icon, tint, href, access }) => (
                <li key={key} id={`profil-${key}`} className="flex scroll-mt-24 flex-col gap-4 rounded-2xl border border-line bg-canvas p-6">
                  <div className="flex items-center justify-between gap-3">
                    <span className={`flex size-12 items-center justify-center rounded-xl ${tint}`}>
                      <Icon className="size-6" aria-hidden />
                    </span>
                    <span className={access === 'open' ? 'rounded-full bg-lime-100 px-2.5 py-1 text-xs font-medium text-lime-900' : 'rounded-full bg-surface px-2.5 py-1 text-xs font-medium text-muted ring-1 ring-line'}>
                      {t(access === 'open' ? 'landing.partners.open' : 'landing.partners.invite')}
                    </span>
                  </div>
                  <h3 className="text-lg font-semibold">{k(`landing.partners.${key}.title`)}</h3>
                  <p className="text-sm text-muted">{k(`landing.partners.${key}.text`)}</p>
                  <ul className="flex flex-col gap-2 text-sm">
                    {['p1', 'p2', 'p3'].map((p) => (
                      <li key={p} className="flex gap-2">
                        <Check className="mt-0.5 size-4 shrink-0 text-brand-700" aria-hidden />
                        {k(`landing.partners.${key}.${p}`)}
                      </li>
                    ))}
                  </ul>
                  <div className="mt-auto flex flex-col gap-2 pt-2">
                    <Link href={href} className={buttonClass(access === 'open' ? 'primary' : 'secondary', 'w-full')}>
                      {k(`landing.partners.${key}.cta`)}
                      <ArrowRight className="size-4" aria-hidden />
                    </Link>
                    {access === 'invite' && <p className="text-center text-xs text-muted">{t('landing.partners.field.note')}</p>}
                  </div>
                </li>
              ))}
            </ul>
            <p className="mt-5 flex items-center gap-2 text-sm text-muted">
              <ShieldCheck className="size-4 shrink-0 text-brand-700" aria-hidden />
              {t('landing.partners.review')}
            </p>

            <div className="mt-10 rounded-2xl border border-dashed border-line p-5 sm:p-6">
              <h3 className="text-sm font-semibold uppercase tracking-[0.12em] text-muted">{t('landing.partners.next.title')}</h3>
              <ul className="mt-4 grid gap-4 sm:grid-cols-3">
                {NEXT.map(({ key, icon: Icon }) => (
                  <li key={key} className="flex items-center gap-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-canvas text-muted">
                      <Icon className="size-5" aria-hidden />
                    </span>
                    <span>
                      <span className="block text-sm font-semibold">{k(`landing.partners.next.${key}`)}</span>
                      <span className="block text-xs text-muted">{k(`landing.partners.next.${key}Text`)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* Parcours (§3.1, §10.3) */}
        <section id="fonctionnement" className="scroll-mt-20 py-16">
          <div className="mx-auto max-w-6xl px-4">
            <h2 className="text-3xl font-bold tracking-tight">{t('landing.how.title')}</h2>
            <ol className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {STEPS.map((step, index) => (
                <li key={step} className="relative flex flex-col gap-2 rounded-2xl bg-surface p-5 shadow-sm ring-1 ring-line">
                  <span className="flex size-9 items-center justify-center rounded-full bg-brand-700 text-sm font-bold text-white">
                    {index + 1}
                  </span>
                  <h3 className="font-semibold">{k(`landing.how.${step}`)}</h3>
                  <p className="text-sm text-muted">{k(`landing.how.${step}Text`)}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Avantages (§8, §2.2, §10.2) */}
        <section id="avantages" className="scroll-mt-20 bg-surface py-16">
          <div className="mx-auto max-w-6xl px-4">
            <h2 className="text-3xl font-bold tracking-tight">{t('landing.benefits.title')}</h2>
            <ul className="mt-10 grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
              {BENEFITS.map(({ key, icon: Icon }) => (
                <li key={key} className="flex gap-4">
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-accent-50 text-accent-600">
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <div>
                    <h3 className="font-semibold">{k(`landing.benefits.${key}`)}</h3>
                    <p className="mt-1 text-sm text-muted">{k(`landing.benefits.${key}Text`)}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Communautés (§6.3) */}
        <section className="py-16">
          <div className="mx-auto max-w-6xl px-4">
            <div className="relative overflow-hidden rounded-3xl bg-lime-400 px-6 py-10 sm:px-10">
              {/* Décor réservé aux grands écrans : sur mobile il recouvrirait le texte. */}
              <div aria-hidden className="absolute -right-10 -top-10 hidden size-48 rounded-full bg-brand-500/90 lg:block" />
              <div aria-hidden className="absolute -right-4 top-24 hidden size-24 rounded-full bg-accent-600 lg:block" />
              <div className="relative max-w-xl">
                <h2 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">{t('landing.community.title')}</h2>
                <p className="mt-3 text-ink/80">{t('landing.community.text')}</p>
                <Link href={joinHref('AFFILIATE')} className={buttonClass('primary', 'mt-6 min-h-12 px-6 text-base')}>
                  {t('landing.community.cta')}
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Appel final */}
        <section className="bg-ink py-16 text-white">
          <div className="mx-auto flex max-w-3xl flex-col items-center gap-5 px-4 text-center">
            <span className="flex size-16 items-center justify-center rounded-2xl bg-white">
              <BrandMark size={44} />
            </span>
            <h2 className="text-3xl font-bold tracking-tight">{t('landing.final.title')}</h2>
            <p className="text-white/80">{t('landing.final.text')}</p>
            <div className="flex w-full flex-col justify-center gap-3 sm:w-auto sm:flex-row">
              <Link href={joinHref()} className={buttonClass('primary', 'min-h-12 px-6 text-base')}>
                {t('landing.hero.cta')}
                <ArrowRight className="size-4" aria-hidden />
              </Link>
              <Link href="/connexion" className="inline-flex min-h-12 items-center justify-center rounded-xl border border-white/30 px-6 text-base font-semibold text-white transition-colors hover:bg-white/10">
                {t('landing.nav.login')}
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line bg-surface">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
          <BrandLockup size={28} className="text-ink" />
          <p>{t('landing.footer.operator')}</p>
          <p>{t('landing.footer.rights')}</p>
        </div>
      </footer>
    </>
  );
}
