import {
  ArrowRight,
  Car,
  Check,
  Languages,
  Megaphone,
  ReceiptText,
  ShieldCheck,
  Smartphone,
  UsersRound,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { BrandLockup, BrandMark } from '@/components/brand';
import { LanguageSwitcher } from '@/components/language-switcher';
import { buttonClass } from '@/components/ui';
import type { MessageKey } from '@/lib/i18n';
import { getServerT } from '@/lib/i18n/server';

const JOIN_HREF = '/connexion';
const COMMUNITY_HREF = '/connexion?suite=/organisations/nouvelle';

const PARTNERS: { key: 'fleet' | 'field' | 'affiliate'; icon: LucideIcon; tint: string; soon?: boolean }[] = [
  { key: 'field', icon: Megaphone, tint: 'bg-accent-50 text-accent-800' },
  { key: 'affiliate', icon: UsersRound, tint: 'bg-lime-100 text-lime-900', soon: true },
  // Module flotte : ouvert après validation juridique du régime de transport rémunéré (§1.4).
  { key: 'fleet', icon: Car, tint: 'bg-brand-50 text-brand-800', soon: true },
];

const BENEFITS: { key: string; icon: LucideIcon }[] = [
  { key: 'mobileMoney', icon: Car },
  { key: 'currency', icon: ReceiptText },
  { key: 'transparency', icon: ShieldCheck },
  { key: 'security', icon: UsersRound },
  { key: 'phone', icon: Smartphone },
  { key: 'language', icon: Languages },
];

const STEPS = ['s1', 's2', 's3', 's4', 's5'] as const;

export default async function PresentationPage() {
  const t = await getServerT();
  const k = (key: string) => t(key as MessageKey);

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
          <Link href="/" aria-label={t('app.name')} className="shrink-0">
            {/* max-sm:hidden et non « hidden sm:… » : le lockup porte déjà inline-flex, qui l'emporterait. */}
            <BrandMark size={36} className="sm:hidden" />
            <BrandLockup size={36} className="max-sm:hidden" />
          </Link>
          <nav aria-label={t('app.name')} className="hidden items-center gap-6 text-sm font-medium md:flex">
            <a href="#partenaires" className="hover:text-brand-700">{t('landing.nav.partners')}</a>
            <a href="#fonctionnement" className="hover:text-brand-700">{t('landing.nav.how')}</a>
            <a href="#avantages" className="hover:text-brand-700">{t('landing.nav.benefits')}</a>
          </nav>
          <div className="flex items-center gap-2">
            <LanguageSwitcher />
            <Link href="/connexion" className={buttonClass('secondary')}>
              {t('landing.nav.login')}
            </Link>
          </div>
        </div>
      </header>

      <main id="contenu">
        {/* Accroche */}
        <section className="relative overflow-hidden">
          <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 size-80 rounded-full bg-brand-100 blur-3xl" />
          <div aria-hidden className="pointer-events-none absolute -bottom-32 -left-24 size-80 rounded-full bg-lime-100 blur-3xl" />
          <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 pb-16 pt-10 md:grid-cols-2 md:pt-16">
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
                <Link href={JOIN_HREF} className={buttonClass('primary', 'min-h-12 px-6 text-base')}>
                  {t('landing.hero.cta')}
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
                <Link href="/connexion" className={buttonClass('secondary', 'min-h-12 px-6 text-base')}>
                  {t('landing.hero.secondary')}
                </Link>
              </div>
              <p className="text-sm text-muted">{t('landing.hero.note')}</p>
            </div>

            {/* Aperçu : les couches reprennent celles du logo (anis, bleu, orange). */}
            <div className="relative mx-auto w-full max-w-sm" aria-hidden>
              <div className="absolute inset-0 translate-x-5 translate-y-6 -rotate-6 rounded-[2rem] bg-lime-400" />
              <div className="absolute inset-0 translate-x-2 translate-y-3 -rotate-3 rounded-[2rem] bg-accent-600" />
              <div className="relative flex flex-col gap-4 rounded-[2rem] bg-brand-500 p-5 shadow-xl">
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-brand-800">
                    {t('landing.preview.label')}
                  </span>
                  <span className="flex size-10 items-center justify-center rounded-full bg-white">
                    <BrandMark size={28} />
                  </span>
                </div>
                <div className="rounded-2xl bg-white p-4 text-ink">
                  <p className="text-sm text-muted">{t('landing.preview.earnings')}</p>
                  <p className="mt-1 text-3xl font-bold">8 / 12</p>
                  <p className="text-xs text-muted">{t('landing.preview.period')}</p>
                  <div className="mt-4 flex h-16 items-end gap-1.5">
                    {[35, 55, 40, 70, 60, 85, 100].map((h, i) => (
                      <span
                        key={i}
                        className={i === 6 ? 'flex-1 rounded-t bg-brand-500' : 'flex-1 rounded-t bg-brand-100'}
                        style={{ height: `${h}%` }}
                      />
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-white p-3 text-ink">
                    <p className="text-xs text-muted">{t('landing.preview.referrals')}</p>
                    <p className="mt-1 text-xl font-bold">
                      42 <span className="text-xs font-medium text-lime-900">· 31 {t('landing.preview.active')}</span>
                    </p>
                  </div>
                  <div className="flex items-center rounded-2xl bg-white p-3 text-xs font-semibold leading-snug text-brand-800">
                    <ShieldCheck className="mr-2 size-5 shrink-0" />
                    {t('landing.preview.withdraw')}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Catégories de partenaires (§1.2, MVP) */}
        <section id="partenaires" className="scroll-mt-20 bg-surface py-16">
          <div className="mx-auto max-w-6xl px-4">
            <div className="max-w-2xl">
              <h2 className="text-3xl font-bold tracking-tight">{t('landing.partners.title')}</h2>
              <p className="mt-3 text-muted">{t('landing.partners.intro')}</p>
            </div>
            <ul className="mt-10 grid gap-5 md:grid-cols-3">
              {PARTNERS.map(({ key, icon: Icon, tint, soon }) => (
                <li key={key} className="flex flex-col gap-4 rounded-2xl border border-line bg-canvas p-6">
                  <div className="flex items-center justify-between">
                    <span className={`flex size-12 items-center justify-center rounded-xl ${tint}`}>
                      <Icon className="size-6" aria-hidden />
                    </span>
                    {soon && (
                      <span className="rounded-full bg-warning-bg px-2.5 py-1 text-xs font-medium text-warning-ink">
                        {t('landing.partners.soon')}
                      </span>
                    )}
                  </div>
                  <h3 className="text-lg font-semibold">{k(`landing.partners.${key}.title`)}</h3>
                  <p className="text-sm text-muted">{k(`landing.partners.${key}.text`)}</p>
                  {key === 'field' && <Link href="/connexion" className="text-sm font-semibold text-brand-700 underline underline-offset-2">Accéder à mon espace agent</Link>}
                  <ul className="mt-auto flex flex-col gap-2 text-sm">
                    {['p1', 'p2', 'p3'].map((p) => (
                      <li key={p} className="flex gap-2">
                        <Check className="mt-0.5 size-4 shrink-0 text-brand-700" aria-hidden />
                        {k(`landing.partners.${key}.${p}`)}
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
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
                <Link href={COMMUNITY_HREF} className={buttonClass('primary', 'mt-6 min-h-12 px-6 text-base')}>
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
            <Link href={JOIN_HREF} className={buttonClass('primary', 'min-h-12 px-6 text-base')}>
              {t('landing.hero.cta')}
              <ArrowRight className="size-4" aria-hidden />
            </Link>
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
