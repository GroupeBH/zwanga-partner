'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, type ReactNode } from 'react';
import { AppShell } from '@/components/app-shell';
import { useT } from '@/components/providers';
import { Alert, Button, Spinner } from '@/components/ui';
import { errorCode, useLogoutMutation, useSessionQuery } from '@/lib/api/api';

/** Tout l'espace connecté passe par ici : session vérifiée côté serveur avant d'afficher quoi que ce soit. */
export default function EspaceLayout({ children }: { children: ReactNode }) {
  const { t } = useT();
  const router = useRouter();
  const { data: session, error, isLoading, refetch } = useSessionQuery(undefined, { pollingInterval: 60_000, refetchOnFocus: true });
  const [logout, { isLoading: loggingOut }] = useLogoutMutation();
  const code = errorCode(error);
  const redirecting = useRef(false);

  useEffect(() => {
    if (code !== 'UNAUTHENTICATED') {
      redirecting.current = false;
      return;
    }
    if (redirecting.current) return;
    redirecting.current = true;
    router.replace('/connexion?expiree=1');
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
    <AppShell
      name={name}
      loggingOut={loggingOut}
      onLogout={async () => {
        await logout();
        window.location.assign('/connexion');
      }}
      banner={session.mock.partnersApi ? <div className="bg-warning-bg px-4 py-2 text-center text-xs text-warning-ink">{t('mock.banner')}</div> : undefined}
    >
      {children}
    </AppShell>
  );
}
