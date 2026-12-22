# Uhakika

**Voyez-le, vérifiez-le, puis payez.**

Uhakika (« certitude » en swahili) est un marché en ligne pour tous les produits à Goma, en République démocratique du Congo. L'acheteur trouve un produit, discute le prix, rencontre le vendeur, vérifie, puis paie en cash ou par mobile money.

[![Uhakika](frontend/public/partage.jpg)](https://wenze-vhzs.vercel.app)

**[Voir le site](https://wenze-vhzs.vercel.app)** · [Vidéo de présentation](frontend/public/video/uhakika-large.mp4) · [Nouveautés](CHANGELOG.md) · [Installation](#installation) · [Option Cardano](#option-cardano-bientôt)

> Version **0.9.0 (bêta)**. Uhakika est le nouveau nom, encore provisoire, de Wenze. Le dépôt et certains fichiers gardent l'ancien nom.

## Ce que l'on peut faire

### Acheter
- Chercher par mots, prix ou quartier, par exemple « chaussures moins de 50 000 »
- Filtrer selon la catégorie : à louer ou à vendre, stockage, marque, quartier
- Voir le prix en francs congolais ou en dollars, et **proposer son prix sur le produit**
- Trouver le vendeur sur la carte ou dans un marché, et lui écrire sur WhatsApp
- Suivre une liste de contrôle avant de payer
- Garder des produits dans un panier rangé par boutique

### Vendre
- Publier gratuitement, avec des questions adaptées à chacune des 12 catégories
- Ouvrir une boutique avec adresses, horaires, moyens de paiement et livraison
- Créer des collections et partager ses produits dans les groupes et statuts WhatsApp
- Suivre les quantités et marquer les produits vendus

### Compte
- Connexion par email ou avec Google
- Interface en français, avec une partie en swahili

Consulter les annonces et contacter un vendeur sur WhatsApp ne demande pas de compte.

## Comment se passe un achat

1. **Choisir** un produit et comparer.
2. **Discuter** le prix et fixer un rendez-vous dans un lieu public, en journée.
3. **Vérifier** le produit en main, point par point.
4. **Payer** en cash ou par mobile money. Si le produit ne convient pas, repartir sans payer.

Uhakika ne reçoit pas cet argent : le paiement se fait directement entre l'acheteur et le vendeur.

## Technique

| Partie | Outils |
|---|---|
| Site | React 18, TypeScript, Vite, Tailwind CSS, React Router 6 |
| Carte | Leaflet et OpenStreetMap |
| Données et comptes | Supabase (PostgreSQL, Auth, Storage) |
| Aperçus WhatsApp et Facebook | Fonction Vercel `frontend/api/apercu.js` |
| Option Cardano | Aiken (Plutus V3), Lucid Evolution, Demeter (Preprod) |

```text
wenze/
├── frontend/
│   ├── api/                      Aperçus des liens partagés
│   ├── contracts/escrow/         Contrat Aiken
│   ├── public/                   Images, vidéo, contrat compilé
│   └── src/
│       ├── blockchain/           Paiement, libération et remboursement Cardano
│       ├── components/uhakika/   Éléments du marché
│       ├── pages/
│       └── utils/                Catégories, formulaires, recherche, prix, boutiques
├── backend/                      API Express, facultative
├── supabase/
│   ├── migrations/               Scripts SQL
│   └── functions/                Email de récompense
├── supabase_schema.sql           Tables de départ
└── CHANGELOG.md
```

## Installation

Il faut Node.js 18 ou plus récent, et un projet [Supabase](https://supabase.com).

```bash
git clone https://github.com/mwatsimulamo/wenze.git
cd wenze/frontend
npm install
cp .env.example .env
npm run dev
```

Remplissez `.env` avant la dernière commande. Le site s'ouvre sur `http://localhost:5173`.

### Base de données

Exécutez `supabase_schema.sql` dans l'éditeur SQL de Supabase, puis les scripts de `supabase/migrations/`. Le guide des colonnes de base est dans [README_MIGRATIONS.md](supabase/migrations/README_MIGRATIONS.md).

Terminez par ces scripts, dans cet ordre :

| Script | Rôle |
|---|---|
| `harden_access_control.sql` | Protège profils, droits admin, commandes et notes |
| `harden_rewards_and_messages.sql` | Protège points, réclamations et messages |
| `create_shops.sql` | Boutiques |
| `add_payment_and_delivery.sql` | Moyens de paiement et livraison |
| `add_stock_and_collections.sql` | Quantités et collections |
| `add_dollar_price_and_places.sql` | Prix en dollars, marchés et carte |
| `add_listing_details.sql` | Questions de chaque catégorie |
| `create_moderation.sql` | Signalements, annonces masquées, comptes suspendus et journal |

`repair_shop_access.sql` sert à réparer les droits des boutiques et les profils manquants. Exécutez-le si `create_shops.sql` a été relancé après les autres.

Pour l'escrow, exécutez aussi `fix_order_release_codes_rls.sql`, `mark_release_code_used_only_after_onchain_success.sql`, `expire_stale_escrows_testnet.sql`, puis `restrict_expire_stale_escrows_testnet.sql`.

### Mise en ligne

Sur [Vercel](https://vercel.com), choisissez `frontend` comme **Root Directory** et ajoutez les variables de `.env.example`. Après un changement de variable, relancez un déploiement. Chaque fusion dans `master` met le site à jour.

### Administration

Mettez `is_admin = true` sur un profil dans Supabase. Cette personne se connecte alors sur `/admin`, dans une interface séparée du marché. Elle peut traiter les signalements, masquer une annonce, suspendre un compte et marquer une boutique comme visitée. Chaque décision entre dans un journal.

## Option Cardano (bientôt)

Le paiement protégé sur Cardano bloque l'argent dans un contrat jusqu'à la réception du produit. Il restera **une option** : personne n'en a besoin pour acheter ou vendre.

**Il fonctionne aujourd'hui en démonstration, sur le réseau de test Preprod.** Les ADA de test ne valent rien : ne remettez jamais un vrai produit contre eux. Seules les annonces dont le titre commence par « Démo » peuvent être payées ainsi. La démonstration demande un wallet compatible CIP-30 réglé sur Preprod, comme Eternl, Lace, Nami, Vespr ou Yoroi.

Les points WZP récompensent les échanges terminés. La base les attribue une seule fois par commande.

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

Après une mise à jour du contrat, les fonds bloqués avec l'ancien hash ne sont pas compatibles : il faut refaire un paiement de test.

## Limites connues

- La confiance repose sur le rendez-vous et le contrôle : l'identité des vendeurs n'est pas vérifiée.
- Le contrat n'a pas d'arbitre. Après le délai, l'acheteur peut être remboursé même si le produit a été remis.
- Les remboursements automatiques demandent encore qu'une page soit ouverte.
- Le passage au réseau principal de Cardano n'est pas fait.

## Versions

Le projet suit le format majeure.mineure.correctif. La version 1.0.0 marquera le lancement public. Chaque changement est noté dans le [CHANGELOG](CHANGELOG.md).

## Contribuer

1. Créez une branche depuis `master`.
2. Écrivez un message de commit clair.
3. Ouvrez une pull request qui explique le changement.

## Licence

Projet propriétaire. Tous droits réservés.

## Remerciements

[OpenStreetMap](https://www.openstreetmap.org/), [Supabase](https://supabase.com/), [Cardano](https://cardano.org/), [Demeter](https://demeter.run/), [Lucid Evolution](https://github.com/Anastasia-Labs/lucid-evolution) et [Aiken](https://aiken-lang.org/).
