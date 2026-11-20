/**
 * Utilitaire pour jouer un son de notification
 */

let audioContext: AudioContext | null = null;

/**
 * Initialise l'AudioContext (nécessaire pour les navigateurs modernes)
 */
const initAudioContext = () => {
  if (!audioContext) {
    audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
  }
  return audioContext;
};

/**
 * Joue un son de notification simple
 * Utilise l'API Web Audio pour générer un son sans fichier externe
 */
export const playNotificationSound = () => {
  try {
    const ctx = initAudioContext();
    
    // Créer un oscillateur pour générer un son
    const oscillator = ctx.createOscillator();
    const gainNode = ctx.createGain();
    
    // Connecter l'oscillateur au gain node, puis à la sortie
    oscillator.connect(gainNode);
    gainNode.connect(ctx.destination);
    
    // Configuration du son (fréquence, type d'onde, volume)
    oscillator.frequency.value = 800; // Fréquence en Hz (son aigu)
    oscillator.type = 'sine'; // Type d'onde (sine = doux)
    
    // Enveloppe du son (fade in/out pour un son agréable)
    const now = ctx.currentTime;
    gainNode.gain.setValueAtTime(0, now);
    gainNode.gain.linearRampToValueAtTime(0.3, now + 0.01); // Volume max
    gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.3); // Fade out
    
    // Démarrer et arrêter l'oscillateur
    oscillator.start(now);
    oscillator.stop(now + 0.3); // Durée du son : 300ms
    
    // Jouer un deuxième bip plus court après une petite pause (double notification)
    setTimeout(() => {
      const oscillator2 = ctx.createOscillator();
      const gainNode2 = ctx.createGain();
      
      oscillator2.connect(gainNode2);
      gainNode2.connect(ctx.destination);
      
      oscillator2.frequency.value = 1000; // Son légèrement plus aigu
      oscillator2.type = 'sine';
      
      const now2 = ctx.currentTime;
      gainNode2.gain.setValueAtTime(0, now2);
      gainNode2.gain.linearRampToValueAtTime(0.2, now2 + 0.01);
      gainNode2.gain.exponentialRampToValueAtTime(0.01, now2 + 0.15);
      
      oscillator2.start(now2);
      oscillator2.stop(now2 + 0.15);
    }, 150);
  } catch (error) {
    // Si l'API Web Audio n'est pas disponible, ignorer silencieusement
    console.warn('Impossible de jouer le son de notification:', error);
  }
};

/**
 * Vérifie si les notifications sonores sont activées (basé sur les préférences utilisateur)
 * Pour l'instant, toujours activées, mais peut être étendu avec des préférences utilisateur
 */
export const shouldPlayNotificationSound = (): boolean => {
  // Vérifier si la page est visible (ne pas jouer de son si l'utilisateur est sur un autre onglet)
  if (document.hidden) {
    return false;
  }
  
  // Pour l'instant, toujours activer les sons
  // TODO: Ajouter une préférence utilisateur pour activer/désactiver les sons
  return true;
};


