import { Link } from 'react-router-dom';
import { convertADAToFC, formatFC } from '../../utils/currencyConverter';
import OrderSteps from './OrderSteps';
import { BUTTON_MAIN, BUTTON_OUTLINE, TITLE } from './styles';

interface MeetupOrderProps {
  order: any;
  isSeller: boolean;
  processing: boolean;
  onAccept: () => void;
  onReject: () => void;
  onNewPrice: () => void;
}

/** Demande pour un vrai produit : on s'accorde sur un prix, on se rencontre, on vérifie, puis on paie. */
const MeetupOrder = ({ order, isSeller, processing, onAccept, onReject, onNewPrice }: MeetupOrderProps) => {
  const refused = order.escrow_status === 'cancelled';
  const accepted = Boolean(order.final_price) && !refused;
  // La base garde le prix en ADA : la valeur en FC suit le taux, d'où « environ ».
  const price = `environ ${formatFC(convertADAToFC(order.final_price ?? order.proposed_price ?? order.amount_ada))} FC`;

  return (
    <div className="font-texte text-[17px] text-basalte">
      <div className="rounded-[18px] bg-white p-5 sm:p-6">
        {!refused && <div className="mb-7"><OrderSteps done={accepted ? 2 : 1} /></div>}
        <h1 className={`${TITLE} break-words text-[30px] leading-tight`}>{order.products?.title}</h1>
        <p className="mt-2">Prix proposé : <strong className="font-semibold">{price}</strong></p>
        <p className="text-[15px] text-gris">Le montant exact est écrit dans la conversation.</p>

        <div aria-live="polite" className="mt-6 rounded-2xl bg-sable p-5">
          {accepted ? (
            <>
              <h2 className={`${TITLE} text-[23px] leading-tight`}>Prix accepté. Fixez un rendez-vous</h2>
              <ol className="mt-3 list-decimal space-y-1.5 pl-5">
                <li>Convenez d’un lieu public, en journée, ou de la livraison.</li>
                <li>Vérifiez le produit ensemble, avec la liste de l’annonce.</li>
                <li>{isSeller ? 'Vérifiez votre propre solde avant de remettre le produit. Une capture d’écran ne prouve rien.' : 'Payez le vendeur comme convenu. Rien avant.'}</li>
              </ol>
            </>
          ) : refused ? (
            <>
              <h2 className={`${TITLE} text-[23px] leading-tight`}>Prix refusé</h2>
              <p className="mt-2">{isSeller ? 'L’acheteur peut vous proposer un autre prix.' : 'Vous pouvez proposer un autre prix.'}</p>
              {!isSeller && <button type="button" onClick={onNewPrice} disabled={processing} className={`${BUTTON_MAIN} mt-4`}>Proposer un autre prix</button>}
            </>
          ) : isSeller ? (
            <>
              <h2 className={`${TITLE} text-[23px] leading-tight`}>Acceptez-vous ce prix ?</h2>
              <div className="mt-4 flex flex-wrap gap-3">
                <button type="button" onClick={onAccept} disabled={processing} className={`${BUTTON_MAIN} disabled:opacity-60`}>Accepter</button>
                <button type="button" onClick={onReject} disabled={processing} className={`${BUTTON_OUTLINE} disabled:opacity-60`}>Refuser</button>
              </div>
            </>
          ) : (
            <>
              <h2 className={`${TITLE} text-[23px] leading-tight`}>Demande envoyée</h2>
              <p className="mt-2">Le vendeur doit répondre. Vous pouvez lui écrire dans la conversation.</p>
            </>
          )}
        </div>

        {isSeller && accepted && <p className="mt-5">Produit remis et payé ? Ouvrez l’annonce et touchez « Marquer comme vendu » : elle quittera le marché.</p>}
        <Link to={`/annonces/${order.product_id}`} className="mt-5 inline-flex min-h-[44px] items-center font-semibold underline underline-offset-4">Voir l’annonce et la liste de contrôle</Link>
      </div>
    </div>
  );
};

export default MeetupOrder;
