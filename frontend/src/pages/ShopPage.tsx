import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CardsSkeleton, PageSkeleton } from '../components/uhakika/Loading';
import ListingCard from '../components/uhakika/ListingCard';
import { CryptoBadge, MarketLine } from '../components/uhakika/Badges';
import PlaceView from '../components/uhakika/PlaceView';
import { hasColumns } from '../utils/columns';
import { hasPin } from '../utils/places';
import { CopyLink } from '../components/uhakika/ShareBox';
import { ShopCover, ShopLogo, VisitedBadge } from '../components/uhakika/ShopCard';
import { BUTTON_MAIN, BUTTON_OUTLINE, GRID, TITLE, WRAP } from '../components/uhakika/styles';
import { useAuth } from '../context/AuthContext';
import { isAdmin } from '../utils/checkAdmin';
import { fetchListings, LISTINGS_KEY } from '../utils/listings';
import { Collection, collectionListings, collectionsKey, fetchCollections } from '../utils/collections';
import { forget, load, useCached } from '../utils/liveData';
import { deliveryLabel, paymentNames, termsReady } from '../utils/terms';
import { whatsAppShareUrl } from '../utils/share';
import { fetchShop, setShopVisited, Shop, shopMessage, SHOPS_KEY, shopUrl, shopWhatsAppUrl } from '../utils/shops';

const LINK = 'inline-flex min-h-[44px] items-center break-words underline underline-offset-4';

const AdminVisit = ({ shop, onChange }: { shop: Shop; onChange: (visited: boolean) => void }) => {
  const { user } = useAuth();
  const [admin, setAdmin] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => { if (user) isAdmin(user.id).then(setAdmin).catch(() => {}); }, [user]);
  if (!admin) return null;
  const change = async () => {
    setFailed(false);
    try {
      await setShopVisited(shop.id, !shop.visited_at);
      onChange(!shop.visited_at);
    } catch (error) {
      console.error('Badge non enregistré :', error);
      setFailed(true);
    }
  };
  return (
    <div className="mt-6 rounded-[18px] bg-sable p-5">
      <p>Administration : ne mettez ce badge qu’après une vraie visite sur place.</p>
      <button type="button" onClick={change} className={`${BUTTON_OUTLINE} mt-3`}>{shop.visited_at ? 'Retirer le badge' : 'Marquer comme visitée'}</button>
      {failed && <p role="alert" className="mt-2 font-medium">Le badge n’a pas été enregistré. Réessayez.</p>}
    </div>
  );
};

const ShopPage = () => {
  const slug = useParams().slug ?? '';
  const { user } = useAuth();
  const { data, failed } = useCached(`boutique-${slug}`, () => fetchShop(slug));
  const { data: all, failed: listingsFailed } = useCached(LISTINGS_KEY, fetchListings);
  const [visit, setVisit] = useState<{ id: string; at: string | null } | null>(null);

  const shopId = data?.id;
  const [collections, setCollections] = useState<Collection[] | null>(null);
  // Les collections sont un complément : la boutique s'affiche sans les attendre.
  useEffect(() => {
    let current = true;
    setCollections(null);
    if (shopId) load(collectionsKey(shopId), () => fetchCollections(shopId)).then((found) => current && setCollections(found)).catch(console.error);
    return () => { current = false; };
  }, [shopId]);

  const shop = data && visit?.id === data.id ? { ...data, visited_at: visit.at } : data;
  const name = shop?.name;
  useEffect(() => { document.title = name ? `${name}, Uhakika` : 'Boutique, Uhakika'; }, [name]);

  if (failed) return <p role="alert" className="px-5 py-16 lg:px-16">La boutique ne se charge pas. Vérifiez votre connexion, puis rechargez la page.</p>;
  if (shop === undefined) return <PageSkeleton />;
  if (!shop) {
    return (
      <div className="px-5 py-16 lg:px-16"><div className={WRAP}>
        <h1 className={`${TITLE} text-[34px] leading-tight`}>Cette boutique n’existe pas</h1>
        <Link to="/boutiques" className={`${BUTTON_MAIN} mt-6`}>Voir les boutiques</Link>
      </div></div>
    );
  }

  const listings = all?.filter((item) => item.seller_id === shop.owner_id);
  const filled = (collections ?? []).map((collection) => ({ collection, count: collectionListings(collection, listings ?? []).length })).filter(({ count }) => count > 0);
  const isOwner = user?.id === shop.owner_id;
  const contact = shopWhatsAppUrl(shop);
  const url = shopUrl(shop);

  return (
    <section className="px-5 pb-16 pt-5 lg:px-16 lg:pt-8">
      <div className={WRAP}>
        <ShopCover key={shop.cover_url} shop={shop} className={`rounded-[22px] ${shop.cover_url ? 'aspect-[2/1] sm:aspect-auto sm:h-[300px]' : 'h-32 sm:h-52'}`} />
        <div className="relative px-1 sm:px-6">
          <ShopLogo shop={shop} className="-mt-11 h-[88px] w-[88px] rounded-[22px] border-4 border-white text-[36px] sm:-mt-14 sm:h-[112px] sm:w-[112px] sm:text-[44px]" />
          <div className="mt-4 grid gap-x-12 gap-y-7 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
            <div className="min-w-0">
              <h1 className={`${TITLE} break-words text-[clamp(30px,3.6vw,46px)] leading-[1.05]`}>{shop.name}</h1>
              {shop.market && <p className="mt-2"><MarketLine market={shop.market} className="!text-[19px]" /></p>}
              {shop.visited_at && <p className="mt-2"><VisitedBadge /></p>}
              {shop.payments?.includes('crypto') && <p className="mt-3"><CryptoBadge /></p>}
              {shop.description && <p className="mt-3 max-w-[60ch] whitespace-pre-line break-words text-[19px]">{shop.description}</p>}
              {isOwner ? (
                <>
                  <div className="mt-5 flex flex-wrap gap-3">
                    <a href={whatsAppShareUrl(shopMessage(shop, listings ?? []))} target="_blank" rel="noopener noreferrer" className={BUTTON_MAIN}>Partager mes produits</a>
                    <CopyLink text={url} />
                    <Link to="/ma-boutique" className={BUTTON_OUTLINE}>{hasColumns('cover') && !shop.cover_url ? 'Ajouter une couverture' : 'Modifier'}</Link>
                    <Link to="/products/new" className={BUTTON_OUTLINE}>Ajouter un produit</Link>
                    {collections && <Link to="/ma-boutique/collections" className={BUTTON_OUTLINE}>Mes collections</Link>}
                  </div>
                  {termsReady() && !shop.payments && <p className="mt-5 rounded-[14px] bg-sable p-4"><strong className="block">Dites comment on peut vous payer</strong>Ajoutez aussi la livraison si vous en faites. <Link to="/ma-boutique" className="font-semibold underline underline-offset-4">Compléter ma boutique</Link></p>}
                  {hasColumns('place') && !hasPin(shop) && <p className="mt-5 rounded-[14px] bg-sable p-4"><strong className="block">Montrez où vous êtes</strong>Choisissez votre marché et placez votre point sur la carte. <Link to="/ma-boutique" className="font-semibold underline underline-offset-4">Ajouter ma position</Link></p>}
                  <p className="mt-3 text-gris">Le message contient votre boutique et vos 6 derniers produits, chacun avec son lien.</p>
                </>
              ) : (
                <div className="mt-5 flex flex-wrap gap-3">
                  {contact && <a href={contact} target="_blank" rel="noopener noreferrer" className={BUTTON_MAIN}>Écrire sur WhatsApp</a>}
                  <a href={whatsAppShareUrl(`${shop.name}\n${url}`)} target="_blank" rel="noopener noreferrer" className={BUTTON_OUTLINE}>Partager la boutique</a>
                </div>
              )}
              <AdminVisit shop={shop} onChange={(visited) => { setVisit({ id: shop.id, at: visited ? new Date().toISOString() : null }); forget(SHOPS_KEY); }} />
            </div>

            <dl className="grid min-w-0 content-start gap-4 rounded-[20px] border border-[#dedbd4] p-5 empty:hidden sm:p-6">
              {shop.addresses.length > 0 && (
                <div><dt className="font-bold">{shop.addresses.length > 1 ? 'Adresses' : 'Adresse'}</dt>
                  {shop.addresses.map((address) => <dd key={address}><a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${address}, Goma`)}`} target="_blank" rel="noopener noreferrer" className={LINK}>{address}</a></dd>)}</div>
              )}
              {shop.hours && <div><dt className="font-bold">Horaires</dt><dd>{shop.hours}</dd></div>}
              {shop.payments && <div><dt className="font-bold">Paiement et livraison</dt><dd>{paymentNames(shop)}</dd><dd>{deliveryLabel(shop)}</dd></div>}
              {shop.phones.length + (shop.email ? 1 : 0) > 0 && (
                <div><dt className="font-bold">Contacts</dt>
                  {shop.phones.map((phone) => <dd key={phone}><a href={`tel:${phone.replace(/\s/g, '')}`} className={LINK}>{phone}</a></dd>)}
                  {shop.email && <dd><a href={`mailto:${encodeURIComponent(shop.email)}`} className={`${LINK} break-all`}>{shop.email}</a></dd>}</div>
              )}
              {shop.whatsapp_groups.length > 0 && (
                <div><dt className="font-bold">Groupes WhatsApp</dt>
                  {shop.whatsapp_groups.map((group) => <dd key={group.url}><a href={group.url} target="_blank" rel="noopener noreferrer nofollow" className={LINK}>Rejoindre {group.name}</a></dd>)}</div>
              )}
              <div><dt className="font-bold">Vendeur</dt><dd><Link to={`/seller/${shop.owner_id}`} className={LINK}>Voir les avis</Link></dd></div>
            </dl>
          </div>
        </div>

        <h2 className={`${TITLE} mt-12 text-[clamp(26px,2.8vw,36px)] leading-tight`}>Produits</h2>
        {filled.length > 0 && (
          <nav aria-label="Collections" className="mt-4">
            <ul className="flex flex-wrap gap-2.5">
              {filled.map(({ collection, count }) => (
                <li key={collection.id}><Link to={`/boutique/${shop.slug}/${collection.slug}`} className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-sable px-4 font-semibold hover:bg-galet">{collection.name}<span className="font-normal text-gris">{count}</span></Link></li>
              ))}
            </ul>
          </nav>
        )}
        {listingsFailed ? (
          <p role="alert" className="mt-5">Les produits ne se chargent pas. Vérifiez votre connexion, puis rechargez la page.</p>
        ) : !listings ? (
          <div className="mt-5"><CardsSkeleton count={4} /></div>
        ) : listings.length === 0 ? (
          <p className="mt-5">{isOwner ? 'Ajoutez votre premier produit : une photo, un prix, et c’est en ligne.' : 'Cette boutique n’a pas encore de produit en ligne.'}</p>
        ) : (
          <div className={`${GRID} mt-5`}>{listings.map((listing) => <ListingCard key={listing.id} listing={listing} />)}</div>
        )}
        {hasPin(shop) && <div className="mt-12"><PlaceView place={shop} address={shop.addresses[0]} name={shop.name} /></div>}
      </div>
    </section>
  );
};

export default ShopPage;
