# Smart Contract Escrow - Aiken (Cardano eUTxO)

## Règles on-chain

| Redeemer | Conditions |
|---|---|
| `Release` | signature du `buyer` + paiement au `seller` (payment credential) |
| `Refund` | `validity_range` après `deadline` + paiement au `buyer` (payment credential) |

`Refund` **ne nécessite pas** la signature de l'acheteur.
N'importe quel wallet peut soumettre la tx (payer les frais) tant que les fonds
reviennent au buyer mémorisé dans le datum.

Une transaction ne peut dépenser qu'**un seul** UTxO escrow. Sans cette règle, un
seul paiement pourrait valider deux escrows (double satisfaction).

> Changer le contrat change son adresse : les escrows ouverts avec une ancienne
> version doivent être libérés ou remboursés avec cette ancienne version.

## Compilation

```bash
cd frontend/contracts/escrow
aiken check   # lance les tests
aiken build
```

Puis synchroniser `compiledCode` + `hash` dans `frontend/src/blockchain/escrowContract.ts`
et copier `plutus.json` vers `frontend/public/contracts/escrow.plutus.json`.

## Testnet

Deadline applicatif : 5 minutes (`prepareAdaPayment.ts`).
