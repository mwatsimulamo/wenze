import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { CardsSkeleton } from '../components/uhakika/Loading';
import ShopCard from '../components/uhakika/ShopCard';
import { BUTTON_MAIN, GRID, TITLE, WRAP } from '../components/uhakika/styles';
import { fetchListings, LISTINGS_KEY } from '../utils/listings';
import { useCached } from '../utils/liveData';
import { fetchShops, SHOPS_KEY } from '../utils/shops';

const Shops = () => {
  const { data: shops, failed } = useCached(SHOPS_KEY, fetchShops);
  const { data: listings } = useCached(LISTINGS_KEY, fetchListings);

  useEffect(() => { document.title = 'Boutiques à Goma, Uhakika'; }, []);

  return (
    <section className="px-5 pb-16 pt-8 lg:px-16 lg:pt-10">
      <div className={WRAP}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className={`${TITLE} text-[clamp(30px,3.4vw,44px)] leading-[1.05]`}>Boutiques</h1>
          <Link to="/ma-boutique" className={BUTTON_MAIN}>Ouvrir ma boutique</Link>
        </div>
        {failed ? (
          <p role="alert" className="mt-8">Les boutiques ne se chargent pas. Vérifiez votre connexion, puis rechargez la page.</p>
        ) : !shops ? (
          <div className="mt-8"><CardsSkeleton count={4} /></div>
        ) : shops.length === 0 ? (
          <p className="mt-8 max-w-[56ch] text-[19px]">Aucune boutique pour le moment. La vôtre peut être la première, c’est gratuit.</p>
        ) : (
          <div className={`${GRID} mt-8`}>
            {shops.map((shop) => <ShopCard key={shop.id} shop={shop} count={listings?.filter((item) => item.seller_id === shop.owner_id).length ?? 0} />)}
          </div>
        )}
      </div>
    </section>
  );
};

export default Shops;
