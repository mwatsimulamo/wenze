# WENZE - Marketplace Sécurisée sur Cardano

<div align="center">

**Une marketplace moderne et sécurisée construite pour la République Démocratique du Congo, intégrant la blockchain Cardano pour garantir la sécurité des transactions via un système d'escrow décentralisé.**

[![React](https://img.shields.io/badge/React-18.2.0-61DAFB?logo=react)](https://reactjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.2.2-3178C6?logo=typescript)](https://www.typescriptlang.org/)
[![Cardano](https://img.shields.io/badge/Cardano-Plutus-0033AD?logo=cardano)](https://cardano.org/)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL-3ECF8E?logo=supabase)](https://supabase.com/)

[Fonctionnalités](#fonctionnalités) • [Installation](#installation--démarrage) • [Escrow](#escrow-cardano) • [Contribution](#contribution)

</div>

---

## Caractéristiques Principales

- **Escrow Blockchain Cardano** : fonds verrouillés dans un smart contract Aiken (Plutus V3) jusqu'à confirmation de réception
- **Paiements en ADA** : Preprod Testnet via **Demeter** (API compatible Blockfrost)
- **Code secret de libération** : consommé uniquement après succès on-chain
- **Système de Points WZP** : récompenses après transaction réussie
- **Négociation de Prix** : chat intégré + propositions
- **Multi-langue** : Français et Swahili
- **Statistiques en Temps Réel** : données réelles depuis la base de données
- **Interface Moderne** : design fluide, optimisé mobile

## Architecture

### Frontend
- **Framework** : React 18 + TypeScript
- **Build Tool** : Vite
- **Styling** : TailwindCSS
- **Blockchain** : Lucid Evolution (`@lucid-evolution/lucid`) + Demeter Preprod
- **Smart Contracts** : Aiken Plutus V3 (`frontend/contracts/escrow`)
- **Routing** : React Router v6

### Backend & Infrastructure
- **Database** : Supabase (PostgreSQL)
- **Authentication** : Supabase Auth (Email/Password, Google OAuth)
- **API** : Supabase REST API + RPC
- **Blockchain Provider (testnet)** : Demeter Blockfrost-compatible endpoint
- **Blockchain Provider (mainnet)** : Blockfrost (optionnel)

## Installation & Démarrage

### Pré-requis

- Node.js (v18+)
- npm ou yarn
- Un compte [Supabase](https://supabase.com)
- Un projet **Demeter** (Preprod) pour l’API Cardano
- Un wallet Cardano CIP-30 (Nami, Eternl, Lace, etc.) sur **Preprod**

### 1. Configuration Supabase

1. Créez un projet Supabase
2. Appliquez les migrations dans `supabase/migrations/` (éditeur SQL ou CLI)
3. Récupérez :
   - `Project URL` → `VITE_SUPABASE_URL`
   - `anon public key` → `VITE_SUPABASE_ANON_KEY`

Migrations escrow / codes secrets importantes :
- `fix_order_release_codes_rls.sql`
- `mark_release_code_used_only_after_onchain_success.sql`
- `expire_stale_escrows_testnet.sql` (support applicatif testnet)
- `restrict_expire_stale_escrows_testnet.sql` (à exécuter juste après : réserve la fonction au backend)
- `harden_access_control.sql` (à exécuter après la mise en ligne du frontend correspondant : protège les emails, les droits admin, les commandes et les notes)
- `harden_rewards_and_messages.sql` (à exécuter en dernier, après la mise en ligne du frontend correspondant : protège les points WZP, les réclamations et les messages)

### 2. Configuration Demeter (Preprod)

1. Créez / ouvrez votre projet Demeter Preprod
2. Récupérez :
   - URL Blockfrost-compatible → `VITE_DEMETER_BLOCKFROST_URL_PREPROD`
   - Clé API → `VITE_DEMETER_BLOCKFROST_KEY_PREPROD`

Exemple d’URL :
```text
https://cardano-preprod.blockfrost-m1.demeter.run
```

Fallback accepté côté app : `VITE_BLOCKFROST_PROJECT_ID` (compatibilité ancienne config).

### 3. Configuration Frontend

```bash
git clone <repository-url>
cd wenze/frontend
npm install
cp .env.example .env   # ou créez .env manuellement
```

Variables `.env` recommandées :

```env
# Supabase
VITE_SUPABASE_URL=https://votre-projet.supabase.co
VITE_SUPABASE_ANON_KEY=votre-cle-publique-supabase

# Demeter Preprod (recommandé)
VITE_DEMETER_BLOCKFROST_URL_PREPROD=https://cardano-preprod.blockfrost-m1.demeter.run
VITE_DEMETER_BLOCKFROST_KEY_PREPROD=votre-cle-demeter

# Fallback optionnel
# VITE_BLOCKFROST_PROJECT_ID=preprod...

# Adresse escrow (optionnelle / info)
VITE_ESCROW_ADDRESS_TESTNET=addr_test1...
```

Lancer l’app :

```bash
npm run dev
```

Accessible sur `http://localhost:5173`

> Important : lancez les commandes git / npm depuis la **racine du monorepo** ou `frontend/` selon le cas.  
> Le dépôt Git principal est à la racine `wenze/` (pas le `.git` éventuel dans `frontend/`).

## Fonctionnalités

### Authentification
- Email / mot de passe
- Google OAuth
- Profils utilisateurs automatiques

### Gestion des Produits
- Création, édition, suppression
- Prix en ADA / FC
- Catégories multiples
- Statut marché :
  - `available` : achetable
  - `escrow_web2` : visible mais réservé (badge **En escrow**)
  - `sold` : vendu après libération réussie

### Transactions & Escrow
1. **Paiement** : l’acheteur verrouille les ADA dans le script (`Lock`)
2. **Confirmation vendeur** : statut `shipped` + génération du code secret
3. **Réception acheteur** : saisie du code → `Release` on-chain → fonds au vendeur
4. **Timeout testnet (5 min)** : `Refund` possible après deadline → fonds renvoyés à l’acheteur du datum
5. **Produit** : reste visible en escrow pendant le lock ; revient `available` si refund

### Système de Points WZP
- Points attribués par la base, une seule fois, quand la commande est terminée
- Solde visible dans le profil

### Messagerie
- Chat par commande
- Négociation de prix
- Présence / lecture

## Escrow Cardano

### Logique smart contract (Aiken / Plutus V3)

| Redeemer | Règles on-chain |
|---|---|
| `Release` | signature du **buyer** + paiement au **seller** (payment credential du datum) |
| `Refund` | `validity_range` après **deadline** + paiement au **buyer** du datum |

Notes Cardano importantes :
- Un script **ne pousse pas** l’argent tout seul.
- Après deadline, **n’importe quel wallet** peut soumettre `Refund` (payer les frais), tant que les fonds vont au buyer mémorisé dans le datum.
- Sur testnet, le deadline de lock est **5 minutes**.

### Flux applicatif

```text
Lock (acheteur)
  → produit: escrow_web2
  → commande: escrow_web2 / open

  ├─ Accord + livraison
  │    → code secret
  │    → verify_release_code (sans consommer)
  │    → Release on-chain
  │    → consume_release_code_after_release
  │    → commande: completed / produit: sold
  │
  └─ Pas d’accord / délai expiré
       → Refund on-chain vers buyer du datum
       → commande: cancelled / produit: available
```

### Compilation du contrat

```bash
cd frontend/contracts/escrow
aiken build
```

Puis synchroniser :
- `compiledCode` + `hash` dans `frontend/src/blockchain/escrowContract.ts`
- `plutus.json` → `frontend/public/contracts/escrow.plutus.json`

Hash actuel (V3) : `f5af499f02f911de09c33e1faff63f4721c64140cdf53f1e9383f93f`

## Structure du Projet

```
wenze/
├── frontend/
│   ├── src/
│   │   ├── blockchain/          # Lucid + escrow
│   │   │   ├── escrowContract.ts
│   │   │   ├── lucidService.ts
│   │   │   ├── prepareAdaPayment.ts
│   │   │   ├── prepareAdaRelease.ts
│   │   │   └── config.ts        # Demeter / Blockfrost
│   │   ├── components/
│   │   ├── context/
│   │   ├── pages/
│   │   └── utils/
│   ├── public/contracts/        # Artefacts Plutus
│   └── contracts/escrow/        # Source Aiken
├── backend/                     # API Express (optionnel)
├── supabase/
│   ├── migrations/
│   └── functions/
└── README.md
```

### Wallets Supportés

Nami, Eternl, Lace, Flint, Vespr, Yoroi et tout wallet compatible CIP-30.

## Déploiement (Vercel)

1. Importez le projet sur [Vercel](https://vercel.com), avec le **Root Directory** : `frontend`
2. Variables d’environnement (tous les environnements) :
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_DEMETER_BLOCKFROST_URL_PREPROD`
   - `VITE_DEMETER_BLOCKFROST_KEY_PREPROD`
   - (optionnel) `VITE_BLOCKFROST_PROJECT_ID`
3. Redeploy après toute modification des variables `VITE_*`

## État Actuel & Limitations

### Fonctionnel
- Authentification Supabase (Email/Password, Google OAuth)
- Gestion des produits (publication, édition, suppression)
- Types de prix (fixe ou négociable avec plage min-max)
- Disponibilité des services (disponible/indisponible)
- Négociation de prix + chat avec statut de lecture et présence en ligne
- Escrow Lock / Release / Refund (Preprod via Demeter)
- Code secret consommé seulement après succès on-chain
- Badge / statut produit `escrow_web2`
- Deadline testnet 5 minutes
- Système de points WZP (distribution automatique)
- Multi-langue (Français/Swahili)
- Statistiques en temps réel

### À améliorer
- Keeper backend dédié pour soumettre les `Refund` même sans page ouverte
- Optimisations perf / tests automatisés
- Passage mainnet (clés Blockfrost mainnet)

### Notes techniques
- Réseau courant : **Preprod**
- Lucid Evolution + Aiken Plutus V3
- Les anciens UTXO locked avec un **ancien hash de script** ne sont pas compatibles : refaire un paiement escrow après mise à jour du contrat

## Configuration Avancée

### Edge Functions Supabase

Le projet inclut une Edge Function pour l'envoi d'emails de notification :

- **Fonction** : `send-reward-notification`
- **Service** : Resend API
- **Configuration** : Voir `supabase/functions/send-reward-notification/README.md`

### Système d'Administration

Pour créer un compte administrateur et gérer les récompenses WZP :

1. Exécutez la migration `add_is_admin_to_profiles.sql`
2. Mettez à jour un profil avec `is_admin = true` dans Supabase
3. Accédez à `/admin/rewards` pour gérer les récompenses

## Contribution

1. Fork
2. Branche feature
3. Commit clair (ex. `feat: migrer Blockfrost vers Demeter et corriger l'escrow Cardano`)
4. PR

## Licence

Projet propriétaire. Tous droits réservés.

## Remerciements

- [Cardano](https://cardano.org/)
- [Demeter](https://demeter.run/)
- [Supabase](https://supabase.com/)
- [Lucid Evolution](https://github.com/Anastasia-Labs/lucid-evolution)
- [Aiken](https://aiken-lang.org/)

---

<div align="center">

*WENZE - L'avenir du commerce sécurisé en RDC*

</div> .
