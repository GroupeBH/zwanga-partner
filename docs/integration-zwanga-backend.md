# Intégration avec zwanga-backend

## Ajouts des 13 et 14 novembre 2026 : flotte réelle et crédit matériel

Le backend fournit désormais un registre de flotte réel (capacité `fleet.registry`) et le suivi des versements des conducteurs aux propriétaires. Le portail l'utilise pour tous les espaces flotte : voir [Flotte réelle](#flotte-réelle--registre-contrats-et-versements). L'administration (contrôle des véhicules, crédit matériel) se fait dans `zwanga-admin`. Historique du chantier : [flottes et crédit matériel](flottes-credit-materiel-2026-11-13.md).

État au 8 novembre 2026 : le premier module partenaires, dédié aux agents terrain, est implémenté dans `zwanga-backend`.

Zwanga Hub Partner est un frontend Next.js. Les modules partenaires (§12.1 : Partners, Organizations, Contracts, Affiliation, Fraud, Finance, Payouts…) sont destinés au monolithe NestJS `zwanga-backend`.

## Ce que le portail utilise déjà

| Besoin | Endpoint existant |
|---|---|
| Connexion | `POST /auth/login` (téléphone et PIN à 4 chiffres, même compte que l'application mobile). Le numéro est envoyé tel que saisi, car le backend le compare tel quel. |
| Renouvellement de session | `POST /auth/refresh`, avec un `requestId` pour pouvoir rejouer une tentative sans risque (refresh-recovery du backend). |
| Identité et validité de la session | `GET /users/me` |
| Déconnexion | `POST /auth/logout` |

Le navigateur n'appelle jamais le backend directement. Les route handlers Next.js :
- gardent les jetons en cookies `httpOnly` ;
- relaient uniquement les chemins `/partners/*` et quatre routes de messagerie (liste blanche, `lib/server/proxy-rules.ts`) ;
- avec `PARTNERS_API_MOCK=true`, simulent ces endpoints pour la démonstration locale.

## Parcours terrain disponible

La migration `1780000115000-PartnerFieldOperations` crée les organisations, membres, conducteurs démarchés, objectifs et rattachements des tickets de support. Après migration et démarrage du backend, définir `PARTNERS_API_MOCK=false` dans le portail.

| Usage | Endpoint `/api/v1/partners` |
|---|---|
| Espaces et droits | `GET /me/organizations`, `POST /organizations`, `GET /organizations/:id/capabilities` |
| Filleuls de l'agent connecté | `GET /organizations/:id/field/referrals`, `GET …/referrals/:userId`, `GET …/referrals/:userId/trips` |
| Objectif, et dossiers déjà ouverts par l'équipe (superviseurs, lecture seule) | `GET /organizations/:id/field/overview`, `GET /organizations/:id/field/leads` |
| Équipe | `GET /organizations/:id/field/members` (lecture pour les superviseurs) |
| Signalements | `GET /organizations/:id/field/tickets`, `POST /organizations/:id/field/tickets` |
| Opérations Zwanga | `GET /admin/organizations`, `POST /admin/field/organizations`, `GET /admin/organizations/:id/members?period=YYYY-MM` (avec objectif du mois), `POST /admin/organizations/:id/field/agents`, `DELETE /admin/organizations/:id/field/agents/:userId`, `PUT /admin/organizations/:id/field/targets/:agentId` (rôle admin) |

Un administrateur Zwanga crée l'équipe et les comptes agents depuis `zwanga-admin` (`/terrain-agents`). Pour un compte nouveau, il renseigne un PIN initial à 4 chiffres ; pour un compte Zwanga existant, son PIN reste le même. L'agent se connecte au portail partenaire avec son téléphone et son PIN. Ni l'agent ni le superviseur ne peuvent créer ou retirer des agents. L'objectif mensuel est attribué par l'administrateur avec `{ "period": "2026-11", "goal": 10 }`. Sans objectif attribué, le portail affiche « À définir ».

Le statut conducteur est lu depuis le compte Zwanga, la vérification d'identité, les véhicules et le premier trajet terminé. La correspondance se fait par numéro de téléphone congolais, dans ses formats acceptés par Zwanga. Les agents ne peuvent pas modifier ce statut. Les tickets terrain utilisent le service de support existant et restent rattachés à l'organisation.

### Filleuls des agents terrain (3 décembre 2026)

Un agent n'ajoute plus de conducteur à la main. La rubrique « Mes filleuls » (`/terrain`) affiche ses filleuls directs, conducteurs confirmés d'abord. La fiche `/terrain/:userId` montre le statut, les détails, les gains rapportés et les trajets.

- **Déploiement.** Les quatre routes `field/referrals` sont implémentées dans `zwanga-backend` (`src/partners/field-referrals.*`), sans migration. Déployer le backend avant le portail : d'ici là, la liste indique qu'une mise à jour du serveur est attendue.
- **Conducteur confirmé.** Compte conducteur actif, identité approuvée et véhicule actif : le même calcul que l'application (`users/profile-state.ts`).
- **Accès.** Chacun ne voit que ses propres filleuls, y compris un superviseur. Le filleul d'un autre agent renvoie 404.
- **Vie privée (§2.2).** Prénom et initiale seulement, jamais le téléphone dans la liste ni la fiche. Les trajets privés n'affichent ni départ ni arrivée. Les déplacements d'un filleul passager ne sont pas exposés.
- **Contact.** Deux canaux depuis la fiche :
  - **WhatsApp**, ajouté à la demande de l'utilisateur le 3 décembre 2026. C'est une dérogation assumée au §2.2 : le lien `wa.me` contient le numéro, que l'agent verra dans WhatsApp. `GET …/field/referrals/:userId/contact` renvoie `{ whatsappNumber }` seulement au clic, jamais dans la liste. Il exige une organisation active et un compte non restreint, est limité à 20 lectures par minute, et chaque lecture est journalisée sans le numéro. Le portail n'affiche pas le numéro et l'oublie à la fermeture du panneau. Sans numéro exploitable, il propose la messagerie Zwanga.
  - **Messagerie Zwanga** existante : `POST /conversations/direct`, `GET /conversations/:id/messages/page`, `POST /conversations/:id/messages`. Le numéro reste privé.
- **Gains.** Le programme rémunère les abonnements payés par le filleul et ses réservations payées comme passager. Les trajets qu'il conduit ne rapportent rien au parrain.
- **Objectif mensuel.** Le premier trajet d'un filleul compte, pour l'agent comme pour l'équipe. Un conducteur déjà démarché par l'équipe n'est compté qu'une fois.
- **Signalement.** Le ticket n'a pas de champ « filleul » : son prénom et son identifiant sont ajoutés au message.

Reste à décider : `POST …/field/leads` existe toujours côté backend, sans écran dans le portail. Sur « Mon équipe », les étapes « Démarchés » à « Prêts à conduire » portent encore sur les anciens dossiers.

### Cartes professionnelles et lien de parrainage (mise à jour du 8 décembre 2026)

- **Carte gérée par l’admin.** Dans l’administration, « Agents de terrain → Cartes d’agent » permet de préparer la photo, le prénom, le nom / postnom, d’enregistrer un brouillon, d’activer ou de désactiver la carte. Le rôle et l’équipe proviennent de l’affectation. Ces informations sont enregistrées sur l’adhésion et sont indépendantes du profil personnel : un changement de photo ou de nom depuis l’application ne modifie pas la carte. L’admin peut activer la carte sans vérification d’identité KYC. La photo, les noms, le compte et l’équipe actifs restent nécessaires ; `pending_kyc` ne constitue pas une suspension du compte. L’enregistrement réussi ferme la fenêtre. Les photos sont obligatoirement envoyées dans le bucket S3 privé configuré par `AWS_S3_BUCKET_NAME`, puis affichées via une URL HTTPS signée renouvelée à la lecture. Un stockage S3 indisponible laisse la carte inchangée et affiche une erreur.
- **Consultation par l’agent.** `/carte` est en lecture seule : aperçu, statut, présentation en plein écran, partage et copie du lien de vérification. Le statut est actualisé toutes les 30 secondes et au retour sur la page ; le QR et le plein écran sont masqués après une erreur ou une déconnexion. L’agent peut envoyer une demande de modification et consulter la réponse de l’admin.
- **Intitulé du badge.** Le bandeau affiche le poste : « Agent de terrain », « Superviseur terrain » ou « Chauffeur », sans mention « Carte d’agent ».
- **Photos S3.** Le préfixe des cartes terrain et chauffeur est `agents-profiles/` dans `medias-zwanga` (région `eu-central-1`). Le préfixe `profiles/` reste réservé aux photos personnelles. Le bucket et les accès AWS doivent être configurés aussi pour l’API locale ; aucune photo de carte ne doit être enregistrée en repli sur le disque local.
- **QR de vérification.** Le QR ouvre `/verifier/:cardId`, une page publique sans connexion et non indexée. Elle affiche « Agent Zwanga vérifié » avec la photo, le prénom, l'initiale du nom, le rôle et l'équipe, ou « Carte non valide ». Routes backend (`src/partners/field-agent-card.*`, sans migration) :
  - `GET …/field/card` pour l'agent ;
  - `GET /public/field-agents/:cardId` pour la page publique ;
  - `GET/PUT /partners/admin/organizations/:id/field/agents/:agentId/card` pour l’admin (`PUT` multipart : `firstName`, `lastName`, `status`, `photo` facultative ; JPEG, PNG ou WebP, 5 Mo maximum).

  L'identifiant de carte est l'UUID d'adhésion. La carte cesse d'être valide dès que l'adhésion, l'organisation ou le compte ne sont plus actifs, ou que l’admin désactive la carte. Le QR confirme la carte délivrée par l’admin et l’affectation terrain.
- **Profil personnel.** L’ancien relais `PUT /api/profile` reste une modification du compte personnel et n’est plus utilisé par l’écran de carte. Il ne peut pas modifier les champs de la carte, qui sont réservés aux routes admin.
- **Lien de parrainage.** La page « Parrainage » affiche le code et le lien de `GET /referrals/me` (relais en lecture seule). Elle permet de copier, partager (partage natif, ou WhatsApp sur ordinateur), faire scanner le QR en plein écran ou l'enregistrer en image PNG.
- **Carte chauffeur sur mobile.** L’admin prépare la carte dans « Utilisateurs → Fiche chauffeur → Carte professionnelle ». Le chauffeur la consulte dans l’application Zwanga, « Profil → Ma carte professionnelle ». Routes : `GET/PUT /admin/users/:userId/professional-card`, `GET /users/me/professional-card` (titulaire connecté) et `GET /public/professional-cards/:cardId` (JSON ou page HTML de vérification du QR). Les données sont séparées du profil personnel, les photos utilisent le même préfixe S3. L’activation exige noms, photo et compte chauffeur actif, sans KYC. Le mobile masque le QR hors connexion, pendant une lecture en cours ou après une révocation.
- **Migration et déploiement.** Appliquer `1780000158000-FieldCardsAndRequests` et `1780000159000-DriverProfessionalCards` avant le nouveau backend, puis mettre à jour l’admin, le portail et l’application mobile. Les anciennes cartes terrain calculées automatiquement depuis le profil deviennent des brouillons : l’admin doit les préparer et les activer explicitement. Ces deux migrations sont appliquées à la base locale de développement ; aucune migration de production ni aucun déploiement cloud n’a été effectué.

### Demandes de correction et de rattachement (8 décembre 2026)

- L’agent utilise `GET/POST /partners/organizations/:id/field/requests` : types `CARD_CHANGE` et `REFERRAL_CLAIM`, message de 10 à 1 500 caractères et `targetUserId` uniquement pour un filleul. Historique paginé de ses propres demandes, y compris pour un superviseur. Une demande identique en attente n’est pas créée deux fois.
- L’envoi et l’approbation d’une demande acceptent les comptes agents `active` ou `pending_kyc` avec `isActive=true` : le KYC n’est pas requis pour ces demandes. L’affectation et l’équipe terrain doivent rester actives ; les comptes suspendus ou désactivés restent refusés. Régression HTTP/PostgreSQL : recherche, création sans doublon, historique puis rattachement par l’admin pour un agent et un superviseur `pending_kyc`, ainsi que correction de carte et refus des comptes/équipes inactifs.
- « Réclamer un filleul » recherche un compte via `GET …/field/referral-candidates?search=…&page=…`. Au moins deux mots de deux caractères, recherche sur les champs de noms existants (`firstName`, `lastName`, ce dernier peut contenir le postnom), 20 résultats par page, noms complets et date d’inscription pour distinguer les homonymes, aucun téléphone ni coordonnées. Seuls les comptes actifs, sans parrain et autres que l’agent sont proposés. Limite : 15 recherches par minute.
- L’administration traite les demandes dans « Agents de terrain → Demandes » avec `GET /partners/admin/organizations/:id/field/requests` et `PUT …/requests/:requestId` (`status: APPROVED | REJECTED`, `note` de 10 à 300 caractères). L’auteur de la décision, sa date et sa réponse sont conservés. Une correction de carte ne peut être marquée traitée qu’après une sauvegarde admin postérieure à la demande.
- L’approbation d’un filleul appelle le service de parrainage existant dans **la même transaction** que la décision : pas d’auto-parrainage, de boucle, de remplacement d’un parrain existant ni de bonus à l’inscription. Deux agents peuvent réclamer un compte ; une seule attribution peut réussir. Une demande perdante reste à examiner et peut être refusée avec une explication. L’agent voit le rattachement dans sa liste de filleuls à son prochain rafraîchissement.

### Liste des filleuls sur téléphone et SMS groupé (9 décembre 2026)

- **Liste.** Le portail charge tous les filleuls de l’agent (`GET …/field/referrals?filter=all`, pages de 100, 20 pages au plus, soit 2 000 filleuls ; au-delà, un avertissement indique que seuls les plus récents sont affichés). Il les trie et les filtre sur l’appareil : recherche par prénom ou initiale ; tri par inscription (récents ou anciens), rôle, prénom, trajets ou gains ; période d’inscription (7, 30 ou 90 jours) ; rôle (conducteurs confirmés, devenir conducteur, passagers, indisponibles), avec le nombre de filleuls de chaque rôle. La vue et la sélection sont gardées pendant la session : le retour depuis une fiche ne perd rien. La liste s’actualise toutes les deux minutes quand la page est visible.
- **Recherche par numéro : non disponible.** Le 9 décembre 2026, le porteur du projet a choisi de ne pas modifier la route `field/referrals`, et le portail ne reçoit jamais le téléphone d’un filleul (§2.2). Taper des chiffres affiche cette explication. Pour l’ajouter, il faudrait une recherche côté serveur sur le numéro complet, qui ne renvoie jamais le numéro.
- **Sélection.** Un appui sur la photo (ou « Sélectionner ») coche un filleul ; « Tout sélectionner » porte sur la vue filtrée. Les filleuls au compte restreint ne sont pas sélectionnables. 100 filleuls au plus par envoi. Une barre fixe au-dessus du menu du bas ouvre l’envoi.
- **SMS envoyé par Zwanga.** `GET/POST /partners/organizations/:id/field/sms` (détails et codes dans le journal du backend, entrée du 9 décembre 2026). Le portail n’envoie que les identifiants des filleuls et le message ; il ne reçoit aucun numéro. Il affiche l’aperçu exact pour le premier filleul (préfixe « Prénom (agent Zwanga) : », lien « Stop SMS »), le nombre de SMS par filleul et les caractères restants. Il propose de remplacer les accents qui réduisent un SMS à 70 caractères, et refuse liens, accolades inconnues et messages de plus de deux SMS. Le résultat indique combien de filleuls recevront le SMS et, par motif, combien ne le recevront pas. Un second appui ou une reprise réseau ne renvoie pas le SMS (`requestId` stable pour un même contenu).
- **Activation.** Rien ne part tant que Zwanga n’a pas activé l’envoi (`SMS_MARKETING_ENABLED`, fournisseur et nom d’expéditeur configurés, `SMS_MARKETING_PROVIDER_CONFIRMED`, URL de désinscription). D’ici là, l’agent peut rédiger mais le bouton d’envoi reste inactif, avec une explication. Limites par défaut : 100 destinataires par envoi et 100 par agent et par jour (`SMS_MARKETING_FIELD_DAILY_LIMIT`). Un filleul déjà contacté par SMS ces derniers jours (agent ou campagne admin) est exclu. Envois uniquement entre 08:00 et 20:00, heure de Kinshasa ; sinon le SMS part à l’ouverture de la fenêtre.
- **Déploiement.** Appliquer la migration `1780000161000-FieldReferralSms`, déployer le backend, puis le portail. Avec un backend plus ancien, le panneau SMS indique que la fonction arrive avec la prochaine mise à jour du serveur. Les envois des agents apparaissent dans la liste des campagnes SMS de l’administration, où ils peuvent être annulés.

### Rapports journaliers modifiables (9 décembre 2026)

- **Écran.** La page « Rapports » montre d’abord la carte du jour : « Rédiger le rapport du jour », ou le rapport déjà envoyé avec « Modifier le rapport ». Viennent ensuite :
  - les jours sans rapport des 7 derniers jours, à rattraper ;
  - la liste des rapports envoyés, chacun avec « Modifier » ou « Clôturé » au-delà de 7 jours.

  Le formulaire s’ouvre dans un panneau. Le brouillon non envoyé est gardé sur l’appareil pendant la session et repris à la réouverture. Le bouton d’envoi reste inactif tant que rien n’a changé. Un superviseur voit aussi l’onglet « Équipe », en lecture seule.
- **Ce que voit l’agent.** Uniquement la dernière version, avec « Envoyé le … » ou « Modifié le … » (`createdAt`, `modifiedAt`). Le formulaire de modification indique que Zwanga garde une trace de chaque modification.
- **Routes.** `GET/POST /partners/organizations/:id/field/reports`, chemins et corps inchangés. La réponse ajoute `createdAt`, `modifiedAt` et `editableUntil`. Au-delà du délai, le POST renvoie 409 : le portail recharge la liste et explique dans le formulaire que le rapport est clôturé. Détails dans le journal du backend, entrée du 9 décembre 2026.
- **Administration.** Dans « Agents de terrain → Rapports », chaque rapport modifié porte « Modifié N fois » et un filtre « Modifiés ». « Historique · N versions » liste toutes les versions, datées, de la plus récente à l’envoi initial, en surlignant les champs changés par rapport à la version précédente. Routes : `GET /partners/admin/organizations/:id/field/reports` (avec `revisionCount`) et `GET …/field/reports/:reportId/revisions`.
- **Déploiement.** Appliquer la migration `1780000162000-FieldReportRevisions`, déployer le backend, puis le portail et zwanga-admin. Les rapports existants deviennent leur version 1 : leurs modifications antérieures ne sont pas retrouvables. Un rapport modifié avant la migration est signalé dans l’administration comme « modifié … avant la conservation des versions ». Avec un backend plus ancien, le portail fonctionne mais sans date de modification ni historique.

## Points d'attention découverts

1. **Une seule session par utilisateur.** Le backend ne stocke qu'un `accessToken` et un `refreshToken` par utilisateur (`users`). Se connecter au portail ferme donc la session de l'application mobile, et inversement. Le portail l'indique sur l'écran de connexion. À corriger côté backend (B2).
2. **Pas de connexion par OTP.** Le §10.2 demande « numéro de téléphone + OTP SMS ». Le backend propose téléphone + PIN, et n'utilise l'OTP que pour réinitialiser le PIN (B3).
3. **Le parrainage existe déjà** (`src/referrals`) :
   - un code par utilisateur ;
   - `referredByUserId` unique, donc déjà « un seul parrain par filleul » ;
   - récompenses sur abonnements et réservations ;
   - soldes en jetons `PTS` en `decimal(14,2)`.

   L'affiliation v1.1 doit s'appuyer dessus, et non créer un second système de codes. Les montants devront passer en entiers (§8.2).
4. **PawaPay et FlexPay sont déjà intégrés** (versements, webhooks signés, reprises, rapprochement). Le choix de l'agrégateur prévu au sprint 0 est fait de fait.
5. **KYC** : Didit et AWS Rekognition/Textract existent et sont réutilisables. **Agents terrain** : le rôle `marketer` existant donne accès au backoffice. Les agents terrain utilisent un compte utilisateur standard avec une appartenance limitée à leur équipe.

## Modifications du backend encore à prévoir

| # | Modification | Débloque |
|---|---|---|
| B1 | **Module partenaires terrain** sous `/api/v1/partners` : organisations, membres, capacités, conducteurs, objectifs, tickets. Implémenté dans `zwanga-backend` ; les autres catégories restent à développer. | terrain disponible |
| B2 | Sessions multiples par utilisateur (une par appareil ou client), pour que le portail ne déconnecte plus l'application mobile. | confort, pilote |
| B3 | Connexion par OTP SMS (§10.2), PIN facultatif pour les affiliés. | §10.2 |
| B4 | Lecture minimisée des filleuls (initiales, statut, dates ; jamais le numéro complet ni la pièce, §2.2) et rattachement d'un code à une communauté ou à un relais. | sprint 3 |
| B5 | Versements partenaires réutilisant PawaPay/FlexPay, avec clé d'idempotence fournie par l'appelant. | sprint 5 |
| B6 | `POST /partners/admin/organizations` : création d'une entreprise par un administrateur Zwanga. Implémenté dans `zwanga-backend`, pas encore déployé. | écran « Entreprises » de `zwanga-admin` |
| B7 | `POST /partners/admin/organizations/:id/managers` : rattachement d'un responsable ou d'un gestionnaire (compte existant ou nouveau compte). Implémenté, avec la migration `1780000121000-PartnerCompanyManagers`. | idem |
| B8 | `DELETE /partners/admin/organizations/:id/managers/:userId` : retrait d'un responsable ou d'un gestionnaire. Implémenté. | idem |
| B9 | **Module Flotte : véhicules** (§4, §14.1). En partie implémenté autrement : registre réel `partners/organizations/:id/fleet-registry` (véhicules, contrôle Zwanga, affectation, clôture, pause). Pièces, trajets et revenus par véhicule restent à faire. | rubriques Véhicules, Accueil |
| B10 | **Module Flotte : chauffeurs**. En partie implémenté autrement : contrats à forfait fixe par jour, semaine ou mois, versements déclarés par le conducteur et confirmés par la flotte (`fleet-assignments`). Le pourcentage, le compte avec primes et retenues, les retards calculés et la carte en direct ne sont pas retenus par le backend à ce jour. | rubrique Chauffeurs |
| B11 | **Compléments du registre** demandés par le portail et l'admin : voir [Changements backend demandés](#changements-backend-demandés-pour-la-flotte). | flotte réelle |

### B6 à B8 : entreprises créées par Zwanga

`zwanga-admin` appelle ces routes depuis la page « Entreprises » (`app/(admin)/companies`). Elles sont implémentées dans `zwanga-backend` (`src/partners`). Tant qu'elles ne sont pas déployées, l'écran indique que la mise à jour du serveur est en attente : il ne plante pas.

La contrainte `partner_members_role_check` n'acceptait que `ORG_ADMIN`, `FIELD_SUPERVISOR` et `FIELD_AGENT`. La migration `1780000121000-PartnerCompanyManagers` y ajoute `ORG_MANAGER`. Elle s'applique au déploiement avec `migration:run:prod`. Son annulation est refusée tant qu'un rattachement `ORG_MANAGER` existe.

Toutes les routes sont réservées à `ADMIN` et `SUPER_ADMIN`, avec `@SensitiveThrottle`, comme les routes terrain voisines dans `partners.controller.ts`.

**B6 : créer une entreprise**

- Corps de la requête : `{ displayName: string (2 à 160), legalName?: string (2 à 200), partnerTypes: ('FLEET_OWNER' | 'AFFILIATE')[] }`. Au moins une catégorie, sans doublon. `FIELD_MARKETING` est refusé : les équipes terrain passent par `POST /admin/field/organizations`.
- Création :
  - `legalType: 'COMPANY'`, pour que l'entreprise apparaisse dans `GET /admin/organizations?scope=COMPANY` ;
  - `status: 'ACTIVE'` d'emblée, puisque Zwanga crée l'espace lui-même ;
  - chaque catégorie à `ACTIVE` ;
  - aucun membre créé, et notamment pas l'administrateur appelant.
- Réponse `201` : `{ id, displayName, legalName, legalType, status, partnerTypes, createdAt }`, la même forme qu'un élément de `GET /admin/organizations`.

**B7 : rattacher un responsable ou un gestionnaire**

- Corps de la requête : celui de `CreateFieldAgentDto` (`accountMode`, `userId` ou `phone`/`firstName`/`lastName`/`initialPin`), avec `role: 'ORG_ADMIN' | 'ORG_MANAGER'` obligatoire.
- La logique de compte de `createFieldAgent` est reprise à l'identique dans `addCompanyManager`, sans modifier `createFieldAgent`. Une méthode privée commune pourra être extraite plus tard.
  - Un compte existant garde son profil et son PIN. Il est refusé s'il est inactif ou suspendu, s'il a un rôle admin ou marketer, ou s'il n'a pas de PIN ou de téléphone.
  - Un nouveau compte est un `PASSENGER` avec son PIN haché, son téléphone au format canonique et le conflit `23505` géré.
- L'espace doit exister et ne pas contenir `FIELD_MARKETING`. Un statut `CLOSED` renvoie `409`.
- Un membre `REMOVED` est réactivé avec le nouveau rôle. Un membre déjà `ACTIVE` renvoie `409`.
- Réponse `201` : `{ userId, name, phone, role, status }`.

**B8 : retirer un responsable ou un gestionnaire**

- Seuls les membres `ACTIVE` dont le rôle est `ORG_ADMIN` ou `ORG_MANAGER` peuvent être retirés ; les autres renvoient `404`. Le statut passe à `REMOVED` et le compte Zwanga reste intact.
- Retirer le dernier `ORG_ADMIN` actif renvoie `409` (« Rattachez d'abord un autre responsable »), pour qu'aucune entreprise ne reste sans responsable.
- Réponse `200` : `{ ok: true }`.

Pour un espace flotte, `capabilities` renvoie maintenant `fleet.registry` et les droits du registre : un responsable ou un gestionnaire y trouve le module Flotte réel, décrit ci-dessous. Les espaces d'affiliation n'ont encore que `organization.read`, donc seulement le tableau de bord de l'entreprise.

### Flotte réelle : registre, contrats et versements

Depuis la migration `1780000126000-FleetExternalPayments`, `GET /partners/organizations/:id/capabilities` renvoie pour un espace « Propriétaire de véhicules » (actif ou suspendu) la capacité `fleet.registry` et :

- `vehicles.read` pour tous les rôles de la flotte (ORG_ADMIN, ORG_MANAGER, FLEET_MANAGER, VIEWER, FINANCE_VIEWER) ;
- `vehicles.request`, `vehicles.assign_driver` et `fleet.payments.confirm` pour les responsables d'un espace actif.

Le portail affiche alors le module Flotte (`isRegistryFleet` dans `lib/navigation.ts`). Sans cette capacité, les rubriques Flotte indiquent que le module n'est pas encore disponible : aucune donnée n'est simulée.

| Écran | Fichier | Routes du backend |
|---|---|---|
| Accueil : parc, actions à traiter, versements des contrats en cours | `components/registry-dashboard.tsx` | `GET …/fleet-registry`, `GET …/fleet-assignments`, `GET …/fleet-assignments/:id/payments` (6 contrats au plus) |
| Véhicules : liste, filtres, ajout | `components/fleet-registry.tsx` | `GET` et `POST …/fleet-registry` |
| Fiche véhicule : étapes, contrat en cours, proposition de contrat, clôture, pause, historique | `components/registry-vehicle.tsx` | `POST …/fleet-registry/:id/assign`, `/close`, `/state` |
| Chauffeurs : contrats en cours, invitations, contrats terminés | `components/registry-drivers.tsx` | `GET …/fleet-assignments?before=` |
| Contrat : conditions, forfait, reçu, à confirmer, versements | `components/fleet-payments.tsx` | `GET …/fleet-assignments/:id/payments`, `POST …/payments/:paymentId/decide` |

Règles appliquées, identiques au backend :

- montants en centimes CDF, saisis en FC entiers (multiples de 100 centimes) ;
- une déclaration n'est comptée comme reçue qu'après confirmation ; un refus exige un motif ;
- un conducteur ne confirme jamais son propre versement, et une décision n'est jamais réécrite ;
- aucun retard, prorata ni pénalité n'est calculé, et aucun portefeuille n'est débité.

Les messages d'erreur du backend (déjà rédigés pour l'utilisateur) sont affichés tels quels. Le backend limite chaque route à 30 appels par minute et par utilisateur : l'accueil ne lit donc que les 6 contrats en cours les plus récents.

Côté `zwanga-admin` :

- « Contrôle des flottes » (`/fleet-registry`) utilise `GET /partners/fleet-registry/review` et `POST /partners/fleet-registry/:id/review`. Le contrôleur choisit le véhicule actif de même plaque via `GET /admin/vehicles`. Il voit alors le conducteur titulaire, seul à pouvoir accepter un contrat.
- « Crédit matériel » (`/asset-credits`) utilise `/asset-credits/*`.

Les pages `/flottes-controle` et `/credits` de ce portail font doublon avec ces écrans.

#### Changements backend demandés pour la flotte

1. **Conducteur éligible.** L'affectation exige l'identifiant (UUID) du conducteur, qui doit être le titulaire du véhicule Zwanga rattaché. Aucune route partenaire ne permet de le trouver : le propriétaire doit le demander à Zwanga, qui le lit dans « Contrôle des flottes ». Il faudrait renvoyer ce conducteur (identifiant et nom) dans `GET fleet-registry`, ou accepter une affectation par numéro de téléphone.
2. **Totaux dans la liste des contrats.** Il faudrait ajouter `confirmedMinor`, `declaredMinor` et le nombre de déclarations en attente à `GET fleet-assignments`. Cela signalerait les versements à confirmer de toute la flotte sans un appel par contrat.
3. **Projection des contrats.** Il manque `vehicleId`, `driverId`, `acceptedAt` et `endedAt`. Le portail rapproche aujourd'hui un contrat de son véhicule par la plaque, et ne peut pas afficher la date d'acceptation.
4. **Lecture unitaire et pagination.** Il faudrait `GET fleet-registry/:id` et une pagination au-delà de 100 véhicules.
5. **Notifications.** Le propriétaire n'est pas prévenu d'une invitation acceptée ou refusée, ni d'une déclaration de versement. Le conducteur n'est pas prévenu d'une décision.
6. **Suite de B9/B10 à re-spécifier.** Pièces des véhicules, trajets et revenus par véhicule, carte en direct avec consentement (§4.2) : ces fonctions doivent être redéfinies en cohérence avec le forfait fixe retenu.

### B9 et B10 : proposition initiale, non retenue

Le portail avait d'abord simulé un module Flotte inspiré d'Uber Fleet et de Yango Fleet. Il comprenait :
- une rémunération fixe ou au pourcentage ;
- un compte du chauffeur avec primes et retenues ;
- des retards calculés ;
- une carte en direct ;
- les revenus par véhicule.

Le backend a retenu un autre modèle, celui du registre décrit plus haut. La simulation a donc été retirée le 14 novembre 2026 : code, drapeau `PARTNERS_FLEET_PREVIEW` et dépendance Leaflet.

Trois fonctions de cette proposition restent à re-spécifier avec le backend, en cohérence avec le forfait fixe :
- **Pièces des véhicules** (§2.4) : carte rose, assurance, contrôle technique et autorisation de transport, avec leurs échéances.
- **Trajets et revenus par véhicule** (§4.3) : brut, commission, part du conducteur.
- **Carte en direct** (§4.2) : seulement pendant une affectation active et avec l'accord du conducteur, consultations journalisées, historique de 30 jours au plus. En production, elle nécessite un fournisseur de tuiles sous contrat.


### Zones terrain géographiques (8 décembre 2026)

L’administration affecte un centre géographique à chaque agent dans **Agents terrain → Zones**. Le rayon est fixé à **5 000 mètres** par le backend. Les anciens noms de quartiers restent lisibles ; ils ne deviennent pas des zones géographiques sans choix d’un point.

- `PUT /partners/admin/organizations/:id/field/agents/:agentId/zones` : `{ zones: ["Gombe"], coverage: { latitude: -4.325, longitude: 15.322 } }`. `coverage: null` retire le périmètre. L’écriture reste réservée aux administrateurs Zwanga.
- `GET /partners/organizations/:id/field/zones/live` : `{ coverage, zones, drivers, generatedAt, maxAgeSeconds: 120 }`. Chaque conducteur comporte `userId`, `firstName`, `lastNameInitial`, `latitude`, `longitude`, `recordedAt`.
- Le suivi exige une adhésion terrain et une organisation actives. Il renvoie tous les filleuls conducteurs de l’utilisateur dans sa zone, sans pagination, même pour un superviseur. Les collègues et leurs filleuls ne sont pas inclus.
- Les positions viennent de la découverte et des trajets en cours : la plus récente est sélectionnée avant le test PostGIS `ST_DWithin(..., 5000)`. Les positions de plus de deux minutes, les comptes restreints et les conducteurs ayant désactivé le partage sont exclus.
- Le portail interroge toutes les **5 secondes**, suspend les appels en arrière-plan et reprend au retour du réseau ou du focus. Les marqueurs sont masqués après une erreur, hors connexion ou après 15 secondes sans réponse fraîche. Il s’agit d’une actualisation périodique, pas d’un flux WebSocket.
- Migration backend requise : `1780000157000-FieldCoverage` (colonne nullable `partner_members.coverage`, validation du rayon et des coordonnées). Aucune migration ni mise en production n’est exécutée par cette modification.
- La carte utilise Leaflet et les tuiles OpenStreetMap, avec attribution. Le mode simulation retourne une zone vide et aucune position GPS fictive.

### Gains mensuels, classement global et bonus terrain (8 décembre 2026)

L’accueil des `FIELD_AGENT` et `FIELD_SUPERVISOR` affiche les commissions du mois à ce jour, leur part validée/en attente, les conducteurs inscrits, les conducteurs avec trajet, les trajets des filleuls et les contacts déclarés dans l’équipe. Le sélecteur de mois donne accès aux anciens mois ; le graphique et le tableau couvrent les douze mois se terminant au mois consulté. Actualisation toutes les 60 secondes et au retour au premier plan.

| Route backend | Usage |
| --- | --- |
| `GET /partners/organizations/:id/field/performance?period=YYYY-MM&page=1` | Gains privés de l’agent connecté, historique et classement global paginé par 20 agents |
| `GET /partners/admin/field/performance?period=YYYY-MM&page=1` | Classement global, premier et bonus déjà attribué ; admin uniquement |
| `POST /partners/admin/field/performance/bonus` | `{ period, userId, amountTokens, note }`, montant positif à deux décimales, message de 10 à 500 caractères ; admin uniquement |

Règles retenues avec le propriétaire du produit :

- Les mois suivent **Africa/Kinshasa (UTC+1)**. Le mois courant s’arrête à l’instant de lecture ; les mois futurs sont refusés.
- Les gains sont les `referral_rewards` enregistrés pendant le mois (`createdAt`) pour les filleuls ayant le rôle conducteur. `pending` et `available` sont inclus, `reversed` exclus et affichés séparément. Ce cumul ne dépend pas du solde ni des retraits. Les montants d’origine sont ventilés par devise, jamais additionnés entre devises. Une suspension ultérieure du conducteur ne supprime pas ses commissions historiques.
- Le classement réunit tous les agents/superviseurs actifs des équipes terrain actives. Une personne présente dans plusieurs équipes ne compte qu’une fois. Son score compte ses filleuls conducteurs dont le compte a été **créé pendant le mois** (`users.createdAt`), avec compte actif (`active` ou `pending_kyc`, `isActive=true`). Le premier trajet n’est pas requis pour le score.
- À égalité : nombre de ces conducteurs ayant terminé un trajet avant la fin de la période, puis date du dernier conducteur inscrit (score atteint le plus tôt), puis ancienneté de l’agent et identifiant pour un ordre déterministe. Zéro conducteur signifie non classé et non éligible au bonus.
- Les statistiques de contacts concernent l’équipe ouverte. Les gains, conducteurs et classements concernent l’agent dans toutes ses équipes. Le classement partenaire montre les prénoms/initiales et scores des collègues, aucun gain ni contact personnel.
- L’admin choisit le montant du **seul bonus du meilleur agent**, après clôture du mois, dans **Agents de terrain → Classement et bonus**. Les PTS correspondent aux jetons du portefeuille de parrainage. Le crédit disponible, son écriture de journal et l’attribution mensuelle sont dans la même transaction ; verrou mensuel et contraintes uniques empêchent les doubles crédits. Une répétition identique est idempotente, une attribution différente pour le même mois est refusée.
- Les rattachements tardifs ou changements d’éligibilité peuvent recalculer un ancien classement. Le gagnant, son score et le montant d’un bonus déjà attribué restent figés. Le bonus figure dans le mois récompensé, avec sa date réelle de crédit, séparément des commissions. Aucun montant ni gagnant définitif n’est annoncé avant attribution.

Migration backend : **`1780000160000-FieldPerformanceBonuses`** (`partner_field_bonuses`, index de lecture et unicité du journal). Appliquée uniquement sur PostgreSQL local pour la recette ; aucune migration en production. Vérifications : tests HTTP/PostgreSQL isolés des mois, gains, classement et crédit concurrent/rollback ; tests du portail ; TypeScript backend/admin et build portail ; parcours Chrome mobile et ordinateur avec API simulée (aucun bonus réel crédité).
