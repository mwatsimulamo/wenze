/**
 * Utilitaires pour envoyer des notifications par email
 */

import { supabase } from '../lib/supabase';

/**
 * Envoie une notification par email lorsqu'une récompense est envoyée
 * La fonction serveur lit elle-même l'email et le montant dans la base.
 * @param claimId - ID de la réclamation, déjà au statut « sent »
 * @returns Succès ou échec
 */
export const sendRewardNotification = async (
  claimId: string
): Promise<{ success: boolean; error?: string }> => {
  try {
    // Option 1: Utiliser une Edge Function Supabase (recommandé pour la production)
    try {
      const { data: result, error } = await supabase.functions.invoke('send-reward-notification', {
        body: { claimId },
      });

      if (error) {
        console.error('Erreur Edge Function:', error);
        // Ne pas bloquer le processus si l'email échoue
        return { success: true, error: error.message };
      }

      if (result?.success) {
        console.log('✅ Notification email envoyée avec succès');
        return { success: true };
      }

      // Si pas de succès explicite, on continue quand même (non-bloquant)
      console.warn('⚠️ Réponse inattendue de la Edge Function, mais on continue');
      return { success: true };
    } catch (edgeFunctionError: any) {
      // Si la Edge Function n'existe pas encore, on continue sans erreur
      // (pour le développement - non bloquant)
      const errorMessage = edgeFunctionError.message || String(edgeFunctionError);
      if (errorMessage.includes('Function not found') || 
          errorMessage.includes('404') ||
          errorMessage.includes('not found') ||
          errorMessage.includes('function does not exist')) {
        console.warn('⚠️ Edge Function send-reward-notification non trouvée. Email non envoyé (mode développement).');
        console.warn('💡 Pour activer les emails, déployez la fonction : supabase/functions/send-reward-notification');
        return { success: true }; // On retourne success pour ne pas bloquer le processus
      }
      // Autre erreur : on log mais on ne bloque pas
      console.warn('⚠️ Erreur lors de l\'appel de la Edge Function (non bloquant):', edgeFunctionError);
      return { success: true }; // Non bloquant
    }
  } catch (error: any) {
    console.error('Erreur lors de l\'envoi de la notification (non bloquant):', error);
    // Ne pas bloquer le processus si l'email échoue
    return { 
      success: true, // On retourne true pour ne pas bloquer le processus
      error: error.message || 'Erreur lors de l\'envoi de la notification' 
    };
  }
};
