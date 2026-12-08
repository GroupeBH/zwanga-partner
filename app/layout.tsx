import type { Metadata, Viewport } from 'next';
import { cookies } from 'next/headers';
import type { ReactNode } from 'react';
import { Providers } from '@/components/providers';
import { ServiceWorkerRegistration } from '@/components/service-worker-registration';
import { DEFAULT_LOCALE, isLocale, LOCALE_COOKIE } from '@/lib/i18n';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'Zwanga Hub Partner', template: '%s · Zwanga Hub Partner' },
  description: "L'espace des partenaires Zwanga",
  applicationName: 'Zwanga Hub Partner',
  robots: { index: false, follow: false },
  icons: { icon: '/icons/favicon-48.png', apple: '/icons/icon-192.png' },
  // iPhone : écran d'accueil en plein écran, avec le nom court.
  appleWebApp: { capable: true, title: 'Zwanga Hub', statusBarStyle: 'default' },
  // Pas de liens d'appel automatiques sur des chiffres (plaques, montants, identifiants).
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: '#f34b02',
  width: 'device-width',
  initialScale: 1,
  // Contenu sous l'encoche et la barre d'accueil des téléphones : les marges utilisent env(safe-area-inset-*).
  viewportFit: 'cover',
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const stored = (await cookies()).get(LOCALE_COOKIE)?.value;
  const locale = isLocale(stored) ? stored : DEFAULT_LOCALE;
  return (
    <html lang={locale}>
      <body className="min-h-dvh antialiased">
        <Providers locale={locale}>{children}</Providers>
        <ServiceWorkerRegistration />
      </body>
    </html>
  );
}
