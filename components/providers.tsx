'use client';

import { setupListeners } from '@reduxjs/toolkit/query';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Provider } from 'react-redux';
import { makeStore } from '@/lib/api/store';
import { translate, translateDynamic, type Locale, type MessageKey } from '@/lib/i18n';

const LocaleContext = createContext<Locale>('fr');

export function Providers({ locale, children }: { locale: Locale; children: ReactNode }) {
  const [store] = useState(makeStore);
  // Active refetchOnFocus et refetchOnReconnect : retour au premier plan ou du réseau sur téléphone.
  useEffect(() => setupListeners(store.dispatch), [store]);
  return (
    <Provider store={store}>
      <LocaleContext.Provider value={locale}>{children}</LocaleContext.Provider>
    </Provider>
  );
}

export function useLocale(): Locale {
  return useContext(LocaleContext);
}

/** t('login.title') pour les clés connues ; td('status.' + status) pour les clés dynamiques. */
export function useT() {
  const locale = useLocale();
  return {
    t: (key: MessageKey, vars?: Record<string, string | number>) => translate(locale, key, vars),
    td: (key: string) => translateDynamic(locale, key),
  };
}
