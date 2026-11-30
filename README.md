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
- **Module Flotte** (§4), branché sur le registre réel de `zwanga-backend` (capacité `fleet.registry`) :
  - **Accueil** : véhicules en service, disponibles, en attente d'accord ou en contrôle Zwanga ; actions à traiter ; versements des contrats en cours.
  - **Véhicules** : ajout (contrôlé ensuite par Zwanga), fiche avec étapes, proposition de contrat à forfait fixe par jour, semaine ou mois, annulation, clôture, suspension des affectations.
  - **Chauffeurs** : contrats en cours, invitations et contrats terminés ; pour chaque contrat, les versements déclarés par le conducteur, à confirmer ou refuser avec un motif.
  - Les versements se font hors Zwanga : aucun prélèvement, partage de revenus ni retard calculé. Détails et changements backend demandés : `docs/integration-zwanga-backend.md`.
  - Sans le registre côté serveur, les rubriques Flotte indiquent que le module n'est pas encore disponible ; aucune donnée Flotte n'est simulée.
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

## Déploiement GitLab → Vercel

La pipeline [`.gitlab-ci.yml`](.gitlab-ci.yml) vérifie chaque branche et merge request (types, tests, build). Après chaque push sur `master` (même si une merge request est ouverte depuis cette branche), elle construit l'application avec Vercel CLI et déploie le résultat en production. Un échec des vérifications bloque le déploiement. Les déploiements automatiques de l'intégration Git Vercel sont désactivés dans [`vercel.json`](vercel.json) pour éviter deux déploiements du même commit.

À configurer une seule fois :

1. Créer le projet Vercel, avec le dépôt à la racine et Node.js 24, puis le lier localement avec `npx vercel link`. Le fichier `.vercel/project.json` fournit `orgId` et `projectId` ; il reste ignoré par Git.
2. Dans **GitLab → Settings → CI/CD → Variables**, ajouter `VERCEL_TOKEN`, `VERCEL_ORG_ID` et `VERCEL_PROJECT_ID` (type *Variable*, visibilité *Masked and hidden* si disponible, **Protected**, sans restriction de portée d'environnement). Créer le jeton dans Vercel avec la portée la plus limitée disponible pour ce projet ou cette équipe. Protéger aussi `master` dans **Settings → Repository → Protected branches** : sinon les variables *Protected* ne sont pas transmises et le job s'arrête sur « Variable GitLab manquante ». Mettre `master` comme branche par défaut dans **Settings → Repository → Branch defaults**.
3. Dans **Vercel → Project → Settings → Environment Variables**, définir pour **Production** `ZWANGA_API_URL` sur l'URL HTTPS publique de `zwanga-backend` terminée par `/api/v1`, `PARTNERS_API_MOCK=false` et `PARTNERS_AUTH_MOCK=false`. L'API doit être joignable par les fonctions Vercel.

La pipeline ne crée pas le projet Vercel et ne fait pas de déploiement de prévisualisation. Le déploiement de production démarre au prochain push sur `master` une fois les variables et la protection de branche configurées. L'URL du déploiement apparaît dans le journal du job `deploy_production`.
