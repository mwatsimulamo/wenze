import { useState } from 'react';
import { canDeliver } from '../../utils/terms';
import { Listing } from '../../utils/listings';
import { confirmAvailable, isExpired, markSold, needsConfirmation, putBackOnSale, quantityOf } from '../../utils/stock';
import { BUTTON_MAIN, BUTTON_OUTLINE, TITLE } from './styles';

type Change = Partial<Listing>;

/** Lance une action de stock et garde son état : en cours, ou échouée. */
export const useStockAction = (onChange: (change: Change) => void) => {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const run = async (action: () => Promise<Change>) => {
    setBusy(true);
    setFailed(false);
    try {
      onChange(await action());
    } catch (error) {
      console.error('Annonce non mise à jour :', error);
      setFailed(true);
    }
    setBusy(false);
  };
  return { busy, failed, run };
};

/** Pour le vendeur : vendu, remettre en vente, ou confirmer que le produit est toujours là. */
const StockActions = ({ listing, onChange }: { listing: Listing; onChange: (change: Change) => void }) => {
  const { busy, failed, run } = useStockAction(onChange);
  const quantity = quantityOf(listing);
  const button = `${BUTTON_OUTLINE} flex-[1_1_200px] disabled:opacity-60`;
  // « suspended » et « escrow_web2 » ne dépendent pas du vendeur.
  if (listing.status !== 'available' && listing.status !== 'sold') return null;

  return (
    <div className="w-full rounded-[16px] bg-sable p-5">
      {listing.status === 'sold' ? (
        <>
          <p>L’annonce n’est plus dans les listes. Son lien reste ouvert et montre vos autres produits.</p>
          <button type="button" disabled={busy} onClick={() => run(() => putBackOnSale(listing))} className={`${button} mt-4 w-full`}>Remettre en vente</button>
        </>
      ) : needsConfirmation(listing) ? (
        <>
          <h2 className={`${TITLE} text-[22px] leading-tight`}>Toujours disponible ?</h2>
          <p className="mt-1">{isExpired(listing) ? 'L’annonce est masquée, car vous ne l’avez pas confirmée depuis 30 jours.' : 'Sans réponse, l’annonce sera bientôt masquée.'}</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button type="button" disabled={busy} onClick={() => run(() => confirmAvailable(listing))} className={`${BUTTON_MAIN} flex-[1_1_200px] disabled:opacity-60`}>Oui, disponible</button>
            <button type="button" disabled={busy} onClick={() => run(() => markSold(listing))} className={button}>Non, vendu</button>
          </div>
        </>
      ) : (
        <>
          <h2 className={`${TITLE} text-[22px] leading-tight`}>{canDeliver(listing.category) ? 'Vous l’avez vendu ?' : 'Ce n’est plus disponible ?'}</h2>
          {quantity > 1 && <p className="mt-1">Il vous en reste {quantity}.</p>}
          <div className="mt-4 flex flex-wrap gap-3">
            {quantity > 1 && <button type="button" disabled={busy} onClick={() => run(() => markSold(listing, 1))} className={button}>1 vendu</button>}
            <button type="button" disabled={busy} onClick={() => run(() => markSold(listing))} className={button}>{quantity > 1 ? 'Tout est vendu' : canDeliver(listing.category) ? 'Marquer comme vendu' : 'Retirer des listes'}</button>
          </div>
        </>
      )}
      {failed && <p role="alert" className="mt-3 font-semibold">Cela n’a pas été enregistré. Rechargez la page, puis réessayez.</p>}
    </div>
  );
};

export default StockActions;

/** Nombre de pièces, dans les formulaires d'annonce. */
export const QuantityField = ({ value, onChange }: { value: string; onChange: (value: string) => void }) => (
  <section className="rounded-[18px] border border-[#e6e3dc] bg-white p-5 text-[17px] text-basalte dark:border-gray-700 dark:bg-gray-800 dark:text-white sm:p-6">
    <label className="block font-semibold">Combien en avez-vous ?
      <input type="number" inputMode="numeric" min={1} max={9999} step={1} required value={value} onChange={(event) => onChange(event.target.value)} className="mt-1.5 block min-h-[48px] w-full max-w-[180px] rounded-xl border-2 border-[#85817a] bg-transparent px-4 font-normal focus:border-brique focus:outline-none" />
    </label>
    <p className="mt-2 text-[15px] opacity-80">À chaque vente, touchez « 1 vendu » sur votre annonce. À zéro, elle quitte le marché.</p>
  </section>
);
