# Smart Contract Escrow - Aiken (Cardano eUTxO)

## Règles on-chain

| Redeemer | Conditions |
|---|---|
| `Release` | signature du `buyer` + paiement au `seller` (payment credential) |
| `Refund` | `validity_range` après `deadline` + paiement au `buyer` (payment credential) |

`Refund` **ne nécessite pas** la signature de l'acheteur.
N'importe quel wallet peut soumettre la tx (payer les frais) tant que les fonds
reviennent au buyer mémorisé dans le datum.

## Compilation

```bash
cd frontend/contracts/escrow
aiken build
```

Puis synchroniser `compiledCode` + `hash` dans `frontend/src/blockchain/escrowContract.ts`
et copier `plutus.json` vers `frontend/public/contracts/escrow.plutus.json`.

## Testnet

Deadline applicatif : 5 minutes (`prepareAdaPayment.ts`).
