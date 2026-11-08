# Zwanga Hub Partner

Portail web (PWA Next.js) des partenaires Zwanga : propriétaires de véhicules, agents terrain et affiliés communautaires. Référence : cahier des charges v1.1 du 2 novembre 2026.

Stack : Next.js 16 (App Router), React 19, TypeScript strict, Tailwind CSS 4, Redux Toolkit / RTK Query, Zod, Vitest.

## Démarrer

```bash
npm install
cp .env.example .env.local
npm run dev            # http://localhost:3000
```

| Variable | Rôle |
|---|---|
| `ZWANGA_API_URL` | API zwanga-backend, appelée côté serveur uniquement. |
| `PARTNERS_API_MOCK` | `true` : endpoints `/partners/*` simulés tant que le backend ne les fournit pas. |
| `PARTNERS_AUTH_MOCK` | `true` : connexion de démonstration sans backend (PIN `0000`). Ignorée en production. |

Sans `zwanga-backend` lancé en local, mettre `PARTNERS_AUTH_MOCK=true` et `PARTNERS_API_MOCK=true` pour parcourir le portail.

## Ce qui est en place

- **Page de présentation** publique (`/`) : catégories de partenaires, parcours d'inscription, avantages. Les comptes agents terrain sont créés par un administrateur Zwanga ; l'agent se connecte directement.
- **Identité visuelle** tirée du logo Zwanga (`public/brand/`) : orange `#FF6418` et `#F34B02`, bleu `#0072AD`, vert anis `#C7DA3E`. Boutons et textes en orange approfondi `#C8450A` pour respecter le contraste AA.
- **Connexion** avec le compte Zwanga (téléphone et PIN). Session en cookies `httpOnly`, renouvellement automatique, protection CSRF.
- **Relais sécurisé** vers `zwanga-backend`, limité à `/partners/*`, avec simulation des endpoints du §14.
- **Espaces partenaires** : liste, création des catégories non terrain et changement d'espace. Les équipes terrain sont créées dans `zwanga-admin`.
- **Tableau de bord** : étapes d'onboarding numérotées (§3.1), lecture seule si l'espace est suspendu, cartes adaptées aux droits.
- **Menus construits à partir des capacités renvoyées par l'API** (§10.4) ; l'espace terrain permet de suivre les conducteurs, l'objectif mensuel, les membres et les tickets.
- **PWA** : installable avec l'icône Zwanga, page hors ligne. Pages publiques autour de 220 Ko compressés (cible du §10.2 : moins de 300 Ko).
- **i18n** : français complet ; lingala et swahili prêts à recevoir leur traduction.

À lire : [architecture](docs/architecture.md) et [intégration avec zwanga-backend](docs/integration-zwanga-backend.md), qui décrit le module terrain et les autres intégrations à prévoir.

## Vérifications

```bash
npm run typecheck
npm test
npm run build
```
