import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useReturnState } from '../../utils/returnTo';
import { Listing, listingPriceFC, sendOffer } from '../../utils/listings';
import { saveError } from '../../utils/saveErrors';
import { Dots } from './Loading';
import { BUTTON_MAIN, TITLE } from './styles';

/** Écrire au vendeur sur le site, avec un prix. Marche même s'il n'a pas indiqué de WhatsApp. */
const OfferForm = ({ listing, choice }: { listing: Listing; choice: string }) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const returnState = useReturnState();
  const [price, setPrice] = useState(() => String(listing.price_usd ?? Math.round(listingPriceFC(listing))));
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const amount = Number(price);
    if (!user || !(amount > 0)) {
      setError(`Indiquez un prix en ${listing.price_usd ? 'dollars' : 'francs congolais'}.`);
      return;
    }
    setSending(true);
    setError('');
    try {
      navigate(`/orders/${await sendOffer(listing, user.id, amount, choice)}`);
    } catch (cause) {
      console.error('Proposition non envoyée :', cause);
      setError(`Votre message n’est pas parti. ${saveError(cause)}`);
      setSending(false);
    }
  };

  return (
    <div className="mt-6 rounded-[16px] bg-sable p-5">
      <h2 className={`${TITLE} text-[22px] leading-tight`}>Proposer un prix</h2>
      {user ? (
        <form onSubmit={handleSubmit} noValidate>
          <label htmlFor="prix" className="mt-3 block font-medium">Votre prix en {listing.price_usd ? '$' : 'FC'}</label>
          <div className="mt-1.5 flex flex-wrap gap-2.5">
            <input
              id="prix"
              type="number"
              inputMode="decimal"
              step="any"
              min="1"
              value={price}
              onChange={(event) => setPrice(event.target.value)}
              className="min-h-[52px] min-w-0 flex-[1_1_140px] rounded-xl border-2 border-[#85817a] bg-white px-4 focus:border-basalte focus:outline-none"
            />
            <button type="submit" disabled={sending} className={`${BUTTON_MAIN} flex-[1_1_140px] disabled:opacity-60`}>
              {sending ? <Dots /> : 'Envoyer mon offre'}
            </button>
          </div>
          {error && <p role="alert" className="mt-3 font-semibold">{error}</p>}
          <p className="mt-3 text-[15px] text-gris">Gardez le prix affiché ou proposez le vôtre. Vous ne payez rien maintenant.</p>
        </form>
      ) : (
        <>
          <p className="mt-2">Connectez-vous pour envoyer un message avec votre prix. Vous ne payez rien maintenant.</p>
          <Link to="/login" state={returnState} className={`${BUTTON_MAIN} mt-4`}>Se connecter</Link>
        </>
      )}
    </div>
  );
};

export default OfferForm;
