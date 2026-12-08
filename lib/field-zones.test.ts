import { describe, expect, it } from 'vitest';
import { visibleZoneDrivers } from './field-zones';
import type { FieldZoneLive } from './api/types';

const now = Date.parse('2026-12-08T12:00:00Z');
const driver = { userId: 'own-driver', firstName: 'Grâce', lastNameInitial: 'K.', latitude: -4.325, longitude: 15.322, recordedAt: new Date(now-5_000).toISOString() };
const snapshot: FieldZoneLive = { coverage: { latitude:-4.325,longitude:15.322,radiusMeters:5000 }, zones:['Gombe'], drivers:[driver], generatedAt:new Date(now).toISOString(), maxAgeSeconds:120 };

describe('live field zones', () => {
  it('shows recent positions and clears them on disconnect or stale snapshot', () => {
    expect(visibleZoneDrivers(snapshot,now,true)).toEqual([driver]);
    expect(visibleZoneDrivers(snapshot,now,false)).toEqual([]);
    expect(visibleZoneDrivers(snapshot,now+16_000,true)).toEqual([]);
  });
  it('replaces the snapshot when a driver leaves or coverage is removed', () => {
    expect(visibleZoneDrivers({...snapshot,drivers:[]},now,true)).toEqual([]);
    expect(visibleZoneDrivers({...snapshot,coverage:null},now,true)).toEqual([]);
    expect(visibleZoneDrivers(undefined,now,true)).toEqual([]);
  });
  it('rejects old GPS fixes and invalid coordinates even in a fresh snapshot', () => {
    const drivers = [driver,{...driver,userId:'old',recordedAt:new Date(now-121_000).toISOString()}, {...driver,userId:'invalid',latitude:NaN}];
    expect(visibleZoneDrivers({...snapshot,drivers},now,true)).toEqual([driver]);
  });
});
