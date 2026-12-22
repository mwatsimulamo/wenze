/**
 * Utilitaires pour calculer l'adresse d'un script Cardano à partir de son hash
 */

import * as bech32 from 'bech32';
import { fromHex } from '@lucid-evolution/lucid';

/**
 * Calcule l'adresse d'un script Plutus à partir de son hash
 */
export function calculateScriptAddress(
  scriptHash: string,
  network: 'mainnet' | 'testnet' = 'testnet'
): string {
  const hashBytes = fromHex(scriptHash);
  const headerByte = network === 'testnet' ? 0x00 : 0x01;
  const payload = new Uint8Array([headerByte, ...hashBytes]);
  const prefix = network === 'testnet' ? 'addr_test' : 'addr';
  const words = bech32.toWords(payload);
  return bech32.encode(prefix, words, bech32.encodings.BECH32);
}

export function extractScriptHash(validatorJson: string): string | null {
  try {
    const validatorData = JSON.parse(validatorJson);
    if (validatorData.hash) return validatorData.hash;
    return null;
  } catch (error) {
    console.error("Erreur lors de l'extraction du hash:", error);
    return null;
  }
}
