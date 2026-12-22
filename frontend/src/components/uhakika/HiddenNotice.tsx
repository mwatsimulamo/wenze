import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Listing } from '../../utils/listings';
import { requestReview } from '../../utils/moderation';
import { saveError } from '../../utils/saveErrors';

const LINK = 'inline-flex min-h-[44px] items-center font-semibold underline underline-offset-4';

/** Dit au vendeur pourquoi son annonce est masquée, et comment la remettre en ligne. */
const HiddenNotice = ({ listing, onChange, titled = false }: { listing: Listing; onChange: (change: Partial<Listing>) => void; titled?: boolean }) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const ask = async () => {
    setBusy(true);
    setError('');
    try {
      await requestReview(listing.id);
      onChange({ review_requested_at: new Date().toISOString() });
    } catch (cause) {
      console.error('Demande non envoyée :', cause);
      setError(saveError(cause));
    }
    setBusy(false);
  };
  return (
    <div className="rounded-2xl border-2 border-brique bg-white p-4 text-basalte dark:bg-gray-800 dark:text-white">
      <p className="font-semibold">{titled ? `« ${listing.title} » est masquée` : 'Votre annonce est masquée'}</p>
      <p className="mt-1 break-words">Raison : {listing.hidden_reason}</p>
      {listing.review_requested_at ? (
        <p className="mt-2">Demande envoyée. L’équipe va revoir l’annonce.</p>
      ) : (
        <p className="mt-1 flex flex-wrap gap-x-5">
          <Link to={`/products/${listing.id}/edit`} className={LINK}>Corriger</Link>
          <button type="button" disabled={busy} onClick={ask} className={LINK}>J’ai corrigé, revoir l’annonce</button>
        </p>
      )}
      {error && <p role="alert" className="mt-1 font-semibold">{error}</p>}
    </div>
  );
};

export default HiddenNotice;
