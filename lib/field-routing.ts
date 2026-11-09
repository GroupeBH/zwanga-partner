import type { MyOrganization } from './api/types';

type Membership = Pick<MyOrganization, 'id' | 'status' | 'membershipStatus' | 'roles' | 'partnerTypes'>;

export function isFieldMembership(organization: Membership): boolean {
  return organization.membershipStatus === 'ACTIVE' &&
    organization.status === 'ACTIVE' &&
    organization.partnerTypes.some((type) => type.type === 'FIELD_MARKETING' && type.status === 'ACTIVE') &&
    organization.roles.some((role) => role === 'FIELD_AGENT' || role === 'FIELD_SUPERVISOR');
}

export function fieldLandingPath(organizations: readonly Membership[]): string | null {
  const team = organizations.find(isFieldMembership);
  return team ? `/o/${encodeURIComponent(team.id)}/terrain` : null;
}

export function isFieldOnlyAccount(organizations: readonly Membership[]): boolean {
  return organizations.length > 0 && organizations.every((organization) =>
    organization.partnerTypes.some((type) => type.type === 'FIELD_MARKETING') &&
    !organization.roles.includes('ORG_ADMIN'),
  );
}
