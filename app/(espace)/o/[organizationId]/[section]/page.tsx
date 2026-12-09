'use client';

import { useParams } from 'next/navigation';
import { useT } from '@/components/providers';
import { Alert, Card, PageHeader } from '@/components/ui';
import { useCapabilitiesQuery } from '@/lib/api/api';
import { canOpen, isRegistryFleet, isSection, SECTIONS } from '@/lib/navigation';
import { FieldWorkspace } from '@/components/field-workspace';
import { FieldSupport } from '@/components/field-support';
import { FieldMembers } from '@/components/field-members';
import { FieldTeamPage } from '@/components/field-team';
import { FieldReferral, FieldZones } from '@/components/field-activity';
import { FieldReports } from '@/components/field-reports';
import { FieldCardPage } from '@/components/field-card';
import { FleetRegistry } from '@/components/fleet-registry';
import { RegistryDrivers } from '@/components/registry-drivers';

/** Emplacement des modules à venir ; l'accès suit déjà les capacités renvoyées par l'API. */
export default function SectionPage() {
  const { t } = useT();
  const { organizationId, section } = useParams<{ organizationId: string; section: string }>();
  const { data: capabilities } = useCapabilitiesQuery(organizationId);

  if (!capabilities) return null;
  if (!isSection(section) || !canOpen(section, capabilities)) return <Alert>{t('module.denied')}</Alert>;

  if (section === 'terrain') return <FieldWorkspace organizationId={organizationId} capabilities={capabilities} />;
  if (section === 'rapports') return <FieldReports organizationId={organizationId} capabilities={capabilities} />;
  if (section === 'zones') return <FieldZones organizationId={organizationId} capabilities={capabilities} />;
  if (section === 'parrainage') return <FieldReferral organizationId={organizationId} />;
  if (section === 'carte') return <FieldCardPage organizationId={organizationId} />;
  if (section === 'assistance' && capabilities.activePartnerTypes.includes('FIELD_MARKETING')) return <FieldSupport organizationId={organizationId} capabilities={capabilities} />;
  if (section === 'equipe') return <FieldTeamPage organizationId={organizationId} capabilities={capabilities} />;
  // Flotte : registre réel du backend (capacité fleet.registry), jamais de données simulées.
  if (section === 'vehicules' || section === 'chauffeurs') {
    if (!isRegistryFleet(capabilities)) return <Alert tone="info">Le module Flotte nécessite le registre de flotte du serveur Zwanga, qui n’est pas encore disponible pour cet espace.</Alert>;
    return section === 'vehicules' ? <FleetRegistry organizationId={organizationId} capabilities={capabilities} /> : <RegistryDrivers organizationId={organizationId} capabilities={capabilities} />;
  }
  // Ancien lien « Membres » d'une équipe terrain : même page que « Mon équipe ».
  if (section === 'membres' && capabilities.activePartnerTypes.includes('FIELD_MARKETING')) {
    return canOpen('equipe', capabilities) ? <FieldTeamPage organizationId={organizationId} capabilities={capabilities} /> : <FieldMembers organizationId={organizationId} />;
  }

  return (
    <main className="flex flex-col gap-6">
      <PageHeader title={t(SECTIONS[section].label)} />
      <Card>
        <p className="text-sm text-muted">{t('module.comingSoon')}</p>
      </Card>
    </main>
  );
}
