'use client';

import { Download, Share } from 'lucide-react';
import { useT } from '@/components/providers';
import { promptInstall, useInstallState } from '@/lib/install-prompt';

/** Dans le menu : installer le portail sur l'écran d'accueil, sans passer par un store (§10.2). */
export function InstallApp() {
  const state = useInstallState();
  const { t } = useT();
  if (state === 'available') {
    return (
      <button type="button" onClick={() => void promptInstall()} className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-night-line bg-night-2 px-3 text-sm font-semibold text-night-ink hover:bg-white/5">
        <Download size={16} aria-hidden />{t('nav.install')}
      </button>
    );
  }
  if (state === 'ios') {
    return <p className="flex items-start gap-2 rounded-xl bg-night-2 px-3 py-2.5 text-xs text-night-muted"><Share size={14} aria-hidden className="mt-0.5 shrink-0" />{t('nav.installIos')}</p>;
  }
  return null;
}
