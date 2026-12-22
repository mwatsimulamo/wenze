import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Truck } from 'lucide-react';
import { categoryOf } from '../../utils/categories';
import { conditionLabel, Listing, listingPrice } from '../../utils/listings';
import { CryptoBadge, MarketLine } from './Badges';
import { Mark } from './Logo';

// Les trois couvertures de la marque. La même annonce garde toujours la même.
const COVERS = ['bg-brique text-white', 'bg-sable text-basalte', 'bg-basalte text-white'];
const pick = (id: string, count: number) => [...id].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % count;

export const ListingPhoto = ({ listing, alt, className = '' }: { listing: Listing; alt: string; className?: string }) => {
  const [failed, setFailed] = useState(false);
  const [shown, setShown] = useState(false);
  const photo = listing.image_url && !failed;
  return (
    <div className={`relative overflow-hidden ${photo ? 'bg-sable' : COVERS[pick(listing.id, 3)]} ${className}`}>
      {photo ? (
        <img src={listing.image_url!} alt={alt} loading="lazy" decoding="async" onLoad={() => setShown(true)} onError={() => setFailed(true)} className={`h-full w-full object-cover transition-opacity duration-300 motion-reduce:transition-none ${shown ? '' : 'opacity-0'}`} />
      ) : (
        <span role="img" aria-label="Pas de photo" className="absolute inset-y-[17%] right-[12%] flex aspect-square max-w-[76%] items-center"><Mark className="h-full w-full" /></span>
      )}
    </div>
  );
};

export const SellerAvatar = ({ listing, className = '' }: { listing: Listing; className?: string }) => {
  const [failed, setFailed] = useState(false);
  const { seller, seller_id: id } = listing;
  const color = ['bg-basalte', 'bg-brique'][pick(id, 2)];
  return (
    <span aria-hidden="true" className={`flex flex-none items-center justify-center overflow-hidden font-titre font-bold uppercase text-white ${color} ${className}`}>
      {seller?.avatar_url && !failed
        ? <img src={seller.avatar_url} alt="" loading="lazy" onError={() => setFailed(true)} className="h-full w-full object-cover" />
        : (seller?.full_name || seller?.username || 'V').trim().charAt(0)}
    </span>
  );
};

const ListingCard = ({ listing, to = `/annonces/${listing.id}` }: { listing: Listing; to?: string }) => (
  <Link
    to={to}
    className="group flex min-w-0 flex-col overflow-hidden rounded-[18px] border border-[#e6e3dc] bg-white text-basalte transition-shadow hover:shadow-[0_10px_30px_rgba(10,10,10,.09)] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-basalte"
  >
    <div className="relative">
      <ListingPhoto listing={listing} alt="" className="aspect-[4/3] sm:aspect-[16/10]" />
      {listing.terms?.payments?.includes('crypto') && <CryptoBadge className="absolute left-2 top-2 ring-2 ring-white" />}
    </div>
    <div className="relative flex flex-1 flex-col px-3 pb-4 sm:px-5 sm:pb-5">
      <SellerAvatar listing={listing} className="-mt-6 h-11 w-11 rounded-[13px] border-[3px] border-white text-[18px] sm:-mt-8 sm:h-[62px] sm:w-[62px] sm:rounded-[17px] sm:text-[24px]" />
      <h3 className="mt-2.5 line-clamp-2 break-words text-[17px] font-bold leading-tight sm:mt-3.5 sm:text-[21px]">{listing.title}</h3>
      <p className="mt-1 truncate text-[15px] text-gris sm:text-base">{listing.seller?.full_name || listing.seller?.username || 'Vendeur'}</p>
      <p className="mt-0.5 text-[15px] text-gris">{[categoryOf(listing).name, conditionLabel(listing)].filter(Boolean).join(' · ')}</p>
      {listing.place?.market && <p className="mt-1.5"><MarketLine market={listing.place.market} /></p>}
      {listing.terms?.delivery && <p className="mt-1.5 flex items-center gap-1.5 text-[15px] font-medium"><Truck className="h-[18px] w-[18px] flex-none" aria-hidden="true" />Livraison possible</p>}
      <p className="mt-auto pt-3 text-[18px] font-extrabold leading-tight sm:text-[22px]">{listingPrice(listing)}</p>
    </div>
  </Link>
);

export default ListingCard;
