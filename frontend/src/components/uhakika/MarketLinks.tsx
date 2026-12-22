import { Link } from 'react-router-dom';
import { MapPin } from 'lucide-react';
import { Listing } from '../../utils/listings';
import { countMarkets } from '../../utils/places';
import { H2, SECTION, WRAP } from './styles';

/** Marchés où des produits sont en vente. Absent tant qu'aucun vendeur n'a indiqué le sien. */
const MarketLinks = ({ listings }: { listings: Listing[] | null }) => {
  const markets = countMarkets((listings ?? []).map((item) => item.place)).slice(0, 8);
  if (!markets.length) return null;
  return (
    <section className={SECTION}>
      <div className={WRAP}>
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
          <h2 className={H2}>Dans quel marché ?</h2>
          <Link to="/boutiques" className="inline-flex min-h-[44px] items-center font-semibold underline underline-offset-4">Voir la carte des boutiques</Link>
        </div>
        <ul className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {markets.map(({ market, count }) => (
            <li key={market}>
              <Link to={`/annonces?marche=${encodeURIComponent(market)}`} className="flex h-full items-start gap-3 rounded-[18px] bg-sable p-4 hover:bg-galet sm:p-5">
                <MapPin className="mt-0.5 h-6 w-6 flex-none text-brique" aria-hidden="true" />
                <span className="min-w-0"><span className="block break-words text-[19px] font-bold leading-tight">{market}</span><span className="mt-1 block text-gris">{count > 1 ? `${count} produits` : '1 produit'}</span></span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
};

export default MarketLinks;
