import type { Capabilities } from '@/lib/api/types';
import type { Permission } from '@/lib/domain/catalog';
import type { MessageKey } from '@/lib/i18n';

/** Sections du module terrain : réservées aux agents et superviseurs (§ catalogue). */
const FIELD = ['recruits.read_own', 'recruits.read_team'] as const satisfies readonly Permission[];

/** Rubriques de la barre latérale, dans l'ordre d'affichage. */
export const NAV_GROUPS = ['field', 'team', 'activity', 'finance', 'admin', 'support'] as const;
export type NavGroup = (typeof NAV_GROUPS)[number];

/**
 * §10.4 — menus déterminés par les capacités effectives renvoyées par l'API. Le portail n'en déduit
 * rien lui-même : il affiche ce que /capabilities autorise, et l'API refuse de toute façon le reste.
 */
export const SECTIONS = {
  terrain: { label: 'nav.field', anyOf: FIELD, sprint: 2, group: 'field' },
  rapports: { label: 'nav.fieldReports', anyOf: FIELD, sprint: 2, group: 'field' },
  zones: { label: 'nav.fieldZones', anyOf: FIELD, sprint: 2, group: 'field' },
  parrainage: { label: 'nav.fieldReferral', anyOf: FIELD, sprint: 2, group: 'field' },
  carte: { label: 'nav.fieldCard', anyOf: FIELD, sprint: 2, group: 'field' },
  equipe: { label: 'nav.team', anyOf: FIELD, sprint: 2, group: 'team' },
  filleuls: { label: 'nav.referrals', anyOf: ['referrals.read'], sprint: 3, group: 'activity' },
  communaute: { label: 'nav.community', anyOf: ['referrals.read_community'], sprint: 3, group: 'activity' },
  campagnes: { label: 'nav.campaigns', anyOf: ['campaigns.read'], sprint: 4, group: 'activity' },
  vehicules: { label: 'nav.vehicles', anyOf: ['vehicles.read'], sprint: 6, group: 'activity' },
  // Flotte réelle (capacité fleet.registry) : chauffeurs et contrats issus des affectations du registre.
  chauffeurs: { label: 'nav.drivers', anyOf: [], registry: true, sprint: 6, group: 'activity' },
  gains: { label: 'nav.earnings', anyOf: ['earnings.read', 'fleet_earnings.read'], sprint: 5, group: 'finance' },
  retirer: { label: 'nav.withdraw', anyOf: ['payouts.request'], sprint: 5, group: 'finance' },
  contrats: { label: 'nav.contracts', anyOf: ['contracts.read'], sprint: 2, group: 'admin' },
  documents: { label: 'nav.documents', anyOf: ['documents.read'], sprint: 2, group: 'admin' },
  membres: { label: 'nav.members', anyOf: ['organization.members.read'], sprint: 2, group: 'team' },
  assistance: { label: 'nav.support', anyOf: ['support.tickets', 'support.tickets.read'], sprint: 2, group: 'support' },
} as const satisfies Record<string, { label: MessageKey; anyOf: readonly Permission[]; registry?: true; sprint: number; group: NavGroup }>;

export type Section = keyof typeof SECTIONS;

export function isSection(value: string): value is Section {
  return Object.hasOwn(SECTIONS, value);
}

type Granted = Pick<Capabilities, 'permissions'> & Partial<Pick<Capabilities, 'features'>>;

/** Registre de flotte réel du backend : véhicules, affectations et versements, sans données simulées. */
export function isRegistryFleet(capabilities: Granted): boolean {
  return Boolean(capabilities.features?.includes('fleet.registry')) && capabilities.permissions.includes('vehicles.read');
}

export function canOpen(section: Section, capabilities: Granted): boolean {
  const granted = new Set(capabilities.permissions);
  const definition = SECTIONS[section];
  if (definition.anyOf.some((permission) => granted.has(permission))) return true;
  return 'registry' in definition && isRegistryFleet(capabilities);
}

export function visibleSections(capabilities: Granted): Section[] {
  const sections = (Object.keys(SECTIONS) as Section[]).filter((section) => canOpen(section, capabilities));
  // Dans une équipe terrain, « Mon équipe » contient déjà la liste des membres.
  return sections.includes('equipe') ? sections.filter((section) => section !== 'membres') : sections;
}
