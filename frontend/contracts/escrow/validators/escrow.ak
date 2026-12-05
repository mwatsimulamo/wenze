//! Smart Contract Escrow pour WENZE (logique Cardano eUTxO standard)
//!
//! - Release : signature buyer + paiement au seller (payment credential du datum)
//! - Refund  : après deadline + paiement au buyer (payment credential du datum)
//! - Refund ne nécessite PAS la signature de l'acheteur :
//!   n'importe qui peut soumettre la tx (frais) tant que les fonds vont au buyer.

use aiken/collection/list
use aiken/crypto.{VerificationKeyHash}
use aiken/interval
use cardano/address.{VerificationKey}
use cardano/assets.{lovelace_of}
use cardano/transaction.{Output, OutputReference, Transaction}

pub type EscrowDatum {
  order_id: ByteArray,
  buyer: VerificationKeyHash,
  seller: VerificationKeyHash,
  amount: Int,
  deadline: Int, // Timestamp Unix en millisecondes
}

pub type EscrowRedeemer {
  Release // Libère les fonds au vendeur (signé par l'acheteur)
  Refund  // Rembourse l'acheteur (après deadline, soumission ouverte)
}

fn paid_to_pkh(
  outputs: List<Output>,
  pkh: VerificationKeyHash,
  min_lovelace: Int,
) -> Bool {
  list.any(
    outputs,
    fn(output) {
      when output.address.payment_credential is {
        VerificationKey(hash) ->
          hash == pkh && lovelace_of(output.value) >= min_lovelace
        _ -> False
      }
    },
  )
}

validator escrow {
  spend(
    datum: Option<EscrowDatum>,
    redeemer: EscrowRedeemer,
    _utxo: OutputReference,
    ctx: Transaction,
  ) {
    when datum is {
      Some(escrow_datum) -> {
        when redeemer is {
          Release -> {
            and {
              list.has(ctx.extra_signatories, escrow_datum.buyer),
              paid_to_pkh(ctx.outputs, escrow_datum.seller, escrow_datum.amount),
            }
          }
          Refund -> {
            and {
              ctx.validity_range |> interval.is_entirely_after(escrow_datum.deadline),
              paid_to_pkh(ctx.outputs, escrow_datum.buyer, escrow_datum.amount),
            }
          }
        }
      }
      None -> False
    }
  }
}
