'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { useT } from '@/components/providers';
import { Alert, Button, Card, TextField, PageHeader } from '@/components/ui';
import { errorCode, useCreateOrganizationMutation } from '@/lib/api/api';
import {
  MVP_PARTNER_TYPES,
  ORGANIZATION_LEGAL_TYPES,
  type OrganizationLegalType,
  type PartnerType,
} from '@/lib/domain/catalog';

/** Les équipes terrain sont créées par Zwanga, jamais depuis ce formulaire. */
const SELF_SERVE_TYPES = MVP_PARTNER_TYPES.filter((type) => type !== 'FIELD_MARKETING');

/** Ouverte volontairement (« Devenir partenaire ») : un agent terrain peut aussi gérer une flotte ou une communauté. */
export default function NewOrganisationPage() {
  const { t, td } = useT();
  const router = useRouter();
  const [create, { isLoading, error }] = useCreateOrganizationMutation();
  const [displayName, setDisplayName] = useState('');
  const [legalName, setLegalName] = useState('');
  const [legalType, setLegalType] = useState<OrganizationLegalType>('INDIVIDUAL');
  // ?type=FLEET_OWNER depuis la page d'accueil : l'activité choisie arrive déjà cochée.
  const requestedType = useSearchParams().get('type');
  const [partnerTypes, setPartnerTypes] = useState<PartnerType[]>(() =>
    SELF_SERVE_TYPES.some((type) => type === requestedType) ? [requestedType as PartnerType] : [],
  );
  const [touched, setTouched] = useState(false);

  const nameError = touched && displayName.trim().length < 2 ? t('errors.validation') : null;
  const typesError = touched && partnerTypes.length === 0 ? t('create.partnerTypesHint') : null;
  const code = errorCode(error);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setTouched(true);
    if (displayName.trim().length < 2 || partnerTypes.length === 0) return;
    const result = await create({
      displayName: displayName.trim(),
      legalName: legalType !== 'INDIVIDUAL' && legalName.trim() ? legalName.trim() : undefined,
      legalType,
      partnerTypes,
    });
    if ('data' in result && result.data) router.replace(`/o/${result.data.id}`);
  }

  return (
    <main className="mx-auto flex max-w-xl flex-col gap-4">
      <Link href="/organisations" className="text-sm text-brand-700">
        ← {t('common.back')}
      </Link>
      <PageHeader title={t('create.title')} description={t('create.intro')} />

      {code && <Alert>{t(code === 'VALIDATION_FAILED' ? 'errors.validation' : 'errors.generic')}</Alert>}

      <Card>
        <form onSubmit={submit} noValidate className="flex flex-col gap-5">
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-medium">1. {t('create.legalType')}</legend>
            <div className="grid grid-cols-2 gap-2">
              {ORGANIZATION_LEGAL_TYPES.map((type) => (
                <label
                  key={type}
                  className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-line px-3 text-sm has-[:checked]:border-brand-500 has-[:checked]:bg-brand-50"
                >
                  <input
                    type="radio"
                    name="legalType"
                    value={type}
                    checked={legalType === type}
                    onChange={() => setLegalType(type)}
                  />
                  {td(`legalType.${type}`)}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="flex flex-col gap-3">
            <p className="text-sm font-medium">2. {t('create.displayName')}</p>
            <TextField
              label={t('create.displayName')}
              hint={t('create.displayNameHint')}
              error={nameError}
              maxLength={160}
              required
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
            />
            {legalType !== 'INDIVIDUAL' && (
              <TextField
                label={t('create.legalName')}
                hint={t('create.legalNameHint')}
                maxLength={200}
                value={legalName}
                onChange={(event) => setLegalName(event.target.value)}
              />
            )}
          </div>

          <fieldset className="flex flex-col gap-2" aria-describedby="types-hint">
            <legend className="mb-1 text-sm font-medium">3. {t('create.partnerTypes')}</legend>
            <p id="types-hint" className={typesError ? 'text-xs font-medium text-danger' : 'text-xs text-muted'}>
              {t('create.partnerTypesHint')}
            </p>
            {SELF_SERVE_TYPES.map((type) => (
              <label
                key={type}
                className="flex cursor-pointer items-start gap-3 rounded-lg border border-line p-3 has-[:checked]:border-brand-500 has-[:checked]:bg-brand-50"
              >
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={partnerTypes.includes(type)}
                  onChange={(event) =>
                    setPartnerTypes((current) =>
                      event.target.checked ? [...current, type] : current.filter((value) => value !== type),
                    )
                  }
                />
                <span>
                  <span className="block text-sm font-medium">{td(`partnerType.${type}`)}</span>
                  <span className="block text-xs text-muted">{td(`partnerType.${type}_hint`)}</span>
                </span>
              </label>
            ))}
          </fieldset>

          <Button type="submit" disabled={isLoading}>
            {isLoading ? t('create.submitting') : t('create.submit')}
          </Button>
        </form>
      </Card>
    </main>
  );
}
