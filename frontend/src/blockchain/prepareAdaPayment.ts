/**
 * Prépare et exécute un paiement ADA via Lucid Evolution + escrow Aiken V3
 */

import { getLucid, getExplorerUrl, getLucidNetworkLabel } from './lucidService';
import { lockFundsInEscrow } from './escrowContract';
import type { LucidEvolution } from '@lucid-evolution/lucid';

export interface PaymentResult {
  txHash: string;
  status: 'success' | 'pending' | 'failed';
  network: 'Preprod Testnet' | 'Mainnet';
  explorerUrl?: string;
  message?: string;
}

export const prepareAdaPayment = async (
  orderId: string,
  amountAda: number,
  sellerAddress?: string,
  lucidInstance?: LucidEvolution | null,
  _wallet?: any
): Promise<PaymentResult> => {
  try {
    const lucid = lucidInstance || getLucid();

    if (!sellerAddress) {
      throw new Error(
        'Adresse du vendeur requise. Le vendeur doit connecter son wallet Cardano pour recevoir les paiements.'
      );
    }

    const buyerAddress = await lucid.wallet().address();
    if (!buyerAddress) {
      throw new Error("Impossible d'obtenir l'adresse du wallet connecté.");
    }

    console.log('🔒 Création de l’escrow Lucid Evolution + Aiken V3...');
    console.log('   - Commande:', orderId);
    console.log('   - Acheteur:', buyerAddress.substring(0, 20) + '...');
    console.log('   - Vendeur:', sellerAddress);
    console.log('   - Montant:', amountAda, 'ADA');

    const networkName = getLucidNetworkLabel(lucid);
    const escrowDeadlineMs =
      networkName === 'Mainnet'
        ? Date.now() + 7 * 24 * 60 * 60 * 1000
        : Date.now() + 5 * 60 * 1000; // Testnet: 5 minutes

    const escrowResult = await lockFundsInEscrow(
      orderId,
      amountAda,
      buyerAddress,
      sellerAddress,
      escrowDeadlineMs,
      lucid
    );

    const txHash = escrowResult.txHash;
    const networkLabel: 'Preprod Testnet' | 'Mainnet' =
      networkName === 'Mainnet' ? 'Mainnet' : 'Preprod Testnet';

    const explorerUrl = getExplorerUrl(
      txHash,
      networkName === 'Mainnet' ? 'mainnet' : 'testnet'
    );

    return {
      txHash,
      status: 'success',
      network: networkLabel,
      explorerUrl,
      message: `Transaction ${networkLabel} envoyée avec succès`,
    };
  } catch (error: any) {
    console.error('❌ Erreur lors de la création de la transaction:', error);

    let network: 'Preprod Testnet' | 'Mainnet' = 'Preprod Testnet';
    try {
      const lucid = getLucid();
      network =
        getLucidNetworkLabel(lucid) === 'Mainnet' ? 'Mainnet' : 'Preprod Testnet';
    } catch {
      // Lucid non disponible
    }

    let errorMessage = error.message || 'Erreur lors de la création de la transaction';
    if (
      error.message?.includes('declined') ||
      error.message?.includes('user declined') ||
      error.message?.includes('rejected')
    ) {
      errorMessage =
        'Transaction annulée. Vous avez refusé de signer la transaction dans votre wallet.';
    } else if (
      error.message?.includes('insufficient') ||
      error.message?.includes('balance')
    ) {
      errorMessage =
        "Solde insuffisant. Vérifiez que vous avez assez d'ADA dans votre wallet pour couvrir le montant et les frais de transaction.";
    }

    return {
      txHash: '',
      status: 'failed',
      network,
      message: errorMessage,
    };
  }
};
