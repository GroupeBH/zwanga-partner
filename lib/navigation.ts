import type { Capabilities } from '@/lib/api/types';
import type { Permission } from '@/lib/domain/catalog';
import type { MessageKey } from '@/lib/i18n';

/**
 * §10.4 — menus déterminés par les capacités effectives renvoyées par l'API. Le portail n'en déduit
 * rien lui-même : il affiche ce que /capabilities autorise, et l'API refuse de toute façon le reste.
 */
export const SECTIONS = {
  filleuls: { label: 'nav.referrals', anyOf: ['referrals.read'], sprint: 3 },
  communaute: { label: 'nav.community', anyOf: ['referrals.read_community'], sprint: 3 },
  campagnes: { label: 'nav.campaigns', anyOf: ['campaigns.read'], sprint: 4 },
  terrain: { label: 'nav.field', anyOf: ['recruits.read_own', 'recruits.read_team'], sprint: 2 },
  vehicules: { label: 'nav.vehicles', anyOf: ['vehicles.read'], sprint: 6 },
  gains: { label: 'nav.earnings', anyOf: ['earnings.read', 'fleet_earnings.read'], sprint: 5 },
  retirer: { label: 'nav.withdraw', anyOf: ['payouts.request'], sprint: 5 },
  contrats: { label: 'nav.contracts', anyOf: ['contracts.read'], sprint: 2 },
  documents: { label: 'nav.documents', anyOf: ['documents.read'], sprint: 2 },
  membres: { label: 'nav.members', anyOf: ['organization.members.read'], sprint: 2 },
  assistance: { label: 'nav.support', anyOf: ['support.tickets', 'support.tickets.read'], sprint: 2 },
} as const satisfies Record<string, { label: MessageKey; anyOf: readonly Permission[]; sprint: number }>;

export type Section = keyof typeof SECTIONS;

export function isSection(value: string): value is Section {
  return Object.hasOwn(SECTIONS, value);
}

export function canOpen(section: Section, capabilities: Pick<Capabilities, 'permissions'>): boolean {
  const granted = new Set(capabilities.permissions);
  return SECTIONS[section].anyOf.some((permission) => granted.has(permission));
}

export function visibleSections(capabilities: Pick<Capabilities, 'permissions'>): Section[] {
  return (Object.keys(SECTIONS) as Section[]).filter((section) => canOpen(section, capabilities));
}
