import type { FieldZoneLive } from '@/lib/api/types';

export const FIELD_ZONE_POLL_MS = 5_000;

/** Clear stale snapshots, including when a background tab wakes up without a connection. */
export function visibleZoneDrivers(snapshot: FieldZoneLive | undefined, now: number, connected: boolean) {
  if (!connected || !snapshot?.coverage) return [];
  const snapshotAge = now - Date.parse(snapshot.generatedAt);
  if (!Number.isFinite(snapshotAge) || snapshotAge > 15_000 || snapshotAge < -30_000) return [];
  return snapshot.drivers.filter((driver) => {
    const age = now - Date.parse(driver.recordedAt);
    return Number.isFinite(age) && age >= -30_000 && age <= snapshot.maxAgeSeconds * 1000
      && Number.isFinite(driver.latitude) && Math.abs(driver.latitude) <= 90
      && Number.isFinite(driver.longitude) && Math.abs(driver.longitude) <= 180;
  });
}
