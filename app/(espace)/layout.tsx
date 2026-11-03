'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { BrandLockup, BrandMark } from '@/components/brand';
import { LanguageSwitcher } from '@/components/language-switcher';
import { useT } from '@/components/providers';
import { Alert, Button, Spinner } from '@/components/ui';
import { errorCode, useLogoutMutation, useSessionQuery } from '@/lib/api/api';

/** Tout l'espace connecté passe par ici : session vérifiée côté serveur avant d'afficher quoi que ce soit. */
export default function EspaceLayout({ children }: { children: ReactNode }) {
  const { t } = useT();
  const router = useRouter();
  const { data: session, error, isLoading, refetch } = useSessionQuery();
  const [logout, { isLoading: loggingOut }] = useLogoutMutation();
  const code = errorCode(error);

  useEffect(() => {
    if (code === 'UNAUTHENTICATED') router.replace('/connexion');
  }, [code, router]);

  if (isLoading || code === 'UNAUTHENTICATED') return <Spinner label={t('common.loading')} />;

  if (!session) {
    return (
      <main className="mx-auto flex max-w-md flex-col gap-3 px-4 py-10">
        <Alert>{t(code === 'BACKEND_UNAVAILABLE' ? 'errors.backendUnavailable' : code === 'NETWORK' ? 'errors.network' : 'errors.generic')}</Alert>
        <Button variant="secondary" onClick={() => refetch()}>
          {t('common.retry')}
        </Button>
      </main>
    );
  }

  const name = [session.identity.firstName, session.identity.lastName].filter(Boolean).join(' ');

  return (
    <div className="flex min-h-dvh flex-col">
      {session.mock.partnersApi && (
        <div className="bg-warning-bg px-4 py-2 text-center text-xs text-warning-ink">{t('mock.banner')}</div>
      )}
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-2">
          <Link href="/organisations" aria-label={t('app.name')} className="flex items-center gap-2">
            <BrandMark size={32} className="sm:hidden" />
            <BrandLockup size={32} className="max-sm:hidden" />
          </Link>
          <div className="flex items-center gap-2">
            <span className="hidden max-w-40 truncate text-sm text-muted sm:inline">{name}</span>
            <LanguageSwitcher />
            <Button
              variant="ghost"
              disabled={loggingOut}
              onClick={async () => {
                await logout();
                window.location.assign('/connexion');
              }}
            >
              {t('common.logout')}
            </Button>
          </div>
        </div>
      </header>
      <div className="mx-auto w-full max-w-5xl flex-1 px-4 py-4">{children}</div>
    </div>
  );
}
