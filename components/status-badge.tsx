'use client';

import { useT } from '@/components/providers';
import { Badge } from '@/components/ui';
import type { OrganizationStatus } from '@/lib/domain/catalog';

export function StatusBadge({ status }: { status: OrganizationStatus }) {
  const { td } = useT();
  const tone = status === 'ACTIVE' ? 'success' : status === 'SUSPENDED' || status === 'REJECTED' ? 'warning' : 'neutral';
  return <Badge tone={tone}>{td(`status.${status}`)}</Badge>;
}
