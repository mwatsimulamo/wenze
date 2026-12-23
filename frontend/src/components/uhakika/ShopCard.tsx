import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import { Shop } from '../../utils/shops';
import { CryptoBadge, MarketLine } from './Badges';
import { Mark } from './Logo';

const COVERS = ['bg-brique text-white', 'bg-sable text-basalte', 'bg-basalte text-white'];
const brandCover = (shop: Shop) => COVERS[[...shop.id].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % 3];

export const ShopLogo = ({ shop, className = '' }: { shop: Shop; className?: string }) => {
  const [failed, setFailed] = useState(false);
  return (
    <span aria-hidden="true" className={`flex flex-none items-center justify-center overflow-hidden bg-basalte font-titre font-bold uppercase text-white ${className}`}>
      {shop.logo_url && !failed
        ? <img src={shop.logo_url} alt="" loading="lazy" onError={() => setFailed(true)} className="h-full w-full object-cover" />
        : shop.name.trim().charAt(0)}
    </span>
  );
};

/** L'image choisie par la boutique, ou une couverture de la marque. */
export const ShopCover = ({ shop, className = '' }: { shop: Shop; className?: string }) => {
  const [failed, setFailed] = useState(false);
  const image = shop.cover_url && !failed;
  return (
    <span aria-hidden="true" className={`relative block overflow-hidden ${image ? 'bg-sable' : brandCover(shop)} ${className}`}>
      {image
        ? <img src={shop.cover_url!} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} className="h-full w-full object-cover" />
        : <Mark className="absolute right-[10%] top-[13%] h-[74%]" />}
    </span>
  );
};

export const VisitedBadge = () => (
  <span className="inline-flex items-center gap-1.5 text-[15px] font-semibold text-verifie-texte"><Check className="h-[18px] w-[18px]" strokeWidth={3} aria-hidden="true" />Boutique visitée</span>
);

const ShopCard = ({ shop, count }: { shop: Shop; count: number }) => (
  <Link to={`/boutique/${shop.slug}`} className="flex min-w-0 flex-col overflow-hidden rounded-[18px] border border-[#e6e3dc] bg-white text-basalte transition-shadow hover:shadow-[0_10px_30px_rgba(10,10,10,.09)] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-basalte">
    <ShopCover shop={shop} className="aspect-[16/8]" />
    <span className="relative flex flex-1 flex-col px-3 pb-4 sm:px-5 sm:pb-5">
      <ShopLogo shop={shop} className="-mt-6 h-11 w-11 rounded-[13px] border-[3px] border-white text-[18px] sm:-mt-8 sm:h-[62px] sm:w-[62px] sm:rounded-[17px] sm:text-[24px]" />
      <span className="mt-2.5 line-clamp-2 break-words text-[17px] font-bold leading-tight sm:mt-3.5 sm:text-[21px]">{shop.name}</span>
      {shop.market && <MarketLine market={shop.market} className="mt-1.5" />}
      {shop.addresses[0] && <span className="mt-1 truncate text-[15px] text-gris sm:text-base">{shop.addresses[0]}</span>}
      <span className="mt-0.5 text-[15px] text-gris">{count === 0 ? 'Produits à venir' : count > 1 ? `${count} produits` : '1 produit'}</span>
      {shop.payments?.includes('crypto') && <CryptoBadge className="mt-2 self-start" />}
      {shop.visited_at && <span className="mt-2"><VisitedBadge /></span>}
    </span>
  </Link>
);

export default ShopCard;
