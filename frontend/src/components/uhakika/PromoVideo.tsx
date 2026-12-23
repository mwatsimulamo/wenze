import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Play, Volume2, VolumeX } from 'lucide-react';
import { BUTTON_OUTLINE, H2, WRAP } from './styles';

/** La vidéo démarre seule, sauf économie de données ou réseau trop lent. Elle est muette et peut être mise en pause. */
export const mayStartAlone = (): boolean => {
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } };
  return !connection?.saveData && connection?.effectiveType !== 'slow-2g';
};

/** Présentation d'Uhakika en 47 secondes. Rien n'est téléchargé avant la lecture, sauf l'affiche. */
const PromoVideo = () => {
  const video = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<'affiche' | 'muette' | 'son'>('affiche');
  const [failed, setFailed] = useState(false);
  const [format] = useState(() => (window.matchMedia('(min-width: 640px)').matches ? 'large' : 'haut'));

  const start = (sound: boolean) => {
    const player = video.current;
    if (!player) return;
    setFailed(false);
    player.muted = !sound;
    setState(sound ? 'son' : 'muette');
    player.play().catch((error: DOMException) => {
      // Lecture refusée par le navigateur, ou arrêtée : on revient à l'affiche.
      if (error.name !== 'AbortError') setState('affiche');
    });
  };

  const toggleSound = () => {
    const player = video.current;
    if (!player) return;
    player.muted = !player.muted;
    if (!player.muted && player.volume === 0) player.volume = 1;
    // Demander le son d'une vidéo en pause, c'est vouloir l'écouter.
    if (!player.muted && player.paused) start(true);
  };

  // Joue sans le son quand la vidéo arrive à l'écran, s'arrête quand elle le quitte et reprend au retour.
  useEffect(() => {
    // Une pause faite par la personne n'est jamais annulée.
    let resume = true;
    const check = () => {
      const player = video.current;
      if (!player) return;
      const { top, height } = player.getBoundingClientRect();
      const visible = top + height * 0.5 > 0 && top + height * 0.5 < window.innerHeight;
      if (visible && resume && (player.currentTime > 0 || mayStartAlone())) {
        resume = false;
        if (player.paused) start(player.currentTime > 0 && !player.muted);
      } else if (!visible && !player.paused) {
        resume = true;
        player.pause();
      }
    };
    check();
    window.addEventListener('scroll', check, { passive: true });
    window.addEventListener('resize', check);
    return () => {
      window.removeEventListener('scroll', check);
      window.removeEventListener('resize', check);
    };
  }, []);

  return (
    <section aria-labelledby="titre-video" className="px-5 pt-12 lg:px-16 lg:pt-16">
      <div className={`${WRAP} lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,2.3fr)] lg:items-center lg:gap-14`}>
        <div className="mb-6 lg:mb-0">
          <h2 id="titre-video" className={H2}>Comment ça marche, en 47 secondes</h2>
          <p className="mt-4 hidden text-[19px] text-gris lg:block">Cherchez, discutez le prix, vérifiez, puis payez.</p>
          <Link to="/annonces" className={`${BUTTON_OUTLINE} mt-7 !hidden lg:!inline-flex`}>Voir les annonces</Link>
        </div>
        <div className="relative mx-auto w-full aspect-[9/16] max-w-[400px] overflow-hidden rounded-[24px] bg-basalte sm:aspect-video sm:max-w-none">
          <video
            ref={video}
            src={`/video/uhakika-${format}.mp4`}
            poster={`/video/affiche-${format}.webp`}
            preload="none"
            playsInline
            controls={state !== 'affiche'}
            onVolumeChange={({ currentTarget: { muted, volume } }) => setState((now) => (now === 'affiche' ? now : muted || volume === 0 ? 'muette' : 'son'))}
            onError={() => { setFailed(true); setState('affiche'); }}
            aria-label="Présentation d’Uhakika : chercher, discuter le prix, vérifier, payer et vendre"
            className="h-full w-full object-cover"
          >
            <track kind="captions" srcLang="fr" label="Français" src="/video/uhakika.vtt" />
          </video>
          {state === 'affiche' && (
            <button type="button" onClick={() => start(true)} className="group absolute inset-0 flex items-end justify-center p-6 sm:justify-start sm:p-[6.5%] focus-visible:outline focus-visible:outline-[4px] focus-visible:-outline-offset-8 focus-visible:outline-white">
              <span className="inline-flex min-h-[64px] items-center gap-3 whitespace-nowrap rounded-2xl bg-white px-6 sm:px-7 text-[20px] font-bold text-basalte shadow-[0_10px_30px_rgba(10,10,10,.35)] transition-colors group-hover:bg-sable">
                <Play className="h-7 w-7 fill-current" aria-hidden="true" />Voir la vidéo <span className="font-normal">(3,4 Mo)</span>
              </span>
            </button>
          )}
          {state !== 'affiche' && (
            <button type="button" onClick={toggleSound} aria-label={state === 'son' ? 'Couper le son' : undefined} className="absolute right-3 top-3 inline-flex min-h-[48px] min-w-[48px] items-center justify-center gap-2.5 rounded-xl bg-white px-3 text-[16px] font-semibold text-basalte shadow-[0_6px_20px_rgba(10,10,10,.3)] hover:bg-sable focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-white sm:right-4 sm:top-4">
              {state === 'son' ? <Volume2 className="h-6 w-6" aria-hidden="true" /> : <><VolumeX className="h-6 w-6" aria-hidden="true" />Activer le son</>}
            </button>
          )}
        </div>
        {failed && <p role="alert" className="mt-3 lg:col-start-2">La vidéo ne se charge pas. Vérifiez votre connexion, puis réessayez.</p>}
      </div>
    </section>
  );
};

export default PromoVideo;
