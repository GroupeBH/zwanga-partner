import { FeatureCode, PARTNER_TYPE_ELIGIBLE_FEATURES, PartnerType } from './catalog';

/** Capacités qu'un contrat peut réellement ouvrir : celles des catégories de l'organisation. */
export function eligibleFeatures(partnerTypes: readonly PartnerType[]): Set<FeatureCode> {
  return new Set(partnerTypes.flatMap((type) => PARTNER_TYPE_ELIGIBLE_FEATURES[type]));
}
