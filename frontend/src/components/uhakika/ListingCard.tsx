import { useState } from 'react';
import { Link } from 'react-router-dom';
import { categoryOf } from '../../utils/categories';
import { conditionLabel, Listing, listingPrice } from '../../utils/listings';

export const ListingPhoto = ({ listing, alt, className = '' }: { listing: Listing; alt: string; className?: string }) => {
  const [failed, setFailed] = useState(false);
  const [shown, setShown] = useState(false);
  const Icon = categoryOf(listing).icon;
  return (
    <div className={`flex items-center justify-center overflow-hidden rounded-2xl bg-kivu ${className}`}>
      {listing.image_url && !failed ? (
        <img src={listing.image_url} alt={alt} loading="lazy" decoding="async" onLoad={() => setShown(true)} onError={() => setFailed(true)} className={`h-full w-full object-cover transition-opacity duration-300 motion-reduce:transition-none ${shown ? '' : 'opacity-0'}`} />
      ) : (
        <Icon className="h-16 w-16 text-basalte" strokeWidth={1.25} aria-label="Pas de photo" />
      )}
    </div>
  );
};

const ListingCard = ({ listing, to = `/annonces/${listing.id}` }: { listing: Listing; to?: string }) => (
  <Link to={to} className="group flex min-w-0 flex-col gap-3">
    <ListingPhoto listing={listing} alt="" className="h-40 sm:h-60" />
    <div>
      <h3 className="break-words font-titre text-[19px] font-bold leading-tight tracking-tight underline-offset-4 group-hover:underline sm:text-[22px]">{listing.title}</h3>
      <p className="mt-1 text-[15px] text-gris">{[categoryOf(listing).name, conditionLabel(listing)].filter(Boolean).join(', ')}</p>
      <p className="mt-1.5 font-titre text-[21px] font-bold leading-tight tracking-tight sm:text-[26px]">{listingPrice(listing)}</p>
    </div>
  </Link>
);

export default ListingCard;
