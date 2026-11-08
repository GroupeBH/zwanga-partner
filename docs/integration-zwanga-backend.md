# Intégration avec zwanga-backend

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
- relaient uniquement les chemins `/partners/*` (liste blanche) ;
- avec `PARTNERS_API_MOCK=true`, simulent ces endpoints pour la démonstration locale.

## Parcours terrain disponible

La migration `1780000115000-PartnerFieldOperations` crée les organisations, membres, conducteurs démarchés, objectifs et rattachements des tickets de support. Après migration et démarrage du backend, définir `PARTNERS_API_MOCK=false` dans le portail.

| Usage | Endpoint `/api/v1/partners` |
|---|---|
| Espaces et droits | `GET /me/organizations`, `POST /organizations`, `GET /organizations/:id/capabilities` |
| Conducteurs et progression | `GET /organizations/:id/field/overview`, `POST /organizations/:id/field/leads` |
| Équipe | `GET /organizations/:id/field/members` (lecture pour les superviseurs) |
| Signalements | `GET /organizations/:id/field/tickets`, `POST /organizations/:id/field/tickets` |
| Opérations Zwanga | `GET /admin/organizations`, `POST /admin/field/organizations`, `GET /admin/organizations/:id/members?period=YYYY-MM` (avec objectif du mois), `POST /admin/organizations/:id/field/agents`, `DELETE /admin/organizations/:id/field/agents/:userId`, `PUT /admin/organizations/:id/field/targets/:agentId` (rôle admin) |

Un administrateur Zwanga crée l'équipe et les comptes agents depuis `zwanga-admin` (`/terrain-agents`). Pour un compte nouveau, il renseigne un PIN initial à 4 chiffres ; pour un compte Zwanga existant, son PIN reste le même. L'agent se connecte au portail partenaire avec son téléphone et son PIN. Ni l'agent ni le superviseur ne peuvent créer ou retirer des agents. L'objectif mensuel est attribué par l'administrateur avec `{ "period": "2026-11", "goal": 10 }`. Sans objectif attribué, le portail affiche « À définir ».

Le statut conducteur est lu depuis le compte Zwanga, la vérification d'identité, les véhicules et le premier trajet terminé. La correspondance se fait par numéro de téléphone congolais, dans ses formats acceptés par Zwanga. Les agents ne peuvent pas modifier ce statut. Les tickets terrain utilisent le service de support existant et restent rattachés à l'organisation.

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
