# Architecture du portail

## Vue d'ensemble

```
Navigateur (PWA)  ──►  Next.js (route handlers)  ──►  zwanga-backend (NestJS)
   RTK Query            /api/auth/*  connexion, session    /auth/*, /users/me
   cookies httpOnly     /api/backend/partners/*  relais    /partners/* (à créer, B1)
                        └─ simulation si PARTNERS_API_MOCK=true
```

## Décisions

**Jetons hors de portée du JavaScript.** Les jetons Zwanga sont en cookies `httpOnly` et `SameSite=Strict`, et le jeton de rafraîchissement est limité à `/api`. Une faille XSS ne peut pas les lire (`zwanga-admin`, lui, les garde dans un cookie lisible en JS). Toute requête modifiante exige l'en-tête `x-zp-csrf` et une origine identique (§12.4).

**Le relais n'est pas un proxy ouvert.** `/api/backend/*` ne laisse passer que `partners/*`. Les segments `..`, encodés ou vides sont refusés. Seuls `Content-Type`, `X-Request-Id` et `Content-Disposition` sont renvoyés au navigateur, jamais `Set-Cookie`.

**Renouvellement de session.** Le backend fait tourner le jeton de rafraîchissement à chaque appel. Les requêtes parallèles partagent donc un seul renouvellement, avec un `requestId` pour qu'une tentative interrompue puisse être rejouée.

**Simulation fidèle.** `lib/server/mock/partners-mock.ts` reproduit les formes de réponse, les codes d'erreur et les règles d'accès attendues du backend (§11.2) :
- refus identique pour une organisation étrangère ou inexistante ;
- seules les permissions d'onboarding sont ouvertes avant activation ;
- lecture seule si l'organisation est suspendue ;
- module flotte coupé par défaut.

Le portail n'aura donc rien à changer au branchement du vrai backend. Les données simulées vivent en mémoire du serveur et disparaissent au redémarrage.

**Menus = capacités de l'API (§10.4).** `lib/navigation.ts` affiche une section seulement si `/capabilities` renvoie l'une de ses permissions. Le portail ne recalcule pas les droits ; l'API refuse de toute façon ce qui n'est pas permis.

**Domaine partagé.** `lib/domain/` contient :
- `money.ts` : montants en entiers par devise, arrondis versionnés, sans float ;
- `catalog.ts` : catégories, rôles, permissions et codes de fonctionnalités du cahier des charges.

Ces fichiers peuvent être copiés tels quels dans le backend pour garder un vocabulaire commun.

**Terrain (§10.2).**
- PWA installable : manifeste (`app/manifest.ts`, `id` stable) et service worker (`public/sw.js`). Les pages se chargent par le réseau d'abord, avec une page hors ligne en secours. `/_next/static`, `/icons` et `/brand` viennent du cache. `/api` n'est jamais mis en cache.
- Installation : bouton « Installer l'application » dans le menu quand le navigateur la propose (Android, ordinateur). Sur iPhone et iPad, une consigne indique le chemin Partager → « Sur l'écran d'accueil ». Rien n'apparaît une fois l'application installée (`lib/install-prompt.ts`).
- Réseau mobile : les écrans affichés se rechargent au retour de la connexion (`refetchOnReconnect`). La messagerie ne sonde pas le serveur quand l'application est en arrière-plan.
- Vérifié le 3 décembre 2026 sur le build de production, dans Chrome : aucune erreur d'installabilité, `beforeinstallprompt` émis, page contrôlée par le service worker, page hors ligne affichée avec son logo.
- Connexion à 207 Ko et présentation à 218 Ko compressés, mesurés sur le build de production (cible : moins de 300 Ko).
- Textes externalisés dans `lib/i18n/messages/`. Le français est complet. Le lingala et le swahili sont branchés mais vides, en attente d'une traduction professionnelle, avec repli automatique sur le français.

**Mode démonstration.** Avec `PARTNERS_AUTH_MOCK=true`, on peut se connecter sans backend : PIN `0000`, n'importe quel numéro. Ce mode est refusé en production quelle que soit la variable.
