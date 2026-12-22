import { useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CardsSkeleton } from '../components/uhakika/Loading';
import PlaceMap from '../components/uhakika/PlaceMap';
import ShopCard from '../components/uhakika/ShopCard';
import { BUTTON_MAIN, GRID, TITLE, WRAP } from '../components/uhakika/styles';
import { fetchListings, LISTINGS_KEY } from '../utils/listings';
import { countMarkets, hasPin } from '../utils/places';
import { useCached } from '../utils/liveData';
import { fetchShops, SHOPS_KEY } from '../utils/shops';

const Shops = () => {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const market = params.get('marche');
  const { data: shops, failed } = useCached(SHOPS_KEY, fetchShops);
  const { data: listings } = useCached(LISTINGS_KEY, fetchListings);

  const markets = countMarkets(shops ?? []);
  const shown = (shops ?? []).filter((shop) => !market || shop.market === market);
  const pins = shown.filter(hasPin).map((shop) => ({ id: shop.slug, lat: shop.lat, lng: shop.lng, label: shop.name, detail: shop.market ?? shop.addresses[0] }));
  const chip = (chosen: boolean) => `min-h-[48px] rounded-xl px-4 font-semibold ${chosen ? 'bg-basalte text-white' : 'bg-sable hover:bg-galet'}`;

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
          <>
          {markets.length > 0 && (
            <div role="group" aria-label="Marché" className="mt-7 flex flex-wrap gap-2.5">
              <button type="button" aria-pressed={!market} onClick={() => setParams({}, { replace: true })} className={chip(!market)}>Tous les marchés</button>
              {markets.map(({ market: name, count }) => <button key={name} type="button" aria-pressed={market === name} onClick={() => setParams({ marche: name }, { replace: true })} className={chip(market === name)}>{name} <span className="font-normal">{count}</span></button>)}
            </div>
          )}
          {pins.length > 0 && <div className="mt-6"><PlaceMap label="Carte des boutiques" pins={pins} onOpen={(slug) => navigate(`/boutique/${slug}`)} className="h-[340px] sm:h-[420px]" /></div>}
          {shown.length === 0 && <p className="mt-8">Aucune boutique dans ce marché pour le moment.</p>}
          <div className={`${GRID} mt-8`}>
            {shown.map((shop) => <ShopCard key={shop.id} shop={shop} count={listings?.filter((item) => item.seller_id === shop.owner_id).length ?? 0} />)}
          </div>
          </>
        )}
      </div>
    </section>
  );
};

export default Shops;
