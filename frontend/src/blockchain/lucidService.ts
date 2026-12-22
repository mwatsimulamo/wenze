/**
 * Service Lucid Evolution pour les transactions Cardano
 * Gère l'initialisation et les interactions avec la blockchain
 */

import {
  Lucid,
  Blockfrost,
  type LucidEvolution,
  type WalletApi,
  type TxHash,
  type Network,
} from '@lucid-evolution/lucid';
import { getBlockfrostUrl, getBlockfrostProjectId } from './config';

interface LucidCacheEntry {
  lucid: LucidEvolution;
  walletId: string;
  network: 'mainnet' | 'testnet';
  timestamp: number;
}

let lucidCache: Map<string, LucidCacheEntry> = new Map();
const CACHE_DURATION = 5 * 60 * 1000;
let lucidInstance: LucidEvolution | null = null;

const toLucidNetwork = (network: 'mainnet' | 'testnet'): Network =>
  network === 'testnet' ? 'Preprod' : 'Mainnet';

const isBlockfrostAuthError = (error: any): boolean => {
  const errorMessage = error?.message?.toLowerCase() || '';
  const errorString = String(error).toLowerCase();
  return (
    errorMessage.includes('403') ||
    errorMessage.includes('401') ||
    errorMessage.includes('unauthorized') ||
    errorMessage.includes('forbidden') ||
    errorMessage.includes('invalid api key') ||
    errorMessage.includes('api key') ||
    errorString.includes('403') ||
    errorString.includes('401') ||
    error?.status === 403 ||
    error?.status === 401
  );
};

const getCacheKey = (_walletApi: WalletApi, network: 'mainnet' | 'testnet'): string =>
  `lucid_${network}_default`;

const cleanLucidCache = (): void => {
  const now = Date.now();
  for (const [key, entry] of lucidCache.entries()) {
    if (now - entry.timestamp > CACHE_DURATION) {
      lucidCache.delete(key);
    }
  }
};

/**
 * Initialise Lucid Evolution avec un wallet CIP-30
 */
export const initLucid = async (
  walletApi: WalletApi,
  network: 'mainnet' | 'testnet' = 'testnet'
): Promise<LucidEvolution> => {
  try {
    cleanLucidCache();

    const cacheKey = getCacheKey(walletApi, network);
    const cached = lucidCache.get(cacheKey);

    if (cached && Date.now() - cached.timestamp < CACHE_DURATION) {
      try {
        cached.lucid.selectWallet.fromAPI(walletApi);
        console.log('✅ Lucid Evolution réutilisé depuis le cache');
        lucidInstance = cached.lucid;
        return cached.lucid;
      } catch {
        lucidCache.delete(cacheKey);
      }
    }

    const blockfrostUrl = getBlockfrostUrl(network);
    const projectId = getBlockfrostProjectId(network);

    if (!blockfrostUrl || blockfrostUrl.trim() === '' || !projectId || projectId.trim() === '') {
      const envVarName =
        network === 'testnet'
          ? 'VITE_DEMETER_BLOCKFROST_URL_PREPROD + VITE_DEMETER_BLOCKFROST_KEY_PREPROD (ou VITE_BLOCKFROST_PROJECT_ID)'
          : 'VITE_BLOCKFROST_MAINNET_PROJECT_ID';
      throw new Error(
        `Blockfrost non configuré. Veuillez configurer ${envVarName} dans les variables d'environnement.`
      );
    }

    const networkName = toLucidNetwork(network);
    console.log('🔧 Initialisation de Lucid Evolution...');

    let lucid: LucidEvolution;
    try {
      lucid = await Lucid(new Blockfrost(blockfrostUrl, projectId), networkName);
      console.log('✅ Lucid Evolution initialisé');
    } catch (blockfrostError: any) {
      console.error('❌ Erreur provider Blockfrost/Demeter:', blockfrostError);
      if (isBlockfrostAuthError(blockfrostError)) {
        const envVarName =
          network === 'testnet'
            ? 'VITE_DEMETER_BLOCKFROST_URL_PREPROD / VITE_DEMETER_BLOCKFROST_KEY_PREPROD (ou VITE_BLOCKFROST_PROJECT_ID)'
            : 'VITE_BLOCKFROST_MAINNET_PROJECT_ID';
        throw new Error(
          `Clé API Blockfrost invalide ou manquante (403/401). Vérifiez ${envVarName}.`
        );
      }
      throw new Error(
        `Blockfrost non disponible: ${blockfrostError?.message || 'Erreur inconnue'}`
      );
    }

    lucid.selectWallet.fromAPI(walletApi);

    lucidCache.set(cacheKey, {
      lucid,
      walletId: cacheKey,
      network,
      timestamp: Date.now(),
    });

    lucidInstance = lucid;
    return lucid;
  } catch (error: any) {
    console.error("❌ Erreur lors de l'initialisation de Lucid Evolution:", error);
    throw error;
  }
};

export const getLucid = (): LucidEvolution => {
  if (!lucidInstance) {
    throw new Error("Lucid n'est pas initialisé. Appelez initLucid() d'abord.");
  }
  return lucidInstance;
};

export const resetLucid = (): void => {
  lucidInstance = null;
  lucidCache.clear();
};

export const getLucidNetworkLabel = (
  lucid: LucidEvolution
): 'Preprod' | 'Mainnet' | Network => {
  return lucid.config().network || 'Preprod';
};

export const adaToLovelace = (ada: number): bigint =>
  BigInt(Math.floor(ada * 1_000_000));

export const lovelaceToAda = (lovelace: bigint | number): number => {
  const value = typeof lovelace === 'bigint' ? Number(lovelace) : lovelace;
  return value / 1_000_000;
};

export const waitForConfirmation = async (
  txHash: TxHash,
  _confirmations: number = 2
): Promise<boolean> => {
  const lucid = getLucid();
  try {
    await lucid.awaitTx(txHash);
    return true;
  } catch (error) {
    console.error('Error waiting for confirmation:', error);
    return false;
  }
};

export const formatTxHash = (txHash: TxHash): string =>
  `${txHash.slice(0, 10)}...${txHash.slice(-10)}`;

export const getExplorerUrl = (
  txHash: TxHash,
  network: 'mainnet' | 'testnet' = 'testnet'
): string => {
  if (network === 'testnet') {
    return `https://preprod.cardanoscan.io/transaction/${txHash}`;
  }
  return `https://cardanoscan.io/transaction/${txHash}`;
};
