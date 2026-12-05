/**
 * Smart Contract Escrow WENZE — Lucid Evolution + Aiken Plutus V3
 *
 * Logique Cardano eUTxO standard :
 * - Release : signature buyer + paiement au seller (pkh du datum)
 * - Refund  : après deadline + paiement au buyer (pkh du datum)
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
  '5902ea01010029800aba2aba1aab9faab9eaab9dab9a48888896600264653001300700198039804000cdc3a400530070024888966002600460106ea800e26466453001159800980098059baa0028cc004c038c030dd500148c03cc040c040c0400064601e602060200032300f301000148888c966002600c60206ea80322b3001323322330020020012259800800c528456600266e3cdd7180b000801c528c4cc008008c05c005012202a37586028602a602a602a602a602a602a602a602a60246ea8028dd7180118089baa0058cc004dd6180198089baa0099bae30033011375400b375a600860226ea80150014528201e8acc004c8c8cc8966002601c005132598009807980a9baa3007301637546030602c6ea8016266e20008006266e240080050141bad301730153754007159800980500145284528a026404c60246ea8004dd6980a980b180b180b180b18099baa007301430123754602860246ea8004c04cc050c050c050c050c050c050c050c044dd5004c660026eb0c00cc044dd5004cdd7180118089baa0059bad30043011375400a800a294100f201e22232330010010042259800800c52845660026464b3001300c3016375400315980099b8f375c6032602e6ea800401a266e24014c8cc88cc008008004896600200300389919912cc004cdc8a45000028acc004cdc7a441000028800c01901b44cc014014c08001101b1bae301a001375a6036002603800280d8c8c8cc004004dd59805980d1baa0052259800800c00e2646644b3001337229101000028acc004cdc7a441000028800c01901c44cc014014c08401101c1bae301b00137566038002603a00280e052f5bded8c0290004528202a8a5040546030602c6ea8c060c058dd5000980b800c528c4cc008008c060005013202c4528201498059baa0079807001a444b300130040028acc004c03cdd5005400e2c80822b300130080028acc004c03cdd5005400e2c80822c806900d0c030c034004dc3a400060126ea800e2c8038600e00260066ea801e29344d9590011';

const ESCROW_SCRIPT_HASH = '1cc78f36bad778e1e0956de3ad2d481148709669896138d78334864f';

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
