import type { FieldAgentCard, IdentityStatus } from './api/types';

export interface FieldCardState {
  kind: 'active' | 'awaiting' | 'pending' | 'suspended' | 'ineligible' | 'unavailable';
  label: string;
  hint: string;
}

/** Le QR ne doit pas survivre à une erreur de revalidation ou à une restriction du serveur. */
export function fieldCardState(card: FieldAgentCard, unavailable = false): FieldCardState {
  if (unavailable) return { kind: 'unavailable', label: 'Vérification indisponible', hint: 'La validité de votre carte ne peut pas être confirmée. Vérifiez votre connexion et actualisez le statut ; si le problème persiste, contactez votre responsable.' };
  if (!card.eligibleRole) return { kind: 'ineligible', label: 'Rôle non éligible', hint: 'La carte est réservée aux agents et superviseurs terrain. Contactez votre responsable pour vérifier votre affectation.' };
  if (!card.organizationActive) return { kind: 'suspended', label: 'Carte suspendue', hint: 'Votre espace terrain est suspendu. Contactez votre responsable pour connaître les prochaines étapes.' };
  if (card.issuanceStatus === 'REVOKED') return { kind: 'suspended', label: 'Carte désactivée', hint: 'Votre carte a été désactivée par l’administration. Vous pouvez demander une modification ou contacter votre responsable.' };
  if (card.issuanceStatus !== 'ACTIVE' || !card.requirements.photo || !card.requirements.names) return { kind: 'awaiting', label: 'En préparation', hint: 'L’administration prépare votre carte. Elle apparaîtra ici dès son activation. Vous pouvez lui transmettre les informations à corriger.' };
  if (card.valid && card.cardId) return { kind: 'active', label: 'Carte active', hint: 'Votre profil est complet. Vous pouvez présenter votre carte sur le terrain.' };
  return { kind: 'suspended', label: 'Carte non active', hint: 'Votre profil est complet, mais la carte n’est pas active. Actualisez le statut ou contactez l’assistance pour vérifier votre accès.' };
}

export const cardRoleLabel = (role: string) =>
  role === 'DRIVER' ? 'Chauffeur' : role === 'FIELD_AGENT' ? 'Agent de terrain' : role === 'FIELD_SUPERVISOR' ? 'Superviseur terrain' : 'Équipe terrain';

/** Adresse ouverte par le QR de la carte : page publique, sans connexion. */
export const verificationUrl = (origin: string, cardId: string) => `${origin.replace(/\/+$/, '')}/verifier/${encodeURIComponent(cardId)}`;

/** Numéro lisible à voix haute, tiré de l'identifiant de la carte (le QR reste la vraie preuve). */
export function cardNumber(cardId: string): string {
  const hex = cardId.replace(/[^0-9a-f]/gi, '').slice(0, 8).toUpperCase();
  return `ZW-${hex.slice(0, 4)}-${hex.slice(4, 8)}`;
}

export function identityStep(status: IdentityStatus): { done: boolean; label: string; hint: string } {
  switch (status) {
    case 'approved': return { done: true, label: 'Identité vérifiée', hint: 'Votre pièce d’identité a été validée par Zwanga.' };
    case 'pending': return { done: false, label: 'Identité en vérification', hint: 'Zwanga examine votre pièce.' };
    case 'rejected': return { done: false, label: 'Identité refusée', hint: 'Refaites la vérification d’identité dans l’application Zwanga, depuis votre profil.' };
    default: return { done: false, label: 'Identité à vérifier', hint: 'Faites la vérification d’identité dans l’application Zwanga, depuis votre profil.' };
  }
}

/** Recadrage carré centré : le visage est presque toujours au centre d'un selfie. */
export function centerSquare(width: number, height: number): { sx: number; sy: number; side: number } {
  const side = Math.min(width, height);
  return { sx: Math.round((width - side) / 2), sy: Math.round((height - side) / 2), side };
}

export const referralShareText = (code: string) =>
  `Rejoins Zwanga, l’application de covoiturage. Inscris-toi avec mon lien ou mon code ${code} :`;
