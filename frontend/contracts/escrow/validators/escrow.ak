//! Smart Contract Escrow pour WENZE (logique Cardano eUTxO standard)
//!
//! - Release : signature buyer + paiement au seller (payment credential du datum)
//! - Refund  : après deadline + paiement au buyer (payment credential du datum)
//! - Refund ne nécessite PAS la signature de l'acheteur :
//!   n'importe qui peut soumettre la tx (frais) tant que les fonds vont au buyer.
//! - Un seul UTxO escrow par transaction, pour qu'un même paiement ne puisse pas
//!   valider deux escrows (double satisfaction).

use aiken/collection/list
use aiken/crypto.{VerificationKeyHash}
use aiken/interval
use cardano/address.{VerificationKey, from_script, from_verification_key}
use cardano/assets.{from_lovelace, lovelace_of}
use cardano/transaction.{
  InlineDatum, Input, NoDatum, Output, OutputReference, Transaction, placeholder,
}

pub type EscrowDatum {
  order_id: ByteArray,
  buyer: VerificationKeyHash,
  seller: VerificationKeyHash,
  amount: Int,
  deadline: Int,
}

// Timestamp Unix en millisecondes

pub type EscrowRedeemer {
  Release
  // Libère les fonds au vendeur (signé par l'acheteur)
  Refund
}

// Rembourse l'acheteur (après deadline, soumission ouverte)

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

/// Vrai si l'UTxO dépensé est le seul input verrouillé par ce script.
fn is_only_escrow_input(inputs: List<Input>, own_ref: OutputReference) -> Bool {
  expect Some(own_input) =
    list.find(inputs, fn(input) { input.output_reference == own_ref })
  let own_credential = own_input.output.address.payment_credential
  list.count(
    inputs,
    fn(input) { input.output.address.payment_credential == own_credential },
  ) == 1
}

validator escrow {
  spend(
    datum: Option<EscrowDatum>,
    redeemer: EscrowRedeemer,
    utxo: OutputReference,
    ctx: Transaction,
  ) {
    when datum is {
      Some(escrow_datum) ->
        when redeemer is {
          Release -> and {
              is_only_escrow_input(ctx.inputs, utxo),
              list.has(ctx.extra_signatories, escrow_datum.buyer),
              paid_to_pkh(ctx.outputs, escrow_datum.seller, escrow_datum.amount),
            }
          Refund -> and {
              is_only_escrow_input(ctx.inputs, utxo),
              ctx.validity_range
                |> interval.is_entirely_after(escrow_datum.deadline),
              paid_to_pkh(ctx.outputs, escrow_datum.buyer, escrow_datum.amount),
            }
        }
      None -> False
    }
  }

  else(_) {
    fail
  }
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

const test_buyer = #"aa000000000000000000000000000000000000000000000000000000"

const test_seller = #"bb000000000000000000000000000000000000000000000000000000"

const test_thief = #"cc000000000000000000000000000000000000000000000000000000"

const test_script = #"dd000000000000000000000000000000000000000000000000000000"

const test_amount = 100_000_000

const test_deadline = 1000

fn test_datum(order_id: ByteArray) -> EscrowDatum {
  EscrowDatum {
    order_id,
    buyer: test_buyer,
    seller: test_seller,
    amount: test_amount,
    deadline: test_deadline,
  }
}

fn test_ref(index: Int) -> OutputReference {
  OutputReference {
    transaction_id: #"0000000000000000000000000000000000000000000000000000000000000001",
    output_index: index,
  }
}

fn escrow_input(index: Int, order_id: ByteArray) -> Input {
  Input {
    output_reference: test_ref(index),
    output: Output {
      address: from_script(test_script),
      value: from_lovelace(test_amount),
      datum: InlineDatum(test_datum(order_id)),
      reference_script: None,
    },
  }
}

fn wallet_input(index: Int, pkh: VerificationKeyHash) -> Input {
  Input { output_reference: test_ref(index), output: pay_to(pkh, 5_000_000) }
}

fn pay_to(pkh: VerificationKeyHash, lovelace: Int) -> Output {
  Output {
    address: from_verification_key(pkh),
    value: from_lovelace(lovelace),
    datum: NoDatum,
    reference_script: None,
  }
}

fn test_tx(
  inputs: List<Input>,
  outputs: List<Output>,
  signatories: List<VerificationKeyHash>,
  valid_from: Int,
) -> Transaction {
  Transaction {
    ..placeholder,
    inputs,
    outputs,
    extra_signatories: signatories,
    validity_range: interval.after(valid_from),
  }
}

fn run(
  index: Int,
  order_id: ByteArray,
  redeemer: EscrowRedeemer,
  tx: Transaction,
) -> Bool {
  escrow.spend(Some(test_datum(order_id)), redeemer, test_ref(index), tx)
}

test release_pays_seller() {
  let tx =
    test_tx(
      [escrow_input(0, "A"), wallet_input(1, test_buyer)],
      [pay_to(test_seller, test_amount), pay_to(test_buyer, 4_700_000)],
      [test_buyer],
      0,
    )
  run(0, "A", Release, tx)
}

test refund_after_deadline_by_anyone() {
  let tx =
    test_tx(
      [escrow_input(0, "A"), wallet_input(1, test_thief)],
      [pay_to(test_buyer, test_amount), pay_to(test_thief, 4_700_000)],
      [test_thief],
      2000,
    )
  run(0, "A", Refund, tx)
}

test release_without_buyer_signature_is_rejected() {
  let tx =
    test_tx(
      [escrow_input(0, "A")],
      [pay_to(test_seller, test_amount)],
      [test_thief],
      0,
    )
  !run(0, "A", Release, tx)
}

test release_not_paying_seller_is_rejected() {
  let tx =
    test_tx(
      [escrow_input(0, "A")],
      [pay_to(test_buyer, test_amount)],
      [test_buyer],
      0,
    )
  !run(0, "A", Release, tx)
}

test refund_before_deadline_is_rejected() {
  let tx =
    test_tx([escrow_input(0, "A")], [pay_to(test_buyer, test_amount)], [], 500)
  !run(0, "A", Refund, tx)
}

test refund_to_thief_is_rejected() {
  let tx =
    test_tx([escrow_input(0, "A")], [pay_to(test_thief, test_amount)], [], 2000)
  !run(0, "A", Refund, tx)
}

// Un seul remboursement pour deux escrows : le voleur garderait le second.
test double_refund_with_one_payment_is_rejected() {
  let tx =
    test_tx(
      [escrow_input(0, "A"), escrow_input(1, "B")],
      [pay_to(test_buyer, test_amount), pay_to(test_thief, test_amount)],
      [],
      2000,
    )
  !run(0, "A", Refund, tx) && !run(1, "B", Refund, tx)
}

// Un seul paiement pour deux commandes : l'acheteur récupérerait la seconde.
test double_release_with_one_payment_is_rejected() {
  let tx =
    test_tx(
      [escrow_input(0, "A"), escrow_input(1, "B")],
      [pay_to(test_seller, test_amount), pay_to(test_buyer, test_amount)],
      [test_buyer],
      0,
    )
  !run(0, "A", Release, tx) && !run(1, "B", Release, tx)
}
