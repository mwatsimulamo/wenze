import { useEffect, useRef, useState } from 'react';
import { Play, Volume2 } from 'lucide-react';
import { H2, WRAP } from './styles';

const SEEN = 'uhakika-video-vue';

/** Seule sans qu'on la demande si elle ne coûte rien : ordinateur ou Wi-Fi, première visite, animations acceptées. */
export const mayStartAlone = (): boolean => {
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean; type?: string; effectiveType?: string } };
  if (connection?.saveData || connection?.type === 'cellular' || /2g|3g/.test(connection?.effectiveType ?? '')) return false;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || localStorage.getItem(SEEN)) return false;
  return connection?.type === 'wifi' || window.matchMedia('(min-width: 1024px) and (hover: hover)').matches;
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
    if (sound) player.currentTime = 0;
    localStorage.setItem(SEEN, '1');
    setState(sound ? 'son' : 'muette');
    player.play().catch((error: DOMException) => {
      // Lecture refusée par le navigateur, ou arrêtée : on revient à l'affiche.
      if (error.name !== 'AbortError') setState('affiche');
    });
  };

  // Démarre sans le son quand la vidéo arrive à l'écran, et s'arrête quand elle le quitte.
  useEffect(() => {
    if (!mayStartAlone()) return;
    let started = false;
    const check = () => {
      const player = video.current;
      if (!player) return;
      const { top, height } = player.getBoundingClientRect();
      const visible = top + height * 0.5 > 0 && top + height * 0.5 < window.innerHeight;
      if (visible && !started) {
        started = true;
        if (player.paused && player.currentTime === 0) start(false);
      } else if (!visible && started && player.muted && !player.paused) player.pause();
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
      <div className={WRAP}>
        <h2 id="titre-video" className={`${H2} mb-6`}>Comment ça marche, en 47 secondes</h2>
        <div className="relative mx-auto aspect-[9/16] max-w-[400px] overflow-hidden rounded-[24px] bg-basalte sm:aspect-video sm:max-w-none">
          <video
            ref={video}
            src={`/video/uhakika-${format}.mp4`}
            poster={`/video/affiche-${format}.webp`}
            preload="none"
            playsInline
            controls={state !== 'affiche'}
            onError={() => { setFailed(true); setState('affiche'); }}
            aria-label="Présentation d’Uhakika : chercher, rencontrer le vendeur, vérifier, payer et vendre"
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
          {state === 'muette' && (
            <button type="button" onClick={() => start(true)} className="absolute right-4 top-4 inline-flex min-h-[52px] items-center gap-2.5 rounded-xl bg-white px-5 text-[17px] font-semibold text-basalte hover:bg-sable">
              <Volume2 className="h-6 w-6" aria-hidden="true" />Écouter avec le son
            </button>
          )}
        </div>
        {failed && <p role="alert" className="mt-3">La vidéo ne se charge pas. Vérifiez votre connexion, puis réessayez.</p>}
      </div>
    </section>
  );
};

export default PromoVideo;
