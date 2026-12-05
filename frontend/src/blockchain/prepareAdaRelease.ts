/**
 * Libère les fonds de l'escrow au vendeur (Lucid Evolution + Aiken V3)
 */

import { getLucid, getLucidNetworkLabel } from './lucidService';
import {
  releaseFundsFromEscrow,
  getEscrowUtxos,
  getEscrowUtxosByTxHash,
} from './escrowContract';
import type { LucidEvolution } from '@lucid-evolution/lucid';

export interface ReleaseResult {
  success: boolean;
  txHash?: string;
  message: string;
  explorerUrl?: string;
}

export const prepareAdaRelease = async (
  orderId: string,
  sellerAddress?: string,
  lucidInstance?: LucidEvolution | null,
  expectedAmountAda?: number,
  _wallet?: any,
  _escrowTxHash?: string
): Promise<ReleaseResult> => {
  try {
    const lucid = lucidInstance || getLucid();

    if (!sellerAddress) {
      return {
        success: false,
        message: 'Adresse du vendeur requise pour libérer les fonds',
      };
    }

    let escrowUtxos = await getEscrowUtxos(orderId, lucid);

    // Fallback robuste: certains anciens flux peuvent avoir un order_id datum
    // différent, mais la commande stocke toujours escrow_hash.
    if (escrowUtxos.length === 0 && _escrowTxHash) {
      escrowUtxos = await getEscrowUtxosByTxHash(_escrowTxHash, lucid);
    }

    if (escrowUtxos.length === 0) {
      return {
        success: false,
        message:
          "Aucun fonds en escrow trouvé pour cette commande. Les fonds ont peut-être déjà été libérés ou l'escrow n'existe pas.",
      };
    }

    let escrowUtxo = escrowUtxos[0];
    if (expectedAmountAda && escrowUtxos.length > 1) {
      const expectedLovelace = BigInt(Math.floor(expectedAmountAda * 1_000_000));
      const tolerance = 500_000n;

      const matchingUtxo = escrowUtxos.find((utxo) => {
        const utxoLovelace = utxo.assets?.lovelace || 0n;
        const diff =
          utxoLovelace > expectedLovelace
            ? utxoLovelace - expectedLovelace
            : expectedLovelace - utxoLovelace;
        return diff <= tolerance;
      });

      if (matchingUtxo) {
        escrowUtxo = matchingUtxo;
      } else {
        console.warn(
          'Aucun UTXO ne correspond au montant attendu. Utilisation du premier UTXO.'
        );
      }
    }

    const buyerAddress = await lucid.wallet().address();
    if (!buyerAddress) {
      return {
        success: false,
        message: "Impossible d'obtenir l'adresse du wallet connecté (acheteur).",
      };
    }

    const txHash = await releaseFundsFromEscrow(
      escrowUtxo,
      sellerAddress,
      buyerAddress,
      lucid
    );

    const networkName = getLucidNetworkLabel(lucid);
    const explorerUrl =
      networkName === 'Mainnet'
        ? `https://cardanoscan.io/transaction/${txHash}`
        : `https://preprod.cardanoscan.io/transaction/${txHash}`;

    return {
      success: true,
      txHash,
      message: 'Fonds libérés avec succès',
      explorerUrl,
    };
  } catch (error: any) {
    const errorMessage = error?.message || String(error);
    console.error('❌ Erreur lors de la libération des fonds:', error);

    if (
      errorMessage.includes('declined') ||
      errorMessage.includes('user declined') ||
      errorMessage.includes('rejected')
    ) {
      return {
        success: false,
        message:
          'Transaction annulée. Vous avez refusé de signer la transaction dans votre wallet.',
      };
    }

    if (
      errorMessage.toLowerCase().includes('unrecognised message') ||
      errorMessage.toLowerCase().includes('unrecognized message')
    ) {
      return {
        success: false,
        message:
          "Le wallet n'a pas pu signer cette transaction de libération. Vérifiez que vous utilisez bien le wallet acheteur connecté, puis réessayez.",
      };
    }

    if (
      errorMessage.toLowerCase().includes('could not display its confirmation prompt') ||
      errorMessage.toLowerCase().includes('request was not approved')
    ) {
      return {
        success: false,
        message:
          "Le wallet n'a pas pu afficher la fenêtre de confirmation. Gardez l'onglet actif, ouvrez/déverrouillez le wallet, puis réessayez.",
      };
    }

    return {
      success: false,
      message: errorMessage || 'Erreur lors de la libération des fonds',
    };
  }
};
