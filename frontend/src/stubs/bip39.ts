/**
 * Shim ESM pour bip39 (CJS) — requis par @lucid-evolution sous Vite.
 * Importe le fichier CJS réel pour éviter une boucle d'alias.
 */
// @ts-expect-error CJS package without proper ESM named exports
import * as bip39Cjs from '../../node_modules/bip39/src/index.js';

const bip39 = (bip39Cjs as any).default ?? bip39Cjs;

export const generateMnemonic = bip39.generateMnemonic.bind(bip39);
export const validateMnemonic = bip39.validateMnemonic.bind(bip39);
export const mnemonicToEntropy = bip39.mnemonicToEntropy.bind(bip39);
export const entropyToMnemonic = bip39.entropyToMnemonic.bind(bip39);
export const mnemonicToSeed = bip39.mnemonicToSeed.bind(bip39);
export const mnemonicToSeedSync = bip39.mnemonicToSeedSync.bind(bip39);
export const getDefaultWordlist = bip39.getDefaultWordlist?.bind(bip39);
export const setDefaultWordlist = bip39.setDefaultWordlist?.bind(bip39);
export const wordlists = bip39.wordlists;

export default bip39;
