import { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import ListingCard from '../components/uhakika/ListingCard';
import { CardsSkeleton, PageSkeleton } from '../components/uhakika/Loading';
import { CopyLink } from '../components/uhakika/ShareBox';
import { ShopLogo, VisitedBadge } from '../components/uhakika/ShopCard';
import { BUTTON_MAIN, BUTTON_OUTLINE, GRID, TITLE, WRAP } from '../components/uhakika/styles';
import { useAuth } from '../context/AuthContext';
import { collectionListings, collectionMessage, collectionsKey, collectionUrl, fetchCollections } from '../utils/collections';
import { fetchListings, LISTINGS_KEY } from '../utils/listings';
import { load, useCached } from '../utils/liveData';
import { whatsAppShareUrl } from '../utils/share';
import { fetchShop, shopWhatsAppUrl } from '../utils/shops';

/** Une collection d'une boutique, faite pour être partagée : les produits arrivent tout de suite. */
const CollectionPage = () => {
  const { slug = '', collection: name = '' } = useParams();
  const { user } = useAuth();
  const { data, failed } = useCached(`boutique-${slug}/collections`, async () => {
    const shop = await load(`boutique-${slug}`, () => fetchShop(slug));
    return { shop, collections: shop ? await load(collectionsKey(shop.id), () => fetchCollections(shop.id)) : null };
  });
  const { data: all, failed: listingsFailed } = useCached(LISTINGS_KEY, fetchListings);
  const collection = data?.collections?.find((item) => item.slug === name);
  const title = collection && data?.shop ? `${collection.name}, ${data.shop.name}` : 'Collection';
  useEffect(() => { document.title = `${title}, Uhakika`; }, [title]);

  if (failed) return <p role="alert" className="px-5 py-16 lg:px-16">La collection ne se charge pas. Vérifiez votre connexion, puis rechargez la page.</p>;
  if (!data) return <PageSkeleton />;
  const { shop } = data;
  if (!shop || !collection) {
    return (
      <div className="px-5 py-16 lg:px-16"><div className={WRAP}>
        <h1 className={`${TITLE} text-[34px] leading-tight`}>Cette collection n’existe plus</h1>
        <Link to={shop ? `/boutique/${shop.slug}` : '/boutiques'} className={`${BUTTON_MAIN} mt-6`}>{shop ? `Voir ${shop.name}` : 'Voir les boutiques'}</Link>
      </div></div>
    );
  }

  const listings = all && collectionListings(collection, all.filter((item) => item.seller_id === shop.owner_id));
  const isOwner = user?.id === shop.owner_id;
  const contact = shopWhatsAppUrl(shop);

  return (
    <section className="px-5 pb-16 pt-6 lg:px-16 lg:pt-9">
      <div className={WRAP}>
        <Link to={`/boutique/${shop.slug}`} className="group inline-flex min-h-[52px] max-w-full items-center gap-3">
          <ShopLogo shop={shop} className="h-[56px] w-[56px] rounded-[16px] text-[22px]" />
          <span className="min-w-0">
            <span className="block break-words font-semibold underline-offset-4 group-hover:underline">{shop.name}</span>
            {shop.addresses[0] && <span className="block break-words text-[15px] text-gris">{shop.addresses[0]}</span>}
            {shop.visited_at && <VisitedBadge />}
          </span>
        </Link>
        <h1 className={`${TITLE} mt-5 break-words text-[clamp(30px,3.6vw,46px)] leading-[1.05]`}>{collection.name}</h1>
        <div className="mt-5 flex flex-wrap gap-3">
          {isOwner ? (
            <>
              <a href={whatsAppShareUrl(collectionMessage(shop, collection))} target="_blank" rel="noopener noreferrer" className={BUTTON_MAIN}>Partager sur WhatsApp</a>
              <CopyLink text={collectionUrl(shop, collection)} />
              <Link to="/ma-boutique/collections" className={BUTTON_OUTLINE}>Modifier</Link>
            </>
          ) : (
            <>
              {contact && <a href={contact} target="_blank" rel="noopener noreferrer" className={BUTTON_MAIN}>Écrire sur WhatsApp</a>}
              <a href={whatsAppShareUrl(collectionMessage(shop, collection))} target="_blank" rel="noopener noreferrer" className={BUTTON_OUTLINE}>Partager</a>
            </>
          )}
        </div>
        {listingsFailed ? (
          <p role="alert" className="mt-8">Les produits ne se chargent pas. Vérifiez votre connexion, puis rechargez la page.</p>
        ) : !listings ? (
          <div className="mt-8"><CardsSkeleton count={4} /></div>
        ) : listings.length ? (
          <div className={`${GRID} mt-8`}>{listings.map((listing) => <ListingCard key={listing.id} listing={listing} />)}</div>
        ) : (
          <div className="mt-8 rounded-[18px] bg-sable p-7">
            <p>Tous les produits de cette collection sont partis.</p>
            <Link to={`/boutique/${shop.slug}`} className={`${BUTTON_MAIN} mt-5`}>Voir toute la boutique</Link>
          </div>
        )}
      </div>
    </section>
  );
};

export default CollectionPage;
