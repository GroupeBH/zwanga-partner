# Flottes réelles et crédit matériel — 13 novembre 2026

## 18 novembre — Stock sans conducteur et candidatures

L'ajout d'un véhicule ne demande aucun conducteur : il reste dans le registre en attente du contrôle Zwanga. La vérification et l'autorisation d'utiliser le véhicule dans l'application restent nécessaires avant l'affectation ; l'accord du conducteur sur les conditions reste obligatoire. Aucun changement de propriété ou prélèvement automatique.

La page Véhicules affiche désormais les candidatures reçues depuis Services → Flottes dans le mobile. Seuls les responsables autorisés par `/capabilities` peuvent lire les coordonnées des candidats et examiner leur demande. Confirmation explicite d'acceptation/refus, note facultative, filtres et pagination serveur ; les candidats acceptés peuvent être choisis dans la proposition de contrat. Une candidature acceptée ne vaut pas habilitation à conduire.

Fichiers : `components/fleet-applications.tsx`, `components/fleet-registry.tsx`, `components/registry-vehicle.tsx`, `lib/api/fleet-applications.ts`, catalogue des permissions. Styles et composants existants réutilisés, pas de mock ajouté. Le backend doit exposer ces routes et avoir appliqué `FleetDriverApplications1780000134000` avant le déploiement des interfaces. Contrats, sécurité et résultats inter-projets détaillés dans `../zwanga/docs/CHANGEMENTS_TECHNIQUES.md`.

Validation : 98 tests Vitest portail et TypeScript réussis ; séparément 41 tests backend ciblés avec PostgreSQL isolé et 18 tests mobile ciblés réussis. Pas de validation navigateur/appareil réel ni de déploiement revendiquée.

## 15 novembre — Prix, frais et échéances avant accord

`app/(espace)/credits/page.tsx`, `lib/api/asset-credit.ts`, `lib/credit-cost.ts` et `lib/api/ContractCosts.tsx` affichent/préparent prix du bien, frais fixes obligatoirement renseignés, total, taux de remboursement explicite et minimums périodiques facultatifs. Le catalogue serveur reste maître pour les six biens, dont les véhicules. Dates à partir de la remise, paiements réellement encaissés imputés aux minimums ; aucun second débit ou pénalité automatique.

Réponse réseau incertaine : contenu et UUID figés pendant le rejeu. Les droits existants restent appliqués ; après rechargement complet, consulter les contrats avant de recréer une offre (UUID non persistant). TypeScript global et 93 tests dans 13 fichiers passent, dont neuf tests du formulaire. Doubles réseau côté portail, preuves SQL/JWT séparées dans `../zwanga/docs/credit-couts-navigation-2026-11-15.md`. Migration/backend 13000 requis avant mise en ligne, aucun déploiement ni migration de base existante ici. Les sections historiques ci-dessous ne remplacent pas cette nouvelle politique.

## 15 novembre — Offres d'équipement raccordées au catalogue

Le périmètre téléphone est étendu dans `lib/api/asset-credit.ts` et `app/(espace)/credits/page.tsx` : catalogue authentifié, type présent dans les dossiers reçus, préparation d'une offre de casque, GPS, matériel de livraison ou autre équipement, sans retomber sur téléphone. Le type est sélectionnable ; un produit fermé ou un catalogue indisponible interdit l'offre. Préparer un nouveau dossier efface les conditions du dossier précédent. Les contrôles ADMIN/SUPER_ADMIN et l'identifiant stable pour réessayer la même offre restent en place. Les véhicules restent à venir.

Vérifications : 88 tests Vitest dans 13 fichiers passent, dont quatre nouveaux tests `app/(espace)/credits/page.test.ts` ; TypeScript global sans émission/cache passe. Tests avec doubles réseau, pas de navigation réelle ni de déploiement Next. Les 79 tests backend (dont 20 PostgreSQL/HTTP) constituent une validation séparée. Installer d'abord les migrations et le backend compatibles. Aucun prélèvement avant accord et remise ; après une réponse incertaine puis rechargement de page, consulter les contrats avant de recréer une offre, l'UUID n'étant pas persisté au rechargement.

> Ce document conserve le bilan du 13 novembre. Le suivi ci-dessous daté du 14 novembre précise les conditions propriétaire désormais implémentées et les nouveaux contrôles ; les limites non traitées restent ouvertes.

## Mise en place

Le portail avait principalement des vues de flotte simulées. Les organisations dont les capacités serveur contiennent `fleet.registry` utilisent désormais le registre réel de `zwanga-backend` : véhicules, vérification, invitations avec conditions, accord conducteur et clôture. Aucune permission ni donnée financière fictive n'est ajoutée à ces organisations, même si l'aperçu des anciens modules est activé.

Fichiers principaux : `components/fleet-registry.tsx`, `lib/api/fleet-registry.ts`, sélection des vues organisation, catalogue de capacités, proxy `app/api/backend/[...path]/route.ts` et tests associés. `app/(espace)/flottes-controle/page.tsx` est réservé à ADMIN/SUPER_ADMIN : contrôle externe des droits/pièces puis liaison à un véhicule actif correspondant à la plaque. Un conducteur doit déjà être autorisé à utiliser le véhicule dans le modèle Zwanga existant. La pause concerne les affectations, pas les droits opérationnels du véhicule.

`app/(espace)/credits/page.tsx`, `lib/api/asset-credit.ts`, tags API et liens d'`app-shell.tsx` ajoutent l'administration du crédit matériel : candidatures, offres, conditions, référence de validation, remise et historique. Lecture ADMIN ; création/remise SUPER_ADMIN. Les routes serveur appliquent ces règles indépendamment des boutons affichés. Seuls les crédits téléphone sont ouverts ; véhicule/équipement sont prévus mais désactivés.

## Vérifications et précautions

- 100 tests Vitest réussis, dont deux nouveaux tests de proxy garantissant absence de simulation pour le registre réel et relais des mutations registre/crédit.
- TypeScript `tsc --noEmit --incremental false` réussi. Une première exécution avec cache incrémental a rencontré un refus d'écriture du sandbox ; la passe sans cache a réussi.
- Les tests portail emploient des doubles réseau. Les 17 tests PostgreSQL crédit/flotte et 125 tests financiers de coexistence (3 ignorés) ont été exécutés séparément dans le backend isolé. Ils ne prouvent pas un parcours navigateur/JWT/appareil complet.
- Aucun build/déploiement Next de production, aucune modification AWS ou base existante. Aucun paiement, SMS ou push réel.

## Limites

Le partage des revenus et règlements au propriétaire, la maintenance, la télémétrie, le transfert d'un véhicule et l'export comptable complet ne sont pas implémentés. Les règles financières propriétaire restent à confirmer. Les listes sont bornées à 100 entrées. Les contrats requièrent un contrôle juridique/opérationnel externe ; les références saisies ne constituent pas une signature certifiée ni une vérification automatique de pièces.

L'UUID de création d'offre est conservé pendant la saisie, pas après rechargement de la page : après une réponse réseau incertaine, consulter les contrats avant de créer une autre offre. Aucun débit avant accord conducteur et remise enregistrée. Les remboursements financiers possèdent, eux, une idempotence persistante côté backend/mobile.

Règles détaillées, données et résultats inter-dépôts : [dossier mobile](../../zwanga/docs/flottes-credit-materiel-2026-11-13.md).

## 14 novembre — Montant périodique et rapprochement des versements

Le choix métier est désormais un forfait fixe par jour/semaine/mois et des versements faits hors Zwanga, déclarés par le conducteur puis confirmés par le propriétaire. Aucun débit automatique ni échéancier d'impayés n'est ajouté.

- `components/fleet-registry.tsx` et `lib/api/fleet-registry.ts` proposent le montant et la périodicité avec les conditions. Le conducteur doit accepter explicitement ces nouvelles conditions côté mobile/backend.
- `components/fleet-payments.tsx` et `lib/api/fleet-payments.ts` affichent les contrats identifiés par conducteur/véhicule/date, l'historique paginé, les sommes reçues et les déclarations en attente séparément. Confirmation explicite de réception et refus motivé, protection contre le double clic et actions masquées si le versement vient d'être traité par un autre responsable.
- `lib/domain/catalog.ts` suit la capacité serveur `fleet.payments.confirm`. Un lecteur n'a pas les actions de décision ; le backend vérifie les droits et interdit l'auto-confirmation par le conducteur. Une flotte suspendue peut rapprocher l'ancien historique sans relancer les affectations.
- Tests : **105 tests Vitest réussis dans 13 fichiers**, dont les nouveaux tests de contrat API et composant de versements ; le test du proxy vérifie aussi le relais réel des décisions. TypeScript global sans émission ni cache incrémental réussi. Tests avec doubles réseau, pas de parcours navigateur/JWT natif ; les 97 tests backend dont 27 PostgreSQL sont une validation séparée.
- Pas de build de production, déploiement ou transfert réel. Les droits de conduite de véhicules tiers, l'export complet et l'idempotence persistante de création d'offre après rechargement restent à terminer. L'historique affectations/versements est paginé, sans prétendre paginer toutes les anciennes listes.

Journal inter-dépôts et précautions de migration : [versements propriétaires du 14 novembre](../../zwanga/docs/flottes-versements-proprietaires-2026-11-14.md), référencé depuis le journal technique mobile.

## 14 novembre — Interface du registre refaite, administration dans zwanga-admin

L'interface de la flotte réelle est réorganisée en écrans distincts, sur le modèle de l'aperçu :
- accueil (`components/registry-dashboard.tsx`) ;
- liste des véhicules (`components/fleet-registry.tsx`) ;
- fiche véhicule avec proposition de contrat (`components/registry-vehicle.tsx`) ;
- chauffeurs et contrats (`components/registry-drivers.tsx`) ;
- fiche contrat avec versements (`components/fleet-payments.tsx`).

Les règles métier ne changent pas. Le formulaire de vérification administrateur n'apparaît plus dans les vues partenaires.

Le contrôle des véhicules et le crédit matériel ont désormais leurs écrans dans `zwanga-admin` (« Contrôle des flottes », « Crédit matériel »). Les pages `/flottes-controle` et `/credits` du portail sont conservées en attendant votre décision : elles font doublon.

Les compléments demandés au backend (conducteur éligible, totaux par contrat, notifications…) sont listés dans `integration-zwanga-backend.md`, section « Changements backend demandés pour la flotte ».

Vérifié :
- 112 tests Vitest ;
- TypeScript ;
- parcours navigateur sur ordinateur et à 390 px, sur une copie isolée branchée sur un faux backend qui reproduit les règles du registre ;
- cas testés : ajout, refus serveur d'un conducteur non éligible, invitation, annulation, confirmation d'un versement, lecture seule.

L'ancien aperçu Flotte simulé a été supprimé à votre demande : simulateur, écrans, drapeau `PARTNERS_FLEET_PREVIEW` et dépendance Leaflet. Les espaces sans registre côté serveur n'affichent plus de données fictives.
## 15 novembre 2026 — Crédit unifié, taux et conditions par offre

- Problème : le crédit était présenté comme du matériel à 5 % communs, sans champ de taux propre ni parcours véhicule explicite.
- `app/(espace)/credits/page.tsx` et `lib/api/asset-credit.ts` proposent équipements/véhicules dans le même formulaire, sous réserve du catalogue serveur. Le pourcentage est obligatoire et n'a pas de valeur par défaut ; saisie décimale convertie en points de base (0,01 à 95 %), affichée dans les contrats. Les conditions décrivent ce qui est réellement inclus selon le bien : accessoires, installation, entretien, garantie, remise. Aucun avantage n'est promis automatiquement.
- Droits de gestion et preuve de remise conservés, aucun prélèvement lors de la proposition. Taux cumulatifs en plus de la commission ; le backend vérifie le total sous verrou lors de l'accord/remise. Les anciens contrats gardent leur règle partagée. Aucune activation de livraison, santé ou scolaire dans ce travail.
- Vérifications : 90 tests Vitest dans 13 fichiers réussis, dont 6 pour le formulaire crédit (véhicule ouvert/fermé, taux obligatoire/valide, type demandé, droits, double clic et reprise). TypeScript global réussi. Ces tests portail utilisent des doubles d'API ; séparément, 156 tests backend PostgreSQL/HTTP/commissions cash réussis, 3 diagnostics de déploiement ignorés. Aucun test navigateur connecté à une base habituelle ni appareil réel revendiqué.
- Préparation locale uniquement, sans déploiement ni migration existante. Le backend et le schéma doivent précéder ce portail. La limite précédente d'UUID d'offre conservé en mémoire seulement reste explicite : après rechargement complet sur réponse incertaine, consulter les contrats avant de recommencer. Journal inter-dépôts : `../zwanga/docs/CHANGEMENTS_TECHNIQUES.md` et `services-credits-contrats-2026-11-15.md` dans ses documents.

