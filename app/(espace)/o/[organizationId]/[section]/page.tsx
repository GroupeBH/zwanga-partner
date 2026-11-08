'use client';

import { useParams } from 'next/navigation';
import { useT } from '@/components/providers';
import { Alert, Card } from '@/components/ui';
import { useCapabilitiesQuery } from '@/lib/api/api';
import { canOpen, isSection, SECTIONS } from '@/lib/navigation';
import { FieldWorkspace } from '@/components/field-workspace';
import { FieldSupport } from '@/components/field-support';
import { FieldMembers } from '@/components/field-members';

/** Emplacement des modules à venir ; l'accès suit déjà les capacités renvoyées par l'API. */
export default function SectionPage() {
  const { t } = useT();
  const { organizationId, section } = useParams<{ organizationId: string; section: string }>();
  const { data: capabilities } = useCapabilitiesQuery(organizationId);

  if (!capabilities) return null;
  if (!isSection(section) || !canOpen(section, capabilities)) return <Alert>{t('module.denied')}</Alert>;

  if (section === 'terrain') return <FieldWorkspace organizationId={organizationId} capabilities={capabilities} />;
  if (section === 'assistance' && capabilities.activePartnerTypes.includes('FIELD_MARKETING')) return <FieldSupport organizationId={organizationId} capabilities={capabilities} />;
  if (section === 'membres' && capabilities.activePartnerTypes.includes('FIELD_MARKETING')) return <FieldMembers organizationId={organizationId} />;

  return (
    <main className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold">{t(SECTIONS[section].label)}</h1>
      <Card>
        <p className="text-sm text-muted">{t('module.comingSoon')}</p>
      </Card>
    </main>
  );
}
