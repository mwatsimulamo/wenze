/**
 * Envoi de récompenses ADA via Lucid Evolution
 */

import { toUnit, type LucidEvolution } from '@lucid-evolution/lucid';
import { getLucid } from './lucidService';

export const adaToLovelace = (ada: number): bigint =>
  BigInt(Math.floor(ada * 1_000_000));

export const sendRewardPayment = async (
  recipientAddress: string,
  amountAda: number,
  lucidInstance?: LucidEvolution | null
): Promise<{ txHash: string; success: boolean; error?: string }> => {
  try {
    const lucid = lucidInstance || getLucid();

    try {
      await lucid.wallet().address();
    } catch {
      throw new Error('Aucun wallet connecté dans Lucid.');
    }

    if (
      !recipientAddress ||
      (!recipientAddress.startsWith('addr') &&
        !recipientAddress.startsWith('addr_test'))
    ) {
      throw new Error(
        'Adresse Cardano invalide. L\'adresse doit commencer par "addr" ou "addr_test".'
      );
    }

    if (amountAda <= 0) {
      throw new Error('Le montant doit être supérieur à zéro.');
    }

    const amountLovelace = adaToLovelace(amountAda);
    console.log(
      `💸 Envoi de ${amountAda} ADA (${amountLovelace.toString()} Lovelace) à ${recipientAddress}`
    );

    const tx = await lucid
      .newTx()
      .pay.ToAddress(recipientAddress, { lovelace: amountLovelace })
      .complete();

    const signedTx = await tx.sign.withWallet().complete();
    const txHash = await signedTx.submit();
    console.log(`✅ Transaction soumise: ${txHash}`);

    return { txHash, success: true };
  } catch (error: any) {
    console.error("❌ Erreur lors de l'envoi de la récompense:", error);
    return {
      txHash: '',
      success: false,
      error: error.message || "Erreur lors de l'envoi de la récompense",
    };
  }
};

export const sendBulkRewardPayments = async (
  payments: Array<{ address: string; amountAda: number }>,
  lucidInstance?: LucidEvolution | null
): Promise<{
  txHash: string;
  success: boolean;
  error?: string;
  failedPayments?: number;
}> => {
  try {
    const lucid = lucidInstance || getLucid();

    try {
      await lucid.wallet().address();
    } catch {
      throw new Error('Aucun wallet connecté dans Lucid.');
    }

    if (payments.length === 0) {
      throw new Error('Aucun paiement à effectuer.');
    }

    for (const payment of payments) {
      if (
        !payment.address ||
        (!payment.address.startsWith('addr') &&
          !payment.address.startsWith('addr_test'))
      ) {
        throw new Error(`Adresse invalide: ${payment.address}`);
      }
      if (payment.amountAda <= 0) {
        throw new Error(
          `Montant invalide pour l'adresse ${payment.address}: ${payment.amountAda}`
        );
      }
    }

    let tx = lucid.newTx();
    for (const payment of payments) {
      tx = tx.pay.ToAddress(payment.address, {
        lovelace: adaToLovelace(payment.amountAda),
      });
    }

    const completedTx = await tx.complete();
    const signedTx = await completedTx.sign.withWallet().complete();
    const txHash = await signedTx.submit();

    return { txHash, success: true };
  } catch (error: any) {
    console.error("❌ Erreur lors de l'envoi en batch:", error);
    return {
      txHash: '',
      success: false,
      error: error.message || "Erreur lors de l'envoi en batch",
    };
  }
};

// Conservé pour compatibilité éventuelle avec des tokens
export { toUnit };
