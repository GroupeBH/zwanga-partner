'use client';

import clsx from 'clsx';
import Link from 'next/link';
import { useParams, usePathname } from 'next/navigation';
import { useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react';
import {
  ArrowLeftRight, Banknote, Building2, Car, ClipboardList, FileText, FolderOpen, Gift, IdCard, IdCardLanyard, LayoutDashboard, LifeBuoy, LogOut, MapPinned, Megaphone, Menu, Route, UserPlus, Users, UsersRound, Wallet, X,
} from 'lucide-react';
import { BrandLockup, BrandMark } from '@/components/brand';
import { InstallApp } from '@/components/install-app';
import { LanguageSwitcher } from '@/components/language-switcher';
import { useT } from '@/components/providers';
import { Avatar } from '@/components/ui';
import { useCapabilitiesQuery, useMyOrganizationsQuery } from '@/lib/api/api';
import type { MessageKey } from '@/lib/i18n';
import { NAV_GROUPS, SECTIONS, visibleSections, type NavGroup, type Section } from '@/lib/navigation';
import { useAssetAccessQuery } from '@/lib/api/asset-credit';
function CreditAdminLink() {
  const {data}=useAssetAccessQuery();
  return data?.canRead ? <><Link href="/credits" className="rounded-xl px-3 py-2.5 text-sm font-semibold text-night-ink hover:bg-white/5">Crédits matériel</Link><Link href="/flottes-controle" className="rounded-xl px-3 py-2.5 text-sm font-semibold text-night-ink hover:bg-white/5">Contrôles des flottes</Link></> : null;
}

type Icon = ComponentType<{ size?: number; className?: string; 'aria-hidden'?: boolean }>;

const SECTION_ICON: Record<Section, Icon> = {
  terrain: Route, rapports: ClipboardList, zones: MapPinned, parrainage: Gift, carte: IdCardLanyard, equipe: Users,
  filleuls: UserPlus, communaute: UsersRound, campagnes: Megaphone, vehicules: Car, chauffeurs: IdCard,
  gains: Wallet, retirer: Banknote, contrats: FileText, documents: FolderOpen, membres: Users, assistance: LifeBuoy,
};

const GROUP_LABEL: Record<NavGroup, MessageKey> = {
  field: 'nav.groups.field', team: 'nav.groups.team', activity: 'nav.groups.activity',
  finance: 'nav.groups.finance', admin: 'nav.groups.admin', support: 'nav.groups.support',
};

type Item = { href: string; label: string; icon: Icon; active: boolean };

function NavLink({ item }: { item: Item }) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      aria-current={item.active ? 'page' : undefined}
      className={clsx(
        'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors',
        item.active ? 'bg-brand-700 font-semibold text-white shadow-lg shadow-black/20' : 'text-night-muted hover:bg-white/5 hover:text-night-ink',
      )}
    >
      <Icon size={18} aria-hidden />
      <span className="truncate">{item.label}</span>
    </Link>
  );
}

/** Rubriques visibles pour l'espace ouvert, partagées par la barre latérale et la barre du bas. */
function useNavModel() {
  const { t } = useT();
  const pathname = usePathname();
  const { organizationId } = useParams<{ organizationId?: string }>();
  const { data: capabilities } = useCapabilitiesQuery(organizationId ?? '', { skip: !organizationId });
  const { data: organizations } = useMyOrganizationsQuery();
  const organization = organizations?.items.find((item) => item.id === organizationId);
  const base = organizationId ? `/o/${organizationId}` : null;
  const sections = capabilities ? visibleSections(capabilities) : [];
  const item = (section: Section, label = t(SECTIONS[section].label)): Item => ({
    href: `${base}/${section}`, label, icon: SECTION_ICON[section], active: pathname.startsWith(`${base}/${section}`),
  });
  const home: Item = base
    ? { href: base, label: t('nav.dashboard'), icon: LayoutDashboard, active: pathname === base }
    : { href: '/organisations', label: t('nav.spaces'), icon: LayoutDashboard, active: pathname.startsWith('/organisations') };
  const groups = NAV_GROUPS.map((group) => ({ group, items: sections.filter((section) => SECTIONS[section].group === group).map((section) => item(section)) }))
    .filter((entry) => entry.items.length);
  // Barre du bas (téléphone) : les rubriques du quotidien d'abord, libellés courts.
  const primary = [...PRIMARY_ORDER.filter((section) => sections.includes(section)), ...sections.filter((section) => !PRIMARY_ORDER.includes(section))]
    .slice(0, 3).map((section) => item(section, SHORT_LABEL[section] ? t(SHORT_LABEL[section]!) : undefined));
  return { base, organization, home, groups, primary };
}

const PRIMARY_ORDER: Section[] = ['terrain', 'rapports', 'equipe', 'filleuls', 'vehicules', 'chauffeurs', 'gains', 'assistance'];
const SHORT_LABEL: Partial<Record<Section, MessageKey>> = { terrain: 'nav.short.terrain', rapports: 'nav.short.rapports', equipe: 'nav.short.equipe', chauffeurs: 'nav.short.chauffeurs' };

/** Contenu de la barre latérale : espace courant, rubriques autorisées, compte. */
function SidebarContent({ name, onLogout, loggingOut }: { name: string; onLogout: () => void; loggingOut: boolean }) {
  const { t, td } = useT();
  const { organization, home, groups } = useNavModel();

  return (
    <div className="flex h-full flex-col gap-5 overflow-y-auto px-4 py-5">
      <Link href="/organisations" className="px-2" aria-label={t('app.name')}><BrandLockup size={30} inverse /></Link>
      <CreditAdminLink />

      {organization ? (
        <div className="rounded-2xl border border-night-line bg-night-2 p-3">
          <p className="text-xs text-night-muted">{t('nav.workspace')}</p>
          <div className="mt-1 flex items-center gap-2.5">
            <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-700 text-white"><Building2 size={18} /></span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-night-ink">{organization.displayName}</p>
              <p className="truncate text-xs text-night-muted">{organization.partnerTypes.map((type) => td(`partnerType.${type.type}`)).join(' · ')}</p>
            </div>
          </div>
          <Link href="/organisations" className="mt-3 flex items-center gap-2 rounded-lg px-1 text-xs font-medium text-night-muted hover:text-night-ink">
            <ArrowLeftRight size={14} aria-hidden />{t('nav.switchOrg')}
          </Link>
        </div>
      ) : null}

      <nav aria-label={t('app.name')} className="flex flex-col gap-5">
        <ul className="flex flex-col gap-1"><li><NavLink item={home} /></li></ul>
        {groups.map(({ group, items }) => (
          <div key={group}>
            <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-night-muted/80">{t(GROUP_LABEL[group])}</p>
            <ul className="flex flex-col gap-1">{items.map((item) => <li key={item.href}><NavLink item={item} /></li>)}</ul>
          </div>
        ))}
      </nav>

      <div className="mt-auto flex flex-col gap-3 border-t border-night-line pt-4">
        <InstallApp />
        <LanguageSwitcher inverse />
        <div className="flex items-center gap-3 rounded-2xl bg-night-2 p-2.5">
          <Avatar name={name} className="bg-brand-700 text-white" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-night-ink">{name || t('nav.account')}</p>
            <p className="truncate text-xs text-night-muted">{t('nav.account')}</p>
          </div>
          <button type="button" onClick={onLogout} disabled={loggingOut} title={t('common.logout')} aria-label={t('common.logout')}
            className="flex size-9 items-center justify-center rounded-xl text-night-muted hover:bg-white/5 hover:text-night-ink disabled:opacity-50">
            <LogOut size={18} aria-hidden />
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Coquille des espaces connectés : barre latérale sombre fixe sur grand écran,
 * tiroir sur mobile, contenu sur fond clair.
 */
export function AppShell({ name, banner, onLogout, loggingOut, children }: { name: string; banner?: ReactNode; onLogout: () => void; loggingOut: boolean; children: ReactNode }) {
  const { t } = useT();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);

  // Une navigation referme le tiroir.
  useEffect(() => { setOpen(false); }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    const button = menuButton.current;
    return () => { document.body.style.overflow = previous; window.removeEventListener('keydown', onKey); button?.focus(); };
  }, [open]);

  const nav = useNavModel();
  const content = <SidebarContent name={name} onLogout={onLogout} loggingOut={loggingOut} />;

  return (
    <div className="min-h-dvh bg-canvas">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-72 bg-night lg:block">{content}</aside>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label={t('nav.menu')}>
          <button type="button" aria-label={t('nav.closeMenu')} className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-[min(20rem,85vw)] bg-night shadow-2xl">
            <button type="button" onClick={() => setOpen(false)} aria-label={t('nav.closeMenu')} className="absolute right-3 top-4 z-10 flex size-9 items-center justify-center rounded-xl text-night-muted hover:bg-white/5 hover:text-night-ink">
              <X size={20} aria-hidden />
            </button>
            {content}
          </aside>
        </div>
      )}

      {/* Hauteur de l'en-tête et de la barre du bas sur téléphone : les barres collantes des pages se placent entre les deux. */}
      <div className={clsx('flex min-h-dvh flex-col lg:pl-72', '[--zp-top-bar:calc(max(0.625rem,env(safe-area-inset-top))+3.375rem+1px)] lg:[--zp-top-bar:0px]',
        nav.base ? '[--zp-bottom-bar:calc(4rem+1px+env(safe-area-inset-bottom))] lg:[--zp-bottom-bar:0px]' : '[--zp-bottom-bar:0px]')}>
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-line bg-surface/90 px-4 pb-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] backdrop-blur lg:hidden">
          <Link href="/organisations" aria-label={t('app.name')} className="-m-1.5 flex size-11 shrink-0 items-center justify-center"><BrandMark size={30} /></Link>
          <p className="min-w-0 flex-1 truncate font-semibold">{nav.organization?.displayName ?? 'Zwanga'}</p>
          {!nav.base && (
            <button ref={menuButton} type="button" onClick={() => setOpen(true)} aria-expanded={open} className="flex min-h-11 items-center gap-2 rounded-xl border border-line px-3 text-sm font-medium">
              <Menu size={18} aria-hidden />{t('nav.menu')}
            </button>
          )}
        </header>
        {banner}
        <div className={clsx('mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-8', nav.base && 'pb-[calc(6rem+env(safe-area-inset-bottom))] lg:pb-8')}>{children}</div>
      </div>

      {nav.base && (
        <nav aria-label={t('nav.menu')} className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_16px_rgb(31_26_23/0.06)] backdrop-blur lg:hidden">
          <ul className="mx-auto grid max-w-lg grid-cols-5">
            {[nav.home, ...nav.primary].map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link href={item.href} aria-current={item.active ? 'page' : undefined} className={clsx('flex min-h-16 flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium', item.active ? 'text-brand-700' : 'text-muted')}>
                    <span className={clsx('flex h-7 w-12 items-center justify-center rounded-full transition-colors', item.active && 'bg-brand-50')}><Icon size={20} aria-hidden /></span>
                    <span className="max-w-full truncate">{item.label}</span>
                  </Link>
                </li>
              );
            })}
            <li className="col-start-5">
              <button ref={menuButton} type="button" onClick={() => setOpen(true)} aria-expanded={open} aria-haspopup="dialog" className="flex min-h-16 w-full flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium text-muted">
                <span className="flex h-7 w-12 items-center justify-center rounded-full"><Menu size={20} aria-hidden /></span>
                {t('nav.short.more')}
              </button>
            </li>
          </ul>
        </nav>
      )}
    </div>
  );
}
