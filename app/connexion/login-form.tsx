'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { BrandLockup } from '@/components/brand';
import { useState, type FormEvent } from 'react';
import { LanguageSwitcher } from '@/components/language-switcher';
import { useT } from '@/components/providers';
import { Alert, Button, Card, TextField } from '@/components/ui';
import { errorCode, useLoginMutation } from '@/lib/api/api';
import { isAuthPhoneValid, isPinValid } from '@/lib/auth/phone';
import { safeNextPath } from '@/lib/auth/redirect';
import type { MessageKey } from '@/lib/i18n';

const ERROR_MESSAGES: Record<string, MessageKey> = {
  INVALID_CREDENTIALS: 'errors.invalidCredentials',
  TOO_MANY_ATTEMPTS: 'errors.tooManyAttempts',
  BACKEND_UNAVAILABLE: 'errors.backendUnavailable',
  NETWORK: 'errors.network',
  VALIDATION_FAILED: 'errors.invalidCredentials',
};

export function LoginForm() {
  const { t } = useT();
  const router = useRouter();
  const searchParams = useSearchParams();
  const expired = searchParams.get('expiree') === '1';
  const next = safeNextPath(searchParams.get('suite'));
  const [login, { isLoading, error }] = useLoginMutation();
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');
  const [touched, setTouched] = useState(false);

  const phoneError = touched && !isAuthPhoneValid(phone) ? t('login.phoneInvalid') : null;
  const pinError = touched && !isPinValid(pin) ? t('login.pinInvalid') : null;
  const code = errorCode(error);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setTouched(true);
    if (!isAuthPhoneValid(phone) || !isPinValid(pin)) return;
    const result = await login({ phone: phone.trim(), pin });
    if ('data' in result && result.data) router.replace(next === '/organisations' ? result.data.nextPath : next);
    else setPin('');
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 px-4 py-8">
      <header className="flex items-center justify-between">
        <Link href="/" aria-label={t('app.name')}>
          <BrandLockup size={36} className="text-lg" />
        </Link>
        <LanguageSwitcher />
      </header>

      <Card className="flex flex-col gap-4 p-5">
        <div>
          <h1 className="text-xl font-semibold">{t('login.title')}</h1>
          <p className="mt-1 text-sm text-muted">{t('login.subtitle')}</p>
        </div>

        {expired && !code && <Alert tone="warning">{t('errors.sessionExpired')}</Alert>}
        {code && <Alert>{t(ERROR_MESSAGES[code] ?? 'errors.generic')}</Alert>}

        <form onSubmit={submit} noValidate className="flex flex-col gap-4">
          <TextField
            label={t('login.phone')}
            hint={t('login.phoneHint')}
            error={phoneError}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            required
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
          />
          <TextField
            label={t('login.pin')}
            error={pinError}
            type="password"
            inputMode="numeric"
            autoComplete="current-password"
            maxLength={4}
            pattern="[0-9]{4}"
            required
            value={pin}
            onChange={(event) => setPin(event.target.value.replace(/\D/g, '').slice(0, 4))}
          />
          <Button type="submit" disabled={isLoading}>
            {isLoading ? t('login.submitting') : t('login.submit')}
          </Button>
        </form>

        <p className="text-xs text-muted">{t('login.singleSession')}</p>
        <p className="text-xs text-muted">{t('login.forgotPin')}</p>
      </Card>
    </main>
  );
}
