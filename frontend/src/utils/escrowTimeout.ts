import { supabase } from '../lib/supabase';

const CLEANUP_KEY = 'wenze-last-escrow-cleanup';
const CLEANUP_THROTTLE_MS = 30_000; // Evite des RPC répétés à chaque rendu

/**
 * Exécute périodiquement la routine testnet qui expire les escrows trop anciens
 * et remet les produits sur le marché.
 */
export const runEscrowTimeoutCleanup = async (timeoutMinutes = 5): Promise<void> => {
  try {
    const lastRun = Number(localStorage.getItem(CLEANUP_KEY) || '0');
    const now = Date.now();
    if (now - lastRun < CLEANUP_THROTTLE_MS) return;

    localStorage.setItem(CLEANUP_KEY, String(now));
    await supabase.rpc('expire_stale_escrows_testnet', {
      p_timeout_minutes: timeoutMinutes,
    });
  } catch (error) {
    // Non bloquant: on laisse le flux UI continuer même si la routine échoue.
    console.warn('Escrow timeout cleanup skipped:', error);
  }
};
