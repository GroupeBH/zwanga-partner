# Intégration avec zwanga-backend

État au 2 novembre 2026, établi en lisant `zwanga-backend` (commit `79b6ac1`), **sans aucune modification de ce dépôt**.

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
- tant que `PARTNERS_API_MOCK=true`, simulent ces endpoints avec les contrats du §14.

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
5. **KYC** : Didit et AWS Rekognition/Textract existent et sont réutilisables. **Agents terrain** : le rôle `marketer` existe déjà.

## Modifications du backend à prévoir (aucune n'est faite)

| # | Modification | Débloque |
|---|---|---|
| B1 | **Module partenaires** sous `/api/v1/partners` selon le §14, en commençant par les endpoints que le portail appelle déjà : `GET /me/organizations`, `POST /organizations`, `GET /organizations/:id/capabilities` (contrats dans `lib/api/types.ts`). Le jour où il existe, mettre `PARTNERS_API_MOCK=false`. | tout le portail |
| B2 | Sessions multiples par utilisateur (une par appareil ou client), pour que le portail ne déconnecte plus l'application mobile. | confort, pilote |
| B3 | Connexion par OTP SMS (§10.2), PIN facultatif pour les affiliés. | §10.2 |
| B4 | Lecture minimisée des filleuls (initiales, statut, dates ; jamais le numéro complet ni la pièce, §2.2) et rattachement d'un code à une communauté ou à un relais. | sprint 3 |
| B5 | Versements partenaires réutilisant PawaPay/FlexPay, avec clé d'idempotence fournie par l'appelant. | sprint 5 |
