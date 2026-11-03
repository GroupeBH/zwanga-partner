'use client';

import { useParams } from 'next/navigation';
import { useT } from '@/components/providers';
import { Alert, Card } from '@/components/ui';
import { useCapabilitiesQuery } from '@/lib/api/api';
import { canOpen, isSection, SECTIONS } from '@/lib/navigation';

/** Emplacement des modules à venir ; l'accès suit déjà les capacités renvoyées par l'API. */
export default function SectionPage() {
  const { t } = useT();
  const { organizationId, section } = useParams<{ organizationId: string; section: string }>();
  const { data: capabilities } = useCapabilitiesQuery(organizationId);

  if (!capabilities) return null;
  if (!isSection(section) || !canOpen(section, capabilities)) return <Alert>{t('module.denied')}</Alert>;

  return (
    <main className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold">{t(SECTIONS[section].label)}</h1>
      <Card>
        <p className="text-sm text-muted">{t('module.comingSoon')}</p>
      </Card>
    </main>
  );
}
