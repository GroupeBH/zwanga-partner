import { describe, expect, it } from 'vitest';
import { installState } from './install-prompt';

const android = 'Mozilla/5.0 (Linux; Android 13; SM-A145F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36';
const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15';

describe('installation de la PWA', () => {
  it('ne propose rien une fois ouverte depuis l’écran d’accueil', () => {
    expect(installState({ standalone: true, promptReady: true, userAgent: android, touchMac: false })).toBe('installed');
    expect(installState({ standalone: true, promptReady: false, userAgent: iphone, touchMac: false })).toBe('installed');
  });
  it('utilise l’invite du navigateur quand elle existe, sinon la consigne iPhone/iPad', () => {
    expect(installState({ standalone: false, promptReady: true, userAgent: android, touchMac: false })).toBe('available');
    expect(installState({ standalone: false, promptReady: false, userAgent: iphone, touchMac: false })).toBe('ios');
    expect(installState({ standalone: false, promptReady: false, userAgent: mac, touchMac: true })).toBe('ios');
    expect(installState({ standalone: false, promptReady: false, userAgent: mac, touchMac: false })).toBe('unavailable');
    expect(installState({ standalone: false, promptReady: false, userAgent: android, touchMac: false })).toBe('unavailable');
  });
});
