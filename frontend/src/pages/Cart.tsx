import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Minus, Plus } from 'lucide-react';
import DealChoice from '../components/uhakika/DealChoice';
import { ListingPhoto } from '../components/uhakika/ListingCard';
import { PageSkeleton } from '../components/uhakika/Loading';
import { BUTTON_MAIN, BUTTON_OUTLINE, TITLE } from '../components/uhakika/styles';
import { CartItem, cartMessage, cartTotal, cartWhatsAppUrl, commonTerms, removeFromCart, setCount, useCart } from '../utils/cart';
import { formatFC } from '../utils/currencyConverter';
import { fetchListingsById, Listing, listingPrice } from '../utils/listings';
import { load } from '../utils/liveData';
import { fetchShops, Shop, SHOPS_KEY } from '../utils/shops';
import { isExpired, quantityOf } from '../utils/stock';
import { choiceText, Payment } from '../utils/terms';

const LINK = 'inline-flex min-h-[44px] items-center font-medium underline underline-offset-4';
const STEP = 'flex h-11 w-11 items-center justify-center rounded-xl border-2 border-[#85817a] hover:bg-sable disabled:opacity-40';

const Line = ({ item, max }: { item: CartItem; max: number }) => {
  const { listing, count } = item;
  const available = listing.status === 'available';
  return (
    <li className="flex gap-4 border-b border-[#dedbd4] py-5">
      <Link to={`/annonces/${listing.id}`} className="flex-none"><ListingPhoto listing={listing} alt="" className={`h-[92px] w-[92px] rounded-[16px] ${available ? '' : 'opacity-50'}`} /></Link>
      <div className="min-w-0 flex-1">
        <Link to={`/annonces/${listing.id}`} className="block break-words text-[19px] font-bold leading-tight underline-offset-4 hover:underline">{listing.title}</Link>
        {available ? (
          <>
            <p className="mt-1 font-semibold">{listingPrice(listing)}{listing.price_type === 'negotiable' && <span className="font-normal text-gris">, à discuter</span>}</p>
            {isExpired(listing) && <p className="text-[15px] text-gris">Pas confirmé récemment par le vendeur</p>}
          </>
        ) : <p className="mt-1 font-semibold">{listing.status === 'sold' ? 'Vendu entre-temps' : 'N’est plus disponible'}</p>}
        <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1">
          {available && max > 1 && (
            <div className="flex items-center gap-2">
              <button type="button" aria-label={`Un de moins : ${listing.title}`} disabled={count <= 1} onClick={() => setCount(listing.id, count - 1)} className={STEP}><Minus className="h-5 w-5" aria-hidden="true" /></button>
              <span aria-live="polite" className="min-w-[2ch] text-center font-bold">{count}</span>
              <button type="button" aria-label={`Un de plus : ${listing.title}`} disabled={count >= max} onClick={() => setCount(listing.id, count + 1)} className={STEP}><Plus className="h-5 w-5" aria-hidden="true" /></button>
            </div>
          )}
          <button type="button" onClick={() => removeFromCart([listing.id])} className={LINK}>Retirer</button>
        </div>
      </div>
    </li>
  );
};

/** Les produits d'un même vendeur : un total, un choix, un message. */
const SellerCart = ({ items, shop }: { items: CartItem[]; shop: Shop | undefined }) => {
  const [payment, setPayment] = useState<Payment | null>(null);
  const [wantsDelivery, setWantsDelivery] = useState(false);
  const [sent, setSent] = useState(false);
  const ready = items.filter(({ listing }) => listing.status === 'available');
  const terms = commonTerms(ready.map(({ listing }) => listing.terms));
  const chosen = terms && (payment && terms.payments!.includes(payment) ? payment : terms.payments![0]);
  const delivered = Boolean(terms?.delivery && wantsDelivery);
  const fee = delivered ? terms!.delivery_fee_fc : null;
  const many = ready.reduce((sum, { count }) => sum + count, 0) > 1;
  const total = cartTotal(ready, fee);
  const { seller, seller_id: sellerId } = items[0].listing;
  const name = shop?.name ?? seller?.full_name ?? seller?.username ?? 'Vendeur';
  const number = shop?.whatsapp ?? ready.find(({ listing }) => listing.contact_whatsapp)?.listing.contact_whatsapp;
  const url = cartWhatsAppUrl(number, cartMessage(ready, terms ? choiceText(chosen, delivered, many) : '', fee, window.location.origin));

  return (
    <section className="rounded-[20px] border border-[#dedbd4] p-5 sm:p-7">
      <h2 className={`${TITLE} break-words text-[26px] leading-tight`}><Link to={shop ? `/boutique/${shop.slug}` : `/seller/${sellerId}`} className="underline-offset-4 hover:underline">{name}</Link></h2>
      {shop?.addresses[0] && <p className="text-gris">{shop.addresses[0]}</p>}
      <ul className="mt-2">{items.map((item) => <Line key={item.listing.id} item={item} max={quantityOf(item.listing)} />)}</ul>
      {ready.length > 0 && (
        <>
          {terms && chosen
            ? <DealChoice terms={terms} payment={chosen} onPayment={setPayment} delivery={delivered} onDelivery={setWantsDelivery} address={shop?.addresses[0]} withPickup many={many} />
            : <p className="mt-5">Convenez du paiement avec le vendeur.</p>}
          {total.amount > 0 && <p className="mt-5 text-[23px] font-extrabold leading-tight">Total : {formatFC(total.amount)} FC</p>}
          {fee ? <p className="text-gris">Livraison comprise : {formatFC(fee)} FC</p> : null}
          {total.open && <p className="text-gris">Un prix reste à discuter avec le vendeur.</p>}
          {url ? (
            <>
              <a href={url} target="_blank" rel="noopener noreferrer" onClick={() => setSent(true)} className={`${BUTTON_MAIN} mt-5 w-full sm:w-auto`}>Envoyer ma liste sur WhatsApp</a>
              {sent && (
                <p role="status" className="mt-3">Message envoyé ? <button type="button" onClick={() => removeFromCart(items.map(({ listing }) => listing.id))} className={LINK}>Retirer ces produits du panier</button></p>
              )}
            </>
          ) : <p className="mt-5 font-medium">Ce vendeur n’a pas indiqué de numéro WhatsApp. Ouvrez chaque produit pour lui envoyer une offre.</p>}
        </>
      )}
    </section>
  );
};

const Cart = () => {
  const lines = useCart();
  const [data, setData] = useState<{ listings: Listing[]; shops: Shop[] } | null>(null);
  const [failed, setFailed] = useState(false);
  // Changer une quantité ne doit pas relire les annonces : seule la liste des produits compte.
  const ids = lines.map(({ id }) => id).sort().join(',');

  useEffect(() => { document.title = 'Mon panier, Uhakika'; }, []);
  useEffect(() => {
    if (!ids) return;
    let current = true;
    Promise.all([fetchListingsById(ids.split(',')), load(SHOPS_KEY, fetchShops).catch(() => [])])
      .then(([listings, shops]) => { if (current) { setData({ listings, shops }); setFailed(false); } })
      .catch((error) => { console.error('Panier non chargé :', error); if (current) setFailed(true); });
    return () => { current = false; };
  }, [ids]);

  const heading = <h1 className={`${TITLE} text-[clamp(30px,3.4vw,44px)] leading-[1.05]`}>Mon panier</h1>;
  const page = (content: React.ReactNode) => <section className="px-5 pb-16 pt-8 lg:pt-10"><div className="mx-auto max-w-[760px]">{heading}{content}</div></section>;

  if (!lines.length) {
    return page(
      <div className="mt-7 rounded-[18px] bg-sable p-7">
        <p>Votre panier est vide. Ajoutez des produits, puis envoyez votre liste au vendeur en un seul message.</p>
        <Link to="/annonces" className={`${BUTTON_MAIN} mt-5`}>Voir les annonces</Link>
      </div>,
    );
  }
  if (!data) return failed ? page(<p role="alert" className="mt-7">Le panier ne se charge pas. Vérifiez votre connexion, puis rechargez la page.</p>) : <PageSkeleton />;

  const byId = new Map(data.listings.map((listing) => [listing.id, listing]));
  const groups = new Map<string, CartItem[]>();
  lines.forEach(({ id, count }) => {
    const listing = byId.get(id);
    if (listing) groups.set(listing.seller_id, [...(groups.get(listing.seller_id) ?? []), { listing, count: Math.min(count, Math.max(1, quantityOf(listing))) }]);
  });
  const gone = lines.filter(({ id }) => !byId.has(id)).map(({ id }) => id);

  return page(
    <>
      <p className="mt-3 text-[19px] text-gris">Un message par boutique. Le panier ne réserve pas les produits, et vous payez après les avoir vérifiés.</p>
      {gone.length > 0 && (
        <p className="mt-6 rounded-[16px] bg-sable p-5">{gone.length > 1 ? `${gone.length} produits ont été supprimés par leur vendeur.` : 'Un produit a été supprimé par son vendeur.'} <button type="button" onClick={() => removeFromCart(gone)} className={LINK}>Retirer du panier</button></p>
      )}
      <div className="mt-7 grid gap-6">
        {[...groups].map(([sellerId, items]) => <SellerCart key={sellerId} items={items} shop={data.shops.find((shop) => shop.owner_id === sellerId)} />)}
      </div>
      <Link to="/annonces" className={`${BUTTON_OUTLINE} mt-7`}>Continuer mes achats</Link>
    </>,
  );
};

export default Cart;
