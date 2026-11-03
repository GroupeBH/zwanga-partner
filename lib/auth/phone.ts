/**
 * Même règle que l'application mobile (zwanga/features/auth/authPhone.ts) : le backend compare le
 * numéro tel qu'il a été saisi à l'inscription, on ne le reformate donc jamais, on le rogne seulement.
 */
export function isAuthPhoneValid(phone: string): boolean {
  const compact = phone.trim().replace(/[\s().-]/g, '');
  if (compact.startsWith('+') || compact.startsWith('00')) {
    const international = compact.slice(compact.startsWith('+') ? 1 : 2);
    return /^[1-9]\d{6,14}$/.test(international);
  }
  // Numéros locaux RDC et identifiants numériques existants ; un numéro étranger exige + ou 00.
  return /^\d{9,15}$/.test(compact) && (!compact.startsWith('0') || compact.length <= 13);
}

export function isPinValid(pin: string): boolean {
  return /^\d{4}$/.test(pin);
}
