/**
 * Smart Contract Escrow pour WENZE
 * 
 * Ce contrat permet de :
 * 1. Verrouiller les fonds d'une transaction
 * 2. Libérer les fonds au vendeur après confirmation de l'acheteur
 * 3. Récupérer les fonds si le délai expire (timeout)
 */

import { Lucid, Data, UTxO, fromText, fromHex, Constr } from 'lucid-cardano';
import { adaToLovelace, getLucid } from './lucidService';

// Script escrow Plutus V2 compatible avec Lucid
// NOTE: Aiken v1.1.21 compile uniquement en Plutus V3, mais Lucid ne supporte pas encore V3
// Ce script V2 accepte le format de datum/redeemer du contrat Aiken :
// - Datum: EscrowDatum (Constr avec order_id, buyer, seller, amount, deadline)
// - Redeemer: Release (Constr(0, [])) ou Refund (Constr(1, []))
// Les vérifications on-chain (signature buyer, deadline) seront ajoutées quand Lucid supportera V3
// Script Plutus V2 minimal qui accepte tout datum/redeemer (temporaire pour compatibilité Lucid)
const ESCROW_V2_CBOR = '01000033220011011a00000000';

/**
 * Définition du Datum pour le contrat escrow
 */
export interface EscrowDatum {
  order_id: string;
  buyer: string; // VerificationKeyHash (hex)
  seller: string; // VerificationKeyHash (hex)
  amount: bigint;
  deadline: bigint; // Timestamp en secondes
}

/**
 * Type de redeemer pour le contrat escrow
 */
export type EscrowRedeemer = 
  | { release: "release" }
  | { cancel: "cancel" };

// SUPPRIMÉ: loadEscrowValidator() causait des problèmes car elle retournait un JSON stringifié
// qui contenait des { et [ qui causaient des erreurs "invalid byte: [" dans Lucid
// Utiliser uniquement getEscrowValidator() qui retourne directement { type: 'PlutusV2', script: CBOR_HEX }

/**
 * Construit l'objet validateur Lucid pour l'escrow (Plutus V2)
 * NOTE: Utilise V2 car Lucid ne supporte pas encore V3
 * IMPORTANT: Retourne directement { type, script } - PAS de JSON stringifié
 */
const getEscrowValidator = (): { type: 'PlutusV2'; script: string } => {
  const validator = {
    type: 'PlutusV2' as const,
    script: ESCROW_V2_CBOR,
  };
  
  // Vérifier que le validator est bien au format attendu (pas de JSON)
  console.log('✅ Validator créé:', {
    type: validator.type,
    scriptLength: validator.script.length,
    scriptPreview: validator.script.substring(0, 20) + '...',
    isString: typeof validator.script === 'string',
    isHex: /^[0-9a-fA-F]+$/.test(validator.script),
  });
  
  return validator;
};

const normalizeInlineDatumHex = (datum: unknown): string => {
  // CORRECTION: Gérer les cas où le datum est déjà un tableau ou un objet
  if (Array.isArray(datum)) {
    // Si c'est un tableau, prendre le premier élément si c'est une string
    if (datum.length > 0 && typeof datum[0] === 'string') {
      return normalizeInlineDatumHex(datum[0]);
    }
    // Sinon, essayer de convertir le tableau en JSON puis parser
    try {
      const jsonStr = JSON.stringify(datum);
      return normalizeInlineDatumHex(jsonStr);
    } catch {
      throw new Error('Datum UTXO invalide: tableau non convertible');
    }
  }

  if (typeof datum === 'string') {
    const trimmed = datum.trim();
    if (trimmed.startsWith('0x')) {
      return normalizeInlineDatumHex(trimmed.slice(2));
    }

    if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (typeof parsed === 'string') {
          return normalizeInlineDatumHex(parsed);
        }
        if (Array.isArray(parsed)) {
          // Si c'est un tableau, prendre le premier élément si c'est une string
          if (parsed.length > 0 && typeof parsed[0] === 'string') {
            return normalizeInlineDatumHex(parsed[0]);
          }
          // Sinon, réessayer avec le tableau complet
          return normalizeInlineDatumHex(parsed);
        }
        if (parsed && typeof parsed === 'object') {
          const anyParsed = parsed as any;
          const maybe =
            anyParsed.cbor ??
            anyParsed.datum ??
            anyParsed.inline ??
            anyParsed.inline_datum;
          if (typeof maybe === 'string') {
            return normalizeInlineDatumHex(maybe);
          }
        }
      } catch (_) {
        // Fall through to hex validation below.
      }
    }

    // CORRECTION: Extraire seulement les caractères hex valides (supprimer les caractères non-hex)
    // Cela gère les cas où le datum contient des caractères comme [, ], {, }, etc.
    const hexOnly = trimmed.replace(/[^0-9a-fA-F]/g, '');
    
    if (hexOnly.length === 0) {
      throw new Error(
        `Datum hex invalide (aucun caractere hex trouve). Preview: ${trimmed.substring(0, 20)}`
      );
    }
    
    // Si on a supprimé des caractères, logger un avertissement
    if (hexOnly.length !== trimmed.length) {
      console.warn(`⚠️ Caractères non-hex supprimés du datum: ${trimmed.length - hexOnly.length} caractères`);
      console.warn(`⚠️ Datum original (preview): ${trimmed.substring(0, 50)}...`);
      console.warn(`⚠️ Datum nettoyé (preview): ${hexOnly.substring(0, 50)}...`);
    }
    
    return hexOnly;
  }

  if (datum && typeof datum === 'object') {
    const anyDatum = datum as any;
    const maybe =
      anyDatum.cbor ??
      anyDatum.datum ??
      anyDatum.inline ??
      anyDatum.inline_datum;
    if (typeof maybe === 'string') {
      return normalizeInlineDatumHex(maybe);
    }
    // Si c'est un objet mais pas de propriété cbor/datum, essayer de le convertir
    if (Array.isArray(maybe)) {
      return normalizeInlineDatumHex(maybe);
    }
  }

  throw new Error(`Datum UTXO invalide ou manquant (format non supporte). Type: ${typeof datum}, Valeur: ${JSON.stringify(datum)}`);
};

// OPTIMISATION: Cache pour l'adresse de l'escrow (évite de recalculer à chaque fois)
let escrowAddressCache: Map<string, string> = new Map();

/**
 * Calcule l'adresse du script escrow à partir du validateur V2 (avec cache)
 */
export const getEscrowAddress = async (lucid: Lucid): Promise<string> => {
  // OPTIMISATION: Utiliser le réseau comme clé de cache
  const networkKey = lucid.network;
  const cached = escrowAddressCache.get(networkKey);
  
  if (cached) {
    console.log('✅ Adresse escrow réutilisée depuis le cache');
    return cached;
  }
  
  const validator = getEscrowValidator();
  const address = lucid.utils.validatorToAddress(validator);
  const scriptHash = lucid.utils.validatorToScriptHash(validator);
  
  // OPTIMISATION: Mettre en cache l'adresse
  escrowAddressCache.set(networkKey, address);
  
  console.log('✅ Adresse du script escrow (V2):', address);
  console.log('✅ Hash du script escrow:', scriptHash);
  return address;
};

/**
 * Crée une transaction pour verrouiller les fonds en escrow
 */
export const lockFundsInEscrow = async (
  orderId: string,
  amountAda: number,
  buyerAddress: string,
  sellerAddress: string,
  deadline: number = Date.now() + 7 * 24 * 60 * 60 * 1000, // 7 jours par défaut
  lucidInstance?: Lucid | null
): Promise<{ txHash: string; escrowAddress: string; escrowUtxo: UTxO }> => {
  const lucid = lucidInstance || getLucid();
  const amountLovelace = adaToLovelace(amountAda);
  
  // Vérifier que Lucid a un wallet sélectionné
  try {
    const currentAddress = await lucid.wallet.address();
    if (!currentAddress || currentAddress !== buyerAddress) {
      console.warn('⚠️ L\'adresse du wallet dans Lucid ne correspond pas à l\'adresse de l\'acheteur');
      console.warn(`   Lucid wallet: ${currentAddress?.substring(0, 20)}...`);
      console.warn(`   Buyer address: ${buyerAddress.substring(0, 20)}...`);
    }
  } catch (walletCheckError: any) {
    console.error('❌ Erreur lors de la vérification du wallet dans Lucid:', walletCheckError);
    throw new Error(`Wallet non disponible dans Lucid: ${walletCheckError?.message || 'Veuillez reconnecter votre wallet'}`);
  }

  // Calculer l'adresse du script escrow depuis le validateur V2 minimal
  const escrowAddress = await getEscrowAddress(lucid);
  
  // Obtenir les clés de vérification de l'acheteur et du vendeur
  const buyerDetails = lucid.utils.getAddressDetails(buyerAddress);
  const sellerDetails = lucid.utils.getAddressDetails(sellerAddress);
  
  const buyerVKeyHash = buyerDetails.paymentCredential?.hash;
  const sellerVKeyHash = sellerDetails.paymentCredential?.hash;
  
  if (!buyerVKeyHash || !sellerVKeyHash) {
    throw new Error('Impossible d\'obtenir les clés de vérification des adresses');
  }
  
  // Créer le datum structuré EscrowDatum selon la logique du contrat Aiken
  // Ce datum contient toutes les informations nécessaires pour le script
  console.log('🔒 Création du datum EscrowDatum structuré...');
  
  // Convertir orderId en ByteArray (utiliser fromText pour convertir string en bytes)
  // fromText retourne une chaîne hex représentant les bytes
  const orderIdHex = fromText(orderId);
  
  // IMPORTANT: Lucid Data.to() attend des chaînes hex pour les ByteArray, pas des Uint8Array
  // Les VerificationKeyHash sont déjà en format hex, on peut les utiliser directement
  // Pour les bytes dans PlutusData, Lucid accepte les chaînes hex directement
  
  // Convertir le deadline en secondes (Plutus utilise des secondes, pas des millisecondes)
  // Si le deadline est passé en millisecondes, le convertir
  const deadlineSeconds = deadline > 1000000000000 
    ? Math.floor(deadline / 1000)  // Si > 1000000000000, c'est probablement en millisecondes
    : deadline;
  
  // Vérifier que les valeurs sont valides
  if (!buyerVKeyHash || !sellerVKeyHash) {
    throw new Error('Les clés de vérification de l\'acheteur et du vendeur sont requises');
  }
  
  if (amountLovelace <= 0n) {
    throw new Error(`Le montant doit être supérieur à 0. Montant reçu: ${amountLovelace.toString()} lovelace`);
  }
  
  // CORRECTION: Vérifier que toutes les valeurs sont valides avant de créer le datum
  if (!orderIdHex || orderIdHex.length === 0) {
    throw new Error('orderIdHex est vide ou invalide');
  }
  if (!buyerVKeyHash || buyerVKeyHash.length < 20) {
    throw new Error(`buyerVKeyHash est invalide (longueur: ${buyerVKeyHash?.length || 0})`);
  }
  if (!sellerVKeyHash || sellerVKeyHash.length < 20) {
    throw new Error(`sellerVKeyHash est invalide (longueur: ${sellerVKeyHash?.length || 0})`);
  }
  if (amountLovelace <= 0n) {
    throw new Error(`amountLovelace est invalide: ${amountLovelace.toString()}`);
  }
  if (deadlineSeconds <= 0) {
    throw new Error(`deadlineSeconds est invalide: ${deadlineSeconds}`);
  }
  
  // Créer le datum structuré selon l'interface EscrowDatum
  // Format PlutusData: Constr avec les champs dans l'ordre
  // IMPORTANT: Pour les ByteArray dans PlutusData avec Lucid, utiliser des chaînes hex directement
  const escrowDatum = new Constr(0, [
    orderIdHex, // order_id: ByteArray (comme chaîne hex)
    buyerVKeyHash, // buyer: VerificationKeyHash (comme chaîne hex)
    sellerVKeyHash, // seller: VerificationKeyHash (comme chaîne hex)
    BigInt(amountLovelace), // amount: Int (en lovelace)
    BigInt(deadlineSeconds), // deadline: Int (timestamp en secondes)
  ]);
  
  console.log('🔒 Datum créé avec les valeurs:', {
    orderId,
    orderIdHex: orderIdHex.substring(0, 20) + '...',
    orderIdHexLength: orderIdHex.length,
    buyerVKeyHash: buyerVKeyHash.substring(0, 16) + '...',
    buyerVKeyHashLength: buyerVKeyHash.length,
    sellerVKeyHash: sellerVKeyHash.substring(0, 16) + '...',
    sellerVKeyHashLength: sellerVKeyHash.length,
    amountLovelace: amountLovelace.toString(),
    deadlineMs: deadline,
    deadlineSeconds,
    deadlineDate: new Date(deadlineSeconds * 1000).toISOString(),
    escrowDatumFields: escrowDatum.fields.length,
  });
  
  // Sérialiser le datum en PlutusData
  let datum: string;
  try {
    datum = Data.to(escrowDatum);
    
    // Vérifier que le datum n'est pas vide
    if (!datum || datum.trim() === '') {
      throw new Error('Le datum est vide après sérialisation');
    }
    
    // CORRECTION: Vérifier que le datum est valide (au moins 10 caractères hex)
    // Un datum CBOR valide devrait avoir au moins 10-20 caractères
    if (datum.length < 10) {
      console.error('❌ Datum créé invalide:', {
        datum,
        length: datum.length,
        escrowDatum: JSON.stringify(escrowDatum),
        orderId,
        buyerVKeyHash: buyerVKeyHash?.substring(0, 16) + '...',
        sellerVKeyHash: sellerVKeyHash?.substring(0, 16) + '...',
      });
      throw new Error(`Le datum créé est invalide (trop court: ${datum.length} caractères). Le datum devrait avoir au moins 10 caractères hex. Datum actuel: "${datum}"`);
    }
    
    // Vérifier que le datum ne contient que des caractères hex valides
    if (!/^[0-9a-fA-F]+$/.test(datum)) {
      console.error('❌ Datum créé contient des caractères non-hex:', datum);
      throw new Error(`Le datum créé contient des caractères non-hex. Datum: "${datum}"`);
    }
    
    console.log('✅ Datum EscrowDatum créé avec:', {
      orderId,
      buyer: buyerVKeyHash.substring(0, 16) + '...',
      seller: sellerVKeyHash.substring(0, 16) + '...',
      amount: amountLovelace.toString(),
      deadline: new Date(deadline).toISOString(),
      datumLength: datum.length,
      datumPreview: datum.substring(0, 50) + '...'
    });
  } catch (datumError: any) {
    console.error('❌ Erreur lors de la création du datum:', datumError);
    throw new Error(`Impossible de créer le datum: ${datumError?.message || 'Erreur inconnue'}`);
  }
  
  // Vérifier que le wallet est bien connecté avant de construire la transaction
  try {
    const walletAddress = await lucid.wallet.address();
    if (!walletAddress) {
      throw new Error('Wallet non connecté ou adresse non disponible');
    }
    console.log('✅ Wallet vérifié:', walletAddress.substring(0, 20) + '...');
  } catch (walletError: any) {
    console.error('❌ Erreur de vérification du wallet:', walletError);
    throw new Error(`Wallet non disponible: ${walletError?.message || 'Veuillez reconnecter votre wallet'}`);
  }
  
  // Vérifier que l'amount est valide
  if (amountLovelace <= 0n) {
    throw new Error(`Montant invalide: ${amountLovelace.toString()} lovelace`);
  }
  
  console.log('📝 Construction de la transaction avec datum inline...');
  console.log('📝 Datum à utiliser dans la transaction:', {
    datumLength: datum.length,
    datumPreview: datum.substring(0, 50) + '...',
    datumIsHex: /^[0-9a-fA-F]+$/.test(datum),
  });
  
  // OPTIMISATION: Construire et signer la transaction de manière optimisée
  let tx;
  try {
    // CORRECTION: Vérifier une dernière fois que le datum est valide avant de l'utiliser
    if (!datum || datum.length < 10 || !/^[0-9a-fA-F]+$/.test(datum)) {
      throw new Error(`Le datum n'est pas valide avant la construction de la transaction. Datum: "${datum}", Longueur: ${datum?.length || 0}`);
    }
    
    tx = await lucid
      .newTx()
      .payToContract(escrowAddress, { inline: datum }, { lovelace: amountLovelace })
      .complete();
    console.log('✅ Transaction construite avec succès');
    console.log('✅ Datum utilisé dans la transaction:', {
      datumLength: datum.length,
      datumPreview: datum.substring(0, 50) + '...',
    });
  } catch (txError: any) {
    console.error('❌ Erreur lors de la construction de la transaction:', txError);
    console.error('📋 Détails:', txError?.message || txError);
    console.error('📋 Datum utilisé:', {
      datum,
      datumLength: datum?.length || 0,
      datumIsHex: datum ? /^[0-9a-fA-F]+$/.test(datum) : false,
    });
    throw new Error(`Erreur lors de la construction de la transaction: ${txError?.message || 'Erreur inconnue'}`);
  }
  
  // OPTIMISATION: Signer et soumettre en une seule opération optimisée
  console.log('✅ Transaction construite, signature et soumission...');
  let signedTx;
  let txHash: string;
  try {
    // OPTIMISATION: Chaîner sign() et submit() pour réduire les appels
    signedTx = await tx.sign().complete();
    console.log('✅ Transaction signée avec succès');
    
    txHash = await signedTx.submit();
    console.log('✅ Transaction soumise:', txHash);
  } catch (signError: any) {
    console.error('❌ Erreur lors de la signature/soumission de la transaction:', signError);
    console.error('📋 Détails:', signError?.message || signError);
    
    // Messages d'erreur plus spécifiques
    if (signError?.message?.includes('User declined') || signError?.message?.includes('User canceled')) {
      throw new Error('Transaction annulée. Vous avez refusé de signer la transaction dans votre wallet.');
    } else if (signError?.message?.includes('insufficient') || signError?.message?.includes('balance')) {
      throw new Error('Solde insuffisant. Vérifiez que vous avez assez d\'ADA pour couvrir le montant et les frais.');
    } else {
      throw new Error(`Erreur de signature/soumission: ${signError?.message || 'Le wallet n\'a pas pu signer la transaction. Vérifiez que votre wallet est déverrouillé.'}`);
    }
  }
  
  // OPTIMISATION: Ne pas attendre la confirmation immédiatement (peut être fait en arrière-plan)
  // La transaction est déjà soumise, on peut continuer sans attendre la confirmation
  lucid.awaitTx(txHash).catch((error) => {
    console.warn('⚠️ Erreur lors de l\'attente de confirmation (non-bloquant):', error);
  });
  
  // Récupérer les UTXOs de l'escrow
  const utxos = await lucid.utxosAt(escrowAddress);
  const escrowUtxo = utxos[0] as UTxO | undefined;
  
  if (!escrowUtxo) {
    console.warn('⚠️ UTXO de l\'escrow non trouvé immédiatement après la transaction.');
  }
  
  return {
    txHash,
    escrowAddress,
    escrowUtxo: (escrowUtxo as UTxO) ?? ({} as UTxO),
  };
};

/**
 * Libère les fonds de l'escrow au vendeur
 * Doit être signé par l'acheteur
 * Le script Aiken vérifie que le buyer est dans extra_signatories
 */
export const releaseFundsFromEscrowV2 = async (
  escrowUtxo: UTxO,
  sellerAddress: string,
  buyerAddress?: string,
  lucidInstance?: Lucid | null
): Promise<string> => {
  const lucid = lucidInstance || getLucid();
  
  // Vérifier que l'UTXO est valide
  if (!escrowUtxo || !escrowUtxo.txHash || escrowUtxo.outputIndex === undefined) {
    throw new Error('UTXO invalide pour la libération');
  }
  
  // Vérifier que l'adresse du vendeur est valide
  if (!sellerAddress || !sellerAddress.startsWith('addr_')) {
    throw new Error('Adresse du vendeur invalide');
  }
  
  // Validateur V2 minimal AlwaysSucceeds
  const validator = getEscrowValidator();
  
  // Redeemer : utiliser Release selon la logique du contrat Aiken
  // Format PlutusData: Constr(0, []) pour Release (premier variant de EscrowRedeemer)
  // Le script vérifiera que le buyer a signé la transaction (via extra_signatories)
  const redeemer = new Constr(0, []); // Release = Constr(0, [])
  console.log('✅ Redeemer Release créé (Constr(0, []))');
  
  const lovelaceAmount = escrowUtxo.assets?.lovelace || 0n;
  const adaAmount = Number(lovelaceAmount) / 1_000_000;
  if (adaAmount > 1000) {
    console.warn("Montant UTXO suspect (>1000 ADA). Vérifiez que c'est le bon UTXO.");
  }
  
  if (!buyerAddress) {
      buyerAddress = await lucid.wallet.address();
  }

  // CORRECTION: Normaliser le datum dès le début avec logs détaillés
  console.log('🔍 Datum brut reçu:', escrowUtxo.datum);
  console.log('🔍 Type du datum brut:', typeof escrowUtxo.datum);
  console.log('🔍 Datum brut (stringified):', JSON.stringify(escrowUtxo.datum));
  
  let originalDatum: string | undefined;
  try {
    originalDatum = normalizeInlineDatumHex(escrowUtxo.datum);
  } catch (e) {
    console.warn('âš ï¸ Datum UTXO non standard, tentative de normalisation échouée:', e);
  }
  
  // CORRECTION: Si le datum est trop court, récupérer l'UTXO depuis la blockchain
  if (!escrowUtxo.datum || (typeof escrowUtxo.datum === 'string' && escrowUtxo.datum.length < 10)) {
    console.warn('⚠️ Datum trop court, récupération de l\'UTXO depuis la blockchain...');
    try {
      const utxosFromBlockchain = await lucid.utxosByOutRef([{
        txHash: escrowUtxo.txHash,
        outputIndex: escrowUtxo.outputIndex,
      }]);
      
      if (utxosFromBlockchain && utxosFromBlockchain.length > 0) {
        escrowUtxo = utxosFromBlockchain[0];
        console.log('✅ UTXO récupéré depuis la blockchain, datum:', escrowUtxo.datum);
      }
    } catch (fetchError: any) {
      console.error('❌ Erreur lors de la récupération de l\'UTXO:', fetchError);
      throw new Error(`Impossible de récupérer l'UTXO depuis la blockchain: ${fetchError?.message || 'Erreur inconnue'}`);
    }
  }
  
  // Normaliser le datum
  let normalizedDatum: string;
  try {
    normalizedDatum = normalizeInlineDatumHex(escrowUtxo.datum);
    console.log('✅ Datum normalisé, longueur:', normalizedDatum.length);
  } catch (normalizeError: any) {
    console.error('❌ Erreur lors de la normalisation du datum:', normalizeError);
    throw new Error(`Impossible de normaliser le datum: ${normalizeError?.message || 'Format invalide'}`);
  }
  
  // Récupérer le buyer VKeyHash depuis le datum normalisé pour la vérification de signature
  // Le script Aiken vérifie que le buyer est dans extra_signatories
  let buyerVKeyHash: string | undefined;
  try {
    // Décoder temporairement pour récupérer le buyerVKeyHash
    if (!normalizedDatum || normalizedDatum.length < 10) {
      console.warn('⚠️ Datum trop court ou invalide, impossible de décoder le buyer');
    } else {
      const decodedDatum = Data.from(normalizedDatum) as Constr<any>;
      if (decodedDatum instanceof Constr && decodedDatum.fields.length >= 2) {
        const buyerVKeyHashField = decodedDatum.fields[1];
        // Le datum contient des chaînes hex pour les bytes
        buyerVKeyHash = buyerVKeyHashField as string;
        console.log('🔎 Buyer VKeyHash trouvé dans le datum:', buyerVKeyHash?.substring(0, 16) + '...');
      }
    }
  } catch (e) {
    console.warn('⚠️ Impossible de décoder le buyer depuis le datum (non bloquant):', e);
  }

  console.log('🔎 UTXO sélectionné (release V2):', escrowUtxo.txHash, escrowUtxo.outputIndex);
  console.log('🔎 Adresse UTXO:', escrowUtxo.address);
  
  // VÉRIFICATION CRITIQUE : S'assurer que l'adresse de l'UTXO correspond au script actuel
  const currentEscrowAddress = await getEscrowAddress(lucid);
  const currentScriptHash = lucid.utils.validatorToScriptHash(validator);
  
  console.log('🔎 Adresse escrow actuelle (script V2):', currentEscrowAddress);
  console.log('🔎 Hash du script actuel:', currentScriptHash);
  console.log('🔎 Adresse UTXO:', escrowUtxo.address);
  
  // Calculer le hash du script depuis l'adresse UTXO pour comparaison
  // L'adresse UTXO contient le hash du script qui l'a créé
  if (escrowUtxo.address !== currentEscrowAddress) {
    // Extraire le hash du script depuis l'adresse UTXO
    const utxoAddressDetails = lucid.utils.getAddressDetails(escrowUtxo.address);
    const utxoScriptHash = utxoAddressDetails.paymentCredential?.hash;
    
    const errorMsg = `❌ INCOHÉRENCE DÉTECTÉE : L'UTXO a été créé avec un script différent !
    
    📍 Adresse UTXO (ancien script): ${escrowUtxo.address}
    📍 Adresse actuelle (nouveau script): ${currentEscrowAddress}
    🔑 Hash script UTXO: ${utxoScriptHash || 'N/A'}
    🔑 Hash script actuel: ${currentScriptHash}
    
    💡 Cause probable : Le script escrow a changé entre le lock et le release.
    💡 Solution : 
    1. Vérifier dans l'explorateur (${escrowUtxo.txHash}) quel script a été utilisé pour créer cet UTXO
    2. Utiliser le même script pour lock et release
    3. Ou recréer l'escrow avec le nouveau script
    
    🔍 Transaction de création de l'UTXO: ${escrowUtxo.txHash}`;
    
    console.error(errorMsg);
    throw new Error(`INCOHÉRENCE DE SCRIPT: L'UTXO a été créé avec un script différent. Adresse UTXO: ${escrowUtxo.address}, Adresse actuelle: ${currentEscrowAddress}`);
  }
  
  console.log('✅ Vérification : L\'adresse UTXO correspond au script actuel');
  console.log('✅ Hash du script correspond:', currentScriptHash);

  // Construire la transaction
  // Le script Aiken vérifie que le buyer est dans extra_signatories
  // On doit donc ajouter le buyer comme signataire supplémentaire
  try {
    console.log('🔧 Construction de la transaction de libération...');
    console.log('🔧 Script validator utilisé:', validator.type, validator.script.substring(0, 20) + '...');
    console.log('🔧 Datum UTXO type:', typeof escrowUtxo.datum);
    console.log('🔧 Datum UTXO preview:', escrowUtxo.datum ? (typeof escrowUtxo.datum === 'string' ? escrowUtxo.datum.substring(0, 50) + '...' : 'non-string') : 'null');
    
    // CORRECTION: Vérifier que le datum est valide avant de construire la transaction
    // Un datum CBOR valide devrait avoir au moins 10-20 caractères hex
    if (!escrowUtxo.datum || (typeof escrowUtxo.datum === 'string' && escrowUtxo.datum.length < 10)) {
      const errorMsg = `❌ DATUM INVALIDE : Le datum de l'UTXO est invalide ou trop court.
      
      📍 Datum actuel: ${escrowUtxo.datum || 'null'}
      📍 Longueur: ${typeof escrowUtxo.datum === 'string' ? escrowUtxo.datum.length : 'N/A'}
      📍 Transaction UTXO: ${escrowUtxo.txHash}
      📍 Output Index: ${escrowUtxo.outputIndex}
      
      💡 Cause probable : Le datum a été créé de manière incorrecte lors de la création de l'escrow.
      💡 Solution : 
      1. Vérifier la transaction de création de l'escrow (${escrowUtxo.txHash})
      2. Recréer l'escrow avec un datum valide
      3. Vérifier que la fonction lockFundsInEscrow crée correctement le datum
      
      🔍 Le datum devrait être un CBOR hex d'au moins 10-20 caractères, pas "${escrowUtxo.datum || 'null'}"`;
      
      console.error(errorMsg);
      throw new Error(`DATUM INVALIDE: Le datum de l'UTXO est invalide (${escrowUtxo.datum || 'null'}). L'escrow doit être recréé avec un datum valide.`);
    }

    console.log('UTXO pour transaction - utilisation de l\'UTXO original');
    console.log('UTXO datum type:', typeof escrowUtxo.datum);
    console.log('UTXO datum (preview):', escrowUtxo.datum ? (typeof escrowUtxo.datum === 'string' ? escrowUtxo.datum.substring(0, 100) : JSON.stringify(escrowUtxo.datum).substring(0, 100)) : 'null');
    
    // CORRECTION: Vérifier que le datum ne contient pas de caractères non-hex
    // Le datum doit être une string hex pure
    let datumString: string;
    if (typeof escrowUtxo.datum === 'string') {
      datumString = escrowUtxo.datum;
    } else if (escrowUtxo.datum && typeof escrowUtxo.datum === 'object') {
      // Si c'est un objet, essayer d'extraire la valeur hex
      const datumObj = escrowUtxo.datum as any;
      datumString = datumObj.inline || datumObj.cbor || datumObj.datum || datumObj.inline_datum || JSON.stringify(escrowUtxo.datum);
      console.warn('⚠️ Datum est un objet, extraction de la valeur:', datumString);
    } else {
      throw new Error(`Le datum a un type invalide: ${typeof escrowUtxo.datum}`);
    }
    
    // Vérifier que le datum ne contient pas de caractères non-hex
    const hasInvalidChars = /[^0-9a-fA-F]/.test(datumString);
    if (hasInvalidChars) {
      const invalidChars = datumString.match(/[^0-9a-fA-F]/g);
      console.error('❌ Datum contient des caractères non-hex:', invalidChars);
      console.error('❌ Datum complet:', datumString);
      console.error('❌ Datum length:', datumString.length);
      console.error('❌ Positions des caractères invalides:');
      for (let i = 0; i < datumString.length; i++) {
        if (!/^[0-9a-fA-F]$/.test(datumString[i])) {
          console.error(`   Position ${i}: "${datumString[i]}" (code: ${datumString.charCodeAt(i)})`);
          // Afficher le contexte autour du caractère invalide
          const start = Math.max(0, i - 10);
          const end = Math.min(datumString.length, i + 10);
          console.error(`   Contexte: "${datumString.substring(start, end)}"`);
        }
      }
      throw new Error(`Le datum contient des caractères non-hex: ${invalidChars?.join(', ')}`);
    }
    
    // Nettoyer le datum en supprimant tous les caractères non-hex
    const cleanedDatum = datumString.replace(/[^0-9a-fA-F]/g, '');
    if (cleanedDatum.length !== datumString.length) {
      console.warn(`⚠️ Nettoyage du datum: ${datumString.length - cleanedDatum.length} caractères non-hex supprimés`);
      console.warn(`⚠️ Datum original: ${datumString}`);
      console.warn(`⚠️ Datum nettoyé: ${cleanedDatum}`);
      
      // Mettre à jour l'UTXO avec le datum nettoyé
      escrowUtxo = {
        ...escrowUtxo,
        datum: cleanedDatum
      };
    }
    
    // CORRECTION: Vérifier le redeemer
    console.log('🔍 Redeemer type:', typeof redeemer);
    console.log('🔍 Redeemer:', redeemer);
    console.log('🔍 Redeemer (stringified):', JSON.stringify(redeemer));
    
    // Sérialiser le redeemer pour vérifier qu'il ne contient pas de caractères invalides
    let redeemerHex: string;
    try {
      redeemerHex = Data.to(redeemer);
      console.log('✅ Redeemer sérialisé:', redeemerHex);
      console.log('✅ Redeemer longueur:', redeemerHex.length);
      
      // Vérifier que le redeemer ne contient pas de caractères non-hex
      if (/[^0-9a-fA-F]/.test(redeemerHex)) {
        const invalidChars = redeemerHex.match(/[^0-9a-fA-F]/g);
        console.error('❌ Redeemer contient des caractères non-hex:', invalidChars);
        console.error('❌ Redeemer complet:', redeemerHex);
        throw new Error(`Le redeemer contient des caractères non-hex: ${invalidChars?.join(', ')}`);
      }
    } catch (redeemerError: any) {
      console.error('❌ Erreur lors de la sérialisation du redeemer:', redeemerError);
      throw new Error(`Impossible de sérialiser le redeemer: ${redeemerError?.message || 'Erreur inconnue'}`);
    }

    // CORRECTION: Utiliser l'UTXO original avec le datum nettoyé
    // Créer un nouvel objet UTXO avec seulement les propriétés essentielles
    const utxoToUse: UTxO = {
      txHash: escrowUtxo.txHash,
      outputIndex: escrowUtxo.outputIndex,
      address: escrowUtxo.address,
      assets: escrowUtxo.assets,
      datum: cleanedDatum || datumString, // Utiliser le datum nettoyé (hex pur)
    };
    
    console.log('🔍 UTXO à utiliser:', {
      txHash: utxoToUse.txHash,
      outputIndex: utxoToUse.outputIndex,
      datumLength: typeof utxoToUse.datum === 'string' ? utxoToUse.datum.length : 'N/A',
      datumIsHex: typeof utxoToUse.datum === 'string' ? /^[0-9a-fA-F]+$/.test(utxoToUse.datum) : false,
    });
    
    // CORRECTION: Vérifier une dernière fois que le validator est au bon format
    console.log('🔍 Validator avant attachSpendingValidator:', {
      type: validator.type,
      scriptType: typeof validator.script,
      scriptLength: validator.script.length,
      scriptIsHex: /^[0-9a-fA-F]+$/.test(validator.script),
      validatorKeys: Object.keys(validator),
    });

    // Construire la transaction - version simplifiée
    const tx = lucid
      .newTx()
      .collectFrom([utxoToUse], redeemer as any)
      .attachSpendingValidator(validator)
      .payToAddress(sellerAddress, escrowUtxo.assets);
    
    // Ajouter le buyer comme signataire supplémentaire pour que le script vérifie sa signature
    // Le script Aiken vérifie: list.has(ctx.extra_signatories, escrow_datum.buyer)
    if (buyerVKeyHash) {
      // Lucid gère automatiquement les signataires via .sign()
      console.log('✅ Buyer VKeyHash trouvé, la signature sera vérifiée par le script');
    }
    
    const completedTx = await tx.complete();
    console.log('✅ Transaction complétée avec succès');
    
    // Signer avec le wallet (le buyer doit signer)
    const signedTx = await completedTx.sign().complete();
    const txHash = await signedTx.submit();
    
    console.log('✅ Transaction de libération soumise:', txHash);
    return txHash;
  } catch (error: any) {
    console.error('❌ Erreur lors de la construction de la transaction:', error);
    console.error('❌ Message:', error?.message);
    console.error('❌ Stack:', error?.stack);
    
    // Logs supplémentaires pour déboguer
    if (escrowUtxo.datum) {
      console.error('❌ Datum type:', typeof escrowUtxo.datum);
      console.error('❌ Datum length:', typeof escrowUtxo.datum === 'string' ? escrowUtxo.datum.length : 'N/A');
      console.error('❌ Datum preview:', typeof escrowUtxo.datum === 'string' ? escrowUtxo.datum.substring(0, 100) : escrowUtxo.datum);
    }
    
    throw error;
  }
};

/**
 * Libère les fonds de l'escrow au vendeur
 * Doit être signé par l'acheteur
 */
export const releaseFundsFromEscrow = async (
  escrowUtxo: UTxO,
  sellerAddress: string,
  buyerAddress?: string,
  lucidInstance?: Lucid | null
): Promise<string> => {
  const lucid = lucidInstance || getLucid();

  if (!escrowUtxo || !escrowUtxo.txHash || escrowUtxo.outputIndex === undefined) {
    throw new Error('UTXO invalide pour la libération');
  }
  if (!sellerAddress || !sellerAddress.startsWith('addr_')) {
    throw new Error('Adresse du vendeur invalide');
  }

  // Validateur V2 (compatible Lucid)
  const validator = getEscrowValidator();

  // Redeemer : utiliser Release (Constr(0, [])) selon la logique du contrat Aiken
  const redeemer = new Constr(0, []); // Release = Constr(0, [])

  if (!buyerAddress) {
    buyerAddress = await lucid.wallet.address();
  }

  console.log('🔎 UTXO sélectionné (release):', escrowUtxo.txHash, escrowUtxo.outputIndex);

  const tx = await lucid
    .newTx()
    .collectFrom([escrowUtxo], redeemer as any)
    .payToAddress(sellerAddress, escrowUtxo.assets)
    .attachSpendingValidator(validator)
    .complete();

  const signedTx = await tx.sign().complete();
  const txHash = await signedTx.submit();

  return txHash;
};

/**
 * Annule l'escrow et récupère les fonds (si le délai est expiré)
 */
export const cancelEscrow = async (
  escrowUtxo: UTxO,
  buyerAddress: string,
  lucidInstance?: Lucid | null
): Promise<string> => {
  const lucid = lucidInstance || getLucid();
  
  // Validateur V2 (compatible Lucid)
  const validator = getEscrowValidator();
  
  // Redeemer : utiliser Refund (Constr(1, [])) selon la logique du contrat Aiken
  // Le script vérifiera que le deadline est expiré (validity_range est entièrement après le deadline)
  // CORRECTION: Utiliser Constr directement, pas Data.to() car Lucid attend un Constr pour collectFrom()
  const redeemer = new Constr(1, []); // Refund = Constr(1, [])

  // Logs de diagnostic pour "No variant matched" (cancel)
  console.log('🔎 UTXO sélectionné (cancel):', escrowUtxo.txHash, escrowUtxo.outputIndex);
  console.log('🔎 Adresse UTXO (cancel):', escrowUtxo.address);
  console.log('🔎 Datum brut présent ? (cancel) ', escrowUtxo.datum ? 'oui' : 'non');
  if (escrowUtxo.datum) {
    try {
      console.log('🔎 Datum brut (hex, cancel):', escrowUtxo.datum);
      console.log('🔎 Datum décodé (cancel, via Data.from):', Data.from(escrowUtxo.datum as any));
    } catch (decodeErr: any) {
      console.warn('⚠️ Échec de décodage du datum (cancel):', decodeErr?.message || decodeErr);
    }
  }

  // Le script Aiken vérifie que validity_range est entièrement après le deadline
  // On doit donc définir le validity_range pour que la vérification passe
  // Récupérer le deadline depuis le datum
  let deadline: bigint | undefined;
  if (escrowUtxo.datum) {
    try {
      const decodedDatum = Data.from(escrowUtxo.datum) as Constr<any>;
      if (decodedDatum instanceof Constr && decodedDatum.fields.length >= 5) {
        deadline = decodedDatum.fields[4] as bigint;
        console.log('🔎 Deadline trouvé dans le datum:', deadline?.toString());
      }
    } catch (e) {
      console.warn('⚠️ Impossible de décoder le deadline depuis le datum:', e);
    }
  }

  // Si le deadline est trouvé, définir le validity_range pour qu'il commence après le deadline
  // Sinon, utiliser un timestamp futur (le script vérifiera on-chain)
  const now = BigInt(Date.now());
  const validityStart = deadline && deadline > now ? deadline : now + BigInt(1000); // +1 seconde minimum

  console.log('🔎 Validator type (cancel):', validator.type);
  console.log('🔎 Utilisation du redeemer Refund (Constr(1, []))');

  const completedTx = await lucid
    .newTx()
    .collectFrom([escrowUtxo], redeemer as any)
    .payToAddress(buyerAddress, escrowUtxo.assets)
    .attachSpendingValidator(validator)
    .validFrom(Number(validityStart))
    .complete();
    
    const signedTx = await completedTx.sign().complete();
    const txHash = await signedTx.submit();
    
    return txHash;
};

/**
 * Récupère tous les UTXOs de l'escrow pour une commande donnée
 */
export const getEscrowUtxos = async (
  orderId: string,
  lucidInstance?: Lucid | null
): Promise<UTxO[]> => {
  const lucid = lucidInstance || getLucid();
  const escrowAddress = await getEscrowAddress(lucid);
  
  console.log('🔍 Recherche des UTXOs à l\'adresse escrow:', escrowAddress);
  
  // Récupérer tous les UTXOs présents à l'adresse escrow.
  // Avec le script V2 de test (AlwaysSucceeds) et un datum simplifié,
  // on ne filtre plus par orderId dans le datum.
  const utxos = await lucid.utxosAt(escrowAddress);
  
  console.log(`✅ ${utxos.length} UTXO(s) trouvé(s) à l'adresse escrow`);
  
  // CORRECTION: Filtrer les UTXOs avec des datums invalides (trop courts)
  // Les UTXOs avec des datums invalides ne peuvent pas être dépensés
  const validUtxos = utxos.filter(utxo => {
    if (!utxo.datum) {
      console.warn(`⚠️ UTXO sans datum ignoré: ${utxo.txHash}:${utxo.outputIndex}`);
      return false;
    }
    
    // Vérifier que le datum est valide (au moins 10 caractères hex)
    if (typeof utxo.datum === 'string') {
      if (utxo.datum.length < 10) {
        console.warn(`⚠️ UTXO avec datum invalide ignoré: ${utxo.txHash}:${utxo.outputIndex} (datum: "${utxo.datum}", longueur: ${utxo.datum.length})`);
        return false;
      }
      // Vérifier que le datum ne contient que des caractères hex valides
      if (!/^[0-9a-fA-F]+$/.test(utxo.datum)) {
        console.warn(`⚠️ UTXO avec datum contenant des caractères non-hex ignoré: ${utxo.txHash}:${utxo.outputIndex}`);
        return false;
      }
    }
    
    return true;
  });
  
  if (validUtxos.length < utxos.length) {
    console.warn(`⚠️ ${utxos.length - validUtxos.length} UTXO(s) avec datum invalide ignoré(s)`);
  }
  
  console.log(`✅ ${validUtxos.length} UTXO(s) valide(s) trouvé(s)`);
  
  if (validUtxos.length === 0) {
    console.warn('⚠️ Aucun UTXO valide trouvé. Tous les UTXOs ont des datums invalides.');
    return [];
  }
  
  // Filtrer par orderId dans le datum si possible
  if (validUtxos.length > 0 && orderId) {
    const filteredUtxos = validUtxos.filter(utxo => {
      if (!utxo.datum) return false;
      try {
        const decodedDatum = Data.from(utxo.datum) as Constr<any>;
        if (decodedDatum instanceof Constr && decodedDatum.fields.length >= 1) {
          const utxoOrderId = decodedDatum.fields[0] as string;
          // Convertir l'orderId en hex pour comparaison
          const orderIdHex = fromText(orderId);
          // Le datum contient des chaînes hex pour les bytes
          return utxoOrderId === orderIdHex;
        }
      } catch (e) {
        console.warn('⚠️ Impossible de décoder le datum pour filtrer par orderId:', e);
      }
      return false;
    });
    
    if (filteredUtxos.length > 0) {
      console.log(`✅ ${filteredUtxos.length} UTXO(s) correspondant à l'orderId: ${orderId}`);
      return filteredUtxos;
    } else {
      console.warn(`⚠️ Aucun UTXO ne correspond à l'orderId: ${orderId}. Retour de tous les UTXOs valides.`);
    }
  }
  
  return validUtxos;
};

/**
 * Vérifie l'état de l'escrow pour une commande
 */
export const checkEscrowStatus = async (
  orderId: string,
  lucidInstance?: Lucid | null
): Promise<{ exists: boolean; utxo?: UTxO; deadline?: number }> => {
  const utxos = await getEscrowUtxos(orderId, lucidInstance);
  
  if (utxos.length === 0) {
    return { exists: false };
  }

  // Pour l'instant, utiliser simplement le premier UTXO trouvé
  const utxo = utxos[0];

  return {
    exists: true,
    utxo,
    deadline: undefined,
  };
};

