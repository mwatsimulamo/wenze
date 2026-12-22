import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import CheckList from '../components/uhakika/CheckList';
import { PageSkeleton } from '../components/uhakika/Loading';
import ListingCard, { ListingPhoto, SellerAvatar } from '../components/uhakika/ListingCard';
import StockActions from '../components/uhakika/StockActions';
import { CryptoBadge, SoonBadge } from '../components/uhakika/Badges';
import PlaceView from '../components/uhakika/PlaceView';
import { placeOf } from '../utils/places';
import { detailFacts } from '../utils/details';
import { addToCart, cartTotal, useCart } from '../utils/cart';
import { isExpired, quantityOf } from '../utils/stock';
import OfferForm from '../components/uhakika/OfferForm';
import HiddenNotice from '../components/uhakika/HiddenNotice';
import ReportBox from '../components/uhakika/ReportBox';
import ShareBox, { CopyLink } from '../components/uhakika/ShareBox';
import { ShopLogo, VisitedBadge } from '../components/uhakika/ShopCard';
import { fetchShopOf, Shop, shopOfKey } from '../utils/shops';
import DealChoice from '../components/uhakika/DealChoice';
import { formatFC } from '../utils/currencyConverter';
import { canDeliver, choiceText, deliveryPrice, Payment, paymentNames, PAYMENTS, termsOf } from '../utils/terms';
import { BUTTON_MAIN, BUTTON_OUTLINE, GRID, H2, SECTION, TITLE, WRAP } from '../components/uhakika/styles';
import { supabase } from '../lib/supabase';
import { accountKey } from '../utils/account';
import { categoryOf } from '../utils/categories';
import { hasColumns } from '../utils/columns';
import { conditionLabel, fetchListing, fetchListings, isDemo, Listing, LISTINGS_KEY, listingPrice, listingPriceFC, sellerWhatsAppUrl, similarListings } from '../utils/listings';
import { forget, load, peek } from '../utils/liveData';
import { rememberViewed } from '../utils/recentlyViewed';

const Fact = ({ label, value }: { label: string; value: string | null }) =>
  value ? (
    <div className="flex justify-between gap-5 border-b border-[#dedbd4] py-3.5">
      <dt className="text-gris">{label}</dt>
      <dd className="min-w-0 break-words text-right font-semibold">{value}</dd>
    </div>
  ) : null;

const Message = ({ title, text }: { title: string; text: string }) => (
  <section className={SECTION}>
    <div className={WRAP}>
      <h1 className={`${TITLE} text-[36px] leading-tight`}>{title}</h1>
      <p className="mt-3">{text}</p>
      <Link to="/annonces" className={`${BUTTON_MAIN} mt-6`}>Voir les annonces</Link>
    </div>
  </section>
);

const OwnerActions = ({ listing, onChange }: { listing: Listing; onChange: (change: Partial<Listing>) => void }) => {
  const navigate = useNavigate();
  const [error, setError] = useState('');

  const handleDelete = async () => {
    if (!window.confirm(`Supprimer définitivement « ${listing.title} » ?`)) return;
    const { data, error: cause } = await supabase.from('products').delete().eq('id', listing.id).select('id');
    if (!cause && data?.length) {
      forget(LISTINGS_KEY);
      forget(accountKey(listing.seller_id));
      navigate('/annonces', { replace: true });
      return;
    }
    console.error('Suppression impossible :', cause);
    // 23503 : une commande ou une conversation dépend encore de cette annonce.
    setError(cause?.code === '23503'
      ? 'Un acheteur vous a déjà écrit pour cette annonce. Elle ne peut pas être supprimée : marquez-la comme vendue.'
      : 'L’annonce n’a pas été supprimée. Vérifiez votre connexion, puis réessayez.');
  };

  return (
    <>
      <Link to={`/products/${listing.id}/edit`} className={`${BUTTON_MAIN} flex-[1_1_100%]`}>Modifier mon annonce</Link>
      {!listing.hidden_at && <StockActions listing={listing} onChange={onChange} />}
      <button type="button" onClick={handleDelete} className={`${BUTTON_OUTLINE} flex-[1_1_200px]`}>Supprimer</button>
      {error && <p role="alert" className="w-full font-semibold">{error}</p>}
    </>
  );
};

const ListingDetail = () => {
  const { id } = useParams();
  const { user, loading: authLoading } = useAuth();
  const published = Boolean((useLocation().state as { published?: boolean } | null)?.published);
  const [listing, setListing] = useState<Listing | null>(() => peek<Listing[]>(LISTINGS_KEY)?.find((item) => item.id === id) ?? null);
  const [shop, setShop] = useState<Shop | null>(null);
  const [payment, setPayment] = useState<Payment | null>(null);
  const [wantsDelivery, setWantsDelivery] = useState(false);
  const [others, setOthers] = useState<Listing[]>([]);
  const cart = useCart();
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>(listing ? 'ready' : 'loading');

  useEffect(() => {
    let current = true;
    // L'annonce déjà vue dans la liste s'affiche tout de suite, puis se met à jour.
    const known = peek<Listing[]>(LISTINGS_KEY)?.find((item) => item.id === id) ?? null;
    setListing(known);
    setOthers(peek<Listing[]>(LISTINGS_KEY) ?? []);
    setState(known ? 'ready' : 'loading');
    fetchListing(id ?? '')
      .then((found) => {
        if (!current) return;
        setListing(found);
        setState('ready');
        if (found) {
          rememberViewed(found.id);
          // Les annonces proches sont un bonus : leur absence ne doit pas gêner la page.
          load(LISTINGS_KEY, fetchListings).then((all) => current && setOthers(all)).catch(console.error);
        }
        document.title = found ? `${found.title}, Uhakika` : 'Annonce introuvable, Uhakika';
      })
      .catch((error) => {
        console.error('Chargement de l’annonce impossible :', error);
        if (current && !known) setState('failed');
      });
    return () => { current = false; };
  }, [id]);

  // La boutique est un complément : l'annonce s'affiche sans l'attendre.
  const sellerId = listing?.seller_id;
  useEffect(() => {
    let current = true;
    setShop(sellerId ? peek<Shop | null>(shopOfKey(sellerId)) ?? null : null);
    if (sellerId) load(shopOfKey(sellerId), () => fetchShopOf(sellerId)).then((found) => current && setShop(found)).catch(console.error);
    return () => { current = false; };
  }, [sellerId]);

  if (state === 'loading') return <PageSkeleton />;
  if (state === 'failed') return <Message title="L’annonce ne se charge pas" text="Vérifiez votre connexion, puis rechargez la page." />;
  if (!listing) return <Message title="Cette annonce n’est plus en ligne" text="Elle a peut-être été retirée par le vendeur." />;

  const isOwner = user?.id === listing.seller_id;
  if (isDemo(listing) && authLoading) return <PageSkeleton />;
  if (isDemo(listing) && !isOwner) return <Navigate to={`/annonces/${listing.id}/cardano`} replace />;

  const pageUrl = `${window.location.origin}/annonces/${listing.id}`;
  const available = listing.status === 'available' && !listing.hidden_at;
  const terms = termsOf(listing, shop);
  const chosen = terms && (payment && terms.payments!.includes(payment) ? payment : terms.payments![0]);
  const delivered = Boolean(terms?.delivery && wantsDelivery);
  const hasPickup = canDeliver(listing.category);
  const choice = terms ? (hasPickup ? choiceText(chosen, delivered) : `Je préfère payer ${PAYMENTS.find(({ id: key }) => key === chosen)?.by}.`) : '';
  const total = delivered && terms?.delivery_fee_fc ? cartTotal([{ listing, count: 1 }], terms.delivery_fee_fc).text : null;
  const place = placeOf(listing, shop);
  const facts = detailFacts(listing);
  const contactUrl = sellerWhatsAppUrl(listing, pageUrl, shop?.whatsapp, choice);
  const shareUrl = `https://wa.me/?text=${encodeURIComponent(`${listing.title}, ${listingPrice(listing)}\n${pageUrl}`)}`;
  const sellerName = listing.seller?.full_name || listing.seller?.username || 'Voir le profil';
  const category = categoryOf(listing);
  const canContact = available && !isOwner;
  const quantity = quantityOf(listing);
  const inCart = cart.some((line) => line.id === listing.id);
  // Produit parti : les autres produits du même vendeur intéressent plus que ceux d'ailleurs.
  const sameSeller = available ? [] : others.filter((item) => item.seller_id === listing.seller_id && item.id !== listing.id).slice(0, 4);
  const similar = sameSeller.length ? sameSeller : similarListings(listing, others);

  return (
    <>
      <section className="px-5 pb-14 pt-6 lg:px-16 lg:pt-8">
        <div className={WRAP}>
          {isOwner && listing.hidden_at && <div className="mb-6"><HiddenNotice listing={listing} onChange={(change) => setListing({ ...listing, ...change })} /></div>}
          {isOwner && available && <ShareBox listing={listing} place={shop ? [shop.name, shop.addresses[0]].filter(Boolean).join(', ') : null} published={published} />}
          <div className="grid items-start gap-7 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-12">
            <ListingPhoto listing={listing} alt={`Photo de l’annonce : ${listing.title}`} className="aspect-square rounded-[22px] sm:aspect-[4/3] lg:sticky lg:top-36 lg:aspect-square" />

            <div className="min-w-0">
              <p className="text-[15px]"><Link to={`/annonces?categorie=${category.id}`} className="inline-flex min-h-[44px] items-center text-gris underline underline-offset-4">{category.name}</Link></p>
              <h1 className={`${TITLE} break-words text-[clamp(28px,3.2vw,42px)] leading-[1.1]`}>{listing.title}</h1>
              {shop ? (
                <Link to={`/boutique/${shop.slug}`} className="group mt-4 inline-flex min-h-[52px] max-w-full items-center gap-3">
                  <ShopLogo shop={shop} className="h-[60px] w-[60px] rounded-[16px] text-[23px]" />
                  <span className="min-w-0">
                    <span className="block break-words font-semibold underline-offset-4 group-hover:underline">{shop.name}</span>
                    {shop.addresses[0] && <span className="block break-words text-[15px] text-gris">{shop.addresses[0]}</span>}
                    {shop.visited_at && <VisitedBadge />}
                  </span>
                </Link>
              ) : (
                <Link to={`/seller/${listing.seller_id}`} className="group mt-4 inline-flex min-h-[52px] items-center gap-3">
                  <SellerAvatar listing={listing} className="h-[52px] w-[52px] rounded-[15px] text-[21px]" />
                  <span className="min-w-0"><span className="block text-[15px] text-gris">Vendeur</span><span className="block break-words font-semibold underline-offset-4 group-hover:underline">{sellerName}</span></span>
                </Link>
              )}

              <div className="mt-6 rounded-[20px] border border-[#dedbd4] p-5 sm:p-6">
                <p className="text-[clamp(30px,3.2vw,40px)] font-extrabold leading-tight">{listingPrice(listing)}</p>
                {(listing.price_usd || listing.price_type === 'negotiable') && <p className="text-gris">{[listing.price_usd && `Environ ${formatFC(listingPriceFC(listing))} FC`, listing.price_type === 'negotiable' && 'Prix à discuter'].filter(Boolean).join('. ')}</p>}
                {terms?.payments?.includes('crypto') && <p className="mt-3"><CryptoBadge /></p>}
                {!available && <p className="mt-3 inline-block rounded-lg bg-basalte px-3.5 py-1.5 text-[19px] font-bold text-white">{listing.status === 'sold' ? 'Vendu' : 'N’est plus disponible'}</p>}
                {available && quantity > 1 && hasPickup && <p className="mt-1 text-gris">{quantity} disponibles</p>}
                {canContact && isExpired(listing) && <p className="mt-3 rounded-[14px] bg-sable p-4 font-medium">Le vendeur n’a pas confirmé cette annonce depuis 30 jours. Demandez-lui si le produit est encore là.</p>}
                {canContact && <p className="mt-3">Ne payez jamais avant d’avoir vu et vérifié.{!terms && ' Ensuite, payez le vendeur en cash ou par mobile money.'}</p>}
                {canContact && terms && chosen && <DealChoice terms={terms} payment={chosen} onPayment={setPayment} delivery={delivered} onDelivery={setWantsDelivery} address={shop?.addresses[0]} withPickup={hasPickup} />}
                {canContact && total && <p className="mt-4 text-[19px] font-bold">Total avec livraison : {total}</p>}

                <div className="mt-5 flex flex-wrap gap-3">
                  {isOwner && <OwnerActions listing={listing} onChange={(change) => setListing({ ...listing, ...change })} />}
                  {canContact && contactUrl && (
                    <a href={contactUrl} target="_blank" rel="noopener noreferrer" className={`${BUTTON_MAIN} flex-[1_1_100%]`}>Écrire sur WhatsApp</a>
                  )}
                  {canContact && hasPickup && (inCart
                    ? <Link to="/panier" className={`${BUTTON_OUTLINE} flex-[1_1_100%]`}>Dans votre panier. L’ouvrir</Link>
                    : <button type="button" onClick={() => addToCart(listing.id)} className={`${BUTTON_OUTLINE} flex-[1_1_100%]`}>Ajouter au panier</button>)}
                  {canContact && listing.contact_email && (
                    <a href={`mailto:${encodeURIComponent(listing.contact_email)}?subject=${encodeURIComponent(listing.title)}`} className={`${BUTTON_OUTLINE} flex-[1_1_200px]`}>Écrire par email</a>
                  )}
                  {!isOwner && <a href={shareUrl} target="_blank" rel="noopener noreferrer" className={`${BUTTON_OUTLINE} flex-[1_1_200px]`}>Partager l’annonce</a>}
                  {!isOwner && <CopyLink text={pageUrl} className="flex-[1_1_200px]" />}
                </div>

                {isOwner && !contactUrl && (
                  <p className="mt-4 font-medium">Ajoutez votre numéro WhatsApp à l’annonce pour que les acheteurs puissent vous écrire.</p>
                )}
                {canContact && <OfferForm key={listing.id} listing={listing} choice={choice} />}
              </div>

              <dl className="mt-6">
                <Fact label="État" value={conditionLabel(listing)} />
                {facts.map((fact) => <Fact key={fact.label} {...fact} />)}
                {!facts.length && <><Fact label="Taille" value={listing.size} /><Fact label="Pointure" value={listing.shoe_number} /></>}
                {!canContact && terms && <Fact label="Paiement" value={paymentNames(terms)} />}
                {!canContact && terms && hasPickup && <Fact label="Livraison" value={terms.delivery ? deliveryPrice(terms) : 'non'} />}
              </dl>
              {place && <div className="mt-7"><PlaceView place={place} address={shop?.addresses[0]} name={shop?.name ?? listing.title} /></div>}
              {canContact && (
                <p className="mt-5 flex flex-wrap items-center gap-x-2 text-[15px] text-gris">
                  <SoonBadge /><Link to="/cardano" className="inline-flex min-h-[44px] items-center underline underline-offset-4">Paiement protégé sur Cardano</Link>
                </p>
              )}
              {canContact && hasColumns('moderation') && <ReportBox key={listing.id} listingId={listing.id} />}
            </div>
          </div>
        </div>
      </section>

      {listing.description?.trim() && (
        <section className="px-5 pb-16 lg:px-16">
          <div className={WRAP}>
            <h2 className={`${TITLE} text-[30px] leading-tight`}>Le vendeur explique</h2>
            <p className="mt-3.5 max-w-[65ch] whitespace-pre-line break-words">{listing.description}</p>
          </div>
        </section>
      )}

      <section className={`${SECTION} bg-sable`}>
        <div className={`${WRAP} flex flex-wrap items-start gap-x-[72px] gap-y-8`}>
          <div className="min-w-0 flex-[1_1_320px]">
            <h2 className={H2}>Le jour du rendez-vous</h2>
            <p className="mt-4 max-w-[42ch] text-[19px] text-[#45423d]">
              Choisissez un lieu public, en journée. Ouvrez cette page devant le vendeur et cochez chaque point. S’il refuse un contrôle, ne payez pas.
            </p>
          </div>
          <CheckList key={listing.id} checks={category.checks} />
        </div>
      </section>

      {similar.length > 0 && (
        <section className={SECTION}>
          <div className={WRAP}>
            <h2 className={H2}>{sameSeller.length ? 'Du même vendeur' : 'À voir aussi'}</h2>
            <div className={`${GRID} mt-8`}>{similar.map((item) => <ListingCard key={item.id} listing={item} />)}</div>
          </div>
        </section>
      )}
    </>
  );
};

export default ListingDetail;
