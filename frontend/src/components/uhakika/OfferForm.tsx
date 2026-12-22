import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Listing, listingPriceFC, sendOffer } from '../../utils/listings';
import { BUTTON_DARK, TITLE } from './styles';

/** Écrire au vendeur sur le site, avec un prix. Marche même s'il n'a pas indiqué de WhatsApp. */
const OfferForm = ({ listing }: { listing: Listing }) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [price, setPrice] = useState(() => String(Math.round(listingPriceFC(listing))));
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const amount = Number(price);
    if (!user || !(amount > 0)) {
      setError('Indiquez un prix en francs congolais.');
      return;
    }
    setSending(true);
    setError('');
    try {
      navigate(`/orders/${await sendOffer(listing, user.id, amount)}`);
    } catch (cause) {
      console.error('Proposition non envoyée :', cause);
      setError('Votre message n’est pas parti. Vérifiez votre connexion, puis réessayez.');
      setSending(false);
    }
  };

  return (
    <div className="mt-6 rounded-2xl bg-brume p-5">
      <h2 className={`${TITLE} text-[22px] leading-tight`}>Écrire au vendeur sur Uhakika</h2>
      {user ? (
        <form onSubmit={handleSubmit} noValidate>
          <label htmlFor="prix" className="mt-3 block font-medium">Votre prix en FC</label>
          <div className="mt-1.5 flex flex-wrap gap-2.5">
            <input
              id="prix"
              type="number"
              inputMode="numeric"
              min="1"
              value={price}
              onChange={(event) => setPrice(event.target.value)}
              className="min-h-[52px] min-w-0 flex-[1_1_140px] rounded-xl border-2 border-[#7a868b] bg-white px-4 focus:border-basalte focus:outline-none"
            />
            <button type="submit" disabled={sending} className={`${BUTTON_DARK} flex-[1_1_140px] disabled:opacity-60`}>
              {sending ? 'Envoi…' : 'Envoyer'}
            </button>
          </div>
          {error && <p role="alert" className="mt-3 font-semibold">{error}</p>}
          <p className="mt-3 text-[15px] text-gris">Gardez le prix affiché ou proposez le vôtre. Vous ne payez rien maintenant.</p>
        </form>
      ) : (
        <>
          <p className="mt-2">Connectez-vous pour envoyer un message avec votre prix. Vous ne payez rien maintenant.</p>
          <Link to="/login" className={`${BUTTON_DARK} mt-4`}>Se connecter</Link>
        </>
      )}
    </div>
  );
};

export default OfferForm;
