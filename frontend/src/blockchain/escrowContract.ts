/**
 * Smart Contract Escrow WENZE — Lucid Evolution + Aiken Plutus V3
 *
 * Logique Cardano eUTxO standard :
 * - Release : signature buyer + paiement au seller (pkh du datum)
 * - Refund  : après deadline + paiement au buyer (pkh du datum)
 * - Un seul UTxO escrow par transaction (pas de release/refund groupé)
 * - Refund : n'importe quel wallet peut soumettre (payer les frais)
 *   tant que les fonds vont au buyer mémorisé dans le datum.
 */

import {
  Data,
  Constr,
  fromText,
  getAddressDetails,
  validatorToAddress,
  validatorToScriptHash,
  applyDoubleCborEncoding,
  credentialToAddress,
  keyHashToCredential,
  type LucidEvolution,
  type UTxO,
  type SpendingValidator,
  type Network,
} from '@lucid-evolution/lucid';
import { adaToLovelace, getLucid } from './lucidService';

/** compiledCode Aiken v1.1.21 — escrow.escrow.spend (Plutus V3) */
const ESCROW_COMPILED_CODE =
  '5903c301010029800aba2aba1aba0aab9faab9eaab9dab9a488888896600264653001300800198041804800cdc3a400530080024888966002600460106ea800e2653001300d00198069807000cdc3a400091119912cc004c00c0062b3001300f37540150028b20208acc004c0200062b3001300f37540150028b20208b201a40342b30013001300c375400519800980818069baa00291808980918091809000c8c044c048c048006460226024002911119912cc004c01cc048dd50074566002660026eb0c058c04cdd5005804c5660026466446600400400244b30010018a508acc004cdc79bae30190010038a51899801001180d000a028405c6eb0c05cc060c060c060c060c060c060c060c060c050dd50061bae30033013375400d198009bac300430133754017375c600860266ea801a6eb4c014c04cdd500320048a50404514a0808a2b3001330013758602c60266ea802c0262b30013232332259800980800144c9660026022602e6ea8c020c060dd5180d980c1baa005899b88002001899b8900200140586eb4c068c05cdd5001c566002601600514a114a280a9015180a1baa001375a60306032603260326032602a6ea8020c05cc050dd5180b980a1baa0013016301730173017301730173017301730133754017198009bac300430133754017375c600660266ea801a6eb4c014c04cdd500320048a50404514a080890111111919800800802112cc00400629422b30013232598009806180b9baa0018acc004cdc79bae301b3018375400200d13371200a6466446600400400244b3001001801c4c8cc896600266e45221000028acc004cdc7a441000028800c01901c44cc014014c08801101c1bae301b001375a6038002603c00280e0c8c8cc004004dd59805980d9baa0052259800800c00e2646644b3001337229101000028acc004cdc7a441000028800c01901d44cc014014c08c01101d1bae301c0013756603a002603e00280e852f5bded8c0290004528202c8a5040586034602e6ea8c068c05cdd5000980c800c528c4cc008008c068005014202e223259800980418099baa00189918071919800800802912cc0040062900044cc896600266ebcc070c064dd5180e180c9baa30093019375400400b133700002900144005017180d00099801001180d800a030301730143754602e60286ea8c010c050dd5180b980a1baa0018b202432330010010032259800800c530103d87a80008992cc004cdd7980c980b1baa001004899ba548000cc0600052f5c1133003003301a0024050603000280b114a08058c030dd50040c024dd5001c590070c020004c00cdd5004452689b2b200201';

const ESCROW_SCRIPT_HASH = 'f5af499f02f911de09c33e1faff63f4721c64140cdf53f1e9383f93f';

export interface EscrowDatum {
  order_id: string;
  buyer: string;
  seller: string;
  amount: bigint;
  deadline: bigint;
}

export type EscrowRedeemer = 'Release' | 'Refund';

const escrowAddressCache = new Map<string, string>();

const getNetwork = (lucid: LucidEvolution): Network => {
  const network = lucid.config().network;
  if (!network) {
    throw new Error('Réseau Lucid non configuré');
  }
  return network;
};

export const getEscrowValidator = (): SpendingValidator => ({
  type: 'PlutusV3',
  script: applyDoubleCborEncoding(ESCROW_COMPILED_CODE),
});

/**
 * Adresse du script escrow (Plutus V3 Aiken)
 */
export const getEscrowAddress = async (lucid: LucidEvolution): Promise<string> => {
  const network = getNetwork(lucid);
  const cached = escrowAddressCache.get(network);
  if (cached) return cached;

  const validator = getEscrowValidator();
  const address = validatorToAddress(network, validator);
  const scriptHash = validatorToScriptHash(validator);

  if (scriptHash !== ESCROW_SCRIPT_HASH) {
    console.warn(
      `⚠️ Hash script inattendu: ${scriptHash} (attendu ${ESCROW_SCRIPT_HASH})`
    );
  }

  escrowAddressCache.set(network, address);
  console.log('✅ Adresse escrow V3:', address);
  console.log('✅ Hash script:', scriptHash);
  return address;
};

const buildEscrowDatum = (
  orderId: string,
  buyerVKeyHash: string,
  sellerVKeyHash: string,
  amountLovelace: bigint,
  deadlineMs: number
): string => {
  const orderIdHex = fromText(orderId);
  const deadline = BigInt(deadlineMs);

  const escrowDatum = new Constr(0, [
    orderIdHex,
    buyerVKeyHash,
    sellerVKeyHash,
    amountLovelace,
    deadline,
  ]);

  return Data.to(escrowDatum);
};

const redeemerToData = (kind: EscrowRedeemer): string =>
  Data.to(new Constr(kind === 'Release' ? 0 : 1, []));

/** Décode le datum inline d'un UTXO escrow */
export const parseEscrowDatum = (datumHex?: string | null): EscrowDatum | null => {
  if (!datumHex || typeof datumHex !== 'string') return null;
  try {
    const decoded = Data.from(datumHex);
    if (!(decoded instanceof Constr) || decoded.fields.length < 5) return null;
    return {
      order_id: String(decoded.fields[0]),
      buyer: String(decoded.fields[1]),
      seller: String(decoded.fields[2]),
      amount: BigInt(decoded.fields[3] as bigint | number | string),
      deadline: BigInt(decoded.fields[4] as bigint | number | string),
    };
  } catch {
    return null;
  }
};

/**
 * Résout l'adresse de remboursement à partir du buyer pkh du datum.
 * Si preferredAddress a le même payment credential, on la préfère (garde le stake).
 */
export const resolveBuyerRefundAddress = (
  lucid: LucidEvolution,
  buyerPkh: string,
  preferredAddress?: string | null
): string => {
  if (preferredAddress?.startsWith('addr')) {
    const preferredPkh = getAddressDetails(preferredAddress).paymentCredential?.hash;
    if (preferredPkh && preferredPkh === buyerPkh) {
      return preferredAddress;
    }
  }

  const network = getNetwork(lucid);
  return credentialToAddress(network, keyHashToCredential(buyerPkh));
};

/**
 * Verrouille les fonds en escrow (acheteur paie)
 */
export const lockFundsInEscrow = async (
  orderId: string,
  amountAda: number,
  buyerAddress: string,
  sellerAddress: string,
  deadline: number = Date.now() + 7 * 24 * 60 * 60 * 1000,
  lucidInstance?: LucidEvolution | null
): Promise<{ txHash: string; escrowAddress: string; escrowUtxo: UTxO }> => {
  const lucid = lucidInstance || getLucid();
  const amountLovelace = adaToLovelace(amountAda);

  const currentAddress = await lucid.wallet().address();
  if (!currentAddress) {
    throw new Error('Wallet non disponible dans Lucid');
  }
  if (currentAddress !== buyerAddress) {
    console.warn("⚠️ Adresse Lucid ≠ adresse acheteur fournie");
  }

  const escrowAddress = await getEscrowAddress(lucid);
  const buyerDetails = getAddressDetails(buyerAddress);
  const sellerDetails = getAddressDetails(sellerAddress);
  const buyerVKeyHash = buyerDetails.paymentCredential?.hash;
  const sellerVKeyHash = sellerDetails.paymentCredential?.hash;

  if (!buyerVKeyHash || !sellerVKeyHash) {
    throw new Error('Impossible d’obtenir les payment credentials des adresses');
  }
  if (amountLovelace <= 0n) {
    throw new Error(`Montant invalide: ${amountLovelace.toString()} lovelace`);
  }

  // Aiken: deadline en millisecondes POSIX
  const deadlineMs = deadline > 1_000_000_000_000 ? deadline : deadline * 1000;
  const datum = buildEscrowDatum(
    orderId,
    buyerVKeyHash,
    sellerVKeyHash,
    amountLovelace,
    deadlineMs
  );

  console.log('🔒 Lock escrow V3:', {
    orderId,
    amountAda,
    deadline: new Date(deadlineMs).toISOString(),
    escrowAddress,
  });

  const tx = await lucid
    .newTx()
    .pay.ToContract(
      escrowAddress,
      { kind: 'inline', value: datum },
      { lovelace: amountLovelace }
    )
    .complete();

  const signedTx = await tx.sign.withWallet().complete();
  const txHash = await signedTx.submit();
  console.log('✅ Escrow lock soumis:', txHash);

  lucid.awaitTx(txHash).catch((error) => {
    console.warn('⚠️ Attente confirmation (non bloquant):', error);
  });

  const utxos = await lucid.utxosAt(escrowAddress);
  const escrowUtxo =
    utxos.find((u) => u.txHash === txHash) || utxos[0] || ({} as UTxO);

  return { txHash, escrowAddress, escrowUtxo };
};

/**
 * Libère les fonds au vendeur (signé par l'acheteur) — redeemer Release
 */
export const releaseFundsFromEscrowV2 = async (
  escrowUtxo: UTxO,
  sellerAddress: string,
  buyerAddress?: string,
  lucidInstance?: LucidEvolution | null
): Promise<string> => {
  return releaseFundsFromEscrow(escrowUtxo, sellerAddress, buyerAddress, lucidInstance);
};

export const releaseFundsFromEscrow = async (
  escrowUtxo: UTxO,
  sellerAddress: string,
  buyerAddress?: string,
  lucidInstance?: LucidEvolution | null
): Promise<string> => {
  const lucid = lucidInstance || getLucid();

  if (!escrowUtxo?.txHash || escrowUtxo.outputIndex === undefined) {
    throw new Error('UTXO invalide pour la libération');
  }
  if (!sellerAddress?.startsWith('addr')) {
    throw new Error('Adresse du vendeur invalide');
  }

  const validator = getEscrowValidator();
  const escrowAddress = await getEscrowAddress(lucid);
  const connectedWalletAddress = await lucid.wallet().address();

  // Sécurise le flux: le wallet qui signe doit être celui de l'acheteur attendu.
  if (buyerAddress && connectedWalletAddress !== buyerAddress) {
    throw new Error(
      "Le wallet connecté n'est pas celui de l'acheteur ayant ouvert l'escrow. Connectez le wallet acheteur puis réessayez."
    );
  }

  let utxo = escrowUtxo;
  if (!utxo.datum || (typeof utxo.datum === 'string' && utxo.datum.length < 10)) {
    const fetched = await lucid.utxosByOutRef([
      { txHash: utxo.txHash, outputIndex: utxo.outputIndex },
    ]);
    if (!fetched[0]) {
      throw new Error('Impossible de récupérer l’UTXO escrow depuis la chaîne');
    }
    utxo = fetched[0];
  }

  const datum = parseEscrowDatum(typeof utxo.datum === 'string' ? utxo.datum : null);
  if (datum) {
    const sellerFromAddress = getAddressDetails(sellerAddress).paymentCredential?.hash;
    if (sellerFromAddress && sellerFromAddress !== datum.seller) {
      throw new Error(
        "L'adresse vendeur ne correspond pas à celle enregistrée dans l'escrow. Utilisez le wallet vendeur initial."
      );
    }
  }

  if (utxo.address && utxo.address !== escrowAddress) {
    throw new Error(
      `INCOHÉRENCE DE SCRIPT: UTXO ${utxo.address} ≠ escrow actuel ${escrowAddress}. ` +
        'Recréez l’escrow avec le contrat V3.'
    );
  }

  const redeemer = redeemerToData('Release');

  console.log('🔓 Release escrow V3:', utxo.txHash, utxo.outputIndex);

  const tx = await lucid
    .newTx()
    .collectFrom([utxo], redeemer)
    .attach.SpendingValidator(validator)
    .pay.ToAddress(sellerAddress, utxo.assets)
    .addSigner(connectedWalletAddress)
    .complete();

  const signedTx = await tx.sign.withWallet().complete();
  const txHash = await signedTx.submit();
  console.log('✅ Release soumis:', txHash);
  return txHash;
};

/**
 * Refund après deadline — redeemer Refund.
 * Destinataire = buyer du datum (pas forcément le wallet connecté).
 * Le wallet connecté paie seulement les frais / soumet la tx (buyer, seller ou keeper).
 */
export const cancelEscrow = async (
  escrowUtxo: UTxO,
  preferredBuyerAddress?: string | null,
  lucidInstance?: LucidEvolution | null
): Promise<string> => {
  const lucid = lucidInstance || getLucid();
  const validator = getEscrowValidator();
  const redeemer = redeemerToData('Refund');

  let utxo = escrowUtxo;
  if (!utxo.datum || (typeof utxo.datum === 'string' && utxo.datum.length < 10)) {
    const fetched = await lucid.utxosByOutRef([
      { txHash: utxo.txHash, outputIndex: utxo.outputIndex },
    ]);
    if (!fetched[0]) {
      throw new Error('Impossible de récupérer l’UTXO escrow pour le refund');
    }
    utxo = fetched[0];
  }

  const datum = parseEscrowDatum(typeof utxo.datum === 'string' ? utxo.datum : null);
  if (!datum) {
    throw new Error('Datum escrow illisible: impossible de rembourser vers le buyer on-chain');
  }

  const deadlineMs = Number(datum.deadline);
  if (Date.now() < deadlineMs) {
    throw new Error(
      `Deadline non atteint. Remboursement possible après ${new Date(deadlineMs).toLocaleString()}`
    );
  }

  const buyerRefundAddress = resolveBuyerRefundAddress(
    lucid,
    datum.buyer,
    preferredBuyerAddress
  );

  const validityStart = Math.max(Date.now(), deadlineMs + 1000);

  console.log('↩️ Refund escrow V3:', {
    utxo: `${utxo.txHash}#${utxo.outputIndex}`,
    buyerPkh: datum.buyer,
    refundTo: buyerRefundAddress,
    deadline: new Date(deadlineMs).toISOString(),
  });

  const tx = await lucid
    .newTx()
    .collectFrom([utxo], redeemer)
    .attach.SpendingValidator(validator)
    .pay.ToAddress(buyerRefundAddress, utxo.assets)
    .validFrom(validityStart)
    .complete();

  const signedTx = await tx.sign.withWallet().complete();
  return signedTx.submit();
};

/**
 * UTXOs escrow pour une commande (filtre order_id dans le datum)
 */
export const getEscrowUtxos = async (
  orderId: string,
  lucidInstance?: LucidEvolution | null
): Promise<UTxO[]> => {
  const lucid = lucidInstance || getLucid();
  const escrowAddress = await getEscrowAddress(lucid);
  const utxos = await lucid.utxosAt(escrowAddress);
  const orderIdHex = fromText(orderId);

  console.log(`🔍 ${utxos.length} UTXO(s) à ${escrowAddress}`);

  const matching = utxos.filter((utxo) => {
    if (!utxo.datum || typeof utxo.datum !== 'string') return false;
    try {
      const decoded = Data.from(utxo.datum);
      if (!(decoded instanceof Constr) || decoded.fields.length < 1) return false;
      return decoded.fields[0] === orderIdHex;
    } catch {
      return false;
    }
  });

  if (matching.length > 0) {
    console.log(`✅ ${matching.length} UTXO(s) pour orderId ${orderId}`);
    return matching;
  }

  console.warn(`⚠️ Aucun UTXO pour orderId ${orderId}`);
  return [];
};

/**
 * UTXOs escrow trouvés par hash de transaction de lock.
 * Utile en fallback quand l'order_id du datum ne correspond pas exactement.
 */
export const getEscrowUtxosByTxHash = async (
  escrowTxHash: string,
  lucidInstance?: LucidEvolution | null
): Promise<UTxO[]> => {
  if (!escrowTxHash || escrowTxHash.trim() === '') return [];

  const lucid = lucidInstance || getLucid();
  const escrowAddress = await getEscrowAddress(lucid);
  const utxos = await lucid.utxosAt(escrowAddress);

  const matching = utxos.filter((utxo) => utxo.txHash === escrowTxHash);
  if (matching.length > 0) {
    console.log(`✅ ${matching.length} UTXO(s) trouvés par escrowTxHash ${escrowTxHash}`);
    return matching;
  }

  console.warn(`⚠️ Aucun UTXO pour escrowTxHash ${escrowTxHash}`);
  return [];
};

export const checkEscrowStatus = async (
  orderId: string,
  lucidInstance?: LucidEvolution | null
): Promise<{ exists: boolean; utxo?: UTxO; deadline?: number; buyerPkh?: string }> => {
  const utxos = await getEscrowUtxos(orderId, lucidInstance);
  if (utxos.length === 0) return { exists: false };

  const utxo = utxos[0];
  const datum = parseEscrowDatum(typeof utxo.datum === 'string' ? utxo.datum : null);

  return {
    exists: true,
    utxo,
    deadline: datum ? Number(datum.deadline) : undefined,
    buyerPkh: datum?.buyer,
  };
};
