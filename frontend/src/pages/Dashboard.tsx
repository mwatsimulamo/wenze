import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { ListingPhoto } from '../components/uhakika/ListingCard';
import HiddenNotice from '../components/uhakika/HiddenNotice';
import { PageSkeleton } from '../components/uhakika/Loading';
import { useStockAction } from '../components/uhakika/StockActions';
import OrderRow from '../components/uhakika/OrderRow';
import { ShopCover } from '../components/uhakika/ShopCard';
import { SoonBadge } from '../components/uhakika/Badges';
import { TITLE } from '../components/uhakika/styles';
import { useAuth } from '../context/AuthContext';
import { accountKey, fetchAccount, listingAdvice, nextAction } from '../utils/account';
import { convertADAToFC, formatFC } from '../utils/currencyConverter';
import { Listing, listingPrice } from '../utils/listings';
import { confirmAvailable, isExpired, markSold, needsConfirmation, putBackOnSale, quantityOf } from '../utils/stock';
import { useCached } from '../utils/liveData';
import { fetchSuspension } from '../utils/moderation';
import { fetchShopOf, shopOfKey } from '../utils/shops';

const HEADING = `${TITLE} text-[26px] leading-tight text-basalte dark:text-white`;
const LINK = 'inline-flex min-h-[44px] items-center font-semibold text-basalte underline underline-offset-4 dark:text-white';

const Fact = ({ label, value, detail }: { label: string; value: string; detail?: string }) => (
  <div>
    <dt className="text-[15px] text-gris dark:text-gray-300">{label}</dt>
    <dd className={`${TITLE} mt-0.5 text-[24px] leading-tight text-basalte dark:text-white`}>{value}</dd>
    {detail && <dd className="text-[15px] text-gris dark:text-gray-300">{detail}</dd>}
  </div>
);

interface ListingProps { listing: Listing; onChange: (id: string, change: Partial<Listing>) => void }

const ToConfirm = ({ listing, onChange }: ListingProps) => {
  const { busy, failed, run } = useStockAction((change) => onChange(listing.id, change));
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl bg-white p-3.5 dark:bg-gray-800">
      <ListingPhoto listing={listing} alt="" className="h-16 w-16 flex-none rounded-[13px]" />
      <div className="min-w-0 flex-[1_1_180px]">
        <Link to={`/annonces/${listing.id}`} className="block truncate font-semibold text-basalte underline-offset-4 hover:underline dark:text-white">{listing.title}</Link>
        <p className="text-[15px] text-gris dark:text-gray-300">{failed ? 'Pas enregistré. Rechargez la page.' : isExpired(listing) ? 'Masquée. Toujours disponible ?' : 'Toujours disponible ?'}</p>
      </div>
      <div className="flex gap-x-5">
        <button type="button" disabled={busy} onClick={() => run(() => confirmAvailable(listing))} className={LINK}>Oui</button>
        <button type="button" disabled={busy} onClick={() => run(() => markSold(listing))} className={LINK}>Non, vendu</button>
      </div>
    </div>
  );
};

const MyListing = ({ listing, onChange }: ListingProps) => {
  const { busy, failed, run } = useStockAction((change) => onChange(listing.id, change));
  const quantity = quantityOf(listing);
  const share = `https://wa.me/?text=${encodeURIComponent(`${listing.title}, ${listingPrice(listing)}\n${window.location.origin}/annonces/${listing.id}`)}`;
  return (
    <li className="min-w-0">
      <Link to={`/annonces/${listing.id}`} className="group block">
        <ListingPhoto listing={listing} alt="" className="aspect-[4/3] rounded-[16px]" />
        <span className="mt-3 block truncate font-titre text-[19px] font-bold leading-tight tracking-tight text-basalte underline-offset-4 group-hover:underline dark:text-white">{listing.title}</span>
        <span className="mt-1 block font-semibold text-basalte dark:text-white">{listingPrice(listing)}{listing.status === 'available' && quantity > 1 && <span className="font-normal text-gris dark:text-gray-300"> · {quantity} en stock</span>}</span>
      </Link>
      {listing.hidden_at ? (
        <p className="py-2.5 text-[15px] text-gris dark:text-gray-300">Masquée</p>
      ) : listing.status === 'available' ? (
        <p className="flex flex-wrap gap-x-4">
          <Link to={`/products/${listing.id}/edit`} className={LINK}>Modifier</Link>
          <a href={share} target="_blank" rel="noopener noreferrer" className={LINK}>Partager</a>
          <button type="button" disabled={busy} onClick={() => run(() => markSold(listing, 1))} className={LINK}>{quantity > 1 ? '1 vendu' : 'Vendu'}</button>
        </p>
      ) : listing.status === 'sold' ? (
        <p className="flex flex-wrap items-center gap-x-4 text-gris dark:text-gray-300">Vendu <button type="button" disabled={busy} onClick={() => run(() => putBackOnSale(listing))} className={LINK}>Remettre en vente</button></p>
      ) : (
        <p className="py-2.5 text-[15px] text-gris dark:text-gray-300">N’est plus en vente</p>
      )}
      {failed && <p role="alert" className="text-[15px] font-semibold text-basalte dark:text-white">Pas enregistré. Rechargez la page.</p>}
    </li>
  );
};

const Dashboard = () => {
  const { user } = useAuth();
  const userId = user!.id;
  const { data, failed } = useCached(accountKey(userId), () => fetchAccount(userId));

  const { data: shop } = useCached(shopOfKey(userId), () => fetchShopOf(userId));
  const { data: suspended } = useCached(`suspension-${userId}`, () => fetchSuspension(userId));

  const [changes, setChanges] = useState<Record<string, Partial<Listing>>>({});
  const [showAll, setShowAll] = useState(false);
  const change = (id: string, next: Partial<Listing>) => setChanges((old) => ({ ...old, [id]: { ...old[id], ...next } }));

  useEffect(() => { document.title = 'Mon espace, Uhakika'; }, []);

  if (failed) return <p role="alert" className="py-10 text-basalte dark:text-white">Votre compte ne se charge pas. Vérifiez votre connexion, puis rechargez la page.</p>;
  if (!data) return <PageSkeleton />;

  const { orders, points, name } = data;
  const listings = data.listings.map((listing) => ({ ...listing, ...changes[listing.id] }));
  const firstName = (name || user?.email?.split('@')[0] || '').trim().split(/\s+/)[0];
  const actions = orders.map((order) => ({ order, action: nextAction(order, userId) })).filter(({ action }) => action);
  const advices = listings.map((listing) => ({ listing, advice: listingAdvice(listing) })).filter(({ advice }) => advice);
  const sales = orders.filter((order) => order.seller_id === userId && order.status === 'completed');
  const purchases = orders.filter((order) => order.buyer_id === userId && order.status === 'completed');
  const revenue = sales.reduce((sum, order) => sum + (order.amount_ada || 0), 0);
  const toConfirm = listings.filter(needsConfirmation);
  const online = listings.filter((listing) => listing.status === 'available' && !listing.hidden_at);
  const hidden = listings.filter((listing) => listing.hidden_at);

  return (
    <div className="mx-auto max-w-[1240px] text-[17px]">
      {shop?.cover_url && <Link to={`/boutique/${shop.slug}`} aria-label="Voir ma boutique" className="mb-7 block rounded-[22px] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-brique"><ShopCover shop={shop} className="h-36 rounded-[22px] sm:h-52" /></Link>}
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-5">
        <h1 className={`${TITLE} min-w-0 break-words text-[clamp(34px,4.2vw,50px)] leading-[1.05] text-basalte dark:text-white`}>Bonjour {firstName}</h1>
        <div className="flex flex-wrap items-center gap-x-7 gap-y-2">
          <Link to={shop ? `/boutique/${shop.slug}` : '/ma-boutique'} className={LINK}>{shop ? 'Voir ma boutique' : 'Ouvrir ma boutique'}</Link>
        </div>
      </div>

      {suspended && (
        <div role="alert" className="mt-8 rounded-2xl border-2 border-brique p-5 text-basalte dark:text-white">
          <p className="font-semibold">Votre compte est suspendu</p>
          <p className="mt-1 break-words">Raison : {suspended}</p>
          <p className="mt-1">Vos annonces ne sont plus visibles. Vous ne pouvez plus publier ni envoyer d’offre.</p>
        </div>
      )}

      <section className="mt-9 rounded-[20px] bg-sable p-4 dark:bg-gray-800/60 sm:p-6">
        <h2 className={HEADING}>À faire</h2>
        {actions.length + advices.length + toConfirm.length + hidden.length === 0 ? (
          <p className="mt-2 text-basalte dark:text-gray-200">
            {listings.length ? 'Rien pour le moment. Vos annonces et vos commandes sont à jour.' : 'Publiez votre première annonce : une photo, un prix, et c’est en ligne.'}
          </p>
        ) : (
          <ul className="mt-4 grid grid-cols-1 gap-2.5">
            {hidden.map((listing) => <li key={`masquee-${listing.id}`}><HiddenNotice listing={listing} titled onChange={(next) => change(listing.id, next)} /></li>)}
            {actions.slice(0, 5).map(({ order, action }) => <li key={order.id}><OrderRow order={order} userId={userId} action={action} /></li>)}
            {toConfirm.slice(0, 5).map((listing) => <li key={`confirmer-${listing.id}`}><ToConfirm listing={listing} onChange={change} /></li>)}
            {advices.slice(0, 3).map(({ listing, advice }) => (
              <li key={listing.id}>
                <Link to={`/products/${listing.id}/edit`} className="flex items-center gap-4 rounded-2xl bg-white p-3.5 transition-colors hover:bg-galet dark:bg-gray-800 dark:hover:bg-gray-700">
                  <ListingPhoto listing={listing} alt="" className="h-16 w-16 flex-none rounded-[13px]" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold text-basalte dark:text-white">{listing.title}</span>
                    <span className="block text-[15px] text-gris dark:text-gray-300">{advice}</span>
                  </span>
                  <ChevronRight className="h-5 w-5 flex-none text-gris dark:text-gray-400" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        )}
        {actions.length > 5 && <Link to="/orders" className={`${LINK} mt-2`}>Voir les {actions.length} commandes à traiter</Link>}
      </section>

      <section className="mt-12">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6">
          <h2 className={HEADING}>Mes annonces</h2>
          {listings.length > 8 && <button type="button" onClick={() => setShowAll(!showAll)} className={LINK}>{showAll ? 'Voir moins' : `Voir les ${listings.length} annonces`}</button>}
        </div>
        {listings.length === 0 ? (
          <p className="mt-2 text-gris dark:text-gray-300">Aucune annonce pour l’instant. <Link to="/products/new" className={LINK}>Publier une annonce gratuite</Link></p>
        ) : (
          <ul className="mt-5 grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4">
            {[...online, ...listings.filter((listing) => !online.includes(listing))].slice(0, showAll ? undefined : 8).map((listing) => <MyListing key={listing.id} listing={listing} onChange={change} />)}
          </ul>
        )}
      </section>

      <section className="mt-12">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6">
          <h2 className={HEADING}>Achats et ventes</h2>
          {orders.length > 0 && <Link to="/orders" className={LINK}>Tout voir</Link>}
        </div>
        {orders.length === 0 ? (
          <p className="mt-2 text-gris dark:text-gray-300">Vos échanges apparaîtront ici. <Link to="/annonces" className={LINK}>Voir les annonces</Link></p>
        ) : (
          <ul className="mt-3 grid grid-cols-1 gap-1">
            {orders.slice(0, 4).map((order) => <li key={order.id}><OrderRow order={order} userId={userId} /></li>)}
          </ul>
        )}
        <dl className="mt-7 grid grid-cols-2 gap-x-6 gap-y-6 border-t border-[#dedbd4] pt-7 dark:border-gray-700 sm:grid-cols-3 lg:grid-cols-5">
          <Fact label="Annonces en ligne" value={String(online.length)} />
          <Fact label="Ventes terminées" value={String(sales.length)} />
          <Fact label="Achats terminés" value={String(purchases.length)} />
          <Fact label="Revenus" value={`${revenue ? 'environ ' : ''}${formatFC(convertADAToFC(revenue))} FC`} detail={revenue ? `${revenue.toFixed(2)} ADA` : undefined} />
          <Fact label="Points WZP" value={points.toFixed(1)} detail="Cardano, bientôt" />
        </dl>
      </section>

      <nav aria-label="Autres pages" className="mt-10 flex flex-wrap gap-x-7">
        <Link to={`/seller/${userId}`} className={LINK}>Ma page de vente</Link>
        <Link to="/annonces" className={LINK}>Acheter</Link>
        <Link to="/panier" className={LINK}>Mon panier</Link>
        <Link to="/cardano" className={`${LINK} gap-2`}>Cardano <SoonBadge /></Link>
      </nav>
    </div>
  );
};

export default Dashboard;
