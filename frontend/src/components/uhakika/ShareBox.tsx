import { useEffect, useState } from 'react';
import { Listing } from '../../utils/listings';
import { listingMessage, listingUrl, statusImage, whatsAppShareUrl } from '../../utils/share';
import { Dots } from './Loading';
import { BUTTON_MAIN, BUTTON_OUTLINE, TITLE } from './styles';

export const CopyLink = ({ text, label = 'Copier le lien', className = '' }: { text: string; label?: string; className?: string }) => {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      window.prompt('Copiez ce texte :', text);
    }
  };
  return <button type="button" onClick={copy} className={`${BUTTON_OUTLINE} ${className}`}><span aria-live="polite">{copied ? 'Copié' : label}</span></button>;
};

/** Partage d'une annonce : lien pour les groupes, image pour les statuts. */
const ShareBox = ({ listing, place, published }: { listing: Listing; place: string | null; published: boolean }) => {
  const [image, setImage] = useState<{ file: File; url: string } | null>(null);
  const [state, setState] = useState<'idle' | 'working' | 'failed'>('idle');
  const [saved, setSaved] = useState(false);

  useEffect(() => () => { if (image) URL.revokeObjectURL(image.url); }, [image]);

  const prepare = async () => {
    setState('working');
    try {
      const file = await statusImage(listing, place);
      setImage({ file, url: URL.createObjectURL(file) });
      setState('idle');
    } catch (error) {
      console.error('Image de statut impossible :', error);
      setState('failed');
    }
  };

  const canShareFile = image && navigator.canShare?.({ files: [image.file] });
  const share = async () => {
    try {
      await navigator.share({ files: [image!.file], text: listingMessage(listing) });
    } catch (error) {
      if ((error as Error).name !== 'AbortError') setState('failed');
    }
  };

  return (
    <section aria-label="Partager l’annonce" className="mb-7 rounded-[18px] bg-sable p-5 sm:p-6">
      <h2 className={`${TITLE} text-[23px] leading-tight`}>{published ? 'Votre annonce est en ligne. Partagez-la' : 'Partagez votre annonce'}</h2>
      <p className="mt-1">Dans vos groupes, le lien montre la photo et le prix.</p>
      <div className="mt-4 flex flex-wrap gap-3">
        <a href={whatsAppShareUrl(listingMessage(listing))} target="_blank" rel="noopener noreferrer" className={`${BUTTON_MAIN} flex-[1_1_220px]`}>Envoyer sur WhatsApp</a>
        {!image && <button type="button" onClick={prepare} disabled={state === 'working'} className={`${BUTTON_OUTLINE} flex-[1_1_220px]`}>{state === 'working' ? <Dots /> : 'Image pour mon statut'}</button>}
        <CopyLink text={listingUrl(listing)} className="flex-[1_1_180px]" />
      </div>
      {state === 'failed' && <p role="alert" className="mt-3 font-medium">Cela n’a pas marché. Utilisez « Envoyer sur WhatsApp », puis choisissez « Mon statut ».</p>}
      {image && (
        <div className="mt-5 flex flex-wrap items-center gap-6">
          <img src={image.url} alt="Aperçu de votre statut" className="w-[180px] rounded-[16px]" />
          <div className="min-w-0 flex-[1_1_240px]">
            {canShareFile ? (
              <>
                <p>Choisissez WhatsApp, puis « Mon statut ». Le lien va dans la légende.</p>
                <button type="button" onClick={share} className={`${BUTTON_MAIN} mt-4`}>Partager l’image</button>
              </>
            ) : (
              <>
                <p>{saved ? 'Ajoutez l’image à votre statut, puis collez le lien dans la légende.' : 'Enregistrez l’image, puis ajoutez-la à votre statut WhatsApp.'}</p>
                <a href={image.url} download={image.file.name} onClick={() => setSaved(true)} className={`${BUTTON_MAIN} mt-4`}>Enregistrer l’image</a>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
};

export default ShareBox;
