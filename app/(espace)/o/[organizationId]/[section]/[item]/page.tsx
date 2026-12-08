'use client';

import { useParams } from 'next/navigation';
import { useT } from '@/components/providers';
import { Alert } from '@/components/ui';
import { FieldReferralDetail } from '@/components/field-referral-detail';
import { RegistryContractDetail } from '@/components/fleet-payments';
import { RegistryVehicleDetail } from '@/components/registry-vehicle';
import { useCapabilitiesQuery } from '@/lib/api/api';
import { canOpen, isRegistryFleet } from '@/lib/navigation';

/** Fiche d'un élément d'une rubrique (un filleul, un véhicule ou un chauffeur de la flotte), mêmes droits que la rubrique. */
export default function SectionItemPage() {
  const { t } = useT();
  const { organizationId, section, item } = useParams<{ organizationId: string; section: string; item: string }>();
  const { data: capabilities } = useCapabilitiesQuery(organizationId);

  if (!capabilities) return null;
  if (section === 'terrain' && canOpen('terrain', capabilities)) {
    return <FieldReferralDetail organizationId={organizationId} userId={item} capabilities={capabilities} />;
  }
  // Flotte réelle : un véhicule du registre, ou un contrat (conducteur et versements).
  if (isRegistryFleet(capabilities) && section === 'vehicules' && canOpen('vehicules', capabilities)) {
    return <RegistryVehicleDetail organizationId={organizationId} vehicleId={item} capabilities={capabilities} />;
  }
  if (isRegistryFleet(capabilities) && section === 'chauffeurs' && canOpen('chauffeurs', capabilities)) {
    return <RegistryContractDetail organizationId={organizationId} assignmentId={item} canConfirm={capabilities.permissions.includes('fleet.payments.confirm')} />;
  }
  return <Alert>{t('module.denied')}</Alert>;
}
